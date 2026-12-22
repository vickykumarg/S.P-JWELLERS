import {
  BadRequestException, ConflictException, ForbiddenException, Injectable, NotFoundException,
  ServiceUnavailableException, UnprocessableEntityException,
} from '@nestjs/common';
import { InvoiceStatus, PaymentDirection, PaymentMethod, Prisma } from '@prisma/client';
import { applyPayments, calculateGst, calculateLine, MakingCharge } from '@jewellery/billing-engine';
import { AuditService } from '../audit/audit.service';
import { PrismaService } from '../prisma/prisma.service';
import { formatFixedPoint } from '../common/fixed-point';
import { INDIAN_STATE_CODES } from '../common/india-state-codes';
import { BillingConfiguration, readBillingConfiguration } from './billing.config';
import { CreateReturnDto, InvoiceIssueDto, InvoicePreviewDto, SaveEstimateDto, UpdateTaxSettingsDto } from './billing.dto';
import { renderInvoicePrint } from './invoice-print';
import { defaultTaxSettings, parseTaxRules, resolveSupplyType, resolveTaxRule, TaxRule } from './tax-rules';

type BillingInput = Pick<InvoicePreviewDto, 'items' | 'currency' | 'customerId' | 'placeOfSupplyStateCode' | 'discountPaise'>;
type CalculatedLine = {
  item: Prisma.ItemGetPayload<{}>;
  quantity: string;
  quantityMilli: string;
  rateSnapshot: { ratePaisePerGram: string; source: string; effectiveAt: string } | null;
  components: { metalPaise: string; makingPaise: string; stonePaise: string; totalPaise: string };
  hsnCode: string | null;
  taxCategory: string;
  taxRule: TaxRule;
  pricesTaxInclusive: boolean;
  lineDiscountPaise: string;
  lineAmountPaise: string;
  taxablePaise: string;
  taxPaise: string;
  totalPaise: string;
  taxBreakup: { name: string; rateBasisPoints: string; amountPaise: string }[];
};

const SERVICE_CATEGORIES = new Set(['REPAIR_SERVICE', 'POLISHING_SERVICE', 'JOB_WORK']);
const isFixedPriceCategory = (category: string) => category !== 'QUALIFYING_JEWELLERY';
const asJson = (value: unknown) => JSON.parse(JSON.stringify(value)) as Prisma.InputJsonValue;

@Injectable()
export class BillingService {
  constructor(private readonly prisma: PrismaService, private readonly audit: AuditService) {}

  async preview(dto: InvoicePreviewDto) {
    const calculation = await this.calculate(dto, this.prisma);
    return {
      ...calculation,
      currency: 'INR',
      productionReady: this.configuration().appEnvironment === 'production',
      warning: this.configuration().appEnvironment === 'production'
        ? null
        : 'Development invoice preview. Confirm HSN/SAC and effective tax rules before using any issued invoice for statutory reporting.',
    };
  }

  async saveEstimate(dto: SaveEstimateDto, actorId: string) {
    const calculation = await this.calculate(dto, this.prisma);
    const now = new Date();
    const financialYear = this.financialYear(now);
    return this.prisma.$transaction(async (tx) => {
      const number = await this.nextNumber(tx, `estimate:${financialYear}`, `${this.configuration().invoicePrefix}/EST`, financialYear);
      const estimate = await tx.posEstimate.create({
        data: {
          number,
          customerId: dto.customerId,
          actorId,
          snapshot: asJson({ input: this.inputSnapshot(dto), calculation }),
        },
      });
      await this.audit.write('billing.estimate.create', 'estimate', estimate.id, actorId, undefined, { number }, tx);
      return estimate;
    });
  }

