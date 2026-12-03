import Link from "next/link";
import { Compass } from "lucide-react";

export function Brand({ label }: { label: string }) {
  return (
    <Link className="brand" href="/" aria-label={`elsewhere · ${label}`}>
      <span className="brand-mark"><Compass aria-hidden="true" size={20} /></span>
      <span>elsewhere</span>
    </Link>
  );
}
