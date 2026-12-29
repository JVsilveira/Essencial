import { test } from "node:test";
import assert from "node:assert/strict";
import { Pool } from "pg";
import { createApp } from "../apps/api/src/app";
import { config } from "../apps/api/src/config";
import { gerar, hash } from "../apps/api/src/segredos";

test("Agenda, série, capacidade e concorrência", async (t) => {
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
      "INSERT INTO contas(login,funcoes,senha,segredo) VALUES($1,$2,'teste','teste') RETURNING id",
      ["demo" + gerar(), [funcao]],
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
  const pro = await conta("profissional");
  const segundo = await conta("profissional");
  const post = (rota: string, dados: object, status = 200) =>
    recepcao.post("agenda/" + rota, dados, status);
  const visao = {
    data: "2035-01-01",
    visao: "semana",
    profissional: "",
    sala: "",
    modalidade: "",
  };
  await (await conta("financeiro")).post("agenda/listar", visao, 403);
  await pro.post("agenda/listar", { ...visao, profissional: segundo.id }, 403);
  for (const profissional of [pro.id, segundo.id])
    for (const modalidade of ["pilates", "fisioterapia"])
      await db.query("INSERT INTO habilitacoes VALUES($1,$2)", [
        profissional,
        modalidade,
      ]);
  async function paciente(nome: string) {
    const {
      rows: [{ id }],
    } = await db.query(
      "INSERT INTO cadastros(nome,busca,telefone,origem,horario,responsavel,acao,retorno,contato,telefone_contato,representante,representacao,aviso,divulgacao) VALUES($1,$1,'','','',$2,'',current_date,'','','','','','') RETURNING id",
      [nome, recepcao.id],
    );
    await db.query("INSERT INTO pacientes VALUES($1)", [id]);
    await db.query(
      "INSERT INTO vinculos SELECT profissional,modalidade,$1 FROM habilitacoes WHERE profissional=ANY($2)",
      [id, [pro.id, segundo.id]],
    );
    return id;
  }
  const ana = await paciente("Ana"),
    bia = await paciente("Bia"),
    leo = await paciente("Leo");
  const prefixo = gerar().slice(0, 6);
  const recurso = async (tipo: string, capacidade: string) =>
    (
      await post("recurso", {
        tipo,
        capacidade,
        nome: prefixo + gerar().slice(0, 6),
      })
    ).id;
  const sala = await recurso("sala", "3"),
    sala2 = await recurso("sala", "3"),
    equipamento = await recurso("equipamento", "2");
  const servico = (
    await post("servico", {
      nome: prefixo,
      modalidade: "pilates",
      duracao: "50",
      preparo: "10",
      capacidade: "4",
      equipamento,
    })
  ).id;
  const fisio = (
    await post("servico", {
      nome: prefixo + " Fisio",
      modalidade: "fisioterapia",
      duracao: "40",
      preparo: "10",
      capacidade: "1",
      equipamento: "",
    })
  ).id;
  const bloqueio = {
    tipo: "sala",
    alvo: sala,
    inicio: "2035-01-04T18:00",
    fim: "2035-01-04T19:00",
    motivo: "Manutenção",
  };
  await post("bloqueio", bloqueio);
  await post("bloqueio", {
    ...bloqueio,
    tipo: "feriado",
    alvo: "",
    inicio: "2035-01-09T00:00",
    fim: "2035-01-10T00:00",
    motivo: prefixo + " Feriado fictício",
  });
  const base = {
    paciente: ana,
    profissional: pro.id,
    sala,
    servico,
    inicio: "2035-01-01",
    termino: "2035-01-28",
    dias: "24",
    frequencia: "1",
    horario: "18:00",
    excecoes: "",
    alvo: "",
    escopo: "",
    reposicao: "",
    confirmacao: "",
  };
  const prever = (dados: object) => post("planejar", { ...base, ...dados });
  const gravar = async (dados: object) => {
    const { confirmacao } = await prever(dados);
    assert.ok(confirmacao);
    const result = await prever({ ...dados, confirmacao });
    assert.ok(result.gravada);
    return result;
  };
  const previa = await prever({});
  assert.equal(previa.previa.length, 8);
  assert.equal(previa.confirmacao, "");
  assert.match(previa.previa[1].conflitos.join(), /Manutenção/);
  assert.ok(previa.previa[2].feriados.includes(prefixo + " Feriado fictício"));
  const serie = await gravar({ excecoes: "2035-01-04=19:00" });
  const antes = (
    await db.query(
      "SELECT id,periodo::text FROM reservas WHERE serie=$1 ORDER BY lower(periodo)",
      [serie.id],
    )
  ).rows;
  assert.equal(antes.length, 8);
  const listar = async () =>
    (await post("listar", visao)).reservas.filter(
      (r: { serie: string }) => r.serie === serie.id,
    );
  const [primeira, segunda] = await listar();
  assert.equal(segunda.inicio, "2035-01-04T19:00");
  const mudar = {
    alvo: segunda.id,
    escopo: "uma",
    inicio: "2035-01-05",
    horario: "17:00",
  };
  await prever(mudar);
  assert.equal((await listar()).length, 2);
  await gravar(mudar);
  assert.equal((await listar()).length, 3);
  assert.equal(
    (
      await db.query(
        "SELECT 1 FROM reservas WHERE serie=$1 AND estado='agendada'",
        [serie.id],
      )
    ).rowCount,
    8,
  );
  assert.deepEqual(
    (
      await db.query(
        "SELECT id,periodo::text FROM reservas WHERE serie=$1 AND estado='agendada' AND anterior IS NULL ORDER BY lower(periodo)",
        [serie.id],
      )
    ).rows,
    antes.filter((r) => r.id !== segunda.id),
  );
  const unica = { inicio: "2035-01-02", termino: "2035-01-02", dias: "2" };
  const pedidos = await Promise.all(
    [bia, leo].map(async (paciente) => ({
      ...base,
      ...unica,
      paciente,
      confirmacao: (await prever({ ...unica, paciente })).confirmacao,
    })),
  );
  const disputa = await Promise.all([
    post("planejar", pedidos[0]!),
    outra.post("agenda/planejar", pedidos[1]!),
  ]);
  assert.equal(disputa.filter((r) => r.gravada).length, 1);
  assert.equal(
    (
      await db.query(
        "SELECT 1 FROM reservas WHERE ocorrencia=$1 AND estado='agendada'",
        [primeira.ocorrencia],
      )
    ).rowCount,
    2,
  );
  const perdedor = disputa.findIndex((r) => !r.gravada);
  assert.deepEqual(disputa[perdedor].previa[0].conflitos, ["Sem vagas"]);
  assert.ok(disputa[perdedor].previa[0].alternativas.length);
  const espera = {
    alvo: primeira.ocorrencia,
    paciente: pedidos[perdedor]!.paciente,
    acao: "entrar",
  };
  await post("espera", espera);
  const conflito = async (dados: object, erro: RegExp) =>
    assert.match(
      (
        await prever({ ...unica, horario: "18:55", ...dados })
      ).previa[0].conflitos.join(),
      erro,
    );
  await conflito(
    { paciente: bia, servico: fisio, sala: sala2 },
    /Profissional/,
  );
  await conflito(
    { profissional: segundo.id, servico: fisio, sala: sala2 },
    /Paciente/,
  );
  await conflito({ profissional: segundo.id, servico: fisio }, /Sala/);
  await conflito({ profissional: segundo.id, sala: sala2 }, /Equipamento/);
  const filtro = {
    ...visao,
    visao: "dia",
    data: "2035-01-02",
    profissional: pro.id,
    sala,
    modalidade: "pilates",
  };
  assert.equal((await post("listar", filtro)).reservas.length, 2);
  assert.equal(
    (await post("listar", { ...filtro, modalidade: "fisioterapia" })).reservas
      .length,
    0,
  );
  assert.equal(
    (await post("listar", { ...filtro, sala: sala2 })).reservas.length,
    0,
  );
  const opcoes = [
    { ...unica, paciente: bia, horario: "21:00" },
    { ...unica, paciente: leo, servico: fisio, sala: sala2, horario: "21:20" },
  ];
  const concorrentes = await Promise.all(
    opcoes.map(async (opcao) => ({
      ...base,
      ...opcao,
      confirmacao: (await prever(opcao)).confirmacao,
    })),
  );
  const cruzada = await Promise.all([
    post("planejar", concorrentes[0]!),
    outra.post("agenda/planejar", concorrentes[1]!),
  ]);
  assert.equal(cruzada.filter((r) => r.gravada).length, 1);
  assert.match(
    cruzada.find((r) => !r.gravada).previa[0].conflitos.join(),
    /Profissional/,
  );
  const status = { alvo: primeira.id, estado: "confirmada", motivo: "" };
  await post("estado", status);
  await post("estado", { ...status, estado: "falta", motivo: "Ausência" }, 403);
  await post("bloqueio", {
    ...bloqueio,
    inicio: "2035-01-02T18:55",
    fim: "2035-01-02T19:10",
  }).then((r) => assert.ok(r.erro));
  await post("planejar", {
    ...base,
    ...unica,
    profissional: segundo.id,
    paciente: ana,
    servico: fisio,
    sala: sala2,
    horario: "19:00",
    confirmacao: "sem-previa",
  }).then((r) => assert.ok(!r.gravada));
  await db.query(
    "DELETE FROM vinculos WHERE profissional=$1 AND paciente=$2 AND modalidade='fisioterapia'",
    [segundo.id, ana],
  );
  await post(
    "planejar",
    {
      ...base,
      ...unica,
      profissional: segundo.id,
      servico: fisio,
      sala: sala2,
      horario: "19:00",
    },
    403,
  );
  await db.query(
    "DELETE FROM habilitacoes WHERE profissional=$1 AND modalidade='fisioterapia'",
    [segundo.id],
  );
  await post(
    "planejar",
    {
      ...base,
      ...unica,
      profissional: segundo.id,
      paciente: bia,
      servico: fisio,
      sala: sala2,
      horario: "19:00",
    },
    403,
  );
  await post("estado", { ...status, estado: "concluida" }, 403);
  await post("estado", { ...status, estado: "cancelada", motivo: "Viagem" });
  await gravar({ ...unica, paciente: espera.paciente });
  assert.equal(
    (await post("listar", visao)).espera.filter(
      (r: { ocorrencia: string }) => r.ocorrencia === primeira.ocorrencia,
    ).length,
    0,
  );
  await gravar({ ...unica, horario: "20:00", reposicao: primeira.id });
  await post(
    "planejar",
    {
      ...base,
      ...unica,
      horario: "20:00",
      reposicao: primeira.id,
      paciente: bia,
    },
    403,
  );
  await post(
    "planejar",
    { ...base, ...unica, paciente: gerar().slice(0, 32) },
    403,
  );
  await pro.post("agenda/estado", status, 403);
  const propria = await pro.post("agenda/listar", visao);
  assert.equal(propria.pacientes.length, 0);
  assert.ok(
    propria.reservas.every(
      (r: { profissional: string }) => r.profissional === pro.id,
    ),
  );
  const chegada = (await listar()).find(
    (r: { anterior: string }) => r.anterior === segunda.id,
  );
  await post("estado", { alvo: chegada.id, estado: "chegada", motivo: "" });
  await post("planejar", { ...base, ...mudar, alvo: chegada.id }, 403);
  const {
    rows: [passada],
  } = await db.query(
    "SELECT id,ocorrencia FROM reservas WHERE serie=$1 AND estado='agendada' ORDER BY lower(periodo) LIMIT 1",
    [serie.id],
  );
  const periodo = "tstzrange(now()-interval '2 hours',now()-interval '1 hour')";
  await db.query("UPDATE ocorrencias SET periodo=" + periodo + " WHERE id=$1", [
    passada.ocorrencia,
  ]);
  await db.query("UPDATE reservas SET periodo=" + periodo + " WHERE id=$1", [
    passada.id,
  ]);
  await post("planejar", { ...base, ...mudar, alvo: passada.id }, 403);
  await post("estado", {
    alvo: passada.id,
    estado: "falta",
    motivo: "Ausência",
  });
  const {
    rows: [proxima],
  } = await db.query(
    "SELECT id FROM reservas WHERE serie=$1 AND estado='agendada' ORDER BY lower(periodo) LIMIT 1",
    [serie.id],
  );
  await gravar({
    ...mudar,
    alvo: proxima.id,
    escopo: "proximas",
    inicio: "2035-01-11",
    horario: "15:00",
  });
  assert.equal(
    (
      await db.query(
        "SELECT 1 FROM reservas WHERE serie=$1 AND estado='agendada' AND extract(hour from lower(periodo) AT TIME ZONE $2)=15",
        [serie.id, process.env.CLINIC_TIMEZONE],
      )
    ).rowCount,
    5,
  );
});
