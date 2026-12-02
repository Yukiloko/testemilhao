"use client";

import Link from "next/link";
import type { CSSProperties, ReactNode } from "react";
import { currentStreak, describeFrequency, formatStreak, quantityOn, type CheckinIndex } from "@/lib/habits";
import { setCheckin } from "@/lib/store";
import type { Habit, HabitColor } from "@/lib/types";
import { CheckIcon, ChevronRightIcon, FlameIcon, MinusIcon } from "./icons";

export const COLOR_HEX: Record<HabitColor, string> = {
  indigo: "#6366f1",
  teal: "#14b8a6",
  green: "#22c55e",
  amber: "#f59e0b",
  orange: "#f97316",
  rose: "#f43f5e",
  violet: "#a855f7",
  sky: "#0ea5e9",
};

export const COLOR_LABEL: Record<HabitColor, string> = {
  indigo: "Índigo",
  teal: "Verde-água",
  green: "Verde",
  amber: "Âmbar",
  orange: "Laranja",
  rose: "Rosa",
  violet: "Violeta",
  sky: "Azul",
};

export function habitStyle(color: HabitColor): CSSProperties {
  return { "--habit": COLOR_HEX[color] } as CSSProperties;
}

export function HabitBadge({ habit, size = "md" }: { habit: Pick<Habit, "icon" | "color">; size?: "md" | "lg" }) {
  const box = size === "lg" ? "size-14 text-3xl rounded-2xl" : "size-11 text-xl rounded-xl";
  return (
    <span
      className={`grid shrink-0 place-items-center ${box}`}
      style={{ ...habitStyle(habit.color), background: "color-mix(in srgb, var(--habit) 16%, transparent)" }}
      aria-hidden="true"
    >
      {habit.icon}
    </span>
  );
}

/** Ring showing done / total. */
export function ProgressRing({ done, total, size = 76 }: { done: number; total: number; size?: number }) {
  const stroke = 8;
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const share = total > 0 ? done / total : 0;
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} role="img" aria-label={`${done} de ${total} hábitos feitos`}>
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--border)" strokeWidth={stroke} />
      <circle
        cx={size / 2}
        cy={size / 2}
        r={r}
        fill="none"
        stroke="var(--accent)"
        strokeWidth={stroke}
        strokeLinecap="round"
        strokeDasharray={c}
        strokeDashoffset={c * (1 - share)}
        transform={`rotate(-90 ${size / 2} ${size / 2})`}
        style={{ transition: "stroke-dashoffset 300ms ease" }}
      />
      <text x="50%" y="50%" dominantBaseline="central" textAnchor="middle" fontSize={size * 0.24} fontWeight={700} fill="var(--text)">
        {done}/{total}
      </text>
    </svg>
  );
}

/**
 * The round button on each habit. A yes/no habit toggles; a counted habit (8 copos) adds 1 per
 * tap until the target and shows its progress as an arc.
 */
export function CheckButton({ habit, date, quantity }: { habit: Habit; date: string; quantity: number }) {
  const done = quantity >= habit.target;
  const counted = habit.target > 1;
  const size = 44;
  const r = 19;
  const c = 2 * Math.PI * r;
  const share = Math.min(1, quantity / habit.target);

  const onClick = () => {
    if (!counted) setCheckin(habit.id, date, done ? 0 : 1);
    // Once the target is reached, a tap undoes the last unit instead of wiping the day.
    else setCheckin(habit.id, date, done ? quantity - 1 : quantity + 1);
  };

  const label = counted
    ? done
      ? `${habit.title}: meta do dia atingida. Toque para tirar 1.`
      : `${habit.title}: adicionar 1 (${quantity} de ${habit.target})`
    : done
      ? `${habit.title}: feito. Toque para desmarcar.`
      : `Marcar ${habit.title} como feito`;

  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      aria-pressed={done}
      className="relative grid size-11 shrink-0 place-items-center rounded-full transition active:scale-90"
      style={{
        ...habitStyle(habit.color),
        background: done ? "var(--habit)" : "transparent",
        color: done ? "white" : "var(--habit)",
      }}
    >
      <svg width={size} height={size} className="absolute inset-0" aria-hidden="true">
        {!done && <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--border)" strokeWidth={3} />}
        {!done && share > 0 && (
          <circle
            cx={size / 2}
            cy={size / 2}
            r={r}
            fill="none"
            stroke="var(--habit)"
            strokeWidth={3}
            strokeLinecap="round"
            strokeDasharray={c}
            strokeDashoffset={c * (1 - share)}
            transform={`rotate(-90 ${size / 2} ${size / 2})`}
          />
        )}
      </svg>
      {done ? <CheckIcon className="size-5" /> : counted ? <span className="text-xs font-bold">+1</span> : null}
    </button>
  );
}

