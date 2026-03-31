import {
  Controller,
  Post,
  Body,
  UsePipes,
  ValidationPipe,
  UseGuards,
  HttpException,
  HttpStatus,
  Request,
  Res,
} from '@nestjs/common';
import type { CookieOptions, Response } from 'express';
import type { ValidationError } from 'class-validator';
import { LoginDto, RegisterDto } from '@repo/types';
import { AuthService } from './auth.service';
import { RateLimitGuard } from './rate-limit.guard';
import { PhoneStartDto } from './dto/phone-start.dto';
import { PhoneVerifyDto } from './dto/phone-verify.dto';
import { AuthConfigService } from './auth-config.service';
import type { AuthenticatedRequest } from './auth.types';

const formatValidationErrors = (errors: ValidationError[]) => {
  const messages =
    errors
      ?.map((error) =>
        error.constraints
          ? Object.values(error.constraints).join(', ')
          : 'Validation error',
      )
      .join('; ') || 'Bad Request';

  return new HttpException(
    {
      statusCode: HttpStatus.BAD_REQUEST,
      message: messages,
      error: 'Bad Request',
    },
    HttpStatus.BAD_REQUEST,
  );
};

@Controller('auth')
export class AuthController {
  constructor(
    private readonly authService: AuthService,
    private readonly authConfig: AuthConfigService,
  ) {}

  private setAuthCookies(
    res: Response,
    tokens: { accessToken: string; refreshToken: string },
  ) {
    res.cookie('auth_token', tokens.accessToken, this.getAccessCookieOptions());
    res.cookie(
      'refresh_token',
      tokens.refreshToken,
      this.getRefreshCookieOptions(),
    );
  }

  private getAccessCookieOptions(): CookieOptions {
    return {
      httpOnly: true,
      secure: this.authConfig.isProduction,
      sameSite: 'lax',
      path: '/',
      maxAge: 15 * 60 * 1000,
    };
  }

  private getRefreshCookieOptions(): CookieOptions {
    return {
      httpOnly: true,
      secure: this.authConfig.isProduction,
      sameSite: 'lax',
      path: '/auth/refresh',
      maxAge: 7 * 24 * 60 * 60 * 1000,
    };
  }

  @UseGuards(RateLimitGuard)
  @Post('phone-start')
  @UsePipes(
    new ValidationPipe({
      whitelist: true,
      transform: true,
      exceptionFactory: formatValidationErrors,
    }),
  )
  async phoneStart(@Body() dto: PhoneStartDto) {
    return this.authService.phoneStart(dto.phone);
  }

  @UseGuards(RateLimitGuard)
  @Post('phone-verify')
  @UsePipes(
    new ValidationPipe({
      whitelist: true,
      transform: true,
      exceptionFactory: formatValidationErrors,
    }),
  )
  async phoneVerify(@Body() dto: PhoneVerifyDto) {
    return this.authService.phoneVerify(dto.phone, dto.code);
  }

  @Post('register')
  @UsePipes(
    new ValidationPipe({
      whitelist: true,
      transform: true,
      exceptionFactory: formatValidationErrors,
    }),
  )
  async register(
    @Body() dto: RegisterDto,
    @Res({ passthrough: true }) res: Response,
  ) {
    const result = await this.authService.register(dto);
    this.setAuthCookies(res, result);
    return { message: result.message, user: result.user };
  }

  @Post('login')
  @UseGuards(RateLimitGuard)
  @UsePipes(
    new ValidationPipe({
      whitelist: true,
      transform: true,
      exceptionFactory: formatValidationErrors,
    }),
  )
  async login(
    @Body() dto: LoginDto,
    @Res({ passthrough: true }) res: Response,
  ) {
    const result = await this.authService.login(dto);
    this.setAuthCookies(res, result);
    return { message: result.message, user: result.user };
  }

  @Post('refresh')
  async refresh(
    @Request() req: AuthenticatedRequest,
    @Res({ passthrough: true }) res: Response,
  ) {
    const refreshToken = req.cookies?.['refresh_token'];

    if (!refreshToken) {
      throw new HttpException(
        'No refresh token provided',
        HttpStatus.UNAUTHORIZED,
      );
    }

    const tokens = await this.authService.refresh(refreshToken);
    this.setAuthCookies(res, tokens);
    return { message: 'Refreshed' };
  }

  @Post('logout')
  logout(@Res({ passthrough: true }) res: Response) {
    res.clearCookie('auth_token', this.getAccessCookieOptions());
    res.clearCookie('refresh_token', this.getRefreshCookieOptions());
    return { message: 'Logged out' };
  }
}
