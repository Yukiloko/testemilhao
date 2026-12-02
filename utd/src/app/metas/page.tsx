import { ComingSoon } from "@/components/coming-soon";

export default function GoalsPage() {
  return (
    <ComingSoon
      title="Metas"
      items={["Meta com valor-alvo, unidade e prazo", "Hábitos ligados à meta, com progresso automático", "Ritmo necessário até o prazo (ex.: faltam 3 por semana)"]}
    />
  );
}
