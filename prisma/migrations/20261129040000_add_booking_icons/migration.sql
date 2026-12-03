CREATE TYPE "BookingIcon" AS ENUM (
  'BED_DOUBLE',
  'CAR_FRONT',
  'TICKET',
  'PLANE',
  'TRAIN',
  'BUS',
  'SHIP',
  'HOTEL',
  'HOUSE',
  'MAP_PIN'
);

ALTER TABLE "Booking" ADD COLUMN "icon" "BookingIcon";
