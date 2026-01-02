import { Injectable, UnauthorizedException } from '@nestjs/common';
import { RegisterDto, LoginDto } from '@repo/types';
import { PrismaService } from 'prisma/prisma.service';
import * as bcrypt from "bcryptjs";

@Injectable()
export class UsersService {
    constructor(private prisma: PrismaService) {}

    async create(dto: RegisterDto) {

        const salt = await bcrypt.genSalt(10);
        const hash = await bcrypt.hash(dto.password, salt);

        const user = await this.prisma.user.create({
            data: {
                username: dto.username,
                email: dto.email,
                passwordHash: hash
            }
        });
        return user.id || "";
    }

    async findByEmailAndPassword(dto: LoginDto) {
        const user = await this.prisma.user.findUnique({
            where: {
                email: dto.email
            }
        });

        if (!user) {
            throw new UnauthorizedException('Invalid email or password');
        }

        const isPasswordValid = await bcrypt.compare(dto.password, user.passwordHash);
        
        if (!isPasswordValid) {
            throw new UnauthorizedException('Invalid email or password');
        }

        const { passwordHash, ...userWithoutPassword } = user;
        return userWithoutPassword;
    }
}