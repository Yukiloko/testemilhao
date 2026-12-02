"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useMemo, useState } from "react";
import { BackLink } from "@/components/back-link";
import { Loading, PageHeader } from "@/components/habit-ui";
import { ListColorPicker, QuickAdd, TaskGroup, TaskRow } from "@/components/task-ui";
import { deleteList, liveLists, liveTasks, updateList, useAppState } from "@/lib/store";
import { bucketOf, compareTasks, groupByDate, isOpen } from "@/lib/tasks";
import type { ListColor, TaskList } from "@/lib/types";
import { useToday } from "@/lib/use-today";

function EditList({ list, onDone }: { list: TaskList; onDone: () => void }) {
  const router = useRouter();
  const [name, setName] = useState(list.name);
  const [color, setColor] = useState<ListColor>(list.color);
  return (
    <form
      className="surface mb-5 flex flex-col gap-3 p-4"
      onSubmit={(e) => {
        e.preventDefault();
        if (!name.trim()) return;
        updateList(list.id, { name: name.trim().slice(0, 40), color });
        onDone();
      }}
    >
      <input className="field" value={name} onChange={(e) => setName(e.target.value)} maxLength={40} aria-label="Nome da lista" />
      <ListColorPicker value={color} onChange={setColor} />
      <div className="flex flex-wrap gap-2">
        <button type="submit" className="btn btn-primary" disabled={!name.trim()}>
          Salvar
        </button>
        <button type="button" className="btn" onClick={onDone}>
          Cancelar
        </button>
        <button
          type="button"
          className="btn btn-danger ml-auto"
          onClick={() => {
            if (confirm(`Excluir a lista “${list.name}”? As tarefas dela vão para a Entrada.`)) {
              deleteList(list.id);
              router.push("/tarefas/");
            }
          }}
        >
          Excluir lista
        </button>
      </div>
    </form>
  );
}

function ListView() {
  const id = useSearchParams().get("id") ?? "entrada";
  const today = useToday();
  const { status, tasks, lists } = useAppState();
  const [editing, setEditing] = useState(false);

  const allLists = useMemo(() => liveLists(lists), [lists]);
  const listsById = useMemo(() => new Map(allLists.map((l) => [l.id, l])), [allLists]);
  const live = useMemo(() => liveTasks(tasks), [tasks]);

  if (status === "loading" || !today) return <Loading />;

  const upcoming = id === "proximos";
  const inbox = id === "entrada";
  const list = !upcoming && !inbox ? listsById.get(id) : undefined;
  if (!upcoming && !inbox && !list) {
    return (
      <>
        <BackLink href="/tarefas/" label="Tarefas" />
        <p className="surface text-muted p-6 text-center text-sm">Essa lista não existe mais.</p>
      </>
    );
  }

  const listId = list ? list.id : null;
  const inView = upcoming
    ? live.filter((t) => t.dueDate && ["overdue", "today", "tomorrow", "week"].includes(bucketOf(t, today)))
    : live.filter((t) => t.listId === listId);
  const sections = groupByDate(inView, today);
  const done = inView.filter((t) => !isOpen(t)).sort((a, b) => (b.completedAt ?? "").localeCompare(a.completedAt ?? ""));
  const title = upcoming ? "Próximos 7 dias" : (list?.name ?? "Entrada");

  return (
    <>
      <BackLink href="/tarefas/" label="Tarefas" />
      <PageHeader
        title={title}
        action={
          list && !editing ? (
            <button type="button" className="btn !py-2" onClick={() => setEditing(true)}>
              Editar lista
            </button>
          ) : undefined
        }
      />
      {list && editing && <EditList list={list} onDone={() => setEditing(false)} />}

      <QuickAdd placeholder={upcoming ? "Adicionar tarefa para hoje" : `Adicionar em ${title}`} listId={listId} dueDate={upcoming ? today : null} />

      {sections.length === 0 && <p className="surface text-muted mb-5 px-5 py-8 text-center text-sm">Nenhuma tarefa aberta aqui.</p>}

      {sections.map((s) => (
        <TaskGroup key={s.key} title={s.title} count={s.tasks.length} tone={s.key === "overdue" ? "danger" : undefined}>
          {[...s.tasks].sort(compareTasks).map((t) => (
            <TaskRow
              key={t.id}
              task={t}
              today={today}
              list={t.listId ? listsById.get(t.listId) : null}
              showList={upcoming}
              showDate={s.key === "overdue" || s.key === "later"}
            />
          ))}
        </TaskGroup>
      ))}

      {done.length > 0 && !upcoming && (
        <details className="mt-2">
          <summary className="text-muted mb-1.5 cursor-pointer px-1 text-xs font-semibold tracking-wider uppercase">Concluídas · {done.length}</summary>
          <ul className="surface divide-y px-3" style={{ borderColor: "var(--border)" }}>
            {done.slice(0, 50).map((t) => (
              <TaskRow key={t.id} task={t} today={today} />
            ))}
          </ul>
        </details>
      )}
    </>
  );
}

export default function ListPage() {
  return (
    <Suspense fallback={<Loading />}>
      <ListView />
    </Suspense>
  );
}
