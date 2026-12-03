CREATE TYPE "MoneyCategory" AS ENUM ('LODGING', 'TRANSPORT', 'FOOD', 'ACTIVITIES', 'OTHER');
CREATE TYPE "CostSplitMode" AS ENUM ('EQUAL', 'CUSTOM', 'UNASSIGNED');
CREATE TYPE "CostScope" AS ENUM ('SHARED', 'PERSONAL', 'REFERENCE');
CREATE TYPE "CostStage" AS ENUM ('ESTIMATE', 'ACTUAL');

CREATE TABLE "MoneyEntry" (
    "id" TEXT NOT NULL,
    "tripId" TEXT NOT NULL,
    "dayId" TEXT,
    "bookingId" TEXT,
    "itemId" TEXT,
    "title" TEXT NOT NULL,
    "category" "MoneyCategory" NOT NULL DEFAULT 'OTHER',
    "amount" DECIMAL(12,2) NOT NULL,
    "currency" TEXT NOT NULL DEFAULT 'USD',
    "scope" "CostScope" NOT NULL DEFAULT 'SHARED',
    "stage" "CostStage" NOT NULL DEFAULT 'ACTUAL',
    "splitMode" "CostSplitMode" NOT NULL DEFAULT 'EQUAL',
    "paymentStatus" "PaymentStatus" NOT NULL DEFAULT 'UNPAID',
    "payerId" TEXT,
    "followsContext" BOOLEAN NOT NULL DEFAULT false,
    "position" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "MoneyEntry_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "MoneyEntry_amount_check" CHECK ("amount" > 0),
    CONSTRAINT "MoneyEntry_source_check" CHECK (num_nonnulls("bookingId", "itemId") <= 1)
);

CREATE TABLE "MoneyEntryShare" (
    "entryId" TEXT NOT NULL,
    "travelerId" TEXT NOT NULL,
    "amount" DECIMAL(12,2) NOT NULL,
    CONSTRAINT "MoneyEntryShare_pkey" PRIMARY KEY ("entryId", "travelerId"),
    CONSTRAINT "MoneyEntryShare_amount_check" CHECK ("amount" >= 0)
);

CREATE TABLE "MoneyEntryPayment" (
    "id" TEXT NOT NULL,
    "entryId" TEXT NOT NULL,
    "payerId" TEXT,
    "amount" DECIMAL(12,2) NOT NULL,
    "paidAt" DATE,
    "note" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "MoneyEntryPayment_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "MoneyEntryPayment_amount_check" CHECK ("amount" > 0)
);

CREATE INDEX "MoneyEntry_tripId_category_paymentStatus_idx" ON "MoneyEntry"("tripId", "category", "paymentStatus");
CREATE INDEX "MoneyEntry_dayId_position_idx" ON "MoneyEntry"("dayId", "position");
CREATE INDEX "MoneyEntry_bookingId_position_idx" ON "MoneyEntry"("bookingId", "position");
CREATE INDEX "MoneyEntry_itemId_position_idx" ON "MoneyEntry"("itemId", "position");
CREATE INDEX "MoneyEntry_payerId_idx" ON "MoneyEntry"("payerId");
CREATE INDEX "MoneyEntryShare_travelerId_idx" ON "MoneyEntryShare"("travelerId");
CREATE INDEX "MoneyEntryPayment_entryId_paidAt_idx" ON "MoneyEntryPayment"("entryId", "paidAt");
CREATE INDEX "MoneyEntryPayment_payerId_idx" ON "MoneyEntryPayment"("payerId");

