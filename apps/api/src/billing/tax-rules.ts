import { BadRequestException, ServiceUnavailableException } from '@nestjs/common';
import { BillingConfiguration } from './billing.config';

export type TaxRule = {
  code: string;
  category: string;
  hsnCode: string | null;
  effectiveFrom: string;
  effectiveTo: string | null;
  cgstBasisPoints: string;
  bgstBasisPoints: string;
  igstBasisPoints: string;
  pricesTaxInclusive: boolean;
};

export function resolveSupplyType(supplierStateCode: string, placeOfSupplyStateCode: string): 'INTRA_STATE' | 'INTER_STATE' {
  return supplierStateCode === placeOfSupplyStateCode ? 'INTRA_STATE' : 'INTER_STATE';
}

export function defaultTaxSettings(configuration: BillingConfiguration) {
  return {
    schemaVersion: 1,
    business: {
      name: configuration.businessName,
      country: configuration.businessCountry,
      state: configuration.businessState,
      stateCode: configuration.businessStateCode,
      address: configuration.businessAddress,
      gstin: configuration.businessGstin,
    },
    rules: [{
      code: 'QUALIFYING_JEWELLERY_DEFAULT',
      category: 'QUALIFYING_JEWELLERY',
      hsnCode: null,
      effectiveFrom: '2000-01-01T00:00:00.000Z',
      effectiveTo: null,
      cgstBasisPoints: configuration.cgstBasisPoints,
      bgstBasisPoints: configuration.bgstBasisPoints,
      igstBasisPoints: configuration.igstBasisPoints,
      pricesTaxInclusive: false,
    }],
  };
}

export function parseTaxRules(value: unknown): TaxRule[] {
  if (!value || typeof value !== 'object' || !('rules' in value) || !Array.isArray(value.rules)) {
    throw new ServiceUnavailableException({
      code: 'TAX_RULES_INVALID',
      message: 'The current GST rule version is invalid. Correct it in GST settings before billing.',
    });
  }
  return value.rules.map((entry: unknown) => {
    if (!entry || typeof entry !== 'object') {
      throw new ServiceUnavailableException({ code: 'TAX_RULES_INVALID', message: 'A GST rule is invalid.' });
    }
    const rule = entry as Record<string, unknown>;
    const {
      code, category, hsnCode, effectiveFrom, effectiveTo,
      cgstBasisPoints, bgstBasisPoints, igstBasisPoints, pricesTaxInclusive,
    } = rule;
    const isPercent = (candidate: unknown): candidate is string =>
      typeof candidate === 'string' && /^\d{1,5}$/.test(candidate);
    if (
      typeof code !== 'string' || typeof category !== 'string' ||
      !(hsnCode === null || typeof hsnCode === 'string') ||
      typeof effectiveFrom !== 'string' || !(effectiveTo === null || typeof effectiveTo === 'string') ||
      typeof code === 'string' && !/^[A-Z0-9_-]{2,40}$/.test(code) ||
      typeof category === 'string' && !/^[A-Z0-9_-]{2,40}$/.test(category) ||
      typeof hsnCode === 'string' && !/^\d{4,8}$/.test(hsnCode) ||
      !isPercent(cgstBasisPoints) || !isPercent(bgstBasisPoints) || !isPercent(igstBasisPoints) ||
      typeof pricesTaxInclusive !== 'boolean'
    ) {
      throw new ServiceUnavailableException({ code: 'TAX_RULES_INVALID', message: 'A GST rule is invalid.' });
    }
    if (
      !Number.isFinite(Date.parse(effectiveFrom)) ||
      (effectiveTo !== null && !Number.isFinite(Date.parse(effectiveTo))) ||
      (effectiveTo !== null && Date.parse(effectiveTo) < Date.parse(effectiveFrom)) ||
      BigInt(cgstBasisPoints) + BigInt(bgstBasisPoints) > 10_000n ||
      BigInt(igstBasisPoints) > 10_000n
    ) {
      throw new ServiceUnavailableException({ code: 'TAX_RULES_INVALID', message: 'A GST rule has invalid dates or rates.' });
    }
    return {
      code,
      category,
      hsnCode,
      effectiveFrom,
      effectiveTo,
      cgstBasisPoints,
      bgstBasisPoints,
      igstBasisPoints,
      pricesTaxInclusive,
    };
  });
}

export function resolveTaxRule(
  rules: TaxRule[],
  category: string,
  hsnCode: string | null,
  effectiveAt: Date,
  requireExactHsn: boolean,
) {
  const eligible = rules
    .filter((rule) => rule.category === category)
    .filter((rule) => Date.parse(rule.effectiveFrom) <= effectiveAt.getTime())
    .filter((rule) => rule.effectiveTo === null || Date.parse(rule.effectiveTo) >= effectiveAt.getTime())
    .filter((rule) => rule.hsnCode === hsnCode || rule.hsnCode === null)
    .sort((left, right) => {
      if (left.hsnCode !== right.hsnCode) return left.hsnCode ? -1 : 1;
      return Date.parse(right.effectiveFrom) - Date.parse(left.effectiveFrom);
    });
  const resolved = eligible[0];
  if (!resolved || (requireExactHsn && (!hsnCode || resolved.hsnCode !== hsnCode))) {
    throw new BadRequestException({
      code: 'TAX_RULE_NOT_CONFIGURED',
      message: `No effective GST rule is configured for category ${category}${hsnCode ? ` and HSN/SAC ${hsnCode}` : ''}.`,
    });
  }
  return resolved;
}
