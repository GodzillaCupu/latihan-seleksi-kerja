import path from "node:path";
import { fileURLToPath } from "node:url";
import { getDb, memakaiNeon } from "./client";

const folder = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../drizzle");
const db = await getDb();
if (memakaiNeon()) {
  const { migrate } = await import("drizzle-orm/neon-http/migrator");
  await migrate(db, { migrationsFolder: folder });
} else {
  const { migrate } = await import("drizzle-orm/pglite/migrator");
  await migrate(db as never, { migrationsFolder: folder });
}
console.log("Tabel siap (" + (memakaiNeon() ? "Neon" : "PGlite lokal") + ").");
process.exit(0);
