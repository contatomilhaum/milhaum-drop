import Link from "next/link";

interface ModulePlaceholderProps {
  title: string;
  sectionLabel: string;
  description: string;
  highlights: string[];
}

export function ModulePlaceholder({
  title,
  sectionLabel,
  description,
  highlights,
}: ModulePlaceholderProps) {
  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div className="space-y-2">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            {sectionLabel}
          </span>
          <span className="rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-xs font-medium text-amber-900">
            Em desenvolvimento no MVP
          </span>
        </div>
        <h1 className="text-2xl font-bold text-slate-900">{title}</h1>
        <p className="text-sm text-slate-600">{description}</p>
      </div>

      <section className="rounded-xl border border-slate-200 bg-white p-5">
        <h2 className="text-sm font-semibold text-slate-900">
          O que estará disponível nesta tela
        </h2>
        <ul className="mt-3 list-disc space-y-1.5 pl-5 text-sm text-slate-600">
          {highlights.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>

        <div className="mt-5 flex flex-wrap gap-2">
          <Link
            href="/configuracoes/integracoes"
            className="rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800"
          >
            Ir para Configurações · Integrações
          </Link>
          <Link
            href="/"
            className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50"
          >
            Voltar ao Painel
          </Link>
        </div>
      </section>
    </div>
  );
}
