CREATE TYPE "TransportMode" AS ENUM (
  'WALKING',
  'BICYCLE',
  'SCOOTER',
  'MOTORCYCLE',
  'AUTO_RICKSHAW',
  'CAR',
  'TAXI',
  'RIDESHARE',
  'BUS',
  'COACH',
  'SHUTTLE',
  'TRAIN',
  'HIGH_SPEED_TRAIN',
  'SUBWAY',
  'TRAM',
  'FERRY',
  'BOAT',
  'WATER_TAXI',
  'FLIGHT',
  'HELICOPTER',
  'CABLE_CAR',
  'OTHER'
);

ALTER TABLE "ItineraryItem"
ADD COLUMN "origin" TEXT,
ADD COLUMN "destination" TEXT,
ADD COLUMN "transportMode" "TransportMode",
ADD COLUMN "transportModeOther" TEXT;
