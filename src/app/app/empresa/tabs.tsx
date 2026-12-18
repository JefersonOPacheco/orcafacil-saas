import { Tabs } from "@/components/ui";

export type SettingsTab = "dados" | "propostas" | "materiais" | "obras" | "equipe";

export function SettingsTabs({ current }: { current: SettingsTab }) {
  return (
    <Tabs
      current={current}
      items={[
        { key: "dados", href: "/app/empresa", label: "Dados da empresa" },
        { key: "propostas", href: "/app/empresa/propostas", label: "Propostas" },
        { key: "materiais", href: "/app/empresa/materiais", label: "Materiais e frete" },
        { key: "obras", href: "/app/empresa/obras", label: "Obras e agenda" },
        { key: "equipe", href: "/app/empresa/equipe", label: "Equipe e permissões" },
      ]}
    />
  );
}

/** Cabeçalho comum das abas de configurações. */
export const SETTINGS_TITLE = "Configurações da empresa";
export const SETTINGS_SUBTITLE = "Tudo o que vale para a empresa inteira, separado por assunto.";
