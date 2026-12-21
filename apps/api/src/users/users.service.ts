import { ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import * as argon2 from 'argon2';
import { AuditService } from '../audit/audit.service';
import { PrismaService } from '../prisma/prisma.service';
import { unrevokedRefreshSessionWhere } from '../auth/refresh-session.filter';
import { CreateUserDto, UpdateUserStatusDto } from './users.dto';

@Injectable()
export class UsersService {
  constructor(private readonly prisma: PrismaService, private readonly audit: AuditService) {}

  roles() {
    return this.prisma.role.findMany({
      orderBy: { name: 'asc' },
      select: { key: true, name: true, permissions: { select: { permission: { select: { key: true } } } } },
    });
  }

  list() {
    return this.prisma.user.findMany({
      orderBy: { createdAt: 'asc' },
      select: {
        id: true, name: true, email: true, status: true, createdAt: true,
        userRoles: { select: { role: { select: { key: true, name: true } } } },
      },
    });
  }

  async create(dto: CreateUserDto, actorId: string) {
    const role = await this.prisma.role.findUnique({ where: { key: dto.roleKey } });
    if (!role) throw new NotFoundException({ code: 'ROLE_NOT_FOUND', message: 'The selected role is unavailable.' });
    try {
      return await this.prisma.$transaction(async (tx) => {
        const user = await tx.user.create({
          data: {
            email: dto.email.toLowerCase(),
            name: dto.name.trim(),
            passwordHash: await argon2.hash(dto.password, { type: argon2.argon2id }),
            userRoles: { create: { roleId: role.id } },
          },
          select: { id: true, email: true, name: true, status: true },
        });
        await this.audit.write('user.create', 'user', user.id, actorId, undefined, { email: user.email, role: role.key }, tx);
        return user;
      });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        throw new ConflictException({ code: 'USER_EMAIL_EXISTS', message: 'An account with this email already exists.' });
      }
      throw error;
    }
  }

  async updateStatus(id: string, dto: UpdateUserStatusDto, actorId: string) {
    if (id === actorId && dto.status === 'DISABLED') {
      throw new ForbiddenException({ code: 'CANNOT_DISABLE_SELF', message: 'You cannot disable your own account.' });
    }
    return this.prisma.$transaction(async (tx) => {
      const current = await tx.user.findUnique({ where: { id }, select: { id: true, status: true } });
      if (!current) throw new NotFoundException({ code: 'USER_NOT_FOUND', message: 'User not found.' });
      const user = await tx.user.update({ where: { id }, data: { status: dto.status }, select: { id: true, email: true, status: true } });
      if (dto.status === 'DISABLED') {
        await tx.refreshSession.updateMany({
          where: { userId: id, ...unrevokedRefreshSessionWhere },
          data: { revokedAt: new Date() },
        });
      }
      await this.audit.write('user.status.update', 'user', id, actorId, undefined, {
        from: current.status, to: dto.status,
      }, tx);
      return user;
    });
  }
}
