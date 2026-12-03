export type BookingKind = "STAY" | "RENTAL" | "PASS";

export const bookingIconGroups = [
  { id: "PLACES_TO_STAY", options: [
    { value: "BED_DOUBLE" },
    { value: "HOTEL" },
    { value: "HOUSE" },
    { value: "BUILDING_2" },
    { value: "TENT" },
    { value: "CARAVAN" },
  ] },
  { id: "GETTING_AROUND", options: [
    { value: "CAR_FRONT" },
    { value: "CAR_TAXI_FRONT" },
    { value: "BIKE" },
    { value: "BUS" },
    { value: "TRAIN" },
    { value: "TRAM" },
    { value: "SHIP" },
    { value: "SAILBOAT" },
    { value: "CABLE_CAR" },
    { value: "PLANE" },
    { value: "HELICOPTER" },
    { value: "FOOTPRINTS" },
  ] },
  { id: "TRAVEL_ESSENTIALS", options: [
    { value: "TICKET" },
    { value: "LUGGAGE" },
    { value: "BACKPACK" },
    { value: "BRIEFCASE_BUSINESS" },
    { value: "MAP_PIN" },
    { value: "COMPASS" },
    { value: "PARKING_CIRCLE" },
  ] },
  { id: "FOOD_ACTIVITIES", options: [
    { value: "UTENSILS_CROSSED" },
    { value: "LANDMARK" },
    { value: "CAMERA" },
    { value: "MOUNTAIN" },
    { value: "TREE_PALM" },
    { value: "WAVES" },
    { value: "SHOPPING_BAG" },
    { value: "TICKET_CHECK" },
  ] },
] as const;

export type BookingIcon = (typeof bookingIconGroups)[number]["options"][number]["value"];

export const bookingIconOptions: BookingIcon[] = [];
for (const group of bookingIconGroups) {
  for (const option of group.options) bookingIconOptions.push(option.value);
}

export function defaultBookingIcon(kind: BookingKind): BookingIcon {
  if (kind === "RENTAL") return "CAR_FRONT";
  if (kind === "PASS") return "TICKET";
  return "BED_DOUBLE";
}

export function isBookingIcon(value: unknown): value is BookingIcon {
  return typeof value === "string" && bookingIconOptions.includes(value as BookingIcon);
}
