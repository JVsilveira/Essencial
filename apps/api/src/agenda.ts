import type { PoolClient } from "pg";
import { Conta, modalidades, permite, uuid } from "./politica";
import { fuso } from "./config";
import { hash } from "./segredos";

export const rotasAgenda = {
  "agenda/listar": ["data", "visao", "profissional", "sala", "modalidade"],
  "agenda/recurso": ["tipo", "nome", "capacidade"],
  "agenda/servico": [
    "nome",
    "modalidade",
    "duracao",
    "preparo",
    "capacidade",
    "equipamento",
  ],
  "agenda/bloqueio": ["tipo", "alvo", "inicio", "fim", "motivo"],
  "agenda/liberar": ["alvo"],
  "agenda/planejar": [
    "paciente",
    "profissional",
    "sala",
    "servico",
    "inicio",
    "termino",
    "dias",
    "frequencia",
    "horario",
    "excecoes",
    "alvo",
    "escopo",
    "reposicao",
    "confirmacao",
  ],
  "agenda/estado": ["alvo", "estado", "motivo"],
  "agenda/espera": ["alvo", "paciente", "acao"],
} as const;
export type RotaAgenda = keyof typeof rotasAgenda;
type Campos = Record<(typeof rotasAgenda)[RotaAgenda][number], string>;
type Horario = {
  inicio: string;
  fim: string;
  periodo: string;
  futuro: boolean;
};
export const dia = (s: string) =>
  /^\d{4}-\d\d-\d\d$/.test(s) &&
  s >= "1900" &&
  new Date(s).toJSON()?.slice(0, 10) === s;
const hora = (s: string) => /^([01]\d|2[0-3]):[0-5]\d$/.test(s);
const inteiro = (s: string, max: number, min = 1) =>
  /^\d{1,3}$/.test(s) && Number(s) >= min && Number(s) <= max;
const texto = (s: string) =>
  s.trim().length > 0 && s.length <= 80 && !/[\x00-\x1f]/.test(s);
const local = (campo: string) =>
  "to_char((" + campo + ") AT TIME ZONE $1,'YYYY-MM-DD\"T\"HH24:MI')";
const ativos = "estado IN ('agendada','confirmada','chegada')";
const equipe =
  "c.ativa AND c.senha IS NOT NULL AND 'profissional'=ANY(c.funcoes)";
const pacientes = `SELECT p.id,d.nome,right(d.telefone,4) final,v.profissional,v.modalidade FROM pacientes p JOIN cadastros d USING(id)
 JOIN vinculos v ON v.paciente=p.id JOIN contas c ON c.id=v.profissional WHERE d.estado='ativo' AND ${equipe}`;

