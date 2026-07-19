-- DropIndex
DROP INDEX "PinnedMessage_chatId_messageId_key";

-- AlterTable
ALTER TABLE "PinnedMessage" ADD COLUMN     "forUserId" TEXT;

-- CreateIndex
CREATE INDEX "PinnedMessage_chatId_forUserId_idx" ON "PinnedMessage"("chatId", "forUserId");

-- AddForeignKey
ALTER TABLE "PinnedMessage" ADD CONSTRAINT "PinnedMessage_forUserId_fkey" FOREIGN KEY ("forUserId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
