# UTD

App pessoal de hábitos, metas e agenda. É um app web (PWA): roda no navegador do computador e fica instalado na tela de início do iPhone. A tela de bloqueio usa um widget do Scriptable e um atalho do app Atalhos (etapa futura). A especificação completa está no documento "UTD — Especificação de Produto".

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
src/lib/types.ts        modelo de dados (hábito, check-in) com campos para sincronização
src/lib/dates.ts        datas locais "AAAA-MM-DD", semana começa na segunda
src/lib/habits.ts       regras: quando o hábito é devido, sequência, taxa de conclusão (com testes)
src/lib/db.ts           IndexedDB (dados no aparelho)
src/lib/store.ts        estado do app e ações (criar, editar, arquivar, marcar)
src/app/                telas: Hoje, Hábitos (lista, novo, detalhe, editar), Agenda, Metas, Ajustes
src/components/         menu (lateral no computador, abas embaixo no celular), formulário, itens
public/sw.js            service worker: abre sem internet
public/manifest.webmanifest, public/icons/   instalação como app (ícones: pnpm icons)
```

## Etapas

- [x] 1. PWA instalável, telas Hoje e Hábitos, dados no aparelho, tema claro/escuro, modo offline
- [ ] 2. Supabase: login e sincronização entre iPhone e computador; lembretes por Web Push
- [ ] 3. Agenda (tarefas e eventos) e Metas (com hábitos ligados)
- [ ] 4. Tela de bloqueio: script do Scriptable e atalho "Marcar próximo hábito"