async function listar(db: PoolClient, b: Campos, restrito: string) {
  if (
    !dia(b.data) ||
    !["dia", "semana"].includes(b.visao) ||
    [b.profissional, b.sala].some((s) => s && !uuid.test(s)) ||
    (b.modalidade && !modalidades.includes(b.modalidade)) ||
    (restrito && b.profissional && restrito !== b.profissional)
  )
    return;
  const args = [
    fuso(),
    b.data,
    b.visao === "dia" ? 1 : 7,
    restrito || b.profissional,
    b.sala,
    b.modalidade,
  ];
  const intervalo =
    "tstzrange($2::date::timestamp AT TIME ZONE $1,($2::date+$3::int)::timestamp AT TIME ZONE $1)";
  const reservas = await db.query(
    `SELECT r.id,r.paciente,d.nome,CASE WHEN EXISTS(SELECT 1 FROM conclusoes WHERE reserva=r.id) THEN 'realizada' ELSE r.estado END estado,r.motivo,r.serie,r.reposicao,r.anterior,o.id ocorrencia,o.sala,o.profissional,o.servico,s.modalidade,
 ${local("lower(o.periodo)")} inicio,${local("upper(o.periodo)-s.preparo*interval '1 minute'")} fim,
 lower(o.periodo)>clock_timestamp() futuro,o.ativa,o.capacidade,(SELECT count(*)::int FROM reservas WHERE ocorrencia=o.id AND ${ativos}) ocupadas
 FROM reservas r JOIN ocorrencias o ON o.id=r.ocorrencia JOIN servicos s ON s.id=o.servico JOIN cadastros d ON d.id=r.paciente
 WHERE o.periodo && ${intervalo} AND ($4='' OR o.profissional::text=$4) AND ($5='' OR o.sala::text=$5) AND ($6='' OR s.modalidade=$6)
 AND ($7='' OR EXISTS(SELECT 1 FROM vinculos WHERE paciente=r.paciente AND profissional=o.profissional AND modalidade=s.modalidade))
 ORDER BY lower(o.periodo),d.nome`,
    [...args, restrito],
  );
  const bloqueios = await db.query(
    `SELECT id,tipo,alvo,motivo,${local("lower(periodo)")} inicio,${local("upper(periodo)")} fim
 FROM bloqueios WHERE ativo AND periodo && ${intervalo} AND ($4='' OR tipo<>'profissional' OR alvo::text=$4)
 AND ($5='' OR tipo<>'sala' OR alvo::text=$5) AND ($6='' OR tipo IN ('unidade','feriado','profissional','sala','equipamento')) ORDER BY lower(periodo)`,
    [...args.slice(0, 5), restrito],
  );
  const espera = restrito
    ? []
    : (
        await db.query(
          `SELECT e.id,e.ocorrencia,e.paciente,d.nome FROM espera e JOIN ocorrencias o ON o.id=e.ocorrencia JOIN servicos s ON s.id=o.servico JOIN cadastros d ON d.id=e.paciente
 WHERE e.estado='aguardando' AND o.periodo && ${intervalo} AND ($4='' OR o.profissional::text=$4) AND ($5='' OR o.sala::text=$5) AND ($6='' OR s.modalidade=$6) ORDER BY e.criada,e.id`,
          args,
        )
      ).rows;
  return {
    dados: {
      reservas: reservas.rows,
      bloqueios: bloqueios.rows,
      espera,
      recursos: (await db.query("SELECT * FROM recursos ORDER BY nome")).rows,
      servicos: (await db.query("SELECT * FROM servicos ORDER BY nome")).rows,
      profissionais: (
        await db.query(
          `SELECT c.id,c.login,h.modalidade FROM contas c JOIN habilitacoes h ON h.profissional=c.id WHERE ${equipe} AND ($1='' OR c.id::text=$1) ORDER BY c.login`,
          [restrito],
        )
      ).rows,
      pacientes: restrito
        ? []
        : (await db.query(pacientes + " ORDER BY d.nome")).rows,
    },
  };
}

async function configurar(db: PoolClient, rota: RotaAgenda, b: Campos) {
  if (rota === "agenda/liberar") {
    if (!uuid.test(b.alvo)) return;
    const result = await db.query(
      "UPDATE bloqueios SET ativo=false WHERE id=$1 AND ativo AND lower(periodo)>clock_timestamp() RETURNING id",
      [b.alvo],
    );
    if (result.rowCount) return { dados: result.rows[0] };
    return;
  }
  if (rota === "agenda/bloqueio") {
    if (
      !texto(b.motivo) ||
      ![b.inicio, b.fim].every(
        (s) =>
          s.length === 16 &&
          dia(s.slice(0, 10)) &&
          s[10] === "T" &&
          hora(s.slice(11)),
      ) ||
      b.fim <= b.inicio
    )
      return;
    const alvo = b.alvo || null;
    if (["unidade", "feriado"].includes(b.tipo)) {
      if (alvo) return;
    } else {
      if (
        !uuid.test(b.alvo) ||
        !["profissional", "paciente", "sala", "equipamento"].includes(b.tipo)
      )
        return;
      const sql =
        b.tipo === "profissional"
          ? "SELECT 1 FROM contas WHERE id=$1 AND 'profissional'=ANY(funcoes)"
          : b.tipo === "paciente"
            ? "SELECT 1 FROM pacientes WHERE id=$1"
            : "SELECT 1 FROM recursos WHERE id=$1 AND tipo=$2";
      if (
        !(await db.query(sql, sql.includes("$2") ? [alvo, b.tipo] : [alvo]))
          .rowCount
      )
        return;
    }
    const result = await db.query(
      `WITH faixa AS (SELECT tstzrange($1::timestamp AT TIME ZONE $3,$2::timestamp AT TIME ZONE $3) periodo)
 INSERT INTO bloqueios(tipo,alvo,periodo,motivo) SELECT $4,$5,periodo,$6 FROM faixa f WHERE lower(periodo)>clock_timestamp()
 AND NOT EXISTS(SELECT 1 FROM ocorrencias o WHERE o.ativa AND o.periodo && f.periodo AND ($4='unidade' OR o.profissional=$5 OR o.sala=$5 OR o.equipamento=$5 OR EXISTS(SELECT 1 FROM reservas WHERE ocorrencia=o.id AND paciente=$5 AND ${ativos}))) RETURNING id`,
      [b.inicio, b.fim, fuso(), b.tipo, alvo, b.motivo.trim()],
    );
    return {
      dados: result.rows[0] ?? {
        erro: "Há reservas no intervalo ou a data já passou.",
      },
    };
  }
  if (!texto(b.nome) || !inteiro(b.capacidade, 100)) return;
  if (rota === "agenda/recurso" && ["sala", "equipamento"].includes(b.tipo)) {
    const result = await db.query(
      "INSERT INTO recursos(tipo,nome,capacidade) VALUES($1,$2,$3) ON CONFLICT DO NOTHING RETURNING id",
      [b.tipo, b.nome.trim(), b.capacidade],
    );
    return { dados: result.rows[0] ?? { erro: "Recurso já cadastrado." } };
  }
  if (
    rota === "agenda/servico" &&
    modalidades.includes(b.modalidade) &&
    inteiro(b.duracao, 480) &&
    inteiro(b.preparo, 120, 0) &&
    (b.modalidade === "pilates" || b.capacidade === "1") &&
    (!b.equipamento || uuid.test(b.equipamento))
  ) {
    const result = await db.query(
      "INSERT INTO servicos(nome,modalidade,duracao,preparo,capacidade,equipamento) SELECT $1,$2,$3,$4,$5,$6 WHERE $6::uuid IS NULL OR EXISTS(SELECT 1 FROM recursos WHERE id=$6 AND tipo='equipamento') ON CONFLICT DO NOTHING RETURNING id",
      [
        b.nome.trim(),
        b.modalidade,
        b.duracao,
        b.preparo,
        b.capacidade,
        b.equipamento || null,
      ],
    );
    return {
      dados: result.rows[0] ?? {
        erro: "Serviço duplicado ou equipamento inválido.",
      },
    };
  }
}

