import Link from "next/link";

export default function NotFound() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-50 px-4">
      <div className="max-w-md text-center">
        <div className="text-6xl font-bold text-slate-200">404</div>
        <h1 className="mt-2 text-lg font-semibold">Página não encontrada</h1>
        <p className="mt-2 text-sm text-slate-600">O link pode estar errado ou a página foi removida. Se veio de uma proposta, peça um link novo para a empresa.</p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <Link href="/" className="btn-secondary">
            Ir para o início
          </Link>
          <Link href="/login" className="btn-primary">
            Entrar no sistema
          </Link>
        </div>
      </div>
    </main>
  );
}
