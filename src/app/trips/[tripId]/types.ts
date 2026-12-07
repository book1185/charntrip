import type { BookingIcon } from "@/lib/booking-icons";

export type LinkRecord = { id: string; label: string; url: string; position: number };
export type AttachmentRecord = { fileName: string; name: string; url: string; contentType: string; sizeBytes: number; position: number };

export type ActionResult = {
  ok: boolean;
  error?: string;
  fieldErrors?: Record<string, string>;
  confirmationRequired?: boolean;
  missingDates?: string[];
};

export type TravelerRecord = {
  id: string;
  name: string;
  email: string | null;
  color: string;
  position: number;
};

export type ItemRecord = {
  id: string;
  dayId: string;
  title: string;
  category: string;
  icon: BookingIcon | null;
  startTime: string | null;
  endTime: string | null;
  endDayOffset: number;
  startTimeZone: string | null;
  endTimeZone: string | null;
  location: string | null;
  googleMapsUrl: string | null;
  origin: string | null;
  destination: string | null;
  originGoogleMapsUrl: string | null;
  destinationGoogleMapsUrl: string | null;
  transportMode: string | null;
  transportModeOther: string | null;
  driveDurationMinutes: number | null;
  driveDistanceKm: number | null;
  driveBufferMinutes: number | null;
  notes: string | null;
  imageUrl: string | null;
  transportBookingId: string | null;
  attendanceMode: "FOLLOW_DAY" | "SELECTED";
  position: number;
  travelerIds: string[];
  links: LinkRecord[];
  attachments: AttachmentRecord[];
};

export type BookingRoomRecord = {
  id: string;
  title: string;
  startDate: string | null;
  endDate: string | null;
  costId: string | null;
  travelerIds: string[];
};

export type BookingRecord = {
  id: string;
  kind: "STAY" | "RENTAL" | "PASS";
  icon: BookingIcon;
  status: "ACTIVE" | "CANCELLED";
  title: string;
  vendor: string | null;
  location: string | null;
  googleMapsUrl: string | null;
  returnLocation: string | null;
  returnGoogleMapsUrl: string | null;
  imageUrl: string | null;
  startDate: string;
  endDate: string;
  startTime: string | null;
  endTime: string | null;
  billableDays: number | null;
  notes: string | null;
  travelerIds: string[];
  links: LinkRecord[];
  attachments: AttachmentRecord[];
  dayIds: string[];
  rooms?: BookingRoomRecord[];
};

export type MoneyPaymentRecord = {
  id: string;
  amount: string;
  payerId: string | null;
  payerName: string | null;
  paidAt: string | null;
  note: string | null;
};

export type DayRecord = {
  id: string;
  date: string;
  title: string | null;
  route: string | null;
  position: number;
  travelerIds: string[];
  items: ItemRecord[];
  bookings: Array<{ id: string; position: number }>;
};

export type MoneyEntryRecord = {
  id: string;
  dayId: string | null;
  dayDate: string | null;
  bookingId: string | null;
  itemId: string | null;
  title: string;
  category: string;
  amount: string;
  currency: string;
  unitPrice: string | null;
  scope: "SHARED" | "PERSONAL" | "REFERENCE";
  stage: "ESTIMATE" | "ACTUAL";
  splitMode: string;
  paymentStatus: string;
  payerId: string | null;
  payerName: string | null;
  followsContext: boolean;
  position: number;
  attachments: AttachmentRecord[];
  shares: Array<{ travelerId: string; travelerName: string; amount: string }>;
  payments: MoneyPaymentRecord[];
};

export type TripRecord = {
  id: string;
  title: string;
  location: string | null;
  currency: string;
  startsOn: string | null;
  endsOn: string | null;
  coverImageUrl: string | null;
  attachments: AttachmentRecord[];
  days: DayRecord[];
  travelers: TravelerRecord[];
  bookings: BookingRecord[];
  moneyEntries: MoneyEntryRecord[];
};

export type RecentTripRecord = {
  id: string;
  title: string;
  location: string | null;
  startsOn: string | null;
  endsOn: string | null;
  coverImageUrl: string | null;
};

export type EditorState =
  | { kind: "trip" }
  | { kind: "day"; dayId: string }
  | { kind: "traveler"; dayId?: string; traveler?: TravelerRecord }
  | { kind: "item"; dayId: string; item?: ItemRecord; draft?: Partial<ItemRecord>; copy?: boolean; insertAfterRef?: string; driveArrivalTarget?: { time: string; title: string; dayOffset: number; timeZone: string | null } }
  | { kind: "booking"; booking?: BookingRecord; bookingKind?: "STAY" | "RENTAL" | "PASS" }
  | { kind: "money"; entry?: MoneyEntryRecord; dayId?: string; bookingId?: string; itemId?: string };
