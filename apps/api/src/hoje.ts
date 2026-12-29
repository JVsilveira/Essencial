import type { PoolClient } from "pg";
import { Conta, modalidades, permite, uuid } from "./politica";
import { fuso } from "./config";
import { dia } from "./agenda";

export const camposHoje = [
  "bloco",
  "inicio",
  "fim",
  "profissional",
  "modalidade",
] as const;
type Filtro = Record<(typeof camposHoje)[number], string>;

const horarios = `WITH horarios AS (
 SELECT o.id, o.profissional, c.login, s.modalidade, o.capacidade, o.ativa,
 lower(o.periodo) inicio
 FROM ocorrencias o JOIN servicos s ON s.id=o.servico JOIN contas c ON c.id=o.profissional
 WHERE lower(o.periodo) >= ($1::date::timestamp AT TIME ZONE $3)
 AND lower(o.periodo) < (($2::date+1)::timestamp AT TIME ZONE $3)
 AND ($4='' OR o.profissional::text=$4) AND ($5='' OR s.modalidade=$5)
), agenda AS (
 SELECT h.*, r.id reserva,r.paciente,r.estado FROM horarios h JOIN reservas r ON r.ocorrencia=h.id
 WHERE r.estado NOT IN ('cancelada','remarcada')
)`;

// A unidade de contagem varia por indicador. O limite de divulgação usa pessoas distintas.
const grupos = (origem: string, condicao: string) => `SELECT count(*) total,
 count(*) FILTER(WHERE ${condicao}) numero, count(distinct paciente) pessoas,
 count(distinct paciente) FILTER(WHERE ${condicao}) atingidos,
 count(distinct paciente) FILTER(WHERE NOT (${condicao})) restantes
 FROM ${origem}`;
const indicadores: Record<string, string> = {
  ocupacao:
    horarios +
    `, turmas AS (
 SELECT h.id,h.capacidade,count(a.reserva) ocupadas FROM horarios h LEFT JOIN agenda a USING(id)
 WHERE h.ativa OR a.estado='falta' GROUP BY h.id,h.capacidade
 ) SELECT sum(ocupadas) numero,sum(capacidade) total,
 (SELECT count(distinct paciente) FROM agenda) pessoas FROM turmas`,
  faltas:
    horarios +
    grupos("agenda WHERE estado IN ('falta','chegada')", "estado='falta'"),
  conversao:
    horarios +
    `, avaliadas AS (
 SELECT paciente,modalidade,profissional,min(inicio) primeira FROM agenda a
 WHERE estado='chegada' AND (EXISTS(SELECT 1 FROM avaliacoes WHERE reserva=a.reserva)
 OR EXISTS(SELECT 1 FROM conclusoes c JOIN fichas f USING(reserva,versao)
 WHERE c.reserva=a.reserva AND f.fisioterapia->>'tipo'='inicial'))
 GROUP BY paciente,modalidade,profissional
 ), planos AS (
 SELECT v.paciente, EXISTS(SELECT 1 FROM agenda a JOIN conclusoes c USING(reserva) JOIN fichas f USING(reserva,versao)
 WHERE a.paciente=v.paciente AND a.profissional=v.profissional AND a.modalidade=v.modalidade
 AND a.inicio>=v.primeira AND trim(f.plano)<>'') convertido FROM avaliadas v
 ) ${grupos("planos", "convertido")}`,
  pacotes: `WITH pacotes AS (
 SELECT c.paciente,c.fim,c.creditos+coalesce(sum(m.unidades),0) saldo
 FROM contratos c LEFT JOIN movimentos_sessao m ON m.contrato=c.id
 AND (m.momento AT TIME ZONE $2)::date <= $1::date
 WHERE c.tipo='pacote' AND c.inicio<=$1::date AND c.fim>=$1::date
 AND (c.criado AT TIME ZONE $2)::date <= $1::date
 AND ($4='' OR $4=ANY(c.modalidades)) AND ($3='' OR EXISTS(
 SELECT 1 FROM vinculos v WHERE v.paciente=c.paciente AND v.profissional::text=$3
 AND v.modalidade=ANY(c.modalidades) AND ($4='' OR v.modalidade=$4)))
 GROUP BY c.id
 ) ${grupos("pacotes WHERE saldo>0", "saldo<=2 OR fim<=$1::date+7")}`,
  reavaliacoes: `WITH sessoes AS (
 SELECT r.paciente,r.id reserva,o.profissional,s.modalidade,lower(o.periodo) inicio
 FROM reservas r JOIN ocorrencias o ON o.id=r.ocorrencia JOIN servicos s ON s.id=o.servico
 WHERE r.estado='chegada' AND (lower(o.periodo) AT TIME ZONE $3)::date <= $2::date
 AND ($4='' OR o.profissional::text=$4) AND ($5='' OR s.modalidade=$5)
 ), prazos AS (
 SELECT DISTINCT ON (a.paciente,a.profissional,a.modalidade,v.instrumento,v.objetivo,v.contexto)
 a.paciente,l.reavaliacao prazo FROM sessoes a JOIN avaliacoes v ON v.reserva=a.reserva
 JOIN leituras l ON l.avaliacao=v.id
 ORDER BY a.paciente,a.profissional,a.modalidade,v.instrumento,v.objetivo,v.contexto,a.inicio DESC,l.revisao DESC,v.id
 ), pilates AS (
 SELECT DISTINCT ON (a.paciente,a.profissional) a.paciente,nullif(f.proxima_avaliacao,'')::date prazo
 FROM sessoes a JOIN conclusoes c USING(reserva) JOIN fichas f USING(reserva,versao)
 WHERE a.modalidade='pilates' ORDER BY a.paciente,a.profissional,a.inicio DESC,a.reserva
 ), todos AS (SELECT * FROM prazos UNION ALL SELECT * FROM pilates)
 ${grupos("todos WHERE prazo IS NOT NULL", "prazo BETWEEN $1 AND $2")}`,
};

