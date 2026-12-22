import { Type } from 'class-transformer';
import {
  ArrayMaxSize, ArrayMinSize, IsArray, IsBoolean, IsDateString, IsIn, IsMongoId, IsOptional, IsString, Matches, ValidateNested,
} from 'class-validator';

class InvoicePreviewLineDto {
  @IsMongoId() itemId!: string;
  @Matches(/^[1-9]\d{0,2}$/) quantity!: string;
}

export class InvoicePaymentInputDto {
  @Matches(/^[1-9]\d{0,15}$/) amountPaise!: string;
  @IsIn(['CASH', 'UPI', 'CARD', 'DEBIT_CARD', 'CREDIT_CARD', 'BANK_TRANSFER', 'ADVANCE', 'GATEWAY', 'OTHER'])
  method!: string;
  @IsOptional() @IsString() @Matches(/^.{0,100}$/) reference?: string;
  @IsOptional() @IsString() @Matches(/^.{0,100}$/) externalReference?: string;
}

export class InvoicePreviewDto {
  @IsArray() @ArrayMinSize(1) @ArrayMaxSize(50) @ValidateNested({ each: true }) @Type(() => InvoicePreviewLineDto)
  items!: InvoicePreviewLineDto[];

  @IsString() currency = 'INR';

  @IsOptional() @IsMongoId() customerId?: string;
  @IsString() @Matches(/^\d{2}$/) placeOfSupplyStateCode = '10';
  @IsOptional() @Matches(/^\d{1,15}$/) discountPaise?: string;
}

export class InvoiceIssueDto extends InvoicePreviewDto {
  @IsOptional() @IsMongoId() estimateId?: string;

  @IsOptional() @IsArray() @ArrayMaxSize(9) @ValidateNested({ each: true }) @Type(() => InvoicePaymentInputDto)
  payments?: InvoicePaymentInputDto[];
}

export class SaveEstimateDto extends InvoicePreviewDto {}

export class TaxRuleDto {
  @IsString() @Matches(/^[A-Z0-9_-]{2,40}$/) code!: string;
  @IsString() @Matches(/^[A-Z0-9_-]{2,40}$/) category!: string;
  @IsOptional() @IsString() @Matches(/^\d{4,8}$/) hsnCode?: string | null;
  @IsDateString() effectiveFrom!: string;
  @IsOptional() @IsDateString() effectiveTo?: string | null;
  @Matches(/^\d{1,5}$/) cgstBasisPoints!: string;
  @Matches(/^\d{1,5}$/) bgstBasisPoints!: string;
  @Matches(/^\d{1,5}$/) igstBasisPoints!: string;
  @IsBoolean() pricesTaxInclusive!: boolean;
}

export class UpdateTaxSettingsDto {
  @IsArray() @ArrayMinSize(1) @ArrayMaxSize(100) @ValidateNested({ each: true }) @Type(() => TaxRuleDto)
  rules!: TaxRuleDto[];
}

export class AddPaymentsDto {
  @IsArray() @ArrayMinSize(1) @ArrayMaxSize(9) @ValidateNested({ each: true }) @Type(() => InvoicePaymentInputDto)
  payments!: InvoicePaymentInputDto[];
  @IsString() @Matches(/^.{3,250}$/) reason!: string;
}

export class RefundPaymentDto extends InvoicePaymentInputDto {
  @IsString() @Matches(/^.{3,250}$/) reason!: string;
  @IsOptional() @IsMongoId() reversalOfId?: string;
}

export class ApproveTaxRulesDto {
  @IsString() @Matches(/^.{3,250}$/) reason!: string;
}

class InvoiceReturnLineDto {
  @IsMongoId() invoiceLineId!: string;
  @Matches(/^[1-9]\d{0,2}$/) quantity!: string;
}

export class CreateReturnDto {
  @IsMongoId() invoiceId!: string;
  @IsArray() @ArrayMinSize(1) @ArrayMaxSize(50) @ValidateNested({ each: true }) @Type(() => InvoiceReturnLineDto)
  lines!: InvoiceReturnLineDto[];
  @IsString() @Matches(/^.{3,250}$/) reason!: string;
  @IsOptional() @Matches(/^\d{1,15}$/) refundPaise?: string;
  @IsOptional() @IsIn(['CASH', 'UPI', 'CARD', 'DEBIT_CARD', 'CREDIT_CARD', 'BANK_TRANSFER', 'OTHER'])
  refundMethod?: string;
  @IsOptional() @IsString() @Matches(/^.{0,100}$/) refundReference?: string;
}
