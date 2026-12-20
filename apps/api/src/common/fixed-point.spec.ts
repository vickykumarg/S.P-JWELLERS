import { describe, expect, it } from 'vitest';
import { formatFixedPoint, parseFixedPoint } from './fixed-point';

describe('MongoDB fixed-point values', () => {
  it('round-trips gram weights without floating-point conversion', () => {
    const stored = parseFixedPoint('123456789.123', 3);
    expect(stored).toBe(123456789123n);
    expect(formatFixedPoint(stored, 3)).toBe('123456789.123');
  });

  it('rejects values with more fractional digits than the stored scale', () => {
    expect(() => parseFixedPoint('1.0001', 3, 'Weight')).toThrowError();
  });
});
