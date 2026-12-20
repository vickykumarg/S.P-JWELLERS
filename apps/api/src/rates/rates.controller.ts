import { Body, Controller, Get, Post, Query, Req, UseGuards } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Request } from 'express';
import { AuthGuard } from '../auth/auth.guard';
import { RequirePermissions } from '../auth/permissions';
import { CreateRateDto } from './rates.dto';
import { RatesService } from './rates.service';

@ApiTags('rates')
@Controller()
export class RatesController {
  constructor(private readonly rates: RatesService) {}

  @Get('public/rates/current')
  current() {
    return this.rates.current();
  }

  @Get('rates/current')
  @UseGuards(AuthGuard)
  @RequirePermissions('rate.read')
  currentAdmin() {
    return this.rates.current();
  }

  @Get('rates/history')
  @UseGuards(AuthGuard)
  @RequirePermissions('rate.read')
  history(@Query('metal') metal?: string, @Query('purity') purity?: string, @Query('limit') limit?: string) {
    return this.rates.history(metal, purity, Number(limit ?? 100));
  }

  @Post('rates')
  @UseGuards(AuthGuard)
  @RequirePermissions('rate.write')
  create(@Body() dto: CreateRateDto, @Req() request: Request) {
    return this.rates.create(dto, request.user!.id);
  }
}
