import { requireCompany } from "@/server/auth";
import { requirePageCan } from "@/server/permissions";

export default async function Layout({ children }: { children: React.ReactNode }) {
  const ctx = await requireCompany();
  await requirePageCan(ctx, "clients");
  return <>{children}</>;
}
