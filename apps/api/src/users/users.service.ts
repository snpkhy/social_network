import { BadRequestException, ConflictException, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { RegisterDto, UpdateProfileDto } from '@repo/types';
import { PrismaService } from 'prisma/prisma.service';
import * as bcrypt from "bcryptjs";
import { mkdir, writeFile } from 'fs/promises';
import { join } from 'path';
import { Prisma, User } from 'src/generated/prisma';
import type { MemoryUploadedFile } from './uploaded-file.type';

@Injectable()
export class UsersService {
    private readonly meSelect = {
        id: true,
        phone: true,
        username: true,
        avatarUrl: true,
        bio: true,
        createdAt: true,
        updatedAt: true,
        online: true,
        lastSeen: true,
    } as const;

    constructor(
        private prisma: PrismaService,
        private config: ConfigService,
    ) { }

    async create(dto: RegisterDto) {
        const existingUser = await this.prisma.user.findFirst({
            where: {
                OR: [
                    { phone: dto.phone },
                    { username: dto.username }
                ]
            }
        });

        if (existingUser) {
            if (existingUser.phone === dto.phone) {
                throw new ConflictException('User with this phone already exists');
            }
            if (existingUser.username === dto.username) {
                throw new ConflictException('User with this username already exists');
            }
        }

        const hash = await bcrypt.hash(dto.password, 10);

        try {
            return await this.prisma.user.create({
                data: {
                    username: dto.username,
                    phone: dto.phone,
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
        } catch (error: any) {
            if (error.code === 'P2002') {
                const field = error.meta?.target?.[0];
                throw new ConflictException(`User with this ${field} already exists`);
            }
            throw error;
        }
    }

    async findByPhone(phone: string): Promise<User | null> {
        return this.prisma.user.findUnique({
            where: { phone },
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
            },
        });
    }

    async findById(id: string): Promise<Pick<User, 'id' | 'phone' | 'username' | 'avatarUrl' | 'bio' | 'createdAt' | 'updatedAt' | 'online' | 'lastSeen'> | null> {
        if (!id) {
            throw new Error('User ID is required');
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
        } catch (error: any) {
            if (error.code === 'P2002') {
                const field = error.meta?.target?.[0];
                throw new ConflictException(
                    field === 'username'
                        ? 'Цей нікнейм уже зайнятий'
                        : field === 'phone'
                          ? 'Цей номер телефону вже використовується'
                          : 'Поле має бути унікальним',
                );
            }
            throw error;
        }
    }

    async saveAvatar(userId: string, file: MemoryUploadedFile) {
        const allowed = new Set(['image/jpeg', 'image/png', 'image/gif', 'image/webp']);
        if (!allowed.has(file.mimetype)) {
            throw new BadRequestException('Дозволені лише JPEG, PNG, GIF або WebP');
        }

        const extByMime: Record<string, string> = {
            'image/jpeg': '.jpg',
            'image/png': '.png',
            'image/gif': '.gif',
            'image/webp': '.webp',
        };
        const ext = extByMime[file.mimetype] ?? '.jpg';

        const dir = join(process.cwd(), 'uploads', 'avatars');
        await mkdir(dir, { recursive: true });
        const filename = `${userId}-${Date.now()}${ext}`;
        await writeFile(join(dir, filename), file.buffer);

        const publicPath = `/uploads/avatars/${filename}`;
        const base =
            this.config.get<string>('APP_URL')?.replace(/\/$/, '') ??
            `http://localhost:${process.env.PORT ?? 8000}`;
        const avatarUrl = `${base}${publicPath}`;

        return this.prisma.user.update({
            where: { id: userId },
            data: { avatarUrl },
            select: this.meSelect,
        });
    }
}