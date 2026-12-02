"use client";

import Link from "next/link";
import { useMemo } from "react";
import { HabitRow, Loading, PageHeader, ProgressRing } from "@/components/habit-ui";
import { PlusIcon } from "@/components/icons";
import { formatLongDate } from "@/lib/dates";
import { dayProgress, isDueOn } from "@/lib/habits";
import { liveHabits, useAppState } from "@/lib/store";
import { useToday } from "@/lib/use-today";

export default function TodayPage() {
  const today = useToday();
  const { status, habits, checkinIndex, error } = useAppState();

  const active = useMemo(() => liveHabits(habits).filter((h) => !h.archived), [habits]);
  const due = useMemo(() => (today ? active.filter((h) => isDueOn(h, checkinIndex, today)) : []), [active, checkinIndex, today]);

  if (status === "loading" || !today) return <Loading />;

  const progress = dayProgress(active, checkinIndex, today);
  const complete = progress.total > 0 && progress.done === progress.total;

  return (
    <>
      <PageHeader
        eyebrow={formatLongDate(today)}
        title="Hoje"
        action={
          <Link href="/habitos/novo/" className="btn btn-primary !px-3" aria-label="Novo hábito">
            <PlusIcon className="size-5" />
            <span className="hidden sm:inline">Novo hábito</span>
          </Link>
        }
      />

      {error && (
        <p role="alert" className="surface mb-4 p-3 text-sm text-amber-600">
          {error}
        </p>
      )}

      {active.length === 0 ? (
        <section className="surface flex flex-col items-center gap-3 px-6 py-12 text-center">
          <p className="text-lg font-semibold">Comece pelo primeiro hábito</p>
          <p className="text-muted max-w-xs text-sm">Água, leitura, treino, dormir cedo… crie um hábito e ele aparece aqui todos os dias em que for devido.</p>
          <Link href="/habitos/novo/" className="btn btn-primary mt-2">
            <PlusIcon className="size-5" /> Criar hábito
          </Link>
        </section>
      ) : (
        <>
          <section className="surface mb-5 flex items-center gap-5 p-5">
            <ProgressRing done={progress.done} total={progress.total} />
            <div>
              {complete ? (
                <>
                  <p className="text-lg font-bold">Dia completo</p>
                  <p className="text-muted text-sm">Todos os hábitos de hoje estão feitos.</p>
                </>
              ) : progress.total === 0 ? (
                <>
                  <p className="text-lg font-bold">Nada para hoje</p>
                  <p className="text-muted text-sm">Nenhum hábito está programado para hoje.</p>
                </>
              ) : (
                <>
                  <p className="text-lg font-bold">
                    {progress.done} de {progress.total} feitos
                  </p>
                  <p className="text-muted text-sm">
                    {progress.total - progress.done === 1 ? "Falta 1 hábito." : `Faltam ${progress.total - progress.done} hábitos.`}
                  </p>
                </>
              )}
            </div>
          </section>

          <h2 className="text-muted mb-2 px-1 text-xs font-semibold tracking-wider uppercase">Hábitos</h2>
          <ul className="flex flex-col gap-2">
            {due.map((habit) => (
              <HabitRow key={habit.id} habit={habit} date={today} index={checkinIndex} today={today} />
            ))}
          </ul>
        </>
      )}
    </>
  );
}
