import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  const base = (process.env.APP_URL ?? "").replace(/\/$/, "");
  return { sitemap: base ? `${base}/sitemap.xml` : undefined, rules: [{ userAgent: "*", disallow: ["/app", "/plataforma", "/p/", "/api/", "/login", "/instalar", "/trocar-senha", "/esqueci-senha", "/redefinir-senha/"] }] };
}
