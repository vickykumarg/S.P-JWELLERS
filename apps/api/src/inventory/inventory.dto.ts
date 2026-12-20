import { StockMovementType } from '@prisma/client';
import { IsEnum, IsOptional, IsString, Matches, MinLength } from 'class-validator';

export class StockMovementDto {
  @IsString() itemId!: string;
  @Matches(/^\d+(\.\d{1,3})?$/) quantity!: string;
  @IsOptional() @IsEnum(StockMovementType) type?: StockMovementType;
  @IsOptional() @IsString() reference?: string;
  @IsString() @MinLength(5) reason!: string;
}

export class StockAdjustmentDto {
  @IsString() itemId!: string;
  @Matches(/^-?\d+(\.\d{1,3})?$/) delta!: string;
  @IsOptional() @IsString() reference?: string;
  @IsString() @MinLength(5) reason!: string;
}
