"use client";

import { useSyncExternalStore } from "react";

/** True on screens at least 768 px wide (the computer layout). False while prerendering. */
export function useIsWide(): boolean {
  return useSyncExternalStore(
    (onChange) => {
      const media = matchMedia("(min-width: 768px)");
      media.addEventListener("change", onChange);
      return () => media.removeEventListener("change", onChange);
    },
    () => matchMedia("(min-width: 768px)").matches,
    () => false,
  );
}
