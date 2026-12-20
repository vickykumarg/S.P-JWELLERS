import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from '@nestjs/common';
import { Request } from 'express';
import { timingSafeEqual } from 'node:crypto';

const unsafeMethods = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

@Injectable()
export class CsrfGuard implements CanActivate {
  canActivate(context: ExecutionContext) {
    const request = context.switchToHttp().getRequest<Request>();
    if (!unsafeMethods.has(request.method) || !request.cookies?.access_token) return true;
    const cookieToken = request.cookies.csrf_token;
    const headerToken = request.header('x-csrf-token');
    if (!cookieToken || !headerToken || cookieToken.length !== headerToken.length) {
      throw new ForbiddenException({ code: 'CSRF_INVALID', message: 'Request verification failed.' });
    }
    if (!timingSafeEqual(Buffer.from(cookieToken), Buffer.from(headerToken))) {
      throw new ForbiddenException({ code: 'CSRF_INVALID', message: 'Request verification failed.' });
    }
    return true;
  }
}
