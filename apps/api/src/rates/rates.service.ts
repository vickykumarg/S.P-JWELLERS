import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { AuditService } from '../audit/audit.service';
import { PrismaService } from '../prisma/prisma.service';
import { CreateRateDto } from './rates.dto';

@Injectable()
export class RatesService {
  constructor(private readonly prisma: PrismaService, private readonly audit: AuditService) {}

  async current() {
    const rates = await this.prisma.metalRate.findMany({
      where: { effectiveAt: { lte: new Date() } },
      orderBy: [{ metal: 'asc' }, { purity: 'asc' }, { effectiveAt: 'desc' }],
      distinct: ['metal', 'purity'],
      select: { metal: true, purity: true, ratePaise: true, currency: true, unit: true, source: true, effectiveAt: true, createdAt: true },
    });
    return {
      data: rates.map((rate) => ({ ...rate, ratePaise: rate.ratePaise.toString() })),
      source: 'shop-entered',
      lastUpdatedAt: rates.reduce<Date | null>((latest, rate) => !latest || rate.createdAt > latest ? rate.createdAt : latest, null),
    };
  }

  history(metal?: string, purity?: string, limit = 100) {
    return this.prisma.metalRate.findMany({
      where: { ...(metal ? { metal: metal as 'GOLD' | 'SILVER' | 'PLATINUM' } : {}), ...(purity ? { purity } : {}) },
      orderBy: { createdAt: 'desc' },
      take: Math.min(Math.max(limit, 1), 200),
    });
  }

  async create(dto: CreateRateDto, actorId: string) {
    return this.prisma.$transaction(async (tx) => {
      const rate = await tx.metalRate.create({
        data: {
          ...dto,
          ratePaise: BigInt(dto.ratePaise),
          effectiveAt: new Date(dto.effectiveAt),
          currency: dto.currency || 'INR',
          unit: dto.unit || 'GRAM',
        },
      });
      await this.audit.write('rate.create', 'metal_rate', rate.id, actorId, dto.note, {
        metal: rate.metal, purity: rate.purity, ratePaise: rate.ratePaise.toString(),
      }, tx);
      return rate;
    });
  }
}
