import type { PoolClient } from "pg";

export const funcoes = [
  "recepcao",
  "profissional",
  "financeiro",
  "gestao",
  "tecnica",
];
export const modalidades = ["pilates", "acupuntura", "fisioterapia"];
export const uuid =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const matriz = new Map([
  [
    "recepcao",
    [
      "contatos.ler",
      "contatos.editar",
      "cadastro.ler",
      "cadastro.editar",
      "agenda.ler",
      "agenda.editar",
      "sessoes.ler",
    ],
  ],
  [
    "profissional",
    [
      "agenda.propria",
      "prontuario.ler",
      "prontuario.editar",
      "prontuario.exportar",
      "avaliacao.ler",
      "avaliacao.editar",
    ],
  ],
  [
    "financeiro",
    [
      "identificacao.minima",
      "cobrancas.ler",
      "cobrancas.editar",
      "caixa.ler",
      "caixa.editar",
      "despesas.ler",
      "despesas.editar",
    ],
  ],
  ["gestao", ["indicadores.ler", "aprovar", "fechar"]],
  [
    "tecnica",
    [
      "contas.ler",
      "permissoes.editar",
      "contas.desligar",
      "configuracao.editar",
      "manutencao",
      "auditoria.ler",
    ],
  ],
]);
export const acoes = [...matriz.values()].flat();
export type Conta = {
  id: string;
  login: string;
  funcoes: string[];
  ativa: boolean;
  senha: string | null;
  convite: string | null;
  valido: boolean;
  segredo: string;
  passo: string;
  recuperacao: string | null;
};
export async function permite(
  db: PoolClient,
  conta: Conta,
  acao: string,
  paciente = "",
  modalidade = "",
  profissional = "",
) {
  if (!conta.ativa || !conta.funcoes.some((f) => matriz.get(f)?.includes(acao)))
    return false;
  if (acao === "agenda.propria") return profissional === conta.id;
  if (!acao.startsWith("prontuario.") && !acao.startsWith("avaliacao."))
    return true;
  if (!uuid.test(paciente) || !modalidades.includes(modalidade)) return false;
  const result = await db.query(
    "SELECT 1 FROM vinculos WHERE profissional=$1 AND paciente=$2 AND modalidade=$3",
    [conta.id, paciente, modalidade],
  );
  return result.rowCount === 1;
}

export async function auditar(
  db: PoolClient,
  autor: string | null,
  acao: string,
  alvo: string | null,
  permitido: boolean,
  detalhe: string | null = null,
) {
  await db.query(
    "INSERT INTO auditoria(autor,acao,alvo,resultado,detalhe) VALUES($1,$2,$3,$4,$5)",
    [autor, acao, alvo, permitido ? "permitido" : "recusado", detalhe],
  );
}
