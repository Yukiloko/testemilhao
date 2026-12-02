"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useMemo, useRef, type MouseEvent, type TouchEvent } from "react";
import { eventHref } from "@/components/event-ui";
import { Loading } from "@/components/habit-ui";
import { ChevronLeftIcon, ChevronRightIcon, PlusIcon } from "@/components/icons";
import { showToast } from "@/components/toast";
import { addDays, fromDateKey, startOfWeek, WEEKDAY_SHORT } from "@/lib/dates";
import { eventPhases, eventsOn, formatTimeRange, fromMinutes, layoutDay } from "@/lib/events";
import { completeTask, liveTasks, reopenTask, restoreTask, useAppState } from "@/lib/store";
import { compareTasks } from "@/lib/tasks";
import type { CalendarEvent, Task } from "@/lib/types";
import { useIsWide } from "@/lib/use-media";
import { useNowMinutes, useToday } from "@/lib/use-today";

const HOUR = 48; // px per hour in the grid
const MONTHS = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];

function rangeLabel(days: string[]): string {
  const first = fromDateKey(days[0] ?? "");
  const last = fromDateKey(days.at(-1) ?? "");
  if (days.length === 1) return `${first.getDate()} de ${MONTHS[first.getMonth()]}`;
  if (first.getMonth() === last.getMonth()) return `${first.getDate()}–${last.getDate()} de ${MONTHS[first.getMonth()]}`;
  return `${first.getDate()} de ${MONTHS[first.getMonth()]?.slice(0, 3)} – ${last.getDate()} de ${MONTHS[last.getMonth()]?.slice(0, 3)}`;
}

