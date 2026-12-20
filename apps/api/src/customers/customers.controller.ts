import { Body, Controller, Get, Param, ParseIntPipe, Post, Query, Req, UseGuards } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Request } from 'express';
import { AuthGuard } from '../auth/auth.guard';
import { RequirePermissions } from '../auth/permissions';
import { CreateCustomerDto } from './customers.dto';
import { CustomersService } from './customers.service';

@ApiTags('customers')
@Controller('customers')
@UseGuards(AuthGuard)
@RequirePermissions('customer.read')
export class CustomersController {
  constructor(private readonly customers: CustomersService) {}

  @Get()
  list(
    @Query('page', new ParseIntPipe({ optional: true })) page = 1,
    @Query('limit', new ParseIntPipe({ optional: true })) limit = 50,
    @Query('q') search?: string,
  ) {
    return this.customers.list(Math.max(1, page), Math.min(100, Math.max(1, limit)), search);
  }

  @Get(':id/ledger')
  ledger(@Param('id') id: string) {
    return this.customers.ledger(id);
  }

  @Post()
  @RequirePermissions('customer.write')
  create(@Body() dto: CreateCustomerDto, @Req() request: Request) {
    return this.customers.create(dto, request.user!.id);
  }
}
