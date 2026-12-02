"use client";

import { useRouter } from "next/navigation";
import { BackLink } from "@/components/back-link";
import { EMPTY_HABIT, HabitForm } from "@/components/habit-form";
import { PageHeader } from "@/components/habit-ui";
import { createHabit } from "@/lib/store";

export default function NewHabitPage() {
  const router = useRouter();
  return (
    <>
      <BackLink href="/habitos/" label="Hábitos" />
      <PageHeader title="Novo hábito" />
      <HabitForm
        initial={EMPTY_HABIT}
        submitLabel="Criar hábito"
        onSubmit={(input) => {
          createHabit(input);
          router.push("/habitos/");
        }}
      />
    </>
  );
}
