"use client";

import { useState, type FormEvent } from "react";
import { WEEK_ORDER, WEEKDAY_SHORT } from "@/lib/dates";
import { TITLE_MAX, validateHabitTitle } from "@/lib/habits";
import { HABIT_COLORS, type Frequency, type HabitInput, type Weekday } from "@/lib/types";
import { COLOR_HEX, COLOR_LABEL, HabitBadge } from "./habit-ui";
import { MinusIcon, PlusIcon } from "./icons";

const ICONS = ["💧", "📚", "🏃", "🧘", "🛏️", "🥗", "💪", "🚶", "✍️", "🎸", "🧠", "💊", "🦷", "🌱", "☀️", "📵", "💰", "🧹", "🎯", "❤️", "🍎", "🚴", "🗣️", "⭐"];

const SUGGESTED_ICON: [RegExp, string][] = [
  [/água|agua|beber/i, "💧"],
  [/ler|leitura|livro/i, "📚"],
  [/corr|treino|academia|exerc/i, "🏃"],
  [/medit|respir/i, "🧘"],
  [/dorm|sono/i, "🛏️"],
  [/estud/i, "🧠"],
  [/caminh/i, "🚶"],
  [/escrev|diário|diario/i, "✍️"],
  [/remédio|remedio|vitamina/i, "💊"],
];

type FreqKind = Frequency["kind"];

export const EMPTY_HABIT: HabitInput = {
  title: "",
  icon: "⭐",
  color: "indigo",
  frequency: { kind: "daily" },
  target: 1,
  unit: "",
  reminderTime: null,
};

function Stepper({ value, min, max, onChange, label }: { value: number; min: number; max: number; onChange: (v: number) => void; label: string }) {
  return (
    <div className="flex items-center gap-2" role="group" aria-label={label}>
      <button type="button" className="chip !px-2.5" onClick={() => onChange(Math.max(min, value - 1))} disabled={value <= min} aria-label="Diminuir">
        <MinusIcon className="size-4" />
      </button>
      <input
        type="number"
        inputMode="numeric"
        min={min}
        max={max}
        value={value}
        onChange={(e) => onChange(Math.min(max, Math.max(min, Number(e.target.value) || min)))}
        className="field !w-20 text-center"
        aria-label={label}
      />
      <button type="button" className="chip !px-2.5" onClick={() => onChange(Math.min(max, value + 1))} disabled={value >= max} aria-label="Aumentar">
        <PlusIcon className="size-4" />
      </button>
    </div>
  );
}

