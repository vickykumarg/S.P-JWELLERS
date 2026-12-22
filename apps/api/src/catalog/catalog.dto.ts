import { Metal, PriceType } from '@prisma/client';
import { Type } from 'class-transformer';
import {
  IsBoolean, IsEnum, IsInt, IsMongoId, IsOptional, IsString, Matches, Max, Min, MinLength,
} from 'class-validator';

const decimalPattern = /^\d{1,9}(\.\d{1,3})?$/;

export class CatalogueQueryDto {
  @IsOptional() @IsString() q?: string;
  @IsOptional() @IsString() category?: string;
  @IsOptional() @IsString() brand?: string;
  @IsOptional() @IsEnum(Metal) metal?: Metal;
  @IsOptional() @IsString() purity?: string;
  @IsOptional() @Matches(decimalPattern) minWeight?: string;
  @IsOptional() @Matches(decimalPattern) maxWeight?: string;
  @IsOptional() @Matches(/^\d{1,18}$/) minPricePaise?: string;
  @IsOptional() @Matches(/^\d{1,18}$/) maxPricePaise?: string;
  @IsOptional() @Matches(/^(name|newest|price_asc|price_desc)$/) sort = 'name';
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) page = 1;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(100) limit = 24;
}

export class CreateItemDto {
  @IsString() @MinLength(2) sku!: string;
  @IsString() @MinLength(2) slug!: string;
  @IsString() @MinLength(2) name!: string;
  @IsOptional() @IsString() description?: string;
  @IsMongoId() categoryId!: string;
  @IsOptional() @IsMongoId() brandId?: string;
  @IsEnum(Metal) metal!: Metal;
  @IsString() purity!: string;
  @Matches(decimalPattern) grossWeight!: string;
  @Matches(decimalPattern) netWeight!: string;
  @IsOptional() @Matches(decimalPattern) stoneWeight?: string;
  @IsOptional() @IsString() stoneDetails?: string;
  @IsOptional() @Matches(/^\d{4,8}$/) hsnCode?: string;
  @IsOptional() @IsString() @Matches(/^[A-Z0-9_-]{2,40}$/) taxCategory?: string;
  @IsOptional() @IsBoolean() pricesTaxInclusive?: boolean;
  @IsString() @Matches(/^(PER_GRAM_PAISE|PERCENT|FIXED_PAISE)$/) makingChargeMode!: string;
  @Matches(/^\d{1,12}(\.\d{1,4})?$/) makingChargeValue!: string;
  @IsOptional() @IsString() huid?: string;
  @IsOptional() @IsBoolean() onlineSaleEnabled?: boolean;
  @IsOptional() @IsBoolean() websiteVisible?: boolean;
  @IsOptional() @Matches(/^\d+$/) displayPricePaise?: string;
  @IsOptional() @IsEnum(PriceType) priceType?: PriceType;
}

export class UpdateItemDto {
  @IsOptional() @IsString() @MinLength(2) name?: string;
  @IsOptional() @IsString() description?: string;
  @IsOptional() @Matches(decimalPattern) grossWeight?: string;
  @IsOptional() @Matches(decimalPattern) netWeight?: string;
  @IsOptional() @Matches(decimalPattern) stoneWeight?: string;
  @IsOptional() @IsString() stoneDetails?: string;
  @IsOptional() @Matches(/^\d{4,8}$/) hsnCode?: string;
  @IsOptional() @IsString() @Matches(/^[A-Z0-9_-]{2,40}$/) taxCategory?: string;
  @IsOptional() @IsBoolean() pricesTaxInclusive?: boolean;
  @IsOptional() @IsString() huid?: string;
  @IsOptional() @IsBoolean() onlineSaleEnabled?: boolean;
  @IsOptional() @IsBoolean() websiteVisible?: boolean;
  @IsOptional() @Matches(/^\d+$/) displayPricePaise?: string;
  @IsOptional() @IsEnum(PriceType) priceType?: PriceType;
}

export class CreateTaxonomyDto {
  @IsString() @MinLength(2) name!: string;
  @IsString() @Matches(/^[a-z0-9]+(?:-[a-z0-9]+)*$/) slug!: string;
}
