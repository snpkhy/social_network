import {
    Body,
    Controller,
    Get,
    MaxFileSizeValidator,
    ParseFilePipe,
    Patch,
    Post,
    Query,
    Request,
    UploadedFile,
    UseGuards,
    UseInterceptors,
    NotFoundException,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { UsersService } from './users.service';
import { JwtAuthGuard } from 'src/auth/auth.guard';
import { UpdateProfileDto } from '@repo/types';
import type { MemoryUploadedFile } from './uploaded-file.type';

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
    @Patch('me')
    async patchMe(@Request() req, @Body() dto: UpdateProfileDto) {
        if (!req.user?.id) {
            throw new Error('User not found in request');
        }
        return this.usersService.updateProfile(req.user.id, dto);
    }

    @UseGuards(JwtAuthGuard)
    @Post('me/avatar')
    @UseInterceptors(FileInterceptor('file'))
    async uploadAvatar(
        @Request() req,
        @UploadedFile(
            new ParseFilePipe({
                fileIsRequired: true,
                validators: [new MaxFileSizeValidator({ maxSize: 5 * 1024 * 1024 })],
            }),
        )
        file: MemoryUploadedFile,
    ) {
        if (!req.user?.id) {
            throw new Error('User not found in request');
        }
        return this.usersService.saveAvatar(req.user.id, file);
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