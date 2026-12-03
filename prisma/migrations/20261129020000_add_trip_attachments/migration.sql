CREATE TYPE "AttachmentOwnerType" AS ENUM ('TRIP', 'STOP', 'BOOKING', 'COST');

CREATE TABLE "TripAttachment" (
    "id" TEXT NOT NULL,
    "tripId" TEXT NOT NULL,
    "ownerType" "AttachmentOwnerType" NOT NULL,
    "ownerId" TEXT NOT NULL,
    "fileName" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "contentType" TEXT NOT NULL,
    "sizeBytes" INTEGER NOT NULL,
    "position" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "TripAttachment_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "TripAttachment_tripId_fileName_key"
    ON "TripAttachment"("tripId", "fileName");

CREATE INDEX "TripAttachment_tripId_ownerType_ownerId_position_idx"
    ON "TripAttachment"("tripId", "ownerType", "ownerId", "position");

ALTER TABLE "TripAttachment"
    ADD CONSTRAINT "TripAttachment_tripId_fkey"
    FOREIGN KEY ("tripId") REFERENCES "Trip"("id")
    ON DELETE CASCADE ON UPDATE CASCADE;
