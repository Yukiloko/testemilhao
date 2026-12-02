import { ComingSoon } from "@/components/coming-soon";

export default function AgendaPage() {
  return (
    <ComingSoon
      title="Agenda"
      items={["Tarefas e eventos com data e horário", "Compromissos na linha do tempo da tela Hoje", "Visão da semana, com 7 colunas no computador"]}
    />
  );
}
