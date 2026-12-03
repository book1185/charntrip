export const transportModeGroups = [
  {
    label: "Road and local",
    options: [
      { value: "WALKING", label: "Walking" },
      { value: "BICYCLE", label: "Bicycle / e-bike" },
      { value: "SCOOTER", label: "Scooter / e-scooter" },
      { value: "MOTORCYCLE", label: "Motorcycle" },
      { value: "AUTO_RICKSHAW", label: "Auto rickshaw / tuk-tuk" },
      { value: "CAR", label: "Car" },
      { value: "TAXI", label: "Taxi" },
      { value: "RIDESHARE", label: "Rideshare" },
      { value: "BUS", label: "Bus" },
      { value: "COACH", label: "Coach" },
      { value: "SHUTTLE", label: "Shuttle" },
    ],
  },
  {
    label: "Rail",
    options: [
      { value: "TRAIN", label: "Train" },
      { value: "HIGH_SPEED_TRAIN", label: "High-speed train" },
      { value: "SUBWAY", label: "Subway / metro" },
      { value: "TRAM", label: "Tram / light rail" },
    ],
  },
  {
    label: "Water",
    options: [
      { value: "FERRY", label: "Ferry" },
      { value: "BOAT", label: "Boat" },
      { value: "WATER_TAXI", label: "Water taxi" },
    ],
  },
  {
    label: "Air and cable",
    options: [
      { value: "FLIGHT", label: "Plane" },
      { value: "HELICOPTER", label: "Helicopter" },
      { value: "CABLE_CAR", label: "Cable car / gondola" },
    ],
  },
  { label: "Other", options: [{ value: "OTHER", label: "Other" }] },
] as const;

export const transportModeNames: Record<string, string> = Object.fromEntries(
  transportModeGroups.flatMap(({ options }) => options.map(({ value, label }) => [value, label] as const)),
);
