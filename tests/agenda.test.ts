import { simulacao } from "../apps/api/src/assinatura-teste";
import { test } from "node:test";
import assert from "node:assert/strict";
import { Pool } from "pg";
import { createApp } from "../apps/api/src/app";
import { config } from "../apps/api/src/config";
import { randomUUID } from "node:crypto";
import { gerar, hash, senha } from "../apps/api/src/segredos";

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
      if (rota.startsWith("agenda/"))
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
  // Etapa 07. Uma ocorrência compartilhada e três séries independentes.
  const quarto = await paciente("Dani");
  const aparelhos = await recurso("equipamento", "3");
  const grupo = (
    await post("servico", {
      nome: prefixo + " Turma",
      modalidade: "pilates",
      duracao: "50",
      preparo: "10",
      capacidade: "3",
      equipamento: aparelhos,
    })
  ).id;
  const turma = {
    ...base,
    servico: grupo,
    inicio: "2035-02-01",
    termino: "2035-02-08",
    dias: String(new Date("2035-02-01").getUTCDay()),
  };
  for (const pessoa of [ana, bia, leo])
    await gravar({ ...turma, paciente: pessoa });
  const diaTurma = {
    ...visao,
    visao: "dia",
    data: turma.inicio,
    profissional: pro.id,
  };
  const chamada = async () => (await post("listar", diaTurma)).reservas;
  const lista = await chamada();
  assert.equal(lista.length, 3);
  const ocorrencia = lista[0].ocorrencia;
  assert.ok(
    lista.every(
      (r: { ocorrencia: string; ocupadas: number; capacidade: number }) =>
        r.ocorrencia === ocorrencia && r.ocupadas === 3 && r.capacidade === 3,
    ),
  );
  const futuro = async () =>
    (await post("listar", { ...diaTurma, data: turma.termino })).reservas;
  const proximas = await futuro();
  assert.equal(proximas.length, 3);
  const oferta = { ...turma, paciente: quarto, termino: turma.inicio };
  assert.equal((await prever(oferta)).confirmacao, "");
  await post("espera", { alvo: ocorrencia, paciente: quarto, acao: "entrar" });
  const reservaDe = (pessoa: string) =>
    lista.find((r: { paciente: string }) => r.paciente === pessoa).id;
  await post("estado", {
    alvo: reservaDe(ana),
    estado: "cancelada",
    motivo: "Desistência",
  });
  assert.equal((await chamada())[0].ocupadas, 2);
  assert.deepEqual(
    (await chamada()).slice(1),
    lista.slice(1).map((r: object) => ({ ...r, ocupadas: 2 })),
  );
  assert.equal((await post("listar", diaTurma)).espera[0].paciente, quarto);
  await gravar(oferta);
  assert.equal((await post("listar", diaTurma)).espera.length, 0);
  const nova = (await chamada()).find(
    (r: { paciente: string }) => r.paciente === quarto,
  );
  assert.equal(nova.ocorrencia, ocorrencia);
  const fin = await conta("financeiro");
  const gestora = await conta("gestao");
  const senhaGestora = gerar();
  await db.query("UPDATE contas SET senha=$1 WHERE id=$2", [
    await senha(senhaGestora),
    gestora.id,
  ]);
  const operar = (rota: string, dados: object, operador = fin) =>
    operador.post("financeiro/" + rota, { chave: randomUUID(), ...dados });
  const painel = () => fin.post("financeiro/listar", {});
  const caixa = (await operar("caixa", { nome: prefixo })).id;
  const dia = (await painel()).hoje;
  const pacote = {
    caixa,
    paciente: bia,
    tipo: "pacote",
    inicio: "2020-01-01",
    fim: "2040-12-31",
    modalidades: "pilates",
    creditos: "8",
    valor: "80000",
    desconto: "0",
    politica: "1",
    falta: "sim",
    parcelas: "2",
    vencimento: dia,
  };
  const contrato = (await operar("contrato", pacote)).id;
  const outroCaixa = (await operar("caixa", { nome: prefixo + " 2" })).id;
  const mensal = (
    await operar("contrato", {
      ...pacote,
      caixa: outroCaixa,
      paciente: leo,
      tipo: "mensalidade",
      politica: "2",
    })
  ).id;
  const avulso = (
    await operar("contrato", {
      ...pacote,
      caixa: outroCaixa,
      paciente: quarto,
      modalidades: "fisioterapia",
      tipo: "avulso",
      creditos: "1",
      parcelas: "1",
    })
  ).id;
  await recepcao.post("financeiro/listar", {}, 403);
  await pro.post("financeiro/listar", {}, 403);
  await (await conta("tecnica")).post("financeiro/listar", {}, 403);
  await fin.post("prontuario/historico", { paciente: bia }, 403);
  const periodoAula =
    "tstzrange(now()-interval '2 hours',now()-interval '1 hour')";
  await db.query(
    "UPDATE ocorrencias SET periodo=" + periodoAula + " WHERE id=$1",
    [ocorrencia],
  );
  await db.query(
    "UPDATE reservas SET periodo=" + periodoAula + " WHERE ocorrencia=$1",
    [ocorrencia],
  );
  await post("estado", {
    alvo: reservaDe(leo),
    estado: "falta",
    motivo: "Ausência",
  });
  const primeiro = { paciente: bia, reserva: reservaDe(bia) };
  const outro = { paciente: quarto, reserva: nova.id };
  for (const alvo of [primeiro, outro])
    await post("estado", { alvo: alvo.reserva, estado: "chegada", motivo: "" });
  const historico = (paciente: string) =>
    pro.post("prontuario/historico", { paciente });
  const sequencia = {
    paciente: bia,
    nome: "Mobilidade",
    atividades: "Ponte e rotação",
  };
  await recepcao.post("prontuario/sequencia", sequencia, 403);
  await pro.post("prontuario/sequencia", sequencia);
  await pro.post("prontuario/sequencia", sequencia, 409);
  await pro.post(
    "prontuario/sequencia",
    { ...sequencia, resposta: "Privada" },
    403,
  );
  assert.equal(
    (await historico(quarto)).sequencias[0].atividades,
    sequencia.atividades,
  );
  assert.deepEqual(
    (await segundo.post("prontuario/historico", { paciente: bia })).sequencias,
    [],
  );
  const ficha = {
    versao: "0",
    plano: "Plano individual",
    objetivos: "Mobilidade",
    atendimento: sequencia.atividades,
    recursos: "Bola",
    adaptacoes: "Nenhuma",
    resposta: "Sem desconforto",
    observacoes: "Revisar",
    proxima_avaliacao: "2035-03-01",
    evolucao: "Registro individual",
    intercorrencias: "Nenhuma",
  };
  await recepcao.post("prontuario/historico", { paciente: bia }, 403);
  await recepcao.post("prontuario/pilates", { ...ficha, ...primeiro }, 403);
  await pro.post(
    "prontuario/pilates",
    { ...ficha, ...primeiro, paciente: quarto },
    403,
  );
  await pro.post(
    "prontuario/pilates",
    { ...ficha, ...primeiro, proxima_avaliacao: "2035-02-30" },
    403,
  );
  const assinaturaAnterior = process.env.ESSENCIAL_ASSINATURA;
  t.after(() => {
    if (assinaturaAnterior === undefined)
      delete process.env.ESSENCIAL_ASSINATURA;
    else process.env.ESSENCIAL_ASSINATURA = assinaturaAnterior;
  });
  process.env.ESSENCIAL_ASSINATURA = "simulacao";
  const concluir = async (
    alvo: typeof primeiro,
    resposta: string,
    anterior = 0,
  ) => {
    await pro.post("prontuario/pilates", {
      ...ficha,
      ...alvo,
      resposta,
      versao: String(anterior),
    });
    const versao = { ...alvo, versao: String(anterior + 1) };
    await pro.post(
      "prontuario/concluir",
      { ...versao, assinatura: simulacao },
      403,
    );
    await pro.post("prontuario/revisar", versao);
    await pro.post("prontuario/concluir", { ...versao, assinatura: simulacao });
  };
  await pro.post("prontuario/pilates", { ...ficha, ...primeiro, resposta: "" });
  await pro.post("prontuario/revisar", { ...primeiro, versao: "1" }, 403);
  await concluir(primeiro, "Resposta Bia", 1);
  assert.equal((await historico(quarto)).sessoes[0].resposta, null);
  await concluir(outro, "Resposta Dani");
  const financeiroInicial = await painel();
  assert.ok(financeiroInicial.pendencias.some((p) => p.reserva === nova.id));
  assert.doesNotMatch(
    JSON.stringify(financeiroInicial),
    /Resposta Dani|Mobilidade|Plano individual/,
  );
  assert.ok(
    (
      await operar("resolver", {
        alvo: nova.id,
        contrato: avulso,
        motivo: "Teste",
      })
    ).erro,
  );
  assert.ok(
    (await operar("resolver", { alvo: nova.id, contrato, motivo: "Teste" }))
      .erro,
  );
  assert.equal(
    financeiroInicial.contratos.find((c) => c.id === avulso).saldo,
    "1",
  );
  const a = (await historico(bia)).sessoes[0];
  const b = (await historico(quarto)).sessoes[0];
  assert.equal(a.resposta, "Resposta Bia");
  assert.equal(b.resposta, "Resposta Dani");
  assert.notEqual(a.assinatura, b.assinatura);
  assert.equal(
    (
      await db.query(
        "SELECT 1 FROM conclusoes JOIN reservas ON reservas.id=conclusoes.reserva WHERE ocorrencia=$1",
        [ocorrencia],
      )
    ).rowCount,
    2,
  );
  assert.equal((await historico(leo)).frequencia.faltas, 1);
  assert.equal((await historico(quarto)).frequencia.realizadas, 1);
  assert.deepEqual(await futuro(), proximas);
  assert.doesNotMatch(
    JSON.stringify(
      await post("listar", {
        ...diaTurma,
        data: new Date().toISOString().slice(0, 10),
      }),
    ),
    /Resposta Bia|Resposta Dani|Ponte/,
  );
  const privado = (
    await post("servico", {
      nome: prefixo + " Privado",
      modalidade: "pilates",
      duracao: "50",
      preparo: "0",
      capacidade: "1",
      equipamento: "",
    })
  ).id;
  await gravar({
    ...oferta,
    servico: privado,
    paciente: leo,
    horario: "10:00",
    reposicao: reservaDe(leo),
  });
  const individual = (await chamada())[0];
  assert.equal(individual.capacidade, 1);
  assert.equal(individual.reposicao, reservaDe(leo));
  await post("estado", { alvo: individual.id, estado: "chegada", motivo: "" });
  await concluir({ paciente: leo, reserva: individual.id }, "Resposta privada");
  const aposReposicao = await painel();
  assert.equal(aposReposicao.contratos.find((c) => c.id === mensal).saldo, "7");
  assert.equal(
    aposReposicao.sessoes.find((s) => s.reserva === individual.id).unidades,
    0,
  );
  assert.ok(!aposReposicao.sessoes.some((s) => s.reserva === reservaDe(ana)));
  for (const horario of ["13:00", "15:00"]) {
    const marcada = await gravar({
      ...oferta,
      inicio: "2035-02-15",
      termino: "2035-02-15",
      dias: String(new Date("2035-02-15").getUTCDay()),
      servico: privado,
      paciente: bia,
      horario,
    });
    const {
      rows: [{ id }],
    } = await db.query("SELECT id FROM reservas WHERE serie=$1", [marcada.id]);
    await post("estado", { alvo: id, estado: "chegada", motivo: "" });
    await concluir({ paciente: bia, reserva: id }, "Teste sintético");
  }
  const avulsoPilates = (
    await operar("contrato", {
      ...pacote,
      caixa: outroCaixa,
      paciente: quarto,
      tipo: "avulso",
      creditos: "1",
      parcelas: "1",
      politica: "3",
      falta: "nao",
    })
  ).id;
  const resolucao = {
    alvo: nova.id,
    contrato: avulsoPilates,
    motivo: "Vínculo conferido",
  };
  assert.ok((await operar("resolver", resolucao)).id);
  assert.ok((await operar("resolver", resolucao)).erro);
  const extra = await gravar({
    ...oferta,
    inicio: "2035-02-15",
    termino: "2035-02-15",
    dias: String(new Date("2035-02-15").getUTCDay()),
    servico: privado,
    paciente: quarto,
    horario: "17:00",
  });
  const {
    rows: [{ id: semCredito }],
  } = await db.query("SELECT id FROM reservas WHERE serie=$1", [extra.id]);
  await post("estado", { alvo: semCredito, estado: "chegada", motivo: "" });
  await concluir({ paciente: quarto, reserva: semCredito }, "Sem crédito");
  const divergencia = await painel();
  assert.ok(divergencia.pendencias.some((p) => p.reserva === semCredito));
  assert.equal(
    divergencia.contratos.find((c) => c.id === avulsoPilates).saldo,
    "0",
  );
  assert.ok(!divergencia.pendencias.some((p) => p.reserva === nova.id));
  const parcelas = (await painel()).titulos.filter(
    (t) => t.contrato === contrato,
  );
  assert.deepEqual(
    parcelas.map((t) => t.valor),
    [40000, 40000],
  );
  const baixa = {
    chave: randomUUID(),
    alvo: parcelas[0].id,
    dia,
    valor: "40000",
    meio: "Pix",
    referencia: "Simulação",
  };
  const [pagamento, repeticao] = await Promise.all([
    fin.post("financeiro/baixa", baixa),
    fin.post("financeiro/baixa", baixa),
  ]);
  assert.ok(pagamento.id);
  assert.deepEqual(pagamento, repeticao);
  assert.ok(
    (await fin.post("financeiro/baixa", { ...baixa, valor: "1" })).erro,
  );
  const conferir = async (receber, realizado) => {
    const dados = await painel();
    const c = dados.caixas.find((c) => c.id === caixa);
    assert.equal(c.receber, receber);
    assert.equal(c.realizado, realizado);
    assert.equal(c.previsto, "80000");
    assert.equal(dados.contratos.find((c) => c.id === contrato).saldo, "5");
    const { saldos } = await recepcao.post("financeiro/sessoes", {});
    assert.deepEqual(
      Object.keys(saldos.find((s) => s.paciente === bia)).sort(),
      ["fim", "inicio", "modalidades", "nome", "paciente", "saldo"],
    );
    assert.equal(saldos.find((s) => s.paciente === bia).saldo, "5");
  };
  await conferir("40000", "40000");
  const pedido = await operar("pedir", {
    alvo: pagamento.id,
    motivo: "Duplicidade simulada",
  });
  const unicaGestora = (
    await db.query(
      "SELECT count(*)=1 unica FROM contas WHERE ativa AND 'gestao'=ANY(funcoes)",
    )
  ).rows[0].unica;
  const estorno = {
    alvo: pedido.id,
    dia,
    senha: unicaGestora ? senhaGestora : "",
  };
  assert.ok(
    (await operar("estornar", { ...estorno, senha: gerar() }, gestora)).erro,
  );
  const reversao = await operar("estornar", estorno, gestora);
  assert.ok(reversao.id);
  assert.ok((await operar("estornar", estorno, gestora)).erro);
  await conferir("80000", "0");
  if (unicaGestora) {
    assert.ok(
      (await painel()).revisoes.some((r) => r.id === reversao.id && !r.parecer),
    );
    await operar(
      "revisar",
      { alvo: reversao.id, motivo: "Conferido" },
      gestora,
    );
  }
  const despesa = await operar("despesa", {
    caixa,
    fornecedor: "Fornecedor fictício",
    categoria: "Material",
    valor: "1000",
    vencimento: dia,
  });
  const parcial = {
    ...baixa,
    alvo: despesa.id,
    valor: "300",
    chave: randomUUID(),
  };
  assert.ok((await fin.post("financeiro/baixa", parcial)).id);
  assert.equal(
    (await painel()).titulos.find((t) => t.id === despesa.id).aberto,
    "700",
  );
  assert.ok(
    (await operar("baixa", { ...parcial, chave: randomUUID(), valor: "701" }))
      .erro,
  );
  const ontem = new Date(Date.parse(dia) - 86400000).toISOString().slice(0, 10);
  const parcelaParcial = {
    ...baixa,
    alvo: parcelas[1].id,
    valor: "1250",
    dia: ontem,
  };
  assert.ok(
    (await operar("baixa", { ...parcelaParcial, chave: randomUUID() })).id,
  );
  assert.equal(
    (await painel()).titulos.find((t) => t.id === parcelas[1].id).aberto,
    "38750",
  );
  const fechamento = {
    caixa,
    dia: ontem,
    informado: "1250",
    motivo: "",
    fechar: "sim",
  };
  await fin.post(
    "financeiro/conferir",
    { ...fechamento, chave: randomUUID() },
    403,
  );
  assert.ok(
    (await operar("conferir", { ...fechamento, informado: "0" }, gestora)).erro,
  );
  assert.ok((await operar("conferir", fechamento, gestora)).id);
  assert.ok(
    (await operar("baixa", { ...parcial, dia: ontem, chave: randomUUID() }))
      .erro,
  );
  assert.ok(
    (
      await operar("despesa", {
        caixa,
        fornecedor: "Teste",
        categoria: "Teste",
        valor: "10",
        vencimento: ontem,
      })
    ).erro,
  );
  assert.ok((await operar("contrato", { ...pacote, vencimento: ontem })).erro);
  assert.ok((await operar("contrato", { ...pacote, falta: "nao" })).erro);
  const segundaGestora = await conta("gestao");
  const pedidoDespesa = await operar("pedir", {
    alvo: (await painel()).movimentos.find((m) => m.titulo === despesa.id).id,
    motivo: "Conferência posterior",
  });
  const ajustar = { alvo: pedidoDespesa.id, dia, senha: "" };
  await fin.post(
    "financeiro/estornar",
    { ...ajustar, chave: randomUUID() },
    403,
  );
  assert.ok(
    (
      await operar(
        "estornar",
        {
          ...ajustar,
          dia: new Date(Date.parse(dia) - 86400000).toISOString().slice(0, 10),
        },
        segundaGestora,
      )
    ).erro,
  );
  assert.ok((await operar("estornar", ajustar, segundaGestora)).id);
  assert.equal(
    (await painel()).titulos.find((t) => t.id === despesa.id).aberto,
    "1000",
  );
  assert.ok(
    (
      await operar("conferir", {
        ...fechamento,
        caixa: outroCaixa,
        informado: "0",
        fechar: "nao",
      })
    ).id,
  );
  assert.deepEqual((await historico(leo)).frequencia, {
    faltas: 1,
    realizadas: 1,
    chegadas: 0,
  });
  await t.test(
    "Fisioterapia, objetivos por lado, revisão, alta e novo episódio",
    async () => {
      const serie = await gravar({
        ...base,
        paciente: bia,
        servico: fisio,
        inicio: "2035-03-01",
        termino: "2035-03-06",
        dias: "0123456",
      });
      const reservas = (
        await db.query(
          "SELECT id FROM reservas WHERE serie=$1 ORDER BY lower(periodo)",
          [serie.id],
        )
      ).rows.map((r) => r.id);
      for (const alvo of reservas)
        await post("estado", { alvo, estado: "chegada", motivo: "" });
      const rota = "prontuario/fisioterapia";
      const metas = ["Direito", "Esquerdo"].map((lado, i) => ({
        atividade: "Subir",
        regiao: "Joelho",
        lado,
        unidade: "degraus",
        inicial: i ? "4" : "2",
        meta: "8",
        prazo: "2035-04-01",
        valor: i ? "4" : "2",
      }));
      const inicial = {
        paciente: bia,
        reserva: reservas[0],
        versao: "0",
        anterior: "",
        tipo: "inicial",
        profissional: "Profissional fictício",
        crefito: "Teste",
        historia: "História privada",
        exame: "Exame",
        complementares: "Não se aplica – motivo registrado",
        diagnostico: "Diagnóstico",
        prognostico: "Prognóstico",
        plano: "Plano A",
        atendimento: "Conduta",
        evolucao: "Evolução",
        intercorrencias: "Nenhuma",
        motivo: "",
        alta: "",
        metas: JSON.stringify(metas),
      };
      await pro.post("avaliacao/registrar", {
        ...primeiro,
        modalidade: "pilates",
        instrumento: "d1",
        objetivo: "Subir",
        contexto: "Joelho",
        resposta: "9",
        segunda: "",
        meta: "",
        reavaliacao: "",
        interpretacao: "Teste",
      });
      assert.deepEqual(
        (
          await pro.post("avaliacao/historico", {
            paciente: bia,
            modalidade: "fisioterapia",
          })
        ).series,
        [],
      );
      await recepcao.post(rota, inicial, 403);
      await pro.post(rota, { ...inicial, paciente: ana }, 403);
      await pro.post(rota, { ...inicial, reserva: primeiro.reserva }, 409);
      await pro.post(
        rota,
        { ...inicial, metas: JSON.stringify([metas[0], metas[0]]) },
        403,
      );
      await pro.post(
        "prontuario/rascunho",
        {
          ...primeiro,
          reserva: reservas[0],
          versao: "0",
          plano: "A",
          objetivos: "B",
          atendimento: "C",
          evolucao: "D",
          intercorrencias: "E",
        },
        403,
      );
      const salvar = async (i: number, alteracoes: object, recusar = false) => {
        const entrada = {
          ...inicial,
          reserva: reservas[i],
          anterior: reservas[i - 1] ?? "",
          tipo: i ? "reavaliacao" : "inicial",
          ...alteracoes,
        };
        const { versao } = await pro.post(rota, entrada);
        const alvo = {
          paciente: bia,
          reserva: entrada.reserva,
          versao: String(versao),
        };
        await pro.post("prontuario/revisar", alvo, recusar ? 403 : 200);
        if (!recusar)
          await pro.post("prontuario/concluir", {
            ...alvo,
            assinatura: simulacao,
          });
      };
      await salvar(0, { complementares: "Não se aplica" }, true);
      await salvar(0, { versao: "1" });
      const medir = (direito: string, esquerdo: string) =>
        JSON.stringify(
          metas.map((m, i) => ({ ...m, valor: i ? esquerdo : direito })),
        );
      await salvar(1, { metas: medir("8", "7") });
      await salvar(2, { anterior: reservas[0], metas: medir("8", "5") }, true);
      await salvar(
        2,
        { versao: "1", metas: medir("8", "5"), plano: "Plano B" },
        true,
      );
      const revisao = {
        versao: "2",
        metas: medir("8", "5"),
        plano: "Plano B",
        motivo: "Piora à esquerda",
      };
      await salvar(2, revisao);
      const buscar = async () =>
        (await historico(bia)).sessoes
          .filter((s: { fisioterapia: unknown }) => s.fisioterapia)
          .reverse();
      const serieClinica = await buscar();
      assert.deepEqual(
        serieClinica.map(
          (s: { fisioterapia: { metas: { valor: string }[] } }) =>
            s.fisioterapia.metas.map((m) => m.valor),
        ),
        [
          ["2", "4"],
          ["8", "7"],
          ["8", "5"],
        ],
      );
      assert.equal(serieClinica[2].fisioterapia.motivo, "Piora à esquerda");
      assert.equal(serieClinica[2].autor, pro.id);
      assert.ok(serieClinica[2].assinatura.startsWith(simulacao));
      const sessao = {
        ...revisao,
        versao: "0",
        tipo: "sessao",
        motivo: "",
        metas: medir("8", "8"),
      };
      await salvar(3, sessao);
      await salvar(4, { ...sessao, tipo: "alta" }, true);
      await salvar(4, {
        ...sessao,
        versao: "1",
        tipo: "alta",
        alta: "Decisão profissional",
      });
      await salvar(5, sessao, true);
      await salvar(5, {
        tipo: "inicial",
        versao: "1",
        metas: JSON.stringify([metas[1]]),
      });
      await pro.post("prontuario/adendo", {
        paciente: bia,
        reserva: reservas[0],
        justificativa: "Complemento",
        complemento: "Registro adicional",
        assinatura: simulacao,
      });
      const fim = await buscar();
      const copia = await pro.post("prontuario/copia", { paciente: bia });
      assert.equal(
        copia.sessoes.find(
          (s: { reserva: string }) => s.reserva === reservas[0],
        ).adendos.length,
        1,
      );
      assert.equal(
        copia.sessoes.find(
          (s: { reserva: string }) => s.reserva === reservas[2],
        ).fisioterapia.plano,
        "Plano B",
      );
      assert.equal(fim.length, 6);
      assert.equal(fim[0].adendos.length, 1);
      assert.equal(fim[0].assinatura, serieClinica[0].assinatura);
      assert.equal(fim[4].fisioterapia.tipo, "alta");
      assert.equal(fim[5].fisioterapia.metas.length, 1);
      assert.doesNotMatch(
        JSON.stringify(await historico(ana)),
        /História privada/,
      );
      assert.doesNotMatch(
        JSON.stringify(
          (
            await db.query("SELECT detalhe FROM auditoria WHERE autor=$1", [
              pro.id,
            ])
          ).rows,
        ),
        /História privada/,
      );
    },
  );
  await t.test(
    "Acupuntura individual, preparo, privacidade e comparação por momento",
    async () => {
      const modalidade = "acupuntura";
      await db.query("INSERT INTO habilitacoes VALUES($1,$2)", [
        pro.id,
        modalidade,
      ]);
      await db.query("INSERT INTO vinculos VALUES($1,$2,$3),($1,$2,$4)", [
        pro.id,
        modalidade,
        ana,
        bia,
      ]);
      const servico = (
        await post("servico", {
          nome: prefixo + " Acupuntura",
          modalidade,
          duracao: "40",
          preparo: "10",
          capacidade: "1",
          equipamento: "",
        })
      ).id;
      const visita = {
        ...base,
        servico,
        inicio: "2035-02-01",
        termino: "2035-02-01",
        dias: "4",
        horario: "14:00",
      };
      await post("planejar", { ...visita, profissional: segundo.id }, 403);
      const primeiraVisita = await gravar(visita);
      const conflito = await prever({
        ...visita,
        paciente: bia,
        horario: "14:45",
      });
      assert.equal(conflito.confirmacao, "");
      assert.ok(conflito.previa[0].conflitos.includes("Sala ocupada"));
      assert.ok(conflito.previa[0].conflitos.includes("Profissional ocupado"));
      assert.ok(
        (await prever({ ...visita, paciente: bia, horario: "14:50" }))
          .confirmacao,
      );
      const segundaVisita = await gravar({
        ...visita,
        inicio: "2035-02-08",
        termino: "2035-02-08",
      });
      const agenda = (data = visita.inicio) =>
        post("listar", { ...visao, data, modalidade });
      const reservas = [
        ...(await agenda()).reservas,
        ...(await agenda("2035-02-08")).reservas,
      ];
      const [a, b] = [primeiraVisita, segundaVisita].map((v) =>
        reservas.find((r: { serie: string }) => r.serie === v.id),
      );
      assert.equal(a.capacidade, 1);
      assert.equal(a.fim, "2035-02-01T14:40");
      for (const r of [a, b])
        await post("estado", { alvo: r.id, estado: "chegada", motivo: "" });
      const ficha = {
        paciente: ana,
        reserva: a.id,
        versao: "0",
        objetivos: "Teste",
        relato: "Antes",
        observacoes: "MarcadorPrivado",
        tecnica: "Registro fictício",
        pontos: "Registro fictício",
        duracao: "40",
        materiais: "Material fictício",
        lote: "A1",
        resposta: "Depois",
        intercorrencias: "Nenhuma",
        retorno: "Registro fictício",
      };
      const rota = "prontuario/acupuntura";
      await recepcao.post(rota, ficha, 403);
      await pro.post(rota, { ...ficha, paciente: bia }, 403);
      await pro.post(rota, { ...ficha, duracao: "-1" }, 403);
      await pro.post(rota, { ...ficha, materiais: "" }, 403);
      await pro.post(rota, ficha);
      const dados = {
        paciente: ana,
        modalidade,
        reserva: a.id,
        coleta: "antes",
        instrumento: "d1",
        objetivo: "Teste",
        contexto: "Mesmo contexto",
        resposta: "7",
        segunda: "",
        meta: "",
        reavaliacao: "",
        interpretacao: "MarcadorPrivado",
      };
      const coleta = "avaliacao/coleta";
      await pro.post(coleta, { ...dados, coleta: "outro" }, 403);
      await pro.post(coleta, { ...dados, paciente: bia }, 403);
      await pro.post(coleta, dados);
      await pro.post(coleta, dados, 409);
      await pro.post(coleta, { ...dados, coleta: "depois", resposta: "4" });
      const resultado = await pro.post(coleta, {
        ...dados,
        reserva: b.id,
        resposta: "5",
      });
      const [primeiro, segundaMedida] = resultado.intrassessao;
      assert.deepEqual(
        [primeiro.antes, primeiro.depois, primeiro.diferenca],
        [7, 4, -3],
      );
      assert.deepEqual(
        [segundaMedida.antes, segundaMedida.depois, segundaMedida.diferenca],
        [5, null, null],
      );
      const antes = resultado.series.find(
        (s: { coleta: string }) => s.coleta === "antes",
      ).medidas;
      assert.equal(antes[1].desdeAnterior, -2);
      assert.equal(antes[1].desdeInicio, -2);
      assert.equal(antes[1].leituras[0].interpretacao, dados.interpretacao);
      assert.equal(
        resultado.series.find((s: { coleta: string }) => s.coleta === "depois")
          .medidas.length,
        1,
      );
      const posterior = resultado.series.find(
        (s: { coleta: string }) => s.coleta === "depois",
      ).medidas[0];
      const corrigida = await pro.post("avaliacao/adendo", {
        paciente: ana,
        modalidade,
        reserva: a.id,
        avaliacao: posterior.id,
        revisao: "1",
        resposta: "3",
        segunda: "",
        meta: "",
        reavaliacao: "",
        interpretacao: "Revisão fictícia",
        justificativa: "Correção de digitação",
      });
      assert.equal(corrigida.intrassessao[0].diferenca, -4);
      assert.equal(corrigida.intrassessao[1].diferenca, null);
      assert.equal(
        corrigida.series.find((s: { coleta: string }) => s.coleta === "depois")
          .medidas[0].leituras[0].resultado,
        4,
      );
      const outro = await pro.post(coleta, {
        ...dados,
        contexto: "Outro",
        coleta: "depois",
        resposta: "0",
      });
      assert.equal(
        outro.intrassessao.find(
          (p: { contexto: string }) => p.contexto === "Outro",
        ).diferenca,
        null,
      );
      const semPontos = await pro.post(coleta, {
        ...dados,
        reserva: b.id,
        contexto: "Sem pontuação",
        resposta: "",
      });
      assert.equal(semPontos.resultado, null);
      for (const reserva of [a.id, b.id]) {
        if (reserva === b.id)
          await pro.post(rota, {
            ...ficha,
            reserva,
            duracao: "",
            materiais: "",
            lote: "",
          });
        const versao = { paciente: ana, reserva, versao: "1" };
        await pro.post("prontuario/revisar", versao);
        await pro.post("prontuario/concluir", {
          ...versao,
          assinatura: simulacao,
        });
      }
      const copia = await pro.post("prontuario/copia", { paciente: ana });
      const salva = copia.sessoes.find(
        (s: { reserva: string }) => s.reserva === a.id,
      );
      assert.equal(salva.duracao, 40);
      assert.equal(salva.lote, "A1");
      assert.equal(salva.observacoes, ficha.observacoes);
      const financeiro = await conta("financeiro");
      await financeiro.post("prontuario/historico", { paciente: ana }, 403);
      await financeiro.post(
        "avaliacao/historico",
        { paciente: ana, modalidade },
        403,
      );
      const cobranca = await financeiro.post("verificar", {
        acao: "cobrancas.ler",
        paciente: ana,
        modalidade,
        profissional: pro.id,
      });
      assert.deepEqual(cobranca, { permitido: true });
      const respostas = [
        await agenda(),
        await agenda("2035-02-08"),
        await pro.post("agenda/listar", {
          ...visao,
          data: visita.inicio,
          modalidade,
        }),
        await historico(bia),
        await pro.post("avaliacao/historico", { paciente: bia, modalidade }),
        cobranca,
      ];
      assert.doesNotMatch(JSON.stringify(respostas), /MarcadorPrivado/);
      const auditoria = await db.query(
        "SELECT detalhe FROM auditoria WHERE autor=$1",
        [pro.id],
      );
      assert.doesNotMatch(JSON.stringify(auditoria.rows), /MarcadorPrivado/);
    },
  );

  await t.test(
    "Hoje, turma parcial, indicadores, funções acumuladas e sessão",
    async () => {
      const titular = await conta("profissional");
      await db.query("INSERT INTO habilitacoes VALUES($1,'pilates')", [
        titular.id,
      ]);
      const data = "2036-03-20";
      const filtro = {
        inicio: data,
        fim: data,
        profissional: titular.id,
        modalidade: "pilates",
      };
      const consultar = (
        bloco: string,
        conta = gestora,
        params = {},
        status = 200,
      ) => conta.post("hoje", { ...filtro, bloco, ...params }, status);
      const caixaFiltro = { profissional: "", modalidade: "" };
      const anterior = await consultar("caixa", fin, caixaFiltro);
      const salaHoje = await recurso("sala", "12");
      const aula = (
        await post("servico", {
          nome: prefixo + " painel",
          modalidade: "pilates",
          duracao: "50",
          preparo: "0",
          capacidade: "12",
          equipamento: "",
        })
      ).id;
      const {
        rows: [turma],
      } = await db.query(
        `INSERT INTO ocorrencias(servico,profissional,sala,periodo,capacidade)
 VALUES($1,$2,$3,tstzrange('2036-03-20 14:00 UTC','2036-03-20 14:50 UTC'),12) RETURNING id`,
        [aula, titular.id, salaHoje],
      );
      const pessoas = await Promise.all(
        Array.from({ length: 11 }, (_, i) => paciente("Painel " + i)),
      );
      const reservas = [];
      for (const [i, p] of pessoas.entries()) {
        const {
          rows: [r],
        } = await db.query(
          `WITH serie AS (INSERT INTO series(paciente,servico,profissional,sala,inicio,termino,dias,horario,frequencia)
 VALUES($1,$2,$3,$4,$5,$5,'4','11:00',1) RETURNING id)
 INSERT INTO reservas(serie,ocorrencia,paciente,periodo,estado) SELECT serie.id,o.id,$1,o.periodo,$7 FROM serie,ocorrencias o WHERE o.id=$6 RETURNING id`,
          [
            p,
            aula,
            titular.id,
            salaHoje,
            data,
            turma.id,
            i === 10 ? "cancelada" : i < 5 ? "chegada" : "falta",
          ],
        );
        reservas.push(r.id);
        await db.query(
          "INSERT INTO vinculos(profissional,modalidade,paciente) VALUES($1,'pilates',$2)",
          [titular.id, p],
        );
        if (i === 10) continue;
        await operar("contrato", {
          ...pacote,
          paciente: p,
          creditos: i < 5 ? "2" : "8",
          vencimento: data,
          parcelas: "1",
        });
        if (i >= 5) continue;
        await db.query(
          `INSERT INTO fichas(reserva,versao,autor,plano,objetivos,atendimento,evolucao,intercorrencias,proxima_avaliacao)
 VALUES($1,1,$2,'Plano','Meta','SigiloHoje','','',$3)`,
          [r.id, titular.id, data],
        );
      }
      const agenda = await consultar("agenda", titular);
      assert.equal(agenda.length, 5);
      assert.equal(agenda[0].vagas, 7);
      assert.equal(agenda[0].acao, "retomar");
      assert.doesNotMatch(JSON.stringify(agenda), /SigiloHoje/);
      assert.equal((await consultar("agenda", recepcao))[0].acao, null);
      await consultar("agenda", segundo, {}, 403);
      await consultar("agenda", gestora, {}, 403);
      await consultar("ocupacao", titular, {}, 403);
      await consultar(
        "caixa",
        gestora,
        { profissional: "", modalidade: "" },
        403,
      );
      await consultar("caixa", fin, {}, 403);
      await consultar("ocupacao", gestora, { fim: "2036-02-30" }, 403);
      assert.deepEqual(await consultar("ocupacao"), { numero: 10, total: 12 });
      assert.deepEqual(await consultar("faltas"), { numero: 5, total: 10 });
      assert.deepEqual(await consultar("conversao"), { vazio: true });
      assert.deepEqual(
        await consultar("ocupacao", gestora, { modalidade: "acupuntura" }),
        { vazio: true },
      );
      assert.deepEqual(
        await consultar("ocupacao", gestora, {
          profissional: pro.id,
          inicio: "2035-02-01",
          fim: "2035-02-01",
        }),
        { restrito: true },
      );
      for (const reserva of reservas.slice(0, 5)) {
        await db.query("INSERT INTO revisoes(reserva,versao) VALUES($1,1)", [
          reserva,
        ]);
        await db.query(
          "INSERT INTO conclusoes(reserva,versao,assinatura) VALUES($1,1,'simulada')",
          [reserva],
        );
        await db.query(
          "INSERT INTO avaliacoes(reserva,instrumento,objetivo,contexto) VALUES($1,'d1','Meta','Teste')",
          [reserva],
        );
      }
      assert.deepEqual(await consultar("conversao"), { numero: 5, total: 5 });
      assert.deepEqual(await consultar("reavaliacoes"), {
        numero: 5,
        total: 5,
      });
      assert.deepEqual(await consultar("pacotes"), { numero: 5, total: 10 });
      // Cinco prazos adicionais da mesma pessoa não liberam o grupo complementar.
      await db.query(
        `WITH medidas AS (
        INSERT INTO avaliacoes(reserva,instrumento,objetivo,contexto)
        SELECT $1,'d1','Teste '||i,'Painel' FROM generate_series(1,5) i RETURNING id
      ) INSERT INTO leituras(avaliacao,revisao,autor,respostas,reavaliacao,interpretacao,justificativa)
        SELECT id,1,$2,ARRAY[1],'2036-03-21','','' FROM medidas`,
        [reservas[0], titular.id],
      );
      assert.deepEqual(await consultar("reavaliacoes"), { restrito: true });
      await db.query(
        `INSERT INTO movimentos_caixa(titulo,dia,valor,meio,referencia,autor)
 SELECT id,$1,10000,'pix','teste',$2 FROM titulos WHERE vencimento=$1 AND caixa=$3 LIMIT 1`,
        [data, fin.id, caixa],
      );
      await db.query(
        `WITH despesa AS (INSERT INTO titulos(caixa,fornecedor,categoria,vencimento,valor,autor)
 VALUES($1,'Teste','Material',$2,3000,$3) RETURNING id)
 INSERT INTO movimentos_caixa(titulo,dia,valor,meio,referencia,autor) SELECT id,$2,3000,'pix','teste',$3 FROM despesa`,
        [caixa, data, fin.id],
      );
      await consultar("retornos", titular, {}, 403);
      assert.equal(
        (await consultar("retornos", recepcao, { inicio: dia, fim: dia }))
          .length,
        11,
      );
      await consultar("agenda", fin, {}, 403);
      await consultar("conversao", recepcao, {}, 403);
      await consultar("caixa", recepcao, caixaFiltro, 403);
      assert.deepEqual(await consultar("caixa", fin, caixaFiltro), {
        entradas: String(Number(anterior.entradas) + 10000),
        despesas: String(Number(anterior.despesas) + 3000),
        vencimentos: String(Number(anterior.vencimentos) + 790000),
      });
      await db.query(
        "UPDATE contas SET funcoes=ARRAY['profissional','gestao','financeiro','recepcao'] WHERE id=$1",
        [titular.id],
      );
      assert.deepEqual(await consultar("faltas", titular), {
        numero: 5,
        total: 10,
      });
      assert.equal(
        (await consultar("caixa", titular, caixaFiltro)).vencimentos,
        String(Number(anterior.vencimentos) + 790000),
      );
      await titular.post("sair", {});
      await consultar("agenda", titular, {}, 401);
    },
  );
});
