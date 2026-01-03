import { Injectable, ConflictException } from '@nestjs/common';
import { RegisterDto } from '@repo/types';
import { PrismaService } from 'prisma/prisma.service';
import * as bcrypt from "bcryptjs";

@Injectable()
export class UsersService {
    constructor(private prisma: PrismaService) {}

    async create(dto: RegisterDto) {
        // Check if user with email or username already exists
        const existingUser = await this.prisma.user.findFirst({
            where: {
                OR: [
                    { email: dto.email },
                    { username: dto.username }
                ]
            }
        });

        if (existingUser) {
            if (existingUser.email === dto.email) {
                throw new ConflictException('User with this email already exists');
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
                    email: dto.email,
                    passwordHash: hash,
                },
                select: {
                    id: true,
                    email: true,
                    username: true,
                    createdAt: true,
                    updatedAt: true,
                },
            });
        } catch (error: any) {
            // Handle Prisma unique constraint errors
            if (error.code === 'P2002') {
                const field = error.meta?.target?.[0];
                throw new ConflictException(`User with this ${field} already exists`);
            }
            throw error;
        }
    }

    async findByEmail(email: string) {
        return this.prisma.user.findUnique({
            where: { email },
          });
    }

    async findById(id: string) {
        return this.prisma.user.findUnique({
            where: { id },
            select: {
                id: true,
                email: true,
                username: true,
                createdAt: true,
                updatedAt: true,
              },
          });
    }
}