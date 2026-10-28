import { Test, TestingModule } from '@nestjs/testing';
import { ConflictException } from '@nestjs/common';
import { PrismaService } from 'src/prisma/prisma.service';
import { UsersService } from './users.service';
import { AvatarStorageService } from './avatar-storage.service';
import { PasswordService } from './password.service';

describe('UsersService', () => {
  let service: UsersService;
  let prisma: {
    user: {
      findFirst: jest.Mock;
      create: jest.Mock;
      findUnique: jest.Mock;
      update: jest.Mock;
    };
  };
  let avatarStorage: {
    storeAvatar: jest.Mock;
  };
  let passwordService: {
    hash: jest.Mock;
  };

  beforeEach(async () => {
    prisma = {
      user: {
        findFirst: jest.fn(),
        create: jest.fn(),
        findUnique: jest.fn(),
        update: jest.fn(),
      },
    };
    avatarStorage = {
      storeAvatar: jest.fn(),
    };
    passwordService = {
      hash: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        UsersService,
        { provide: PrismaService, useValue: prisma },
        { provide: AvatarStorageService, useValue: avatarStorage },
        { provide: PasswordService, useValue: passwordService },
      ],
    }).compile();

    service = module.get<UsersService>(UsersService);
  });

  it('hashes password through PasswordService before creating a user', async () => {
    prisma.user.findFirst.mockResolvedValue(null);
    passwordService.hash.mockResolvedValue('hashed-password');
    prisma.user.create.mockResolvedValue({
      id: 'user-1',
      phone: '+380501112233',
      username: 'alice',
    });

    const result = await service.create({
      phone: '+380501112233',
      username: 'alice',
      password: 'StrongPass123',
    });

    expect(passwordService.hash).toHaveBeenCalledWith('StrongPass123');
    expect(prisma.user.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          passwordHash: 'hashed-password',
        }),
      }),
    );
    expect(result).toEqual({
      id: 'user-1',
      phone: '+380501112233',
      username: 'alice',
    });
  });

  it('rejects duplicate phone and username before hashing', async () => {
    prisma.user.findFirst.mockResolvedValue({
      id: 'user-1',
      phone: '+380501112233',
      username: 'alice',
    });

    await expect(
      service.create({
        phone: '+380501112233',
        username: 'alice',
        password: 'StrongPass123',
      }),
    ).rejects.toBeInstanceOf(ConflictException);

    expect(passwordService.hash).not.toHaveBeenCalled();
  });
});
