import { Body, Controller, Get, Param, Patch, Query, Req, UseGuards } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Request } from 'express';
import { AuthGuard } from '../auth/auth.guard';
import { RequirePermissions } from '../auth/permissions';
import { AdminListQueryDto, UpdateOrderStatusDto } from './admin.dto';
import { AdminService } from './admin.service';

@ApiTags('admin operations')
@Controller()
@UseGuards(AuthGuard)
export class AdminController {
  constructor(private readonly admin: AdminService) {}

  @Get('admin/dashboard')
  @RequirePermissions('report.sales.read')
  dashboard() {
    return this.admin.dashboard();
  }

  @Get('invoices')
  @RequirePermissions('invoice.read')
  invoices(@Query() query: AdminListQueryDto) {
    return this.admin.invoices(query);
  }

  @Get('invoices/:id')
  @RequirePermissions('invoice.read')
  invoice(@Param('id') id: string) {
    return this.admin.invoice(id);
  }

  @Get('admin/orders')
  @RequirePermissions('order.read')
  orders(@Query() query: AdminListQueryDto) {
    return this.admin.orders(query);
  }

  @Get('admin/orders/:id')
  @RequirePermissions('order.read')
  order(@Param('id') id: string) {
    return this.admin.order(id);
  }

  @Patch('admin/orders/:id/status')
  @RequirePermissions('order.fulfil')
  updateOrderStatus(@Param('id') id: string, @Body() dto: UpdateOrderStatusDto, @Req() request: Request) {
    return this.admin.updateOrderStatus(id, dto, request.user!.id);
  }

  @Get('payments')
  @RequirePermissions('payment.record')
  payments(@Query() query: AdminListQueryDto) {
    return this.admin.payments(query);
  }

  @Get('returns')
  @RequirePermissions('invoice.read')
  returns(@Query() query: AdminListQueryDto) {
    return this.admin.returns(query);
  }

  @Get('reports/sales')
  @RequirePermissions('report.sales.read')
  salesReport(@Query() query: AdminListQueryDto) {
    return this.admin.salesReport(query);
  }

  @Get('reports/collections')
  @RequirePermissions('report.sales.read')
  collectionsReport(@Query() query: AdminListQueryDto) {
    return this.admin.collectionsReport(query);
  }

  @Get('reports/dues')
  @RequirePermissions('report.sales.read')
  duesReport(@Query() query: AdminListQueryDto) {
    return this.admin.duesReport(query);
  }

  @Get('reports/stock')
  @RequirePermissions('stock.read')
  stockReport(@Query() query: AdminListQueryDto) {
    return this.admin.stockReport(query);
  }

  @Get('reports/tax-summary')
  @RequirePermissions('report.tax.read')
  taxReport(@Query() query: AdminListQueryDto) {
    return this.admin.taxReport(query);
  }

  @Get('audit-logs')
  @RequirePermissions('audit.read')
  auditLogs(@Query() query: AdminListQueryDto) {
    return this.admin.auditLogs(query);
  }

  @Get('notifications')
  @RequirePermissions('audit.read')
  notifications(@Query() query: AdminListQueryDto) {
    return this.admin.notifications(query);
  }

  @Get('settings')
  @RequirePermissions('settings.manage')
  settings() {
    return this.admin.settings();
  }
}
