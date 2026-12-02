"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState, type FormEvent } from "react";
import { BackLink } from "@/components/back-link";
import { Loading, PageHeader } from "@/components/habit-ui";
import { addDays, startOfWeek, WEEK_ORDER, WEEKDAY_SHORT, weekdayOf } from "@/lib/dates";
import { deleteTask, liveLists, updateTask, useAppState } from "@/lib/store";
import { describeRecurrence, formatDue, recurrenceFor, TASK_TITLE_MAX, validateTaskTitle } from "@/lib/tasks";
import type { Recurrence, Task, TaskList, Weekday } from "@/lib/types";
import { useToday } from "@/lib/use-today";

type RepeatKind = "none" | Recurrence["kind"];

const REPEAT_OPTIONS: [RepeatKind, string][] = [
  ["none", "Não repete"],
  ["daily", "Todo dia"],
  ["weekdays", "Dias da semana"],
  ["monthly", "Todo mês"],
  ["yearly", "Todo ano"],
];

function TaskForm({ task, lists, today }: { task: Task; lists: TaskList[]; today: string }) {
  const router = useRouter();
  const [title, setTitle] = useState(task.title);
  const [listId, setListId] = useState<string>(task.listId ?? "");
  const [dueDate, setDueDate] = useState<string>(task.dueDate ?? "");
  const [repeat, setRepeat] = useState<RepeatKind>(task.recurrence?.kind ?? "none");
  const [days, setDays] = useState<Weekday[]>(task.recurrence?.kind === "weekdays" ? task.recurrence.days : []);
  const [error, setError] = useState<string | null>(null);

  const back = task.listId ? `/tarefas/lista/?id=${task.listId}` : "/tarefas/lista/?id=entrada";
  const nextMonday = addDays(startOfWeek(today), 7);
  const dateChips: [string, string][] = [
    ["Hoje", today],
    ["Amanhã", addDays(today, 1)],
    ["Próx. segunda", nextMonday],
  ];

  // A recurring task needs a date to count from; picking a repeat fills in today.
  const effectiveDate = repeat !== "none" && !dueDate ? today : dueDate;
  const recurrence: Recurrence | null = repeat === "none" ? null : recurrenceFor(repeat, effectiveDate, days);

  const pickRepeat = (kind: RepeatKind) => {
    setRepeat(kind);
    if (kind !== "none" && !dueDate) setDueDate(today);
    if (kind === "weekdays" && days.length === 0) setDays([weekdayOf(dueDate || today)]);
  };

  const toggleDay = (d: Weekday) => setDays((cur) => (cur.includes(d) ? cur.filter((x) => x !== d) : [...cur, d]));

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const titleError = validateTaskTitle(title);
    if (titleError) return setError(titleError);
    updateTask(task.id, { title: title.trim(), listId: listId || null, dueDate: effectiveDate || null, recurrence });
    router.push(back);
  };

  return (
    <form onSubmit={submit} className="flex flex-col gap-6" noValidate>
      <div>
        <label htmlFor="task-title" className="label">
          Tarefa
        </label>
        <textarea id="task-title" className="field min-h-20 resize-y" value={title} maxLength={TASK_TITLE_MAX} onChange={(e) => setTitle(e.target.value)} rows={2} />
      </div>

      <div>
        <label htmlFor="task-list" className="label">
          Lista
        </label>
        <select id="task-list" className="field" value={listId} onChange={(e) => setListId(e.target.value)}>
          <option value="">Entrada</option>
          {lists.map((l) => (
            <option key={l.id} value={l.id}>
              {l.name}
            </option>
          ))}
        </select>
      </div>

      <fieldset>
        <legend className="label">Data</legend>
        <div className="flex flex-wrap gap-2">
          {dateChips.map(([label, value]) => (
            <button key={label} type="button" className="chip" aria-pressed={effectiveDate === value} onClick={() => setDueDate(value)}>
              {label}
            </button>
          ))}
          {repeat === "none" && (
            <button type="button" className="chip" aria-pressed={!effectiveDate} onClick={() => setDueDate("")}>
              Sem data
            </button>
          )}
        </div>
        <input type="date" className="field mt-2 !w-auto" value={effectiveDate} onChange={(e) => setDueDate(e.target.value)} aria-label="Escolher data" />
        {effectiveDate && <p className="text-muted mt-1.5 text-xs">{formatDue(effectiveDate, today)}</p>}
      </fieldset>

      <fieldset>
        <legend className="label">Repetir</legend>
        <div className="flex flex-wrap gap-2" role="radiogroup">
          {REPEAT_OPTIONS.map(([value, label]) => (
            <button key={value} type="button" role="radio" aria-checked={repeat === value} className="chip" onClick={() => pickRepeat(value)}>
              {label}
            </button>
          ))}
        </div>
        {repeat === "weekdays" && (
          <div className="mt-3 grid grid-cols-7 gap-1.5">
            {WEEK_ORDER.map((d) => (
              <button key={d} type="button" className="chip !px-0 text-xs" aria-pressed={recurrence?.kind === "weekdays" && recurrence.days.includes(d)} onClick={() => toggleDay(d)}>
                {WEEKDAY_SHORT[d]}
              </button>
            ))}
          </div>
        )}
        {recurrence && (
          <p className="text-muted mt-2 text-sm">
            {describeRecurrence(recurrence)}. Ao concluir, a tarefa volta na próxima data.
          </p>
        )}
      </fieldset>

      {error && (
        <p role="alert" className="text-sm font-medium text-red-600">
          {error}
        </p>
      )}

      <div className="flex gap-2">
        <button type="submit" className="btn btn-primary flex-1 !py-3">
          Salvar
        </button>
        <button
          type="button"
          className="btn btn-danger !py-3"
          onClick={() => {
            if (confirm("Excluir esta tarefa?")) {
              deleteTask(task.id);
              router.push(back);
            }
          }}
        >
          Excluir
        </button>
      </div>
    </form>
  );
}

function EditTask() {
  const id = useSearchParams().get("id");
  const today = useToday();
  const { status, tasks, lists } = useAppState();

  if (status === "loading" || !today) return <Loading />;
  const task = tasks.find((t) => t.id === id && !t.deletedAt);
  if (!task) {
    return (
      <>
        <BackLink href="/tarefas/" label="Tarefas" />
        <p className="surface text-muted p-6 text-center text-sm">Essa tarefa não existe mais.</p>
      </>
    );
  }
  const allLists = liveLists(lists);
  const list = allLists.find((l) => l.id === task.listId);
  return (
    <>
      <BackLink href={task.listId ? `/tarefas/lista/?id=${task.listId}` : "/tarefas/lista/?id=entrada"} label={list?.name ?? "Entrada"} />
      <PageHeader title="Editar tarefa" />
      <TaskForm key={task.id} task={task} lists={allLists} today={today} />
    </>
  );
}

export default function EditTaskPage() {
  return (
    <Suspense fallback={<Loading />}>
      <EditTask />
    </Suspense>
  );
}
