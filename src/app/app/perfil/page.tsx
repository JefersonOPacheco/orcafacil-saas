import { requireCompany } from "@/server/auth";
import { Card, PageHeader } from "@/components/ui";
import { ActionForm, SubmitButton } from "@/components/forms";
import { changePasswordAction } from "@/actions/auth";
import { ROLE_LABEL } from "@/lib/budget-status";

export const metadata = { title: "Minha conta" };

export default async function ProfilePage() {
  const ctx = await requireCompany();
  return (
    <>
      <PageHeader title="Minha conta" />
      <div className="grid gap-6 md:grid-cols-2">
        <Card title="Dados">
          <dl className="space-y-2 text-sm">
            <div><dt className="text-slate-500">Nome</dt><dd className="font-medium">{ctx.user.name}</dd></div>
            <div><dt className="text-slate-500">E-mail</dt><dd className="font-medium">{ctx.user.email}</dd></div>
            <div><dt className="text-slate-500">Empresa</dt><dd className="font-medium">{ctx.companyName}</dd></div>
            <div><dt className="text-slate-500">Função</dt><dd className="font-medium">{ROLE_LABEL[ctx.role]}</dd></div>
          </dl>
          <p className="mt-4 text-xs text-slate-500">Para mudar nome ou e-mail, fale com o administrador da empresa.</p>
        </Card>
        <Card title="Trocar senha">
          <ActionForm action={changePasswordAction} className="space-y-3" success="Senha alterada. As outras sessões foram encerradas." resetOnSuccess>
            <label className="block">
              <span className="label">Senha atual</span>
              <input name="current" type="password" required autoComplete="current-password" className="input" />
            </label>
            <label className="block">
              <span className="label">Nova senha</span>
              <input name="password" type="password" required minLength={8} autoComplete="new-password" className="input" />
            </label>
            <label className="block">
              <span className="label">Repita a nova senha</span>
              <input name="confirm" type="password" required autoComplete="new-password" className="input" />
            </label>
            <SubmitButton>Salvar nova senha</SubmitButton>
          </ActionForm>
        </Card>
      </div>
    </>
  );
}
