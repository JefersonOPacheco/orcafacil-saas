export const metadata = { title: "Sem conexão", robots: { index: false } };
export const dynamic = "force-static";

export default function Offline() {
  return (
    <main className="flex min-h-screen items-center justify-center px-6 text-center">
      <div>
        <div className="text-5xl">📶</div>
        <h1 className="mt-4 text-xl font-semibold">Sem conexão com a internet</h1>
        <p className="mt-2 text-sm text-slate-600">Confira o Wi-Fi ou os dados móveis e tente de novo.</p>
        {/* Link comum de propósito: sem internet é preciso recarregar a página inteira. */}
        {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
        <a href="/app" className="btn-primary mt-6">
          Tentar novamente
        </a>
      </div>
    </main>
  );
}
