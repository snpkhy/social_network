import {
  Inject,
  BadGatewayException,
  BadRequestException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { UsersService } from 'src/users/users.service';
import { LoginDto, RegisterDto } from '@repo/types';
import { AuthTokensService } from './auth-tokens.service';
import {
  PHONE_VERIFICATION_SERVICE,
  type PhoneVerificationService,
} from './phone-verification.service';
import { PasswordService } from 'src/users/password.service';

@Injectable()
export class AuthService {
  constructor(
    private readonly usersService: UsersService,
    private readonly authTokensService: AuthTokensService,
    private readonly passwordService: PasswordService,
    @Inject(PHONE_VERIFICATION_SERVICE)
    private readonly phoneVerificationService: PhoneVerificationService,
  ) {}

  async phoneStart(phone: string) {
    try {
      const res = await this.phoneVerificationService.startSms(phone);
      if (!res?.sid) {
        throw new BadRequestException('Failed to send code');
      }
      return { ok: true };
    } catch (error) {
      if (error instanceof BadRequestException) {
        throw error;
      }
      throw new BadGatewayException('SMS provider error');
    }
  }

  async phoneVerify(phone: string, code: string) {
    try {
      const res = await this.phoneVerificationService.checkCode(phone, code);
      if (!res?.valid) {
        throw new BadRequestException('Invalid code');
      }
      return { ok: true };
    } catch (error) {
      if (error instanceof BadRequestException) {
        throw error;
      }
      throw new BadGatewayException('SMS provider error');
    }
  }

  async register(dto: RegisterDto) {
    const user = await this.usersService.create(dto);
    const tokens = await this.authTokensService.issueTokens(user);

    return {
      message: 'Account created successfully',
      user: user,
      ...tokens,
    };
  }

  async login(dto: LoginDto) {
    const user = await this.usersService.findByPhone(dto.phone);

    if (!user) {
      throw new UnauthorizedException('Invalid phone or password');
    }

    const isValid = await this.passwordService.compare(
      dto.password,
      user.passwordHash,
    );
    if (!isValid) {
      throw new UnauthorizedException('Invalid phone or password');
    }

    const tokens = await this.authTokensService.issueTokens(user);

    const { passwordHash, ...safeUser } = user;

    return {
      message: 'Login successful',
      ...tokens,
      user: safeUser,
    };
  }

  async refresh(refreshToken: string) {
    try {
      const payload =
        await this.authTokensService.verifyRefreshToken(refreshToken);

      const user = await this.usersService.findById(payload.sub);

      if (!user) {
        throw new UnauthorizedException('User not found');
      }

      return this.authTokensService.issueTokens(user);
    } catch (error) {
      throw new UnauthorizedException('Invalid refresh token');
    }
  }
}
