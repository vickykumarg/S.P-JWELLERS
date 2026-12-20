import { Body, Controller, Get, Post, Query, Req, UseGuards } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Request } from 'express';
import { AuthGuard } from '../auth/auth.guard';
import { RequirePermissions } from '../auth/permissions';
import { InventoryService } from './inventory.service';
import { StockAdjustmentDto, StockMovementDto } from './inventory.dto';

@ApiTags('inventory')
@Controller('stock')
@UseGuards(AuthGuard)
export class InventoryController {
  constructor(private readonly inventory: InventoryService) {}

  @Get()
  @RequirePermissions('stock.read')
  balances() {
    return this.inventory.balances();
  }

  @Get('movements')
  @RequirePermissions('stock.read')
  movements(@Query('itemId') itemId?: string, @Query('limit') limit?: string) {
    return this.inventory.movements(itemId, Number(limit ?? 100));
  }

  @Post('receipts')
  @RequirePermissions('stock.receive')
  receipt(@Body() dto: StockMovementDto, @Req() request: Request) {
    return this.inventory.receipt(dto, request.user!.id);
  }

  @Post('adjustments')
  @RequirePermissions('stock.adjust')
  adjustment(@Body() dto: StockAdjustmentDto, @Req() request: Request) {
    return this.inventory.adjustment(dto, request.user!.id);
  }
}
