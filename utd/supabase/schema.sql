-- UTD: esquema do Supabase. Rode uma vez no SQL Editor do projeto (Supabase → SQL Editor → New query).
-- Pode rodar de novo sem problema: tudo é "if not exists" / "or replace".
--
-- Um registro por item do app (tarefa, lista, evento, hábito, check-in), guardado como JSON.
-- Cada usuário só enxerga as próprias linhas (RLS). Em conflito entre aparelhos, vale a edição
-- mais recente de cada item (updated_at). synced_at é a hora do servidor, usada para baixar só o
-- que mudou desde a última sincronização.

create table if not exists public.records (
  user_id    uuid        not null default auth.uid() references auth.users (id) on delete cascade,
  kind       text        not null check (kind in ('lists', 'tasks', 'events', 'habits', 'checkins')),
  id         text        not null,
  data       jsonb       not null,
  updated_at timestamptz not null,
  deleted_at timestamptz,
  synced_at  timestamptz not null default now(),
  primary key (user_id, kind, id)
);

create index if not exists records_user_synced on public.records (user_id, synced_at);

alter table public.records enable row level security;

drop policy if exists "records: dono lê" on public.records;
drop policy if exists "records: dono escreve" on public.records;
drop policy if exists "records: dono altera" on public.records;
create policy "records: dono lê"     on public.records for select using (user_id = auth.uid());
create policy "records: dono escreve" on public.records for insert with check (user_id = auth.uid());
create policy "records: dono altera"  on public.records for update using (user_id = auth.uid()) with check (user_id = auth.uid());
-- Sem política de delete: exclusões são lógicas (deleted_at), para chegarem aos outros aparelhos.

-- Última edição vence: uma gravação mais antiga que a guardada é ignorada.
create or replace function public.records_last_write_wins() returns trigger
language plpgsql as $$
begin
  if tg_op = 'UPDATE' and new.updated_at < old.updated_at then
    return null;
  end if;
  new.synced_at := now();
  return new;
end;
$$;

drop trigger if exists records_last_write_wins on public.records;
create trigger records_last_write_wins
  before insert or update on public.records
  for each row execute function public.records_last_write_wins();

-- Avisos em tempo real para os outros aparelhos abertos.
do $$
begin
  alter publication supabase_realtime add table public.records;
exception when duplicate_object then null;
end;
$$;
