import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { UsersController } from './users.controller';
import { UsersService } from './users.service';
import { PrismaModule } from 'src/prisma/prisma.module';
import { AvatarStorageService } from './avatar-storage.service';
import { PasswordService } from './password.service';

@Module({
  imports: [PrismaModule, ConfigModule],
  controllers: [UsersController],
  providers: [UsersService, AvatarStorageService, PasswordService],
  exports: [UsersService, PasswordService],
})
export class UsersModule {}
