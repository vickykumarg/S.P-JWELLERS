import {
  BadRequestException, ConflictException, Injectable, NotFoundException,
} from '@nestjs/common';
import { InvoiceStatus, OrderStatus, Prisma } from '@prisma/client';
import { AuditService } from '../audit/audit.service';
import { PrismaService } from '../prisma/prisma.service';
import { readBillingConfiguration } from '../billing/billing.config';
import { AdminListQueryDto, UpdateOrderStatusDto } from './admin.dto';

const orderDetails = {
  id: true,
  number: true,
  status: true,
  paymentStatus: true,
  fulfilment: true,
  address: true,
  currency: true,
  totalPaise: true,
  createdAt: true,
  updatedAt: true,
  customer: { select: { id: true, name: true, phone: true, email: true } },
  lines: { select: { id: true, quantityMilli: true, unitPricePaise: true, snapshot: true } },
  statusHistory: {
    orderBy: { createdAt: 'desc' as const },
    select: {
      id: true, fromStatus: true, toStatus: true, reason: true, createdAt: true,
      actor: { select: { name: true, email: true } },
    },
  },
} satisfies Prisma.OrderSelect;

function pageArgs(query: AdminListQueryDto) {
  return { skip: (query.page - 1) * query.limit, take: query.limit };
}

function dateRange(query: AdminListQueryDto) {
  const to = query.to ? new Date(query.to) : new Date();
  const from = query.from ? new Date(query.from) : new Date(to.getTime() - 30 * 24 * 60 * 60 * 1000);
  if (from > to) throw new BadRequestException('The report start date must be before its end date.');
  return { from, to };
}

function amount(value: bigint | null | undefined) {
  return (value ?? 0n).toString();
}

function orderIdIsValid(id: string) {
  return /^[a-f\d]{24}$/i.test(id);
}

@Injectable()
export class AdminService {
  constructor(private readonly prisma: PrismaService, private readonly audit: AuditService) {}

  async dashboard() {
    const to = new Date();
    const from = new Date(to.getTime() - 30 * 24 * 60 * 60 * 1000);
    const [sales, payments, refunds, outstanding, credits, openOrders, outOfStockItems, activeItems] = await Promise.all([
      this.prisma.invoice.aggregate({
        where: { status: InvoiceStatus.ISSUED, issuedAt: { gte: from, lte: to } },
        _count: { _all: true },
        _sum: { totalPaise: true },
      }),
      this.prisma.invoicePayment.aggregate({
        where: { receivedAt: { gte: from, lte: to } },
        _sum: { amountPaise: true },
      }),
      this.prisma.invoicePayment.aggregate({
        where: { direction: 'REFUND', receivedAt: { gte: from, lte: to } },
        _sum: { amountPaise: true },
      }),
      this.prisma.invoice.aggregate({
        where: { status: InvoiceStatus.ISSUED },
        _sum: { totalPaise: true, paidPaise: true },
      }),
      this.prisma.creditNote.aggregate({ _sum: { amountPaise: true } }),
      this.prisma.order.count({
        where: { status: { in: [OrderStatus.PENDING_PAYMENT, OrderStatus.PAID, OrderStatus.PREPARING, OrderStatus.READY, OrderStatus.DISPATCHED] } },
      }),
      this.prisma.item.count({ where: { status: 'ACTIVE', stockBalanceMilli: { lte: 0n } } }),
      this.prisma.item.count({ where: { status: 'ACTIVE' } }),
    ]);
    const total = outstanding._sum.totalPaise ?? 0n;
    const paid = outstanding._sum.paidPaise ?? 0n;
    const creditNotes = credits._sum.amountPaise ?? 0n;
    const config = readBillingConfiguration();
    const invoiceIssuanceEnabled = config.gstEngineEnabled && config.posFinalBillingEnabled && config.invoiceGenerationEnabled;
    return {
      period: { from: from.toISOString(), to: to.toISOString() },
      sales: {
        invoiceCount: sales._count._all,
        totalPaise: amount(sales._sum.totalPaise),
        collectedPaise: amount((payments._sum.amountPaise ?? 0n) - (refunds._sum.amountPaise ?? 0n)),
        duePaise: amount(total > paid + creditNotes ? total - paid - creditNotes : 0n),
        refundedPaise: amount(refunds._sum.amountPaise),
      },
      orders: { open: openOrders },
      inventory: { activeItems, outOfStockItems },
      invoiceIssuanceEnabled,
      billingNotice: config.appEnvironment === 'production'
        ? 'Production billing uses approved, versioned GST rules and must be reconciled before statutory filing.'
        : 'Development billing is enabled. These test invoices are not statutory GST records.',
    };
  }

