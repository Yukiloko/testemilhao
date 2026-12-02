"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ComponentType, ReactNode, SVGProps } from "react";
import { CalendarIcon, CheckCircleIcon, SettingsIcon, SunIcon, TargetIcon } from "./icons";

interface Tab {
  href: string;
  label: string;
  Icon: ComponentType<SVGProps<SVGSVGElement>>;
}

const TABS: Tab[] = [
  { href: "/", label: "Hoje", Icon: SunIcon },
  { href: "/habitos/", label: "Hábitos", Icon: CheckCircleIcon },
  { href: "/agenda/", label: "Agenda", Icon: CalendarIcon },
  { href: "/metas/", label: "Metas", Icon: TargetIcon },
  { href: "/ajustes/", label: "Ajustes", Icon: SettingsIcon },
];

function isActive(pathname: string, href: string) {
  if (href === "/") return pathname === "/";
  return pathname.startsWith(href.replace(/\/$/, ""));
}

/** Same five tabs everywhere: a side menu on wide screens, a bottom bar on the phone. */
export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname() ?? "/";

  return (
    <div className="min-h-dvh md:flex">
      <aside className="sticky top-0 hidden h-dvh w-60 shrink-0 flex-col gap-1 border-r p-4 md:flex" style={{ borderColor: "var(--border)" }}>
        <div className="mb-6 flex items-center gap-2 px-3 pt-2">
          <span className="grid size-8 place-items-center rounded-lg text-xs font-black tracking-tight text-white" style={{ background: "var(--accent)" }}>
            UTD
          </span>
          <span className="text-lg font-bold tracking-tight">UTD</span>
        </div>
        <nav aria-label="Principal" className="flex flex-col gap-1">
          {TABS.map(({ href, label, Icon }) => {
            const active = isActive(pathname, href);
            return (
              <Link
                key={href}
                href={href}
                aria-current={active ? "page" : undefined}
                className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition"
                style={active ? { background: "var(--accent-soft)", color: "var(--accent)" } : { color: "var(--muted)" }}
              >
                <Icon className="size-5" />
                {label}
              </Link>
            );
          })}
        </nav>
      </aside>

      <main className="mx-auto w-full max-w-3xl px-4 pt-[max(1.25rem,env(safe-area-inset-top))] pb-28 md:px-10 md:pt-10 md:pb-12">{children}</main>

      <nav
        aria-label="Principal"
        className="pb-safe fixed inset-x-0 bottom-0 z-20 border-t backdrop-blur-xl md:hidden"
        style={{ borderColor: "var(--border)", background: "color-mix(in srgb, var(--surface) 88%, transparent)" }}
      >
        <ul className="mx-auto grid max-w-md grid-cols-5">
          {TABS.map(({ href, label, Icon }) => {
            const active = isActive(pathname, href);
            return (
              <li key={href}>
                <Link
                  href={href}
                  aria-current={active ? "page" : undefined}
                  className="flex flex-col items-center gap-0.5 pt-2 pb-1.5 text-[11px] font-medium"
                  style={{ color: active ? "var(--accent)" : "var(--muted)" }}
                >
                  <Icon className="size-6" />
                  {label}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
    </div>
  );
}
