import Link from "next/link";

export default function NotFound() {
  return (
    <main className="flex min-h-screen items-center justify-center px-4">
      <div className="text-center">
        <div className="text-6xl font-bold text-slate-200">404</div>
        <h1 className="mt-2 text-lg font-semibold">Página não encontrada</h1>
        <Link href="/" className="btn-secondary mt-6">
          Ir para o início
        </Link>
      </div>
    </main>
  );
}
