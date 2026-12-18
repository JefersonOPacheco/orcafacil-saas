import { requireCompany } from "@/server/auth";
import { getSettings } from "@/server/settings";
import { Card, PageHeader } from "@/components/ui";
import { ActionForm, SubmitButton } from "@/components/forms";
import { saveBusinessAction } from "@/actions/site";
import { SETTINGS_SUBTITLE, SETTINGS_TITLE, SettingsTabs } from "../tabs";

export const metadata = { title: "Obras e agenda" };

export default async function ProjectSettingsPage() {
  const ctx = await requireCompany(["OWNER"]);
  const b = (await getSettings(ctx.companyId)).business;
  return (
    <>
      <PageHeader title={SETTINGS_TITLE} subtitle={SETTINGS_SUBTITLE} />
      <SettingsTabs current="obras" />
      <Card title="Obras, agenda e acompanhamento do cliente" className="max-w-3xl">
        <ActionForm action={saveBusinessAction} success="Configurações das obras salvas." className="space-y-5">
          <input type="hidden" name="_secao" value="obras" />
          <div className="grid gap-5 sm:grid-cols-2">
            <label className="block">
              <span className="label">Obras ao mesmo tempo</span>
              <input name="maxConcurrentProjects" type="number" min={1} max={50} defaultValue={b.maxConcurrentProjects} className="input" />
              <span className="mt-1 block text-xs text-slate-500">A agenda e o orçamento avisam quando um dia passa desse número.</span>
            </label>
            <label className="block">
              <span className="label">Link de acompanhamento: dias abertos após concluir</span>
              <input name="trackLinkDays" type="number" min={1} max={365} defaultValue={b.trackLinkDays} className="input" />
              <span className="mt-1 block text-xs text-slate-500">Depois disso o cliente não abre mais o link. As fotos continuam guardadas.</span>
            </label>
          </div>
          <SubmitButton>Salvar</SubmitButton>
        </ActionForm>
      </Card>
    </>
  );
}
