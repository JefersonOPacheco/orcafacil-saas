import Link from "next/link";
import { CATEGORIES, TICKET_STATUS, listAllTickets } from "@/server/support";
import { Badge, Card, Empty, PageHeader, cn, formatDate } from "@/components/ui";

export const metadata = { title: "Chamados" };

export default async function PlatformTickets({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  const { status = "abertos" } = await searchParams;
  const all = await listAllTickets();
  const list = status === "todos" ? all : status === "abertos" ? all.filter((t) => t.status !== "RESOLVIDO") : all.filter((t) => t.status === "RESOLVIDO");
  return (
    <>
      <PageHeader title="Chamados" subtitle="Falhas, dúvidas e sugestões enviadas pelas empresas." />
      <div className="mb-4 flex gap-2">
        {[
          ["abertos", "Em aberto"],
          ["resolvidos", "Resolvidos"],
          ["todos", "Todos"],
        ].map(([v, l]) => (
          <Link key={v} href={`/plataforma/chamados?status=${v}`} className={cn("rounded-full border px-3 py-1 text-sm", v === status ? "border-slate-900 bg-slate-900 text-white" : "border-slate-200 bg-white text-slate-600")}>
            {l}
          </Link>
        ))}
      </div>
      <Card padded={false}>
        {list.length ? (
          <ul className="divide-y divide-slate-100">
            {list.map((t) => (
              <li key={t.id}>
                <Link href={`/plataforma/chamados/${t.id}`} className="flex items-start justify-between gap-4 px-5 py-4 hover:bg-slate-50">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 font-medium text-slate-900">
                      {t.unread && <span className="h-2 w-2 shrink-0 rounded-full bg-amber-500" aria-label="Não lido" />}
                      <span className="truncate">
                        #{t.number} · {t.subject}
                      </span>
                    </div>
                    <div className="mt-0.5 text-xs text-slate-500">
                      {t.companyName} · {t.author ?? "—"} · {CATEGORIES[t.category]} · {formatDate(t.lastMessageAt, true)}
                    </div>
                  </div>
                  <Badge tone={TICKET_STATUS[t.status].tone}>{TICKET_STATUS[t.status].label}</Badge>
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <Empty title="Nenhum chamado aqui" />
        )}
      </Card>
    </>
  );
}
