import { ChatsService } from "./chats.service";
import { Module } from "@nestjs/common";
import { PrismaModule } from "prisma/prisma.module";

@Module({
    imports: [PrismaModule],
    providers: [ChatsService],
    exports: [ChatsService],
  })
export class ChatsModule {}