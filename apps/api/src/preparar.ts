import { Pool } from "pg";
import { writeFileSync, existsSync, readFileSync, renameSync } from "node:fs";
import { config, fuso } from "./config";
import { gerar, arquivo, operacional } from "./segredos";

async function preparar() {
  const test = process.argv[2] === "test";
  if (!test && process.argv[2] !== "local") throw new Error();
  const pool = new Pool(config(test).database);
  try {
    const path = arquivo(test);
    const dados = existsSync(path)
      ? readFileSync(path, "utf8").replace(/^CLINIC_TIMEZONE=.*\n/m, "")
      : `CHAVE=${gerar()}\nSENHA=${gerar()}\n`;
    writeFileSync(path + ".novo", `CLINIC_TIMEZONE=${fuso()}\n` + dados, {
      flag: "wx",
      mode: 0o600,
    });
    renameSync(path + ".novo", path);
    const { password } = operacional(test).database;
    await pool.query(`ALTER ROLE essencial_api LOGIN PASSWORD '${password}'`);
    console.log("Conta operacional preparada.");
  } finally {
    await pool.end();
  }
}
preparar().catch(() => {
  console.error("Confira a migração e o arquivo de acesso.");
  process.exitCode = 1;
});