  async listEstimates(page = 1, limit = 25) {
    const [data, total] = await this.prisma.$transaction([
      this.prisma.posEstimate.findMany({
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
        select: {
          id: true, number: true, status: true, createdAt: true, updatedAt: true,
          customer: { select: { id: true, name: true, phone: true } },
          invoiceId: true,
        },
      }),
      this.prisma.posEstimate.count(),
    ]);
    return { data, page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) };
  }

  async invoicePrintHtml(id: string) {
    const configuration = this.configuration();
    if (!configuration.invoicePdfEnabled) {
      throw new ServiceUnavailableException({ code: 'INVOICE_PRINT_DISABLED', message: 'Invoice print output is disabled by application configuration.' });
    }
    const invoice = await this.prisma.invoice.findUnique({
      where: { id },
      include: { lines: true, payments: { orderBy: { receivedAt: 'asc' } } },
    });
    if (!invoice) throw new NotFoundException('Invoice not found.');
    return renderInvoicePrint(invoice, configuration.appEnvironment !== 'production');
  }

  async getTaxSettings() {
    const configuration = this.configuration();
    const versions = await this.prisma.taxSettings.findMany({
      orderBy: { version: 'desc' },
      select: { version: true, approved: true, approvedAt: true, createdAt: true, config: true },
    });
    const current = versions[0];
    return {
      current: current ?? {
        version: 0,
        approved: false,
        approvedAt: null,
        createdAt: null,
        config: defaultTaxSettings(configuration),
      },
      versions,
      approvalRequired: configuration.gstApprovalGate,
      environment: configuration.appEnvironment,
    };
  }

  async updateTaxRules(dto: UpdateTaxSettingsDto, actorId: string) {
    const configuration = this.configuration();
    const latest = await this.prisma.taxSettings.findFirst({ orderBy: { version: 'desc' } });
    const baseConfig = latest?.config ?? defaultTaxSettings(configuration);
    const base = baseConfig && typeof baseConfig === 'object' && !Array.isArray(baseConfig)
      ? baseConfig as Prisma.JsonObject
      : {};
    const rules = dto.rules.map((rule) => ({
      ...rule,
      hsnCode: rule.hsnCode ?? null,
      effectiveTo: rule.effectiveTo ?? null,
    }));
    if (new Set(rules.map((rule) => rule.code)).size !== rules.length) {
      throw new BadRequestException({ code: 'GST_RULE_CODE_DUPLICATE', message: 'GST rule codes must be unique within a version.' });
    }
    const config = { ...base, schemaVersion: 1, rules };
    parseTaxRules(config);
    return this.prisma.$transaction(async (tx) => {
      const current = await tx.taxSettings.findFirst({ orderBy: { version: 'desc' }, select: { version: true } });
      const record = await tx.taxSettings.create({
        data: {
          version: (current?.version ?? 0) + 1,
          approved: false,
          config: asJson(config),
        },
      });
      await this.audit.write('gst.rules.update', 'tax-settings', record.id, actorId, undefined, {
        version: record.version,
        ruleCount: rules.length,
      }, tx);
      return { version: record.version, approved: record.approved, config: record.config };
    });
  }

  async approveTaxRules(version: number, actorId: string, reason: string) {
    const configuration = this.configuration();
    if (!configuration.gstApprovalGate) {
      throw new ForbiddenException({ code: 'GST_APPROVAL_NOT_REQUIRED', message: 'Development GST rules are versioned without an approval gate.' });
    }
    return this.prisma.$transaction(async (tx) => {
      const record = await tx.taxSettings.findUnique({ where: { version } });
      if (!record) throw new NotFoundException({ code: 'GST_VERSION_NOT_FOUND', message: 'GST rule version not found.' });
      parseTaxRules(record.config);
      const approved = await tx.taxSettings.update({
        where: { version },
        data: { approved: true, approvedBy: actorId, approvedAt: new Date() },
      });
      await this.audit.write('gst.rules.approve', 'tax-settings', approved.id, actorId, reason, { version }, tx);
      return { version: approved.version, approved: approved.approved, approvedAt: approved.approvedAt };
    });
  }

  async issueInvoice(dto: InvoiceIssueDto, actorId: string) {
    const configuration = this.configuration();
    if (!configuration.posFinalBillingEnabled || !configuration.invoiceGenerationEnabled) {
      throw new ServiceUnavailableException({
        code: 'INVOICE_GENERATION_DISABLED',
        message: 'Final billing and invoice generation are disabled by application configuration.',
      });
    }
    return this.prisma.$transaction(async (tx) => {
      let estimate: { id: string; status: string; snapshot: Prisma.JsonValue } | null = null;
      if (dto.estimateId) {
        estimate = await tx.posEstimate.findUnique({
          where: { id: dto.estimateId },
          select: { id: true, status: true, snapshot: true },
        });
        if (!estimate) throw new NotFoundException({ code: 'ESTIMATE_NOT_FOUND', message: 'Estimate not found.' });
        if (estimate.status !== 'DRAFT') {
          throw new ConflictException({ code: 'ESTIMATE_ALREADY_CONVERTED', message: 'Only a saved draft estimate can be converted.' });
        }
        const snapshot = estimate.snapshot as Prisma.JsonObject;
        if (JSON.stringify(snapshot.input) !== JSON.stringify(this.inputSnapshot(dto))) {
          throw new ConflictException({ code: 'ESTIMATE_INPUT_CHANGED', message: 'Recalculate and save a new estimate before issuing this invoice.' });
        }
      }

      const calculation = await this.calculate(dto, tx);
      const paymentInputs = dto.payments ?? [];
      const paymentResult = applyPayments(calculation.totalPaise, paymentInputs);
      const issuedAt = new Date();
      const financialYear = this.financialYear(issuedAt);
      const number = await this.nextNumber(tx, `invoice:${financialYear}`, configuration.invoicePrefix, financialYear);
      const customer = dto.customerId
        ? await tx.customer.findUnique({ where: { id: dto.customerId } })
        : null;
      if (dto.customerId && !customer) throw new NotFoundException({ code: 'CUSTOMER_NOT_FOUND', message: 'Customer not found.' });

      const invoice = await tx.invoice.create({
        data: {
          number,
          customerId: customer?.id,
          status: InvoiceStatus.ISSUED,
          currency: 'INR',
          subtotalPaise: BigInt(calculation.subtotalPaise),
          discountPaise: BigInt(calculation.discountPaise),
          taxablePaise: BigInt(calculation.taxablePaise),
          taxPaise: BigInt(calculation.taxPaise),
          totalPaise: BigInt(calculation.totalPaise),
          paidPaise: BigInt(paymentResult.paidPaise),
          placeOfSupplyStateCode: dto.placeOfSupplyStateCode,
          financialYear,
          customerType: customer?.type ?? 'B2C',
          customerGstin: customer?.gstin,
          customerSnapshot: customer ? asJson({
            name: customer.name, phone: customer.phone, email: customer.email, address: customer.address,
            stateCode: customer.stateCode, gstin: customer.gstin, type: customer.type,
          }) : asJson({ name: 'Walk-in customer', stateCode: dto.placeOfSupplyStateCode, type: 'B2C' }),
          businessSnapshot: asJson(calculation.business),
          calculation: asJson(calculation),
          issuedAt,
          actorId,
          lines: {
            create: calculation.lines.map((line) => ({
              itemId: line.item.id,
              quantityMilli: BigInt(line.quantityMilli),
              description: line.item.name,
              lineTotalPaise: BigInt(line.lineAmountPaise),
              hsnCode: line.hsnCode,
              taxablePaise: BigInt(line.taxablePaise),
              taxPaise: BigInt(line.taxPaise),
              cgstPaise: BigInt(line.taxBreakup.find((tax) => tax.name === 'CGST')?.amountPaise ?? '0'),
              bgstPaise: BigInt(line.taxBreakup.find((tax) => tax.name === 'BGST')?.amountPaise ?? '0'),
              igstPaise: BigInt(line.taxBreakup.find((tax) => tax.name === 'IGST')?.amountPaise ?? '0'),
              taxBreakup: asJson(line.taxBreakup),
              calculation: asJson({
                sku: line.item.sku,
                name: line.item.name,
                metal: line.item.metal,
                purity: line.item.purity,
                netWeightGrams: line.item.netWeightGrams,
                stoneWeightGrams: line.item.stoneWeightGrams,
                rateSnapshot: line.rateSnapshot,
                quantity: line.quantity,
                components: line.components,
                hsnCode: line.hsnCode,
                taxCategory: line.taxCategory,
                taxRule: line.taxRule,
                priceInclusive: line.pricesTaxInclusive,
                discountPaise: line.lineDiscountPaise,
                taxablePaise: line.taxablePaise,
                taxPaise: line.taxPaise,
                taxBreakup: line.taxBreakup,
                totalPaise: line.totalPaise,
              }),
            })),
          },
          payments: {
            create: paymentInputs.map((payment) => ({
              amountPaise: BigInt(payment.amountPaise),
              method: payment.method as PaymentMethod,
              reference: payment.reference,
              externalReference: payment.externalReference,
              actorId,
            })),
          },
        },
        include: { lines: true, payments: true },
      });

      await this.consumeStock(tx, calculation.lines, invoice.number, actorId);
      if (estimate) {
        await tx.posEstimate.update({
          where: { id: estimate.id },
          data: { status: 'CONVERTED', invoiceId: invoice.id },
        });
      }
      await this.audit.write(
        'invoice.issue', 'invoice', invoice.id, actorId, undefined,
        { number, totalPaise: invoice.totalPaise.toString(), taxPaise: invoice.taxPaise.toString() }, tx,
      );
      if (paymentInputs.length) {
        await this.audit.write('invoice.payment.record', 'invoice', invoice.id, actorId, undefined, {
          paymentCount: paymentInputs.length,
          paidPaise: paymentResult.paidPaise,
        }, tx);
      }
      return {
        ...invoice,
        outstandingPaise: paymentResult.duePaise,
      };
    });
  }

  async recordPayments(invoiceId: string, payments: InvoiceIssueDto['payments'], actorId: string, reason: string) {
    if (!this.configuration().paymentRecordingEnabled) {
      throw new ServiceUnavailableException({ code: 'PAYMENT_RECORDING_DISABLED', message: 'Payment recording is disabled by application configuration.' });
    }
    if (!payments?.length) throw new BadRequestException({ code: 'PAYMENT_REQUIRED', message: 'At least one payment transaction is required.' });
    return this.prisma.$transaction(async (tx) => {
      const invoice = await tx.invoice.findUnique({ where: { id: invoiceId } });
      if (!invoice || invoice.status !== InvoiceStatus.ISSUED) throw new NotFoundException('Issued invoice not found.');
      const duePaise = invoice.totalPaise - invoice.paidPaise;
      const newPayments = applyPayments(duePaise.toString(), payments);
      await tx.invoicePayment.createMany({
        data: payments.map((payment) => ({
          invoiceId,
          amountPaise: BigInt(payment.amountPaise),
          method: payment.method as PaymentMethod,
          reference: payment.reference,
          externalReference: payment.externalReference,
          actorId,
        })),
      });
      const updated = await tx.invoice.update({
        where: { id: invoiceId },
        data: { paidPaise: invoice.paidPaise + BigInt(newPayments.paidPaise) },
        include: { payments: { orderBy: { receivedAt: 'asc' } } },
      });
      await this.audit.write('invoice.payment.record', 'invoice', invoiceId, actorId, reason, {
        paymentCount: payments.length,
        amountPaise: newPayments.paidPaise,
      }, tx);
      return { invoice: updated, outstandingPaise: newPayments.duePaise };
    });
  }

  async refundPayment(invoiceId: string, dto: { amountPaise: string; method: string; reference?: string; externalReference?: string; reason: string; reversalOfId?: string }, actorId: string) {
    if (!this.configuration().paymentRecordingEnabled) {
      throw new ServiceUnavailableException({ code: 'PAYMENT_RECORDING_DISABLED', message: 'Payment recording is disabled by application configuration.' });
    }
    return this.prisma.$transaction(async (tx) => {
      const invoice = await tx.invoice.findUnique({ where: { id: invoiceId } });
      if (!invoice || invoice.status !== InvoiceStatus.ISSUED) throw new NotFoundException('Issued invoice not found.');
      const refundPaise = BigInt(dto.amountPaise);
      if (refundPaise <= 0n || refundPaise > invoice.paidPaise) {
        throw new UnprocessableEntityException({ code: 'REFUND_EXCEEDS_PAID', message: 'Refund amount must be positive and cannot exceed the amount received.' });
      }
      const refund = await tx.invoicePayment.create({
        data: {
          invoiceId,
          amountPaise: refundPaise,
          direction: PaymentDirection.REFUND,
          method: dto.method as PaymentMethod,
          reference: dto.reference,
          externalReference: dto.externalReference,
          reversalOfId: dto.reversalOfId,
          actorId,
        },
      });
      const updated = await tx.invoice.update({
        where: { id: invoiceId },
        data: { paidPaise: invoice.paidPaise - refundPaise },
      });
      await this.audit.write('invoice.payment.refund', 'invoice', invoiceId, actorId, dto.reason, {
        paymentId: refund.id,
        amountPaise: refundPaise.toString(),
      }, tx);
      return { invoice: updated, refund, outstandingPaise: (updated.totalPaise - updated.paidPaise).toString() };
    });
  }

  async createReturn(dto: CreateReturnDto, actorId: string) {
    return this.prisma.$transaction(async (tx) => {
      const invoice = await tx.invoice.findUnique({
        where: { id: dto.invoiceId },
        include: { lines: { include: { item: true } } },
      });
      if (!invoice || invoice.status !== InvoiceStatus.ISSUED) throw new NotFoundException('Issued invoice not found.');
      if (new Set(dto.lines.map((line) => line.invoiceLineId)).size !== dto.lines.length) {
        throw new BadRequestException({ code: 'DUPLICATE_RETURN_LINE', message: 'Select each invoice line once and adjust its return quantity.' });
      }
      const previousReturns = await tx.returnRecord.findMany({
        where: { invoiceId: invoice.id, status: 'COMPLETED' },
        select: { lines: true },
      });
      const alreadyReturned = new Map<string, {
        quantityMilli: bigint;
        amountPaise: bigint;
        taxablePaise: bigint;
        taxPaise: bigint;
        creditPaise: bigint;
        taxBreakup: Map<string, bigint>;
      }>();
      for (const record of previousReturns) {
        if (!Array.isArray(record.lines)) continue;
        for (const entry of record.lines) {
          if (!entry || typeof entry !== 'object' || !('invoiceLineId' in entry)) continue;
          const value = entry as Prisma.JsonObject;
          const lineId = String(value.invoiceLineId);
          const previous = alreadyReturned.get(lineId) ?? {
            quantityMilli: 0n, amountPaise: 0n, taxablePaise: 0n, taxPaise: 0n, creditPaise: 0n,
            taxBreakup: new Map<string, bigint>(),
          };
          previous.quantityMilli += BigInt(String(value.quantityMilli ?? '0'));
          previous.amountPaise += BigInt(String(value.amountPaise ?? '0'));
          previous.taxablePaise += BigInt(String(value.taxablePaise ?? '0'));
          previous.taxPaise += BigInt(String(value.taxPaise ?? '0'));
          previous.creditPaise += BigInt(String(value.creditPaise ?? '0'));
          if (Array.isArray(value.taxBreakup)) {
            for (const component of value.taxBreakup) {
              if (!component || typeof component !== 'object' || !('name' in component)) continue;
              const componentValue = component as Prisma.JsonObject;
              const name = String(componentValue.name);
              previous.taxBreakup.set(name, (previous.taxBreakup.get(name) ?? 0n) + BigInt(String(componentValue.amountPaise ?? '0')));
            }
          }
          alreadyReturned.set(lineId, previous);
        }
      }
      const requestedLines = dto.lines.map((requested) => {
        const line = invoice.lines.find((candidate) => candidate.id === requested.invoiceLineId);
        if (!line) throw new BadRequestException({ code: 'RETURN_LINE_NOT_IN_INVOICE', message: 'A selected item is not part of this invoice.' });
        const quantityMilli = BigInt(requested.quantity) * 1000n;
        const previous = alreadyReturned.get(line.id) ?? {
          quantityMilli: 0n, amountPaise: 0n, taxablePaise: 0n, taxPaise: 0n, creditPaise: 0n,
          taxBreakup: new Map<string, bigint>(),
        };
        if (quantityMilli <= 0n || previous.quantityMilli + quantityMilli > line.quantityMilli) {
          throw new ConflictException({ code: 'RETURN_QUANTITY_EXCEEDED', message: `Return quantity exceeds the remaining invoiced quantity for ${line.description}.` });
        }
        const calculation = line.calculation as Prisma.JsonObject;
        const inclusive = calculation.priceInclusive === true;
        const completesReturn = previous.quantityMilli + quantityMilli === line.quantityMilli;
        const amountPaise = completesReturn
          ? line.lineTotalPaise - previous.amountPaise
          : this.proportion(line.lineTotalPaise, quantityMilli, line.quantityMilli);
        const taxableTotal = line.taxablePaise ?? line.lineTotalPaise;
        const taxablePaise = completesReturn
          ? taxableTotal - previous.taxablePaise
          : this.proportion(taxableTotal, quantityMilli, line.quantityMilli);
        const taxTotal = line.taxPaise ?? 0n;
        const taxPaise = completesReturn
          ? taxTotal - previous.taxPaise
          : this.proportion(taxTotal, quantityMilli, line.quantityMilli);
        const creditTotal = inclusive ? line.lineTotalPaise : line.lineTotalPaise + taxTotal;
        const creditPaise = completesReturn
          ? creditTotal - previous.creditPaise
          : inclusive ? amountPaise : amountPaise + taxPaise;
        const originalBreakup = Array.isArray(line.taxBreakup) ? line.taxBreakup : [];
        let allocatedTax = 0n;
        const taxBreakup = originalBreakup.map((entry, index) => {
          if (!entry || typeof entry !== 'object') return entry;
          const component = entry as Prisma.JsonObject;
          const name = String(component.name ?? '');
          const originalAmount = BigInt(String(component.amountPaise ?? '0'));
          const componentAmount = index === originalBreakup.length - 1
            ? taxPaise - allocatedTax
            : completesReturn
              ? originalAmount - (previous.taxBreakup.get(name) ?? 0n)
              : this.proportion(originalAmount, quantityMilli, line.quantityMilli);
          allocatedTax += componentAmount;
          return { ...component, amountPaise: componentAmount.toString() };
        });
        return {
          line,
          quantityMilli,
          amountPaise,
          taxablePaise,
          taxPaise,
          creditPaise,
          taxBreakup,
          calculation,
        };
      });
      const amountPaise = requestedLines.reduce((sum, line) => sum + line.creditPaise, 0n);
      const taxPaise = requestedLines.reduce((sum, line) => sum + line.taxPaise, 0n);
      const refundPaise = BigInt(dto.refundPaise ?? '0');
      if (refundPaise > amountPaise || refundPaise > invoice.paidPaise) {
        throw new UnprocessableEntityException({
          code: 'REFUND_EXCEEDS_RETURN_OR_PAID',
          message: 'Refund cannot exceed the return credit or the amount received on this invoice.',
        });
      }
      if (refundPaise > 0n && !dto.refundMethod) {
        throw new BadRequestException({ code: 'REFUND_METHOD_REQUIRED', message: 'Choose a refund method.' });
      }

      const financialYear = invoice.financialYear ?? this.financialYear(new Date());
      const returnReference = await this.nextNumber(
        tx, `return:${financialYear}`, `${this.configuration().invoicePrefix}/RET`, financialYear,
      );
      const creditNoteNumber = await this.nextNumber(
        tx, `credit-note:${financialYear}`, `${this.configuration().invoicePrefix}/CN`, financialYear,
      );
      const lineSnapshot = requestedLines.map((entry) => ({
        invoiceLineId: entry.line.id,
        itemId: entry.line.itemId,
        description: entry.line.description,
        hsnCode: entry.line.hsnCode,
        quantityMilli: entry.quantityMilli.toString(),
        taxablePaise: entry.taxablePaise.toString(),
        taxPaise: entry.taxPaise.toString(),
        amountPaise: entry.amountPaise.toString(),
        creditPaise: entry.creditPaise.toString(),
        taxBreakup: entry.taxBreakup,
        originalCalculation: entry.calculation,
      }));
      const returnedTaxComponents = new Map<string, bigint>();
      for (const returned of requestedLines) {
        for (const component of returned.taxBreakup) {
          if (!component || typeof component !== 'object' || !('name' in component)) continue;
          const value = component as Prisma.JsonObject;
          const name = String(value.name);
          returnedTaxComponents.set(
            name,
            (returnedTaxComponents.get(name) ?? 0n) + BigInt(String(value.amountPaise ?? '0')),
          );
        }
      }
      const record = await tx.returnRecord.create({
        data: {
          reference: returnReference,
          invoiceId: invoice.id,
          status: 'COMPLETED',
          reason: dto.reason.trim(),
          amountPaise,
          taxPaise,
          refundPaise,
          actorId,
          lines: asJson(lineSnapshot),
          creditNote: {
            create: {
              number: creditNoteNumber,
              amountPaise,
              taxPaise,
              cgstPaise: returnedTaxComponents.get('CGST') ?? 0n,
              bgstPaise: returnedTaxComponents.get('BGST') ?? 0n,
              igstPaise: returnedTaxComponents.get('IGST') ?? 0n,
              snapshot: asJson({
                invoiceNumber: invoice.number,
                originalInvoiceId: invoice.id,
                placeOfSupplyStateCode: invoice.placeOfSupplyStateCode,
                financialYear,
                lines: lineSnapshot,
                taxPaise: taxPaise.toString(),
              }),
            },
          },
        },
        include: { creditNote: true },
      });

      for (const returned of requestedLines) {
        const taxCategory = String(returned.calculation.taxCategory ?? 'QUALIFYING_JEWELLERY');
        if (SERVICE_CATEGORIES.has(taxCategory)) continue;
        await tx.item.update({
          where: { id: returned.line.itemId },
          data: {
            stockBalanceMilli: { increment: returned.quantityMilli },
            inventoryVersion: { increment: 1 },
          },
        });
        await tx.stockMovement.create({
          data: {
            itemId: returned.line.itemId,
            type: 'RETURN',
            quantityDeltaMilli: returned.quantityMilli,
            reference: returnReference,
            reason: dto.reason.trim(),
            actorId,
          },
        });
      }
      if (refundPaise > 0n) {
        await tx.invoicePayment.create({
          data: {
            invoiceId: invoice.id,
            amountPaise: refundPaise,
            direction: PaymentDirection.REFUND,
            method: dto.refundMethod as PaymentMethod,
            reference: dto.refundReference,
            actorId,
          },
        });
        await tx.invoice.update({
          where: { id: invoice.id },
          data: { paidPaise: invoice.paidPaise - refundPaise },
        });
      }
      await this.audit.write('invoice.return.create', 'return', record.id, actorId, dto.reason.trim(), {
        reference: returnReference,
        creditNoteNumber,
        amountPaise: amountPaise.toString(),
        refundPaise: refundPaise.toString(),
      }, tx);
      return record;
    });
  }

  private async calculate(dto: BillingInput, database: Prisma.TransactionClient | PrismaService) {
    const configuration = this.configuration();
    if (!configuration.gstEngineEnabled) {
      throw new ServiceUnavailableException({ code: 'GST_ENGINE_DISABLED', message: 'GST calculations are disabled by application configuration.' });
    }
    if (!INDIAN_STATE_CODES.has(dto.placeOfSupplyStateCode)) {
      throw new BadRequestException({ code: 'INVALID_PLACE_OF_SUPPLY', message: 'Select a valid Indian state of supply.' });
    }
    if (dto.currency !== configuration.currency) {
      throw new UnprocessableEntityException({ code: 'CURRENCY_NOT_SUPPORTED', message: `Only ${configuration.currency} is supported.` });
    }
    if (new Set(dto.items.map((line) => line.itemId)).size !== dto.items.length) {
      throw new BadRequestException({ code: 'DUPLICATE_INVOICE_ITEM', message: 'Add each catalogue item once and adjust its quantity.' });
    }

    const settings = await database.taxSettings.findFirst({
      where: configuration.gstApprovalGate ? { approved: true } : {},
      orderBy: { version: 'desc' },
    });
    if (configuration.gstApprovalGate && !settings) {
      throw new ServiceUnavailableException({
        code: 'GST_RULES_NOT_APPROVED',
        message: 'Production billing requires an approved, versioned GST rule set.',
      });
    }
    const taxConfiguration = settings?.config ?? defaultTaxSettings(configuration);
    const rules = parseTaxRules(taxConfiguration);
    const business = taxConfiguration && typeof taxConfiguration === 'object' && 'business' in taxConfiguration
      ? taxConfiguration.business
      : defaultTaxSettings(configuration).business;
    const requestedIds = dto.items.map((line) => line.itemId);
    const items = await database.item.findMany({
      where: { id: { in: requestedIds }, status: 'ACTIVE' },
    });
    const byId = new Map(items.map((item) => [item.id, item]));
    const missing = requestedIds.find((id) => !byId.has(id));
    if (missing) {
      throw new UnprocessableEntityException({ code: 'ITEM_UNAVAILABLE', message: 'One or more requested items are unavailable.' });
    }

    const supply = resolveSupplyType(configuration.businessStateCode, dto.placeOfSupplyStateCode);
    if (supply === 'INTRA_STATE' && !configuration.gstIntraStateEnabled) {
      throw new ServiceUnavailableException({ code: 'INTRA_STATE_GST_DISABLED', message: 'Intra-state GST billing is disabled.' });
    }
    if (supply === 'INTER_STATE' && !configuration.gstInterStateEnabled) {
      throw new ServiceUnavailableException({ code: 'INTER_STATE_GST_DISABLED', message: 'Inter-state GST billing is disabled.' });
    }

    const effectiveAt = new Date();
    const taxByItem = new Map<string, TaxRule>();
    for (const item of items) {
      taxByItem.set(item.id, resolveTaxRule(
        rules,
        item.taxCategory,
        item.hsnCode,
        effectiveAt,
        configuration.appEnvironment === 'production',
      ));
    }

    const metalItems = items.filter((item) => item.taxCategory === 'QUALIFYING_JEWELLERY');
    const ratePairs = [...new Map(metalItems.map((item) => [`${item.metal}:${item.purity}`, { metal: item.metal, purity: item.purity }])).values()];
    const rates = ratePairs.length
      ? await database.metalRate.findMany({
        where: { effectiveAt: { lte: effectiveAt }, OR: ratePairs },
        orderBy: [{ effectiveAt: 'desc' }, { createdAt: 'desc' }],
      })
      : [];
    const currentRate = new Map<string, (typeof rates)[number]>();
    for (const rate of rates) {
      const key = `${rate.metal}:${rate.purity}`;
      if (!currentRate.has(key)) currentRate.set(key, rate);
    }

    const lines: CalculatedLine[] = [];
    for (const requested of dto.items) {
      const item = byId.get(requested.itemId)!;
      const taxRule = taxByItem.get(item.id)!;
      let components: CalculatedLine['components'];
      let rateSnapshot: CalculatedLine['rateSnapshot'] = null;
      if (isFixedPriceCategory(item.taxCategory)) {
        if (!item.displayPricePaise || item.displayPricePaise <= 0n) {
          throw new UnprocessableEntityException({
            code: 'FIXED_PRICE_REQUIRED',
            message: `${item.name} requires a positive fixed unit price for ${item.taxCategory} billing.`,
          });
        }
        const total = item.displayPricePaise * BigInt(requested.quantity);
        components = { metalPaise: '0', makingPaise: '0', stonePaise: '0', totalPaise: total.toString() };
      } else {
        const rate = currentRate.get(`${item.metal}:${item.purity}`);
        if (!rate) {
          throw new UnprocessableEntityException({
            code: 'RATE_UNAVAILABLE',
            message: `No active rate is configured for ${item.metal} ${item.purity}.`,
          });
        }
        const making = this.makingCharge(item.makingChargeMode, formatFixedPoint(item.makingChargeValueScaled, 4));
        try {
          components = calculateLine({
            netWeightGrams: formatFixedPoint(item.netWeightMilli, 3),
            quantity: requested.quantity,
            ratePaisePerGram: rate.ratePaise.toString(),
            making,
            stonePaise: item.stoneChargePaise.toString(),
          });
        } catch (error) {
          if (error instanceof RangeError) {
            throw new UnprocessableEntityException({ code: 'BILLING_CALCULATION_INVALID', message: error.message });
          }
          throw error;
        }
        rateSnapshot = {
          ratePaisePerGram: rate.ratePaise.toString(),
          source: rate.source,
          effectiveAt: rate.effectiveAt.toISOString(),
        };
      }
      lines.push({
        item,
        quantity: requested.quantity,
        quantityMilli: (BigInt(requested.quantity) * 1000n).toString(),
        rateSnapshot,
        components,
        hsnCode: item.hsnCode,
        taxCategory: item.taxCategory,
        taxRule,
        pricesTaxInclusive: item.pricesTaxInclusive || taxRule.pricesTaxInclusive,
        lineDiscountPaise: '0',
        lineAmountPaise: components.totalPaise,
        taxablePaise: '0',
        taxPaise: '0',
        totalPaise: '0',
        taxBreakup: [],
      });
    }

    const subtotalPaise = lines.reduce((sum, line) => sum + BigInt(line.components.totalPaise), 0n);
    const discountPaise = BigInt(dto.discountPaise ?? '0');
    if (discountPaise < 0n || discountPaise > subtotalPaise) {
      throw new UnprocessableEntityException({ code: 'DISCOUNT_EXCEEDS_SUBTOTAL', message: 'Discount must be between zero and the invoice subtotal.' });
    }
    let remainingDiscount = discountPaise;
    let taxablePaise = 0n;
    let taxPaise = 0n;
    let totalPaise = 0n;
    for (let index = 0; index < lines.length; index += 1) {
      const line = lines[index];
      const lineSubtotal = BigInt(line.components.totalPaise);
      const allocation = index === lines.length - 1
        ? remainingDiscount
        : subtotalPaise === 0n ? 0n : discountPaise * lineSubtotal / subtotalPaise;
      remainingDiscount -= allocation;
      const lineAmount = lineSubtotal - allocation;
      const tax = calculateGst(
        lineAmount.toString(),
        supply,
        {
          cgstBasisPoints: line.taxRule.cgstBasisPoints,
          bgstBasisPoints: line.taxRule.bgstBasisPoints,
          igstBasisPoints: line.taxRule.igstBasisPoints,
        },
        line.pricesTaxInclusive,
      );
      line.lineDiscountPaise = allocation.toString();
      line.lineAmountPaise = lineAmount.toString();
      line.taxablePaise = tax.taxablePaise;
      line.taxPaise = tax.taxPaise;
      line.totalPaise = tax.totalPaise;
      line.taxBreakup = tax.taxBreakup;
      taxablePaise += BigInt(tax.taxablePaise);
      taxPaise += BigInt(tax.taxPaise);
      totalPaise += BigInt(tax.totalPaise);
    }

    return {
      currency: 'INR',
      placeOfSupplyStateCode: dto.placeOfSupplyStateCode,
      supply,
      taxRuleVersion: settings?.version ?? 'environment',
      effectiveAt: effectiveAt.toISOString(),
      business,
      subtotalPaise: subtotalPaise.toString(),
      discountPaise: discountPaise.toString(),
      taxablePaise: taxablePaise.toString(),
      taxPaise: taxPaise.toString(),
      totalPaise: totalPaise.toString(),
      lines: lines.map((line) => ({
        ...line,
        item: {
          id: line.item.id,
          sku: line.item.sku,
          name: line.item.name,
          metal: line.item.metal,
          purity: line.item.purity,
          netWeightGrams: formatFixedPoint(line.item.netWeightMilli, 3),
          grossWeightGrams: formatFixedPoint(line.item.grossWeightMilli, 3),
          stoneWeightGrams: formatFixedPoint(line.item.stoneWeightMilli, 3),
          stockBalanceMilli: line.item.stockBalanceMilli.toString(),
        },
      })),
    };
  }

  private async consumeStock(
    tx: Prisma.TransactionClient,
    lines: { item: { id: string; name: string }; quantityMilli: string; taxCategory: string }[],
    reference: string,
    actorId: string,
  ) {
    for (const line of lines) {
      if (SERVICE_CATEGORIES.has(line.taxCategory)) continue;
      const quantityMilli = BigInt(line.quantityMilli);
      const stock = await tx.item.updateMany({
        where: { id: line.item.id, status: 'ACTIVE', stockBalanceMilli: { gte: quantityMilli } },
        data: {
          stockBalanceMilli: { decrement: quantityMilli },
          inventoryVersion: { increment: 1 },
        },
      });
      if (stock.count !== 1) {
        throw new ConflictException({ code: 'INSUFFICIENT_STOCK', message: `Insufficient stock for ${line.item.name}.` });
      }
      await tx.stockMovement.create({
        data: {
          itemId: line.item.id,
          type: 'SALE',
          quantityDeltaMilli: -quantityMilli,
          reference,
          reason: 'POS invoice issue',
          actorId,
        },
      });
    }
  }

  private async nextNumber(tx: Prisma.TransactionClient, name: string, prefix: string, financialYear: string) {
    let series = await tx.billSeries.findUnique({ where: { name } });
    if (!series) {
      try {
        series = await tx.billSeries.create({
          data: { name, prefix, financialYear, nextNumber: 1n },
        });
      } catch (error) {
        if (!(error instanceof Prisma.PrismaClientKnownRequestError) || error.code !== 'P2002') throw error;
        series = await tx.billSeries.findUnique({ where: { name } });
        if (!series) throw error;
      }
    }
    const allocated = series.nextNumber;
    const updated = await tx.billSeries.updateMany({
      where: { id: series.id, nextNumber: allocated },
      data: { nextNumber: { increment: 1n } },
    });
    if (updated.count !== 1) {
      throw new ConflictException({ code: 'INVOICE_NUMBER_CONFLICT', message: 'Another billing operation is allocating a number. Retry the request.' });
    }
    return `${prefix}/${financialYear}/${allocated.toString().padStart(6, '0')}`;
  }

  private financialYear(date: Date) {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Kolkata',
      year: 'numeric',
      month: '2-digit',
    }).formatToParts(date);
    const year = Number(parts.find((part) => part.type === 'year')?.value);
    const month = Number(parts.find((part) => part.type === 'month')?.value);
    const start = month >= 4 ? year : year - 1;
    return `${start}-${String(start + 1).slice(-2)}`;
  }

  private proportion(value: bigint, part: bigint, whole: bigint) {
    if (whole <= 0n) throw new RangeError('Invoice line quantity must be positive.');
    return (value * part + whole / 2n) / whole;
  }

  private inputSnapshot(dto: BillingInput) {
    return {
      items: dto.items.map((line) => ({ itemId: line.itemId, quantity: line.quantity })),
      currency: dto.currency,
      customerId: dto.customerId ?? null,
      placeOfSupplyStateCode: dto.placeOfSupplyStateCode,
      discountPaise: dto.discountPaise ?? '0',
    };
  }

  private configuration(): BillingConfiguration {
    return readBillingConfiguration();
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
