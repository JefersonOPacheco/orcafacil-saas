import { requireCompany } from "@/server/auth";
import { requirePageFeature } from "@/server/plan";

export default async function Layout({ children }: { children: React.ReactNode }) {
  const ctx = await requireCompany();
  await requirePageFeature(ctx.companyId, "performance");
  return <>{children}</>;
}
