ALTER TABLE "ItineraryItem" ADD COLUMN "transportBookingId" TEXT;
CREATE INDEX "ItineraryItem_transportBookingId_idx" ON "ItineraryItem"("transportBookingId");
ALTER TABLE "ItineraryItem" ADD CONSTRAINT "ItineraryItem_transportBookingId_fkey"
    FOREIGN KEY ("transportBookingId") REFERENCES "Booking"("id") ON DELETE SET NULL ON UPDATE CASCADE;
