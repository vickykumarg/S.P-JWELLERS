import { Body, Controller, Post, UseGuards } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { AuthGuard } from '../auth/auth.guard';
import { RequirePermissions } from '../auth/permissions';
import { BillingService } from './billing.service';
import { InvoicePreviewDto } from './billing.dto';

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

  @Post()
  @RequirePermissions('invoice.create')
  issue() {
    return this.billing.issueInvoice();
  }
}
