import { Type } from 'class-transformer';
import { ArrayMaxSize, ArrayMinSize, IsArray, IsMongoId, IsString, Matches, ValidateNested } from 'class-validator';

class InvoicePreviewLineDto {
  @IsMongoId() itemId!: string;
  @Matches(/^[1-9]\d{0,2}$/) quantity!: string;
}

export class InvoicePreviewDto {
  @IsArray() @ArrayMinSize(1) @ArrayMaxSize(50) @ValidateNested({ each: true }) @Type(() => InvoicePreviewLineDto)
  items!: InvoicePreviewLineDto[];

  @IsString() currency = 'INR';
}
