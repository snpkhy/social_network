import { Test, TestingModule } from '@nestjs/testing';
import { AuthService } from './auth.service';
import { UsersService } from 'src/users/users.service';
import { AuthTokensService } from './auth-tokens.service';
import {
  PHONE_VERIFICATION_SERVICE,
  type PhoneVerificationService,
} from './phone-verification.service';
import { PasswordService } from 'src/users/password.service';

describe('AuthService', () => {
  let service: AuthService;
  let usersService: {
    findByPhone: jest.Mock;
    findById: jest.Mock;
    create: jest.Mock;
  };
  let authTokensService: {
    issueTokens: jest.Mock;
    verifyRefreshToken: jest.Mock;
  };
  let passwordService: {
    compare: jest.Mock;
  };
  let phoneVerificationService: {
    startSms: jest.Mock;
    checkCode: jest.Mock;
  };

  beforeEach(async () => {
    usersService = {
      findByPhone: jest.fn(),
      findById: jest.fn(),
      create: jest.fn(),
    };
    authTokensService = {
      issueTokens: jest.fn(),
      verifyRefreshToken: jest.fn(),
    };
    passwordService = {
      compare: jest.fn(),
    };
    phoneVerificationService = {
      startSms: jest.fn(),
      checkCode: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AuthService,
        {
          provide: UsersService,
          useValue: usersService,
        },
        {
          provide: PasswordService,
          useValue: passwordService,
        },
        {
          provide: PHONE_VERIFICATION_SERVICE,
          useValue: phoneVerificationService satisfies PhoneVerificationService,
        },
        {
          provide: AuthTokensService,
          useValue: authTokensService,
        },
      ],
    }).compile();

    service = module.get<AuthService>(AuthService);
  });

  it('returns a safe user and issued tokens on successful login', async () => {
    usersService.findByPhone.mockResolvedValue({
      id: 'user-1',
      phone: '+380501112233',
      username: 'alice',
      passwordHash: 'hashed-password',
      createdAt: new Date(),
      updatedAt: new Date(),
    });
    passwordService.compare.mockResolvedValue(true);
    authTokensService.issueTokens.mockResolvedValue({
      accessToken: 'access-token',
      refreshToken: 'refresh-token',
    });

    const result = await service.login({
      phone: '+380501112233',
      password: 'StrongPass123',
    });

    expect(authTokensService.issueTokens).toHaveBeenCalledWith(
      expect.objectContaining({ id: 'user-1', phone: '+380501112233' }),
    );
    expect(passwordService.compare).toHaveBeenCalledWith(
      'StrongPass123',
      'hashed-password',
    );
    expect(result).toMatchObject({
      message: 'Login successful',
      accessToken: 'access-token',
      refreshToken: 'refresh-token',
      user: expect.objectContaining({
        id: 'user-1',
        phone: '+380501112233',
        username: 'alice',
      }),
    });
    expect(result.user).not.toHaveProperty('passwordHash');
  });

  it('returns ok when phone verification provider confirms a code', async () => {
    phoneVerificationService.checkCode.mockResolvedValue({ valid: true });

    await expect(
      service.phoneVerify('+380501112233', '123456'),
    ).resolves.toEqual({ ok: true });
  });
});
