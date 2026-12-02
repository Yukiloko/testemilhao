"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { Suspense } from "react";
import { BackLink } from "@/components/back-link";
import { HabitForm } from "@/components/habit-form";
import { Loading, PageHeader } from "@/components/habit-ui";
import { updateHabit, useAppState } from "@/lib/store";

function EditHabit() {
  const router = useRouter();
  const id = useSearchParams().get("id");
  const { status, habits } = useAppState();

  if (status === "loading") return <Loading />;
  const habit = habits.find((h) => h.id === id && !h.deletedAt);
  if (!habit) return <p className="surface text-muted p-6 text-center text-sm">Esse hábito não existe mais.</p>;

  const back = `/habitos/detalhe/?id=${habit.id}`;
  return (
    <>
      <BackLink href={back} label={habit.title} />
      <PageHeader title="Editar hábito" />
      <HabitForm
        key={habit.id}
        initial={habit}
        submitLabel="Salvar"
        onSubmit={(input) => {
          updateHabit(habit.id, input);
          router.push(back);
        }}
      />
    </>
  );
}

export default function EditHabitPage() {
  return (
    <Suspense fallback={<Loading />}>
      <EditHabit />
    </Suspense>
  );
}
