import { test } from "node:test";
import assert from "node:assert/strict";
import { Pool } from "pg";
import { createApp } from "../apps/api/src/app";
import { config } from "../apps/api/src/config";
import { gerar, hash, operacional } from "../apps/api/src/segredos";
import { simulacao } from "../apps/api/src/assinatura-teste";

test("Prontuário privado, revisão, conclusão única e cópia autorizada", async (t) => {
  const app = await createApp(true);
  const db = new Pool(config(true).database);
  const api = new Pool(operacional(true).database);
  t.after(async () => {
    await app.close();
    await db.end();
    await api.end();
  });
  await app.listen(0, "127.0.0.1");
  const url = (await app.getUrl()) + "/api/acesso/";
  async function conta(funcao = "profissional") {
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
      const res = await fetch(url + rota, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Essencial": "1",
          Origin: "http://127.0.0.1:5173",
          Cookie: "__Host-essencial=" + token,
        },
        body: JSON.stringify(body),
      });
      assert.equal(res.headers.get("cache-control"), "no-store");
      if (!status) return res.status;
      assert.equal(res.status, status, rota);
      return res.json();
    }
    return { id, post };
  }
  const ana = await conta(),
    bia = await conta(),
    recepcao = await conta("recepcao");
  const nome = gerar().slice(0, 8);
  async function paciente(pro: string) {
    const {
      rows: [{ id }],
    } = await db.query(
      "INSERT INTO cadastros(nome,busca,telefone,origem,horario,responsavel,acao,retorno,contato,telefone_contato,representante,representacao,aviso,divulgacao) VALUES($1,$1,'','','',$2,'',current_date,'','','','','','') RETURNING id",
      [nome, recepcao.id],
    );
    await db.query("INSERT INTO pacientes VALUES($1)", [id]);
    await db.query("INSERT INTO habilitacoes VALUES($1,'pilates')", [pro]);
    await db.query("INSERT INTO vinculos VALUES($1,'pilates',$2)", [pro, id]);
    return id;
  }
  const primeiro = await paciente(ana.id),
    segundo = await paciente(bia.id);
  const {
    rows: [{ id: reserva }],
  } = await db.query(
    `WITH sala AS (INSERT INTO recursos(tipo,nome,capacidade) VALUES('sala',$1,1) RETURNING id),
 servico AS (INSERT INTO servicos(nome,modalidade,duracao,preparo,capacidade) VALUES($1,'pilates',50,0,1) RETURNING id),
 serie AS (INSERT INTO series(paciente,servico,profissional,sala,inicio,termino,dias,horario,frequencia)
 SELECT $2,servico.id,$3,sala.id,current_date,current_date,'1','10:00',1 FROM sala,servico RETURNING *),
 turma AS (INSERT INTO ocorrencias(servico,profissional,sala,periodo,capacidade)
 SELECT servico,profissional,sala,tstzrange(now(),now()+interval '50 minutes'),1 FROM serie RETURNING *)
 INSERT INTO reservas(serie,ocorrencia,paciente,periodo,estado) SELECT serie.id,turma.id,serie.paciente,turma.periodo,'chegada' FROM serie,turma RETURNING id`,
    [nome, primeiro, ana.id],
  );
  const alvo = { paciente: primeiro, reserva };
  const ficha = {
    ...alvo,
    versao: "0",
    plano: "Pilates",
    objetivos: "Equilíbrio",
    atendimento: "Exercício",
    evolucao: "Marcador privado",
    intercorrencias: "Nenhuma",
  };
  const ler = () => ana.post("prontuario/historico", { paciente: primeiro });
  await recepcao.post("prontuario/historico", { paciente: primeiro }, 403);
  await bia.post("prontuario/copia", { paciente: primeiro }, 403);
  await bia.post("prontuario/rascunho", { ...ficha, paciente: segundo }, 403);
  const edicoes = await Promise.all(
    [1, 2].map(() => ana.post("prontuario/rascunho", ficha, 0)),
  );
  assert.deepEqual(edicoes.sort(), [200, 409]);
  assert.equal((await ler()).sessoes[0].evolucao, ficha.evolucao);
  await ana.post("prontuario/rascunho", ficha, 409);
  await db.query("INSERT INTO vinculos VALUES($1,'pilates',$2)", [
    bia.id,
    primeiro,
  ]);
  assert.deepEqual(
    (await bia.post("prontuario/historico", { paciente: primeiro })).sessoes,
    [],
  );
  assert.deepEqual(
    (await ana.post("prontuario/copia", { paciente: primeiro })).sessoes,
    [],
  );
  await ana.post("prontuario/revisar", { ...alvo, versao: "1" });
  await ana.post("prontuario/rascunho", { ...ficha, versao: "1" });
  const versao = { ...alvo, versao: "2" };
  const concluir = { ...versao, assinatura: simulacao };
  await ana.post("prontuario/concluir", concluir, 403);
  await ana.post("prontuario/revisar", versao);
  const anterior = process.env.ESSENCIAL_ASSINATURA;
  t.after(() => {
    if (anterior === undefined) delete process.env.ESSENCIAL_ASSINATURA;
    else process.env.ESSENCIAL_ASSINATURA = anterior;
  });
  delete process.env.ESSENCIAL_ASSINATURA;
  await ana.post("prontuario/concluir", concluir, 403);
  process.env.ESSENCIAL_ASSINATURA = "simulacao";
  const resultados = await Promise.all(
    [1, 2].map(() => ana.post("prontuario/concluir", concluir, 0)),
  );
  assert.deepEqual(resultados.sort(), [200, 409]);
  await ana.post("prontuario/rascunho", { ...ficha, versao: "1" }, 409);
  const original = (await ler()).sessoes[0];
  assert.equal(original.autor, ana.id);
  assert.match(original.assinatura, /sem validade jurídica/);
  const adendo = {
    ...alvo,
    justificativa: "Correção",
    complemento: "Informação adicional",
    assinatura: simulacao,
  };
  await bia.post("prontuario/adendo", { ...adendo, justificativa: " " }, 403);
  await bia.post("prontuario/adendo", adendo);
  await bia.post("prontuario/adendo", adendo, 409);
  const copia = await ana.post("prontuario/copia", { paciente: primeiro });
  assert.deepEqual(copia, {
    paciente: (await ler()).paciente,
    sessoes: (await ler()).sessoes,
  });
  const [final] = copia.sessoes;
  assert.equal(final.adendos.length, 1);
  assert.equal(final.adendos[0].autor, bia.id);
  assert.deepEqual({ ...final, adendos: [] }, original);
  assert.equal(
    (await db.query("SELECT * FROM conclusoes WHERE reserva=$1", [reserva]))
      .rowCount,
    1,
  );
  await assert.rejects(
    api.query("UPDATE fichas SET evolucao='' WHERE reserva=$1", [reserva]),
    { code: "42501" },
  );
  const eventos = await db.query(
    "SELECT resultado,detalhe FROM auditoria WHERE alvo=$1 AND acao='prontuario/copia'",
    [primeiro],
  );
  assert.ok(eventos.rows.some((e) => e.resultado === "recusado"));
  assert.ok(eventos.rows.some((e) => e.resultado === "permitido"));
  assert.doesNotMatch(JSON.stringify(eventos.rows), /Marcador privado/);
  {
    const { rows } = await db.query(
      `WITH novas AS (
 INSERT INTO ocorrencias(servico,profissional,sala,periodo,capacidade)
 SELECT servico,profissional,sala, tstzrange(lower(periodo)+n*interval '1 day',upper(periodo)+n*interval '1 day'),1
 FROM ocorrencias CROSS JOIN generate_series(1,4) n WHERE id=(SELECT ocorrencia FROM reservas WHERE id=$1) RETURNING *)
 INSERT INTO reservas(serie,ocorrencia,paciente,periodo,estado)
 SELECT r.serie,n.id,r.paciente,n.periodo,CASE WHEN lower(n.periodo)>now()+interval '3 days' THEN 'falta' ELSE 'chegada' END
 FROM novas n CROSS JOIN reservas r WHERE r.id=$1 RETURNING id,estado,periodo`,
      [reserva],
    );
    rows.sort((a, b) => a.periodo.localeCompare(b.periodo));
    const [segunda, terceira, quarta, falta] = rows.map((r) => r.id);
    assert.equal(rows[3].estado, "falta");
    const filtro = { paciente: primeiro, modalidade: "pilates" };
    const dados = {
      ...filtro,
      reserva,
      instrumento: "d1",
      objetivo: "Equilíbrio",
      contexto: "Em pé",
      resposta: "7",
      segunda: "",
      meta: "3",
      reavaliacao: "2027-01-05",
      interpretacao: "Observação privada",
    };
    const registrar = "avaliacao/registrar";
    const historico = "avaliacao/historico";
    await recepcao.post(historico, filtro, 403);
    await ana.post(historico, { ...filtro, paciente: segundo }, 403);
    await ana.post(historico, { ...filtro, modalidade: "acupuntura" }, 403);
    await ana.post(registrar, { ...dados, modalidade: "acupuntura" }, 403);
    await ana.post(registrar, { ...dados, paciente: segundo }, 403);
    await ana.post(registrar, { ...dados, reserva: falta }, 403);
    await ana.post(registrar, { ...dados, resposta: "11" }, 400);
    await ana.post(registrar, { ...dados, resposta: "1.1" }, 400);
    await ana.post(registrar, { ...dados, resposta: "0;alert()" }, 400);
    await ana.post(
      registrar,
      { ...dados, instrumento: "c1", resposta: "" },
      400,
    );
    await ana.post(registrar, dados);
    await ana.post(registrar, dados, 409);
    await ana.post(registrar, { ...dados, reserva: segunda, resposta: "4" });
    await ana.post(registrar, { ...dados, reserva: terceira, resposta: "" });
    const ultima = await ana.post(registrar, {
      ...dados,
      reserva: quarta,
      resposta: "5",
    });
    const medidas = ultima.series[0].medidas;
    assert.equal(medidas.length, 4);
    assert.deepEqual(
      medidas.map((m: { desdeInicio: number; desdeAnterior: number }) => [
        m.desdeInicio,
        m.desdeAnterior,
      ]),
      [
        [null, null],
        [-3, -3],
        [null, null],
        [-2, 1],
      ],
    );
    assert.equal(medidas[2].leituras[0].resultado, null);
    assert.equal(medidas[3].leituras[0].meta, 3);
    assert.equal(medidas[3].leituras[0].reavaliacao, dados.reavaliacao);
    await ana.post(registrar, { ...dados, instrumento: "c1", resposta: "0" });
    await ana.post(registrar, {
      ...dados,
      instrumento: "c1",
      reserva: segunda,
      resposta: "2",
    });
    await ana.post(registrar, {
      ...dados,
      instrumento: "d2",
      resposta: "4",
      segunda: "5",
    });
    await ana.post(registrar, { ...dados, contexto: "Sentada" });
    const { series } = await ana.post(historico, filtro);
    assert.equal(series.length, 4);
    const inversa = series.find(
      (s: { instrumento: { id: string } }) => s.instrumento.id === "c1",
    );
    assert.equal(inversa.instrumento.direcao, "maior");
    assert.equal(inversa.medidas[0].leituras[0].resultado, 0);
    assert.equal(inversa.medidas[1].desdeInicio, 2);
    const nova = series.find(
      (s: { instrumento: { id: string } }) => s.instrumento.id === "d2",
    );
    assert.equal(nova.medidas[0].leituras[0].resultado, 4.5);
    assert.equal(nova.medidas[0].desdeInicio, null);
    const complemento = {
      ...filtro,
      reserva: quarta,
      avaliacao: ultima.id,
      revisao: "1",
      resposta: "6",
      segunda: "",
      meta: "",
      reavaliacao: "",
      interpretacao: "",
      justificativa: "Correção",
    };
    const corrigida = await bia.post("avaliacao/adendo", complemento);
    await bia.post("avaliacao/adendo", complemento, 409);
    const final = corrigida.series
      .find(
        (s: { contexto: string; instrumento: { id: string } }) =>
          s.contexto === "Em pé" && s.instrumento.id === "d1",
      )
      .medidas.at(-1);
    assert.deepEqual(final.leituras[0], medidas[3].leituras[0]);
    assert.equal(final.leituras[1].autor, bia.id);
    assert.equal(final.desdeAnterior, 2);
    assert.equal(final.leituras[0].resultado, 5);
    assert.deepEqual(final.leituras[0].respostas, [5]);
    assert.equal(final.leituras[1].resultado, 6);
    assert.equal(final.leituras[1].justificativa, "Correção");
    const auditoria = await db.query(
      "SELECT detalhe FROM auditoria WHERE acao LIKE 'avaliacao/%' AND autor=$1",
      [ana.id],
    );
    assert.doesNotMatch(
      JSON.stringify(auditoria.rows),
      /Observação privada|Equilíbrio/,
    );
    await assert.rejects(api.query("UPDATE leituras SET resultado=0"), {
      code: "42501",
    });
  }
  const agenda = await recepcao.post("agenda/listar", {
    data: new Date().toLocaleDateString("sv-SE", {
      timeZone: config(true).timezone,
    }),
    visao: "semana",
    profissional: "",
    sala: "",
    modalidade: "",
  });
  assert.equal(
    agenda.reservas.find((r: { id: string }) => r.id === reserva).estado,
    "realizada",
  );
  assert.doesNotMatch(
    JSON.stringify(agenda),
    /Marcador privado|evolucao|assinatura/,
  );
});
