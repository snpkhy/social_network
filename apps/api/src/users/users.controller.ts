import { Controller, Get, Query, UseGuards, Request, NotFoundException } from '@nestjs/common';
import { UsersService } from './users.service';
import { JwtAuthGuard } from 'src/auth/auth.guard';

@Controller('users')
export class UsersController {
    constructor(private readonly usersService: UsersService) { }

    @UseGuards(JwtAuthGuard)
    @Get('me')
    async getMe(@Request() req) {
        if (!req.user || !req.user.id) {
            throw new Error('User not found in request');
        }

        const user = await this.usersService.findById(req.user.id);

        if (!user) {
            throw new Error('User not found in database');
        }

        return user;
    }

    @UseGuards(JwtAuthGuard)
    @Get('search')
    async searchByUsername(@Query('username') username: string) {
        if (!username) throw new NotFoundException('Username is required');
        const user = await this.usersService.findByUsername(username);
        if (!user) throw new NotFoundException('User not found');
        return user;
    }
}