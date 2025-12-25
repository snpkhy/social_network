import { Injectable } from '@nestjs/common';
import { RegisterDto } from '@repo/types';
import { PrismaService } from 'prisma/prisma.service';

@Injectable()
export class UsersService {
    constructor(private prisma: PrismaService) {}

    create(dto: RegisterDto) {
        // TODO: Implement user registration logic
        return dto;
    }

    findByEmail() {
        // TODO: Implement login logic
        return 'Login';
    }
}