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
import type { Response } from 'express';
import type { ValidationError } from 'class-validator';
import { LoginDto, RegisterDto } from '@repo/types';
import { AuthService } from './auth.service';
import { RateLimitGuard } from './rate-limit.guard';
import { PhoneStartDto } from './dto/phone-start.dto';
import { PhoneVerifyDto } from './dto/phone-verify.dto';
import type { AuthenticatedRequest } from './auth.types';
import { AuthCookieService } from './auth-cookie.service';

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
    private readonly authCookieService: AuthCookieService,
  ) {}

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
    this.authCookieService.setAuthCookies(res, result);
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
    this.authCookieService.setAuthCookies(res, result);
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
    this.authCookieService.setAuthCookies(res, tokens);
    return { message: 'Refreshed' };
  }

  @Post('logout')
  logout(@Res({ passthrough: true }) res: Response) {
    this.authCookieService.clearAuthCookies(res);
    return { message: 'Logged out' };
  }
}
