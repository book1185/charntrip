ALTER TYPE "BookingKind" ADD VALUE 'PASS';
ALTER TYPE "SplitMode" ADD VALUE 'PERSONAL';
ALTER TYPE "SplitMode" ADD VALUE 'UNASSIGNED';

CREATE TYPE "BookingChargeMode" AS ENUM ('EQUAL', 'PER_PERSON', 'CUSTOM', 'PERSONAL', 'UNASSIGNED');

CREATE TABLE "BookingCharge" (
    "id" TEXT NOT NULL,
    "bookingId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "mode" "BookingChargeMode" NOT NULL DEFAULT 'EQUAL',
    "amount" DECIMAL(12,2) NOT NULL,
    "unitPrice" DECIMAL(12,2),
    "status" "PaymentStatus" NOT NULL DEFAULT 'UNPAID',
    "payerId" TEXT,
    "position" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "BookingCharge_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "BookingChargeShare" (
    "chargeId" TEXT NOT NULL,
    "travelerId" TEXT NOT NULL,
    "amount" DECIMAL(12,2) NOT NULL,
    CONSTRAINT "BookingChargeShare_pkey" PRIMARY KEY ("chargeId", "travelerId")
);

CREATE INDEX "BookingCharge_bookingId_position_idx" ON "BookingCharge"("bookingId", "position");
CREATE INDEX "BookingCharge_payerId_idx" ON "BookingCharge"("payerId");
CREATE INDEX "BookingChargeShare_travelerId_idx" ON "BookingChargeShare"("travelerId");

ALTER TABLE "BookingCharge" ADD CONSTRAINT "BookingCharge_bookingId_fkey" FOREIGN KEY ("bookingId") REFERENCES "Booking"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "BookingCharge" ADD CONSTRAINT "BookingCharge_payerId_fkey" FOREIGN KEY ("payerId") REFERENCES "Traveler"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "BookingChargeShare" ADD CONSTRAINT "BookingChargeShare_chargeId_fkey" FOREIGN KEY ("chargeId") REFERENCES "BookingCharge"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "BookingChargeShare" ADD CONSTRAINT "BookingChargeShare_travelerId_fkey" FOREIGN KEY ("travelerId") REFERENCES "Traveler"("id") ON DELETE CASCADE ON UPDATE CASCADE;
