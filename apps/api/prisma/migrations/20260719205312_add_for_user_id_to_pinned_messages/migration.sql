-- DropIndex
DROP INDEX "PinnedMessage_chatId_messageId_key";

-- AlterTable
ALTER TABLE "PinnedMessage" ADD COLUMN     "forUserId" TEXT;

-- CreateIndex
CREATE INDEX "PinnedMessage_chatId_forUserId_idx" ON "PinnedMessage"("chatId", "forUserId");

-- CreateIndex
CREATE UNIQUE INDEX "PinnedMessage_chatId_messageId_forUserId_key" ON "PinnedMessage"("chatId", "messageId", "forUserId");

-- CreateIndex
CREATE UNIQUE INDEX "PinnedMessage_chatId_messageId_global_key" ON "PinnedMessage"("chatId", "messageId") WHERE "forUserId" IS NULL;

-- AddForeignKey
ALTER TABLE "PinnedMessage" ADD CONSTRAINT "PinnedMessage_forUserId_fkey" FOREIGN KEY ("forUserId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

