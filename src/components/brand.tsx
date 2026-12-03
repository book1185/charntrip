import Image from "next/image";
import Link from "next/link";
import brandIcon from "@/app/icon.svg";

function Mark() {
  return (
    <Image src={brandIcon} alt="" className="brand-mark" loading="eager" unoptimized />
  );
}

export function BrandLockup() {
  return (
    <span className="brand" aria-hidden="true">
      <Mark />
      <span className="brand-wordmark"><span>charn</span><span className="brand-wordmark-accent">trip</span></span>
    </span>
  );
}

export function Brand({ label }: { label: string }) {
  return (
    <Link className="brand" href="/" aria-label={`Charntrip · ${label}`}>
      <Mark />
      <span className="brand-wordmark"><span>charn</span><span className="brand-wordmark-accent">trip</span></span>
    </Link>
  );
}
