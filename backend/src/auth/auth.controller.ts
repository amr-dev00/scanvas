import { Body, Controller, HttpCode, Post, Req, Res } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Throttle } from '@nestjs/throttler';
import type { Request, Response } from 'express';
import { AppError } from '../shared/errors/app-error';
import { toPublicUser } from '../users/public-user';
import { User } from '../users/user.entity';
import { AuthService } from './auth.service';
import { clearAuthCookies, REFRESH_COOKIE, setAuthCookies } from './cookies';
import { Public } from './decorators/public.decorator';
import { LoginDto } from './dto/login.dto';
import { SignupDto } from './dto/signup.dto';
import { CurrentUser } from './decorators/current-user.decorator';
import { ForgotPasswordDto } from './dto/forgot-password.dto';
import { ResetPasswordDto } from './dto/reset-password.dto';
import { TokenDto } from './dto/token.dto';

@Controller('auth')
export class AuthController {
  constructor(private readonly auth: AuthService, private readonly config: ConfigService) {}

  private get secure(): boolean {
    return this.config.get('NODE_ENV') === 'production';
  }

  private async open(user: User, res: Response) {
    const { access, refresh } = await this.auth.startSession(user);
    setAuthCookies(res, access, refresh, this.secure);
    return { user: toPublicUser(user) };
  }

  @Public()
  @Throttle({ default: { limit: 5, ttl: 3_600_000 } })
  @Post('signup')
  async signup(@Body() dto: SignupDto, @Res({ passthrough: true }) res: Response) {
    return this.open(await this.auth.signup(dto), res);
  }

  @Public()
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @HttpCode(200)
  @Post('login')
  async login(@Body() dto: LoginDto, @Res({ passthrough: true }) res: Response) {
    return this.open(await this.auth.login(dto.email, dto.password), res);
  }

  @Public()
  @HttpCode(200)
  @Post('refresh')
  async refresh(@Req() req: Request, @Res({ passthrough: true }) res: Response) {
    const raw = req.cookies?.[REFRESH_COOKIE];
    if (!raw) throw new AppError('UNAUTHENTICATED', 401, 'Please sign in');
    try {
      const { user, access, refresh } = await this.auth.refresh(raw);
      setAuthCookies(res, access, refresh, this.secure);
      return { user: toPublicUser(user) };
    } catch (err) {
      clearAuthCookies(res, this.secure);
      throw err;
    }
  }

  @Public()
  @HttpCode(204)
  @Post('logout')
  async logout(@Req() req: Request, @Res({ passthrough: true }) res: Response) {
    await this.auth.logout(req.cookies?.[REFRESH_COOKIE]);
    clearAuthCookies(res, this.secure);
  }

  @Public()
  @HttpCode(200)
  @Post('verify-email')
  async verifyEmail(@Body() dto: TokenDto) {
    return { user: toPublicUser(await this.auth.verifyEmail(dto.token)) };
  }

  @Throttle({ default: { limit: 3, ttl: 3_600_000 } })
  @HttpCode(204)
  @Post('resend-verification')
  async resendVerification(@CurrentUser() user: User) {
    if (!user.emailVerifiedAt) await this.auth.sendVerification(user);
  }

  @Public()
  @Throttle({ default: { limit: 5, ttl: 3_600_000 }, ip: { limit: 20, ttl: 3_600_000 } })
  @HttpCode(204)
  @Post('forgot-password')
  async forgotPassword(@Body() dto: ForgotPasswordDto) {
    await this.auth.forgotPassword(dto.email);
  }

  @Public()
  @HttpCode(204)
  @Post('reset-password')
  async resetPassword(@Body() dto: ResetPasswordDto) {
    await this.auth.resetPassword(dto.token, dto.password);
  }
}
