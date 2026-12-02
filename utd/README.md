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

## Publicar (grátis)

Na Vercel ou na Netlify, importe o repositório e defina a pasta raiz como `utd`. Build: `pnpm build`; pasta publicada: `out`. Depois, no iPhone, abra o endereço no Safari e toque em Compartilhar → "Adicionar à Tela de Início".

## Estrutura

```
src/lib/types.ts        modelo de dados (tarefa, lista, evento, hábito, check-in) com campos para sincronização
src/lib/tasks.ts        regras das tarefas: recorrência, próxima data, agrupamento por data (com testes)
src/lib/events.ts       regras da agenda: ordem do dia, passado/agora/próximo, layout da grade (com testes)
src/lib/dates.ts        datas locais "AAAA-MM-DD", semana começa na segunda
src/lib/habits.ts       regras: quando o hábito é devido, sequência, taxa de conclusão (com testes)
src/lib/db.ts           IndexedDB (dados no aparelho)
src/lib/store.ts        estado do app e ações (tarefas, listas, eventos, hábitos)
src/app/                telas: Hoje, Tarefas (listas, lista, editar), Agenda (semana/dia, evento), Hábitos, Ajustes
src/components/         menu (lateral no computador, abas embaixo no celular), formulário, itens
public/sw.js            service worker: abre sem internet
public/manifest.webmanifest, public/icons/   instalação como app (ícones: pnpm icons)
```

## Etapas

- [x] 1. PWA instalável, dados no aparelho, tema claro/escuro, modo offline, hábitos
- [x] 2. Tarefas no centro: Hoje (atrasadas + hoje), adicionar rápido, listas, Entrada, Próximos 7 dias, tarefas recorrentes, desfazer
- [x] 3. Agenda: eventos com horário ou dia inteiro, semana em 7 colunas no computador e um dia por vez no iPhone, eventos na tela Hoje
- [ ] 4. Supabase: login e sincronização entre iPhone e computador; lembretes por Web Push
- [ ] 5. Tela de bloqueio: script do Scriptable (próximas tarefas) e atalho para concluir a próxima
