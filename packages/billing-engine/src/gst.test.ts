import { describe, expect, it } from 'vitest';
import { calculateGst } from './gst';

const defaultRates = {
  cgstBasisPoints: '150',
  bgstBasisPoints: '150',
  igstBasisPoints: '300',
};

describe('India GST calculation', () => {
  it('splits Bihar intra-state tax into CGST and BGST only', () => {
    expect(calculateGst('100000', 'INTRA_STATE', defaultRates)).toMatchObject({
      taxablePaise: '100000',
      taxPaise: '3000',
      totalPaise: '103000',
      taxBreakup: [
        { name: 'CGST', rateBasisPoints: '150', amountPaise: '1500' },
        { name: 'BGST', rateBasisPoints: '150', amountPaise: '1500' },
      ],
    });
  });

  it('uses IGST only for interstate supply', () => {
    expect(calculateGst('100000', 'INTER_STATE', defaultRates)).toMatchObject({
      taxablePaise: '100000',
      taxPaise: '3000',
      totalPaise: '103000',
      taxBreakup: [{ name: 'IGST', rateBasisPoints: '300', amountPaise: '3000' }],
    });
  });

  it('extracts tax from a tax-inclusive price without changing the displayed total', () => {
    expect(calculateGst('103000', 'INTRA_STATE', defaultRates, true)).toMatchObject({
      taxablePaise: '100000',
      taxPaise: '3000',
      totalPaise: '103000',
    });
  });

  it('rejects invalid rates and negative taxable values', () => {
    expect(() => calculateGst('-1', 'INTER_STATE', defaultRates)).toThrowError();
    expect(() => calculateGst('100', 'INTRA_STATE', { ...defaultRates, cgstBasisPoints: '10001' })).toThrowError();
  });
});
