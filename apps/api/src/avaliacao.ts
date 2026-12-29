import type { PoolClient } from "pg";
import { Conta, permite, uuid } from "./politica";

const alvo = ["paciente", "modalidade"];
const campos = [
  ...alvo,
  "reserva",
  "resposta",
  "segunda",
  "meta",
  "reavaliacao",
  "interpretacao",
];
export const rotasAvaliacao = {
  "avaliacao/historico": alvo,
  "avaliacao/coleta": [
    ...campos,
    "instrumento",
    "objetivo",
    "contexto",
    "coleta",
  ],
  "avaliacao/registrar": [...campos, "instrumento", "objetivo", "contexto"],
  "avaliacao/adendo": [...campos, "avaliacao", "revisao", "justificativa"],
};
export type RotaAvaliacao = keyof typeof rotasAvaliacao;
type Dados = Record<
  | "paciente"
  | "modalidade"
  | "reserva"
  | "coleta"
  | "resposta"
  | "segunda"
  | "meta"
  | "reavaliacao"
  | "interpretacao"
  | "instrumento"
  | "objetivo"
  | "contexto"
  | "avaliacao"
  | "revisao"
  | "justificativa",
  string
>;
type Instrumento = {
  id: string;
  minimo: number;
  maximo: number;
  precisao: number;
  formula: string;
  ausencia: string;
};
type Leitura = { resultado: number | null; revisao: number };
type Serie = {
  instrumento: Instrumento;
  objetivo: string;
  contexto: string;
  coleta: string;
  medidas: {
    id: string;
    reserva: string;
    inicio: string;
    leituras: Leitura[];
    desdeInicio: number | null;
    desdeAnterior: number | null;
  }[];
};

async function historico(db: PoolClient, paciente: string, modalidade: string) {
  const { rows: instrumentos } = await db.query<Instrumento>(
    "SELECT * FROM instrumentos WHERE aprovacao='Ensaio fictício' ORDER BY id",
  );
  const { rows } = await db.query(
    `SELECT a.*,lower(r.periodo) inicio,
 (SELECT json_agg(l ORDER BY l.revisao) FROM leituras l WHERE l.avaliacao=a.id) leituras
 FROM avaliacoes a JOIN instrumentos i ON i.id=a.instrumento AND i.aprovacao='Ensaio fictício'
 JOIN reservas r ON r.id=a.reserva
 JOIN ocorrencias o ON o.id=r.ocorrencia JOIN servicos s ON s.id=o.servico
 WHERE r.paciente=$1 AND s.modalidade=$2 ORDER BY inicio,a.id`,
    [paciente, modalidade],
  );
  const series = new Map<string, Serie>();
  const pares = new Map<
    string,
    {
      reserva: string;
      inicio: string;
      instrumento: Instrumento;
      objetivo: string;
      contexto: string;
      antes: number | null;
      depois: number | null;
      diferenca: number | null;
    }
  >();
  for (const item of rows) {
    const { id, reserva, inicio, leituras, objetivo, contexto } = item;
    const chave = JSON.stringify([
      item.instrumento,
      objetivo,
      contexto,
      item.coleta,
    ]);
    const instrumento = instrumentos.find((i) => i.id === item.instrumento);
    if (!instrumento) continue;
    if (item.coleta === "antes" || item.coleta === "depois") {
      const chavePar = JSON.stringify([
        reserva,
        item.instrumento,
        objetivo,
        contexto,
      ]);
      const par = pares.get(chavePar) ?? {
        reserva,
        inicio,
        instrumento,
        objetivo,
        contexto,
        antes: null,
        depois: null,
        diferenca: null,
      };
      par[item.coleta as "antes" | "depois"] = leituras.at(-1).resultado;
      if (par.antes !== null && par.depois !== null)
        par.diferenca = Number(
          (par.depois - par.antes).toFixed(instrumento.precisao),
        );
      pares.set(chavePar, par);
    }
    const serie: Serie = series.get(chave) ?? {
      instrumento,
      coleta: item.coleta,
      objetivo,
      contexto,
      medidas: [],
    };
    serie.medidas.push({
      id,
      reserva,
      inicio,
      leituras,
      desdeInicio: null,
      desdeAnterior: null,
    });
    series.set(chave, serie);
  }
  for (const serie of series.values()) {
    let inicial: number | undefined, anterior: number | undefined;
    for (const medida of serie.medidas) {
      const valor = medida.leituras.at(-1)!.resultado;
      if (valor === null) continue;
      const diferenca = (base: number) =>
        Number((valor - base).toFixed(serie.instrumento.precisao));
      if (inicial !== undefined) medida.desdeInicio = diferenca(inicial);
      if (anterior !== undefined) medida.desdeAnterior = diferenca(anterior);
      inicial ??= valor;
      anterior = valor;
    }
  }
  return {
    instrumentos,
    series: [...series.values()],
    intrassessao: [...pares.values()],
  };
}

