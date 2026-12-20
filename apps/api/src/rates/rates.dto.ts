import { Metal } from '@prisma/client';
import { IsEnum, IsISO8601, IsOptional, IsString, Matches, MinLength } from 'class-validator';

export class CreateRateDto {
  @IsEnum(Metal) metal!: Metal;
  @IsString() @MinLength(1) purity!: string;
  @Matches(/^[1-9]\d*$/) ratePaise!: string;
  @IsOptional() @IsString() currency = 'INR';
  @IsOptional() @IsString() unit = 'GRAM';
  @IsString() @MinLength(2) source!: string;
  @IsOptional() @IsString() note?: string;
  @IsISO8601() effectiveAt!: string;
}