ALTER TABLE "MoneyEntry" ADD CONSTRAINT "MoneyEntry_tripId_fkey" FOREIGN KEY ("tripId") REFERENCES "Trip"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "MoneyEntry" ADD CONSTRAINT "MoneyEntry_dayId_fkey" FOREIGN KEY ("dayId") REFERENCES "TripDay"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "MoneyEntry" ADD CONSTRAINT "MoneyEntry_bookingId_fkey" FOREIGN KEY ("bookingId") REFERENCES "Booking"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "MoneyEntry" ADD CONSTRAINT "MoneyEntry_itemId_fkey" FOREIGN KEY ("itemId") REFERENCES "ItineraryItem"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "MoneyEntry" ADD CONSTRAINT "MoneyEntry_payerId_fkey" FOREIGN KEY ("payerId") REFERENCES "Traveler"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "MoneyEntryShare" ADD CONSTRAINT "MoneyEntryShare_entryId_fkey" FOREIGN KEY ("entryId") REFERENCES "MoneyEntry"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "MoneyEntryShare" ADD CONSTRAINT "MoneyEntryShare_travelerId_fkey" FOREIGN KEY ("travelerId") REFERENCES "Traveler"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "MoneyEntryPayment" ADD CONSTRAINT "MoneyEntryPayment_entryId_fkey" FOREIGN KEY ("entryId") REFERENCES "MoneyEntry"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "MoneyEntryPayment" ADD CONSTRAINT "MoneyEntryPayment_payerId_fkey" FOREIGN KEY ("payerId") REFERENCES "Traveler"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Preserve standalone expenses and their saved allocations/payments.
INSERT INTO "MoneyEntry" ("id", "tripId", "dayId", "title", "category", "amount", "currency", "scope", "stage", "splitMode", "paymentStatus", "payerId", "createdAt", "updatedAt")
SELECT 'cost_expense_' || e."id", e."tripId", e."dayId", e."title", e."category"::text::"MoneyCategory",
       CASE WHEN e."amount" > 0 THEN e."amount" ELSE (SELECT SUM(p."amount") FROM "MoneyPayment" p WHERE p."expenseId" = e."id") END, e."currency",
       CASE WHEN e."splitMode" = 'PERSONAL' THEN 'PERSONAL'::"CostScope" ELSE 'SHARED'::"CostScope" END,
       'ACTUAL'::"CostStage",
       CASE WHEN e."splitMode" = 'CUSTOM' THEN 'CUSTOM'::"CostSplitMode" WHEN e."splitMode" = 'UNASSIGNED' THEN 'UNASSIGNED'::"CostSplitMode" ELSE 'EQUAL'::"CostSplitMode" END,
       e."status", e."payerId", e."createdAt", e."updatedAt"
FROM "Expense" e
WHERE e."amount" > 0 OR EXISTS (SELECT 1 FROM "MoneyPayment" p WHERE p."expenseId" = e."id");

INSERT INTO "MoneyEntryShare" ("entryId", "travelerId", "amount")
SELECT 'cost_expense_' || s."expenseId", s."travelerId", s."amount" FROM "ExpenseShare" s
JOIN "MoneyEntry" e ON e."id" = 'cost_expense_' || s."expenseId";

-- A booking charge is now a regular cost attached to its booking.
INSERT INTO "MoneyEntry" ("id", "tripId", "dayId", "bookingId", "title", "category", "amount", "currency", "scope", "stage", "splitMode", "paymentStatus", "payerId", "createdAt", "updatedAt")
SELECT 'cost_charge_' || c."id", b."tripId", day."id", c."bookingId", c."title",
       CASE WHEN b."kind" = 'STAY' THEN 'LODGING'::"MoneyCategory" ELSE 'TRANSPORT'::"MoneyCategory" END,
       CASE WHEN c."amount" > 0 THEN c."amount" ELSE (SELECT SUM(p."amount") FROM "MoneyPayment" p WHERE p."bookingChargeId" = c."id") END, b."currency",
       CASE WHEN c."mode" = 'PERSONAL' THEN 'PERSONAL'::"CostScope" ELSE 'SHARED'::"CostScope" END,
       'ACTUAL'::"CostStage",
       CASE WHEN c."mode" IN ('CUSTOM', 'PER_PERSON') THEN 'CUSTOM'::"CostSplitMode" WHEN c."mode" = 'UNASSIGNED' THEN 'UNASSIGNED'::"CostSplitMode" ELSE 'EQUAL'::"CostSplitMode" END,
       c."status", c."payerId", c."createdAt", c."updatedAt"
