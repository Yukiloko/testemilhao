"use client";

import { useEffect } from "react";
import { applyTheme, readThemePreference } from "@/lib/theme";

/** Registers the offline service worker (production only) and keeps the theme in step with the system. */
export function ServiceWorker() {
  useEffect(() => {
    if (process.env.NODE_ENV === "production" && "serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => {
        // The app still works online without the worker.
      });
    }
    applyTheme(readThemePreference());
    const media = matchMedia("(prefers-color-scheme: dark)");
    const onChange = () => applyTheme(readThemePreference());
    media.addEventListener("change", onChange);
    return () => media.removeEventListener("change", onChange);
  }, []);

  return null;
}
