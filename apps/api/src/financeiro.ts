import type { PoolClient } from "pg";
import { Conta, permite, uuid, modalidades } from "./politica";
import { hash, senha } from "./segredos";
import { fuso } from "./config";

export const rotasFinanceiro = {
  "financeiro/sessoes": [],
  "financeiro/listar": [],
  "financeiro/caixa": ["chave", "nome"],
  "financeiro/contrato": [
    "chave",
    "paciente",
    "caixa",
    "tipo",
    "inicio",
    "fim",
    "modalidades",
    "creditos",
    "valor",
    "desconto",
    "politica",
    "falta",
    "parcelas",
    "vencimento",
  ],
  "financeiro/despesa": [
    "chave",
    "caixa",
    "fornecedor",
    "categoria",
    "valor",
    "vencimento",
  ],
  "financeiro/baixa": ["chave", "alvo", "dia", "valor", "meio", "referencia"],
  "financeiro/conferir": [
    "chave",
    "caixa",
    "dia",
    "informado",
    "motivo",
    "fechar",
  ],
  "financeiro/pedir": ["chave", "alvo", "motivo"],
  "financeiro/estornar": ["chave", "alvo", "dia", "senha"],
  "financeiro/revisar": ["chave", "alvo", "motivo"],
  "financeiro/resolver": ["chave", "alvo", "contrato", "motivo"],
} as const;
export type RotaFinanceiro = keyof typeof rotasFinanceiro;
type Campos = Record<(typeof rotasFinanceiro)[RotaFinanceiro][number], string>;
const data = (s: string) =>
  /^\d{4}-\d\d-\d\d$/.test(s) &&
  s >= "1900" &&
  new Date(s).toJSON()?.slice(0, 10) === s;
const inteiro = (s: string, max = 100000000, min = 1) =>
  /^\d{1,9}$/.test(s) && Number(s) >= min && Number(s) <= max;
const texto = (s: string) => s.trim().length > 0 && s.length <= 160;
const erro = (erro: string) => ({ dados: { erro } });

async function listar(
  db: PoolClient,
  financeiro: boolean,
  gestao: boolean,
  hoje: string,
) {
  const caixas = (
    await db.query(`SELECT c.id,c.nome,
 coalesce(sum(t.sinal*t.valor),0)::text previsto,
 coalesce(sum(t.sinal*(t.valor-t.aberto)),0)::text realizado,
 coalesce(sum(t.aberto) FILTER(WHERE t.sinal=1),0)::text receber,
 coalesce(sum(t.aberto) FILTER(WHERE t.sinal=-1),0)::text pagar,
 (SELECT max(dia)::text FROM conferencias WHERE caixa=c.id AND fechado) fechado
 FROM caixas c LEFT JOIN saldos_titulo t ON t.caixa=c.id GROUP BY c.id ORDER BY c.nome`)
  ).rows;
  const conferencias = (
    await db.query(
      "SELECT caixa,dia::text,apurado,informado,motivo,fechado,autor FROM conferencias ORDER BY momento DESC",
    )
  ).rows;
  const pedidos = (
    await db.query(`SELECT p.id,p.autor,p.justificativa,m.valor,m.meio,m.referencia,m.dia::text,t.caixa,t.sinal
 FROM pedidos_estorno p JOIN movimentos_caixa m ON m.id=p.original JOIN saldos_titulo t ON t.id=m.titulo
 WHERE NOT EXISTS(SELECT 1 FROM movimentos_caixa WHERE original=m.id)`)
  ).rows;
  const revisoes = (
    await db.query(`SELECT m.id,m.valor,m.justificativa,m.aprovador,m.dia::text,r.parecer,r.autor
 FROM movimentos_caixa m LEFT JOIN revisoes_estorno r ON r.movimento=m.id WHERE revisao_pendente`)
  ).rows;
  const resumo = {
    caixas,
    conferencias,
    pedidos,
    revisoes,
    hoje,
    gestao,
    financeiro,
  };
  if (!financeiro) return { dados: resumo };
  const pacientes = (
    await db.query(
      "SELECT p.id,d.nome FROM pacientes p JOIN cadastros d ON p.id=d.id ORDER BY nome",
    )
  ).rows;
  const contratos = (
    await db.query(
      `SELECT id,paciente,tipo,modalidades,inicio::text,fim::text,creditos,saldo,valor,desconto,politica,cobrar_falta,autor FROM saldos_sessao ORDER BY criado DESC`,
    )
  ).rows;
  const pendencias = (
    await db.query(
      "SELECT reserva,paciente,nome,modalidade,evento,motivo,(inicio AT TIME ZONE $1)::date::text dia FROM pendencias_sessao ORDER BY inicio",
      [fuso()],
    )
  ).rows;
  const sessoes = (
    await db.query(
      "SELECT reserva,contrato,unidades,motivo,autor FROM movimentos_sessao ORDER BY momento DESC",
    )
  ).rows;
  const titulos = (
    await db.query(
      `SELECT t.id,t.caixa,t.contrato,t.parcela,t.fornecedor,t.categoria,t.vencimento::text,t.valor,t.aberto,t.sinal,c.paciente,
 CASE WHEN t.aberto=0 THEN 'Quitado' WHEN t.estornado THEN 'Estornado' WHEN t.aberto<t.valor THEN 'Parcial' WHEN t.vencimento<$1 THEN 'Vencido' ELSE 'A vencer' END estado
 FROM saldos_titulo t LEFT JOIN contratos c ON c.id=t.contrato ORDER BY vencimento`,
      [hoje],
    )
  ).rows;
  const movimentos = (
    await db.query(`SELECT m.id,m.titulo,m.dia::text,m.valor,m.meio,m.referencia,m.original,m.justificativa,m.autor,m.aprovador,
 EXISTS(SELECT 1 FROM pedidos_estorno WHERE original=m.id) pedido FROM movimentos_caixa m ORDER BY momento DESC`)
  ).rows;
  return {
    dados: {
      ...resumo,
      pacientes,
      contratos,
      pendencias,
      sessoes,
      titulos,
      movimentos,
    },
  };
}

