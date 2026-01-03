import { Injectable, UnauthorizedException } from '@nestjs/common';
import { UsersService } from 'src/users/users.service';
import { JwtService } from '@nestjs/jwt';
import { LoginDto, RegisterDto } from '@repo/types';
import * as bcrypt from 'bcryptjs';

@Injectable()
export class AuthService {
    constructor (
        private readonly usersServce: UsersService,
        private readonly jwtService: JwtService
    ) {}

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
        const token = await this.jwtService.signAsync(payload);

        const { passwordHash, ...safeUser } = user;

        return {
        message: 'Login successful',
        token,
        user: safeUser,
        };
    } 
}
