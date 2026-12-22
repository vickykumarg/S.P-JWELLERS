import { IsEmail, IsIn, IsOptional, IsString, Matches, MinLength } from 'class-validator';

export class CreateCustomerDto {
  @IsString() @MinLength(2) name!: string;
  @Matches(/^\+?[1-9]\d{7,14}$/) phone!: string;
  @IsOptional() @IsEmail() email?: string;
  @IsOptional() @IsString() address?: string;
  @IsOptional() @Matches(/^\d{2}$/) stateCode?: string;
  @IsOptional() @Matches(/^\d{2}[A-Z]{5}\d{4}[A-Z][A-Z0-9]Z[A-Z0-9]$/i) gstin?: string;
  @IsOptional() @IsIn(['B2B', 'B2C']) type?: 'B2B' | 'B2C';
  @IsOptional() @IsString() notes?: string;
}
