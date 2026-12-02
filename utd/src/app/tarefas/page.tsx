"use client";

import Link from "next/link";
import { useMemo, useState, type FormEvent, type ReactNode } from "react";
import { Loading, PageHeader } from "@/components/habit-ui";
import { CalendarIcon, ChevronRightIcon, InboxIcon, PlusIcon } from "@/components/icons";
import { ListColorPicker, ListDot } from "@/components/task-ui";
import { createList, liveLists, liveTasks, useAppState } from "@/lib/store";
import { bucketOf, isOpen } from "@/lib/tasks";
import type { ListColor } from "@/lib/types";
import { useToday } from "@/lib/use-today";

function Row({ href, icon, label, count, alert }: { href: string; icon: ReactNode; label: string; count: number; alert?: number }) {
  return (
    <li>
      <Link href={href} className="flex items-center gap-3 px-2 py-3">
        <span className="grid size-6 place-items-center">{icon}</span>
        <span className="flex-1 truncate font-medium">{label}</span>
        {alert ? <span className="text-xs font-semibold text-red-600">{alert} atrasada{alert > 1 ? "s" : ""}</span> : null}
        <span className="text-muted min-w-5 text-right text-sm">{count || ""}</span>
        <ChevronRightIcon className="text-muted size-4" />
      </Link>
    </li>
  );
}

function NewList() {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [color, setColor] = useState<ListColor>("teal");

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    createList(name.slice(0, 40), color);
    setName("");
    setOpen(false);
  };

  if (!open) {
    return (
      <button type="button" className="btn mt-3 w-full" onClick={() => setOpen(true)}>
        <PlusIcon className="size-5" /> Nova lista
      </button>
    );
  }
  return (
    <form onSubmit={submit} className="surface mt-3 flex flex-col gap-3 p-4">
      <input className="field" value={name} onChange={(e) => setName(e.target.value)} placeholder="Nome da lista (ex.: Trabalho)" maxLength={40} autoFocus aria-label="Nome da lista" />
      <ListColorPicker value={color} onChange={setColor} />
      <div className="flex gap-2">
        <button type="submit" className="btn btn-primary" disabled={!name.trim()}>
          Criar lista
        </button>
        <button type="button" className="btn" onClick={() => setOpen(false)}>
          Cancelar
        </button>
      </div>
    </form>
  );
}

export default function TasksPage() {
  const today = useToday();
  const { status, tasks, lists } = useAppState();
  const open = useMemo(() => liveTasks(tasks).filter(isOpen), [tasks]);
  const allLists = useMemo(() => liveLists(lists), [lists]);

  if (status === "loading" || !today) return <Loading />;

  const count = (listId: string | null) => open.filter((t) => t.listId === listId).length;
  const overdue = (listId: string | null) => open.filter((t) => t.listId === listId && bucketOf(t, today) === "overdue").length;
  const upcoming = open.filter((t) => t.dueDate && t.dueDate >= today && ["today", "tomorrow", "week"].includes(bucketOf(t, today))).length;

  return (
    <>
      <PageHeader title="Tarefas" />
      <ul className="surface mb-6 divide-y px-2" style={{ borderColor: "var(--border)" }}>
        <Row href="/tarefas/lista/?id=proximos" icon={<CalendarIcon className="size-5" style={{ color: "var(--accent)" }} />} label="Próximos 7 dias" count={upcoming} />
        <Row href="/tarefas/lista/?id=entrada" icon={<InboxIcon className="size-5" style={{ color: "var(--accent)" }} />} label="Entrada" count={count(null)} alert={overdue(null)} />
      </ul>

      <h2 className="text-muted mb-1.5 px-1 text-xs font-semibold tracking-wider uppercase">Listas</h2>
      {allLists.length === 0 ? (
        <p className="surface text-muted p-5 text-sm">Crie listas para separar as tarefas: Trabalho, Casa, Estudos…</p>
      ) : (
        <ul className="surface divide-y px-2" style={{ borderColor: "var(--border)" }}>
          {allLists.map((l) => (
            <Row key={l.id} href={`/tarefas/lista/?id=${l.id}`} icon={<ListDot color={l.color} />} label={l.name} count={count(l.id)} alert={overdue(l.id)} />
          ))}
        </ul>
      )}
      <NewList />
    </>
  );
}
