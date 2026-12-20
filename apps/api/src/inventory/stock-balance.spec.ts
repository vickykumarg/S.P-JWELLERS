import { describe, expect, it } from 'vitest';
import { nextStockBalance, positiveReceiptQuantity } from './stock-balance';

describe('stock ledger balance checks', () => {
  it('accepts a resulting zero balance but rejects negative stock', () => {
    expect(nextStockBalance(1250n, -1250n)).toBe(0n);
    expect(() => nextStockBalance(1000n, -1001n)).toThrowError();
  });

  it('requires positive receipt quantity', () => {
    expect(positiveReceiptQuantity('2.125')).toBe(2125n);
    expect(() => positiveReceiptQuantity('0')).toThrowError();
    expect(() => positiveReceiptQuantity('-1')).toThrowError();
  });
});
