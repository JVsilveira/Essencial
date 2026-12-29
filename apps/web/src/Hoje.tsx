import { useEffect, useRef, useState, useMemo } from "react";
import { Panel } from "./components";
import type { Props as Acesso } from "./Prontuario";

type Filtro = {
  inicio: string;
  fim: string;
  profissional: string;
  modalidade: string;
};
type Horario = {
  id: string;
  inicio: string;
  login: string;
  modalidade: string;
  vagas: number;
  profissional: string;
  reserva: string;
  paciente: string;
  nome: string;
  estado: string;
  acao: string;
};
type Retorno = { id: string; nome: string; acao: string; retorno: string };
type Indicador = {
  numero: number;
  total: number;
  vazio?: boolean;
  restrito?: boolean;
};
type Caixa = { entradas: string; despesas: string; vencimentos: string };
type Equipe = { id: string; login: string }[];
type Dados = Horario[] | Retorno[] | Indicador | Caixa | Equipe;
type Props = Acesso & {
  funcoes: string[];
  caixa: boolean;
  conta: string;
  alternar: () => void;
  expirar: () => void;
  atendimento: (paciente: string, reserva: string) => void;
  retorno: (id: string) => void;
  vagas: (data: string, modalidade: string, profissional: string) => void;
};
const criterios = {
  ocupacao: ["Ocupação", "Reservas, inclusive faltas, por vagas oferecidas"],
  faltas: ["Faltas", "Faltas por chegadas e faltas"],
  conversao: ["Conversão", "Avaliações com plano assinado por avaliações"],
  pacotes: [
    "Pacotes próximos do fim",
    "Até 2 créditos ou 7 dias para vencer, entre pacotes vigentes no fim do período",
  ],
  reavaliacoes: [
    "Reavaliações pendentes",
    "Prazos no período entre os últimos prazos registrados",
  ],
};
const dia = (data: string) => data.slice(0, 10).split("-").reverse().join("/");
const reais = (valor: string) =>
  (Number(valor) / 100).toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL",
  });

function Bloco({
  nome,
  filtro,
  expirar,
  children,
}: {
  nome: string;
  filtro: Filtro;
  expirar: () => void;
  children: (dados: Dados, atualizar: () => void) => React.ReactNode;
}) {
  const [dados, setDados] = useState<Dados>();
  const [erro, setErro] = useState(false);
  const [vez, setVez] = useState(0);
  const titulo = useRef<HTMLHeadingElement>(null);
  const sessao = useRef(expirar);
  sessao.current = expirar;
  useEffect(() => {
    const controller = new AbortController();
    setErro(false);
    setDados(undefined);
    fetch("/api/acesso/hoje", {
      method: "POST",
      cache: "no-store",
      signal: AbortSignal.any([controller.signal, AbortSignal.timeout(10000)]),
      headers: { "Content-Type": "application/json", "X-Essencial": "1" },
      body: JSON.stringify({ ...filtro, bloco: nome }),
    })
      .then(async (res) => {
        if (controller.signal.aborted) return;
        if (res.status === 401) return sessao.current();
        if (!res.ok) throw new Error();
        const data = await res.json();
        if (!controller.signal.aborted) setDados(data);
      })
      .catch(() => {
        if (!controller.signal.aborted) setErro(true);
      });
    return () => controller.abort();
  }, [nome, filtro, vez]);
  function atualizar() {
    titulo.current?.focus();
    setVez((v) => v + 1);
  }
  const label =
    criterios[nome as keyof typeof criterios]?.[0] ??
    (
      {
        agenda: "Atendimentos e vagas",
        retornos: "Retornos",
        caixa: "Caixa da clínica",
        equipe: "Profissional",
      } as Record<string, string>
    )[nome];
  return (
    <div className="blocoHoje">
      <h3 ref={titulo} tabIndex={-1}>
        {label}
      </h3>
      {erro ? (
        <aside role="alert">
          Indisponível. <button onClick={atualizar}>Tentar novamente</button>
        </aside>
      ) : dados ? (
        children(dados, atualizar)
      ) : (
        <p role="status">Carregando…</p>
      )}
    </div>
  );
}

