import {
  BadRequestException,
  Body,
  Controller,
  Get,
  MaxFileSizeValidator,
  ParseFilePipe,
  Patch,
  Put,
  Post,
  Query,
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
import { CurrentUser } from 'src/auth/current-user.decorator';
import type { AuthenticatedUser } from 'src/auth/auth.types';
import { UpdateEncryptionKeyDto } from './dto/update-encryption-key.dto';

@Controller('users')
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  @UseGuards(JwtAuthGuard)
  @Get('me')
  async getMe(@CurrentUser() user: AuthenticatedUser) {
    const profile = await this.usersService.findById(user.id);

    if (!profile) {
      throw new NotFoundException('User not found');
    }

    return profile;
  }

  @UseGuards(JwtAuthGuard)
  @Patch('me')
  async patchMe(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: UpdateProfileDto,
  ) {
    return this.usersService.updateProfile(user.id, dto);
  }

  @UseGuards(JwtAuthGuard)
  @Put('me/encryption-key')
  async putEncryptionKey(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: UpdateEncryptionKeyDto,
  ) {
    return this.usersService.updateEncryptionKey(user.id, dto);
  }

  @UseGuards(JwtAuthGuard)
  @Post('me/avatar')
  @UseInterceptors(FileInterceptor('file'))
  async uploadAvatar(
    @CurrentUser() user: AuthenticatedUser,
    @UploadedFile(
      new ParseFilePipe({
        fileIsRequired: true,
        validators: [new MaxFileSizeValidator({ maxSize: 5 * 1024 * 1024 })],
      }),
    )
    file: MemoryUploadedFile,
  ) {
    return this.usersService.saveAvatar(user.id, file);
  }

  @UseGuards(JwtAuthGuard)
  @Get('search')
  async searchByUsername(@Query('username') username: string) {
    if (!username?.trim()) {
      throw new BadRequestException('Username is required');
    }

    const user = await this.usersService.findByUsername(username);
    if (!user) throw new NotFoundException('User not found');
    return user;
  }
}