async function contratar(db: PoolClient, b: Campos, autor: string) {
  const cobertura = b.modalidades.split(",");
  if (
    !["avulso", "pacote", "mensalidade"].includes(b.tipo) ||
    !data(b.inicio) ||
    !data(b.fim) ||
    b.inicio > b.fim ||
    !inteiro(b.creditos, 365) ||
    (b.tipo === "avulso" && Number(b.creditos) !== 1) ||
    !inteiro(b.politica, 9999) ||
    !["sim", "nao"].includes(b.falta) ||
    !inteiro(b.desconto, 100000000, 0) ||
    Number(b.desconto) + Number(b.valor) > 100000000 ||
    !inteiro(b.parcelas, 60) ||
    Number(b.parcelas) > Number(b.valor) ||
    cobertura.some((m) => !modalidades.includes(m)) ||
    new Set(cobertura).size !== cobertura.length
  )
    return;
  if (
    !(await db.query("SELECT 1 FROM pacientes WHERE id=$1", [b.paciente]))
      .rowCount
  )
    return;
  await db.query("SELECT pg_advisory_xact_lock(hashtextextended($1,10))", [
    b.paciente,
  ]);
  await db.query("SELECT pg_advisory_xact_lock(10,$1)", [b.politica]);
  if (
    (
      await db.query(
        "SELECT 1 FROM contratos WHERE politica=$1 AND cobrar_falta<>$2",
        [b.politica, b.falta === "sim"],
      )
    ).rowCount
  )
    return;
  const {
    rows: [{ id }],
  } = await db.query(
    `INSERT INTO contratos(paciente,tipo,inicio,fim,modalidades,creditos,valor,desconto,politica,cobrar_falta,autor)
 VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) RETURNING id`,
    [
      b.paciente,
      b.tipo,
      b.inicio,
      b.fim,
      cobertura,
      b.creditos,
      b.valor,
      b.desconto,
      b.politica,
      b.falta === "sim",
      autor,
    ],
  );
  await db.query(
    `INSERT INTO titulos(caixa,contrato,parcela,vencimento,valor,autor)
 SELECT $1,$2,n,($3::date+make_interval(months=>n-1))::date,$4::int/$5::int+CASE WHEN n<=$4::int%$5::int THEN 1 ELSE 0 END,$6
 FROM generate_series(1,$5::int) n`,
    [b.caixa, id, b.vencimento, b.valor, b.parcelas, autor],
  );
  return id;
}