async function liberar(
  db: PoolClient,
  id: string,
  estado: string,
  motivo: string,
) {
  await db.query("UPDATE reservas SET estado=$2,motivo=$3 WHERE id=$1", [
    id,
    estado,
    motivo || null,
  ]);
  await db.query(
    `UPDATE ocorrencias o SET ativa=false WHERE (lower(o.periodo)<=clock_timestamp() OR NOT EXISTS(SELECT 1 FROM espera WHERE ocorrencia=o.id AND estado='aguardando')) AND id=(SELECT ocorrencia FROM reservas WHERE id=$1) AND NOT EXISTS(SELECT 1 FROM reservas WHERE ocorrencia=o.id AND ${ativos})`,
    [id],
  );
}
async function estado(db: PoolClient, b: Campos) {
  if (!uuid.test(b.alvo)) return;
  const {
    rows: [r],
  } = await db.query(
    "SELECT estado,lower(periodo)>clock_timestamp() futuro FROM reservas WHERE id=$1",
    [b.alvo],
  );
  if (!r || !["agendada", "confirmada"].includes(r.estado)) return;
  if (["falta", "cancelada"].includes(b.estado)) {
    if (!texto(b.motivo) || (b.estado === "falta" && r.futuro)) return;
    await liberar(db, b.alvo, b.estado, b.motivo.trim());
  } else if (
    b.estado === "chegada" ||
    (b.estado === "confirmada" && r.estado === "agendada")
  ) {
    if (b.motivo) return;
    await db.query("UPDATE reservas SET estado=$2 WHERE id=$1", [
      b.alvo,
      b.estado,
    ]);
  } else return;
  return { dados: { id: b.alvo } };
}

