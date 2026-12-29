import { useRef, useState, type FormEvent } from "react";
import { Panel, Action } from "./components";

type Item = { id: string; nome: string };
type Saldo = {
  nome: string;
  paciente: string;
  modalidades: string[];
  saldo: string;
  inicio: string;
  fim: string;
};
type Caixa = Item & {
  previsto: string;
  realizado: string;
  receber: string;
  pagar: string;
  fechado: string | null;
};
type Contrato = Saldo & {
  id: string;
  tipo: string;
  creditos: number;
  valor: number;
  desconto: number;
  politica: number;
  cobrar_falta: boolean;
};
type Titulo = {
  id: string;
  paciente: string;
  caixa: string;
  parcela: number;
  fornecedor: string;
  categoria: string;
  valor: number;
  aberto: string;
  estado: string;
  vencimento: string;
};
type Movimento = {
  id: string;
  titulo: string;
  dia: string;
  valor: number;
  meio: string;
  referencia: string;
  justificativa: string;
  pedido: boolean;
};
type Dados = {
  saldos?: Saldo[];
  hoje: string;
  gestao: boolean;
  financeiro: boolean;
  caixas: Caixa[];
  pacientes: Item[];
  contratos: Contrato[];
  titulos: Titulo[];
  movimentos: Movimento[];
  pendencias: (Saldo & {
    reserva: string;
    motivo: string;
    dia: string;
    modalidade: string;
    evento: string;
  })[];
  sessoes: {
    reserva: string;
    contrato: string;
    unidades: number;
    motivo: string;
  }[];
  conferencias: {
    caixa: string;
    dia: string;
    apurado: string;
    informado: string;
    motivo: string;
    fechado: boolean;
  }[];
  pedidos: (Movimento & { caixa: string; sinal: number })[];
  revisoes: (Movimento & { parecer: string })[];
};
type Props = {
  perfil: { funcoes: string[] };
  busy: boolean;
  enviar: (
    rota: string,
    body: object,
    receber: (dados: unknown) => void,
  ) => void;
};
const reais = (centavos: number | string) =>
  new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(
    Number(centavos) / 100,
  );
const data = (s: string) => s.split("-").reverse().join("/");
const nome = (itens: Item[], id: string) =>
  itens.find((i) => i.id === id)?.nome;
function escolha(label: string, campo: string, itens: Item[]) {
  return (
    <label>
      {label}
      <select name={campo} required defaultValue="">
        <option value="">Selecione</option>
        {itens.map((i) => (
          <option key={i.id} value={i.id}>
            {i.nome}
          </option>
        ))}
      </select>
    </label>
  );
}
function campo(
  label: string,
  nome: string,
  tipo = "text",
  valor = "",
  obrigatorio = true,
) {
  return (
    <label>
      {label}
      <input
        name={nome}
        type={tipo}
        defaultValue={valor}
        required={obrigatorio}
        maxLength={160}
        autoComplete={tipo === "password" ? "current-password" : "off"}
      />
    </label>
  );
}
const valor = (label = "Valor (R$)", nome = "valor", inicial = "") => (
  <label>
    {label}
    <input
      name={nome}
      inputMode="decimal"
      required
      pattern="-?[0-9]{1,12}([,.][0-9]{1,2})?"
      defaultValue={inicial}
    />
  </label>
);
const motivo = (obrigatorio = true) =>
  campo("Justificativa", "motivo", "text", "", obrigatorio);
const opcoes = (...itens: string[]) =>
  itens.map((nome) => ({ id: nome, nome }));
const centavos = (s: string) => {
  const [inteiro, decimal = ""] = s.replace(",", ".").split(".");
  return String(Number(inteiro + decimal.padEnd(2, "0")));
};

