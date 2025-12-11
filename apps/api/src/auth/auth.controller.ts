import { Body, Controller, Get, Post } from '@nestjs/common';
import RegisterDto from '@repo/types';

@Controller()
export class AuthController {
    @Post('register')
    register() {
        return 'Register';
    }

    @Get('login')
    login() {
        return 'Login';
    }
}