ALTER TABLE "Booking" ADD COLUMN "payerId" TEXT;
CREATE INDEX "Booking_payerId_idx" ON "Booking"("payerId");
ALTER TABLE "Booking" ADD CONSTRAINT "Booking_payerId_fkey" FOREIGN KEY ("payerId") REFERENCES "Traveler"("id") ON DELETE SET NULL ON UPDATE CASCADE;

CREATE TABLE "MoneyPayment" (
    "id" TEXT NOT NULL,
    "expenseId" TEXT,
    "bookingId" TEXT,
    "bookingChargeId" TEXT,
    "payerId" TEXT,
    "amount" DECIMAL(12,2) NOT NULL,
    "paidAt" DATE,
    "note" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "MoneyPayment_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "MoneyPayment_amount_check" CHECK ("amount" > 0),
    CONSTRAINT "MoneyPayment_parent_check" CHECK (num_nonnulls("expenseId", "bookingId", "bookingChargeId") = 1)
);

CREATE INDEX "MoneyPayment_expenseId_paidAt_idx" ON "MoneyPayment"("expenseId", "paidAt");
CREATE INDEX "MoneyPayment_bookingId_paidAt_idx" ON "MoneyPayment"("bookingId", "paidAt");
CREATE INDEX "MoneyPayment_bookingChargeId_paidAt_idx" ON "MoneyPayment"("bookingChargeId", "paidAt");
CREATE INDEX "MoneyPayment_payerId_idx" ON "MoneyPayment"("payerId");

ALTER TABLE "MoneyPayment" ADD CONSTRAINT "MoneyPayment_expenseId_fkey" FOREIGN KEY ("expenseId") REFERENCES "Expense"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "MoneyPayment" ADD CONSTRAINT "MoneyPayment_bookingId_fkey" FOREIGN KEY ("bookingId") REFERENCES "Booking"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "MoneyPayment" ADD CONSTRAINT "MoneyPayment_bookingChargeId_fkey" FOREIGN KEY ("bookingChargeId") REFERENCES "BookingCharge"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "MoneyPayment" ADD CONSTRAINT "MoneyPayment_payerId_fkey" FOREIGN KEY ("payerId") REFERENCES "Traveler"("id") ON DELETE SET NULL ON UPDATE CASCADE;