export async function hoje(db: PoolClient, autor: Conta, b: Filtro) {
  const { bloco, inicio, fim, profissional, modalidade } = b;
  if (
    !dia(inicio) ||
    !dia(fim) ||
    inicio > fim ||
    Date.parse(fim) - Date.parse(inicio) > 365 * 86400000 ||
    (profissional && !uuid.test(profissional)) ||
    (modalidade && !modalidades.includes(modalidade))
  )
    return;
  const gestao = await permite(db, autor, "indicadores.ler");
  const recepcao = await permite(db, autor, "agenda.ler");
  const proprio = await permite(db, autor, "agenda.propria", "", "", autor.id);
  if (bloco === "caixa") {
    if (
      profissional ||
      modalidade ||
      !(await permite(db, autor, "caixa.ler")) ||
      !(await permite(db, autor, "despesas.ler")) ||
      !(await permite(db, autor, "cobrancas.ler"))
    )
      return;
    const { rows } = await db.query(
      `SELECT
 coalesce(sum(m.valor) FILTER(WHERE t.contrato IS NOT NULL),0)::bigint entradas,
 coalesce(sum(m.valor) FILTER(WHERE t.contrato IS NULL),0)::bigint despesas,
 (SELECT coalesce(sum(aberto),0)::bigint FROM saldos_titulo WHERE contrato IS NOT NULL AND vencimento BETWEEN $1 AND $2) vencimentos
 FROM movimentos_caixa m JOIN titulos t ON t.id=m.titulo WHERE m.dia BETWEEN $1 AND $2`,
      [inicio, fim],
    );
    return { dados: rows[0] };
  }
  const indicador = Object.hasOwn(indicadores, bloco);
  if (indicador && !gestao) return;
  if (!indicador && !recepcao && !proprio && !(gestao && bloco === "equipe"))
    return;
  const restrito = !recepcao && !indicador && !(gestao && bloco === "equipe");
  if (restrito && profissional && profissional !== autor.id) return;
  const args = [
    inicio,
    fim,
    fuso(),
    restrito ? autor.id : profissional,
    modalidade,
  ];
  if (bloco === "equipe") {
    const { rows } = await db.query(
      `SELECT id,login FROM contas WHERE ativa AND senha IS NOT NULL
 AND 'profissional'=ANY(funcoes) AND ($1='' OR id::text=$1) ORDER BY login`,
      [args[3]],
    );
    return { dados: rows };
  }
  if (indicador) {
    const {
      rows: [r],
    } = await db.query(
      indicadores[bloco]!,
      bloco === "pacotes" ? args.slice(1) : args,
    );
    const total = Number(r.total),
      numero = Number(r.numero);
    if (!total) return { dados: { vazio: true } };
    if (
      Number(r.pessoas) < 5 ||
      (bloco !== "ocupacao" &&
        [r.atingidos, r.restantes].some((n) => Number(n) > 0 && Number(n) < 5))
    )
      return { dados: { restrito: true } };
    return { dados: { numero, total } };
  }
  if (bloco === "retornos" && recepcao) {
    const { rows } = await db.query(
      `SELECT d.id,d.nome,d.acao,d.retorno::text FROM cadastros d
 WHERE d.estado='ativo' AND d.retorno BETWEEN $1 AND $2 AND ($3='' AND $4='' OR EXISTS(
 SELECT 1 FROM vinculos v WHERE v.paciente=d.id AND ($3='' OR v.profissional::text=$3)
 AND ($4='' OR v.modalidade=$4))) ORDER BY d.retorno,d.nome`,
      [inicio, fim, profissional, modalidade],
    );
    return { dados: rows };
  }
  if (bloco !== "agenda") return;
  // A recepção isolada nem consulta a existência de rascunhos.
  const atalho = proprio
    ? `
 CASE WHEN a.estado='chegada' AND h.profissional=$6 AND EXISTS(
 SELECT 1 FROM vinculos v JOIN habilitacoes USING(profissional,modalidade)
 WHERE v.profissional=h.profissional AND v.paciente=a.paciente AND v.modalidade=h.modalidade) THEN
 CASE WHEN EXISTS(SELECT 1 FROM fichas f WHERE f.reserva=a.reserva AND f.autor=$6) THEN 'retomar' ELSE 'iniciar' END END`
    : "NULL";
  const { rows } = await db.query(
    horarios +
      `, vagas AS (
 SELECT h.id, h.capacidade-count(a.reserva) FILTER(WHERE a.estado<>'falta') livres
 FROM horarios h LEFT JOIN agenda a USING(id) GROUP BY h.id,h.capacidade
 ) SELECT h.id, h.profissional,h.login,h.modalidade,to_char(h.inicio AT TIME ZONE $3,'YYYY-MM-DD"T"HH24:MI') inicio,
 CASE WHEN h.ativa AND h.inicio>now() THEN v.livres::int ELSE 0 END vagas,
 a.reserva,a.paciente,a.estado,d.nome, ${atalho} acao
 FROM horarios h JOIN vagas v USING(id)
 LEFT JOIN agenda a ON a.id=h.id AND a.estado<>'falta' AND NOT EXISTS(SELECT 1 FROM conclusoes WHERE reserva=a.reserva)
 AND ${recepcao ? "true" : "EXISTS(SELECT 1 FROM vinculos WHERE profissional=h.profissional AND paciente=a.paciente AND modalidade=h.modalidade)"}
 LEFT JOIN cadastros d ON d.id=a.paciente
 WHERE a.reserva IS NOT NULL OR (h.ativa AND h.inicio>now() AND v.livres>0)
 ORDER BY h.inicio,h.id,d.nome`,
    proprio ? [...args, autor.id] : args,
  );
  return { dados: rows };
}
