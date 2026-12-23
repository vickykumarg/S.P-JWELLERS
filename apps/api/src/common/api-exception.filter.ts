import { ArgumentsHost, Catch, ExceptionFilter, HttpException, HttpStatus } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { Request, Response } from 'express';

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
              ...(typeof exception.meta?.modelName === 'string' ? { prismaModel: exception.meta.modelName } : {}),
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
