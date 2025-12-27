import { Body, Controller, Get, Post } from '@nestjs/common';
import { RegisterDto } from '@repo/types';
import { UsersService } from './users.service';

@Controller('users')
export class UsersController {
    constructor(private readonly usersService: UsersService) {}

    @Post('register')
    create(@Body() dto: RegisterDto) {
        console.log(dto.email, dto.username, dto.password);
        return this.usersService.create(dto);
    }

    @Get('login')
    findByEmail() {
        return this.usersService.findByEmail();
    }
}