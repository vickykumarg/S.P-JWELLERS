import { IsEmail, IsOptional, IsString, Matches, MinLength, MaxLength, IsBoolean, Equals } from 'class-validator';

export class ContactEnquiryDto {
  @IsString() @MinLength(2) @MaxLength(120) name!: string;
  @Matches(/^\+?[1-9]\d{7,14}$/) phone!: string;
  @IsOptional() @IsEmail() email?: string;
  @IsString() @MinLength(10) @MaxLength(2000) message!: string;
  @IsBoolean() @Equals(true) consent!: boolean;
}
