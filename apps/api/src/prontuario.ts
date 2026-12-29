import { camposFisio, prepararFisio, validarFisio } from "./fisioterapia";
import { fuso } from "./config";
import type { PoolClient } from "pg";
import { Conta, permite, uuid } from "./politica";
import { assinarTeste, simulacao } from "./assinatura-teste";

const alvo = ["paciente", "reserva"];
const versao = [...alvo, "versao"];
const campos = [
  "plano",
  "objetivos",
  "atendimento",
  "evolucao",
  "intercorrencias",
] as const;
const pilates = [
  "recursos",
  "adaptacoes",
  "resposta",
  "observacoes",
  "proxima_avaliacao",
] as const;
const acupuntura = [
  "objetivos",
  "relato",
  "observacoes",
  "tecnica",
  "pontos",
  "duracao",
  "materiais",
  "lote",
  "resposta",
  "intercorrencias",
  "retorno",
] as const;
export const rotasProntuario = {
  "prontuario/fisioterapia": [...versao, ...camposFisio],
  "prontuario/acupuntura": [...versao, ...acupuntura],
  "prontuario/pilates": [...versao, ...campos, ...pilates],
  "prontuario/sequencia": ["paciente", "nome", "atividades"],
  "prontuario/pacientes": [],
  "prontuario/historico": ["paciente"],
  "prontuario/copia": ["paciente"],
  "prontuario/rascunho": [...versao, ...campos],
  "prontuario/revisar": versao,
  "prontuario/concluir": [...versao, "assinatura"],
  "prontuario/adendo": [...alvo, "justificativa", "complemento", "assinatura"],
};
export type RotaProntuario = keyof typeof rotasProntuario;
const vinculos = `FROM vinculos v JOIN habilitacoes h USING(profissional,modalidade)
 JOIN pacientes p ON p.id=v.paciente JOIN cadastros d ON d.id=p.id
 WHERE v.profissional=$1`;
const conflito = {
  dados: {
    erro: "A versão mudou ou a sessão já foi concluída. Consulte o histórico.",
  },
};
const texto = (s: string) => s.trim() && !s.includes("\0");

