ALTER TABLE "Trip"
ADD COLUMN "startsOn" DATE,
ADD COLUMN "endsOn" DATE,
ADD COLUMN "coverImageUrl" TEXT;

CREATE TYPE "ItemCategory" AS ENUM ('ACTIVITY', 'FOOD', 'TRANSPORT', 'NOTE', 'OTHER');
CREATE TYPE "AttendanceMode" AS ENUM ('FOLLOW_DAY', 'SELECTED');
CREATE TYPE "BookingKind" AS ENUM ('STAY', 'RENTAL');
CREATE TYPE "BookingStatus" AS ENUM ('ACTIVE', 'CANCELLED');
CREATE TYPE "ExpenseCategory" AS ENUM ('LODGING', 'TRANSPORT', 'FOOD', 'ACTIVITIES', 'OTHER');
CREATE TYPE "PaymentStatus" AS ENUM ('UNPAID', 'PARTIAL', 'PAID');
CREATE TYPE "SplitMode" AS ENUM ('EQUAL', 'CUSTOM');

CREATE TABLE "TripDay" (
    "id" TEXT NOT NULL,
    "tripId" TEXT NOT NULL,
    "date" DATE NOT NULL,
    "title" TEXT,
    "route" TEXT,
    "position" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "TripDay_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "Traveler" (
    "id" TEXT NOT NULL,
    "tripId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "email" TEXT,
    "color" TEXT NOT NULL DEFAULT '#7886c7',
    "position" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Traveler_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "DayAttendance" (
    "dayId" TEXT NOT NULL,
    "travelerId" TEXT NOT NULL,
    CONSTRAINT "DayAttendance_pkey" PRIMARY KEY ("dayId", "travelerId")
);

CREATE TABLE "ItineraryItem" (
    "id" TEXT NOT NULL,
    "tripId" TEXT NOT NULL,
    "dayId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "category" "ItemCategory" NOT NULL DEFAULT 'ACTIVITY',
    "startTime" TEXT,
    "endTime" TEXT,
    "location" TEXT,
    "notes" TEXT,
    "imageUrl" TEXT,
    "price" DECIMAL(12,2),
    "currency" TEXT NOT NULL DEFAULT 'USD',
    "attendanceMode" "AttendanceMode" NOT NULL DEFAULT 'FOLLOW_DAY',
    "position" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "ItineraryItem_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "ItemTraveler" (
    "itemId" TEXT NOT NULL,
    "travelerId" TEXT NOT NULL,
    CONSTRAINT "ItemTraveler_pkey" PRIMARY KEY ("itemId", "travelerId")
);

CREATE TABLE "ItineraryItemLink" (
    "id" TEXT NOT NULL,
    "itemId" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "url" TEXT NOT NULL,
    "position" INTEGER NOT NULL DEFAULT 0,
    CONSTRAINT "ItineraryItemLink_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "Booking" (
    "id" TEXT NOT NULL,
    "tripId" TEXT NOT NULL,
    "kind" "BookingKind" NOT NULL,
    "status" "BookingStatus" NOT NULL DEFAULT 'ACTIVE',
    "paymentStatus" "PaymentStatus" NOT NULL DEFAULT 'UNPAID',
    "title" TEXT NOT NULL,
    "vendor" TEXT,
    "location" TEXT,
    "imageUrl" TEXT,
    "startDate" DATE NOT NULL,
    "endDate" DATE NOT NULL,
    "startTime" TEXT,
    "endTime" TEXT,
    "price" DECIMAL(12,2),
    "currency" TEXT NOT NULL DEFAULT 'USD',
    "billableDays" INTEGER,
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "Booking_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "BookingDay" (
    "bookingId" TEXT NOT NULL,
    "dayId" TEXT NOT NULL,
    "position" INTEGER NOT NULL DEFAULT 0,
    CONSTRAINT "BookingDay_pkey" PRIMARY KEY ("bookingId", "dayId")
);

CREATE TABLE "BookingTraveler" (
    "bookingId" TEXT NOT NULL,
    "travelerId" TEXT NOT NULL,
    CONSTRAINT "BookingTraveler_pkey" PRIMARY KEY ("bookingId", "travelerId")
);

CREATE TABLE "BookingLink" (
    "id" TEXT NOT NULL,
    "bookingId" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "url" TEXT NOT NULL,
    "position" INTEGER NOT NULL DEFAULT 0,
    CONSTRAINT "BookingLink_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "Expense" (
    "id" TEXT NOT NULL,
    "tripId" TEXT NOT NULL,
    "dayId" TEXT,
    "title" TEXT NOT NULL,
    "category" "ExpenseCategory" NOT NULL DEFAULT 'OTHER',
    "amount" DECIMAL(12,2) NOT NULL,
    "currency" TEXT NOT NULL DEFAULT 'USD',
    "status" "PaymentStatus" NOT NULL DEFAULT 'UNPAID',
    "splitMode" "SplitMode" NOT NULL DEFAULT 'EQUAL',
    "payerId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "Expense_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "ExpenseShare" (
    "expenseId" TEXT NOT NULL,
    "travelerId" TEXT NOT NULL,
    "amount" DECIMAL(12,2) NOT NULL,
    CONSTRAINT "ExpenseShare_pkey" PRIMARY KEY ("expenseId", "travelerId")
);

CREATE UNIQUE INDEX "TripDay_tripId_date_key" ON "TripDay"("tripId", "date");
CREATE INDEX "TripDay_tripId_date_idx" ON "TripDay"("tripId", "date");
CREATE INDEX "Traveler_tripId_position_idx" ON "Traveler"("tripId", "position");
CREATE INDEX "DayAttendance_travelerId_idx" ON "DayAttendance"("travelerId");
CREATE INDEX "ItineraryItem_dayId_position_idx" ON "ItineraryItem"("dayId", "position");
CREATE INDEX "ItineraryItem_tripId_idx" ON "ItineraryItem"("tripId");
CREATE INDEX "ItemTraveler_travelerId_idx" ON "ItemTraveler"("travelerId");
CREATE INDEX "ItineraryItemLink_itemId_position_idx" ON "ItineraryItemLink"("itemId", "position");
CREATE INDEX "Booking_tripId_status_startDate_idx" ON "Booking"("tripId", "status", "startDate");
CREATE INDEX "BookingDay_dayId_position_idx" ON "BookingDay"("dayId", "position");
CREATE INDEX "BookingTraveler_travelerId_idx" ON "BookingTraveler"("travelerId");
CREATE INDEX "BookingLink_bookingId_position_idx" ON "BookingLink"("bookingId", "position");
CREATE INDEX "Expense_tripId_category_status_idx" ON "Expense"("tripId", "category", "status");
CREATE INDEX "Expense_dayId_idx" ON "Expense"("dayId");
CREATE INDEX "ExpenseShare_travelerId_idx" ON "ExpenseShare"("travelerId");

ALTER TABLE "TripDay" ADD CONSTRAINT "TripDay_tripId_fkey" FOREIGN KEY ("tripId") REFERENCES "Trip"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Traveler" ADD CONSTRAINT "Traveler_tripId_fkey" FOREIGN KEY ("tripId") REFERENCES "Trip"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "DayAttendance" ADD CONSTRAINT "DayAttendance_dayId_fkey" FOREIGN KEY ("dayId") REFERENCES "TripDay"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "DayAttendance" ADD CONSTRAINT "DayAttendance_travelerId_fkey" FOREIGN KEY ("travelerId") REFERENCES "Traveler"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ItineraryItem" ADD CONSTRAINT "ItineraryItem_tripId_fkey" FOREIGN KEY ("tripId") REFERENCES "Trip"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ItineraryItem" ADD CONSTRAINT "ItineraryItem_dayId_fkey" FOREIGN KEY ("dayId") REFERENCES "TripDay"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ItemTraveler" ADD CONSTRAINT "ItemTraveler_itemId_fkey" FOREIGN KEY ("itemId") REFERENCES "ItineraryItem"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ItemTraveler" ADD CONSTRAINT "ItemTraveler_travelerId_fkey" FOREIGN KEY ("travelerId") REFERENCES "Traveler"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ItineraryItemLink" ADD CONSTRAINT "ItineraryItemLink_itemId_fkey" FOREIGN KEY ("itemId") REFERENCES "ItineraryItem"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Booking" ADD CONSTRAINT "Booking_tripId_fkey" FOREIGN KEY ("tripId") REFERENCES "Trip"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "BookingDay" ADD CONSTRAINT "BookingDay_bookingId_fkey" FOREIGN KEY ("bookingId") REFERENCES "Booking"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "BookingDay" ADD CONSTRAINT "BookingDay_dayId_fkey" FOREIGN KEY ("dayId") REFERENCES "TripDay"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "BookingTraveler" ADD CONSTRAINT "BookingTraveler_bookingId_fkey" FOREIGN KEY ("bookingId") REFERENCES "Booking"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "BookingTraveler" ADD CONSTRAINT "BookingTraveler_travelerId_fkey" FOREIGN KEY ("travelerId") REFERENCES "Traveler"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "BookingLink" ADD CONSTRAINT "BookingLink_bookingId_fkey" FOREIGN KEY ("bookingId") REFERENCES "Booking"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Expense" ADD CONSTRAINT "Expense_tripId_fkey" FOREIGN KEY ("tripId") REFERENCES "Trip"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Expense" ADD CONSTRAINT "Expense_dayId_fkey" FOREIGN KEY ("dayId") REFERENCES "TripDay"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "Expense" ADD CONSTRAINT "Expense_payerId_fkey" FOREIGN KEY ("payerId") REFERENCES "Traveler"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "ExpenseShare" ADD CONSTRAINT "ExpenseShare_expenseId_fkey" FOREIGN KEY ("expenseId") REFERENCES "Expense"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ExpenseShare" ADD CONSTRAINT "ExpenseShare_travelerId_fkey" FOREIGN KEY ("travelerId") REFERENCES "Traveler"("id") ON DELETE CASCADE ON UPDATE CASCADE;