FROM "BookingCharge" c
JOIN "Booking" b ON b."id" = c."bookingId"
LEFT JOIN "TripDay" day ON day."tripId" = b."tripId" AND day."date" = b."startDate"
WHERE c."amount" > 0 OR EXISTS (SELECT 1 FROM "MoneyPayment" p WHERE p."bookingChargeId" = c."id");

INSERT INTO "MoneyEntryShare" ("entryId", "travelerId", "amount")
SELECT 'cost_charge_' || s."chargeId", s."travelerId", s."amount" FROM "BookingChargeShare" s
JOIN "MoneyEntry" e ON e."id" = 'cost_charge_' || s."chargeId";

-- A booking without itemized charges becomes one booking-linked cost.
INSERT INTO "MoneyEntry" ("id", "tripId", "dayId", "bookingId", "title", "category", "amount", "currency", "scope", "stage", "splitMode", "paymentStatus", "payerId", "followsContext", "createdAt", "updatedAt")
SELECT 'cost_booking_' || b."id", b."tripId", day."id", b."id", b."title",
       CASE WHEN b."kind" = 'STAY' THEN 'LODGING'::"MoneyCategory" ELSE 'TRANSPORT'::"MoneyCategory" END,
       CASE WHEN b."price" > 0 THEN b."price" ELSE (SELECT SUM(p."amount") FROM "MoneyPayment" p WHERE p."bookingId" = b."id") END, b."currency", 'SHARED'::"CostScope", 'ACTUAL'::"CostStage",
       CASE WHEN EXISTS (SELECT 1 FROM "BookingTraveler" bt WHERE bt."bookingId" = b."id") THEN 'EQUAL'::"CostSplitMode" ELSE 'UNASSIGNED'::"CostSplitMode" END,
       b."paymentStatus", b."payerId", EXISTS (SELECT 1 FROM "BookingTraveler" bt WHERE bt."bookingId" = b."id"), b."createdAt", b."updatedAt"
FROM "Booking" b
LEFT JOIN "TripDay" day ON day."tripId" = b."tripId" AND day."date" = b."startDate"
WHERE (b."price" > 0 OR EXISTS (SELECT 1 FROM "MoneyPayment" p WHERE p."bookingId" = b."id"))
  AND NOT EXISTS (SELECT 1 FROM "BookingCharge" c WHERE c."bookingId" = b."id");

-- Preserve a legacy booking total alongside itemized charges without counting it twice.
INSERT INTO "MoneyEntry" ("id", "tripId", "dayId", "bookingId", "title", "category", "amount", "currency", "scope", "stage", "splitMode", "paymentStatus", "payerId", "createdAt", "updatedAt")
SELECT 'cost_booking_payment_' || b."id", b."tripId", day."id", b."id", b."title" || ' (booking total)',
       CASE WHEN b."kind" = 'STAY' THEN 'LODGING'::"MoneyCategory" ELSE 'TRANSPORT'::"MoneyCategory" END,
       CASE WHEN b."price" > 0 THEN b."price" ELSE (SELECT SUM(p."amount") FROM "MoneyPayment" p WHERE p."bookingId" = b."id") END, b."currency",
       'REFERENCE'::"CostScope", 'ACTUAL'::"CostStage", 'UNASSIGNED'::"CostSplitMode", b."paymentStatus", b."payerId", b."createdAt", b."updatedAt"
FROM "Booking" b
LEFT JOIN "TripDay" day ON day."tripId" = b."tripId" AND day."date" = b."startDate"
WHERE (b."price" > 0 OR EXISTS (SELECT 1 FROM "MoneyPayment" p WHERE p."bookingId" = b."id"))
  AND EXISTS (SELECT 1 FROM "BookingCharge" c WHERE c."bookingId" = b."id");

