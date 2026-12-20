import {
  Body, Controller, Get, Post, Req, Res, UseGuards,
} from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { IsEmail, IsString, MinLength } from 'class-validator';
import { Request, Response } from 'express';
import { randomBytes } from 'node:crypto';
import { AuthGuard } from './auth.guard';
import { AuthService } from './auth.service';

class LoginDto {
  @IsEmail()
  email!: string;

  @IsString()
  @MinLength(12)
  password!: string;
}

class ChangePasswordDto {
  @IsString()
  @MinLength(12)
  currentPassword!: string;

  @IsString()
  @MinLength(16)
  newPassword!: string;
}

const cookieOptions = (maxAge: number) => ({
  httpOnly: true,
  secure: process.env.NODE_ENV === 'production',
  sameSite: 'strict' as const,
  path: '/',
  maxAge,
});

@ApiTags('auth')
@Controller('auth')
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  @Get('csrf')
  @ApiOperation({ summary: 'Issue the CSRF token used for cookie-authenticated writes' })
  csrf(@Res({ passthrough: true }) response: Response) {
    const token = randomBytes(32).toString('hex');
    response.cookie('csrf_token', token, {
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'strict',
      path: '/',
      maxAge: 30 * 60 * 1000,
    });
    return { csrfToken: token };
  }

  @Post('login')
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @ApiOperation({ summary: 'Authenticate and issue short access and rotating refresh cookies' })
  async login(@Body() body: LoginDto, @Res({ passthrough: true }) response: Response) {
    const result = await this.auth.login(body.email, body.password);
    response.cookie('access_token', result.accessToken, cookieOptions(10 * 60 * 1000));
    response.cookie('refresh_token', result.refreshToken, cookieOptions(30 * 24 * 60 * 60 * 1000));
    return { user: result.user };
  }

  @Post('refresh')
  async refresh(@Req() request: Request, @Res({ passthrough: true }) response: Response) {
    const result = await this.auth.refresh(request.cookies?.refresh_token);
    response.cookie('access_token', result.accessToken, cookieOptions(10 * 60 * 1000));
    response.cookie('refresh_token', result.refreshToken, cookieOptions(30 * 24 * 60 * 60 * 1000));
    return { user: result.user };
  }

  @Post('logout')
  async logout(@Req() request: Request, @Res({ passthrough: true }) response: Response) {
    await this.auth.revoke(request.cookies?.refresh_token);
    response.clearCookie('access_token', { path: '/' });
    response.clearCookie('refresh_token', { path: '/' });
    response.clearCookie('csrf_token', { path: '/' });
    return { loggedOut: true };
  }

  @Get('me')
  @UseGuards(AuthGuard)
  me(@Req() request: Request) {
    const user = request.user!;
    return { id: user.id, email: user.email, name: user.name, permissions: [...user.permissions] };
  }

  @Post('change-password')
  @UseGuards(AuthGuard)
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  async changePassword(
    @Body() body: ChangePasswordDto,
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ) {
    const user = request.user!;
    await this.auth.changePassword(user.id, user.sessionId, body.currentPassword, body.newPassword);
    response.clearCookie('access_token', { path: '/' });
    response.clearCookie('refresh_token', { path: '/' });
    return { changed: true, message: 'Password changed. Sign in again with the new password.' };
  }
}
