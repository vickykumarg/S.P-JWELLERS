import Decimal from 'decimal.js';
export { calculateGst } from './gst';
export type { GstComponentName, GstRates, GstSupply } from './gst';

export type MakingCharge =
  | { mode: 'PER_GRAM'; valuePaisePerGram: string }
  | { mode: 'PERCENT'; valuePercent: string }
  | { mode: 'FIXED'; valuePaise: string };

export type BillingLineInput = {
  netWeightGrams: string;
  quantity: string;
  ratePaisePerGram: string;
  making: MakingCharge;
  stonePaise: string;
};

export type BillingLineResult = {
  metalPaise: string;
  makingPaise: string;
  stonePaise: string;
  totalPaise: string;
};

export type DiscountRule =
  | { mode: 'FIXED_PAISE'; valuePaise: string; maximumPaise: string }
  | { mode: 'PERCENT'; valuePercent: string; maximumPercent: string };

export type TaxComponent = { name: string; rateBasisPoints: string };

export type InvoiceCalculationInput = {
  lines: BillingLineResult[];
  discount?: DiscountRule;
  taxablePaise: string;
  taxDiscountTreatment: 'APPLY_TO_TAXABLE' | 'DO_NOT_APPLY_TO_TAXABLE';
  taxes: TaxComponent[];
  exchangeCreditPaise?: string;
  advancePaise?: string;
  rounding?: { incrementPaise: string; mode: 'HALF_UP' | 'UP' | 'DOWN' };
};

export type PaymentInput = { amountPaise: string; method: string };

const money = (value: Decimal) => value.toDecimalPlaces(0, Decimal.ROUND_HALF_UP).toFixed(0);

function nonnegative(value: string, field: string) {
  const parsed = new Decimal(value);
  if (!parsed.isFinite() || parsed.isNegative()) throw new RangeError(`${field} must be a non-negative decimal.`);
  return parsed;
}

export function calculateLine(input: BillingLineInput): BillingLineResult {
  const quantity = nonnegative(input.quantity, 'quantity');
  const weight = nonnegative(input.netWeightGrams, 'netWeightGrams');
  const rate = nonnegative(input.ratePaisePerGram, 'ratePaisePerGram');
  if (quantity.isZero() || weight.isZero() || rate.isZero()) throw new RangeError('Quantity, weight and rate must be greater than zero.');
  const metalValue = weight.mul(rate).mul(quantity);
  let makingValue: Decimal;
  switch (input.making.mode) {
    case 'PER_GRAM':
      makingValue = weight.mul(nonnegative(input.making.valuePaisePerGram, 'makingCharge')).mul(quantity);
      break;
    case 'PERCENT':
      makingValue = metalValue.mul(nonnegative(input.making.valuePercent, 'makingChargePercent')).div(100);
      break;
    case 'FIXED':
      makingValue = nonnegative(input.making.valuePaise, 'makingCharge').mul(quantity);
      break;
  }
  const metalPaise = money(metalValue);
  const makingPaise = money(makingValue);
  const stonePaise = money(nonnegative(input.stonePaise, 'stonePaise').mul(quantity));
  const totalPaise = new Decimal(metalPaise).plus(makingPaise).plus(stonePaise);
  return { metalPaise, makingPaise, stonePaise, totalPaise: money(totalPaise) };
}

export function calculateTax(taxablePaise: string, rateBasisPoints: string): string {
  return money(nonnegative(taxablePaise, 'taxablePaise').mul(nonnegative(rateBasisPoints, 'rateBasisPoints')).div(10_000));
}

