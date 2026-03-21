import { ChatsService } from "./chats.service";
import { ChatsGateway } from "./chats.gateway";
import { ChatsController } from "./chats.controller";
import { Module } from "@nestjs/common";
import { PrismaModule } from "prisma/prisma.module";
import { AuthModule } from "src/auth/auth.module";

@Module({
  imports: [PrismaModule, AuthModule],
  controllers: [ChatsController],
  providers: [ChatsService, ChatsGateway],
  exports: [ChatsService],
})
export class ChatsModule { }