import { requireCompany } from "@/server/auth";
import { appUrl } from "@/server/email";
import { listReferrals } from "@/server/vitrine";
import { Badge, Card, PageHeader, formatDate } from "@/components/ui";
import { CopyText } from "@/components/copy-text";

export const metadata = { title: "Indique e ganhe" };

const STATUS: Record<string, { label: string; tone: "gray" | "blue" | "green" | "red" }> = {
  NEW: { label: "Recebida", tone: "gray" },
  CONTACTED: { label: "Em conversa", tone: "blue" },
  CLIENT: { label: "Virou cliente", tone: "green" },
  LOST: { label: "Não fechou", tone: "red" },
};

/** Programa de indicação: cada empresa que indicar outra e ela contratar ganha 1 mês grátis. */
export default async function ReferralPage() {
  const ctx = await requireCompany(["OWNER"]);
  const link = `${await appUrl()}/?indicacao=${ctx.companySlug}`;
  const list = await listReferrals(ctx.companyId);
  const won = list.filter((r) => r.rewardedAt).length;
  const msg = `Oi! Uso o OrçaFácil para fazer orçamentos e propostas da minha empresa: calcula o material sozinho e o cliente assina pelo celular. Dá uma olhada: ${link}`;

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader title="Indique e ganhe" subtitle="Indique o OrçaFácil para outra empresa. Quando ela contratar, você ganha 1 mês grátis." />

      <div className="rounded-3xl bg-gradient-to-br from-brand to-brand/80 p-6 text-white shadow-sm sm:p-8">
        <div className="text-4xl" aria-hidden>
          🎁
        </div>
        <h2 className="mt-2 text-2xl font-bold">1 mês grátis por indicação</h2>
        <p className="mt-1 text-white/85">Sem limite: indicou 3 empresas que contrataram, são 3 meses sem pagar.</p>
        <div className="mt-5 grid grid-cols-3 gap-3 text-center">
          <div className="rounded-2xl bg-white/15 p-3">
            <div className="text-2xl font-bold tabular-nums">{list.length}</div>
            <div className="text-xs text-white/80">indicações</div>
          </div>
          <div className="rounded-2xl bg-white/15 p-3">
            <div className="text-2xl font-bold tabular-nums">{list.filter((r) => r.status === "CLIENT").length}</div>
            <div className="text-xs text-white/80">viraram clientes</div>
          </div>
          <div className="rounded-2xl bg-white/15 p-3">
            <div className="text-2xl font-bold tabular-nums">{won}</div>
            <div className="text-xs text-white/80">{won === 1 ? "mês ganho" : "meses ganhos"}</div>
          </div>
        </div>
      </div>

      <Card title="Seu link de indicação" className="mt-6">
        <CopyText value={link} />
        <a
          href={`https://wa.me/?text=${encodeURIComponent(msg)}`}
          target="_blank"
          rel="noopener noreferrer"
          className="btn mt-3 w-full bg-[#25D366] py-2.5 text-white hover:bg-[#1ebe57] sm:w-auto"
        >
          Mandar pelo WhatsApp
        </a>
        <ol className="mt-5 space-y-2 text-sm text-slate-600">
          <li>
            <strong className="text-slate-900">1.</strong> Mande o link para um colega de profissão (drywall, pintura, gesso, pisos, elétrica, hidráulica…).
          </li>
          <li>
            <strong className="text-slate-900">2.</strong> Ele abre e deixa o contato na página. A gente vê que veio de você.
          </li>
          <li>
            <strong className="text-slate-900">3.</strong> Quando ele contratar, somamos 1 mês grátis no seu plano.
          </li>
        </ol>
      </Card>

      <Card title="Suas indicações" className="mt-6">
        {list.length ? (
          <ul className="divide-y divide-slate-100">
            {list.map((r, i) => {
              const st = STATUS[r.status] ?? STATUS.NEW;
              return (
                <li key={i} className="flex items-center justify-between gap-3 py-3">
                  <div className="min-w-0">
                    <div className="truncate font-medium text-slate-900">{r.company || r.name}</div>
                    <div className="text-xs text-slate-500">Indicada em {formatDate(r.createdAt)}</div>
                  </div>
                  <div className="flex shrink-0 flex-col items-end gap-1">
                    <Badge tone={st.tone}>{st.label}</Badge>
                    {r.rewardedAt && <span className="text-xs font-medium text-emerald-700">+1 mês grátis</span>}
                  </div>
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="text-sm text-slate-500">Nenhuma indicação ainda. Mande o seu link para quem trabalha no ramo.</p>
        )}
      </Card>
    </div>
  );
}
