"use client";

import Link from "next/link";
import { useMemo } from "react";
import { EventRow } from "@/components/event-ui";
import { HabitRow, Loading, PageHeader } from "@/components/habit-ui";
import { QuickAdd, TaskGroup, TaskRow } from "@/components/task-ui";
import { formatLongDate, toDateKey } from "@/lib/dates";
import { eventPhases, eventsOn } from "@/lib/events";
import { dayProgress, isDueOn } from "@/lib/habits";
import { liveHabits, liveLists, liveTasks, useAppState } from "@/lib/store";
import { bucketOf, compareTasks, isOpen } from "@/lib/tasks";
import { useNowMinutes, useToday } from "@/lib/use-today";

export default function TodayPage() {
  const today = useToday();
  const now = useNowMinutes();
  const { status, error, tasks, lists, habits, events, checkinIndex } = useAppState();

  const listsById = useMemo(() => new Map(liveLists(lists).map((l) => [l.id, l])), [lists]);
  const view = useMemo(() => {
    if (!today) return null;
    const live = liveTasks(tasks);
    const open = live.filter(isOpen).sort(compareTasks);
    return {
      overdue: open.filter((t) => bucketOf(t, today) === "overdue"),
      dueToday: open.filter((t) => bucketOf(t, today) === "today"),
      doneToday: live.filter((t) => t.completedAt && toDateKey(new Date(t.completedAt)) === today),
    };
  }, [tasks, today]);
  const activeHabits = useMemo(() => liveHabits(habits).filter((h) => !h.archived), [habits]);
  const todayEvents = useMemo(() => (today ? eventsOn(events, today) : []), [events, today]);
  const phases = useMemo(() => (now === null ? new Map() : eventPhases(todayEvents, now)), [todayEvents, now]);

  if (status === "loading" || !today || !view) return <Loading />;

  const habitsToday = activeHabits.filter((h) => isDueOn(h, checkinIndex, today));
  const habitProgress = dayProgress(activeHabits, checkinIndex, today);
  const openCount = view.overdue.length + view.dueToday.length;

  return (
    <>
      <PageHeader eyebrow={formatLongDate(today)} title="Hoje" />

      {error && (
        <p role="alert" className="surface mb-4 p-3 text-sm text-amber-600">
          {error}
        </p>
      )}

      <QuickAdd placeholder="Adicionar tarefa para hoje" listId={null} dueDate={today} />

      {todayEvents.length > 0 && (
        <section className="mb-5">
          <div className="mb-1.5 flex items-baseline justify-between px-1">
            <h2 className="text-muted text-xs font-semibold tracking-wider uppercase">Agenda · {todayEvents.length}</h2>
            <Link href="/agenda/" className="text-xs font-medium" style={{ color: "var(--accent)" }}>
              Ver semana
            </Link>
          </div>
          <ul className="surface divide-y px-3">
            {todayEvents.map((e) => (
              <EventRow key={e.id} event={e} phase={phases.get(e.id)} />
            ))}
          </ul>
        </section>
      )}

      {openCount === 0 && (
        <p className="surface text-muted mb-5 px-5 py-8 text-center text-sm">
          {view.doneToday.length > 0 ? "Tudo feito por hoje." : "Nenhuma tarefa para hoje. Escreva acima para adicionar."}
        </p>
      )}

      {view.overdue.length > 0 && (
        <TaskGroup title="Atrasadas" count={view.overdue.length} tone="danger">
          {view.overdue.map((t) => (
            <TaskRow key={t.id} task={t} today={today} list={t.listId ? listsById.get(t.listId) : null} showList />
          ))}
        </TaskGroup>
      )}

      {view.dueToday.length > 0 && (
        <TaskGroup title="Hoje" count={view.dueToday.length}>
          {view.dueToday.map((t) => (
            <TaskRow key={t.id} task={t} today={today} list={t.listId ? listsById.get(t.listId) : null} showList showDate={false} />
          ))}
        </TaskGroup>
      )}

      {view.doneToday.length > 0 && (
        <details className="mb-6">
          <summary className="text-muted mb-1.5 cursor-pointer px-1 text-xs font-semibold tracking-wider uppercase">Concluídas hoje · {view.doneToday.length}</summary>
          <ul className="surface divide-y px-3" style={{ borderColor: "var(--border)" }}>
            {view.doneToday.map((t) => (
              <TaskRow key={t.id} task={t} today={today} showDate={false} />
            ))}
          </ul>
        </details>
      )}

      {habitsToday.length > 0 && (
        <section className="mt-8">
          <div className="mb-1.5 flex items-baseline justify-between px-1">
            <h2 className="text-muted text-xs font-semibold tracking-wider uppercase">
              Hábitos · {habitProgress.done}/{habitProgress.total}
            </h2>
            <Link href="/habitos/" className="text-xs font-medium" style={{ color: "var(--accent)" }}>
              Ver todos
            </Link>
          </div>
          <ul className="flex flex-col gap-2">
            {habitsToday.map((habit) => (
              <HabitRow key={habit.id} habit={habit} date={today} index={checkinIndex} today={today} />
            ))}
          </ul>
        </section>
      )}
    </>
  );
}
