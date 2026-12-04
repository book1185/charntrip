import { CalendarDays, Ticket, UsersRound, Wallet } from "lucide-react";
import type { Messages } from "@/lib/locale";

export function TripDetailsSummary({ messages, className }: { messages: Messages; className: string }) {
  const details = [
    { icon: CalendarDays, label: messages.copy.tripDocument.tripDays },
    { icon: UsersRound, label: messages.copy.plannerClient.travelers },
    { icon: Ticket, label: messages.copy.tripDocument.bookings },
    { icon: Wallet, label: messages.copy.tripDocument.costs },
  ];

  return (
    <section className={`trip-details-summary ${className}`}>
      <h2>{messages.madeForYou}</h2>
      <ul className="trip-details-list">
        {details.map(({ icon: Icon, label }) => <li key={label}>
          <Icon size={18} aria-hidden="true" />
          <span>{label}</span>
        </li>)}
      </ul>
    </section>
  );
}
