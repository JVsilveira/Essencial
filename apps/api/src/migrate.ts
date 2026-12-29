import { runner } from "node-pg-migrate";
import { config } from "./config";

async function migrate() {
  const mode = process.argv[2];
  if (!["local", "test"].includes(mode ?? "") || process.argv.length !== 3) {
    throw new Error("Operação inválida.");
  }
  const applied = await runner({
    databaseUrl: config(mode === "test").database,
    dir: "apps/api/migrations",
    migrationsTable: "pgmigrations",
    direction: "up",
    log: () => {},
  });
  console.log("Migrações aplicadas:", applied.length);
}
migrate().catch(() => {
  console.error("Falha na migração. Confira a configuração e o banco.");
  process.exitCode = 1;
});
