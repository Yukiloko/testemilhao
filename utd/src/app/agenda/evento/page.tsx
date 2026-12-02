"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState, type FormEvent } from "react";
import { BackLink } from "@/components/back-link";
import { Loading, PageHeader } from "@/components/habit-ui";
import { addDays } from "@/lib/dates";
import { defaultEnd, EVENT_TITLE_MAX, fromMinutes, toMinutes, validateEvent } from "@/lib/events";
import { createEvent, deleteEvent, updateEvent, useAppState } from "@/lib/store";
import type { EventInput } from "@/lib/types";
import { useToday } from "@/lib/use-today";

function EventForm({ initial, existingId, today }: { initial: EventInput; existingId: string | null; today: string }) {
  const router = useRouter();
  const [title, setTitle] = useState(initial.title);
  const [date, setDate] = useState(initial.date);
  const [allDay, setAllDay] = useState(initial.allDay);
  const [start, setStart] = useState(initial.start ?? "09:00");
  const [end, setEnd] = useState(initial.end ?? defaultEnd(initial.start ?? "09:00"));
  const [location, setLocation] = useState(initial.location);
  const [error, setError] = useState<string | null>(null);

  const back = `/agenda/?d=${date}`;

  const onStart = (value: string) => {
    // Keep the duration when the start moves.
    if (value && start && end) {
      const duration = Math.max(toMinutes(end) - toMinutes(start), 15);
      setEnd(fromMinutes(Math.min(toMinutes(value) + duration, 24 * 60 - 1)));
    }
    setStart(value);
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const input: EventInput = {
      title: title.trim(),
      date,
      allDay,
      start: allDay ? null : start || null,
      end: allDay ? null : end || null,
      location: location.trim(),
    };
    const problem = validateEvent(input);
    if (problem) return setError(problem);
    if (existingId) updateEvent(existingId, input);
    else createEvent(input);
    router.push(back);
  };

  const dateChips: [string, string][] = [
    ["Hoje", today],
    ["Amanhã", addDays(today, 1)],
  ];

  return (
    <form onSubmit={submit} className="flex flex-col gap-6" noValidate>
      <div>
        <label htmlFor="event-title" className="label">
          Evento
        </label>
        <input
          id="event-title"
          className="field"
          value={title}
          maxLength={EVENT_TITLE_MAX}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Ex.: Dentista, reunião com a equipe"
          autoComplete="off"
          autoFocus={!existingId}
        />
      </div>

      <fieldset>
        <legend className="label">Data</legend>
        <div className="flex flex-wrap items-center gap-2">
          {dateChips.map(([label, value]) => (
            <button key={label} type="button" className="chip" aria-pressed={date === value} onClick={() => setDate(value)}>
              {label}
            </button>
          ))}
          <input type="date" className="field !w-auto" value={date} onChange={(e) => e.target.value && setDate(e.target.value)} aria-label="Escolher data" required />
        </div>
      </fieldset>

      <fieldset>
        <legend className="label">Horário</legend>
        <div className="mb-3 grid grid-cols-2 gap-2" role="radiogroup">
          <button type="button" role="radio" aria-checked={!allDay} className="chip" onClick={() => setAllDay(false)}>
            Com horário
          </button>
          <button type="button" role="radio" aria-checked={allDay} className="chip" onClick={() => setAllDay(true)}>
            Dia inteiro
          </button>
        </div>
        {!allDay && (
          <div className="flex items-center gap-2">
            <input type="time" className="field !w-auto" value={start} onChange={(e) => onStart(e.target.value)} aria-label="Início" />
            <span className="text-muted">até</span>
            <input type="time" className="field !w-auto" value={end} onChange={(e) => setEnd(e.target.value)} aria-label="Fim" />
          </div>
        )}
      </fieldset>

      <div>
        <label htmlFor="event-location" className="label">
          Local <span className="text-muted font-normal">(opcional)</span>
        </label>
        <input id="event-location" className="field" value={location} onChange={(e) => setLocation(e.target.value)} maxLength={120} placeholder="Endereço, sala ou link" autoComplete="off" />
      </div>

      {error && (
        <p role="alert" className="text-sm font-medium text-red-600">
          {error}
        </p>
      )}

      <div className="flex gap-2">
        <button type="submit" className="btn btn-primary flex-1 !py-3">
          {existingId ? "Salvar" : "Criar evento"}
        </button>
        {existingId && (
          <button
            type="button"
            className="btn btn-danger !py-3"
            onClick={() => {
              if (confirm("Excluir este evento?")) {
                deleteEvent(existingId);
                router.push(back);
              }
            }}
          >
            Excluir
          </button>
        )}
      </div>
    </form>
  );
}

function EventPage() {
  const params = useSearchParams();
  const today = useToday();
  const { status, events } = useAppState();
  if (status === "loading" || !today) return <Loading />;

  const id = params.get("id");
  if (id) {
    const event = events.find((e) => e.id === id && !e.deletedAt);
    if (!event) {
      return (
        <>
          <BackLink href="/agenda/" label="Agenda" />
          <p className="surface text-muted p-6 text-center text-sm">Esse evento não existe mais.</p>
        </>
      );
    }
    return (
      <>
        <BackLink href={`/agenda/?d=${event.date}`} label="Agenda" />
        <PageHeader title="Editar evento" />
        <EventForm key={event.id} initial={event} existingId={event.id} today={today} />
      </>
    );
  }

  const date = params.get("date") ?? today;
  const start = params.get("start");
  const initial: EventInput = { title: "", date, allDay: false, start: start ?? "09:00", end: defaultEnd(start ?? "09:00"), location: "" };
  return (
    <>
      <BackLink href={`/agenda/?d=${date}`} label="Agenda" />
      <PageHeader title="Novo evento" />
      <EventForm initial={initial} existingId={null} today={today} />
    </>
  );
}

export default function EventEditorPage() {
  return (
    <Suspense fallback={<Loading />}>
      <EventPage />
    </Suspense>
  );
}
