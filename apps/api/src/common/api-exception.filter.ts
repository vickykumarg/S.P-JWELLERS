import { ArgumentsHost, Catch, ExceptionFilter, HttpException, HttpStatus } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { Request, Response } from 'express';

const sensitiveLogKey = /password|passwd|secret|token|credential|authorization|connection.?string|database.?url|mongo.?url|api.?key|query|parameter|pipeline/i;
const databaseUrl = /\b(?:mongodb(?:\+srv)?|postgres(?:ql)?|mysql):\/\/[^\s"'<>]+/gi;
const secretAssignment = /\b(password|passwd|pwd|secret|token|authorization|(?:database|mongo|connection)[_-]?url|api[_-]?key)\b(\s*[:=]\s*)(?:"[^"]*"|'[^']*'|[^\s,;]+)/gi;

function safeLogValue(value: unknown, key?: string, seen = new WeakSet<object>()): unknown {
  if (key && sensitiveLogKey.test(key)) return '[REDACTED]';
  if (typeof value === 'string') {
    return value
      .replace(databaseUrl, '[REDACTED_DATABASE_URL]')
      .replace(secretAssignment, '$1$2[REDACTED]')
      .slice(0, 4000);
  }
  if (typeof value === 'bigint') return value.toString();
  if (value === null || typeof value !== 'object') return value;
  if (seen.has(value)) return '[CIRCULAR]';
  seen.add(value);
  if (Array.isArray(value)) return value.slice(0, 25).map((entry) => safeLogValue(entry, undefined, seen));
  return Object.fromEntries(
    Object.entries(value).slice(0, 50).map(([entryKey, entryValue]) => [
      entryKey,
      safeLogValue(entryValue, entryKey, seen),
    ]),
  );
}

@Catch()
export class ApiExceptionFilter implements ExceptionFilter {
  catch(exception: unknown, host: ArgumentsHost) {
    const http = host.switchToHttp();
    const request = http.getRequest<Request & { requestId?: string }>();
    const response = http.getResponse<Response>();
    const status = exception instanceof HttpException ? exception.getStatus() : HttpStatus.INTERNAL_SERVER_ERROR;
    const body = exception instanceof HttpException ? exception.getResponse() : undefined;
    const details = typeof body === 'object' && body !== null ? body as Record<string, unknown> : {};
    if (status >= 500) {
      console.error(JSON.stringify({
        event: 'api.error',
        requestId: request.requestId,
        errorType: exception instanceof Error ? exception.name : 'UnknownError',
        ...(exception instanceof Prisma.PrismaClientKnownRequestError
          ? {
              prismaCode: exception.code,
              prismaClientVersion: exception.clientVersion,
              prismaMessage: safeLogValue(exception.message),
              prismaMeta: safeLogValue(exception.meta),
              prismaStack: safeLogValue(exception.stack),
            }
          : exception instanceof Error
            ? {
                errorMessage: safeLogValue(exception.message),
                errorStack: safeLogValue(exception.stack),
              }
            : {}),
      }));
    }
    const validationMessages = Array.isArray(details.message) ? details.message : undefined;
    response.status(status).json({
      statusCode: status,
      code: typeof details.code === 'string' ? details.code : status >= 500 ? 'INTERNAL_ERROR' : 'REQUEST_FAILED',
      message: typeof details.message === 'string' ? details.message : validationMessages?.[0] ?? 'The request could not be completed.',
      ...(validationMessages ? { fieldErrors: validationMessages } : {}),
      requestId: request.requestId,
    });
  }
}
