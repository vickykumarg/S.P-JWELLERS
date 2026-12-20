import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class AuditService {
  constructor(private readonly prisma: PrismaService) {}

  write(
    action: string,
    entity: string,
    entityId: string | null,
    actorId: string | null,
    reason?: string,
    metadata?: Prisma.InputJsonValue,
    transaction: Prisma.TransactionClient = this.prisma,
  ) {
    return transaction.auditLog.create({
      data: { action, entity, entityId, actorId, reason, metadata },
    });
  }
}
