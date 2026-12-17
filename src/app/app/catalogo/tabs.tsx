import { Tabs } from "@/components/ui";

export function CatalogTabs({ current }: { current: "servicos" | "materiais" | "kits" }) {
  return (
    <Tabs
      current={current}
      items={[
        { key: "servicos", href: "/app/catalogo", label: "Serviços e preços" },
        { key: "materiais", href: "/app/catalogo/materiais", label: "Materiais" },
        { key: "kits", href: "/app/catalogo/kits", label: "Kits (composições)" },
      ]}
    />
  );
}
