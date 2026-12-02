import { PageHeader } from "./habit-ui";

export function ComingSoon({ title, items }: { title: string; items: string[] }) {
  return (
    <>
      <PageHeader title={title} />
      <section className="surface p-6">
        <p className="font-semibold">Em construção</p>
        <p className="text-muted mt-1 text-sm">Esta aba chega na próxima etapa do MVP, com:</p>
        <ul className="text-muted mt-3 list-disc space-y-1 pl-5 text-sm">
          {items.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      </section>
    </>
  );
}
