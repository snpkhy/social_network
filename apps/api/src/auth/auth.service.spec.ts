import { Test, TestingModule } from '@nestjs/testing';
import { AuthService } from './auth.service';
import { UsersService } from 'src/users/users.service';
import { TwilioVerifyService } from './twilio-verify.service';
import { AuthTokensService } from './auth-tokens.service';
import * as bcrypt from 'bcryptjs';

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

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AuthService,
        {
          provide: UsersService,
          useValue: usersService,
        },
        {
          provide: TwilioVerifyService,
          useValue: {
            startSms: jest.fn(),
            checkCode: jest.fn(),
          },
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
    const passwordHash = await bcrypt.hash('StrongPass123', 10);

    usersService.findByPhone.mockResolvedValue({
      id: 'user-1',
      phone: '+380501112233',
      username: 'alice',
      passwordHash,
      createdAt: new Date(),
      updatedAt: new Date(),
    });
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
});
