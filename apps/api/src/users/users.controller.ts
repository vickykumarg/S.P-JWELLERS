import { Body, Controller, Get, Param, Patch, Post, Req, UseGuards } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Request } from 'express';
import { AuthGuard } from '../auth/auth.guard';
import { RequirePermissions } from '../auth/permissions';
import { CreateUserDto, UpdateUserStatusDto } from './users.dto';
import { UsersService } from './users.service';

@ApiTags('users and roles')
@Controller()
@UseGuards(AuthGuard)
@RequirePermissions('user.manage')
export class UsersController {
  constructor(private readonly users: UsersService) {}

  @Get('users')
  list() {
    return this.users.list();
  }

  @Get('roles')
  roles() {
    return this.users.roles();
  }

  @Post('users')
  create(@Body() dto: CreateUserDto, @Req() request: Request) {
    return this.users.create(dto, request.user!.id);
  }

  @Patch('users/:id/status')
  updateStatus(@Param('id') id: string, @Body() dto: UpdateUserStatusDto, @Req() request: Request) {
    return this.users.updateStatus(id, dto, request.user!.id);
  }
}
