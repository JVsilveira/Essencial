import { test } from "node:test";
import assert from "node:assert/strict";
import { Pool } from "pg";
import { generateSync } from "otplib";
import { createApp } from "../apps/api/src/app";
import { config } from "../apps/api/src/config";
import { operacional, gerar } from "../apps/api/src/segredos";
import { provisionar } from "../apps/api/src/provisionar";
import { randomUUID } from "node:crypto";

test("identidade, matriz e auditoria no banco descartável", async (t) => {
  const app = await createApp(true);
  const owner = new Pool(config(true).database);
  const { database, key } = operacional(true);
  const api = new Pool(database);
  t.after(async () => {
    await app.close();
    await api.end();
    await owner.end();
  });
  await app.listen(0, "127.0.0.1");
  const url = (await app.getUrl()) + "/api/acesso/";
  const db = await owner.connect();
  const nome = "teste" + gerar().slice(0, 10);
  const senha = gerar();
  const tecnico = await provisionar(db, key, nome, true);
  const pessoa = await provisionar(db, key, nome + "p", false);
  const bloqueada = await provisionar(db, key, nome + "b", false);
  db.release();
  async function post(
    rota: string,
    body: object = {},
    cookie = "",
    status = 200,
    origin = "http://127.0.0.1:5173",
  ) {
    const res = await fetch(url + rota, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Essencial": "1",
        Origin: origin,
        Cookie: cookie,
      },
      body: JSON.stringify(body),
    });
    assert.equal(res.status, status, rota);
    const data = await res.json();
    const header = res.headers.get("set-cookie") ?? "";
    if (header && !header.includes("Expires="))
      assert.match(header, /; Path=\/; HttpOnly; Secure; SameSite=Strict/);
    return { data, cookie: header.split(";")[0]! };
  }
  const ativar = ({ login, convite, segredo }: typeof pessoa) => ({
    login,
    convite,
    senha,
    codigo: generateSync({ secret: segredo }),
  });
  const ativacao = ativar(pessoa);
  await post("ativar", { ...ativacao, codigo: "00000" }, "", 403);
  const primeiro = await post("ativar", ativacao);
  const admin = await post("ativar", ativar(tecnico));
  await post(
    "entrar",
    { login: pessoa.login, senha, codigo: ativacao.codigo },
    "",
    403,
  );
  await post("perfil", {}, primeiro.cookie, 403, "http://outro.local");
  await post("perfil", { extra: senha }, primeiro.cookie, 403);
  await post(
    "verificar",
    {
      acao: "prontuario.ler",
      paciente: randomUUID(),
      modalidade: "pilates",
      profissional: "",
    },
    admin.cookie,
    403,
  );
  await post("auditoria", {}, primeiro.cookie, 403);
  await post("contas", {}, "", 401);
  const {
    data: { contas },
  } = await post("contas", {}, admin.cookie);
  const alvo = contas.find(
    (c: { login: string }) => c.login === pessoa.login,
  ).id;
  const id = contas.find(
    (c: { login: string }) => c.login === tecnico.login,
  ).id;
  await post(
    "permissoes",
    { alvo: id, funcoes: ["gestao"] },
    admin.cookie,
    403,
  );
  await post(
    "permissoes",
    { alvo, funcoes: ["tecnica"] },
    primeiro.cookie,
    403,
  );
  await post(
    "permissoes",
    { alvo, funcoes: ["gestao", "profissional"] },
    admin.cookie,
  );
  await post("perfil", {}, primeiro.cookie, 401);
  await owner.query("UPDATE contas SET passo=-1 WHERE id=$1", [alvo]);
  const login = await post("entrar", {
    login: pessoa.login,
    senha,
    codigo: generateSync({ secret: pessoa.segredo }),
  });
  await post(
    "verificar",
    {
      acao: "agenda.propria",
      paciente: "",
      modalidade: "",
      profissional: alvo,
    },
    login.cookie,
  );
  await post(
    "verificar",
    { acao: "agenda.propria", paciente: "", modalidade: "", profissional: id },
    login.cookie,
    403,
  );
  const recuperar = {
    login: pessoa.login,
    senha,
    recuperacao: primeiro.data.recuperacao,
  };
  await post("recuperar", { ...recuperar, recuperacao: gerar() }, "", 403);
  const { data: novo } = await post("recuperar", recuperar);
  await post("perfil", {}, login.cookie, 401);
  await post("recuperar", recuperar, "", 403);
  const { cookie } = await post(
    "ativar",
    ativar({ ...novo, login: pessoa.login }),
  );
  const paciente = randomUUID();
  const consulta = {
    acao: "prontuario.ler",
    paciente,
    modalidade: "pilates",
    profissional: "",
  };
  await post("verificar", consulta, cookie, 403);
  await post("verificar", { ...consulta, acao: "indicadores.ler" }, cookie);
  await post("verificar", { ...consulta, acao: "caixa.ler" }, cookie, 403);
  await owner.query("INSERT INTO habilitacoes VALUES($1,'pilates')", [alvo]);
  await owner.query("INSERT INTO vinculos VALUES($1,'pilates',$2)", [
    alvo,
    paciente,
  ]);
  for (const acao of [
    "prontuario.ler",
    "prontuario.editar",
    "prontuario.exportar",
  ])
    await post("verificar", { ...consulta, acao }, cookie);
  await post("verificar", { ...consulta, paciente: randomUUID() }, cookie, 403);
  await post(
    "verificar",
    { ...consulta, modalidade: "acupuntura" },
    cookie,
    403,
  );
  await post("verificar", { ...consulta, acao: "desconhecida" }, cookie, 403);
  await post("desligar", { alvo }, admin.cookie);
  await post("perfil", {}, cookie, 401);
  await post(
    "entrar",
    { login: pessoa.login, senha, codigo: ativacao.codigo },
    "",
    403,
  );
  for (let i = 0; i < 6; i++)
    await post(
      "ativar",
      { ...ativar(bloqueada), codigo: "errado" },
      "",
      i === 5 ? 429 : 403,
    );
  const {
    data: { eventos },
  } = await post("auditoria", {}, admin.cookie);
  assert.ok(
    eventos.some((e: { acao: string }) => e.acao === "prontuario.exportar"),
  );
  const log = JSON.stringify(
    (await owner.query("SELECT * FROM auditoria")).rows,
  );
  for (const segredo of [
    senha,
    pessoa.login,
    pessoa.segredo,
    pessoa.convite,
    primeiro.data.recuperacao,
    primeiro.cookie,
    ativacao.codigo,
  ])
    assert.ok(!log.includes(segredo));
  for (const sql of [
    "UPDATE auditoria SET acao='x'",
    "DELETE FROM auditoria",
    "TRUNCATE auditoria",
  ])
    await assert.rejects(api.query(sql), { code: "42501" });
  await owner.query(
    "UPDATE sessoes SET atividade=now()-interval '16 minutes' WHERE conta=$1",
    [id],
  );
  await post("perfil", {}, admin.cookie, 401);
});