function numero(texto: string, i: Instrumento) {
  if (!texto) return null;
  const valor = Number(texto);
  if (
    !/^\d+(\.\d+)?$/.test(texto) ||
    (texto.split(".")[1]?.length ?? 0) > i.precisao ||
    valor < i.minimo ||
    valor > i.maximo
  )
    return NaN;
  return valor;
}
function calcular(i: Instrumento, b: Dados) {
  const meta = numero(b.meta, i);
  const respostas = [numero(b.resposta, i)];
  if (i.formula === "media") respostas.push(numero(b.segunda, i));
  else if (i.formula !== "identidade" || b.segunda) return;
  if ([meta, ...respostas].some(Number.isNaN)) return;
  const ausente = respostas.includes(null);
  if (ausente && i.ausencia === "obrigatoria") return;
  const resultado = ausente
    ? null
    : Number(
        (
          respostas.reduce<number>((s, v) => s + v!, 0) / respostas.length
        ).toFixed(i.precisao),
      );
  return { meta, respostas, resultado };
}

export async function avaliacao(
  db: PoolClient,
  autor: Conta,
  rota: RotaAvaliacao,
  b: Dados,
) {
  const leitura = rota === "avaliacao/historico";
  const { paciente, modalidade, reserva } = b;
  if (
    !(await permite(
      db,
      autor,
      leitura ? "avaliacao.ler" : "avaliacao.editar",
      paciente,
      modalidade,
    ))
  )
    return;
  if (leitura) return { dados: await historico(db, paciente, modalidade) };
  if (!(await permite(db, autor, "avaliacao.ler", paciente, modalidade)))
    return;
  if (!uuid.test(reserva) || Object.values(b).some((v) => v.includes("\0")))
    return;
  const adendo = rota === "avaliacao/adendo";
  const coleta = rota === "avaliacao/coleta";
  if (
    coleta &&
    (modalidade !== "acupuntura" || !["antes", "depois"].includes(b.coleta))
  )
    return;
  if (!coleta && !adendo && modalidade === "acupuntura") return;
  const { rowCount } = await db.query(
    `SELECT 1 FROM reservas r JOIN ocorrencias o ON o.id=r.ocorrencia
 JOIN servicos s ON s.id=o.servico WHERE r.id=$1 AND r.paciente=$2 AND s.modalidade=$3
 AND r.estado='chegada' AND (o.profissional=$4 OR $5) FOR UPDATE OF r`,
    [reserva, paciente, modalidade, autor.id, adendo],
  );
  if (!rowCount) return;
  let id = b.avaliacao,
    revisao = 1,
    instrumento = b.instrumento;
  const conflito = { dados: { erro: "Conflito de versão" } };
  if (adendo) {
    if (!uuid.test(id) || !b.justificativa.trim()) return;
    const {
      rows: [atual],
    } = await db.query(
      "SELECT a.instrumento,max(l.revisao) revisao FROM avaliacoes a JOIN leituras l ON l.avaliacao=a.id WHERE a.id=$1 AND a.reserva=$2 GROUP BY a.instrumento",
      [id, reserva],
    );
    if (!atual) return;
    if (String(atual.revisao) !== b.revisao) return conflito;
    instrumento = atual.instrumento;
    revisao = atual.revisao + 1;
  } else if (!b.objetivo.trim() || !b.contexto.trim()) return;
  const {
    rows: [i],
  } = await db.query<Instrumento>(
    "SELECT * FROM instrumentos WHERE id=$1 AND aprovacao='Ensaio fictício'",
    [instrumento],
  );
  if (!i) return;
  const calculo = calcular(i, b);
  if (
    !calculo ||
    (b.reavaliacao &&
      (!/^[1-9]\d{3}-\d\d-\d\d$/.test(b.reavaliacao) ||
        new Date(b.reavaliacao).toJSON()?.slice(0, 10) !== b.reavaliacao))
  )
    return {
      dados: {
        erro: "Confira a faixa, a precisão, as respostas obrigatórias e a data.",
      },
    };
  if (!adendo) {
    const {
      rows: [nova],
    } = await db.query(
      "INSERT INTO avaliacoes(reserva,instrumento,objetivo,contexto,coleta) VALUES($1,$2,$3,$4,$5) ON CONFLICT DO NOTHING RETURNING id",
      [
        reserva,
        instrumento,
        b.objetivo.trim(),
        b.contexto.trim(),
        coleta ? b.coleta : "sessao",
      ],
    );
    if (!nova) return conflito;
    id = nova.id;
  }
  await db.query(
    "INSERT INTO leituras(avaliacao,revisao,autor,respostas,resultado,meta,reavaliacao,interpretacao,justificativa) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9)",
    [
      id,
      revisao,
      autor.id,
      calculo.respostas,
      calculo.resultado,
      calculo.meta,
      b.reavaliacao || null,
      b.interpretacao.trim(),
      b.justificativa?.trim() ?? "",
    ],
  );
  return {
    dados: {
      id,
      revisao,
      resultado: calculo.resultado,
      ...(await historico(db, paciente, modalidade)),
    },
  };
}
