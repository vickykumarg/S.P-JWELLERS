import { Injectable, ServiceUnavailableException, UnprocessableEntityException } from '@nestjs/common';
import { Metal } from '@prisma/client';
import { calculateLine, MakingCharge } from '@jewellery/billing-engine';
import { PrismaService } from '../prisma/prisma.service';
import { formatFixedPoint } from '../common/fixed-point';
import { InvoicePreviewDto } from './billing.dto';

@Injectable()
export class BillingService {
  constructor(private readonly prisma: PrismaService) {}

  async preview(dto: InvoicePreviewDto) {
    if (dto.currency !== 'INR') {
      throw new UnprocessableEntityException({ code: 'CURRENCY_NOT_SUPPORTED', message: 'Only INR is supported.' });
    }
    const breakdown = [];
    for (const requested of dto.items) {
      const item = await this.prisma.item.findFirst({
        where: { id: requested.itemId, status: 'ACTIVE' },
        select: {
          id: true, sku: true, name: true, metal: true, purity: true, netWeightMilli: true,
          stoneChargePaise: true, makingChargeMode: true, makingChargeValueScaled: true,
        },
      });
      if (!item) throw new UnprocessableEntityException({ code: 'ITEM_UNAVAILABLE', message: 'One or more requested items are unavailable.' });
      const rate = await this.prisma.metalRate.findFirst({
        where: { metal: item.metal, purity: item.purity, effectiveAt: { lte: new Date() } },
        orderBy: [{ effectiveAt: 'desc' }, { createdAt: 'desc' }],
      });
      if (!rate) {
        throw new UnprocessableEntityException({ code: 'RATE_UNAVAILABLE', message: `No active rate is configured for ${item.metal} ${item.purity}.` });
      }
      const mode = this.makingCharge(item.makingChargeMode, formatFixedPoint(item.makingChargeValueScaled, 4));
      const result = calculateLine({
        netWeightGrams: formatFixedPoint(item.netWeightMilli, 3),
        quantity: requested.quantity,
        ratePaisePerGram: rate.ratePaise.toString(),
        making: mode,
        stonePaise: item.stoneChargePaise.toString(),
      });
      breakdown.push({
        itemId: item.id,
        sku: item.sku,
        name: item.name,
        quantity: requested.quantity,
        metal: item.metal,
        purity: item.purity,
        rateSnapshot: {
          ratePaisePerGram: rate.ratePaise.toString(),
          source: rate.source,
          effectiveAt: rate.effectiveAt.toISOString(),
          recordedAt: rate.createdAt.toISOString(),
        },
        components: result,
      });
    }
    const subtotalPaise = breakdown.reduce(
      (total, line) => total + BigInt(line.components.totalPaise),
      0n,
    );
    const approvedRules = await this.prisma.taxSettings.findFirst({
      where: { approved: true },
      orderBy: { version: 'desc' },
      select: { version: true, config: true },
    });
    return {
      currency: 'INR',
      breakdown,
      subtotalPaise: subtotalPaise.toString(),
      taxPaise: null,
      totalPaise: null,
      rulesVersion: approvedRules?.version ?? null,
      productionReady: false,
      warning: approvedRules
        ? 'Tax and invoice rules require a reviewed implementation before production issuance.'
        : 'No accountant-approved billing rules are configured. This is a non-binding estimate only.',
    };
  }

  async issueInvoice(): Promise<never> {
    throw new ServiceUnavailableException({
      code: 'BILLING_RULES_NOT_APPROVED',
      message: 'Invoice issuance is disabled until approved billing rules and sample-bill tests are configured.',
    });
  }

  private makingCharge(mode: string, value: string): MakingCharge {
    switch (mode) {
      case 'PER_GRAM_PAISE':
        return { mode: 'PER_GRAM', valuePaisePerGram: value };
      case 'PERCENT':
        return { mode: 'PERCENT', valuePercent: value };
      case 'FIXED_PAISE':
        return { mode: 'FIXED', valuePaise: value };
      default:
        throw new UnprocessableEntityException({
          code: 'MAKING_CHARGE_CONFIGURATION_INVALID',
          message: `Item making-charge mode '${mode}' is not configured for billing.`,
        });
    }
  }
}
