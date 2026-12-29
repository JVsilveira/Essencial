import { Pool, PoolClient } from "pg";
import { generateSecret } from "otplib";
import { writeFileSync, unlinkSync } from "node:fs";
import { config } from "./config";
import { operacional, gerar, hash, cifrar } from "./segredos";
import { auditar } from "./politica";

export const loginValido = /^[a-z][a-z0-9._-]{2,49}$/;
export async function provisionar(
  db: PoolClient,
  key: Buffer,
  login: string,
  tecnica: boolean,
) {
  if (!loginValido.test(login)) throw new Error();
  const convite = gerar();
  const segredo = generateSecret();
  const {
    rows: [conta],
  } = await db.query(
    "INSERT INTO contas(login,funcoes,convite,validade,segredo) VALUES($1,$2,$3,now()+interval '1 hour',$4) RETURNING id",
    [
      login,
      tecnica ? ["tecnica"] : [],
      hash(convite),
      cifrar(key, login, segredo),
    ],
  );
  await auditar(
    db,
    null,
    "provisionar",
    conta.id,
    true,
    tecnica ? "tecnica" : "sem funcoes",
  );
  return { login, convite, segredo };
}
async function cli() {
  const [login, path, role] = process.argv.slice(2);
  if (
    !login ||
    !path ||
    !path.startsWith("/") ||
    (role && role !== "tecnica") ||
    process.argv.length > 5
  )
    throw new Error();
  const pool = new Pool(config().database);
  const db = await pool.connect();
  let created = false;
  try {
    await db.query("BEGIN");
    const dados = await provisionar(
      db,
      operacional(false).key,
      login,
      role === "tecnica",
    );
    writeFileSync(path, JSON.stringify(dados), { flag: "wx", mode: 0o600 });
    created = true;
    await db.query("COMMIT");
    console.log("Convite individual criado. Validade de uma hora.");
  } catch (error) {
    await db.query("ROLLBACK");
    if (created) unlinkSync(path);
    throw error;
  } finally {
    db.release();
    await pool.end();
  }
}
if (require.main === module)
  cli().catch(() => {
    console.error(
      "Confira o identificador, o caminho absoluto inédito e a configuração.",
    );
    process.exitCode = 1;
  });