  async invoices(query: AdminListQueryDto) {
    const where: Prisma.InvoiceWhereInput = query.q
      ? { number: { contains: query.q.trim() } }
      : {};
    const [data, total] = await Promise.all([
      this.prisma.invoice.findMany({
        where,
        ...pageArgs(query),
        orderBy: { issuedAt: 'desc' },
        select: {
          id: true, number: true, status: true, currency: true, subtotalPaise: true,
          discountPaise: true, taxPaise: true, totalPaise: true, paidPaise: true, issuedAt: true,
          customer: { select: { name: true, phone: true } },
        },
      }),
      this.prisma.invoice.count({ where }),
    ]);
    return { data, page: query.page, limit: query.limit, total, totalPages: Math.max(1, Math.ceil(total / query.limit)) };
  }

  async invoice(id: string) {
    if (!orderIdIsValid(id)) throw new NotFoundException('Invoice not found.');
    const invoice = await this.prisma.invoice.findUnique({
      where: { id },
      include: {
        customer: { select: { name: true, phone: true, email: true, address: true } },
        lines: true,
        payments: { orderBy: { receivedAt: 'asc' } },
        returns: { include: { creditNote: true } },
      },
    });
    if (!invoice) throw new NotFoundException('Invoice not found.');
    return invoice;
  }

  async orders(query: AdminListQueryDto) {
    const where: Prisma.OrderWhereInput = {
      ...(query.q ? { number: { contains: query.q.trim() } } : {}),
      ...(query.status ? { status: query.status } : {}),
    };
    const [data, total] = await Promise.all([
      this.prisma.order.findMany({
        where,
        ...pageArgs(query),
        orderBy: { createdAt: 'desc' },
        select: orderDetails,
      }),
      this.prisma.order.count({ where }),
    ]);
    return { data, page: query.page, limit: query.limit, total, totalPages: Math.max(1, Math.ceil(total / query.limit)) };
  }

  async order(id: string) {
    if (!orderIdIsValid(id)) throw new NotFoundException('Order not found.');
    const order = await this.prisma.order.findUnique({ where: { id }, select: orderDetails });
    if (!order) throw new NotFoundException('Order not found.');
    return order;
  }

  async updateOrderStatus(id: string, dto: UpdateOrderStatusDto, actorId: string) {
    if (!orderIdIsValid(id)) throw new NotFoundException('Order not found.');
    return this.prisma.$transaction(async (tx) => {
      const current = await tx.order.findUnique({
        where: { id },
        include: { reservations: { where: { status: 'ACTIVE' } } },
      });
      if (!current) throw new NotFoundException('Order not found.');
      if (current.status === dto.status) return tx.order.findUnique({ where: { id }, select: orderDetails });

      const allowedNext: Partial<Record<OrderStatus, OrderStatus[]>> = {
        [OrderStatus.PAID]: [OrderStatus.PREPARING],
        [OrderStatus.PREPARING]: [OrderStatus.READY],
        [OrderStatus.READY]: [current.fulfilment === 'PICKUP' ? OrderStatus.COLLECTED : OrderStatus.DISPATCHED],
        [OrderStatus.DISPATCHED]: [OrderStatus.DELIVERED],
      };
      if (!allowedNext[current.status]?.includes(dto.status)) {
        throw new ConflictException({
          code: 'ORDER_TRANSITION_INVALID',
          message: `Order cannot move from ${current.status} to ${dto.status}.`,
        });
      }

      if (dto.status === OrderStatus.COLLECTED || dto.status === OrderStatus.DELIVERED) {
        if (current.paymentStatus !== 'PAID') {
          throw new ConflictException({ code: 'ORDER_NOT_PAID', message: 'Only paid orders can be fulfilled.' });
        }
        if (current.reservations.length === 0) {
          throw new ConflictException({ code: 'ORDER_STOCK_NOT_RESERVED', message: 'No active stock reservations exist for this order.' });
        }
        for (const reservation of current.reservations) {
          const stock = await tx.item.updateMany({
            where: { id: reservation.itemId, status: 'ACTIVE', stockBalanceMilli: { gte: reservation.quantityMilli } },
            data: {
              stockBalanceMilli: { decrement: reservation.quantityMilli },
              inventoryVersion: { increment: 1 },
            },
          });
          if (stock.count !== 1) {
            throw new ConflictException({ code: 'ORDER_STOCK_UNAVAILABLE', message: 'Reserved stock is no longer available.' });
          }
          await tx.stockMovement.create({
            data: {
              itemId: reservation.itemId,
              type: 'SALE',
              quantityDeltaMilli: -reservation.quantityMilli,
              reference: current.number,
              reason: `Online order fulfilled: ${dto.reason.trim()}`,
              actorId,
            },
          });
          await tx.stockReservation.update({
            where: { id: reservation.id },
            data: { status: 'CONSUMED' },
          });
        }
      }

      await tx.order.update({ where: { id }, data: { status: dto.status } });
      await tx.orderStatusHistory.create({
        data: { orderId: id, fromStatus: current.status, toStatus: dto.status, reason: dto.reason.trim(), actorId },
      });
      await this.audit.write(
        'order.status.update', 'order', id, actorId, dto.reason.trim(),
        { from: current.status, to: dto.status }, tx,
      );
      return tx.order.findUnique({ where: { id }, select: orderDetails });
    });
  }

