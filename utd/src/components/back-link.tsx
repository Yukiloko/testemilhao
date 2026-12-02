import Link from "next/link";
import { ChevronLeftIcon } from "./icons";

export function BackLink({ href, label }: { href: string; label: string }) {
  return (
    <Link href={href} className="-ml-1 mb-3 inline-flex items-center gap-0.5 text-sm font-medium" style={{ color: "var(--accent)" }}>
      <ChevronLeftIcon className="size-5" />
      {label}
    </Link>
  );
}
