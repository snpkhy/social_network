import { Body, Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from 'prisma/prisma.service';
import { RegisterDto } from '@repo/types';

@Injectable()
export class UsersService {
    constructor (private prismaService: PrismaService) {}
    create(dto: RegisterDto) {
        return this.prismaService.user.create({data: {
            // passwordHash: dto.username,
            // id: 1,
            username: dto.username,
            email: dto.email,
            passwordHash: dto.password
        }})
    }

    findByEmail() {
        return 'Login';
    }
}