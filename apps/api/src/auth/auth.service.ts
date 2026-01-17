import { Injectable, UnauthorizedException, BadRequestException } from '@nestjs/common';
import { UsersService } from 'src/users/users.service';
import { JwtService } from '@nestjs/jwt';
import { LoginDto, RegisterDto } from '@repo/types';
import * as bcrypt from 'bcryptjs';
import * as jwt from 'jsonwebtoken';

@Injectable()
export class AuthService {
    private readonly refreshSecret: string;

    constructor (
        private readonly usersServce: UsersService,
        private readonly jwtService: JwtService
    ) {
        this.refreshSecret = process.env.JWT_REFRESH_SECRET || process.env.JWT_SECRET || 'dev_refresh_secret';
    }

    async register(dto: RegisterDto) {
        const user = await this.usersServce.create(dto);
        return {
            message: 'Account created successfully',
            user
        };
    }

    async login(dto: LoginDto) {
        const user = await this.usersServce.findByEmail(dto.email);

        if (!user) {
            throw new UnauthorizedException('Invalid email or password');
        }
      
        const isValid = await bcrypt.compare(dto.password, user.passwordHash);
        if (!isValid) {
            throw new UnauthorizedException('Invalid email or password');
        }
        
        const payload = { sub: user.id, email: user.email };
        const accessToken = await this.jwtService.signAsync(payload);
        const refreshToken = jwt.sign(payload, this.refreshSecret, { expiresIn: '7d' });

        const { passwordHash, ...safeUser } = user;

        return {
            message: 'Login successful',
            accessToken,
            refreshToken,
            user: safeUser,
        };
    }

    async refresh(refreshToken: string) {
        try {
            const payload = jwt.verify(refreshToken, this.refreshSecret) as { sub: string; email: string };
            
            const user = await this.usersServce.findById(payload.sub);
            if (!user) {
                throw new UnauthorizedException('User not found');
            }

            const newPayload = { sub: user.id, email: user.email };
            const accessToken = await this.jwtService.signAsync(newPayload);
            const newRefreshToken = jwt.sign(newPayload, this.refreshSecret, { expiresIn: '7d' });

            return {
                accessToken,
                refreshToken: newRefreshToken,
            };
        } catch (error) {
            throw new UnauthorizedException('Invalid refresh token');
        }
    }
}
