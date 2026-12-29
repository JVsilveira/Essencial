import { avaliacao, rotasAvaliacao, RotaAvaliacao } from "./avaliacao";
import {
  Controller,
  Post,
  HttpCode,
  Req,
  Res,
  HttpException,
} from "@nestjs/common";
import {
  ApiBody,
  ApiCookieAuth,
  ApiHeader,
  ApiOkResponse,
  ApiTags,
} from "@nestjs/swagger";
import type { Request, Response } from "express";
import { Pool, PoolClient } from "pg";
import { generateSecret, verifySync } from "otplib";
import { gerar, hash, senha, abrir, cifrar } from "./segredos";
import {
  auditar,
  Conta,
  acoes,
  funcoes,
  modalidades,
  permite,
  uuid,
} from "./politica";
import { loginValido } from "./provisionar";

const cookie = "__Host-essencial";
const options = {
  secure: true,
  httpOnly: true,
  sameSite: "strict" as const,
  path: "/",
};
import { crm, rotasCrm, RotaCrm } from "./crm";
import { agenda, rotasAgenda, RotaAgenda } from "./agenda";
import { prontuario, rotasProntuario, RotaProntuario } from "./prontuario";
import { financeiro, rotasFinanceiro, RotaFinanceiro } from "./financeiro";
import { fuso } from "./config";
import { hoje, camposHoje } from "./hoje";
const campos = {
  hoje: camposHoje,
  ...rotasFinanceiro,
  ...rotasAvaliacao,
  ...rotasProntuario,
  ...rotasAgenda,
  ...rotasCrm,
  ativar: ["login", "convite", "senha", "codigo"],
  entrar: ["login", "senha", "codigo"],
  recuperar: ["login", "senha", "recuperacao"],
  perfil: [],
  sair: [],
  contas: [],
  auditoria: [],
  permissoes: ["alvo", "funcoes"],
  habilitar: ["alvo", "modalidade"],
  desligar: ["alvo"],
  verificar: ["acao", "paciente", "modalidade", "profissional"],
};
type Rota = keyof typeof campos;
function endpoint(rota: Rota) {
  const fields: string[] = [...campos[rota]];
  const properties = Object.fromEntries(
    fields.map((f) => [
      f,
      f === "funcoes"
        ? { type: "array", items: { type: "string", enum: funcoes } }
        : rota === "prontuario/fisioterapia" && f === "metas"
          ? {
              type: "string",
              description:
                "JSON com 1 a 12 objetivos. Cada item contém atividade, regiao, lado, unidade, inicial, meta, prazo (AAAA-MM-DD) e valor, todos em texto.",
            }
          : {
              type: "string",
              ...(f === "senha" ? { format: "password" } : {}),
            },
    ]),
  );
  return (target: object, name: string, descriptor: PropertyDescriptor) => {
    Post(rota)(target, name, descriptor);
    HttpCode(200)(target, name, descriptor);
    ApiBody({
      schema: {
        type: "object",
        properties,
        required: fields,
        additionalProperties: false,
      },
    })(target, name, descriptor);
    ApiOkResponse({ description: "Operação autorizada" })(
      target,
      name,
      descriptor,
    );
    if (!fields.includes("login"))
      ApiCookieAuth(cookie)(target, name, descriptor);
  };
}
const tokenValido = /^[a-f0-9]{64}$/;
async function limite(db: PoolClient, chave: string, max: number) {
  const {
    rows: [row],
  } = await db.query(
    `INSERT INTO tentativas(chave) VALUES($1)
 ON CONFLICT(chave) DO UPDATE SET
 total=CASE WHEN tentativas.inicio < now()-interval '10 minutes' THEN 1 ELSE least(tentativas.total+1,1000) END,
 inicio=CASE WHEN tentativas.inicio < now()-interval '10 minutes' THEN now() ELSE tentativas.inicio END RETURNING total`,
    [chave],
  );
  return row.total <= max;
}
async function autenticar(
  db: PoolClient,
  key: Buffer,
  rota: Rota,
  conta: Conta | undefined,
  body: Record<string, string>,
) {
  const { login, senha: password, convite, codigo, recuperacao } = body;
  if (!login || !password || password.length < 12 || password.length > 128)
    return;
  if (!conta?.ativa) {
    await senha(password);
    return;
  }
  if (rota === "ativar") {
    if (!convite || !conta.valido || hash(convite) !== conta.convite) return;
  } else if (!conta.senha || !(await senha(password, conta.senha))) return;
  if (rota === "recuperar") {
    if (!recuperacao || hash(recuperacao) !== conta.recuperacao) return;
    const segredo = generateSecret();
    const novo = gerar();
    await db.query(
      "UPDATE contas SET senha=NULL,recuperacao=NULL,convite=$2,validade=now()+interval '15 minutes',segredo=$3,passo=-1 WHERE id=$1",
      [conta.id, hash(novo), cifrar(key, login, segredo)],
    );
    await db.query("DELETE FROM sessoes WHERE conta=$1", [conta.id]);
    return { dados: { convite: novo, segredo } };
  }
  if (!codigo || !/^\d{6}$/.test(codigo)) return;
  const result = verifySync({
    secret: abrir(key, login, conta.segredo),
    token: codigo,
  });
  if (
    !result.valid ||
    !("timeStep" in result) ||
    result.timeStep <= Number(conta.passo)
  )
    return;
  const novo = rota === "ativar" ? gerar() : null;
  if (novo) {
    await db.query(
      "UPDATE contas SET senha=$2,convite=NULL,validade=NULL,recuperacao=$3 WHERE id=$1",
      [conta.id, await senha(password), hash(novo)],
    );
  }
  await db.query("UPDATE contas SET passo=$2 WHERE id=$1", [
    conta.id,
    result.timeStep,
  ]);
  const token = gerar();
  await db.query("INSERT INTO sessoes(token,conta) VALUES($1,$2)", [
    hash(token),
    conta.id,
  ]);
  await db.query("DELETE FROM tentativas WHERE chave=$1", [hash(login)]);
  return {
    token,
    dados: {
      login,
      id: conta.id,
      funcoes: conta.funcoes,
      recuperacao: novo,
      fuso: process.env.CLINIC_TIMEZONE,
    },
  };
}

