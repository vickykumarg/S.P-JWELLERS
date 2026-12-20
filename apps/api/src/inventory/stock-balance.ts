import { BadRequestException } from '@nestjs/common';
import { parseFixedPoint } from '../common/fixed-point';

export function nextStockBalance(currentMilli: bigint, deltaMilli: bigint): bigint {
  const next = currentMilli + deltaMilli;
  if (next < 0n) {
    throw new BadRequestException({ code: 'INSUFFICIENT_STOCK', message: 'Stock cannot be adjusted below zero.' });
  }
  return next;
}

export function positiveReceiptQuantity(value: string): bigint {
  const quantityMilli = parseFixedPoint(value, 3, 'Receipt quantity');
  if (quantityMilli <= 0n) {
    throw new BadRequestException({ code: 'INVALID_QUANTITY', message: 'Receipt quantity must be greater than zero.' });
  }
  return quantityMilli;
}
