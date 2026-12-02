"use client";

import Link from "next/link";
import { formatTimeRange, type EventPhase } from "@/lib/events";
import type { CalendarEvent } from "@/lib/types";

export function eventHref(event: CalendarEvent) {
  return `/agenda/evento/?id=${event.id}`;
}

/** One event in a list (tela Hoje): time on the left, past events dimmed, the next one highlighted. */
export function EventRow({ event, phase }: { event: CalendarEvent; phase?: EventPhase }) {
  const past = phase === "past";
  const highlight = phase === "next" || phase === "now";
  return (
    <li>
      <Link
        href={eventHref(event)}
        className="flex items-start gap-3 px-1 py-2.5"
        style={{ opacity: past ? 0.5 : 1 }}
        aria-label={`${event.title}, ${formatTimeRange(event)}${phase === "now" ? ", agora" : phase === "next" ? ", próximo" : ""}`}
      >
        <span className="w-[5.5rem] shrink-0 pt-px text-sm tabular-nums" style={{ color: highlight ? "var(--accent)" : "var(--muted)", fontWeight: highlight ? 600 : 400 }}>
          {formatTimeRange(event)}
        </span>
        <span className="min-w-0 flex-1 border-l-[3px] pl-3" style={{ borderColor: highlight ? "var(--accent)" : "var(--border)" }}>
          <span className="flex items-center gap-2">
            <span className={`truncate font-medium ${past ? "line-through" : ""}`}>{event.title}</span>
            {phase === "now" && <Badge>Agora</Badge>}
            {phase === "next" && <Badge>Próximo</Badge>}
          </span>
          {event.location && <span className="text-muted block truncate text-xs">{event.location}</span>}
        </span>
      </Link>
    </li>
  );
}

function Badge({ children }: { children: string }) {
  return (
    <span className="shrink-0 rounded-md px-1.5 py-0.5 text-[10px] font-bold tracking-wide uppercase" style={{ background: "var(--accent-soft)", color: "var(--accent)" }}>
      {children}
    </span>
  );
}