async function espera(db: PoolClient, b: Campos) {
  if (!uuid.test(b.alvo) || !uuid.test(b.paciente)) return;
  if (b.acao === "retirar") {
    const r = await db.query(
      "UPDATE espera SET estado='retirada' WHERE id=$1 AND paciente=$2 AND estado='aguardando' RETURNING id",
      [b.alvo, b.paciente],
    );
    if (r.rowCount) {
      await db.query(
        `UPDATE ocorrencias o SET ativa=false WHERE id=(SELECT ocorrencia FROM espera WHERE id=$1)
      AND NOT EXISTS(SELECT 1 FROM espera WHERE ocorrencia=o.id AND estado='aguardando')
      AND NOT EXISTS(SELECT 1 FROM reservas WHERE ocorrencia=o.id AND ${ativos})`,
        [b.alvo],
      );
      return { dados: r.rows[0] };
    }
  }
  if (b.acao === "entrar") {
    const r = await db.query(
      `INSERT INTO espera(ocorrencia,paciente) SELECT o.id,$2 FROM ocorrencias o JOIN servicos s ON s.id=o.servico
 WHERE o.id=$1 AND o.ativa AND lower(o.periodo)>clock_timestamp() AND EXISTS(SELECT 1 FROM (${pacientes}) p WHERE p.id=$2 AND p.profissional=o.profissional AND p.modalidade=s.modalidade)
 AND NOT EXISTS(SELECT 1 FROM reservas WHERE ocorrencia=o.id AND paciente=$2 AND ${ativos}) ON CONFLICT DO NOTHING RETURNING id`,
      [b.alvo, b.paciente],
    );
    if (r.rowCount) return { dados: r.rows[0] };
  }
}
type Servico = {
  id: string;
  profissional: string;
  sala: string;
  equipamento: string | null;
  capacidade: number;
  duracao: number;
  preparo: number;
  paciente: string;
  modalidade: string;
};
type Data = { inicio: string; anterior?: string; original?: string };
function datas(b: Campos): Data[] {
  if (
    !dia(b.inicio) ||
    !dia(b.termino) ||
    !hora(b.horario) ||
    !inteiro(b.frequencia, 12) ||
    !/^([0-6])+$/.test(b.dias)
  )
    return [];
  const inicio = Date.parse(b.inicio),
    fim = Date.parse(b.termino);
  const segunda = (new Date(inicio).getUTCDay() + 6) % 7;
  if (fim < inicio || fim - inicio > 365 * 86400000) return [];
  const lista: Data[] = [];
  for (let t = inicio; t <= fim; t += 86400000) {
    const data = new Date(t);
    const semana = Math.floor(((t - inicio) / 86400000 + segunda) / 7);
    if (
      semana % Number(b.frequencia) === 0 &&
      b.dias.includes(String(data.getUTCDay()))
    )
      lista.push({ inicio: data.toISOString().slice(0, 10) + "T" + b.horario });
  }
  for (const item of b.excecoes ? b.excecoes.split(",") : []) {
    const [data, horario = ""] = item.split("=");
    const registro = lista.find((d) => d.inicio.slice(0, 10) === data);
    if (
      !registro ||
      !hora(horario) ||
      registro.original ||
      item !== data + "=" + horario
    )
      return [];
    registro.original = registro.inicio;
    registro.inicio = data + "T" + horario;
  }
  return lista;
}
async function remarcacao(db: PoolClient, b: Campos) {
  if (
    !uuid.test(b.alvo) ||
    !["uma", "proximas"].includes(b.escopo) ||
    !dia(b.inicio) ||
    !hora(b.horario) ||
    b.excecoes ||
    b.reposicao
  )
    return;
  const { rows } = await db.query(
    `SELECT r.id,r.serie,r.paciente,r.reposicao,o.servico,o.sala,o.profissional,${local("lower(r.periodo)")} inicio
 FROM reservas r JOIN ocorrencias o ON o.id=r.ocorrencia WHERE r.serie=(SELECT serie FROM reservas WHERE id=$2)
 AND lower(r.periodo)>clock_timestamp() AND r.estado IN ('agendada','confirmada')
 AND (r.id=$2 OR $3='proximas' AND lower(r.periodo)>(SELECT lower(periodo) FROM reservas WHERE id=$2)) ORDER BY lower(r.periodo)`,
    [fuso(), b.alvo, b.escopo],
  );
  const alvo = rows[0];
  if (!alvo || alvo.id !== b.alvo) return;
  const delta = Date.parse(b.inicio) - Date.parse(alvo.inicio.slice(0, 10));
  if (
    rows.some(
      (r) =>
        new Date(Date.parse(r.inicio.slice(0, 10)) + delta).getUTCFullYear() >
        9999,
    )
  )
    return;
  const lista = rows.map((r) => ({
    anterior: r.id,
    original: r.inicio,
    inicio:
      new Date(Date.parse(r.inicio.slice(0, 10)) + delta)
        .toISOString()
        .slice(0, 10) +
      "T" +
      b.horario,
    reposicao: r.reposicao,
  }));
  return { alvo, lista };
}

