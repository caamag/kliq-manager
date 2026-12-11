-- AlterTable
ALTER TABLE "Establishment" ADD COLUMN     "autoRenew" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "billingPeriod" TEXT,
ADD COLUMN     "plan" TEXT,
ADD COLUMN     "planExpiresAt" TIMESTAMP(3),
ADD COLUMN     "stripeCustomerId" TEXT,
ADD COLUMN     "stripeSubscriptionId" TEXT;

-- CreateTable
CREATE TABLE "BillingPayment" (
    "id" TEXT NOT NULL,
    "establishmentId" TEXT NOT NULL,
    "stripeId" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "plan" TEXT NOT NULL,
    "period" TEXT NOT NULL,
    "method" TEXT NOT NULL,
    "amountCents" INTEGER NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'pending',
    "periodEnd" TIMESTAMP(3),
    "paidAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "BillingPayment_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "BillingPayment_stripeId_key" ON "BillingPayment"("stripeId");

-- CreateIndex
CREATE INDEX "BillingPayment_establishmentId_createdAt_idx" ON "BillingPayment"("establishmentId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "Establishment_stripeCustomerId_key" ON "Establishment"("stripeCustomerId");

-- CreateIndex
CREATE UNIQUE INDEX "Establishment_stripeSubscriptionId_key" ON "Establishment"("stripeSubscriptionId");

-- AddForeignKey
ALTER TABLE "BillingPayment" ADD CONSTRAINT "BillingPayment_establishmentId_fkey" FOREIGN KEY ("establishmentId") REFERENCES "Establishment"("id") ON DELETE CASCADE ON UPDATE CASCADE;

