import { Body, Controller, Post, Req, UseGuards } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Request } from 'express';
import { AuthGuard } from '../auth/auth.guard';
import { RequirePermissions } from '../auth/permissions';
import { CreateReturnDto } from './billing.dto';
import { BillingService } from './billing.service';

@ApiTags('billing returns')
@Controller('returns')
@UseGuards(AuthGuard)
@RequirePermissions('invoice.return')
export class BillingReturnController {
  constructor(private readonly billing: BillingService) {}

  @Post()
  create(@Body() dto: CreateReturnDto, @Req() request: Request) {
    return this.billing.createReturn(dto, request.user!.id);
  }
}