export function Financeiro({ perfil, busy, enviar }: Props) {
  const [dados, setDados] = useState<Dados>();
  const [mensagem, setMensagem] = useState("");
  const status = useRef<HTMLParagraphElement>(null);
  const chaves = useRef(
    new WeakMap<HTMLFormElement, { corpo: string; chave: string }>(),
  );
  const rota = perfil.funcoes.some((f) => ["financeiro", "gestao"].includes(f))
    ? "listar"
    : "sessoes";
  function atualizar() {
    enviar("financeiro/" + rota, {}, (res) => setDados(res as Dados));
  }
  function enviarFormulario(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const form = event.currentTarget;
    const corpo = Object.fromEntries(new FormData(form)) as Record<
      string,
      string
    >;
    for (const campo of ["valor", "desconto", "informado"])
      if (campo in corpo) corpo[campo] = centavos(corpo[campo]!);
    if (form.dataset.rota === "contrato")
      corpo.modalidades = new FormData(form).getAll("modalidades").join(",");
    const anterior = chaves.current.get(form);
    const serial = JSON.stringify({ ...corpo, senha: undefined });
    const chave =
      anterior?.corpo === serial ? anterior.chave : crypto.randomUUID();
    chaves.current.set(form, { corpo: serial, chave });
    setMensagem("");
    enviar("financeiro/" + form.dataset.rota, { ...corpo, chave }, (res) => {
      const resposta = res as { erro?: string };
      status.current?.focus();
      if (resposta.erro) {
        setMensagem(resposta.erro);
        return;
      }
      form.reset();
      chaves.current.delete(form);
      setMensagem("Operação registrada. Atualize para conferir os saldos.");
      setDados(undefined);
    });
  }
  function formulario(
    rota: string,
    botao: string,
    campos: React.ReactNode,
    alvo?: string,
  ) {
    return (
      <form data-rota={rota} onSubmit={enviarFormulario}>
        {alvo && <input type="hidden" name="alvo" value={alvo} />}
        {campos}
        <button disabled={busy}>{botao}</button>
      </form>
    );
  }
  const d = dados;
  const conta = d && !d.saldos && escolha("Conta", "caixa", d.caixas);
  const dia = campo("Data do movimento", "dia", "date", d?.hoje);
  const vencimento = campo(
    "Primeiro vencimento",
    "vencimento",
    "date",
    d?.hoje,
  );
  return (
    <Panel title={rota === "sessoes" ? "Saldo de sessões" : "Financeiro"}>
      <div className="financeiro">
        <Action busy={busy} onClick={atualizar}>
          {busy
            ? "Aguarde…"
            : d
              ? "Atualizar"
              : rota === "sessoes"
                ? "Consultar sessões"
                : "Abrir financeiro"}
        </Action>
        <p role="status" ref={status} tabIndex={-1}>
          {mensagem}
        </p>
        {d?.saldos &&
          (!d.saldos.length ? (
            <p>Sem contratos.</p>
          ) : (
            d.saldos.map((s, i) => (
              <p key={i}>
                {s.nome} · {s.modalidades.join(", ")} · {s.saldo} sessões ·{" "}
                {data(s.inicio)} a {data(s.fim)}
              </p>
            ))
          ))}
        {d && !d.saldos && (
          <>
            <h3>Contas</h3>
            {!d.caixas.length && <p>Sem contas cadastradas.</p>}
            {d.caixas.map((c) => (
              <article key={c.id}>
                <strong>{c.nome}</strong>
                <p>
                  Previsto {reais(c.previsto)} · Realizado {reais(c.realizado)}
                </p>
                <p>
                  A receber {reais(c.receber)} · A pagar {reais(c.pagar)}
                </p>
                {c.fechado && <p>Fechado até {data(c.fechado)}</p>}
              </article>
            ))}
            {d.financeiro && (
              <details>
                <summary>Nova conta</summary>
                {formulario(
                  "caixa",
                  "Criar conta",
                  campo("Nome da conta", "nome"),
                )}
              </details>
            )}
            {d.caixas.length > 0 && (
              <details>
                <summary>Conciliação e fechamento</summary>
                {formulario(
                  "conferir",
                  "Registrar conferência",
                  <>
                    {conta}
                    {campo("Até", "dia", "date", d.hoje)}
                    {valor("Saldo acumulado informado (R$)")}
                    {motivo(false)}
                    <label>
                      Operação
                      <select name="fechar">
                        {d.financeiro && <option value="nao">Conciliar</option>}
                        {d.gestao && (
                          <option value="sim">Fechar até esta data</option>
                        )}
                      </select>
                    </label>
                  </>,
                )}
                {d.conferencias.map((c, i) => (
                  <p key={i}>
                    {nome(d.caixas, c.caixa)} · {data(c.dia)} ·{" "}
                    {c.fechado ? "Fechado" : "Conferido"} · Apurado{" "}
                    {reais(c.apurado)} · Informado {reais(c.informado)} ·{" "}
                    {c.motivo}
                  </p>
                ))}
              </details>
            )}
            {d.financeiro && (
              <>
                {d.caixas.length > 0 && (
                  <>
                    <details>
                      <summary>Nova contratação</summary>
                      {formulario(
                        "contrato",
                        "Contratar",
                        <>
                          {escolha("Paciente", "paciente", d.pacientes)}
                          {conta}
                          {escolha(
                            "Tipo",
                            "tipo",
                            opcoes("avulso", "pacote", "mensalidade"),
                          )}
                          {campo("Início", "inicio", "date", d.hoje)}
                          {campo("Fim", "fim", "date", d.hoje)}
                          <fieldset>
                            <legend>Modalidades cobertas</legend>
                            {["pilates", "acupuntura", "fisioterapia"].map(
                              (m) => (
                                <label key={m}>
                                  <input
                                    name="modalidades"
                                    type="checkbox"
                                    value={m}
                                  />
                                  {m}
                                </label>
                              ),
                            )}
                          </fieldset>
                          {campo("Créditos", "creditos", "number", "1")}
                          {valor("Total após desconto (R$)")}
                          {valor("Desconto autorizado (R$)", "desconto", "0")}
                          {campo("Parcelas", "parcelas", "number", "1")}
                          {vencimento}
                          {campo(
                            "Versão da política",
                            "politica",
                            "number",
                            "1",
                          )}
                          <label>
                            Debitar falta
                            <select name="falta">
                              <option value="nao">Não</option>
                              <option value="sim">Sim</option>
                            </select>
                          </label>
                          <p>
                            Cancelamento sem débito. Reposição de falta debitada
                            usa o crédito original.
                          </p>
                        </>,
                      )}
                    </details>
                    <details>
                      <summary>Nova despesa</summary>
                      {formulario(
                        "despesa",
                        "Registrar despesa",
                        <>
                          {conta}
                          {campo("Fornecedor", "fornecedor")}
                          {campo("Categoria", "categoria")}
                          {valor()}
                          {campo("Vencimento", "vencimento", "date", d.hoje)}
                        </>,
                      )}
                    </details>
                  </>
                )}
                <h3>Conferência de sessões</h3>
                {!d.pendencias.length && <p>Sem divergências.</p>}
                {d.pendencias.map((p) => (
                  <details key={p.reserva}>
                    <summary>
                      {p.nome} · {p.modalidade} · {data(p.dia)} · {p.evento} ·{" "}
                      {p.motivo}
                    </summary>
                    {formulario(
                      "resolver",
                      "Vincular contrato",
                      <>
                        {escolha(
                          "Contrato",
                          "contrato",
                          d.contratos
                            .filter(
                              (c) =>
                                c.paciente === p.paciente &&
                                c.modalidades.includes(p.modalidade),
                            )
                            .map((c) => ({
                              id: c.id,
                              nome:
                                c.tipo +
                                " · " +
                                data(c.inicio) +
                                " · " +
                                c.saldo +
                                " sessões",
                            })),
                        )}
                        {motivo()}
                      </>,
                      p.reserva,
                    )}
                  </details>
                ))}
                <h3>Contratos</h3>
                {d.contratos.map((c) => (
                  <details key={c.id}>
                    <summary>
                      {nome(d.pacientes, c.paciente)} · {c.tipo} · {c.saldo} de{" "}
                      {c.creditos} sessões
                    </summary>
                    <p>
                      {c.modalidades.join(", ")} · {data(c.inicio)} a{" "}
                      {data(c.fim)} · {reais(c.valor)} · Desconto{" "}
                      {reais(c.desconto)} · Política {c.politica} · Falta{" "}
                      {c.cobrar_falta ? "com" : "sem"} débito
                    </p>
                    {d.sessoes
                      .filter((s) => s.contrato === c.id)
                      .map((s) => (
                        <p key={s.reserva}>
                          {s.unidades} · {s.motivo} · {s.reserva}
                        </p>
                      ))}
                  </details>
                ))}
                <h3>Contas a receber e pagar</h3>
                {!d.titulos.length && <p>Sem lançamentos.</p>}
                {d.titulos.map((t) => (
                  <details key={t.id}>
                    <summary>
                      {t.fornecedor
                        ? t.fornecedor + " · " + t.categoria
                        : nome(d.pacientes, t.paciente) +
                          " · Parcela " +
                          t.parcela}{" "}
                      · {t.estado} · Em aberto {reais(t.aberto)}
                    </summary>
                    <p>
                      {nome(d.caixas, t.caixa)} · Vencimento{" "}
                      {data(t.vencimento)} · Total {reais(t.valor)}
                    </p>
                    {Number(t.aberto) > 0 &&
                      formulario(
                        "baixa",
                        t.fornecedor
                          ? "Registrar pagamento"
                          : "Registrar recebimento",
                        <>
                          {dia}
                          {valor()}
                          {escolha(
                            "Meio",
                            "meio",
                            opcoes(
                              "Pix",
                              "Cartão",
                              "Dinheiro",
                              "Transferência",
                            ),
                          )}
                          {campo("Referência", "referencia")}
                        </>,
                        t.id,
                      )}
                    {d.movimentos
                      .filter((m) => m.titulo === t.id)
                      .map((m) => (
                        <article key={m.id}>
                          <p>
                            {data(m.dia)} · {reais(m.valor)} · {m.meio} ·{" "}
                            {m.referencia} · {m.justificativa}
                          </p>
                          {m.valor > 0 &&
                            !m.pedido &&
                            formulario(
                              "pedir",
                              "Solicitar estorno",
                              motivo(),
                              m.id,
                            )}
                        </article>
                      ))}
                  </details>
                ))}
              </>
            )}
            <h3>Estornos</h3>
            {!d.pedidos.length && <p>Sem solicitações abertas.</p>}
            {d.pedidos.map((p) => (
              <details key={p.id}>
                <summary>
                  {nome(d.caixas, p.caixa)} ·{" "}
                  {p.sinal === 1 ? "Recebimento" : "Despesa"} · {reais(p.valor)}{" "}
                  · {p.referencia} · {p.justificativa}
                </summary>
                {d.gestao &&
                  formulario(
                    "estornar",
                    "Aprovar estorno",
                    <>
                      {dia}
                      {campo(
                        "Senha se houver apenas uma gestora",
                        "senha",
                        "password",
                        "",
                        false,
                      )}
                    </>,
                    p.id,
                  )}
              </details>
            ))}
            {d.revisoes.map((r) => (
              <article key={r.id}>
                {reais(r.valor)} · {r.justificativa} ·{" "}
                {r.parecer || "Revisão pendente"}
                {d.gestao &&
                  !r.parecer &&
                  formulario("revisar", "Registrar revisão", motivo(), r.id)}
              </article>
            ))}
          </>
        )}
      </div>
    </Panel>
  );
}
