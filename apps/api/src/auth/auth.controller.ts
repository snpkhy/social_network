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
import { LoginDto } from '@repo/types';
import { AuthService } from './auth.service';
import { RateLimitGuard } from './rate-limit.guard';
import { PhoneStartDto } from './dto/phone-start.dto';
import { PhoneVerifyDto } from './dto/phone-verify.dto';
import { RefreshDto } from './dto/refresh.dto';
import { RegisterRequestDto } from './dto/register.dto';
import type { AuthenticatedRequest, SessionClient } from './auth.types';
import { AuthCookieService } from './auth-cookie.service';

type AuthSessionResult<TUser> = {
  message: string;
  user: TUser;
  accessToken: string;
  refreshToken: string;
  accessTokenExpiresAt: string;
};

const isNativeClient = (req: AuthenticatedRequest) =>
  req.headers['x-client'] === 'mobile';

const DEVICE_NAME_MAX_LENGTH = 255;

// Назва пристрою — лише для списку сесій; User-Agent клієнт може підставити будь-який.
const toSessionClient = (req: AuthenticatedRequest): SessionClient => {
  const userAgent = req.headers['user-agent'];
  return {
    platform: isNativeClient(req) ? 'mobile' : 'web',
    deviceName:
      typeof userAgent === 'string' && userAgent.length > 0
        ? userAgent.slice(0, DEVICE_NAME_MAX_LENGTH)
        : null,
  };
};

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
    return this.authService.phoneVerify(dto.phone, dto.code, dto.purpose);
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
    @Body() dto: RegisterRequestDto,
    @Request() req: AuthenticatedRequest,
    @Res({ passthrough: true }) res: Response,
  ) {
    const result = await this.authService.register(dto, toSessionClient(req));
    return this.respondWithSession(req, res, result);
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
    @Request() req: AuthenticatedRequest,
    @Res({ passthrough: true }) res: Response,
  ) {
    const result = await this.authService.login(dto, toSessionClient(req));
    return this.respondWithSession(req, res, result);
  }

  @Post('refresh')
  @UsePipes(
    new ValidationPipe({
      whitelist: true,
      transform: true,
      exceptionFactory: formatValidationErrors,
    }),
  )
  async refresh(
    @Body() dto: RefreshDto,
    @Request() req: AuthenticatedRequest,
    @Res({ passthrough: true }) res: Response,
  ) {
    // Токен у тілі → використовуємо лише його, cookie не чіпаємо, токени повертаємо в тілі.
    if (dto.refreshToken) {
      const tokens = await this.authService.refresh(
        dto.refreshToken,
        toSessionClient(req),
      );
      return { message: 'Refreshed', ...tokens };
    }

    // Нативний клієнт не повинен оновлюватися через cookie з системного cookie jar.
    if (isNativeClient(req)) {
      throw new HttpException(
        'Native clients must send refreshToken in the body',
        HttpStatus.UNAUTHORIZED,
      );
    }

    // Cookie-запит ніколи не отримує токени в тілі: XSS на вебі не зможе їх витягнути.
    const refreshToken: unknown = req.cookies?.['refresh_token'];

    if (typeof refreshToken !== 'string') {
      throw new HttpException(
        'No refresh token provided',
        HttpStatus.UNAUTHORIZED,
      );
    }

    const tokens = await this.authService.refresh(
      refreshToken,
      toSessionClient(req),
    );
    this.authCookieService.setAuthCookies(res, tokens);
    return { message: 'Refreshed' };
  }

  @Post('logout')
  @UsePipes(
    new ValidationPipe({
      whitelist: true,
      transform: true,
      exceptionFactory: formatValidationErrors,
    }),
  )
  async logout(
    @Body() dto: RefreshDto,
    @Request() req: AuthenticatedRequest,
    @Res({ passthrough: true }) res: Response,
  ) {
    // Як і refresh: токен у тілі → відкликаємо його сесію, cookie не чіпаємо.
    if (dto.refreshToken) {
      await this.authService.logout(dto.refreshToken, toSessionClient(req));
      return { message: 'Logged out' };
    }

    // Нативний клієнт без токена в тілі не відкликає сесію через cookie з cookie jar.
    if (!isNativeClient(req)) {
      const refreshToken: unknown = req.cookies?.['refresh_token'];
      await this.authService.logout(
        typeof refreshToken === 'string' ? refreshToken : undefined,
        toSessionClient(req),
      );
    }

    this.authCookieService.clearAuthCookies(res);
    return { message: 'Logged out' };
  }

  // Нативні клієнти (X-Client: mobile) отримують токени в тілі і жодних cookie:
  // системний cookie jar iOS/Android інакше надсилав би їх з кожним запитом.
  private respondWithSession<TUser>(
    req: AuthenticatedRequest,
    res: Response,
    result: AuthSessionResult<TUser>,
  ) {
    if (isNativeClient(req)) {
      return {
        message: result.message,
        user: result.user,
        accessToken: result.accessToken,
        refreshToken: result.refreshToken,
        accessTokenExpiresAt: result.accessTokenExpiresAt,
      };
    }

    this.authCookieService.setAuthCookies(res, result);
    return { message: result.message, user: result.user };
  }
}
