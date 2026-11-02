-- CreateTable
CREATE TABLE "UsedPhoneVerificationToken" (
    "jti" TEXT NOT NULL,
    "purpose" TEXT NOT NULL,
    "usedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expiresAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "UsedPhoneVerificationToken_pkey" PRIMARY KEY ("jti")
);

-- CreateIndex
CREATE INDEX "UsedPhoneVerificationToken_expiresAt_idx" ON "UsedPhoneVerificationToken"("expiresAt");
