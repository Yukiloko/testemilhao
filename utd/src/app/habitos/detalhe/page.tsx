"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense } from "react";
import { BackLink } from "@/components/back-link";
import { HabitBadge, habitStyle, Loading } from "@/components/habit-ui";
import { addDays, fromDateKey, startOfWeek, WEEK_ORDER, WEEKDAY_SHORT } from "@/lib/dates";
import { BACKFILL_DAYS, canEditDay, completionRate, currentStreak, describeFrequency, formatStreak, quantityOn, type CheckinIndex } from "@/lib/habits";
import { deleteHabit, setCheckin, updateHabit, useAppState } from "@/lib/store";
import type { Habit } from "@/lib/types";
import { useToday } from "@/lib/use-today";

const WEEKS_SHOWN = 6;

function HistoryCalendar({ habit, index, today }: { habit: Habit; index: CheckinIndex; today: string }) {
  const first = addDays(startOfWeek(today), -7 * (WEEKS_SHOWN - 1));
  const days = Array.from({ length: WEEKS_SHOWN * 7 }, (_, i) => addDays(first, i));

  return (
    <section className="surface p-4" style={habitStyle(habit.color)}>
      <h2 className="mb-1 font-semibold">Histórico</h2>
      <p className="text-muted mb-4 text-xs">Toque num dia dos últimos {BACKFILL_DAYS} dias para marcar ou desmarcar.</p>
      <div className="grid grid-cols-7 gap-1.5 text-center">
        {WEEK_ORDER.map((d) => (
          <span key={d} className="text-muted text-[11px] font-medium">
            {WEEKDAY_SHORT[d]}
          </span>
        ))}
        {days.map((day) => {
          const qty = quantityOn(index, habit.id, day);
          const done = qty >= habit.target;
          const partial = qty > 0 && !done;
          const future = day > today;
          const editable = canEditDay(day, today);
          const label = `${fromDateKey(day).toLocaleDateString("pt-BR", { day: "numeric", month: "long" })}: ${done ? "feito" : partial ? `${qty} de ${habit.target}` : "não feito"}`;
          return (
            <button
              key={day}
              type="button"
              disabled={!editable}
              aria-label={label}
              aria-pressed={done}
              onClick={() => setCheckin(habit.id, day, done ? 0 : habit.target)}
              className="grid aspect-square place-items-center rounded-lg text-xs font-semibold transition disabled:cursor-default"
              style={{
                background: done ? "var(--habit)" : partial ? "color-mix(in srgb, var(--habit) 30%, transparent)" : "color-mix(in srgb, var(--border) 55%, transparent)",
                color: done ? "white" : "var(--text)",
                opacity: future ? 0.25 : 1,
                outline: day === today ? "2px solid var(--habit)" : undefined,
                outlineOffset: 1,
              }}
            >
              {fromDateKey(day).getDate()}
            </button>
          );
        })}
      </div>
    </section>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="surface p-4">
      <p className="text-muted text-xs font-medium">{label}</p>
      <p className="mt-1 text-xl font-bold">{value}</p>
    </div>
  );
}

function HabitDetail() {
  const router = useRouter();
  const id = useSearchParams().get("id");
  const today = useToday();
  const { status, habits, checkins, checkinIndex } = useAppState();

  if (status === "loading" || !today) return <Loading />;
  const habit = habits.find((h) => h.id === id && !h.deletedAt);
  if (!habit) {
    return (
      <>
        <BackLink href="/habitos/" label="Hábitos" />
        <p className="surface text-muted p-6 text-center text-sm">Esse hábito não existe mais.</p>
      </>
    );
  }

  const streak = currentStreak(habit, checkinIndex, today);
  const rate = completionRate(habit, checkinIndex, today);
  const total = checkins.filter((c) => c.habitId === habit.id && !c.deletedAt && c.quantity >= habit.target).length;

  return (
    <>
      <BackLink href="/habitos/" label="Hábitos" />
      <header className="mb-6 flex items-center gap-4">
        <HabitBadge habit={habit} size="lg" />
        <div className="min-w-0">
          <h1 className="truncate text-2xl font-bold tracking-tight">{habit.title}</h1>
          <p className="text-muted text-sm">
            {describeFrequency(habit)}
            {habit.target > 1 ? ` · ${[habit.target, habit.unit, "por dia"].filter(Boolean).join(" ")}` : ""}
            {habit.reminderTime ? ` · lembrete às ${habit.reminderTime}` : ""}
            {habit.archived ? " · arquivado" : ""}
          </p>
        </div>
      </header>

      <div className="mb-5 grid grid-cols-3 gap-2">
        <Stat label="Sequência" value={formatStreak(streak)} />
        <Stat label="Últimos 30 dias" value={rate === null ? "—" : `${Math.round(rate * 100)}%`} />
        <Stat label="Dias feitos" value={String(total)} />
      </div>

      <HistoryCalendar habit={habit} index={checkinIndex} today={today} />

      <div className="mt-6 flex flex-wrap gap-2">
        <Link href={`/habitos/editar/?id=${habit.id}`} className="btn btn-primary">
          Editar
        </Link>
        <button type="button" className="btn" onClick={() => updateHabit(habit.id, { archived: !habit.archived })}>
          {habit.archived ? "Desarquivar" : "Arquivar"}
        </button>
        <button
          type="button"
          className="btn btn-danger ml-auto"
          onClick={() => {
            if (confirm(`Excluir “${habit.title}” e todo o histórico dele?`)) {
              deleteHabit(habit.id);
              router.push("/habitos/");
            }
          }}
        >
          Excluir
        </button>
      </div>
      {!habit.archived && <p className="text-muted mt-3 text-xs">Arquivar tira o hábito da tela Hoje e guarda o histórico.</p>}
    </>
  );
}

export default function HabitDetailPage() {
  return (
    <Suspense fallback={<Loading />}>
      <HabitDetail />
    </Suspense>
  );
}
