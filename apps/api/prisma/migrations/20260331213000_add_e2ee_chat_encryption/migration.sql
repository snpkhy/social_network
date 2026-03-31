-- AlterTable
ALTER TABLE "Chat"
ADD COLUMN "activeKeyVersion" INTEGER NOT NULL DEFAULT 0;

-- AlterTable
ALTER TABLE "Message"
ADD COLUMN "encryptedPayload" TEXT,
ADD COLUMN "encryptionIv" TEXT,
ADD COLUMN "encryptionVersion" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN "keyVersion" INTEGER NOT NULL DEFAULT 0;

-- AlterTable
ALTER TABLE "User"
ADD COLUMN "encryptionPublicKey" TEXT,
ADD COLUMN "encryptionPublicKeyAlgorithm" TEXT,
ADD COLUMN "encryptionKeyFingerprint" TEXT;

-- CreateTable
CREATE TABLE "ChatKeyEnvelope" (
    "id" TEXT NOT NULL,
    "chatId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "createdByUserId" TEXT NOT NULL,
    "keyVersion" INTEGER NOT NULL,
    "wrappedKey" TEXT NOT NULL,
    "algorithm" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ChatKeyEnvelope_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "ChatKeyEnvelope_chatId_userId_keyVersion_key"
ON "ChatKeyEnvelope"("chatId", "userId", "keyVersion");

-- CreateIndex
CREATE INDEX "ChatKeyEnvelope_chatId_userId_idx"
ON "ChatKeyEnvelope"("chatId", "userId");

-- AddForeignKey
ALTER TABLE "ChatKeyEnvelope"
ADD CONSTRAINT "ChatKeyEnvelope_chatId_fkey"
FOREIGN KEY ("chatId") REFERENCES "Chat"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ChatKeyEnvelope"
ADD CONSTRAINT "ChatKeyEnvelope_userId_fkey"
FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ChatKeyEnvelope"
ADD CONSTRAINT "ChatKeyEnvelope_createdByUserId_fkey"
FOREIGN KEY ("createdByUserId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
