import { UserStatus } from '@prisma/client';
import { IsEmail, IsEnum, IsString, MinLength } from 'class-validator';

export class CreateUserDto {
  @IsEmail() email!: string;
  @IsString() @MinLength(2) name!: string;
  @IsString() @MinLength(16) password!: string;
  @IsEnum({ OWNER: 'OWNER', MANAGER: 'MANAGER', CASHIER: 'CASHIER', INVENTORY: 'INVENTORY', ACCOUNTANT: 'ACCOUNTANT' })
  roleKey!: string;
}

export class UpdateUserStatusDto {
  @IsEnum(UserStatus) status!: UserStatus;
}
