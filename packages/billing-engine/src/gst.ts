import Decimal from 'decimal.js';

export type GstSupply = 'INTRA_STATE' | 'INTER_STATE';
export type GstComponentName = 'CGST' | 'BGST' | 'IGST';

export type GstRates = {
  cgstBasisPoints: string;
  bgstBasisPoints: string;
  igstBasisPoints: string;
};

const asMoney = (value: Decimal) => value.toDecimalPlaces(0, Decimal.ROUND_HALF_UP).toFixed(0);

function rate(value: string) {
  const parsed = new Decimal(value);
  if (!parsed.isFinite() || !parsed.isInteger() || parsed.isNegative() || parsed.greaterThan(10_000)) {
    throw new RangeError('GST rates must be between 0 and 10000 basis points.');
  }
  return parsed;
}

export function calculateGst(
  amountPaise: string,
  supply: GstSupply,
  rates: GstRates,
  priceInclusive = false,
) {
  const amount = new Decimal(amountPaise);
  if (!amount.isFinite() || !amount.isInteger() || amount.isNegative()) {
    throw new RangeError('Taxable amount must be a non-negative whole number of paise.');
  }

  const components: { name: GstComponentName; rate: Decimal }[] = supply === 'INTRA_STATE'
    ? [
      { name: 'CGST', rate: rate(rates.cgstBasisPoints) },
      { name: 'BGST', rate: rate(rates.bgstBasisPoints) },
    ]
    : [{ name: 'IGST', rate: rate(rates.igstBasisPoints) }];
  const combinedRate = components.reduce((sum, component) => sum.plus(component.rate), new Decimal(0));
  if (combinedRate.greaterThan(10_000)) throw new RangeError('Combined GST rates cannot exceed 10000 basis points.');

  const taxablePaise = priceInclusive
    ? asMoney(amount.mul(10_000).div(new Decimal(10_000).plus(combinedRate)))
    : asMoney(amount);
  const taxable = new Decimal(taxablePaise);
  const taxPaise = priceInclusive
    ? amount.minus(taxable).toDecimalPlaces(0, Decimal.ROUND_HALF_UP)
    : new Decimal(0);

  let allocatedTax = new Decimal(0);
  const taxBreakup = components.map((component, index) => {
    const componentTax = priceInclusive && index === components.length - 1
      ? taxPaise.minus(allocatedTax)
      : taxable.mul(component.rate).div(10_000).toDecimalPlaces(0, Decimal.ROUND_HALF_UP);
    allocatedTax = allocatedTax.plus(componentTax);
    return {
      name: component.name,
      rateBasisPoints: component.rate.toFixed(0),
      amountPaise: componentTax.toFixed(0),
    };
  });
  const totalTaxPaise = taxBreakup.reduce((sum, component) => sum.plus(component.amountPaise), new Decimal(0));
  const totalPaise = priceInclusive ? amount.toDecimalPlaces(0, Decimal.ROUND_HALF_UP) : taxable.plus(totalTaxPaise);

  return {
    taxablePaise,
    taxPaise: totalTaxPaise.toFixed(0),
    totalPaise: totalPaise.toFixed(0),
    taxBreakup,
    priceInclusive,
    supply,
  };
}
