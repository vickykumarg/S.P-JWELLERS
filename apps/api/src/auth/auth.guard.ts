import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { Request } from 'express';
import { PrismaService } from '../prisma/prisma.service';
import { PERMISSIONS_KEY } from './permissions';
import { unrevokedRefreshSessionWhere } from './refresh-session.filter';

export type AuthenticatedUser = {
  id: string;
  sessionId: string;
  email: string;
  name: string;
  permissions: Set<string>;
};

declare module 'express-serve-static-core' {
  interface Request {
    user?: AuthenticatedUser;
  }
}

@Injectable()
export class AuthGuard implements CanActivate {
  constructor(
    private readonly jwt: JwtService,
    private readonly prisma: PrismaService,
    private readonly reflector: Reflector,
  ) {}

  async canActivate(context: ExecutionContext) {
    const request = context.switchToHttp().getRequest<Request>();
    const token = request.cookies?.access_token ?? this.bearerToken(request);
    if (!token) throw new UnauthorizedException({ code: 'UNAUTHENTICATED', message: 'Sign in is required.' });

    try {
      const payload = await this.jwt.verifyAsync<{ sub: string; sid: string }>(token);
      const session = await this.prisma.refreshSession.findFirst({
        where: {
          id: payload.sid,
          userId: payload.sub,
          ...unrevokedRefreshSessionWhere,
          expiresAt: { gt: new Date() },
          user: { is: { status: 'ACTIVE' } },
        },
        select: {
          user: {
            select: {
              id: true,
              email: true,
              name: true,
              userRoles: {
                select: { role: { select: { permissions: { select: { permission: { select: { key: true } } } } } } },
              },
            },
          },
        },
      });
      const user = session?.user;
      if (!user) throw new Error('Inactive user');
      const permissions = new Set(
        user.userRoles.flatMap((userRole) =>
          userRole.role.permissions.map((entry) => entry.permission.key),
        ),
      );
      request.user = { id: user.id, sessionId: payload.sid, email: user.email, name: user.name, permissions };
      const required = this.reflector.getAllAndOverride<string[]>(PERMISSIONS_KEY, [
        context.getHandler(),
        context.getClass(),
      ]);
      if (required?.some((permission) => !permissions.has(permission))) {
        return false;
      }
      return true;
    } catch (error) {
      if (error instanceof UnauthorizedException) throw error;
      throw new UnauthorizedException({ code: 'INVALID_SESSION', message: 'Your session is invalid or expired.' });
    }
  }

  private bearerToken(request: Request) {
    const value = request.headers.authorization;
    return value?.startsWith('Bearer ') ? value.slice(7) : undefined;
  }
}
