import type { PoolClient } from "pg";
import { Conta, permite, uuid, modalidades } from "./politica";
import { hash } from "./segredos";

const campos = [
  "nome",
  "telefone",
  "origem",
  "horario",
  "responsavel",
  "acao",
  "retorno",
  "contato",
  "telefone_contato",
  "representante",
  "representacao",
  "aviso",
  "divulgacao",
];
export const rotasCrm = {
  "crm/buscar": ["busca"],
  "crm/abrir": ["alvo"],
  "crm/salvar": ["alvo", "versao", "confirmacao", ...campos],
  "crm/converter": ["alvo", "profissional", "modalidade", "confirmacao"],
  "crm/estado": ["alvo", "estado"],
  "crm/pedido": ["alvo", "tipo", "solicitante", "prazo", "responsavel"],
  "crm/atender": ["alvo", "pedido", "verificacao"],
};
export type RotaCrm = keyof typeof rotasCrm;
const normalizar = (texto: string) =>
  texto
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
const telefone = (texto: string) =>
  /^[\d()+ .-]+$/.test(texto) ? texto.replace(/\D/g, "") : "";
const data = (texto: string) =>
  /^\d{4}-\d\d-\d\d$/.test(texto) &&
  texto.slice(0, 4) !== "0000" &&
  new Date(texto).toJSON()?.slice(0, 10) === texto;
const equipe =
  "FROM contas WHERE ativa AND senha IS NOT NULL AND 'recepcao'=ANY(funcoes)";
const candidatos = async (
  db: PoolClient,
  nome: string,
  numero: string,
  alvo: string,
) => {
  const { rows } = await db.query(
    `SELECT id,nome,right(telefone,4) AS final,estado,versao,
 EXISTS(SELECT 1 FROM pacientes p WHERE p.id=c.id) AS paciente
 FROM cadastros c WHERE (busca=$1 OR telefone=$2) AND id::text<>$3 ORDER BY id`,
    [normalizar(nome), numero, alvo],
  );
  const confirmacao = hash(
    JSON.stringify([normalizar(nome), numero, alvo, rows]),
  );
  return {
    duplicados: rows.map(({ nome, final, estado, paciente }) => ({
      nome,
      final,
      estado,
      paciente,
    })),
    confirmacao,
  };
};

