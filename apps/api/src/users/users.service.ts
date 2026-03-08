import { Injectable, ConflictException } from '@nestjs/common';
import { RegisterDto } from '@repo/types';
import { PrismaService } from 'prisma/prisma.service';
import * as bcrypt from "bcryptjs";
import { User } from 'src/generated/prisma';

@Injectable()
export class UsersService {
    constructor(private prisma: PrismaService) { }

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
            select: {
                id: true,
                phone: true,
                username: true,
                avatarUrl: true,
                bio: true,
                createdAt: true,
                updatedAt: true,
                online: true,
                lastSeen: true,
            },
        });
    }
}