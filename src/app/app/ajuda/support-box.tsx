import Link from "next/link";

export function SupportBox({ text }: { text: string }) {
  return (
    <div className="mt-10 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-5">
      <div>
        <div className="font-semibold text-slate-900">Ainda com dúvida?</div>
        <p className="text-sm text-slate-500">{text}</p>
      </div>
      <Link href="/app/suporte" className="btn-secondary">
        Falar com o suporte
      </Link>
    </div>
  );
}