async function resolver(db: PoolClient, b: Campos, autor: string) {
  if (!texto(b.motivo)) return;
  const {
    rows: [e],
  } = await db.query(
    "SELECT paciente FROM pendencias_sessao WHERE reserva=$1",
    [b.alvo],
  );
  if (!e) return;
  await db.query("SELECT pg_advisory_xact_lock(hashtextextended($1,10))", [
    e.paciente,
  ]);
  const r = await db.query(
    `INSERT INTO movimentos_sessao(reserva,contrato,unidades,motivo,autor)
 SELECT e.reserva,c.id,CASE WHEN e.evento='falta' AND NOT c.cobrar_falta THEN 0 ELSE -1 END,$3,$4
 FROM pendencias_sessao e JOIN saldos_sessao c ON c.paciente=e.paciente
 WHERE e.reserva=$1 AND c.id=$2 AND e.modalidade=ANY(c.modalidades)
 AND (e.inicio AT TIME ZONE $5)::date BETWEEN c.inicio AND c.fim
 AND (c.saldo>0 OR (e.evento='falta' AND NOT c.cobrar_falta))
 AND NOT EXISTS(SELECT 1 FROM movimentos_sessao WHERE reserva=e.reposicao AND unidades=-1)
 AND NOT EXISTS(SELECT 1 FROM pendencias_sessao WHERE reserva=e.reposicao)
 RETURNING reserva`,
    [b.alvo, b.contrato, b.motivo.trim(), autor, fuso()],
  );
  if (r.rowCount)
    await db.query(
      `INSERT INTO movimentos_sessao(reserva,contrato,unidades,motivo,autor)
 SELECT e.reserva,m.contrato,0,'Reposição coberta',$2 FROM pendencias_sessao e
 JOIN movimentos_sessao m ON m.reserva=e.reposicao WHERE m.reserva=$1 AND m.unidades=-1`,
      [b.alvo, autor],
    );
  return r.rows[0]?.reserva;
}

async function lancar(
  db: PoolClient,
  rota: RotaFinanceiro,
  b: Campos,
  autor: Conta,
  hoje: string,
) {
  const id = autor.id;
  if (rota === "financeiro/caixa") {
    if (!texto(b.nome)) return;
    return (
      await db.query(
        "INSERT INTO caixas(nome,autor) VALUES($1,$2) ON CONFLICT DO NOTHING RETURNING id",
        [b.nome.trim(), id],
      )
    ).rows[0]?.id;
  }
  if (rota === "financeiro/resolver") return resolver(db, b, id);
  if (rota === "financeiro/revisar") {
    if (!texto(b.motivo)) return;
    return (
      await db.query(
        `INSERT INTO revisoes_estorno(movimento,autor,parecer)
 SELECT id,$2,$3 FROM movimentos_caixa WHERE id=$1 AND revisao_pendente ON CONFLICT DO NOTHING RETURNING movimento`,
        [b.alvo, id, b.motivo.trim()],
      )
    ).rows[0]?.movimento;
  }
  if (rota === "financeiro/pedir") {
    if (!texto(b.motivo)) return;
    return (
      await db.query(
        `INSERT INTO pedidos_estorno(original,autor,justificativa)
 SELECT id,$2,$3 FROM movimentos_caixa WHERE id=$1 AND original IS NULL ON CONFLICT DO NOTHING RETURNING id`,
        [b.alvo, id, b.motivo.trim()],
      )
    ).rows[0]?.id;
  }
  const baixa = rota === "financeiro/baixa";
  const estorno = rota === "financeiro/estornar";
  const caixa = baixa
    ? "SELECT caixa FROM titulos WHERE id=$1"
    : estorno
      ? "SELECT t.caixa FROM pedidos_estorno p JOIN movimentos_caixa m ON m.id=p.original JOIN titulos t ON t.id=m.titulo WHERE p.id=$1"
      : "SELECT id caixa FROM caixas WHERE id=$1";
  const {
    rows: [conta],
  } = await db.query(caixa, [b.caixa ?? b.alvo]);
  if (!conta) return;
  await db.query("SELECT pg_advisory_xact_lock(hashtextextended($1,11))", [
    conta.caixa,
  ]);
  const dia = b.dia ?? b.vencimento;
  if (!data(dia) || (b.dia && dia > hoje)) return;
  if (
    (
      await db.query(
        "SELECT 1 FROM conferencias WHERE caixa=$1 AND fechado AND dia >= $2",
        [conta.caixa, dia],
      )
    ).rowCount
  )
    return;
  if (rota === "financeiro/conferir") {
    if (!/^-?\d{1,14}$/.test(b.informado) || !["sim", "nao"].includes(b.fechar))
      return;
    const {
      rows: [{ apurado }],
    } = await db.query(
      `SELECT coalesce(sum(t.sinal*m.valor),0) apurado FROM movimentos_caixa m JOIN saldos_titulo t ON t.id=m.titulo WHERE t.caixa=$1 AND m.dia<=$2`,
      [conta.caixa, dia],
    );
    if (BigInt(apurado) !== BigInt(b.informado) && !texto(b.motivo)) return;
    return (
      await db.query(
        "INSERT INTO conferencias(caixa,dia,apurado,informado,motivo,fechado,autor) VALUES($1,$2,$3,$4,$5,$6,$7) RETURNING id",
        [
          conta.caixa,
          dia,
          apurado,
          b.informado,
          b.motivo.trim(),
          b.fechar === "sim",
          id,
        ],
      )
    ).rows[0].id;
  }
  if (estorno) {
    const {
      rows: [pedido],
    } = await db.query(
      `SELECT p.autor,m.id,m.titulo,m.valor,m.meio,m.referencia,p.justificativa,
 (SELECT count(*)=1 FROM contas WHERE ativa AND 'gestao'=ANY(funcoes)) unica
 FROM pedidos_estorno p JOIN movimentos_caixa m ON m.id=p.original WHERE p.id=$1 AND m.dia<=$2 AND NOT EXISTS(SELECT 1 FROM movimentos_caixa WHERE original=m.id)`,
      [b.alvo, dia],
    );
    if (!pedido) return;
    if (pedido.unica) {
      if (!autor.senha?.includes(":") || !(await senha(b.senha, autor.senha)))
        return;
    } else if (pedido.autor === id || b.senha) return;
    return (
      await db.query(
        `INSERT INTO movimentos_caixa(titulo,dia,valor,meio,referencia,autor,original,justificativa,aprovador,revisao_pendente)
 VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) RETURNING id`,
        [
          pedido.titulo,
          dia,
          -pedido.valor,
          pedido.meio,
          pedido.referencia,
          pedido.autor,
          pedido.id,
          pedido.justificativa,
          id,
          pedido.unica,
        ],
      )
    ).rows[0].id;
  }
  if (!inteiro(b.valor)) return;
  if (baixa) {
    if (
      !["Pix", "Cartão", "Dinheiro", "Transferência"].includes(b.meio) ||
      !texto(b.referencia)
    )
      return;
    return (
      await db.query(
        `INSERT INTO movimentos_caixa(titulo,dia,valor,meio,referencia,autor)
 SELECT id,$2,$3,$4,$5,$6 FROM saldos_titulo WHERE id=$1 AND aberto >= $3::int RETURNING id`,
        [b.alvo, dia, b.valor, b.meio, b.referencia.trim(), id],
      )
    ).rows[0]?.id;
  }
  if (rota === "financeiro/contrato") return contratar(db, b, id);
  if (!texto(b.fornecedor) || !texto(b.categoria)) return;
  return (
    await db.query(
      "INSERT INTO titulos(caixa,fornecedor,categoria,vencimento,valor,autor) VALUES($1,$2,$3,$4,$5,$6) RETURNING id",
      [b.caixa, b.fornecedor.trim(), b.categoria.trim(), dia, b.valor, id],
    )
  ).rows[0].id;
}

