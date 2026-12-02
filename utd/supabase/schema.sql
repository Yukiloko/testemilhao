-- UTD — banco no Supabase.
-- Rode uma vez em: Supabase → SQL Editor → New query → cole tudo → Run.
-- Pode rodar de novo sem problema: nada é apagado.
--
-- Uma tabela guarda todos os registros do app (listas, tarefas, eventos, hábitos, check-ins).
-- Cada linha é o registro inteiro em `data`, como o app guarda no aparelho.

create table if not exists public.records (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  kind text not null check (kind in ('lists', 'tasks', 'events', 'habits', 'checkins')),
  id text not null,
  data jsonb not null,
  -- Hora da edição no aparelho: decide qual edição vence quando dois aparelhos mexem no mesmo item.
  updated_at timestamptz not null,
  -- Exclusão lógica: a linha fica para que a exclusão chegue aos outros aparelhos.
  deleted_at timestamptz,
  -- Hora em que o servidor gravou a linha: é por ela que cada aparelho busca o que mudou.
  server_updated_at timestamptz not null default now(),
  primary key (user_id, kind, id)
);

create index if not exists records_user_server_updated_idx on public.records (user_id, server_updated_at);

-- Segurança: cada conta só lê e grava as próprias linhas.
alter table public.records enable row level security;

drop policy if exists "records: ler as minhas" on public.records;
create policy "records: ler as minhas" on public.records
  for select to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "records: criar as minhas" on public.records;
create policy "records: criar as minhas" on public.records
  for insert to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "records: alterar as minhas" on public.records;
create policy "records: alterar as minhas" on public.records
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- Sem política de DELETE: o app só faz exclusão lógica.

-- Uma edição mais antiga nunca sobrescreve uma mais nova, e o servidor carimba a hora da gravação.
create or replace function public.records_before_write()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'UPDATE' and new.updated_at < old.updated_at then
    return null;
  end if;
  new.server_updated_at := clock_timestamp();
  return new;
end;
$$;

drop trigger if exists records_before_write on public.records;
create trigger records_before_write
  before insert or update on public.records
  for each row execute function public.records_before_write();

-- Tempo real: avisa os outros aparelhos na hora em que algo muda.
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'records'
  ) then
    alter publication supabase_realtime add table public.records;
  end if;
end;
$$;
