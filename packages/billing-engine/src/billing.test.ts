import { describe, expect, it } from 'vitest';
import { applyPayments, calculateInvoice, calculateLine, calculateTax } from './billing';

describe('exact billing arithmetic', () => {
  it('calculates metal and making charges without binary floating point', () => {
    const result = calculateLine({
      netWeightGrams: '5.125',
      quantity: '2',
      ratePaisePerGram: '994000',
      making: { mode: 'PER_GRAM', valuePaisePerGram: '12500' },
      stonePaise: '0',
    });
    expect(result).toEqual({
      metalPaise: '10188500',
      makingPaise: '128125',
      stonePaise: '0',
      totalPaise: '10316625',
    });
  });

  it('rounds percentages to a whole paise using half-up', () => {
    expect(calculateTax('101', '125')).toBe('1');
    expect(calculateTax('100', '150')).toBe('2');
  });

  it('handles each making-charge mode', () => {
    const input = {
      netWeightGrams: '2',
      quantity: '1',
      ratePaisePerGram: '10000',
      stonePaise: '75',
    };
    expect(calculateLine({ ...input, making: { mode: 'PERCENT', valuePercent: '10' } }).totalPaise).toBe('22075');
    expect(calculateLine({ ...input, making: { mode: 'FIXED', valuePaise: '325' } }).totalPaise).toBe('20400');
  });

  it('applies explicitly supplied discount, taxes, exchange, advance and rounding rules', () => {
    const invoice = calculateInvoice({
      lines: [{ metalPaise: '10000', makingPaise: '1000', stonePaise: '0', totalPaise: '11000' }],
      discount: { mode: 'PERCENT', valuePercent: '5', maximumPercent: '5' },
      taxablePaise: '11000',
      taxDiscountTreatment: 'APPLY_TO_TAXABLE',
      taxes: [{ name: 'approved-tax-a', rateBasisPoints: '300' }, { name: 'approved-tax-b', rateBasisPoints: '200' }],
      exchangeCreditPaise: '1000',
      advancePaise: '500',
      rounding: { incrementPaise: '10', mode: 'HALF_UP' },
    });
    expect(invoice).toMatchObject({
      subtotalPaise: '11000',
      discountPaise: '550',
      taxablePaise: '10450',
      taxPaise: '523',
      exchangeCreditPaise: '1000',
      advancePaise: '500',
      totalPaise: '9470',
    });
  });

  it('blocks unapproved over-limit discounts and prevents payment overage', () => {
    const lines = [{ metalPaise: '1000', makingPaise: '0', stonePaise: '0', totalPaise: '1000' }];
    expect(() => calculateInvoice({
      lines, taxablePaise: '1000', taxDiscountTreatment:'APPLY_TO_TAXABLE', taxes: [],
      discount: { mode: 'FIXED_PAISE', valuePaise: '501', maximumPaise: '500' },
    })).toThrowError();
    expect(applyPayments('1000', [{amountPaise:'400',method:'CASH'},{amountPaise:'600',method:'UPI'}])).toEqual({
      paidPaise:'1000',duePaise:'0',creditPaise:'0',
    });
    expect(() => applyPayments('1000', [{amountPaise:'1001',method:'CASH'}])).toThrowError();
  });
});
