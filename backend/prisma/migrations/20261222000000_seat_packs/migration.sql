-- AlterTable
ALTER TABLE "BillingPayment" ADD COLUMN     "seatPackId" TEXT,
ADD COLUMN     "seats" INTEGER;

-- CreateTable
CREATE TABLE "SeatPack" (
    "id" TEXT NOT NULL,
    "establishmentId" TEXT NOT NULL,
    "quantity" INTEGER NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SeatPack_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "SeatPack_establishmentId_idx" ON "SeatPack"("establishmentId");

-- AddForeignKey
ALTER TABLE "SeatPack" ADD CONSTRAINT "SeatPack_establishmentId_fkey" FOREIGN KEY ("establishmentId") REFERENCES "Establishment"("id") ON DELETE CASCADE ON UPDATE CASCADE;

