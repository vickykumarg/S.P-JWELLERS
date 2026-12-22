import { Body, Controller, Get, Header, Param, ParseIntPipe, Post, Req, UseGuards } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Request } from 'express';
import { AuthGuard } from '../auth/auth.guard';
import { RequirePermissions } from '../auth/permissions';
import { BillingService } from './billing.service';
import { AddPaymentsDto, InvoiceIssueDto, InvoicePreviewDto, RefundPaymentDto, SaveEstimateDto } from './billing.dto';

@ApiTags('billing')
@Controller('invoices')
@UseGuards(AuthGuard)
export class BillingController {
  constructor(private readonly billing: BillingService) {}

  @Post('preview')
  @RequirePermissions('invoice.create')
  preview(@Body() dto: InvoicePreviewDto) {
    return this.billing.preview(dto);
  }

  @Get('estimates')
  @RequirePermissions('invoice.read')
  estimates() {
    return this.billing.listEstimates();
  }

  @Post('estimates')
  @RequirePermissions('invoice.create')
  saveEstimate(@Body() dto: SaveEstimateDto, @Req() request: Request) {
    return this.billing.saveEstimate(dto, request.user!.id);
  }

  @Post()
  @RequirePermissions('invoice.create')
  issue(@Body() dto: InvoiceIssueDto, @Req() request: Request) {
    return this.billing.issueInvoice(dto, request.user!.id);
  }

  @Get(':id/print')
  @Header('content-type', 'text/html; charset=utf-8')
  @RequirePermissions('invoice.read')
  print(@Param('id') id: string) {
    return this.billing.invoicePrintHtml(id);
  }

  @Post(':id/payments')
  @RequirePermissions('payment.record')
  addPayments(@Param('id') id: string, @Body() dto: AddPaymentsDto, @Req() request: Request) {
    return this.billing.recordPayments(id, dto.payments, request.user!.id, dto.reason);
  }

  @Post(':id/refunds')
  @RequirePermissions('payment.refund')
  refund(@Param('id') id: string, @Body() dto: RefundPaymentDto, @Req() request: Request) {
    return this.billing.refundPayment(id, dto, request.user!.id);
  }
}