export async function prontuario(
  db: PoolClient,
  autor: Conta,
  rota: RotaProntuario,
  b: Record<
    | "paciente"
    | "reserva"
    | "justificativa"
    | "complemento"
    | "versao"
    | "assinatura"
    | "nome"
    | "atividades"
    | (typeof camposFisio)[number]
    | (typeof acupuntura)[number]
    | (typeof pilates)[number]
    | (typeof campos)[number],
    string
  >,
) {
  if (!autor.funcoes.includes("profissional")) return;
  if (rota === "prontuario/pacientes") {
    const { rows } = await db.query(
      `SELECT DISTINCT p.id,d.nome,right(d.telefone,4) final ${vinculos} ORDER BY d.nome,p.id`,
      [autor.id],
    );
    return { dados: { pacientes: rows } };
  }
  if (!uuid.test(b.paciente)) return;
  const args = [autor.id, b.paciente];
  const {
    rows: [paciente],
  } = await db.query(
    `SELECT p.id,d.nome,array_agg(v.modalidade ORDER BY v.modalidade) modalidades ${vinculos} AND p.id=$2 GROUP BY p.id,d.nome`,
    args,
  );
  if (!paciente) return;
  if (rota === "prontuario/sequencia") {
    if (
      !(await permite(db, autor, "prontuario.editar", b.paciente, "pilates")) ||
      !paciente.modalidades.includes("pilates") ||
      !texto(b.nome) ||
      b.nome.length > 80 ||
      !texto(b.atividades)
    )
      return;
    const { rows } = await db.query(
      "INSERT INTO sequencias_pilates(autor,nome,atividades) VALUES($1,$2,$3) ON CONFLICT DO NOTHING RETURNING id,nome,atividades",
      [autor.id, b.nome.trim(), b.atividades.trim()],
    );
    return rows.length
      ? { dados: rows[0] }
      : { dados: { erro: "Já existe uma sequência com esse nome." } };
  }
  const copia = rota === "prontuario/copia";
  const leitura = rota === "prontuario/historico" || copia;
  const acao = copia ? "exportar" : leitura ? "ler" : "editar";
  const base = `FROM reservas r JOIN ocorrencias o ON o.id=r.ocorrencia JOIN servicos s ON s.id=o.servico
 LEFT JOIN conclusoes c ON c.reserva=r.id
 WHERE r.paciente=$2 AND r.estado='chegada' AND s.modalidade=ANY($3)`;
  const filtros = [...args, paciente.modalidades];
  if (leitura) {
    for (const modalidade of paciente.modalidades)
      if (
        !(await permite(
          db,
          autor,
          "prontuario." + acao,
          b.paciente,
          modalidade,
        ))
      )
        return;
    const { rows } = await db.query(
      `SELECT r.id reserva,lower(r.periodo) inicio,s.modalidade,c.momento,c.assinatura,
    f.versao,f.autor,f.plano,f.objetivos,f.atendimento,f.evolucao,f.intercorrencias,f.recursos,f.adaptacoes,f.resposta,f.observacoes,f.proxima_avaliacao, f.relato,f.tecnica,f.pontos,f.duracao,f.materiais,f.lote,f.retorno,f.fisioterapia,
    (SELECT coalesce(json_agg(a ORDER BY a.momento,a.id),'[]') FROM adendos a WHERE a.reserva=r.id) adendos
    FROM reservas r JOIN ocorrencias o ON o.id=r.ocorrencia JOIN servicos s ON s.id=o.servico
    LEFT JOIN conclusoes c ON c.reserva=r.id
    LEFT JOIN LATERAL (SELECT * FROM fichas WHERE reserva=r.id AND (versao=c.versao OR (c.reserva IS NULL AND autor=$1)) ORDER BY versao DESC LIMIT 1) f ON true
    WHERE r.paciente=$2 AND r.estado='chegada' AND s.modalidade=ANY($3)
    AND (c.reserva IS NOT NULL OR (NOT $4 AND o.profissional=$1))
    ORDER BY lower(r.periodo) DESC,r.id`,
      [...filtros, copia],
    );
    const dados = { paciente, sessoes: rows };
    if (copia || !paciente.modalidades.includes("pilates")) return { dados };
    const frequencia = await db.query(
      `SELECT count(c.reserva)::int realizadas,
      count(*) FILTER (WHERE r.estado='falta')::int faltas,
      count(*) FILTER (WHERE r.estado='chegada' AND c.reserva IS NULL)::int chegadas
      FROM reservas r JOIN ocorrencias o ON o.id=r.ocorrencia JOIN servicos s ON s.id=o.servico
      LEFT JOIN conclusoes c ON c.reserva=r.id WHERE r.paciente=$1 AND s.modalidade='pilates'`,
      [b.paciente],
    );
    const sequencias = await db.query(
      "SELECT id,nome,atividades FROM sequencias_pilates WHERE autor=$1 ORDER BY nome",
      [autor.id],
    );
    return {
      dados: {
        ...dados,
        frequencia: frequencia.rows[0],
        sequencias: sequencias.rows,
      },
    };
  }
  if (!uuid.test(b.reserva)) return;
  const {
    rows: [sessao],
  } = await db.query(
    `SELECT s.modalidade,c.versao,to_char(lower(r.periodo) AT TIME ZONE $6,'YYYY-MM-DD') data ${base} AND r.id=$4 AND ($1::uuid=o.profissional OR $5) FOR UPDATE OF r`,
    [...filtros, b.reserva, rota === "prontuario/adendo", fuso()],
  );
  if (
    !sessao ||
    !(await permite(
      db,
      autor,
      "prontuario.editar",
      b.paciente,
      sessao.modalidade,
    ))
  )
    return;
  if (rota === "prontuario/adendo") {
    if (
      !sessao.versao ||
      !texto(b.justificativa) ||
      !texto(b.complemento) ||
      b.assinatura !== simulacao
    )
      return;
    const dados = [
      b.reserva,
      autor.id,
      b.justificativa.trim(),
      b.complemento.trim(),
    ];
    const assinatura = assinarTeste(dados);
    if (!assinatura) return;
    const { rowCount } = await db.query(
      "INSERT INTO adendos(reserva,autor,justificativa,complemento,assinatura) VALUES($1,$2,$3,$4,$5) ON CONFLICT DO NOTHING",
      [...dados, assinatura],
    );
    return rowCount ? { dados: { ok: true } } : conflito;
  }
  if (sessao.versao) return conflito;
  const {
    rows: [ficha],
  } = await db.query(
    "SELECT * FROM fichas WHERE reserva=$1 AND autor=$2 ORDER BY versao DESC LIMIT 1",
    [b.reserva, autor.id],
  );
  const atual = ficha?.versao ?? 0;
  if (b.versao !== String(atual)) return conflito;
  if (rota === "prontuario/fisioterapia") {
    if (sessao.modalidade !== "fisioterapia") return;
    const dados = prepararFisio(b, sessao.data);
    if (!dados) return;
    await db.query(
      `INSERT INTO fichas(reserva,versao,autor,plano,objetivos,atendimento,evolucao,intercorrencias,fisioterapia)
    VALUES($1,$2,$3,$4,'',$5,$6,$7,$8)`,
      [
        b.reserva,
        atual + 1,
        autor.id,
        dados.plano,
        dados.atendimento,
        dados.evolucao,
        dados.intercorrencias,
        dados,
      ],
    );
    return { dados: { versao: atual + 1, fisioterapia: dados } };
  }
  if (rota === "prontuario/acupuntura") {
    if (sessao.modalidade !== "acupuntura") return;
    const valores = acupuntura.map((c) => b[c].trim());
    if (
      valores.some((v) => v.includes("\0")) ||
      (b.duracao && !/^[1-9]\d{0,3}$/.test(b.duracao)) ||
      (b.lote.trim() && !b.materiais.trim())
    )
      return;
    await db.query(
      `INSERT INTO fichas(reserva,versao,autor,objetivos,relato,observacoes,tecnica,pontos,duracao,materiais,lote,resposta,intercorrencias,retorno,plano,atendimento,evolucao)
       VALUES($1,$2,$3,$4,$5,$6,$7,$8,NULLIF($9,'')::int,$10,$11,$12,$13,$14,'','','')`,
      [b.reserva, atual + 1, autor.id, ...valores],
    );
    return { dados: { versao: atual + 1 } };
  }
  if (rota === "prontuario/rascunho" || rota === "prontuario/pilates") {
    const especial = rota === "prontuario/pilates";
    if (especial && sessao.modalidade !== "pilates") return;
    if (
      !especial &&
      (sessao.modalidade === "fisioterapia" ||
        ficha?.recursos != null ||
        sessao.modalidade === "acupuntura")
    )
      return;
    const valores = [...campos, ...pilates].map((c) => b[c]?.trim() ?? null);
    if (valores.some((v) => v?.includes("\0"))) return;
    const data = b.proxima_avaliacao;
    if (
      data &&
      (!/^[1-9]\d{3}-\d\d-\d\d$/.test(data) ||
        new Date(data).toJSON()?.slice(0, 10) !== data ||
        data <= sessao.data)
    )
      return;
    await db.query(
      "INSERT INTO fichas(reserva,versao,autor,plano,objetivos,atendimento,evolucao,intercorrencias,recursos,adaptacoes,resposta,observacoes,proxima_avaliacao) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13)",
      [b.reserva, atual + 1, autor.id, ...valores],
    );
    return { dados: { versao: atual + 1 } };
  }
  if (!ficha) return;
  if (sessao.modalidade === "fisioterapia") {
    if (
      !ficha.fisioterapia ||
      !(await validarFisio(db, b.paciente, b.reserva, ficha.fisioterapia))
    )
      return;
  } else if (ficha.relato != null) {
    // Obrigatoriedade clínica pendente de validação pela responsável.
    if (!acupuntura.some((c) => ficha[c])) return;
  } else if (!campos.every((c) => texto(ficha[c]))) return;
  if (ficha.recursos != null && !pilates.every((c) => texto(ficha[c]))) return;
  if (rota === "prontuario/revisar") {
    await db.query(
      "INSERT INTO revisoes(reserva,versao) VALUES($1,$2) ON CONFLICT DO NOTHING",
      [b.reserva, atual],
    );
    return { dados: { ficha } };
  }
  if (
    !(
      await db.query("SELECT 1 FROM revisoes WHERE reserva=$1 AND versao=$2", [
        b.reserva,
        atual,
      ])
    ).rowCount
  )
    return;
  if (b.assinatura !== simulacao) return;
  const assinatura = assinarTeste(ficha);
  if (!assinatura) return;
  await db.query(
    "INSERT INTO conclusoes(reserva,versao,assinatura) VALUES($1,$2,$3)",
    [b.reserva, atual, assinatura],
  );
  return { dados: { ok: true } };
}
