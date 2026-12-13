import path from "node:path";
import { fileURLToPath } from "node:url";
import type { NeonHttpDatabase } from "drizzle-orm/neon-http";
import * as schema from "./schema";

export type Db = NeonHttpDatabase<typeof schema>;

const g = globalThis as unknown as { __lskDb?: Promise<Db> };

/** Folder data PGlite: root repo / .pglite (bisa ditimpa dengan PGLITE_DIR). */
function dirPglite(): string {
  if (process.env.PGLITE_DIR) return path.resolve(process.env.PGLITE_DIR);
  const here = path.dirname(fileURLToPath(import.meta.url));
  return path.resolve(here, "../../../.pglite");
}

async function buat(): Promise<Db> {
  const url = process.env.DATABASE_URL;
  if (url) {
    const [{ neon }, { drizzle }] = await Promise.all([import("@neondatabase/serverless"), import("drizzle-orm/neon-http")]);
    return drizzle(neon(url), { schema });
  }
  const [{ PGlite }, { drizzle }] = await Promise.all([import("@electric-sql/pglite"), import("drizzle-orm/pglite")]);
  const client = new PGlite(dirPglite());
  await client.waitReady;
  return drizzle(client, { schema }) as unknown as Db;
}

/** Klien database tunggal per proses. Neon bila DATABASE_URL ada, selain itu PGlite lokal. */
export function getDb(): Promise<Db> {
  return (g.__lskDb ??= buat());
}

export const memakaiNeon = () => !!process.env.DATABASE_URL;
