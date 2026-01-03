import { Injectable } from '@nestjs/common';
import { RegisterDto } from '@repo/types';
import { PrismaService } from 'prisma/prisma.service';
import * as bcrypt from "bcryptjs";

@Injectable()
export class UsersService {
    constructor(private prisma: PrismaService) {}

    async create(dto: RegisterDto) {
        const hash = await bcrypt.hash(dto.password, 10);

        return this.prisma.user.create({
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