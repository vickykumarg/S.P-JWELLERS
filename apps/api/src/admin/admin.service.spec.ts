import { describe, expect, it, vi } from 'vitest';
import { InvoiceStatus, Prisma } from '@prisma/client';
import { AdminService } from './admin.service';
import { AuditService } from '../audit/audit.service';
import { PrismaService } from '../prisma/prisma.service';

describe('admin dashboard aggregates', () => {
  it('uses the recent period for sales and collections, but all issued invoices for dues', async () => {
    const invoiceArguments: Prisma.InvoiceAggregateArgs[] = [];
    const paymentArguments: Prisma.InvoicePaymentAggregateArgs[] = [];
    const invoiceAggregate = vi.fn(async (args: Prisma.InvoiceAggregateArgs) => {
      invoiceArguments.push(args);
      return invoiceArguments.length === 1
        ? { _count: { _all: 2 }, _sum: { totalPaise: 15000n } }
        : { _sum: { totalPaise: 100000n, paidPaise: 30000n } };
    });
    const paymentAggregate = vi.fn(async (args: Prisma.InvoicePaymentAggregateArgs) => {
      paymentArguments.push(args);
      return { _sum: { amountPaise: args.where?.direction === 'REFUND' ? 2000n : 12000n } };
    });
    const creditNoteAggregate = vi.fn(async () => ({ _sum: { amountPaise: 5000n } }));
    const orderCount = vi.fn(async (_args: Prisma.OrderCountArgs) => 1);
    let itemCountCalls = 0;
    const itemCount = vi.fn(async (_args: Prisma.ItemCountArgs) => ++itemCountCalls === 1 ? 1 : 3);
    const prisma = {
      invoice: { aggregate: invoiceAggregate },
      invoicePayment: { aggregate: paymentAggregate },
      creditNote: { aggregate: creditNoteAggregate },
      order: { count: orderCount },
      item: { count: itemCount },
    } as unknown as PrismaService;
    const service = new AdminService(prisma, {} as AuditService);

    const result = await service.dashboard();

    expect(result.sales).toEqual({
      invoiceCount: 2,
      totalPaise: '15000',
      collectedPaise: '10000',
      duePaise: '65000',
      refundedPaise: '2000',
    });
    const period = {
      gte: new Date(result.period.from),
      lte: new Date(result.period.to),
    };
    expect(invoiceArguments[0].where?.issuedAt).toEqual(period);
    expect(paymentArguments[0].where?.receivedAt).toEqual(period);
    expect(paymentArguments[1].where?.direction).toBe('REFUND');
    expect(invoiceArguments[1].where).toEqual({ status: InvoiceStatus.ISSUED });
  });
});
