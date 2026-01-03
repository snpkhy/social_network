import { Controller, Get, Body } from '@nestjs/common';
import { UsersService } from './users.service';


@Controller('users')
export class UsersController {
    constructor(private readonly usersService: UsersService) {}

    @Get('me')
    getMe(@Body() req) {
        return this.usersService.findById(req.user.id);
    } 
}