"use client";

import { useSyncExternalStore } from "react";

interface Toast {
  id: number;
  message: string;
  actionLabel?: string;
  onAction?: () => void;
}

let current: Toast | null = null;
let timer: ReturnType<typeof setTimeout> | undefined;
let seq = 0;
const listeners = new Set<() => void>();

function emit() {
  for (const l of listeners) l();
}

function dismiss() {
  current = null;
  emit();
}

/** Shows a short message above the tab bar for 5 s, optionally with an action such as "Desfazer". */
export function showToast(message: string, action?: { label: string; onClick: () => void }) {
  clearTimeout(timer);
  current = { id: ++seq, message, actionLabel: action?.label, onAction: action?.onClick };
  emit();
  timer = setTimeout(dismiss, 5000);
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function Toaster() {
  const toast = useSyncExternalStore(subscribe, () => current, () => null);
  if (!toast) return null;
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-[calc(5rem+env(safe-area-inset-bottom))] z-30 flex justify-center px-4 md:bottom-8" role="status" aria-live="polite">
      <div key={toast.id} className="pointer-events-auto flex items-center gap-4 rounded-xl px-4 py-3 text-sm shadow-lg" style={{ background: "var(--text)", color: "var(--bg)" }}>
        <span>{toast.message}</span>
        {toast.actionLabel && (
          <button
            type="button"
            className="font-semibold"
            style={{ color: "var(--accent-soft)" }}
            onClick={() => {
              toast.onAction?.();
              dismiss();
            }}
          >
            {toast.actionLabel}
          </button>
        )}
      </div>
    </div>
  );
}
