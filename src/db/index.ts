import { drizzle, type NodePgDatabase } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import * as schema from "./schema";

declare global {
  var __pgPool: Pool | undefined;
  var __db: NodePgDatabase<typeof schema> | undefined;
}

function createPool() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL não configurada. Defina a variável de ambiente com a string de conexão do Postgres.");
  const isLocal = /localhost|127\.0\.0\.1|host=\/tmp/.test(url);
  return new Pool({
    connectionString: url,
    // Em serverless (Vercel) poucas conexões por instância; a Neon faz o pooling.
    max: Number(process.env.DB_POOL_MAX ?? 5),
    idleTimeoutMillis: 10_000,
    ssl: isLocal ? undefined : { rejectUnauthorized: true },
  });
}

/** A conexão só é criada no primeiro uso — assim o build não precisa do banco. */
function getDb() {
  if (!globalThis.__db) {
    globalThis.__pgPool ??= createPool();
    globalThis.__db = drizzle(globalThis.__pgPool, { schema });
  }
  return globalThis.__db;
}

export const db = new Proxy({} as NodePgDatabase<typeof schema>, {
  get(_t, prop) {
    const real = getDb();
    const v = Reflect.get(real, prop, real);
    return typeof v === "function" ? v.bind(real) : v;
  },
});

export const pool = {
  end: async () => {
    await globalThis.__pgPool?.end();
    globalThis.__pgPool = undefined;
    globalThis.__db = undefined;
  },
};

export type DB = NodePgDatabase<typeof schema>;
export type Tx = Parameters<Parameters<DB["transaction"]>[0]>[0];
export { schema };
