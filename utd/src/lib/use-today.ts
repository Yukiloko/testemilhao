"use client";

import { useEffect, useState } from "react";
import { toDateKey } from "./dates";

/**
 * Today's local date key. Re-checks at midnight and whenever the app comes back to the
 * foreground, so a PWA left open overnight does not keep showing yesterday.
 * Returns null during the server render, where "today" is unknown.
 */
export function useToday(): string | null {
  const [today, setToday] = useState<string | null>(null);

  useEffect(() => {
    const refresh = () => setToday(toDateKey(new Date()));
    refresh();
    let timer: ReturnType<typeof setTimeout>;
    const scheduleMidnight = () => {
      const next = new Date();
      next.setHours(24, 0, 1, 0);
      timer = setTimeout(() => {
        refresh();
        scheduleMidnight();
      }, next.getTime() - Date.now());
    };
    scheduleMidnight();
    const onVisible = () => {
      if (document.visibilityState === "visible") refresh();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, []);

  return today;
}

/** Minutes since local midnight, refreshed every 30 s (for the "now" line and past/next events). */
export function useNowMinutes(): number | null {
  const [minutes, setMinutes] = useState<number | null>(null);
  useEffect(() => {
    const read = () => {
      const d = new Date();
      setMinutes(d.getHours() * 60 + d.getMinutes());
    };
    read();
    const id = setInterval(read, 30_000);
    document.addEventListener("visibilitychange", read);
    return () => {
      clearInterval(id);
      document.removeEventListener("visibilitychange", read);
    };
  }, []);
  return minutes;
}
