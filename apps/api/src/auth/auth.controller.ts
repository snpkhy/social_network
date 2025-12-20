import { Body, Controller, Get, Post } from '@nestjs/common';
import { RegisterDto } from '@repo/types';

@Controller()
export class AuthController {
    @Post('register')
    register(@Body() dto: RegisterDto) {
        console.log(dto.email, dto.username, dto.password);
        return dto;
    }

    @Get('login')
    login() {
        return 'Login';
    }
}