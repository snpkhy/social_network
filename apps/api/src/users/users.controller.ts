import { Body, Controller, Get, Post } from '@nestjs/common';
import { RegisterDto } from '@repo/types';
import { UsersService } from './users.service';

@Controller()
export class UsersController {
    constructor (private readonly usersService: UsersService) { }
    @Post('register')
    create(@Body() dto: RegisterDto) {
        return this.usersService.create(dto);
    }

    @Get('login')
    findByEmail() {
        return 'Login';
    }
}