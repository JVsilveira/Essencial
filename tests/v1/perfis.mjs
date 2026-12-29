import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const { createApp } = require("../../apps/api/src/app");
const { config } = require("../../apps/api/src/config");
const { gerar, hash } = require("../../apps/api/src/segredos");
import { Pool } from "pg";
import assert from "node:assert/strict";

async function run() {
  const db = new Pool(config(true).database);
  const app = await createApp(true);
  try {
    await app.listen(0, "127.0.0.1");
    const {
      rows: [sample],
    } = await db.query(
      "SELECT paciente FROM reservas JOIN conclusoes ON reserva=id LIMIT 1",
    );
    assert.ok(sample);
    const roles = [
      "recepcao",
      "profissional",
      "financeiro",
      "gestao",
      "tecnica",
    ];
    const routes = [
      ["crm/buscar", { busca: "Ana" }, ["recepcao"]],
      ["financeiro/listar", {}, ["financeiro", "gestao"]],
      ["financeiro/sessoes", {}, ["recepcao"]],
      ["prontuario/copia", sample, []],
      ["prontuario/historico", sample, []],
      ["prontuario/pacientes", {}, ["profissional"]],
      ["auditoria", {}, ["tecnica"]],
      [
        "hoje",
        {
          bloco: "faltas",
          inicio: "2033-03-01",
          fim: "2033-03-05",
          profissional: "",
          modalidade: "",
        },
        ["gestao"],
      ],
    ];
    let incident;
    async function request(token, route, data) {
      return fetch((await app.getUrl()) + "/api/acesso/" + route, {
        method: "POST",
        headers: {
          "X-Essencial": "1",
          Origin: "http://127.0.0.1:5173",
          Cookie: "__Host-essencial=" + token,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(data),
      });
    }
    for (const role of roles) {
      const token = gerar();
      const {
        rows: [account],
      } = await db.query(
        "INSERT INTO contas(login,funcoes,senha,segredo) VALUES($1,$2,$3,$4) RETURNING id",
        ["v1" + gerar(), [role], gerar(), gerar()],
      );
      await db.query("INSERT INTO sessoes(token,conta) VALUES($1,$2)", [
        hash(token),
        account.id,
      ]);
      if (role === "profissional")
        await db.query("INSERT INTO habilitacoes VALUES($1,'pilates')", [
          account.id,
        ]);
      for (const [route, data, allowed] of routes) {
        const response = await request(token, route, data);
        assert.equal(
          response.status,
          allowed.includes(role) ? 200 : 403,
          role + " " + route,
        );
        const body = await response.text();
        assert.doesNotMatch(body, /PrivadoV1/);
        if (route === "prontuario/pacientes" && role === "profissional")
          assert.deepEqual(JSON.parse(body).pacientes, []);
      }
      console.log(role, routes.length, "verificações");
      if (role === "profissional") incident = { token, id: account.id };
      if (role === "tecnica") {
        const result = await request(token, "desligar", { alvo: incident.id });
        assert.equal(result.status, 200);
        assert.equal((await request(incident.token, "perfil", {})).status, 401);
        const { rows } = await db.query(
          "SELECT acao,resultado FROM auditoria WHERE alvo=$1",
          [incident.id],
        );
        assert.ok(
          rows.some(
            (row) =>
              row.acao === "contas.desligar" && row.resultado === "permitido",
          ),
        );
        console.log(
          "Incidente simulado, conta desligada, sessão revogada e auditoria conferida",
        );
      }
    }
  } finally {
    await app.close();
    await db.end();
  }
}
run().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
