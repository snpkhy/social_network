import {
  BadRequestException,
  ConflictException,
  Injectable,
} from '@nestjs/common';
import { RegisterDto, UpdateProfileDto } from '@repo/types';
import { PrismaService } from 'src/prisma/prisma.service';
import { Prisma, User } from 'src/generated/prisma';
import type { MemoryUploadedFile } from './uploaded-file.type';
import { AvatarStorageService } from './avatar-storage.service';
import { PasswordService } from './password.service';
import { UpdateEncryptionKeyDto } from './dto/update-encryption-key.dto';

@Injectable()
export class UsersService {
  private readonly meSelect = {
    id: true,
    phone: true,
    username: true,
    avatarUrl: true,
    bio: true,
    encryptionPublicKey: true,
    encryptionPublicKeyAlgorithm: true,
    encryptionKeyFingerprint: true,
    createdAt: true,
    updatedAt: true,
    online: true,
    lastSeen: true,
  } as const;

  constructor(
    private readonly prisma: PrismaService,
    private readonly avatarStorage: AvatarStorageService,
    private readonly passwordService: PasswordService,
  ) {}

  private normalizePhone(phone: string): string {
    const digits = phone.replace(/[^\d]/g, '');
    return `+${digits}`;
  }

  async create(dto: RegisterDto) {
    const normalizedPhone = this.normalizePhone(dto.phone);

    const existingUser = await this.prisma.user.findFirst({
      where: {
        OR: [{ phone: normalizedPhone }, { username: dto.username }],
      },
    });

    if (existingUser) {
      if (existingUser.phone === dto.phone) {
        throw new ConflictException('User with this phone already exists');
      }
      if (existingUser.username === dto.username) {
        throw new ConflictException('User with this username already exists');
      }
    }

    const hash = await this.passwordService.hash(dto.password);

    try {
      return await this.prisma.user.create({
        data: {
          username: dto.username,
          phone: normalizedPhone,
          passwordHash: hash,
        },
        select: {
          id: true,
          phone: true,
          username: true,
          createdAt: true,
          updatedAt: true,
        },
      });
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        const field = error.meta?.target?.[0];
        throw new ConflictException(`User with this ${field} already exists`);
      }
      throw error;
    }
  }

  async findByPhone(phone: string): Promise<User | null> {
    return this.prisma.user.findUnique({
      where: { phone: this.normalizePhone(phone) },
    });
  }

  async findByUsername(username: string) {
    return this.prisma.user.findUnique({
      where: { username },
      select: {
        id: true,
        username: true,
        avatarUrl: true,
        online: true,
        lastSeen: true,
        encryptionPublicKey: true,
        encryptionPublicKeyAlgorithm: true,
        encryptionKeyFingerprint: true,
      },
    });
  }

  async findById(
    id: string,
  ): Promise<Pick<
    User,
    | 'id'
    | 'phone'
    | 'username'
    | 'avatarUrl'
    | 'bio'
    | 'encryptionPublicKey'
    | 'encryptionPublicKeyAlgorithm'
    | 'encryptionKeyFingerprint'
    | 'createdAt'
    | 'updatedAt'
    | 'online'
    | 'lastSeen'
  > | null> {
    if (!id) {
      throw new BadRequestException('User ID is required');
    }

    return await this.prisma.user.findUnique({
      where: { id },
      select: this.meSelect,
    });
  }

  async updateProfile(userId: string, dto: UpdateProfileDto) {
    const data: Prisma.UserUpdateInput = {};

    if (dto.username !== undefined) {
      data.username = dto.username.trim();
    }
    if (dto.phone !== undefined) {
      data.phone = dto.phone.trim();
    }
    if (dto.bio !== undefined) {
      const v = dto.bio.trim();
      data.bio = v.length === 0 ? null : v;
    }
    if (dto.avatarUrl !== undefined) {
      const v = dto.avatarUrl.trim();
      data.avatarUrl = v.length === 0 ? null : v;
    }

    if (Object.keys(data).length === 0) {
      return this.findById(userId);
    }

    try {
      return await this.prisma.user.update({
        where: { id: userId },
        data,
        select: this.meSelect,
      });
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        const field = error.meta?.target?.[0];
        throw new ConflictException(
          field === 'username'
            ? 'Username is already taken'
            : field === 'phone'
              ? 'Phone number is already in use'
              : 'Field must be unique',
        );
      }
      throw error;
    }
  }

  async saveAvatar(userId: string, file: MemoryUploadedFile) {
    const avatarUrl = await this.avatarStorage.storeAvatar(userId, file);

    return this.prisma.user.update({
      where: { id: userId },
      data: { avatarUrl },
      select: this.meSelect,
    });
  }

  async updateEncryptionKey(userId: string, dto: UpdateEncryptionKeyDto) {
    return this.prisma.user.update({
      where: { id: userId },
      data: {
        encryptionPublicKey: dto.publicKey,
        encryptionPublicKeyAlgorithm: dto.algorithm,
        encryptionKeyFingerprint: dto.fingerprint,
      },
      select: this.meSelect,
    });
  }
}
