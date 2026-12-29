import { test } from "node:test";
import assert from "node:assert/strict";
import { Pool } from "pg";
import { createApp } from "../apps/api/src/app";
import { config } from "../apps/api/src/config";
import { gerar, hash } from "../apps/api/src/segredos";

test("CRM administrativo, conversão concorrente, privacidade e vínculos", async (t) => {
  const app = await createApp(true);
  const db = new Pool(config(true).database);
  t.after(async () => {
    await app.close();
    await db.end();
  });
  await app.listen(0, "127.0.0.1");
  const url = (await app.getUrl()) + "/api/acesso/";
  async function conta(funcao: string) {
    const token = gerar();
    const {
      rows: [{ id }],
    } = await db.query(
      "INSERT INTO contas(login,funcoes,senha,segredo) VALUES($1,$2,$3,$4) RETURNING id",
      ["demo" + gerar(), [funcao], gerar(), gerar()],
    );
    await db.query("INSERT INTO sessoes(token,conta) VALUES($1,$2)", [
      hash(token),
      id,
    ]);
    async function post(rota: string, body: object, status = 200) {
      const response = await fetch(url + rota, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Essencial": "1",
          Origin: "http://127.0.0.1:5173",
          Cookie: "__Host-essencial=" + token,
        },
        body: JSON.stringify(body),
      });
      assert.equal(response.status, status, rota);
      const result = await response.json();
      assert.doesNotMatch(
        JSON.stringify(result),
        /diagnostico|prontuario|evolucao|anamnese|avaliacao|segredo|senha|clinica/i,
      );
      return result;
    }
    return { id, post };
  }
  const recepcao = await conta("recepcao");
  const outra = await conta("recepcao");
  const profissional = await conta("profissional");
  const tecnico = await conta("tecnica");
  const habilitar = { alvo: profissional.id, modalidade: "pilates" };
  await recepcao.post("habilitar", habilitar, 403);
  await tecnico.post("habilitar", habilitar);
  for (const perfil of [
    profissional,
    tecnico,
    await conta("gestao"),
    await conta("financeiro"),
  ])
    await perfil.post("crm/buscar", { busca: "" }, 403);
  const post = recepcao.post;
  const nome = "João Sá " + gerar().slice(0, 9);
  const prefixo =
    "519" + String(Math.floor(Math.random() * 10000000)).padStart(7, "0");
  const contato = {
    alvo: "",
    versao: "0",
    confirmacao: "",
    nome,
    telefone: prefixo + "9",
    origem: "Indicação",
    horario: "Tarde",
    responsavel: recepcao.id,
    acao: "Ligar",
    retorno: "2027-01-02",
    contato: "Lia",
    telefone_contato: "51999999998",
    representante: "",
    representacao: "",
    aviso: "v1",
    divulgacao: "",
  };
  await post("crm/salvar", { ...contato, diagnostico: "teste" }, 403);
  await post("crm/salvar", { ...contato, representante: "Ana" }, 403);
  await post("crm/salvar", { ...contato, retorno: "2027-02-30" }, 403);
  const { id: alvo } = await post("crm/salvar", contato);
  const homonimo = { ...contato, telefone: prefixo + "7" };
  const revisao = await post("crm/salvar", homonimo);
  assert.ok(revisao.duplicados.length);
  assert.deepEqual(Object.keys(revisao.duplicados[0]).sort(), [
    "estado",
    "final",
    "nome",
    "paciente",
  ]);
  const { id: segundo } = await post("crm/salvar", {
    ...homonimo,
    confirmacao: revisao.confirmacao,
  });
  assert.notEqual(alvo, segundo);
  const familiar = await post("crm/salvar", { ...contato, nome: "Lia Sá" });
  assert.ok(familiar.duplicados.length);
  const terceiro = await post("crm/salvar", {
    ...contato,
    nome: "Lia Sá",
    confirmacao: familiar.confirmacao,
  });
  assert.ok(terceiro.id);
  assert.notEqual(terceiro.id, alvo);
  assert.notEqual(terceiro.id, segundo);
  assert.equal(
    (await post("crm/buscar", { busca: contato.telefone })).lista.length,
    2,
  );
  const busca = await post("crm/buscar", {
    busca: nome.normalize("NFD").replace(/\p{M}/gu, ""),
  });
  assert.equal(busca.lista.length, 2);
  assert.equal((await post("crm/buscar", { busca: nome })).lista.length, 2);
  const editar = {
    ...contato,
    alvo,
    versao: "1",
    representante: "Ana",
    representacao: "Tutela",
  };
  const revisaoEdicao = await post("crm/salvar", editar);
  await post("crm/salvar", {
    ...editar,
    confirmacao: revisaoEdicao.confirmacao,
  });
  await post("crm/salvar", editar, 403);
  await post("crm/estado", { alvo, estado: "pausado" });
  const converter = {
    alvo,
    profissional: profissional.id,
    modalidade: "pilates",
    confirmacao: "",
  };
  await post("crm/converter", converter, 403);
  await post("crm/estado", { alvo, estado: "ativo" });
  await post("crm/converter", { ...converter, modalidade: "acupuntura" }, 403);
  const desatualizado = await post("crm/converter", {
    ...converter,
    confirmacao: revisao.confirmacao,
  });
  assert.ok(desatualizado.duplicados.length);
  const aviso = await post("crm/converter", converter);
  assert.ok(aviso.duplicados.length);
  const confirmado = { ...converter, confirmacao: aviso.confirmacao };
  const resultados = await Promise.all([
    post("crm/converter", confirmado),
    outra.post("crm/converter", confirmado),
  ]);
  assert.deepEqual(resultados, [
    { id: alvo, paciente: true },
    { id: alvo, paciente: true },
  ]);
  assert.equal(
    (await db.query("SELECT id FROM pacientes WHERE id=$1", [alvo])).rowCount,
    1,
  );
  const acao = {
    acao: "prontuario.ler",
    paciente: alvo,
    modalidade: "pilates",
    profissional: "",
  };
  await profissional.post("verificar", acao);
  await profissional.post("verificar", { ...acao, paciente: segundo }, 403);
  await post("verificar", acao, 403);
  for (const tipo of ["acesso", "correcao"]) {
    await post("crm/pedido", {
      alvo,
      tipo,
      solicitante: "Representante",
      prazo: "2027-02-28",
      responsavel: recepcao.id,
    });
    const { pedidos } = await post("crm/abrir", { alvo });
    const pedido = pedidos.find((p: { tipo: string }) => p.tipo === tipo).id;
    const atender = { alvo, pedido, verificacao: "" };
    await post("crm/atender", atender, 403);
    await post("crm/atender", { ...atender, alvo: segundo }, 403);
    await outra.post("crm/atender", atender, 403);
    await post("crm/atender", {
      ...atender,
      verificacao: "Identidade e representação conferidas",
    });
    await post("crm/atender", atender);
  }
  await post("crm/estado", { alvo, estado: "arquivado" });
  const detalhe = await post("crm/abrir", { alvo });
  assert.equal(detalhe.cadastro.estado, "arquivado");
  assert.equal(detalhe.cadastro.aviso, "v1");
  assert.equal(detalhe.cadastro.divulgacao, "");
  assert.equal(detalhe.vinculos.length, 1);
  assert.equal(detalhe.pedidos.length, 2);
  assert.ok(detalhe.pedidos.every((p: { concluido: boolean }) => p.concluido));
  assert.equal(
    detalhe.historico.filter((h: { pedido: string }) => h.pedido).length,
    6,
  );
  assert.equal(
    detalhe.historico.filter((h: { evento: string }) =>
      h.evento.startsWith("Paciente cadastrado"),
    ).length,
    1,
  );
  await post("crm/estado", { alvo, estado: "ativo" }, 403);
  const log = JSON.stringify(
    (await db.query("SELECT * FROM auditoria WHERE alvo=$1", [alvo])).rows,
  );
  assert.ok(!log.includes(nome) && !log.includes(contato.telefone));
});
