import { Body, Controller, Get, Post } from '@nestjs/common';
import { RegisterDto, LoginDto } from '@repo/types';
import { UsersService } from './users.service';

@Controller()
export class UsersController {
    constructor(private readonly usersService: UsersService) {}

    @Post('register')
    async create(@Body() dto: RegisterDto) {
        return await this.usersService.create(dto);
    }

    @Post('login')
    async login(@Body() dto: LoginDto) {
        return await this.usersService.findByEmailAndPassword(dto);
    }
}