export function acesso(pool: Pool, key: Buffer) {
  @Controller("api/acesso")
  @ApiTags("Acesso")
  @ApiHeader({
    name: "X-Essencial",
    required: true,
    description: "Enviar 1 com Origin local autorizado",
  })
  class Acesso {
    private async executar(rota: Rota, req: Request, res: Response) {
      const db = await pool.connect();
      let autor: Conta | undefined;
      let alvo: string | null = null;
      let acao: string = rota;
      let detalhe: string | null = null;
      let status = 403;
      const body = req.body;
      const token = req.headers.cookie
        ?.split(/;\s*/)
        .find((c) => c.startsWith(cookie + "="))
        ?.slice(cookie.length + 1);
      const sessao = token && tokenValido.test(token) ? hash(token) : "";
      const processar = async () => {
        if (
          req.get("X-Essencial") !== "1" ||
          req.get("Origin") !== "http://127.0.0.1:5173" ||
          !req.is("application/json")
        )
          return;
        if (
          !body ||
          typeof body !== "object" ||
          Array.isArray(body) ||
          Object.keys(body).length !== campos[rota].length ||
          !campos[rota].every((f) =>
            f === "funcoes"
              ? Array.isArray(body[f])
              : typeof body[f] === "string" &&
                body[f].length <= (rota in rotasProntuario ? 4000 : 256),
          )
        )
          return;
        if (campos[rota].some((f) => f === "login")) {
          if (!loginValido.test(body.login)) return;
          if (
            !(await limite(db, "local", 60)) ||
            !(await limite(db, hash(body.login), 5))
          ) {
            status = 429;
            return;
          }
          const result = await db.query(
            "SELECT *,validade>now() AS valido FROM contas WHERE login=$1 FOR UPDATE",
            [body.login],
          );
          autor = result.rows[0];
          return autenticar(db, key, rota, autor, body);
        }
        const result = await db.query(
          `SELECT c.* FROM contas c JOIN sessoes s ON s.conta=c.id
 WHERE s.token=$1 AND c.ativa AND s.atividade>now()-interval '15 minutes' AND s.criada>now()-interval '8 hours' FOR UPDATE OF c,s`,
          [sessao],
        );
        autor = result.rows[0];
        if (!autor) {
          status = 401;
          return;
        }
        if (rota === "hoje") {
          const resposta = await hoje(db, autor, body);
          if (resposta) acao = "hoje/" + body.bloco;
          return resposta;
        }
        if (rota in rotasFinanceiro) {
          if (
            rota === "financeiro/estornar" &&
            body.senha &&
            !(await limite(db, hash(autor.login), 5))
          ) {
            status = 429;
            return;
          }
          const resposta = await financeiro(
            db,
            autor,
            rota as RotaFinanceiro,
            body,
          );
          alvo =
            resposta && "id" in resposta.dados
              ? resposta.dados.id
              : uuid.test(body.alvo)
                ? body.alvo
                : null;
          if (resposta && "erro" in resposta.dados)
            detalhe = "Operação recusada";
          return resposta;
        }
        if (rota === "prontuario/concluir" || rota === "agenda/estado")
          await db.query("SELECT set_config('essencial.fuso',$1,true)", [
            fuso(),
          ]);
        if (rota in rotasAvaliacao) {
          alvo = uuid.test(body.reserva)
            ? body.reserva
            : uuid.test(body.paciente)
              ? body.paciente
              : null;
          const resposta = await avaliacao(
            db,
            autor,
            rota as RotaAvaliacao,
            body,
          );
          if (resposta && "erro" in resposta.dados)
            detalhe =
              resposta.dados.erro === "Conflito de versão"
                ? resposta.dados.erro
                : "Dados inválidos";
          return resposta;
        }
        if (rota in rotasProntuario) {
          alvo = uuid.test(body.reserva)
            ? body.reserva
            : uuid.test(body.paciente)
              ? body.paciente
              : null;
          const resposta = await prontuario(
            db,
            autor,
            rota as RotaProntuario,
            body,
          );
          if (resposta && "erro" in resposta.dados)
            detalhe =
              rota === "prontuario/sequencia"
                ? "Sequência duplicada"
                : "Conflito de versão";
          return resposta;
        }
        if (rota in rotasAgenda) {
          alvo = uuid.test(body.alvo) ? body.alvo : null;
          const resposta = await agenda(db, autor, rota as RotaAgenda, body);
          if (resposta?.dados.id) alvo = resposta.dados.id;
          if (rota === "agenda/planejar" && !resposta?.dados.id)
            acao = "agenda/previa";
          if (resposta?.dados.erro) detalhe = "Operação recusada";
          return resposta;
        }
        if (rota in rotasCrm) {
          alvo = uuid.test(body.alvo) ? body.alvo : null;
          const resposta = await crm(db, autor, rota as RotaCrm, body);
          if (resposta && "duplicados" in resposta.dados)
            detalhe = "Revisão de duplicidade";
          if (resposta && "id" in resposta.dados && resposta.dados.id)
            alvo = resposta.dados.id;
          return resposta;
        }
        if (rota === "perfil")
          return {
            dados: {
              id: autor.id,
              login: autor.login,
              funcoes: autor.funcoes,
              fuso: process.env.CLINIC_TIMEZONE,
            },
          };
        if (rota === "sair") {
          await db.query("DELETE FROM sessoes WHERE token=$1", [sessao]);
          return { dados: {} };
        }
        if (rota === "verificar") {
          alvo = uuid.test(body.paciente) ? body.paciente : null;
          if (acoes.includes(body.acao)) acao = body.acao;
          if (
            !(await permite(
              db,
              autor,
              body.acao,
              body.paciente,
              body.modalidade,
              body.profissional,
            ))
          )
            return;
          return { dados: { permitido: true } };
        }
        if (rota === "contas") {
          acao = "contas.ler";
          if (!(await permite(db, autor, "contas.ler"))) return;
          const { rows } = await db.query(
            "SELECT id,login,ativa,funcoes FROM contas ORDER BY login",
          );
          return { dados: { contas: rows } };
        }
        if (rota === "auditoria") {
          acao = "auditoria.ler";
          if (!(await permite(db, autor, "auditoria.ler"))) return;
          const { rows } = await db.query(
            "SELECT momento,autor,acao,alvo,resultado,detalhe FROM auditoria ORDER BY momento DESC LIMIT 50",
          );
          return { dados: { eventos: rows } };
        }
        acao = rota === "desligar" ? "contas.desligar" : "permissoes.editar";
        if (!uuid.test(body.alvo)) return;
        alvo = body.alvo;
        if (autor.id === alvo || !(await permite(db, autor, acao))) return;
        const {
          rows: [destino],
        } = await db.query(
          "SELECT funcoes FROM contas WHERE id=$1 AND ativa FOR UPDATE",
          [alvo],
        );
        if (!destino) return;
        if (rota === "habilitar") {
          if (
            !destino.funcoes.includes("profissional") ||
            !modalidades.includes(body.modalidade)
          )
            return;
          await db.query(
            "INSERT INTO habilitacoes VALUES($1,$2) ON CONFLICT DO NOTHING",
            [alvo, body.modalidade],
          );
          detalhe = body.modalidade;
          return { dados: {} };
        }
        if (rota === "permissoes") {
          const roles: string[] = body.funcoes;
          if (
            roles.length > 4 ||
            new Set(roles).size !== roles.length ||
            !roles.every((f) => funcoes.includes(f) && f !== "tecnica") ||
            destino.funcoes.includes("tecnica")
          )
            return;
          detalhe = destino.funcoes.join(",") + " → " + roles.join(",");
          await db.query("UPDATE contas SET funcoes=$2 WHERE id=$1", [
            alvo,
            roles,
          ]);
        } else {
          await db.query(
            "UPDATE contas SET ativa=false,funcoes='{}',recuperacao=NULL,convite=NULL WHERE id=$1",
            [alvo],
          );
        }
        await db.query("DELETE FROM sessoes WHERE conta=$1", [alvo]);
        return { dados: {} };
      };
      try {
        await db.query("BEGIN");
        const result = await processar();
        if (
          result &&
          sessao &&
          !campos[rota].some((f) => f === "login") &&
          rota !== "sair"
        ) {
          await db.query("UPDATE sessoes SET atividade=now() WHERE token=$1", [
            sessao,
          ]);
        }
        await auditar(
          db,
          autor?.id ?? null,
          acao,
          alvo,
          !!result && !("erro" in result.dados && result.dados.erro),
          detalhe,
        );
        await db.query("COMMIT");

        if (detalhe === "Dados inválidos")
          throw new HttpException("Dados inválidos", 400);
        if (
          result &&
          (detalhe === "Conflito de versão" ||
            detalhe === "Sequência duplicada")
        )
          throw new HttpException("Conflito", 409);
        if (!result) {
          if (status === 401) res.clearCookie(cookie, options);
          throw new HttpException("Acesso recusado", status);
        }
        if ("token" in result && result.token)
          res.cookie(cookie, result.token, options);
        else if (rota === "sair" || rota === "recuperar")
          res.clearCookie(cookie, options);
        return result.dados;
      } catch (error) {
        if (!(error instanceof HttpException)) await db.query("ROLLBACK");
        throw error;
      } finally {
        db.release();
      }
    }
    @endpoint("hoje") painel(
      @Req() req: Request,
      @Res({ passthrough: true }) res: Response,
    ) {
      return this.executar("hoje", req, res);
    }
    @endpoint("avaliacao/historico") avaliacaohistorico(
      @Req() req: Request,
      @Res({ passthrough: true }) res: Response,
    ) {
      return this.executar("avaliacao/historico", req, res);
    }
    @endpoint("avaliacao/coleta") avaliacaocoleta(
      @Req() req: Request,
      @Res({ passthrough: true }) res: Response,
    ) {
      return this.executar("avaliacao/coleta", req, res);
    }
    @endpoint("avaliacao/registrar") avaliacaoregistrar(
      @Req() req: Request,
      @Res({ passthrough: true }) res: Response,
    ) {
      return this.executar("avaliacao/registrar", req, res);
    }
    @endpoint("avaliacao/adendo") avaliacaoadendo(
      @Req() req: Request,
      @Res({ passthrough: true }) res: Response,
    ) {
      return this.executar("avaliacao/adendo", req, res);
    }
    @endpoint("financeiro/sessoes") financeirosessoes(
      @Req() req: Request,
      @Res({ passthrough: true }) res: Response,
    ) {
      return this.executar("financeiro/sessoes", req, res);
    }
    @endpoint("financeiro/listar") financeirolistar(
      @Req() req: Request,
      @Res({ passthrough: true }) res: Response,
    ) {
      return this.executar("financeiro/listar", req, res);
    }
    @endpoint("financeiro/caixa") financeirocaixa(
      @Req() req: Request,
      @Res({ passthrough: true }) res: Response,
    ) {
      return this.executar("financeiro/caixa", req, res);
    }
    @endpoint("financeiro/contrato") financeirocontrato(
      @Req() req: Request,
      @Res({ passthrough: true }) res: Response,
    ) {
      return this.executar("financeiro/contrato", req, res);
    }
    @endpoint("financeiro/despesa") financeirodespesa(
      @Req() req: Request,
      @Res({ passthrough: true }) res: Response,
    ) {
      return this.executar("financeiro/despesa", req, res);
    }
    @endpoint("financeiro/baixa") financeirobaixa(
      @Req() req: Request,
      @Res({ passthrough: true }) res: Response,
    ) {
      return this.executar("financeiro/baixa", req, res);
    }
    @endpoint("financeiro/conferir") financeiroconferir(
      @Req() req: Request,
      @Res({ passthrough: true }) res: Response,
    ) {
      return this.executar("financeiro/conferir", req, res);
    }
    @endpoint("financeiro/pedir") financeiropedir(
      @Req() req: Request,
      @Res({ passthrough: true }) res: Response,
    ) {
      return this.executar("financeiro/pedir", req, res);
    }
    @endpoint("financeiro/estornar") financeiroestornar(
      @Req() req: Request,
      @Res({ passthrough: true }) res: Response,
    ) {
      return this.executar("financeiro/estornar", req, res);
    }
    @endpoint("financeiro/revisar") financeirorevisar(
      @Req() req: Request,
      @Res({ passthrough: true }) res: Response,
    ) {
      return this.executar("financeiro/revisar", req, res);
    }
    @endpoint("financeiro/resolver") financeiroresolver(
      @Req() req: Request,
      @Res({ passthrough: true }) res: Response,
    ) {
      return this.executar("financeiro/resolver", req, res);
    }
    @endpoint("prontuario/sequencia") prontuariosequencia(
      @Req() req: Request,
      @Res({ passthrough: true }) res: Response,
    ) {
      return this.executar("prontuario/sequencia", req, res);
    }
    @endpoint("prontuario/fisioterapia") prontuariofisioterapia(
      @Req() req: Request,
      @Res({ passthrough: true }) res: Response,
    ) {
      return this.executar("prontuario/fisioterapia", req, res);
    }
    @endpoint("prontuario/acupuntura") prontuarioacupuntura(
      @Req() req: Request,
      @Res({ passthrough: true }) res: Response,
    ) {
      return this.executar("prontuario/acupuntura", req, res);
    }
    @endpoint("prontuario/pilates") prontuariopilates(
      @Req() req: Request,
      @Res({ passthrough: true }) res: Response,
    ) {
      return this.executar("prontuario/pilates", req, res);
    }
    @endpoint("prontuario/pacientes") prontuariopacientes(
      @Req() req: Request,
      @Res({ passthrough: true }) res: Response,
    ) {
      return this.executar("prontuario/pacientes", req, res);
    }
    @endpoint("prontuario/historico") prontuariohistorico(
      @Req() req: Request,
      @Res({ passthrough: true }) res: Response,
    ) {
      return this.executar("prontuario/historico", req, res);
    }
    @endpoint("prontuario/copia") prontuariocopia(
      @Req() req: Request,
      @Res({ passthrough: true }) res: Response,
    ) {
      return this.executar("prontuario/copia", req, res);
    }
    @endpoint("prontuario/rascunho") prontuariorascunho(
      @Req() req: Request,
      @Res({ passthrough: true }) res: Response,
    ) {
      return this.executar("prontuario/rascunho", req, res);
    }
    @endpoint("prontuario/revisar") prontuariorevisar(
      @Req() req: Request,
      @Res({ passthrough: true }) res: Response,
    ) {
      return this.executar("prontuario/revisar", req, res);
    }
    @endpoint("prontuario/concluir") prontuarioconcluir(
      @Req() req: Request,
      @Res({ passthrough: true }) res: Response,
    ) {
      return this.executar("prontuario/concluir", req, res);
    }
    @endpoint("prontuario/adendo") prontuarioadendo(
      @Req() req: Request,
      @Res({ passthrough: true }) res: Response,
    ) {
      return this.executar("prontuario/adendo", req, res);
    }
    @endpoint("agenda/listar") agendalistar(
      @Req() req: Request,
      @Res({ passthrough: true }) res: Response,
    ) {
      return this.executar("agenda/listar", req, res);
    }
    @endpoint("agenda/recurso") agendarecurso(
      @Req() req: Request,
      @Res({ passthrough: true }) res: Response,
    ) {
      return this.executar("agenda/recurso", req, res);
    }
    @endpoint("agenda/servico") agendaservico(
      @Req() req: Request,
      @Res({ passthrough: true }) res: Response,
    ) {
      return this.executar("agenda/servico", req, res);
    }
    @endpoint("agenda/bloqueio") agendabloqueio(
      @Req() req: Request,
      @Res({ passthrough: true }) res: Response,
    ) {
      return this.executar("agenda/bloqueio", req, res);
    }
    @endpoint("agenda/liberar") agendaliberar(
      @Req() req: Request,
      @Res({ passthrough: true }) res: Response,
    ) {
      return this.executar("agenda/liberar", req, res);
    }
    @endpoint("agenda/planejar") agendaplanejar(
      @Req() req: Request,
      @Res({ passthrough: true }) res: Response,
    ) {
      return this.executar("agenda/planejar", req, res);
    }
    @endpoint("agenda/estado") agendaestado(
      @Req() req: Request,
      @Res({ passthrough: true }) res: Response,
    ) {
      return this.executar("agenda/estado", req, res);
    }
    @endpoint("agenda/espera") agendaespera(
      @Req() req: Request,
      @Res({ passthrough: true }) res: Response,
    ) {
      return this.executar("agenda/espera", req, res);
    }
    @endpoint("crm/buscar") buscar(
      @Req() req: Request,
      @Res({ passthrough: true }) res: Response,
    ) {
      return this.executar("crm/buscar", req, res);
    }
    @endpoint("crm/abrir") abrir(
      @Req() req: Request,
      @Res({ passthrough: true }) res: Response,
    ) {
      return this.executar("crm/abrir", req, res);
    }
    @endpoint("crm/salvar") salvar(
      @Req() req: Request,
      @Res({ passthrough: true }) res: Response,
    ) {
      return this.executar("crm/salvar", req, res);
    }
    @endpoint("crm/converter") converter(
      @Req() req: Request,
      @Res({ passthrough: true }) res: Response,
    ) {
      return this.executar("crm/converter", req, res);
    }
    @endpoint("crm/estado") estado(
      @Req() req: Request,
      @Res({ passthrough: true }) res: Response,
    ) {
      return this.executar("crm/estado", req, res);
    }
    @endpoint("crm/pedido") pedido(
      @Req() req: Request,
      @Res({ passthrough: true }) res: Response,
    ) {
      return this.executar("crm/pedido", req, res);
    }
    @endpoint("crm/atender") atender(
      @Req() req: Request,
      @Res({ passthrough: true }) res: Response,
    ) {
      return this.executar("crm/atender", req, res);
    }
    @endpoint("ativar") ativar(
      @Req() req: Request,
      @Res({ passthrough: true }) res: Response,
    ) {
      return this.executar("ativar", req, res);
    }
    @endpoint("entrar") entrar(
      @Req() req: Request,
      @Res({ passthrough: true }) res: Response,
    ) {
      return this.executar("entrar", req, res);
    }
    @endpoint("recuperar") recuperar(
      @Req() req: Request,
      @Res({ passthrough: true }) res: Response,
    ) {
      return this.executar("recuperar", req, res);
    }
    @endpoint("perfil") perfil(
      @Req() req: Request,
      @Res({ passthrough: true }) res: Response,
    ) {
      return this.executar("perfil", req, res);
    }
    @endpoint("sair") sair(
      @Req() req: Request,
      @Res({ passthrough: true }) res: Response,
    ) {
      return this.executar("sair", req, res);
    }
    @endpoint("contas") contas(
      @Req() req: Request,
      @Res({ passthrough: true }) res: Response,
    ) {
      return this.executar("contas", req, res);
    }
    @endpoint("auditoria") auditoria(
      @Req() req: Request,
      @Res({ passthrough: true }) res: Response,
    ) {
      return this.executar("auditoria", req, res);
    }
    @endpoint("permissoes") permissoes(
      @Req() req: Request,
      @Res({ passthrough: true }) res: Response,
    ) {
      return this.executar("permissoes", req, res);
    }
    @endpoint("habilitar") habilitar(
      @Req() req: Request,
      @Res({ passthrough: true }) res: Response,
    ) {
      return this.executar("habilitar", req, res);
    }
    @endpoint("desligar") desligar(
      @Req() req: Request,
      @Res({ passthrough: true }) res: Response,
    ) {
      return this.executar("desligar", req, res);
    }
    @endpoint("verificar") verificar(
      @Req() req: Request,
      @Res({ passthrough: true }) res: Response,
    ) {
      return this.executar("verificar", req, res);
    }
  }
  return Acesso;
}