-- Itinerary prices remain as planned estimates and follow the stop's attendance.
INSERT INTO "MoneyEntry" ("id", "tripId", "dayId", "itemId", "title", "category", "amount", "currency", "scope", "stage", "splitMode", "paymentStatus", "followsContext", "createdAt", "updatedAt")
SELECT 'cost_item_' || i."id", i."tripId", i."dayId", i."id", i."title",
       CASE i."category" WHEN 'FOOD' THEN 'FOOD'::"MoneyCategory" WHEN 'TRANSPORT' THEN 'TRANSPORT'::"MoneyCategory" WHEN 'ACTIVITY' THEN 'ACTIVITIES'::"MoneyCategory" ELSE 'OTHER'::"MoneyCategory" END,
       i."price", i."currency", 'SHARED'::"CostScope", 'ESTIMATE'::"CostStage", 'EQUAL'::"CostSplitMode", 'UNPAID'::"PaymentStatus", true, i."createdAt", i."updatedAt"
FROM "ItineraryItem" i
WHERE i."price" > 0;

INSERT INTO "MoneyEntryPayment" ("id", "entryId", "payerId", "amount", "paidAt", "note", "createdAt")
SELECT p."id", 'cost_expense_' || p."expenseId", p."payerId", p."amount", p."paidAt", p."note", p."createdAt"
FROM "MoneyPayment" p JOIN "MoneyEntry" e ON e."id" = 'cost_expense_' || p."expenseId"
WHERE p."expenseId" IS NOT NULL;

INSERT INTO "MoneyEntryPayment" ("id", "entryId", "payerId", "amount", "paidAt", "note", "createdAt")
SELECT p."id", CASE WHEN EXISTS (SELECT 1 FROM "BookingCharge" c WHERE c."bookingId" = p."bookingId")
                     THEN 'cost_booking_payment_' || p."bookingId" ELSE 'cost_booking_' || p."bookingId" END,
       p."payerId", p."amount", p."paidAt", p."note", p."createdAt"
FROM "MoneyPayment" p
JOIN "MoneyEntry" e ON e."id" = CASE WHEN EXISTS (SELECT 1 FROM "BookingCharge" c WHERE c."bookingId" = p."bookingId")
                                     THEN 'cost_booking_payment_' || p."bookingId" ELSE 'cost_booking_' || p."bookingId" END
WHERE p."bookingId" IS NOT NULL;

INSERT INTO "MoneyEntryPayment" ("id", "entryId", "payerId", "amount", "paidAt", "note", "createdAt")
SELECT p."id", 'cost_charge_' || p."bookingChargeId", p."payerId", p."amount", p."paidAt", p."note", p."createdAt"
FROM "MoneyPayment" p JOIN "MoneyEntry" e ON e."id" = 'cost_charge_' || p."bookingChargeId"
WHERE p."bookingChargeId" IS NOT NULL;

-- Money entries survive deleting their planner context. The link is optional metadata.
ALTER TABLE "Booking" DROP CONSTRAINT IF EXISTS "Booking_payerId_fkey";
DROP INDEX IF EXISTS "Booking_payerId_idx";
DROP TABLE "MoneyPayment";
DROP TABLE "BookingChargeShare";
DROP TABLE "BookingCharge";
DROP TABLE "ExpenseShare";
DROP TABLE "Expense";
ALTER TABLE "Booking" DROP COLUMN "paymentStatus", DROP COLUMN "payerId", DROP COLUMN "price", DROP COLUMN "currency";
ALTER TABLE "ItineraryItem" DROP COLUMN "price", DROP COLUMN "currency";
DROP TYPE "BookingChargeMode";
DROP TYPE "SplitMode";
DROP TYPE "ExpenseCategory";
