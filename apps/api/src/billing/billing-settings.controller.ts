import { Body, Controller, Get, Param, ParseIntPipe, Post, Req, UseGuards } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Request } from 'express';
import { AuthGuard } from '../auth/auth.guard';
import { RequirePermissions } from '../auth/permissions';
import { ApproveTaxRulesDto, UpdateTaxSettingsDto } from './billing.dto';
import { BillingService } from './billing.service';

@ApiTags('billing settings')
@Controller('settings/gst')
@UseGuards(AuthGuard)
@RequirePermissions('settings.manage')
export class BillingSettingsController {
  constructor(private readonly billing: BillingService) {}

  @Get()
  get() {
    return this.billing.getTaxSettings();
  }

  @Post()
  update(@Body() dto: UpdateTaxSettingsDto, @Req() request: Request) {
    return this.billing.updateTaxRules(dto, request.user!.id);
  }

  @Post(':version/approve')
  approve(
    @Param('version', ParseIntPipe) version: number,
    @Body() dto: ApproveTaxRulesDto,
    @Req() request: Request,
  ) {
    return this.billing.approveTaxRules(version, request.user!.id, dto.reason);
  }
}
