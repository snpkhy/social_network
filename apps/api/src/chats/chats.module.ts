import { ChatsService } from "./chats.service";
import { ChatsGateway } from "./chats.gateway";
import { Module } from "@nestjs/common";
import { PrismaModule } from "prisma/prisma.module";

@Module({
    imports: [PrismaModule],
    providers: [ChatsService, ChatsGateway],
    exports: [ChatsService],
  })
export class ChatsModule {}