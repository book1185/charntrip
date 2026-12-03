export type BookingKind = "STAY" | "RENTAL" | "PASS";

export const bookingIconGroups = [
  { label: "Places to stay", options: [
    { value: "BED_DOUBLE", label: "Bed" },
    { value: "HOTEL", label: "Hotel" },
    { value: "HOUSE", label: "Home" },
    { value: "BUILDING_2", label: "Apartment" },
    { value: "TENT", label: "Tent" },
    { value: "CARAVAN", label: "Campervan" },
  ] },
  { label: "Getting around", options: [
    { value: "CAR_FRONT", label: "Car" },
    { value: "CAR_TAXI_FRONT", label: "Taxi" },
    { value: "BIKE", label: "Bicycle" },
    { value: "BUS", label: "Bus" },
    { value: "TRAIN", label: "Train" },
    { value: "TRAM", label: "Tram" },
    { value: "SHIP", label: "Boat" },
    { value: "SAILBOAT", label: "Sailboat" },
    { value: "CABLE_CAR", label: "Cable car" },
    { value: "PLANE", label: "Plane" },
    { value: "HELICOPTER", label: "Helicopter" },
    { value: "FOOTPRINTS", label: "Walking" },
  ] },
  { label: "Travel essentials", options: [
    { value: "TICKET", label: "Ticket or pass" },
    { value: "LUGGAGE", label: "Luggage" },
    { value: "BACKPACK", label: "Backpack" },
    { value: "BRIEFCASE_BUSINESS", label: "Work bag" },
    { value: "MAP_PIN", label: "Place" },
    { value: "COMPASS", label: "Compass" },
    { value: "PARKING_CIRCLE", label: "Parking" },
  ] },
  { label: "Food and activities", options: [
    { value: "UTENSILS_CROSSED", label: "Food" },
    { value: "LANDMARK", label: "Landmark" },
    { value: "CAMERA", label: "Camera" },
    { value: "MOUNTAIN", label: "Outdoors" },
    { value: "TREE_PALM", label: "Island" },
    { value: "WAVES", label: "Beach" },
    { value: "SHOPPING_BAG", label: "Shopping" },
    { value: "TICKET_CHECK", label: "Event" },
  ] },
] as const;

export type BookingIcon = (typeof bookingIconGroups)[number]["options"][number]["value"];

type BookingIconOption = { value: BookingIcon; label: string };
export const bookingIconOptions: BookingIconOption[] = [];
for (const group of bookingIconGroups) {
  for (const option of group.options) bookingIconOptions.push(option);
}

export function defaultBookingIcon(kind: BookingKind): BookingIcon {
  if (kind === "RENTAL") return "CAR_FRONT";
  if (kind === "PASS") return "TICKET";
  return "BED_DOUBLE";
}

export function isBookingIcon(value: unknown): value is BookingIcon {
  return typeof value === "string" && bookingIconOptions.some((option) => option.value === value);
}