export function Hoje({
  funcoes,
  caixa,
  conta,
  alternar,
  expirar,
  atendimento,
  retorno,
  vagas,
  fuso,
  busy,
  enviar,
}: Props) {
  const hoje = new Intl.DateTimeFormat("sv-SE", { timeZone: fuso }).format(
    new Date(),
  );
  const [filtro, setFiltro] = useState<Filtro>({
    inicio: hoje,
    fim: hoje,
    profissional: "",
    modalidade: "",
  });
  const [periodo, setPeriodo] = useState({ inicio: hoje, fim: hoje });
  const recepcao = funcoes.includes("recepcao");
  const agenda = recepcao || funcoes.includes("profissional");
  const gestao = funcoes.includes("gestao");
  const financeiro = funcoes.includes("financeiro");
  const [base] = useState(filtro);
  const atual = useMemo(
    () => (caixa ? { ...base, ...periodo } : filtro),
    [caixa, base, periodo, filtro],
  );
  const resultado = useRef<HTMLHeadingElement>(null);
  const [erro, setErro] = useState("");
  if (!agenda && !gestao && !financeiro) return null;
  const chave = JSON.stringify(atual);
  const agendaForaDoEscopo =
    !recepcao && !!filtro.profissional && filtro.profissional !== conta;
  return (
    <Panel title="Hoje">
      <div className="hoje">
        {financeiro && (agenda || gestao) && (
          <nav aria-label="Visão de Hoje">
            <button aria-pressed={!caixa} onClick={() => caixa && alternar()}>
              Rotina
            </button>
            <button aria-pressed={caixa} onClick={() => !caixa && alternar()}>
              Caixa
            </button>
          </nav>
        )}
        <form
          key={String(caixa)}
          onSubmit={(e) => {
            e.preventDefault();
            const valores = Object.fromEntries(
              new FormData(e.currentTarget),
            ) as Filtro;
            if (
              valores.inicio > valores.fim ||
              Date.parse(valores.fim) - Date.parse(valores.inicio) >
                365 * 86400000
            ) {
              setErro(
                "Escolha um período de até 366 dias, com fim a partir do início.",
              );
              return;
            }
            setErro("");
            if (caixa) setPeriodo({ inicio: valores.inicio, fim: valores.fim });
            else setFiltro({ ...base, ...valores });
            resultado.current?.focus();
          }}
        >
          <label>
            Início
            <input
              required
              type="date"
              name="inicio"
              min="1900-01-01"
              defaultValue={atual.inicio}
            />
          </label>
          <label>
            Fim
            <input
              required
              type="date"
              name="fim"
              min="1900-01-01"
              defaultValue={atual.fim}
            />
          </label>
          {!caixa && (
            <>
              {(recepcao || gestao) && (
                <Bloco nome="equipe" filtro={base} expirar={expirar}>
                  {(d) => (
                    <select
                      name="profissional"
                      aria-label="Profissional"
                      defaultValue={filtro.profissional}
                    >
                      <option value="">Todos</option>
                      {(d as Equipe).map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.login}
                        </option>
                      ))}
                    </select>
                  )}
                </Bloco>
              )}
              <label>
                Modalidade
                <select name="modalidade" defaultValue={filtro.modalidade}>
                  <option value="">Todas</option>
                  <option value="pilates">Pilates</option>
                  <option value="acupuntura">Acupuntura</option>
                  <option value="fisioterapia">Fisioterapia</option>
                </select>
              </label>
            </>
          )}
          <button disabled={busy}>Aplicar filtros</button>
        </form>
        {erro && <p role="alert">{erro}</p>}
        <h3 tabIndex={-1} ref={resultado}>
          {dia(atual.inicio)}
          {atual.fim !== atual.inicio && " a " + dia(atual.fim)} · {fuso}
        </h3>
        <div key={chave}>
          {caixa ? (
            <Bloco nome="caixa" filtro={atual} expirar={expirar}>
              {(d) => {
                const c = d as Caixa;
                return (
                  <dl>
                    <dt>Entradas realizadas</dt>
                    <dd>{reais(c.entradas)}</dd>
                    <dt>Vencimentos a receber em aberto</dt>
                    <dd>{reais(c.vencimentos)}</dd>
                    <dt>Despesas pagas</dt>
                    <dd>{reais(c.despesas)}</dd>
                  </dl>
                );
              }}
            </Bloco>
          ) : (
            <>
              {agenda && agendaForaDoEscopo && (
                <p>Atendimentos disponíveis apenas para sua agenda.</p>
              )}
              {agenda && !agendaForaDoEscopo && (
                <Bloco nome="agenda" filtro={filtro} expirar={expirar}>
                  {(d, atualizar) => {
                    const lista = d as Horario[];
                    return lista.length ? (
                      lista.map((h, i) => (
                        <article key={h.reserva ?? h.id}>
                          {lista[i - 1]?.id !== h.id && (
                            <>
                              <strong>
                                {dia(h.inicio)} · {h.inicio.slice(11)} ·{" "}
                                {h.modalidade} · {h.login}
                              </strong>
                              {h.vagas > 0 && (
                                <button
                                  disabled={busy}
                                  onClick={() =>
                                    vagas(
                                      h.inicio.slice(0, 10),
                                      h.modalidade,
                                      recepcao ? h.profissional : "",
                                    )
                                  }
                                >
                                  Consultar vagas ({h.vagas})
                                </button>
                              )}
                            </>
                          )}
                          {h.nome && (
                            <div>
                              {h.nome} · {h.estado}
                              {recepcao &&
                                ["agendada", "confirmada"].includes(
                                  h.estado,
                                ) && (
                                  <button
                                    disabled={busy}
                                    onClick={() =>
                                      enviar(
                                        "agenda/estado",
                                        {
                                          alvo: h.reserva,
                                          estado: "chegada",
                                          motivo: "",
                                        },
                                        atualizar,
                                      )
                                    }
                                  >
                                    Confirmar chegada
                                  </button>
                                )}
                              {h.acao && (
                                <button
                                  disabled={busy}
                                  onClick={() =>
                                    atendimento(h.paciente, h.reserva)
                                  }
                                >
                                  {h.acao === "retomar"
                                    ? "Retomar rascunho"
                                    : "Iniciar atendimento"}
                                </button>
                              )}
                            </div>
                          )}
                        </article>
                      ))
                    ) : (
                      <p>Sem atendimentos abertos ou vagas no período.</p>
                    );
                  }}
                </Bloco>
              )}
              {recepcao && (
                <Bloco nome="retornos" filtro={filtro} expirar={expirar}>
                  {(d) =>
                    d instanceof Array && d.length ? (
                      (d as Retorno[]).map((r) => (
                        <article key={r.id}>
                          {dia(r.retorno)} · {r.nome} · {r.acao}{" "}
                          <button disabled={busy} onClick={() => retorno(r.id)}>
                            Acompanhar retorno
                          </button>
                        </article>
                      ))
                    ) : (
                      <p>Sem retornos no período.</p>
                    )
                  }
                </Bloco>
              )}
              {gestao && (
                <div className="indicadores">
                  {Object.entries(criterios).map(([nome, criterio]) => (
                    <Bloco
                      key={nome}
                      nome={nome}
                      filtro={filtro}
                      expirar={expirar}
                    >
                      {(d) => {
                        const r = d as Indicador;
                        return (
                          <>
                            <p>
                              {r.vazio ? (
                                "Sem dados"
                              ) : r.restrito ? (
                                "Grupo restrito"
                              ) : (
                                <strong>
                                  {r.numero} de {r.total}
                                  {["ocupacao", "faltas", "conversao"].includes(
                                    nome,
                                  ) &&
                                    " · " +
                                      (r.numero / r.total).toLocaleString(
                                        "pt-BR",
                                        {
                                          style: "percent",
                                          maximumFractionDigits: 1,
                                        },
                                      )}
                                </strong>
                              )}
                            </p>
                            <small>{criterio[1]}</small>
                          </>
                        );
                      }}
                    </Bloco>
                  ))}
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </Panel>
  );
}
