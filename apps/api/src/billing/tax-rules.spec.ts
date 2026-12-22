import { describe, expect, it } from 'vitest';
import { parseTaxRules, resolveSupplyType, resolveTaxRule } from './tax-rules';

const config = {
  rules: [
    {
      code: 'JEWELLERY_DEFAULT',
      category: 'QUALIFYING_JEWELLERY',
      hsnCode: null,
      effectiveFrom: '2025-01-01T00:00:00.000Z',
      effectiveTo: null,
      cgstBasisPoints: '150',
      bgstBasisPoints: '150',
      igstBasisPoints: '300',
      pricesTaxInclusive: false,
    },
    {
      code: 'HSN_7113',
      category: 'QUALIFYING_JEWELLERY',
      hsnCode: '7113',
      effectiveFrom: '2026-01-01T00:00:00.000Z',
      effectiveTo: null,
      cgstBasisPoints: '150',
      bgstBasisPoints: '150',
      igstBasisPoints: '300',
      pricesTaxInclusive: true,
    },
  ],
};

describe('versioned GST rule resolution', () => {
  it('uses the POS place-of-supply state, not the customer billing address', () => {
    expect(resolveSupplyType('10', '10')).toBe('INTRA_STATE');
    expect(resolveSupplyType('10', '20')).toBe('INTER_STATE');
    expect(resolveSupplyType('10', '09')).toBe('INTER_STATE');
  });

  it('prefers an active HSN/SAC-specific rule over its category default', () => {
    const rules = parseTaxRules(config);
    expect(resolveTaxRule(rules, 'QUALIFYING_JEWELLERY', '7113', new Date('2026-06-01'), true).code).toBe('HSN_7113');
  });

  it('rejects category fallback when production requires an exact HSN/SAC match', () => {
    const rules = parseTaxRules(config);
    expect(() => resolveTaxRule(rules, 'QUALIFYING_JEWELLERY', null, new Date('2026-06-01'), true)).toThrowError();
  });

  it('rejects malformed or out-of-period tax rules', () => {
    expect(() => parseTaxRules({ rules: [{ ...config.rules[0], effectiveTo: '2024-12-31T00:00:00.000Z' }] })).toThrowError();
  });
});
