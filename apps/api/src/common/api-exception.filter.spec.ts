import { ArgumentsHost } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ApiExceptionFilter } from './api-exception.filter';

afterEach(() => vi.restoreAllMocks());

describe('ApiExceptionFilter', () => {
  it('logs Prisma details while redacting credentials and raw query payloads', () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const response = { status: vi.fn().mockReturnThis(), json: vi.fn() };
    const host = {
      switchToHttp: () => ({
        getRequest: () => ({ requestId: 'request-1' }),
        getResponse: () => response,
      }),
    } as unknown as ArgumentsHost;
    const error = new Prisma.PrismaClientKnownRequestError(
      'Raw query failed for mongodb+srv://db-user:db-password@cluster.example/db',
      {
        code: 'P2010',
        clientVersion: '6.19.3',
        meta: {
          modelName: 'Item',
          databaseUrl: 'mongodb+srv://db-user:db-password@cluster.example/db',
          query: 'find Item with customer data',
          code: 13,
        },
      },
    );

    new ApiExceptionFilter().catch(error, host);

    const logged = JSON.parse(String(log.mock.calls[0][0])) as Record<string, unknown>;
    const serialized = JSON.stringify(logged);
    expect(logged).toMatchObject({
      prismaCode: 'P2010',
      prismaClientVersion: '6.19.3',
      prismaMeta: {
        modelName: 'Item',
        databaseUrl: '[REDACTED]',
        query: '[REDACTED]',
        code: 13,
      },
      prismaStack: expect.any(String),
    });
    expect(serialized).not.toContain('db-password');
    expect(serialized).not.toContain('find Item with customer data');
    expect(response.json).toHaveBeenCalledWith(expect.objectContaining({
      code: 'INTERNAL_ERROR',
      message: 'The request could not be completed.',
    }));
  });
});
