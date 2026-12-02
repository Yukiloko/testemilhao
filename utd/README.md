# UTD

App pessoal para organizar o dia: tarefas (o centro do app, com listas e recorrência), agenda (eventos e visão da semana) e hábitos. É um app web (PWA): roda no navegador do computador e fica instalado na tela de início do iPhone. A tela de bloqueio usa um widget do Scriptable e um atalho do app Atalhos (etapa futura). A especificação completa está no documento "UTD — Especificação de Produto".

## Rodar

```bash
cd utd
pnpm install
pnpm dev        # http://localhost:3100
pnpm check      # lint + tipos + testes + build
```

`pnpm build` gera um site estático em `out/`. Para testar o build (com o service worker e o modo offline):

```bash
pnpm build && cd out && python3 -m http.server 3100
```

## Supabase (login e sincronização)

1. No Supabase, abra **SQL Editor → New query**, cole o conteúdo de `supabase/schema.sql` e clique em **Run**.
2. Copie `.env.example` para `.env.local` e preencha a URL do projeto e a chave pública (publishable). Nunca use a chave secret/service_role.
3. Em **Authentication → Sign In / Providers → Email**, desligue **Confirm email** (para não depender do e-mail de confirmação), crie sua conta pelo app em Ajustes e, em seguida, desligue **Allow new users to sign up**.

Como funciona: cada alteração vai para uma fila no aparelho e é enviada em segundos; os outros aparelhos recebem pelo tempo real do Supabase (e ao voltar para o app). Quando dois aparelhos editam o mesmo item, vale a edição mais recente. Sem internet, tudo continua funcionando e a fila é enviada depois.

## Publicar (grátis)

Na Vercel ou na Netlify, importe o repositório e defina a pasta raiz como `utd`. Build: `pnpm build`; pasta publicada: `out`. Cadastre as variáveis `NEXT_PUBLIC_SUPABASE_URL` e `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` nas configurações do projeto. Depois, no iPhone, abra o endereço no Safari e toque em Compartilhar → "Adicionar à Tela de Início".

## Estrutura

```
src/lib/types.ts        modelo de dados (tarefa, lista, evento, hábito, check-in) com campos para sincronização
src/lib/tasks.ts        regras das tarefas: recorrência, próxima data, agrupamento por data (com testes)
src/lib/events.ts       regras da agenda: ordem do dia, passado/agora/próximo, layout da grade (com testes)
src/lib/dates.ts        datas locais "AAAA-MM-DD", semana começa na segunda
src/lib/habits.ts       regras: quando o hábito é devido, sequência, taxa de conclusão (com testes)
src/lib/db.ts           IndexedDB (dados no aparelho)
src/lib/store.ts        estado do app e ações (tarefas, listas, eventos, hábitos)
src/lib/sync-core.ts    sincronização offline-first: fila, envio, busca, regra "a edição mais recente vence" (com testes)
src/lib/sync.ts         ligação com o Supabase: login, tempo real, quando sincronizar
supabase/schema.sql     tabela, regras de segurança (cada conta só vê o que é seu) e tempo real
src/app/                telas: Hoje, Tarefas (listas, lista, editar), Agenda (semana/dia, evento), Hábitos, Ajustes
src/components/         menu (lateral no computador, abas embaixo no celular), formulário, itens
public/sw.js            service worker: abre sem internet
public/manifest.webmanifest, public/icons/   instalação como app (ícones: pnpm icons)
```

## Etapas

- [x] 1. PWA instalável, dados no aparelho, tema claro/escuro, modo offline, hábitos
- [x] 2. Tarefas no centro: Hoje (atrasadas + hoje), adicionar rápido, listas, Entrada, Próximos 7 dias, tarefas recorrentes, desfazer
- [x] 3. Agenda: eventos com horário ou dia inteiro, semana em 7 colunas no computador e um dia por vez no iPhone, eventos na tela Hoje
- [x] 4. Supabase: login e sincronização entre iPhone e computador (falta rodar o SQL e publicar)
- [ ] 5. Lembretes por Web Push
- [ ] 6. Tela de bloqueio: script do Scriptable (próximas tarefas) e atalho para concluir a próxima
