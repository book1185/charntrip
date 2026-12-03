"use client";

import {
  Backpack, BedDouble, Bike, BriefcaseBusiness, Building2, BusFront, CableCar,
  Camera, Caravan, CarFront, CarTaxiFront, Compass, Footprints, Helicopter,
  Hotel, House, Landmark, Luggage, MapPin, Mountain, ParkingCircle, Plane,
  Ship, ShoppingBag, Sailboat, Tent, Ticket, TicketCheck, TrainFront, TramFront,
  TreePalm, UtensilsCrossed, Waves,
  type LucideIcon,
} from "lucide-react";
import type { BookingIcon } from "@/lib/booking-icons";

const bookingIcons: Record<BookingIcon, LucideIcon> = {
  BED_DOUBLE: BedDouble,
  CAR_FRONT: CarFront,
  TICKET: Ticket,
  PLANE: Plane,
  TRAIN: TrainFront,
  BUS: BusFront,
  SHIP: Ship,
  HOTEL: Hotel,
  HOUSE: House,
  MAP_PIN: MapPin,
  BIKE: Bike,
  CAR_TAXI_FRONT: CarTaxiFront,
  TRAM: TramFront,
  CABLE_CAR: CableCar,
  HELICOPTER: Helicopter,
  SAILBOAT: Sailboat,
  FOOTPRINTS: Footprints,
  BUILDING_2: Building2,
  TENT: Tent,
  CARAVAN: Caravan,
  LUGGAGE: Luggage,
  COMPASS: Compass,
  PARKING_CIRCLE: ParkingCircle,
  UTENSILS_CROSSED: UtensilsCrossed,
  LANDMARK: Landmark,
  CAMERA: Camera,
  MOUNTAIN: Mountain,
  SHOPPING_BAG: ShoppingBag,
  BRIEFCASE_BUSINESS: BriefcaseBusiness,
  TICKET_CHECK: TicketCheck,
  TREE_PALM: TreePalm,
  WAVES: Waves,
  BACKPACK: Backpack,
};

export function BookingIconGlyph({ icon, size = 18 }: { icon: BookingIcon; size?: number }) {
  const Icon = bookingIcons[icon];
  return <Icon size={size} aria-hidden="true" />;
}