export function calculateInvoice(input: InvoiceCalculationInput) {
  const subtotal = input.lines.reduce((sum, line) => sum.plus(nonnegative(line.totalPaise, 'lineTotalPaise')), new Decimal(0));
  const subtotalPaise = new Decimal(money(subtotal));
  const taxableBase = nonnegative(input.taxablePaise, 'taxablePaise');
  if (taxableBase.greaterThan(subtotalPaise)) throw new RangeError('Taxable amount cannot exceed the line subtotal.');

  let discount = new Decimal(0);
  if (input.discount?.mode === 'FIXED_PAISE') {
    const requested = nonnegative(input.discount.valuePaise, 'discountPaise');
    const maximum = nonnegative(input.discount.maximumPaise, 'maximumDiscountPaise');
    if (requested.greaterThan(maximum) || requested.greaterThan(subtotalPaise)) throw new RangeError('Fixed discount exceeds its approved limit.');
    discount = requested;
  } else if (input.discount?.mode === 'PERCENT') {
    const percent = nonnegative(input.discount.valuePercent, 'discountPercent');
    const maximum = nonnegative(input.discount.maximumPercent, 'maximumDiscountPercent');
    if (percent.greaterThan(maximum) || percent.greaterThan(100)) throw new RangeError('Percentage discount exceeds its approved limit.');
    discount = subtotalPaise.mul(percent).div(100);
  }
  const discountPaise = new Decimal(money(discount));
  const taxBaseAfterDiscount = input.taxDiscountTreatment === 'APPLY_TO_TAXABLE'
    ? Decimal.min(taxableBase, Decimal.max(0, taxableBase.minus(discountPaise)))
    : taxableBase;
  const taxes = input.taxes.map((tax) => ({
    name: tax.name,
    amountPaise: calculateTax(taxBaseAfterDiscount.toFixed(0), tax.rateBasisPoints),
  }));
  const taxPaise = taxes.reduce((sum, tax) => sum.plus(tax.amountPaise), new Decimal(0));
  const exchangeCredit = nonnegative(input.exchangeCreditPaise ?? '0', 'exchangeCreditPaise');
  const advance = nonnegative(input.advancePaise ?? '0', 'advancePaise');
  const beforeCredits = subtotalPaise.minus(discountPaise).plus(taxPaise);
  if (exchangeCredit.plus(advance).greaterThan(beforeCredits)) throw new RangeError('Credits cannot exceed the amount payable.');
  const unrounded = beforeCredits.minus(exchangeCredit).minus(advance);

  let payable = unrounded;
  if (input.rounding) {
    const increment = nonnegative(input.rounding.incrementPaise, 'roundingIncrementPaise');
    if (increment.isZero()) throw new RangeError('Rounding increment must be greater than zero.');
    const quotient = unrounded.div(increment);
    const decimalMode = input.rounding.mode === 'UP'
      ? Decimal.ROUND_UP
      : input.rounding.mode === 'DOWN'
        ? Decimal.ROUND_DOWN
        : Decimal.ROUND_HALF_UP;
    payable = quotient.toDecimalPlaces(0, decimalMode).mul(increment);
  }

  return {
    subtotalPaise: subtotalPaise.toFixed(0),
    discountPaise: discountPaise.toFixed(0),
    taxablePaise: taxBaseAfterDiscount.toFixed(0),
    taxes,
    taxPaise: taxPaise.toFixed(0),
    exchangeCreditPaise: exchangeCredit.toFixed(0),
    advancePaise: advance.toFixed(0),
    unroundedPayablePaise: unrounded.toFixed(0),
    totalPaise: payable.toFixed(0),
  };
}

export function applyPayments(totalPaise: string, payments: PaymentInput[], allowOverpayment = false) {
  const total = nonnegative(totalPaise, 'totalPaise');
  const paid = payments.reduce((sum, payment) => {
    const amount = nonnegative(payment.amountPaise, 'paymentAmountPaise');
    if (amount.isZero() || !payment.method.trim()) throw new RangeError('Payments need a positive amount and method.');
    return sum.plus(amount);
  }, new Decimal(0));
  if (!allowOverpayment && paid.greaterThan(total)) throw new RangeError('Payments exceed the invoice total.');
  return {
    paidPaise: money(paid),
    duePaise: money(Decimal.max(0, total.minus(paid))),
    creditPaise: money(Decimal.max(0, paid.minus(total))),
  };
}