export async function financeiro(
  db: PoolClient,
  autor: Conta,
  rota: RotaFinanceiro,
  b: Campos,
) {
  if (rota === "financeiro/sessoes") {
    if (!(await permite(db, autor, "sessoes.ler"))) return;
    return {
      dados: {
        saldos: (
          await db.query(`SELECT c.paciente,d.nome,c.modalidades,c.saldo,c.inicio::text,c.fim::text
 FROM saldos_sessao c JOIN cadastros d ON d.id=c.paciente ORDER BY d.nome,c.fim`)
        ).rows,
      },
    };
  }
  const gestao = await permite(db, autor, "aprovar");
  const fin = await permite(db, autor, "caixa.ler");
  if (!fin && !gestao) return;
  const hoje = (
    await db.query("SELECT (now() AT TIME ZONE $1)::date::text hoje", [fuso()])
  ).rows[0].hoje;
  if (rota === "financeiro/listar") return listar(db, fin, gestao, hoje);
  const aprovar =
    rota === "financeiro/estornar" || rota === "financeiro/revisar";
  const fechar = rota === "financeiro/conferir" && b.fechar === "sim";
  if (aprovar || fechar ? !gestao : !fin) return;
  if (
    (["chave", "alvo", "caixa", "paciente", "contrato"] as const).some(
      (k) => k in b && !uuid.test(b[k]),
    )
  )
    return erro("Identificador inválido.");
  const resumo = hash(
    JSON.stringify([
      rota,
      Object.entries(b)
        .filter(([k]) => k !== "senha")
        .sort(),
    ]),
  );
  await db.query("SELECT pg_advisory_xact_lock(hashtextextended($1,12))", [
    autor.id + b.chave,
  ]);
  const {
    rows: [anterior],
  } = await db.query(
    "SELECT resumo,resultado FROM operacoes_financeiras WHERE autor=$1 AND chave=$2",
    [autor.id, b.chave],
  );
  if (anterior)
    return anterior.resumo === resumo
      ? { dados: { id: anterior.resultado } }
      : erro("Chave já usada com outros dados.");
  const id = await lancar(db, rota, b, autor, hoje);
  if (!id)
    return erro(
      "Confira os dados, o saldo, a vigência e o fechamento da conta.",
    );
  await db.query(
    "INSERT INTO operacoes_financeiras(autor,chave,resumo,resultado) VALUES($1,$2,$3,$4)",
    [autor.id, b.chave, resumo, id],
  );
  return { dados: { id } };
}