  async payments(query: AdminListQueryDto) {
    const where: Prisma.InvoicePaymentWhereInput = query.from || query.to
      ? { receivedAt: { gte: dateRange(query).from, lte: dateRange(query).to } }
      : {};
    const data = await this.prisma.invoicePayment.findMany({
      where,
      ...pageArgs(query),
      orderBy: { receivedAt: 'desc' },
      select: {
        id: true, amountPaise: true, method: true, reference: true, receivedAt: true,
        invoice: { select: { id: true, number: true, totalPaise: true, paidPaise: true } },
        actor: { select: { name: true, email: true } },
      },
    });
    return { data, page: query.page, limit: query.limit };
  }

  async returns(query: AdminListQueryDto) {
    const data = await this.prisma.returnRecord.findMany({
      ...pageArgs(query),
      orderBy: { createdAt: 'desc' },
      select: {
        id: true, reference: true, status: true, reason: true, amountPaise: true, createdAt: true,
        invoice: { select: { id: true, number: true, customer: { select: { name: true, phone: true } } } },
        creditNote: { select: { number: true, amountPaise: true, issuedAt: true } },
      },
    });
    return { data, page: query.page, limit: query.limit };
  }

  async salesReport(query: AdminListQueryDto) {
    const range = dateRange(query);
    const where: Prisma.InvoiceWhereInput = {
      status: InvoiceStatus.ISSUED,
      issuedAt: { gte: range.from, lte: range.to },
    };
    const [summary, invoices] = await Promise.all([
      this.prisma.invoice.aggregate({
        where,
        _count: { _all: true },
        _sum: { subtotalPaise: true, discountPaise: true, taxPaise: true, totalPaise: true, paidPaise: true },
      }),
      this.prisma.invoice.findMany({
        where,
        ...pageArgs(query),
        orderBy: { issuedAt: 'desc' },
        select: {
          id: true, number: true, issuedAt: true, subtotalPaise: true, discountPaise: true,
          taxPaise: true, totalPaise: true, paidPaise: true,
          customer: { select: { name: true } },
        },
      }),
    ]);
    return {
      from: range.from.toISOString(),
      to: range.to.toISOString(),
      summary: {
        invoiceCount: summary._count._all,
        subtotalPaise: amount(summary._sum.subtotalPaise),
        discountPaise: amount(summary._sum.discountPaise),
        taxPaise: amount(summary._sum.taxPaise),
        totalPaise: amount(summary._sum.totalPaise),
        collectedPaise: amount(summary._sum.paidPaise),
      },
      data: invoices,
      page: query.page,
      limit: query.limit,
    };
  }

