import type { PoolClient } from "pg";
import { uuid } from "./politica";

export const camposFisio = [
  "anterior",
  "tipo",
  "profissional",
  "crefito",
  "historia",
  "exame",
  "complementares",
  "diagnostico",
  "prognostico",
  "plano",
  "atendimento",
  "evolucao",
  "intercorrencias",
  "motivo",
  "alta",
  "metas",
] as const;
type Entrada = Record<(typeof camposFisio)[number], string>;
const identidade = ["atividade", "regiao", "lado", "unidade"] as const;
const camposMeta = [
  ...identidade,
  "inicial",
  "meta",
  "prazo",
  "valor",
] as const;
type Meta = Record<(typeof camposMeta)[number], string>;
const numero = (s: string) => /^-?\d{1,9}(\.\d{1,6})?$/.test(s);
function data(s: string) {
  return (
    /^[1-9]\d{3}-\d\d-\d\d$/.test(s) && new Date(s).toJSON()?.slice(0, 10) === s
  );
}
export function prepararFisio(b: Entrada, dia: string) {
  const dados = Object.fromEntries(
    camposFisio.map((c) => [c, b[c].trim()]),
  ) as Entrada;
  if (
    Object.values(dados).some((v) => v.includes("\0")) ||
    (dados.anterior && !uuid.test(dados.anterior))
  )
    return;
  if (!["inicial", "sessao", "reavaliacao", "alta"].includes(dados.tipo))
    return;
  let metas: Meta[];
  try {
    metas = JSON.parse(dados.metas);
  } catch {
    return;
  }
  if (!Array.isArray(metas) || !metas.length || metas.length > 12) return;
  const chaves = new Set<string>();
  for (const m of metas) {
    if (
      !m ||
      Object.keys(m).length !== camposMeta.length ||
      !camposMeta.every(
        (c) =>
          typeof m[c] === "string" &&
          m[c].length <= 100 &&
          !m[c].includes("\0"),
      )
    )
      return;
    for (const c of camposMeta) m[c] = m[c].trim();
    if (
      !identidade.every((c) => m[c]) ||
      !["Direito", "Esquerdo", "Bilateral", "Sem lateralidade"].includes(m.lado)
    )
      return;
    const chave = JSON.stringify([m.atividade, m.regiao, m.lado]).toLowerCase();
    if (chaves.has(chave)) return;
    chaves.add(chave);
    if (
      !numero(m.inicial) ||
      !numero(m.meta) ||
      !data(m.prazo) ||
      (m.valor && !numero(m.valor))
    )
      return;
    if (dados.tipo === "inicial" && (m.valor !== m.inicial || m.prazo < dia))
      return;
    if (dados.tipo === "reavaliacao" && !m.valor) return;
  }
  return { ...dados, metas, data: dia };
}
type Fisio = NonNullable<ReturnType<typeof prepararFisio>>;

export async function validarFisio(
  db: PoolClient,
  paciente: string,
  reserva: string,
  f: Fisio,
) {
  // Serializa a decisão sobre o episódio, inclusive entre reservas distintas.
  await db.query("SELECT pg_advisory_xact_lock(hashtextextended($1, 9))", [
    paciente,
  ]);
  const {
    rows: [ultima],
  } = await db.query<{ reserva: string; dados: Fisio; posterior: boolean }>(
    `
 SELECT r.id reserva,f.fisioterapia dados,lower(r.periodo)>=lower(atual.periodo) posterior
 FROM reservas r JOIN conclusoes c ON c.reserva=r.id
 JOIN fichas f ON f.reserva=c.reserva AND f.versao=c.versao
 JOIN reservas atual ON atual.id=$2
 WHERE r.paciente=$1 AND f.fisioterapia IS NOT NULL
 ORDER BY lower(r.periodo) DESC LIMIT 1`,
    [paciente, reserva],
  );
  if (ultima?.posterior || f.anterior !== (ultima?.reserva ?? "")) return false;
  const anterior = ultima?.dados;
  const inicial = !anterior || anterior.tipo === "alta";
  if (
    inicial !== (f.tipo === "inicial") ||
    !f.profissional ||
    !f.crefito ||
    !f.plano ||
    !f.atendimento ||
    !f.evolucao ||
    !f.intercorrencias
  )
    return false;
  if ((f.tipo === "alta") !== Boolean(f.alta)) return false;
  if (
    (inicial || f.tipo === "reavaliacao") &&
    ![
      f.historia,
      f.exame,
      f.complementares,
      f.diagnostico,
      f.prognostico,
    ].every(Boolean)
  )
    return false;
  if (
    [
      f.historia,
      f.exame,
      f.complementares,
      f.diagnostico,
      f.prognostico,
      f.intercorrencias,
    ].some(
      (v) =>
        /^não se aplica/i.test(v) && !/^não se aplica\s*[-–:]\s*\S/iu.test(v),
    )
  )
    return false;
  if (inicial) return !f.motivo;
  if (f.metas.length !== anterior.metas.length) return false;
  let revisao = f.plano !== anterior.plano;
  for (const [i, m] of f.metas.entries()) {
    const antiga = anterior.metas[i]!;
    if (!([...identidade, "inicial"] as const).every((c) => m[c] === antiga[c]))
      return false;
    if (m.meta !== antiga.meta || m.prazo !== antiga.prazo) {
      if (m.prazo < f.data) return false;
      revisao = true;
    }
  }
  return revisao === Boolean(f.motivo);
}
