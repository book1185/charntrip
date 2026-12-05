CREATE TABLE "BookingRoom" (
    "id" TEXT NOT NULL,
    "bookingId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "startDate" DATE,
    "endDate" DATE,
    "costId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "BookingRoom_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "BookingRoomTraveler" (
    "roomId" TEXT NOT NULL,
    "travelerId" TEXT NOT NULL,
    CONSTRAINT "BookingRoomTraveler_pkey" PRIMARY KEY ("roomId", "travelerId")
);

CREATE INDEX "BookingRoom_bookingId_idx" ON "BookingRoom"("bookingId");
CREATE UNIQUE INDEX "BookingRoom_costId_key" ON "BookingRoom"("costId");
CREATE INDEX "BookingRoomTraveler_travelerId_idx" ON "BookingRoomTraveler"("travelerId");

ALTER TABLE "BookingRoom" ADD CONSTRAINT "BookingRoom_bookingId_fkey" FOREIGN KEY ("bookingId") REFERENCES "Booking"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "BookingRoom" ADD CONSTRAINT "BookingRoom_costId_fkey" FOREIGN KEY ("costId") REFERENCES "MoneyEntry"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "BookingRoomTraveler" ADD CONSTRAINT "BookingRoomTraveler_roomId_fkey" FOREIGN KEY ("roomId") REFERENCES "BookingRoom"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "BookingRoomTraveler" ADD CONSTRAINT "BookingRoomTraveler_travelerId_fkey" FOREIGN KEY ("travelerId") REFERENCES "Traveler"("id") ON DELETE CASCADE ON UPDATE CASCADE;