  async collectionsReport(query: AdminListQueryDto) {
    const range = dateRange(query);
    const where: Prisma.InvoicePaymentWhereInput = { receivedAt: { gte: range.from, lte: range.to } };
    const [summary, refunds, data] = await Promise.all([
      this.prisma.invoicePayment.aggregate({ where, _count: { _all: true }, _sum: { amountPaise: true } }),
      this.prisma.invoicePayment.aggregate({
        where: { ...where, direction: 'REFUND' },
        _count: { _all: true },
        _sum: { amountPaise: true },
      }),
      this.prisma.invoicePayment.findMany({
        where,
        ...pageArgs(query),
        orderBy: { receivedAt: 'desc' },
        select: {
          id: true, amountPaise: true, method: true, direction: true, reference: true,
          externalReference: true, receivedAt: true,
          invoice: { select: { number: true } },
        },
      }),
    ]);
    const total = summary._sum.amountPaise ?? 0n;
    const refunded = refunds._sum.amountPaise ?? 0n;
    return {
      from: range.from.toISOString(),
      to: range.to.toISOString(),
      summary: {
        transactionCount: summary._count._all,
        collectedPaise: amount(total - refunded),
        refundedPaise: amount(refunded),
      },
      data,
      page: query.page,
      limit: query.limit,
    };
  }

  async duesReport(query: AdminListQueryDto) {
    const where: Prisma.InvoiceWhereInput = { status: InvoiceStatus.ISSUED };
    const [summary, creditSummary, invoices] = await Promise.all([
      this.prisma.invoice.aggregate({ where, _sum: { totalPaise: true, paidPaise: true } }),
      this.prisma.creditNote.aggregate({ _sum: { amountPaise: true } }),
      this.prisma.invoice.findMany({
        where,
        ...pageArgs(query),
        orderBy: { issuedAt: 'desc' },
        select: {
          id: true, number: true, issuedAt: true, totalPaise: true, paidPaise: true,
          customer: { select: { name: true, phone: true } },
          returns: { select: { creditNote: { select: { amountPaise: true } } } },
        },
      }),
    ]);
    const total = summary._sum.totalPaise ?? 0n;
    const paid = summary._sum.paidPaise ?? 0n;
    const credits = creditSummary._sum.amountPaise ?? 0n;
    return {
      summary: { duePaise: amount(total > paid + credits ? total - paid - credits : 0n) },
      data: invoices
        .map((invoice) => {
          const creditPaise = invoice.returns.reduce((sum, record) => sum + (record.creditNote?.amountPaise ?? 0n), 0n);
          const due = invoice.totalPaise > invoice.paidPaise + creditPaise
            ? invoice.totalPaise - invoice.paidPaise - creditPaise
            : 0n;
          return {
            id: invoice.id,
            number: invoice.number,
            issuedAt: invoice.issuedAt,
            totalPaise: invoice.totalPaise,
            paidPaise: invoice.paidPaise,
            customer: invoice.customer,
            creditPaise: amount(creditPaise),
            duePaise: amount(due),
          };
        })
        .filter((invoice) => invoice.duePaise !== '0'),
      page: query.page,
      limit: query.limit,
    };
  }

  async stockReport(query: AdminListQueryDto) {
    const where: Prisma.ItemWhereInput = {
      status: 'ACTIVE',
      ...(query.q ? {
        OR: [
          { sku: { contains: query.q.trim() } },
          { name: { contains: query.q.trim() } },
        ],
      } : {}),
    };
    const [total, outOfStockItems, data] = await Promise.all([
      this.prisma.item.count({ where }),
      this.prisma.item.count({ where: { ...where, stockBalanceMilli: { lte: 0n } } }),
      this.prisma.item.findMany({
        where,
        ...pageArgs(query),
        orderBy: [{ stockBalanceMilli: 'asc' }, { name: 'asc' }],
        select: { id: true, sku: true, name: true, metal: true, purity: true, stockBalanceMilli: true },
      }),
    ]);
    return { total, outOfStockItems, data, page: query.page, limit: query.limit };
  }