async function verificar(db: PoolClient, s: Servico, inicio: string) {
  const { rows } = await db.query<Horario>(
    `WITH faixa AS (SELECT $2::timestamp AT TIME ZONE $1 AS inicio)
 SELECT ${local("inicio")} inicio,${local("inicio+$3::int*interval '1 minute'")} fim,
 tstzrange(inicio,inicio+($3::int+$4::int)*interval '1 minute')::text periodo, inicio>clock_timestamp() futuro FROM faixa`,
    [fuso(), inicio, s.duracao, s.preparo],
  );
  const h = rows[0]!;
  const { rows: bloqueios } = await db.query(
    `SELECT tipo,motivo FROM bloqueios WHERE ativo AND periodo && $1 AND (alvo IS NULL OR alvo IN ($2,$3,$4,$5)) ORDER BY id`,
    [h.periodo, s.paciente, s.profissional, s.sala, s.equipamento],
  );
  const feriados = bloqueios
    .filter((b) => b.tipo === "feriado")
    .map((b) => b.motivo);
  const conflitos = bloqueios
    .filter((b) => b.tipo !== "feriado")
    .map((b) => "Bloqueio de " + b.tipo + " · " + b.motivo);
  if (!h.futuro) conflitos.push("Horário passado");
  if (h.inicio !== inicio)
    conflitos.push("Horário inválido no fuso da unidade");
  const { rows: ocupadas } = await db.query(
    `SELECT o.id,o.profissional,o.sala,o.equipamento,o.servico,o.periodo=$1 igual,
 (SELECT count(*)::int FROM reservas WHERE ocorrencia=o.id AND ${ativos}) ocupadas,
 EXISTS(SELECT 1 FROM reservas WHERE ocorrencia=o.id AND paciente=$2 AND ${ativos}) paciente
 FROM ocorrencias o WHERE o.ativa AND o.periodo && $1 AND (o.profissional=$3 OR o.sala=$4 OR o.equipamento=$5 OR EXISTS(SELECT 1 FROM reservas WHERE ocorrencia=o.id AND paciente=$2 AND ${ativos}))`,
    [h.periodo, s.paciente, s.profissional, s.sala, s.equipamento],
  );
  let ocorrencia: string | undefined;
  for (const o of ocupadas) {
    if (o.paciente) conflitos.push("Paciente ocupado");
    if (
      o.igual &&
      o.servico === s.id &&
      o.profissional === s.profissional &&
      o.sala === s.sala
    ) {
      ocorrencia = o.id;
      if (o.ocupadas >= s.capacidade) conflitos.push("Sem vagas");
      continue;
    }
    if (o.profissional === s.profissional)
      conflitos.push("Profissional ocupado");
    if (o.sala === s.sala) conflitos.push("Sala ocupada");
    if (s.equipamento && o.equipamento === s.equipamento)
      conflitos.push("Equipamento ocupado");
  }
  return { h, ocorrencia, conflitos, feriados };
}

