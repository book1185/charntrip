CREATE TABLE "TripPublicLink" (
  "tripId" TEXT NOT NULL,
  "token" TEXT NOT NULL,
  "expiresAt" TIMESTAMP(3),
  "includeCosts" BOOLEAN NOT NULL DEFAULT false,
  "includeAttachments" BOOLEAN NOT NULL DEFAULT true,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "TripPublicLink_pkey" PRIMARY KEY ("tripId"),
  CONSTRAINT "TripPublicLink_tripId_fkey" FOREIGN KEY ("tripId") REFERENCES "Trip"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "TripPublicLink_token_key" ON "TripPublicLink"("token");
