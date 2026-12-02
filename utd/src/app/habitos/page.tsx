"use client";

import Link from "next/link";
import { useMemo } from "react";
import { HabitListLink, Loading, PageHeader } from "@/components/habit-ui";
import { PlusIcon } from "@/components/icons";
import { liveHabits, useAppState } from "@/lib/store";
import { useToday } from "@/lib/use-today";

export default function HabitsPage() {
  const today = useToday();
  const { status, habits, checkinIndex } = useAppState();
  const all = useMemo(() => liveHabits(habits), [habits]);

  if (status === "loading" || !today) return <Loading />;

  const active = all.filter((h) => !h.archived);
  const archived = all.filter((h) => h.archived);

  return (
    <>
      <PageHeader
        title="Hábitos"
        action={
          <Link href="/habitos/novo/" className="btn btn-primary !px-3">
            <PlusIcon className="size-5" />
            Novo
          </Link>
        }
      />

      {active.length === 0 ? (
        <p className="surface text-muted p-6 text-center text-sm">Nenhum hábito ativo. Toque em “Novo” para criar o primeiro.</p>
      ) : (
        <ul className="flex flex-col gap-2">
          {active.map((habit) => (
            <HabitListLink key={habit.id} habit={habit} index={checkinIndex} today={today} />
          ))}
        </ul>
      )}

      {archived.length > 0 && (
        <details className="mt-8">
          <summary className="text-muted cursor-pointer px-1 text-sm font-semibold">Arquivados ({archived.length})</summary>
          <ul className="mt-3 flex flex-col gap-2 opacity-75">
            {archived.map((habit) => (
              <HabitListLink key={habit.id} habit={habit} index={checkinIndex} today={today} />
            ))}
          </ul>
        </details>
      )}
    </>
  );
}