  async taxReport(query: AdminListQueryDto) {
    const range = dateRange(query);
    const where: Prisma.InvoiceWhereInput = {
      status: InvoiceStatus.ISSUED,
      issuedAt: { gte: range.from, lte: range.to },
    };
    const [summary, lineTotals, hsnGroups, customerGroups, creditNotes] = await Promise.all([
      this.prisma.invoice.aggregate({
        where,
        _count: { _all: true },
        _sum: { taxablePaise: true, taxPaise: true },
      }),
      this.prisma.invoiceLine.aggregate({
        where: { invoice: where },
        _sum: { cgstPaise: true, bgstPaise: true, igstPaise: true },
      }),
      this.prisma.invoiceLine.groupBy({
        by: ['hsnCode'],
        where: { invoice: where },
        _count: { _all: true },
        _sum: { taxablePaise: true, taxPaise: true, cgstPaise: true, bgstPaise: true, igstPaise: true },
      }),
      this.prisma.invoice.groupBy({
        by: ['customerType'],
        where,
        _count: { _all: true },
        _sum: { taxablePaise: true, taxPaise: true },
      }),
      this.prisma.creditNote.aggregate({
        where: { issuedAt: { gte: range.from, lte: range.to } },
        _count: { _all: true },
        _sum: {
          amountPaise: true, taxPaise: true, cgstPaise: true, bgstPaise: true, igstPaise: true,
        },
      }),
    ]);
    const byCustomerType = new Map(customerGroups.map((group) => [group.customerType, group]));
    const b2b = byCustomerType.get('B2B');
    const b2c = byCustomerType.get('B2C');
    const hsnSummary = hsnGroups
      .filter((group) => group.hsnCode)
      .map((group) => ({
        hsnCode: group.hsnCode!,
        lineCount: group._count._all,
        taxablePaise: amount(group._sum.taxablePaise),
        taxPaise: amount(group._sum.taxPaise),
        cgstPaise: amount(group._sum.cgstPaise),
        bgstPaise: amount(group._sum.bgstPaise),
        igstPaise: amount(group._sum.igstPaise),
      }));
    return {
      from: range.from.toISOString(),
      to: range.to.toISOString(),
      invoiceCount: summary._count._all,
      taxablePaise: amount(summary._sum.taxablePaise),
      taxPaise: amount((summary._sum.taxPaise ?? 0n) - (creditNotes._sum.taxPaise ?? 0n)),
      taxComponentsPaise: {
        cgst: amount((lineTotals._sum.cgstPaise ?? 0n) - (creditNotes._sum.cgstPaise ?? 0n)),
        bgst: amount((lineTotals._sum.bgstPaise ?? 0n) - (creditNotes._sum.bgstPaise ?? 0n)),
        igst: amount((lineTotals._sum.igstPaise ?? 0n) - (creditNotes._sum.igstPaise ?? 0n)),
      },
      customerBreakdown: {
        b2b: {
          invoiceCount: b2b?._count._all ?? 0,
          taxablePaise: amount(b2b?._sum.taxablePaise),
          taxPaise: amount(b2b?._sum.taxPaise),
        },
        b2c: {
          invoiceCount: b2c?._count._all ?? 0,
          taxablePaise: amount(b2c?._sum.taxablePaise),
          taxPaise: amount(b2c?._sum.taxPaise),
        },
      },
      hsnSummary,
      data: hsnSummary,
      creditNotes: {
        count: creditNotes._count._all,
        amountPaise: amount(creditNotes._sum.amountPaise),
        taxPaise: amount(creditNotes._sum.taxPaise),
      },
      approvedRules: await this.prisma.taxSettings.findFirst({
        where: { approved: true },
        orderBy: { version: 'desc' },
        select: { version: true, approvedAt: true },
      }),
    };
  }

  async auditLogs(query: AdminListQueryDto) {
    const data = await this.prisma.auditLog.findMany({
      ...pageArgs(query),
      orderBy: { createdAt: 'desc' },
      select: {
        id: true, action: true, entity: true, entityId: true, reason: true, requestId: true, metadata: true, createdAt: true,
        actor: { select: { name: true, email: true } },
      },
    });
    return { data, page: query.page, limit: query.limit };
  }

  async notifications(query: AdminListQueryDto) {
    const data = await this.prisma.notificationLog.findMany({
      ...pageArgs(query),
      orderBy: { createdAt: 'desc' },
      select: {
        id: true, kind: true, reference: true, providerId: true, status: true,
        errorCode: true, attempts: true, createdAt: true, updatedAt: true,
      },
    });
    const outbox = await this.prisma.notificationOutbox.groupBy({
      by: ['status'],
      _count: { _all: true },
    });
    return { data, page: query.page, outbox };
  }

  async settings() {
    const [store, taxRules] = await Promise.all([
      this.prisma.storeSettings.findMany({ orderBy: { key: 'asc' }, select: { key: true, value: true, isPublic: true, updatedAt: true } }),
      this.prisma.taxSettings.findMany({
        orderBy: { version: 'desc' },
        select: { version: true, approved: true, approvedAt: true, createdAt: true },
      }),
    ]);
    return {
      store,
      taxRules,
      approvedTaxSettingsExist: taxRules.some((rule) => rule.approved),
      notice: 'Changing legal invoice or tax rules requires shop-owner/accountant approval and signed sample-bill tests.',
    };
  }
}
