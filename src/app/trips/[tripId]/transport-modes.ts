export const transportModeGroups = [
  {
    id: "ROAD_LOCAL",
    options: ["WALKING", "BICYCLE", "SCOOTER", "MOTORCYCLE", "AUTO_RICKSHAW", "CAR", "TAXI", "RIDESHARE", "BUS", "COACH", "SHUTTLE"],
  },
  { id: "RAIL", options: ["TRAIN", "HIGH_SPEED_TRAIN", "SUBWAY", "TRAM"] },
  { id: "WATER", options: ["FERRY", "BOAT", "WATER_TAXI"] },
  { id: "AIR_CABLE", options: ["FLIGHT", "HELICOPTER", "CABLE_CAR"] },
  { id: "OTHER", options: ["OTHER"] },
] as const;

export type TransportMode = (typeof transportModeGroups)[number]["options"][number];