async function planejar(db: PoolClient, autor: Conta, b: Campos) {
  const mudar = b.alvo ? await remarcacao(db, b) : undefined;
  if ((b.alvo && !mudar) || (!b.alvo && b.escopo)) return;
  if (
    mudar &&
    (["paciente", "profissional", "sala", "servico"] as const).some(
      (campo) => b[campo] && b[campo] !== mudar.alvo[campo],
    )
  )
    return;
  const origem = mudar?.alvo ?? b;
  if (
    ![origem.paciente, origem.profissional, origem.sala, origem.servico].every(
      (id) => uuid.test(id),
    )
  )
    return;
  const lista: (Data & { reposicao?: string })[] = mudar?.lista ?? datas(b);
  if (!lista.length || lista.length > 104) return;
  const {
    rows: [s],
  } = await db.query<Servico>(
    `SELECT s.id,s.modalidade,s.duracao,s.preparo,s.equipamento,p.id paciente,p.profissional,r.id sala,least(s.capacidade,r.capacidade,e.capacidade) capacidade
 FROM servicos s JOIN recursos r ON r.tipo='sala' LEFT JOIN recursos e ON e.id=s.equipamento JOIN (${pacientes}) p ON p.modalidade=s.modalidade
 WHERE s.id=$1 AND r.id=$2 AND p.id=$3 AND p.profissional=$4`,
    [origem.servico, origem.sala, origem.paciente, origem.profissional],
  );
  if (!s) return;
  if (b.reposicao) {
    if (!uuid.test(b.reposicao) || lista.length !== 1) return;
    const r = await db.query(
      `SELECT 1 FROM reservas r JOIN ocorrencias o ON o.id=r.ocorrencia JOIN servicos s ON s.id=o.servico
 WHERE r.id=$1 AND r.paciente=$2 AND s.modalidade=$3 AND r.estado IN ('falta','cancelada') AND NOT EXISTS(SELECT 1 FROM reservas WHERE reposicao=r.id AND estado NOT IN ('cancelada','remarcada'))`,
      [b.reposicao, s.paciente, s.modalidade],
    );
    if (!r.rowCount) return;
  }
  // A prévia executa as mesmas restrições da gravação e desfaz a simulação.
  await db.query("SAVEPOINT previa");
  let serie = mudar?.alvo.serie;
  if (!serie) {
    const result = await db.query(
      "INSERT INTO series(paciente,servico,profissional,sala,inicio,termino,dias,horario,frequencia) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING id",
      [
        s.paciente,
        s.id,
        s.profissional,
        s.sala,
        b.inicio,
        b.termino,
        b.dias,
        b.horario,
        b.frequencia,
      ],
    );
    serie = result.rows[0].id;
  }
  for (const item of lista)
    if (item.anterior) await liberar(db, item.anterior, "remarcada", "");
  const previa = [];
  for (const item of lista) {
    const { h, conflitos, feriados, ocorrencia } = await verificar(
      db,
      s,
      item.inicio,
    );
    const alternativas: string[] = [];
    if (conflitos.length && h.futuro) {
      for (const minutos of [60, 120, 180, 240]) {
        const tentativa = new Date(
          Date.parse(item.inicio + "Z") + minutos * 60000,
        )
          .toISOString()
          .slice(0, 16);
        if (tentativa.slice(0, 10) !== item.inicio.slice(0, 10)) break;
        const op = await verificar(db, s, tentativa);
        if (!op.conflitos.length && !op.feriados.length)
          alternativas.push(tentativa);
        if (alternativas.length === 2) break;
      }
    }
    previa.push({ ...item, fim: h.fim, conflitos, feriados, alternativas });
    if (conflitos.length) continue;
    let turma = ocorrencia;
    if (!turma) {
      const result = await db.query(
        "INSERT INTO ocorrencias(servico,profissional,sala,equipamento,periodo,capacidade) VALUES($1,$2,$3,$4,$5,$6) RETURNING id",
        [s.id, s.profissional, s.sala, s.equipamento, h.periodo, s.capacidade],
      );
      turma = result.rows[0].id;
    }
    await db.query(
      "INSERT INTO reservas(serie,ocorrencia,paciente,periodo,anterior,reposicao) VALUES($1,$2,$3,$4,$5,$6)",
      [
        serie,
        turma,
        s.paciente,
        h.periodo,
        item.anterior ?? null,
        item.reposicao || b.reposicao || null,
      ],
    );
    await db.query(
      "UPDATE espera SET estado='atendida' WHERE paciente=$1 AND estado='aguardando' AND ocorrencia IN (SELECT id FROM ocorrencias WHERE servico=$2 AND profissional=$3 AND sala=$4 AND periodo=$5)",
      [s.paciente, s.id, s.profissional, s.sala, h.periodo],
    );
  }
  const confirmacao = hash(
    JSON.stringify([autor.id, s, { ...b, confirmacao: "" }, previa]),
  );
  const livre = previa.every((d) => !d.conflitos.length);
  if (!livre || confirmacao !== b.confirmacao) {
    await db.query("ROLLBACK TO SAVEPOINT previa");
    return {
      dados: {
        previa,
        confirmacao: livre ? confirmacao : "",
        erro: b.confirmacao
          ? "A disponibilidade mudou. Confira a nova prévia."
          : "",
      },
    };
  }
  return { dados: { id: serie, previa, gravada: true } };
}

export async function agenda(
  db: PoolClient,
  autor: Conta,
  rota: RotaAgenda,
  b: Campos,
) {
  if (rota === "agenda/listar") {
    if (await permite(db, autor, "agenda.ler")) return listar(db, b, "");
    if (await permite(db, autor, "agenda.propria", "", "", autor.id))
      return listar(db, b, autor.id);
    return;
  }
  if (!(await permite(db, autor, "agenda.editar"))) return;
  // Uma unidade. Serializa também bloqueios e contagem de vagas entre processos.
  await db.query("SELECT pg_advisory_xact_lock(4104)");
  if (rota === "agenda/planejar") return planejar(db, autor, b);
  if (rota === "agenda/estado") return estado(db, b);
  if (rota === "agenda/espera") return espera(db, b);
  return configurar(db, rota, b);
}
