"use client";

import { useState, useSyncExternalStore } from "react";
import { AccountSection } from "@/components/account";
import { PageHeader } from "@/components/habit-ui";
import { toDateKey } from "@/lib/dates";
import { exportData, liveHabits, useAppState } from "@/lib/store";
import { readThemePreference, saveThemePreference, type ThemePreference } from "@/lib/theme";

const THEMES: [ThemePreference, string][] = [
  ["system", "Automático"],
  ["light", "Claro"],
  ["dark", "Escuro"],
];

const noSubscribe = () => () => {};

function ThemePicker() {
  // The saved choice only exists in the browser; the prerendered page assumes "system".
  const stored = useSyncExternalStore(noSubscribe, readThemePreference, () => "system" as const);
  const [picked, setPicked] = useState<ThemePreference | null>(null);
  const theme = picked ?? stored;
  const setTheme = setPicked;
  return (
    <div className="grid grid-cols-3 gap-2" role="radiogroup" aria-label="Tema">
      {THEMES.map(([value, label]) => (
        <button
          key={value}
          type="button"
          role="radio"
          aria-checked={theme === value}
          className="chip"
          onClick={() => {
            setTheme(value);
            saveThemePreference(value);
          }}
        >
          {label}
        </button>
      ))}
    </div>
  );
}

function download() {
  const blob = new Blob([JSON.stringify(exportData(), null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `utd-backup-${toDateKey(new Date())}.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export default function SettingsPage() {
  const { tasks, lists, habits, events, error } = useAppState();
  const eventCount = events.filter((e) => !e.deletedAt).length;
  const taskCount = tasks.filter((t) => !t.deletedAt).length;
  const listCount = lists.filter((l) => !l.deletedAt).length;
  const habitCount = liveHabits(habits).length;

  return (
    <>
      <PageHeader title="Ajustes" />
      <div className="flex flex-col gap-4">
        <section className="surface p-5">
          <h2 className="mb-3 font-semibold">Tema</h2>
          <ThemePicker />
        </section>

        <section className="surface p-5">
          <h2 className="font-semibold">Conta e sincronização</h2>
          <AccountSection />
        </section>

        <section className="surface p-5">
          <h2 className="font-semibold">Dados neste aparelho</h2>
          <p className="text-muted mt-1 text-sm">
            {taskCount} {taskCount === 1 ? "tarefa" : "tarefas"}, {eventCount} {eventCount === 1 ? "evento" : "eventos"}, {listCount}{" "}
            {listCount === 1 ? "lista" : "listas"} e {habitCount} {habitCount === 1 ? "hábito" : "hábitos"}.
          </p>
          {error && <p className="mt-2 text-sm text-amber-600">{error}</p>}
          <button type="button" className="btn mt-4" onClick={download}>
            Exportar backup (JSON)
          </button>
        </section>

        <section className="surface p-5">
          <h2 className="font-semibold">Instalar no iPhone</h2>
          <ol className="text-muted mt-2 list-decimal space-y-1 pl-5 text-sm">
            <li>Abra este endereço no Safari.</li>
            <li>Toque em Compartilhar e depois em “Adicionar à Tela de Início”.</li>
            <li>Abra o UTD pelo ícone: ele roda em tela cheia e funciona sem internet.</li>
          </ol>
        </section>

        <p className="text-muted px-1 text-xs">UTD · versão 0.4</p>
      </div>
    </>
  );
}
