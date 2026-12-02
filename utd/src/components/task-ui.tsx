"use client";

import Link from "next/link";
import { useRef, useState, type FormEvent, type ReactNode } from "react";
import { bucketOf, completionPatch, describeRecurrence, formatDue, TASK_TITLE_MAX } from "@/lib/tasks";
import { completeTask, createTask, reopenTask, restoreTask } from "@/lib/store";
import { LIST_COLORS, type ListColor, type Task, type TaskList } from "@/lib/types";
import { COLOR_HEX, COLOR_LABEL } from "./habit-ui";
import { CheckIcon, PlusIcon, RepeatIcon } from "./icons";
import { showToast } from "./toast";

export function ListDot({ color }: { color: TaskList["color"] | null }) {
  return <span className="inline-block size-2.5 shrink-0 rounded-full" style={{ background: color ? COLOR_HEX[color] : "var(--muted)" }} aria-hidden="true" />;
}

function tick(task: Task, today: string) {
  const before = completeTask(task.id, today);
  if (!before) return;
  const undo = { label: "Desfazer", onClick: () => restoreTask(before) };
  if (task.recurrence) {
    const next = completionPatch(task, today, "").dueDate ?? today;
    showToast(`Feita · volta ${formatDue(next, today).toLowerCase()}`, undo);
  } else {
    showToast("Tarefa concluída", undo);
  }
}

export function TaskRow({
  task,
  today,
  list,
  showList = false,
  showDate = true,
}: {
  task: Task;
  today: string;
  list?: TaskList | null;
  showList?: boolean;
  showDate?: boolean;
}) {
  const done = Boolean(task.completedAt);
  const overdue = !done && bucketOf(task, today) === "overdue";
  const meta: ReactNode[] = [];
  if (showDate && task.dueDate) {
    meta.push(
      <span key="due" style={overdue ? { color: "#dc2626" } : undefined}>
        {formatDue(task.dueDate, today)}
      </span>,
    );
  }
  if (task.recurrence) {
    meta.push(
      <span key="rec" className="inline-flex items-center gap-1">
        <RepeatIcon className="size-3.5" />
        {describeRecurrence(task.recurrence)}
      </span>,
    );
  }
  if (showList) {
    meta.push(
      <span key="list" className="inline-flex items-center gap-1.5">
        <ListDot color={list?.color ?? null} />
        {list?.name ?? "Entrada"}
      </span>,
    );
  }

  return (
    <li className="flex items-start gap-3 px-1 py-2.5">
      <button
        type="button"
        onClick={() => (done ? reopenTask(task.id) : tick(task, today))}
        aria-label={done ? `Reabrir ${task.title}` : `Concluir ${task.title}`}
        aria-pressed={done}
        className="mt-0.5 grid size-6 shrink-0 place-items-center rounded-full border-2 transition active:scale-90"
        style={{
          borderColor: done ? "var(--accent)" : overdue ? "#dc2626" : "var(--muted)",
          background: done ? "var(--accent)" : "transparent",
          color: "white",
        }}
      >
        {done && <CheckIcon className="size-3.5" />}
      </button>
      <Link href={`/tarefas/editar/?id=${task.id}`} className="min-w-0 flex-1">
        <span className={`block break-words leading-snug ${done ? "text-muted line-through" : ""}`}>{task.title}</span>
        {meta.length > 0 && <span className="text-muted mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs">{meta}</span>}
      </Link>
    </li>
  );
}

/** Groups task rows inside one card, with thin dividers. */
export function TaskGroup({ title, count, children, tone }: { title?: string; count?: number; children: ReactNode; tone?: "danger" }) {
  return (
    <section className="mb-5">
      {title && (
        <h2 className="mb-1.5 flex items-center gap-2 px-1 text-xs font-semibold tracking-wider uppercase" style={{ color: tone === "danger" ? "#dc2626" : "var(--muted)" }}>
          {title}
          {count !== undefined && <span className="font-medium opacity-70">{count}</span>}
        </h2>
      )}
      <ul className="surface divide-y px-3" style={{ borderColor: "var(--border)" }}>
        {children}
      </ul>
    </section>
  );
}

/**
 * One-line add box. Enter adds the task and keeps the focus, so several tasks can be typed in a row.
 */
export function QuickAdd({ placeholder, listId, dueDate }: { placeholder: string; listId: string | null; dueDate: string | null }) {
  const [title, setTitle] = useState("");
  const input = useRef<HTMLInputElement>(null);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const text = title.trim();
    if (!text) return;
    createTask({ title: text, listId, dueDate, recurrence: null });
    setTitle("");
    input.current?.focus();
  };

  return (
    <form onSubmit={submit} className="surface mb-5 flex items-center gap-2 py-1.5 pr-1.5 pl-4">
      <PlusIcon className="text-muted size-5 shrink-0" />
      <input
        ref={input}
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        placeholder={placeholder}
        maxLength={TASK_TITLE_MAX}
        aria-label={placeholder}
        className="min-w-0 flex-1 bg-transparent py-2 text-base outline-none"
        enterKeyHint="done"
      />
      <button type="submit" className="btn btn-primary !px-3 !py-2" disabled={!title.trim()}>
        Adicionar
      </button>
    </form>
  );
}

export function ListColorPicker({ value, onChange }: { value: ListColor; onChange: (c: ListColor) => void }) {
  return (
    <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Cor da lista">
      {LIST_COLORS.map((c) => (
        <button
          key={c}
          type="button"
          role="radio"
          aria-checked={value === c}
          aria-label={COLOR_LABEL[c]}
          onClick={() => onChange(c)}
          className="size-7 rounded-full"
          style={{ background: COLOR_HEX[c], boxShadow: value === c ? `0 0 0 2px var(--surface), 0 0 0 4px ${COLOR_HEX[c]}` : undefined }}
        />
      ))}
    </div>
  );
}
