import { TravelIllustration } from "@/components/travel-illustration";
import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";

type EmptyStateProps = {
  icon: LucideIcon;
  title: string;
  description?: string;
  action?: ReactNode;
  className?: string;
  illustration?: "map" | "travelers" | "bookings" | "budget";
  variant?: "inline" | "centered";
};

export function EmptyState({ icon: Icon, title, description, action, className, variant = "inline", illustration }: EmptyStateProps) {
  return <div className={`empty-state empty-state--${variant}${className ? ` ${className}` : ""}`}>
    {(variant === "centered" || illustration) ? <TravelIllustration variant={illustration ?? "map"} className="empty-state-art" /> : <span className="empty-state-icon"><Icon size={20} strokeWidth={1.8} aria-hidden="true" /></span>}
    <div className="empty-state-copy">
      <strong>{title}</strong>
      {description && <p>{description}</p>}
      {action && <div className="empty-state-action">{action}</div>}
    </div>
  </div>;
}
