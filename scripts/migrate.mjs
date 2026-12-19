// Aplica as migrações do banco. Roda automaticamente no build da Vercel.
import pg from "pg";
import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { runDataFixes } from "./data-fixes.mjs";

const url = process.env.DATABASE_URL;
if (!url) {
  if (process.env.VERCEL) {
    console.error("\n[migrate] ERRO: a variável DATABASE_URL não está configurada na Vercel.\n" +
      "Vá em Settings → Environment Variables, adicione DATABASE_URL com a string da Neon e faça Redeploy.\n");
    process.exit(1);
  }
  console.log("[migrate] DATABASE_URL não definida — pulando migrações.");
  process.exit(0);
}
const local = /localhost|127\.0\.0\.1|host=\/tmp/.test(url);
const pool = new pg.Pool({ connectionString: url, max: 1, ssl: local ? undefined : { rejectUnauthorized: true } });
try {
  await migrate(drizzle(pool), { migrationsFolder: "drizzle" });
  await runDataFixes(pool);
  console.log("[migrate] banco atualizado.");
} finally {
  await pool.end();
}