export function HabitForm({ initial, submitLabel, onSubmit }: { initial: HabitInput; submitLabel: string; onSubmit: (input: HabitInput) => void }) {
  const [title, setTitle] = useState(initial.title);
  const [icon, setIcon] = useState(initial.icon);
  const [iconTouched, setIconTouched] = useState(initial.title !== "");
  const [color, setColor] = useState(initial.color);
  const [kind, setKind] = useState<FreqKind>(initial.frequency.kind);
  const [days, setDays] = useState<Weekday[]>(initial.frequency.kind === "weekdays" ? initial.frequency.days : [1, 2, 3, 4, 5]);
  const [times, setTimes] = useState(initial.frequency.kind === "timesPerWeek" ? initial.frequency.times : 3);
  const [counted, setCounted] = useState(initial.target > 1);
  const [target, setTarget] = useState(initial.target > 1 ? initial.target : 8);
  const [unit, setUnit] = useState(initial.unit || "");
  const [reminder, setReminder] = useState(initial.reminderTime ?? "");
  const [error, setError] = useState<string | null>(null);

  const onTitle = (value: string) => {
    setTitle(value);
    if (!iconTouched) {
      const match = SUGGESTED_ICON.find(([re]) => re.test(value));
      if (match) setIcon(match[1]);
    }
  };

  const toggleDay = (day: Weekday) => setDays((cur) => (cur.includes(day) ? cur.filter((d) => d !== day) : [...cur, day]));

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const titleError = validateHabitTitle(title);
    if (titleError) return setError(titleError);
    if (kind === "weekdays" && days.length === 0) return setError("Escolha pelo menos um dia da semana.");
    const frequency: Frequency = kind === "daily" ? { kind } : kind === "weekdays" ? { kind, days: [...days].sort() } : { kind, times };
    onSubmit({
      title: title.trim(),
      icon,
      color,
      frequency,
      target: counted ? target : 1,
      unit: counted ? unit.trim() : "",
      reminderTime: reminder || null,
    });
  };

  return (
    <form onSubmit={submit} className="flex flex-col gap-7" noValidate>
      <div className="flex items-end gap-3">
        <HabitBadge habit={{ icon, color }} size="lg" />
        <div className="flex-1">
          <label htmlFor="habit-title" className="label flex justify-between">
            Nome <span className="text-muted font-normal">{title.trim().length}/{TITLE_MAX}</span>
          </label>
          <input
            id="habit-title"
            className="field"
            value={title}
            maxLength={TITLE_MAX}
            onChange={(e) => onTitle(e.target.value)}
            placeholder="Ex.: Beber água"
            autoComplete="off"
            autoFocus={!initial.title}
          />
        </div>
      </div>

      <fieldset>
        <legend className="label">Ícone</legend>
        <div className="grid grid-cols-8 gap-1.5">
          {ICONS.map((value) => (
            <button
              key={value}
              type="button"
              aria-label={`Ícone ${value}`}
              aria-pressed={icon === value}
              className="chip !min-h-11 !px-0 text-xl"
              onClick={() => {
                setIcon(value);
                setIconTouched(true);
              }}
            >
              {value}
            </button>
          ))}
        </div>
      </fieldset>

      <fieldset>
        <legend className="label">Cor</legend>
        <div className="flex flex-wrap gap-2.5">
          {HABIT_COLORS.map((value) => (
            <button
              key={value}
              type="button"
              aria-label={COLOR_LABEL[value]}
              aria-pressed={color === value}
              onClick={() => setColor(value)}
              className="size-9 rounded-full transition"
              style={{
                background: COLOR_HEX[value],
                boxShadow: color === value ? `0 0 0 3px var(--bg), 0 0 0 5px ${COLOR_HEX[value]}` : undefined,
              }}
            />
          ))}
        </div>
      </fieldset>

      <fieldset>
        <legend className="label">Frequência</legend>
        <div className="grid grid-cols-3 gap-2" role="radiogroup">
          {(
            [
              ["daily", "Todo dia"],
              ["weekdays", "Dias da semana"],
              ["timesPerWeek", "X por semana"],
            ] as const
          ).map(([value, label]) => (
            <button key={value} type="button" role="radio" aria-checked={kind === value} className="chip" onClick={() => setKind(value)}>
              {label}
            </button>
          ))}
        </div>
        {kind === "weekdays" && (
          <div className="mt-3 grid grid-cols-7 gap-1.5">
            {WEEK_ORDER.map((day) => (
              <button key={day} type="button" aria-pressed={days.includes(day)} className="chip !px-0 text-xs" onClick={() => toggleDay(day)}>
                {WEEKDAY_SHORT[day]}
              </button>
            ))}
          </div>
        )}
        {kind === "timesPerWeek" && (
          <div className="mt-3 flex items-center gap-3">
            <Stepper value={times} min={1} max={6} onChange={setTimes} label="Vezes por semana" />
            <span className="text-muted text-sm">vezes por semana (seg a dom)</span>
          </div>
        )}
      </fieldset>

      <fieldset>
        <legend className="label">Quantidade por dia</legend>
        <div className="grid grid-cols-2 gap-2" role="radiogroup">
          <button type="button" role="radio" aria-checked={!counted} className="chip" onClick={() => setCounted(false)}>
            Só marcar feito
          </button>
          <button type="button" role="radio" aria-checked={counted} className="chip" onClick={() => setCounted(true)}>
            Contar quantidade
          </button>
        </div>
        {counted && (
          <div className="mt-3 flex flex-wrap items-center gap-3">
            <Stepper value={target} min={2} max={100} onChange={setTarget} label="Meta por dia" />
            <input className="field !w-36" value={unit} onChange={(e) => setUnit(e.target.value)} placeholder="copos, páginas…" aria-label="Unidade" maxLength={20} />
          </div>
        )}
      </fieldset>

      <div>
        <label htmlFor="habit-reminder" className="label">
          Lembrete <span className="text-muted font-normal">(opcional)</span>
        </label>
        <div className="flex items-center gap-2">
          <input id="habit-reminder" type="time" className="field !w-36" value={reminder} onChange={(e) => setReminder(e.target.value)} />
          {reminder && (
            <button type="button" className="btn" onClick={() => setReminder("")}>
              Sem lembrete
            </button>
          )}
        </div>
        <p className="text-muted mt-2 text-xs">O horário fica salvo; o aviso no celular passa a chegar quando a sincronização for ligada.</p>
      </div>

      {error && (
        <p role="alert" className="text-sm font-medium text-red-600">
          {error}
        </p>
      )}

      <button type="submit" className="btn btn-primary w-full !py-3 text-base">
        {submitLabel}
      </button>
    </form>
  );
}
