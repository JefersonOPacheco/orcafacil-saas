import Link from "next/link";

export const dynamic = "force-static";

const FEATURES = [
  ["Site próprio para cada empresa", "Logo, cores, textos, fotos, serviços e WhatsApp — tudo editável pelo painel, sem programador."],
  ["Orçamento certo de primeira", "Kits calculam a quantidade de cada material pela metragem, com perda e embalagem de compra."],
  ["Proposta com assinatura online", "O cliente recebe um link, vê a proposta com a sua marca e assina pelo celular."],
  ["Equipe com aprovação", "Colaborador monta, gestor aprova, administrador vê tudo. Cada um vê só o que deve."],
  ["Obras acompanhadas", "Proposta aceita vira obra com as etapas do serviço e o progresso de cada uma."],
  ["Seguro por padrão", "Senhas criptografadas, limite de tentativas, dados de cada empresa isolados e histórico de ações."],
];

export default function Home() {
  const contact = process.env.PLATFORM_CONTACT_URL;
  return (
    <div className="min-h-screen bg-white">
      <header className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4">
        <div className="flex items-center gap-2 text-lg font-bold">
          <span className="grid h-8 w-8 place-items-center rounded-lg bg-brand text-brand-contrast">O</span>
          OrçaFácil
        </div>
        <Link href="/login" className="btn-secondary">
          Entrar
        </Link>
      </header>
      <section className="mx-auto max-w-4xl px-4 py-20 text-center">
        <span className="rounded-full bg-brand/10 px-3 py-1 text-sm font-medium text-brand">Para empresas de reforma e construção</span>
        <h1 className="mt-6 text-4xl font-bold tracking-tight text-slate-900 sm:text-6xl">Orçamentos que fecham negócio.</h1>
        <p className="mx-auto mt-6 max-w-2xl text-lg text-slate-600">
          Site da sua empresa, cálculo de materiais pela metragem, proposta com assinatura online e acompanhamento da obra. Tudo em um só lugar.
        </p>
        <div className="mt-10 flex flex-wrap justify-center gap-3">
          {contact && (
            <a href={contact} className="btn-primary px-6 py-3 text-base" target="_blank" rel="noopener noreferrer">
              Quero para minha empresa
            </a>
          )}
          <Link href="/login" className="btn-secondary px-6 py-3 text-base">
            Já sou cliente
          </Link>
        </div>
      </section>
      <section className="bg-slate-50 py-20">
        <div className="mx-auto grid max-w-6xl gap-6 px-4 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map(([t, d]) => (
            <div key={t} className="card p-6">
              <h3 className="font-semibold text-slate-900">{t}</h3>
              <p className="mt-2 text-sm text-slate-600">{d}</p>
            </div>
          ))}
        </div>
      </section>
      <footer className="py-10 text-center text-sm text-slate-500">© {new Date().getFullYear()} OrçaFácil</footer>
    </div>
  );
}
