"use client";

import { useState, type FormEvent } from "react";
import { signIn, signOut, signUp, syncNow, useSyncStatus } from "@/lib/sync";

function timeAgo(iso: string | null): string {
  if (!iso) return "ainda não sincronizou";
  const seconds = Math.round((Date.now() - new Date(iso).getTime()) / 1000);
  if (seconds < 60) return "sincronizado agora";
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return `sincronizado há ${minutes} min`;
  return `sincronizado às ${new Date(iso).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}`;
}

function SignInForm() {
  const [mode, setMode] = useState<"in" | "up">("in");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ tone: "error" | "info"; text: string } | null>(null);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !password) return setMessage({ tone: "error", text: "Preencha e-mail e senha." });
    setBusy(true);
    setMessage(null);
    if (mode === "in") {
      const error = await signIn(email, password);
      if (error) setMessage({ tone: "error", text: error });
    } else {
      const { error, needsConfirmation } = await signUp(email, password);
      if (error) setMessage({ tone: "error", text: error });
      else if (needsConfirmation) {
        setMessage({ tone: "info", text: "Conta criada. Abra o e-mail do Supabase, toque no link de confirmação e depois volte aqui para entrar." });
        setMode("in");
      }
    }
    setBusy(false);
  };

  return (
    <form onSubmit={submit} className="mt-4 flex flex-col gap-3" noValidate>
      <input className="field" type="email" autoComplete="email" inputMode="email" placeholder="E-mail" aria-label="E-mail" value={email} onChange={(e) => setEmail(e.target.value)} />
      <input
        className="field"
        type="password"
        autoComplete={mode === "in" ? "current-password" : "new-password"}
        placeholder={mode === "in" ? "Senha" : "Crie uma senha (mín. 6 caracteres)"}
        aria-label="Senha"
        value={password}
        onChange={(e) => setPassword(e.target.value)}
      />
      {message && (
        <p role={message.tone === "error" ? "alert" : "status"} className={`text-sm ${message.tone === "error" ? "font-medium text-red-600" : "text-muted"}`}>
          {message.text}
        </p>
      )}
      <div className="flex flex-wrap items-center gap-3">
        <button type="submit" className="btn btn-primary" disabled={busy}>
          {busy ? "Aguarde…" : mode === "in" ? "Entrar" : "Criar conta"}
        </button>
        <button type="button" className="text-sm font-medium" style={{ color: "var(--accent)" }} onClick={() => setMode(mode === "in" ? "up" : "in")}>
          {mode === "in" ? "Primeira vez? Criar conta" : "Já tenho conta"}
        </button>
      </div>
    </form>
  );
}

export function AccountSection() {
  const sync = useSyncStatus();

  if (sync.phase === "disabled") {
    return (
      <p className="text-muted mt-1 text-sm">
        Os dados ficam salvos só neste navegador. Para sincronizar entre iPhone e computador, esta versão precisa ser publicada com as configurações do Supabase.
      </p>
    );
  }

  if (sync.phase === "signed-out") {
    return (
      <>
        <p className="text-muted mt-1 text-sm">Entre para sincronizar tarefas, agenda e hábitos entre o iPhone e o computador. O que já está neste aparelho é enviado no primeiro login.</p>
        <SignInForm />
      </>
    );
  }

  const label =
    sync.phase === "syncing"
      ? "Sincronizando…"
      : sync.phase === "offline"
        ? `Sem internet · ${sync.pending} ${sync.pending === 1 ? "alteração" : "alterações"} para enviar`
        : sync.phase === "error"
          ? "Erro ao sincronizar"
          : sync.pending > 0
            ? `${sync.pending} ${sync.pending === 1 ? "alteração" : "alterações"} para enviar`
            : timeAgo(sync.lastSyncAt);
  const dot = sync.phase === "error" ? "#dc2626" : sync.phase === "offline" ? "#d97706" : "#16a34a";

  return (
    <div className="mt-2 flex flex-col gap-3">
      <p className="text-sm">
        Conectado como <strong>{sync.email}</strong>
      </p>
      <p className="flex items-center gap-2 text-sm" role="status">
        <span className="size-2 rounded-full" style={{ background: dot }} aria-hidden="true" />
        <span className="first-letter:uppercase">{label}</span>
      </p>
      {sync.error && <p className="text-sm text-red-600">{sync.error}</p>}
      <div className="flex gap-2">
        <button type="button" className="btn" onClick={() => void syncNow()} disabled={sync.phase === "syncing"}>
          Sincronizar agora
        </button>
        <button type="button" className="btn" onClick={() => void signOut()}>
          Sair
        </button>
      </div>
    </div>
  );
}
