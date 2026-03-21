import { BadGatewayException, BadRequestException, Injectable, UnauthorizedException } from '@nestjs/common';
import { UsersService } from 'src/users/users.service';
import { JwtService } from '@nestjs/jwt';
import { LoginDto, RegisterDto } from '@repo/types';
import * as bcrypt from 'bcryptjs';
import * as jwt from 'jsonwebtoken';
import { User } from 'src/generated/prisma';
import { TwilioVerifyService } from './twilio-verify.service';

@Injectable()
export class AuthService {
    private readonly refreshSecret: string;

    constructor (
        private readonly usersService: UsersService,
        private readonly jwtService: JwtService,
        private readonly twilioVerifyService: TwilioVerifyService,
    ) {
        const secret = process.env.JWT_REFRESH_SECRET || process.env.JWT_SECRET;
        if (!secret) {
            throw new Error('JWT_REFRESH_SECRET or JWT_SECRET must be defined');
        }
        this.refreshSecret = secret;
    }

    async phoneStart(phone: string) {
        try {
            const res = await this.twilioVerifyService.startSms(phone);
            if (!res?.sid) {
                throw new BadRequestException('Failed to send code');
            }
            return { ok: true };
        } catch (error) {
            if (error instanceof BadRequestException) {
                throw error;
            }
            throw new BadGatewayException('SMS provider error');
        }
    }

    async phoneVerify(phone: string, code: string) {
        try {
            const res = await this.twilioVerifyService.checkCode(phone, code);
            if (!res?.valid) {
                throw new BadRequestException('Invalid code');
            }
            return { ok: true };
        } catch (error) {
            if (error instanceof BadRequestException) {
                throw error;
            }
            throw new BadGatewayException('SMS provider error');
        }
    }

    async register(dto: RegisterDto) {
        const user = await this.usersService.create(dto);
        
        const payload = { sub: user.id, phone: user.phone };
        const accessToken = await this.jwtService.signAsync(payload);
        const refreshToken = jwt.sign(payload, this.refreshSecret, { expiresIn: '7d' });

        return {
            message: 'Account created successfully',
            user: user,
            accessToken,
            refreshToken,
        };
    }

    async login(dto: LoginDto) {
        const user = await this.usersService.findByPhone(dto.phone);
        
        if (!user) {
            throw new UnauthorizedException('Invalid phone or password');
        }
      
        const isValid = await bcrypt.compare(dto.password, user.passwordHash);
        if (!isValid) {
            throw new UnauthorizedException('Invalid phone or password');
        }
        
        const payload = { sub: user.id, phone: user.phone };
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
            const payload = jwt.verify(refreshToken, this.refreshSecret) as { sub: string; phone: string };
            
            const user = await this.usersService.findById(payload.sub);

            if (!user) {
                throw new UnauthorizedException('User not found');
            }

            const newPayload = { sub: user.id, phone: user.phone };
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