function DayTasks({ tasks, today }: { tasks: Task[]; today: string }) {
  return (
    <ul className="flex flex-col gap-1">
      {tasks.map((task) => {
        const done = Boolean(task.completedAt);
        return (
          <li key={task.id} className="flex items-start gap-1.5 text-xs leading-tight">
            <button
              type="button"
              aria-label={done ? `Reabrir ${task.title}` : `Concluir ${task.title}`}
              className="mt-px size-3.5 shrink-0 rounded-full border-[1.5px]"
              style={{ borderColor: done ? "var(--accent)" : "var(--muted)", background: done ? "var(--accent)" : "transparent" }}
              onClick={() => {
                if (done) return reopenTask(task.id);
                const before = completeTask(task.id, today);
                if (before) showToast("Tarefa concluída", { label: "Desfazer", onClick: () => restoreTask(before) });
              }}
            />
            <Link href={`/tarefas/editar/?id=${task.id}`} className={`min-w-0 break-words ${done ? "text-muted line-through" : ""}`}>
              {task.title}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

function AllDayEvents({ events }: { events: CalendarEvent[] }) {
  return (
    <ul className="flex flex-col gap-1">
      {events.map((e) => (
        <li key={e.id}>
          <Link href={eventHref(e)} className="block truncate rounded-md px-1.5 py-0.5 text-xs font-medium" style={{ background: "var(--accent-soft)", color: "var(--accent)" }}>
            {e.title}
          </Link>
        </li>
      ))}
    </ul>
  );
}

function DayColumn({ date, events, today, now }: { date: string; events: CalendarEvent[]; today: string; now: number | null }) {
  const router = useRouter();
  const placed = useMemo(() => layoutDay(events), [events]);
  const phases = useMemo(() => (date === today && now !== null ? eventPhases(events, now) : null), [events, date, today, now]);
  const isPast = date < today;

  const onEmptyClick = (e: MouseEvent<HTMLDivElement>) => {
    if (e.target !== e.currentTarget) return;
    const y = e.nativeEvent.offsetY;
    const minutes = Math.floor((y / HOUR) * 2) * 30; // snap to the half hour tapped
    router.push(`/agenda/evento/?date=${date}&start=${fromMinutes(minutes)}`);
  };

  return (
    <div
      className="relative cursor-pointer border-l"
      style={{
        height: HOUR * 24,
        borderColor: "var(--border)",
        background: `repeating-linear-gradient(to bottom, transparent 0, transparent ${HOUR - 1}px, var(--border) ${HOUR - 1}px, var(--border) ${HOUR}px)`,
      }}
      onClick={onEmptyClick}
      role="presentation"
    >
      {placed.map(({ event, start, end, column, columns }) => {
        const phase = phases?.get(event.id);
        const height = Math.max(((end - start) / 60) * HOUR - 2, 20);
        return (
          <Link
            key={event.id}
            href={eventHref(event)}
            className="absolute overflow-hidden rounded-lg px-1.5 py-1 text-xs leading-tight"
            style={{
              top: (start / 60) * HOUR + 1,
              height,
              left: `calc(${(column / columns) * 100}% + 2px)`,
              width: `calc(${100 / columns}% - 4px)`,
              background: "color-mix(in srgb, var(--accent) 16%, var(--surface))",
              borderLeft: "3px solid var(--accent)",
              opacity: phase === "past" || isPast ? 0.55 : 1,
            }}
          >
            <span className="block truncate font-semibold">{event.title}</span>
            {height > 34 && (
              <span className="text-muted block truncate">
                {formatTimeRange(event)}
                {event.location ? ` · ${event.location}` : ""}
              </span>
            )}
          </Link>
        );
      })}
      {date === today && now !== null && (
        <div className="pointer-events-none absolute inset-x-0 z-10" style={{ top: (now / 60) * HOUR }} aria-hidden="true">
          <div className="relative h-0.5 bg-red-500">
            <span className="absolute -top-[3px] -left-1 size-2 rounded-full bg-red-500" />
          </div>
        </div>
      )}
    </div>
  );
}

function AgendaView() {
  const router = useRouter();
  const params = useSearchParams();
  const today = useToday();
  const now = useNowMinutes();
  const wide = useIsWide();
  const { status, events, tasks } = useAppState();
  const scroller = useRef<HTMLDivElement>(null);
  const touchStart = useRef<number | null>(null);

  const anchor = params.get("d") ?? today;
  const days = useMemo(() => {
    if (!anchor) return [];
    if (!wide) return [anchor];
    const monday = startOfWeek(anchor);
    return Array.from({ length: 7 }, (_, i) => addDays(monday, i));
  }, [anchor, wide]);

  const live = useMemo(() => liveTasks(tasks), [tasks]);

  // Open the grid at 07:00, or an hour before now when today is on screen.
  const scrolled = useRef(false);
  useEffect(() => {
    if (scrolled.current || !scroller.current || !today || status !== "ready") return;
    const showsToday = days.includes(today);
    const hour = showsToday && now !== null ? Math.max(0, Math.floor(now / 60) - 1) : 7;
    scroller.current.scrollTop = Math.max(0, hour * HOUR - 12); // a little above, so the hour label is not cut
    scrolled.current = true;
  }, [days, today, now, status]);

  if (status === "loading" || !today || !anchor) return <Loading />;

  const go = (date: string) => router.replace(`/agenda/?d=${date}`, { scroll: false });
  const step = wide ? 7 : 1;
  const strip = Array.from({ length: 7 }, (_, i) => addDays(startOfWeek(anchor), i));

  const onTouchStart = (e: TouchEvent) => {
    touchStart.current = e.touches[0]?.clientX ?? null;
  };
  const onTouchEnd = (e: TouchEvent) => {
    const start = touchStart.current;
    const end = e.changedTouches[0]?.clientX;
    touchStart.current = null;
    if (start === null || end === undefined || Math.abs(end - start) < 60) return;
    go(addDays(anchor, end < start ? 1 : -1));
  };

  // Tasks dated that day, done ones included (struck through). A recurring task shows on its next date only.
  const tasksFor = (date: string) => live.filter((t) => t.dueDate === date).sort(compareTasks);

  return (
    <div
      className="flex flex-col"
      style={{ height: wide ? "calc(100dvh - 4rem)" : "calc(100dvh - max(1.25rem, env(safe-area-inset-top)) - 4.5rem - env(safe-area-inset-bottom))" }}
    >
      <header className="mb-3 flex items-center gap-1.5 md:gap-2">
        <h1 className="mr-auto min-w-0 truncate text-xl font-bold tracking-tight first-letter:uppercase md:text-3xl">{rangeLabel(days)}</h1>
        <button type="button" className="btn !px-2.5 !py-2" onClick={() => go(addDays(anchor, -step))} aria-label={wide ? "Semana anterior" : "Dia anterior"}>
          <ChevronLeftIcon className="size-5" />
        </button>
        <button type="button" className="btn !py-2" onClick={() => go(today)} disabled={days.includes(today) && (wide || anchor === today)}>
          Hoje
        </button>
        <button type="button" className="btn !px-2.5 !py-2" onClick={() => go(addDays(anchor, step))} aria-label={wide ? "Próxima semana" : "Próximo dia"}>
          <ChevronRightIcon className="size-5" />
        </button>
        <Link href={`/agenda/evento/?date=${wide ? (days.includes(today) ? today : (days[0] ?? today)) : anchor}`} className="btn btn-primary !px-3 !py-2" aria-label="Novo evento">
          <PlusIcon className="size-5" />
          <span className="hidden sm:inline">Evento</span>
        </Link>
      </header>

      {!wide && (
        <div className="mb-2 grid grid-cols-7 gap-1" role="tablist" aria-label="Dias da semana">
          {strip.map((d) => {
            const date = fromDateKey(d);
            const selected = d === anchor;
            const hasEvents = eventsOn(events, d).length > 0;
            return (
              <button
                key={d}
                type="button"
                role="tab"
                aria-selected={selected}
                onClick={() => go(d)}
                className="flex flex-col items-center rounded-xl py-1.5 text-xs"
                style={selected ? { background: "var(--accent)", color: "white" } : { color: d === today ? "var(--accent)" : "var(--muted)" }}
              >
                {WEEKDAY_SHORT[date.getDay()]}
                <span className="text-base font-semibold" style={selected ? undefined : { color: d === today ? "var(--accent)" : "var(--text)" }}>
                  {date.getDate()}
                </span>
                <span className="size-1 rounded-full" style={{ background: hasEvents ? (selected ? "white" : "var(--accent)") : "transparent" }} />
              </button>
            );
          })}
        </div>
      )}

      <div className="surface flex min-h-0 flex-1 flex-col overflow-hidden" onTouchStart={onTouchStart} onTouchEnd={onTouchEnd}>
        {/* Day headers, all-day events and dated tasks: fixed above the scrolling hours. */}
        <div className="grid border-b" style={{ gridTemplateColumns: `3rem repeat(${days.length}, minmax(0, 1fr))`, borderColor: "var(--border)" }}>
          <div />
          {days.map((d) => {
            const date = fromDateKey(d);
            const dayEvents = eventsOn(events, d).filter((e) => e.allDay);
            const dayTasks = tasksFor(d);
            return (
              <div key={d} className="flex max-h-40 min-w-0 flex-col gap-1.5 overflow-y-auto border-l p-1.5" style={{ borderColor: "var(--border)" }}>
                {wide && (
                  <button type="button" onClick={() => router.push(`/agenda/evento/?date=${d}`)} className="flex items-baseline gap-1.5 text-left" aria-label={`Novo evento em ${date.getDate()}`}>
                    <span className="text-muted text-xs">{WEEKDAY_SHORT[date.getDay()]}</span>
                    <span
                      className="grid size-7 place-items-center rounded-full text-sm font-semibold"
                      style={d === today ? { background: "var(--accent)", color: "white" } : undefined}
                    >
                      {date.getDate()}
                    </span>
                  </button>
                )}
                {dayEvents.length > 0 && <AllDayEvents events={dayEvents} />}
                {dayTasks.length > 0 && <DayTasks tasks={dayTasks} today={today} />}
                {!wide && dayEvents.length === 0 && dayTasks.length === 0 && <span className="text-muted text-xs">Sem tarefas nem eventos de dia inteiro.</span>}
              </div>
            );
          })}
        </div>

        <div ref={scroller} className="min-h-0 flex-1 overflow-y-auto">
          <div className="grid" style={{ gridTemplateColumns: `3rem repeat(${days.length}, minmax(0, 1fr))` }}>
            <div className="relative" style={{ height: HOUR * 24 }} aria-hidden="true">
              {Array.from({ length: 23 }, (_, i) => i + 1).map((h) => (
                <span key={h} className="text-muted absolute right-2 -translate-y-1/2 text-[11px] tabular-nums" style={{ top: h * HOUR }}>
                  {String(h).padStart(2, "0")}:00
                </span>
              ))}
            </div>
            {days.map((d) => (
              <DayColumn key={d} date={d} events={eventsOn(events, d)} today={today} now={now} />
            ))}
          </div>
        </div>
      </div>
      <p className="text-muted mt-2 hidden text-xs md:block">Clique num horário vazio para criar um evento ali.</p>
    </div>
  );
}

export default function AgendaPage() {
  return (
    <Suspense fallback={<Loading />}>
      <AgendaView />
    </Suspense>
  );
}
