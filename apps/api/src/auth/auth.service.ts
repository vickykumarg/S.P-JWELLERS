import { BadRequestException, Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { UserStatus } from '@prisma/client';
import * as argon2 from 'argon2';
import { randomBytes } from 'node:crypto';
import { PrismaService } from '../prisma/prisma.service';
import { unrevokedRefreshSessionWhere } from './refresh-session.filter';

const refreshLifetimeMs = 30 * 24 * 60 * 60 * 1000;
const dummyPasswordHash = argon2.hash('not-a-real-user-password');

@Injectable()
export class AuthService {
  constructor(private readonly prisma: PrismaService, private readonly jwt: JwtService) {}

  async login(email: string, password: string) {
    const user = await this.prisma.user.findUnique({ where: { email: email.toLowerCase() } });
    const hash = user?.passwordHash ?? await dummyPasswordHash;
    const passwordMatches = await argon2.verify(hash, password);
    const valid = user?.status === UserStatus.ACTIVE && passwordMatches;
    if (!valid || !user) {
      throw new UnauthorizedException({ code: 'LOGIN_FAILED', message: 'Email or password is incorrect.' });
    }
    return { user: { id: user.id, email: user.email, name: user.name }, ...(await this.createSession(user.id)) };
  }

  async refresh(cookieValue?: string) {
    if (!cookieValue) throw this.invalidSession();
    const [sessionId, secret] = cookieValue.split('.');
    if (!sessionId || !secret) throw this.invalidSession();
    const session = await this.prisma.refreshSession.findUnique({ where: { id: sessionId }, include: { user: true } });
    if (!session || session.revokedAt || session.expiresAt <= new Date() || session.user.status !== UserStatus.ACTIVE) {
      throw this.invalidSession();
    }
    if (!(await argon2.verify(session.tokenHash, secret))) throw this.invalidSession();
    const secretNext = randomBytes(48).toString('base64url');
    const now = new Date();
    const nextSession = await this.prisma.$transaction(async (tx) => {
      const revoked = await tx.refreshSession.updateMany({
        where: { id: session.id, ...unrevokedRefreshSessionWhere, expiresAt: { gt: now } },
        data: { revokedAt: now },
      });
      if (revoked.count !== 1) throw this.invalidSession();
      return tx.refreshSession.create({
        data: {
          userId: session.userId,
          tokenHash: await argon2.hash(secretNext),
          expiresAt: new Date(now.getTime() + refreshLifetimeMs),
        },
      });
    });
    const accessToken = await this.jwt.signAsync({ sub: session.userId, sid: nextSession.id });
    return {
      user: { id: session.user.id, email: session.user.email, name: session.user.name },
      accessToken,
      refreshToken: `${nextSession.id}.${secretNext}`,
      refreshExpiresAt: nextSession.expiresAt,
    };
  }

  async revoke(cookieValue?: string) {
    if (!cookieValue) return;
    const sessionId = cookieValue.split('.')[0];
    if (sessionId) {
      await this.prisma.refreshSession.updateMany({
        where: { id: sessionId, ...unrevokedRefreshSessionWhere },
        data: { revokedAt: new Date() },
      });
    }
  }

  private async createSession(userId: string) {
    const secret = randomBytes(48).toString('base64url');
    const session = await this.prisma.refreshSession.create({
      data: {
        userId,
        tokenHash: await argon2.hash(secret),
        expiresAt: new Date(Date.now() + refreshLifetimeMs),
      },
    });
    const accessToken = await this.jwt.signAsync({ sub: userId, sid: session.id });
    return { accessToken, refreshToken: `${session.id}.${secret}`, refreshExpiresAt: session.expiresAt };
  }

  async changePassword(userId: string, sessionId: string, currentPassword: string, newPassword: string) {
    const user = await this.prisma.user.findUnique({ where: { id: userId }, select: { passwordHash: true } });
    if (!user || !(await argon2.verify(user.passwordHash, currentPassword))) {
      throw new UnauthorizedException({ code: 'PASSWORD_INVALID', message: 'Current password is incorrect.' });
    }
    if (currentPassword === newPassword) {
      throw new BadRequestException({ code: 'PASSWORD_UNCHANGED', message: 'Choose a different password.' });
    }
    const passwordHash = await argon2.hash(newPassword, { type: argon2.argon2id });
    await this.prisma.$transaction(async (tx) => {
      await tx.user.update({ where: { id: userId }, data: { passwordHash } });
      await tx.refreshSession.updateMany({
        where: { userId, ...unrevokedRefreshSessionWhere },
        data: { revokedAt: new Date() },
      });
      await tx.auditLog.create({
        data: { actorId: userId, action: 'user.password.change', entity: 'user', entityId: userId, metadata: { sessionId } },
      });
    });
  }

  private invalidSession() {
    return new UnauthorizedException({ code: 'INVALID_SESSION', message: 'Your session is invalid or expired.' });
  }
}
