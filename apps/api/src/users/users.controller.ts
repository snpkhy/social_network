import { Controller, Get, UseGuards, Request } from '@nestjs/common';
import { UsersService } from './users.service';
import { JwtAuthGuard } from 'src/auth/jwt-auth.guard'; 

@Controller('users')
export class UsersController {
    constructor(private readonly usersService: UsersService) {}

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
}