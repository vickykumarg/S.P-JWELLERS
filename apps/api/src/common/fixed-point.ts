import { BadRequestException } from '@nestjs/common';

export function parseFixedPoint(value: string, precision: number, label = 'Value'): bigint {
  const pattern = new RegExp(`^(-?)(\\d+)(?:\\.(\\d{1,${precision}}))?$`);
  const match = pattern.exec(value);
  if (!match) {
    throw new BadRequestException({ code: 'INVALID_FIXED_POINT', message: `${label} has too many decimal places or an invalid format.` });
  }
  const factor = 10n ** BigInt(precision);
  const magnitude = BigInt(match[2]) * factor + BigInt((match[3] ?? '').padEnd(precision, '0') || '0');
  return match[1] === '-' ? -magnitude : magnitude;
}

export function formatFixedPoint(value: bigint, precision: number): string {
  const negative = value < 0n;
  const magnitude = negative ? -value : value;
  const factor = 10n ** BigInt(precision);
  const whole = (magnitude / factor).toString();
  const fraction = (magnitude % factor).toString().padStart(precision, '0').replace(/0+$/, '');
  return `${negative ? '-' : ''}${whole}${fraction ? `.${fraction}` : ''}`;
}