export async function crm(
  db: PoolClient,
  autor: Conta,
  rota: RotaCrm,
  body: Record<string, string>,
) {
  if (Object.values(body).some((v) => v.includes("\0"))) return;
  const b = Object.fromEntries(
    Object.entries(body).map(([k, v]) => [k, v.trim()]),
  ) as Record<string, string>;
  const id = b.alvo!;
  const ler = rota === "crm/buscar" || rota === "crm/abrir";
  const acao = ler ? "cadastro.ler" : "cadastro.editar";
  if (!(await permite(db, autor, acao))) return;
  if (
    ["crm/salvar", "crm/estado", "crm/converter"].includes(rota) &&
    !(await permite(db, autor, "contatos.editar"))
  )
    return;
  if (rota === "crm/buscar") {
    if (!(await permite(db, autor, "contatos.ler"))) return;
    const busca = normalizar(b.busca!);
    const { rows } = await db.query(
      `SELECT c.id,nome,right(telefone,4) AS final,estado,acao,retorno::text,
 p.id IS NOT NULL AS paciente FROM cadastros c LEFT JOIN pacientes p USING(id)
 WHERE strpos(busca,$1)>0 OR ($2<>'' AND strpos(telefone,$2)>0)
 ORDER BY retorno,nome,id LIMIT 100`,
      [busca, telefone(b.busca!)],
    );
    const equipeAtiva = await db.query(
      "SELECT id,login " + equipe + " ORDER BY login",
    );
    const profissionais =
      await db.query(`SELECT id,login,modalidade FROM contas JOIN habilitacoes ON profissional=id
 WHERE ativa AND senha IS NOT NULL AND 'profissional'=ANY(funcoes) ORDER BY login,modalidade`);
    return {
      dados: {
        lista: rows,
        equipe: equipeAtiva.rows,
        profissionais: profissionais.rows,
      },
    };
  }
  if ((!id && rota !== "crm/salvar") || (id && !uuid.test(id))) return;
  // Serializa a revisão de coincidências com a gravação, inclusive para novos cadastros.
  if (rota === "crm/salvar" || rota === "crm/converter")
    await db.query("SELECT pg_advisory_xact_lock(303)");
  const {
    rows: [cadastro],
  } = await db.query(
    `SELECT id,${campos.join(",")},retorno::text AS retorno,estado,versao,
 EXISTS(SELECT 1 FROM pacientes p WHERE p.id=c.id) AS paciente FROM cadastros c WHERE id::text=$1 FOR UPDATE`,
    [id],
  );
  if (id && !cadastro) return;
  if (rota === "crm/abrir") {
    const pedidos = await db.query(
      `SELECT p.id,tipo,solicitante,prazo::text,login AS responsavel,verificacao,concluido
 FROM pedidos p JOIN contas c ON c.id=p.responsavel WHERE cadastro=$1 ORDER BY prazo`,
      [id],
    );
    const historico = await db.query(
      `SELECT momento,login,evento,pedido FROM historico JOIN contas ON autor=id WHERE cadastro=$1 ORDER BY numero DESC`,
      [id],
    );
    const vinculos = await db.query(
      "SELECT login,modalidade FROM vinculos JOIN contas ON id=profissional WHERE paciente=$1",
      [id],
    );
    return {
      dados: {
        cadastro,
        pedidos: pedidos.rows,
        historico: historico.rows,
        vinculos: vinculos.rows,
      },
    };
  }
  if (rota === "crm/converter" && cadastro.paciente) {
    const vinculo = await db.query(
      "SELECT 1 FROM vinculos WHERE paciente=$1 AND profissional::text=$2 AND modalidade=$3",
      [id, b.profissional, b.modalidade],
    );
    if (!vinculo.rowCount) return;
    return { dados: { id, paciente: true } };
  }
  if (
    cadastro?.estado === "arquivado" &&
    !["crm/pedido", "crm/atender"].includes(rota)
  )
    return;
  let alvo = id;
  let evento = "";
  let pedido = null;
  if (rota === "crm/salvar" || rota === "crm/pedido") {
    if (
      !uuid.test(b.responsavel!) ||
      !(
        await db.query("SELECT 1 " + equipe + " AND id=$1 FOR SHARE", [
          b.responsavel,
        ])
      ).rowCount
    )
      return;
  }
  if (rota === "crm/salvar") {
    if (b.versao !== String(cadastro?.versao ?? 0)) return;
    b.telefone = telefone(b.telefone!);
    if (b.telefone_contato && !telefone(b.telefone_contato)) return;
    b.telefone_contato = telefone(b.telefone_contato!);
    if (
      !normalizar(b.nome!) ||
      !/^\d{10,11}$/.test(b.telefone) ||
      !data(b.retorno!) ||
      !["Instagram", "Indicação", "Outro"].includes(b.origem!) ||
      !["Manhã", "Tarde", "Noite", "Flexível"].includes(b.horario!) ||
      ![
        "Ligar",
        "Confirmar horário",
        "Enviar horários",
        "Aguardar retorno",
      ].includes(b.acao!) ||
      !["", "v1"].includes(b.aviso!) ||
      !["", "Autorizada", "Revogada"].includes(b.divulgacao!) ||
      Boolean(b.contato) !== Boolean(b.telefone_contato) ||
      (b.contato && !/^\d{10,11}$/.test(b.telefone_contato)) ||
      Boolean(b.representante) !== Boolean(b.representacao) ||
      !["", "Poder familiar", "Tutela", "Curatela", "Procuração"].includes(
        b.representacao!,
      )
    )
      return;
    const revisao = await candidatos(db, b.nome!, b.telefone, id);
    if (revisao.duplicados.length && revisao.confirmacao !== b.confirmacao)
      return { dados: revisao };
    const valores = [...campos.map((c) => b[c]), normalizar(b.nome!)];
    if (id) {
      if (
        cadastro.representante !== b.representante ||
        cadastro.representacao !== b.representacao
      ) {
        const pendentes = await db.query(
          "SELECT 1 FROM pedidos WHERE cadastro=$1 AND solicitante='Representante' AND NOT concluido",
          [id],
        );
        if (pendentes.rowCount) return;
      }
      const colunas = [...campos, "busca"].map((c, i) => c + "=$" + (i + 1));
      await db.query(
        `UPDATE cadastros SET ${colunas.join(",")},versao=versao+1 WHERE id=$${valores.length + 1}`,
        [...valores, id],
      );
    } else {
      const { rows } = await db.query(
        `INSERT INTO cadastros(${campos.join(",")},busca) VALUES(${valores.map((_, i) => "$" + (i + 1))}) RETURNING id`,
        valores,
      );
      alvo = rows[0].id;
    }
    evento = id ? "Cadastro atualizado" : "Contato cadastrado";
    if (revisao.duplicados.length) evento += " · Duplicidade revisada";
    if (b.aviso !== (cadastro?.aviso ?? ""))
      evento += b.aviso ? " · Ciência do aviso v1" : " · Ciência removida";
    if (b.divulgacao !== (cadastro?.divulgacao ?? ""))
      evento += " · Divulgação " + (b.divulgacao || "sem autorização");
    if (
      b.representacao !== (cadastro?.representacao ?? "") ||
      b.representante !== (cadastro?.representante ?? "")
    )
      evento += " · Representação " + (b.representacao || "removida");
    evento += " · " + b.acao + " em " + b.retorno;
  } else if (rota === "crm/converter") {
    if (
      cadastro.estado !== "ativo" ||
      !uuid.test(b.profissional!) ||
      !modalidades.includes(b.modalidade!)
    )
      return;
    const habilitado = await db.query(
      `SELECT 1 FROM contas JOIN habilitacoes ON id=profissional
 WHERE ativa AND senha IS NOT NULL AND 'profissional'=ANY(funcoes) AND id=$1 AND modalidade=$2 FOR SHARE OF contas`,
      [b.profissional, b.modalidade],
    );
    if (!habilitado.rowCount) return;
    const revisao = await candidatos(db, cadastro.nome, cadastro.telefone, id);
    if (revisao.duplicados.length && revisao.confirmacao !== b.confirmacao)
      return { dados: revisao };
    await db.query("INSERT INTO pacientes(id) VALUES($1)", [id]);
    await db.query("INSERT INTO vinculos VALUES($1,$2,$3)", [
      b.profissional,
      b.modalidade,
      id,
    ]);
    evento =
      "Paciente cadastrado · " +
      b.modalidade +
      (revisao.duplicados.length ? " · Duplicidade revisada" : "");
  } else if (rota === "crm/estado") {
    if (
      !["ativo", "pausado", "arquivado"].includes(b.estado!) ||
      cadastro.estado === b.estado
    )
      return;
    await db.query(
      "UPDATE cadastros SET estado=$2,versao=versao+1 WHERE id=$1",
      [id, b.estado],
    );
    evento = (
      {
        ativo: "Retorno",
        pausado: "Pausa",
        arquivado: "Arquivamento",
      } as Record<string, string>
    )[b.estado!]!;
  } else if (rota === "crm/pedido") {
    if (
      !["acesso", "correcao"].includes(b.tipo!) ||
      !data(b.prazo!) ||
      !(
        b.solicitante === "Titular" ||
        (b.solicitante === "Representante" && cadastro.representante)
      )
    )
      return;
    const { rows } = await db.query(
      "INSERT INTO pedidos(cadastro,tipo,solicitante,prazo,responsavel) VALUES($1,$2,$3,$4,$5) RETURNING id",
      [id, b.tipo, b.solicitante, b.prazo, b.responsavel],
    );
    pedido = rows[0].id;
    evento =
      "Pedido de " +
      (b.tipo === "acesso" ? "acesso" : "correção") +
      " registrado";
  } else {
    if (!uuid.test(b.pedido!)) return;
    const {
      rows: [item],
    } = await db.query(
      "SELECT solicitante,verificacao FROM pedidos WHERE id=$1 AND cadastro=$2 AND responsavel=$3 AND NOT concluido",
      [b.pedido, id, autor.id],
    );
    if (!item) return;
    pedido = b.pedido;
    if (item.verificacao) {
      if (b.verificacao) return;
      await db.query("UPDATE pedidos SET concluido=true WHERE id=$1", [pedido]);
      evento = "Pedido concluído";
    } else {
      if (
        b.verificacao !==
          (item.solicitante === "Titular"
            ? "Documento conferido"
            : "Identidade e representação conferidas") ||
        (item.solicitante === "Representante" && !cadastro.representante)
      )
        return;
      await db.query("UPDATE pedidos SET verificacao=$2 WHERE id=$1", [
        pedido,
        b.verificacao,
      ]);
      evento = "Verificação registrada · " + b.verificacao;
    }
  }
  await db.query(
    "INSERT INTO historico(cadastro,pedido,autor,evento) VALUES($1,$2,$3,$4)",
    [alvo, pedido, autor.id, evento],
  );
  return {
    dados: {
      id: alvo,
      paciente: rota === "crm/converter" || !!cadastro?.paciente,
    },
  };
}