export function HabitRow({ habit, date, index, today }: { habit: Habit; date: string; index: CheckinIndex; today: string }) {
  const quantity = quantityOn(index, habit.id, date);
  const streak = currentStreak(habit, index, today);
  const counted = habit.target > 1;
  const done = quantity >= habit.target;

  return (
    <li className="surface flex items-center gap-3 p-3 pr-3.5">
      <Link href={`/habitos/detalhe/?id=${habit.id}`} className="flex min-w-0 flex-1 items-center gap-3">
        <HabitBadge habit={habit} />
        <span className="min-w-0">
          <span className={`block truncate font-semibold ${done ? "text-muted line-through decoration-2" : ""}`}>{habit.title}</span>
          <span className="text-muted flex items-center gap-2 text-sm">
            {counted && (
              <span>
                {quantity}/{habit.target} {habit.unit}
              </span>
            )}
            {streak.count > 0 ? (
              <span className="inline-flex items-center gap-0.5">
                <FlameIcon className="size-3.5" /> {formatStreak(streak)}
              </span>
            ) : (
              !counted && <span>{describeFrequency(habit)}</span>
            )}
          </span>
        </span>
      </Link>
      {counted && quantity > 0 && !done && (
        <button
          type="button"
          onClick={() => setCheckin(habit.id, date, quantity - 1)}
          aria-label={`${habit.title}: tirar 1`}
          className="text-muted grid size-9 place-items-center rounded-full"
        >
          <MinusIcon className="size-5" />
        </button>
      )}
      <CheckButton habit={habit} date={date} quantity={quantity} />
    </li>
  );
}

export function HabitListLink({ habit, index, today }: { habit: Habit; index: CheckinIndex; today: string }) {
  const streak = currentStreak(habit, index, today);
  return (
    <li>
      <Link href={`/habitos/detalhe/?id=${habit.id}`} className="surface flex items-center gap-3 p-3">
        <HabitBadge habit={habit} />
        <span className="min-w-0 flex-1">
          <span className="block truncate font-semibold">{habit.title}</span>
          <span className="text-muted text-sm">
            {describeFrequency(habit)}
            {habit.target > 1 ? ` · ${habit.target} ${habit.unit}`.trimEnd() : ""}
            {streak.count > 0 ? ` · sequência de ${formatStreak(streak)}` : ""}
          </span>
        </span>
        <ChevronRightIcon className="text-muted size-5" />
      </Link>
    </li>
  );
}

export function PageHeader({ eyebrow, title, action }: { eyebrow?: string; title: string; action?: ReactNode }) {
  return (
    <header className="mb-6 flex items-end justify-between gap-4">
      <div>
        {eyebrow && <p className="text-muted text-sm font-medium first-letter:uppercase">{eyebrow}</p>}
        <h1 className="text-3xl font-bold tracking-tight">{title}</h1>
      </div>
      {action}
    </header>
  );
}

export function Loading() {
  return <p className="text-muted py-10 text-center text-sm">Carregando…</p>;
}
