import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma, StockMovementType } from '@prisma/client';
import { AuditService } from '../audit/audit.service';
import { PrismaService } from '../prisma/prisma.service';
import { StockAdjustmentDto, StockMovementDto } from './inventory.dto';
import { nextStockBalance, positiveReceiptQuantity } from './stock-balance';
import { formatFixedPoint, parseFixedPoint } from '../common/fixed-point';

class ConcurrentInventoryUpdateError extends Error {}

@Injectable()
export class InventoryService {
  constructor(private readonly prisma: PrismaService, private readonly audit: AuditService) {}

  async balances() {
    const items = await this.prisma.item.findMany({
      where: { status: 'ACTIVE' },
      select: { id: true, sku: true, name: true, metal: true, purity: true, stockBalanceMilli: true },
      orderBy: { sku: 'asc' },
    });
    return {
      data: items.map(({ stockBalanceMilli, ...item }) => ({
        ...item,
        balance: formatFixedPoint(stockBalanceMilli, 3),
      })),
    };
  }

  async movements(itemId?: string, limit = 100) {
    const movements = await this.prisma.stockMovement.findMany({
      where: itemId ? { itemId } : {},
      include: { item: { select: { sku: true, name: true } } },
      orderBy: { createdAt: 'desc' },
      take: Math.min(Math.max(limit, 1), 200),
    });
    return movements.map(({ quantityDeltaMilli, ...movement }) => ({
      ...movement,
      quantityDelta: formatFixedPoint(quantityDeltaMilli, 3),
    }));
  }

  receipt(dto: StockMovementDto, actorId: string) {
    const amount = positiveReceiptQuantity(dto.quantity);
    return this.record(dto.itemId, amount, dto.reason, actorId, dto.reference, dto.type === 'OPENING' ? 'OPENING' : 'RECEIPT');
  }

  adjustment(dto: StockAdjustmentDto, actorId: string) {
    const deltaMilli = parseFixedPoint(dto.delta, 3, 'Adjustment delta');
    if (deltaMilli === 0n) throw new BadRequestException({ code: 'INVALID_ADJUSTMENT', message: 'Adjustment delta cannot be zero.' });
    return this.record(dto.itemId, deltaMilli, dto.reason, actorId, dto.reference, 'ADJUSTMENT');
  }

  private async record(itemId: string, deltaMilli: bigint, reason: string, actorId: string, reference: string | undefined, type: StockMovementType) {
    for (let attempt = 0; attempt < 3; attempt += 1) {
      try {
        return await this.prisma.$transaction(async (tx) => {
          const item = await tx.item.findFirst({
            where: { id: itemId, status: 'ACTIVE' },
            select: { id: true, inventoryVersion: true, stockBalanceMilli: true },
          });
          if (!item) throw new NotFoundException({ code: 'ITEM_NOT_FOUND', message: 'Product not found.' });
          nextStockBalance(item.stockBalanceMilli, deltaMilli);

          const updated = await tx.item.updateMany({
            where: { id: itemId, inventoryVersion: item.inventoryVersion },
            data: {
              inventoryVersion: { increment: 1 },
              stockBalanceMilli: { increment: deltaMilli },
            },
          });
          if (updated.count !== 1) throw new ConcurrentInventoryUpdateError();

          const movement = await tx.stockMovement.create({
            data: { itemId, type, quantityDeltaMilli: deltaMilli, reference, reason, actorId },
          });
          await this.audit.write('stock.movement', 'stock_movement', movement.id, actorId, reason, {
            itemId, type, quantityDelta: formatFixedPoint(deltaMilli, 3),
          }, tx);
          const { quantityDeltaMilli, ...response } = movement;
          return { ...response, quantityDelta: formatFixedPoint(quantityDeltaMilli, 3) };
        });
      } catch (error) {
        const retryable = error instanceof ConcurrentInventoryUpdateError
          || (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2034');
        if (!retryable) throw error;
        if (attempt === 2) {
          throw new ConflictException({ code: 'STOCK_UPDATE_CONFLICT', message: 'Stock changed concurrently. Retry the movement.' });
        }
      }
    }
    throw new ConflictException({ code: 'STOCK_UPDATE_CONFLICT', message: 'Stock changed concurrently. Retry the movement.' });
  }
}
