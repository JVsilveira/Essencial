import { useImperativeHandle, useState, useRef, type ReactNode } from "react";
import { Panel } from "./components";

type Props = {
  atalho?: React.Ref<
    (data: string, modalidade: string, profissional: string) => void
  >;
  busy: boolean;
  fuso: string;
  editar: boolean;
  enviar: (
    rota: string,
    body: object,
    receber: (dados: unknown) => void,
  ) => void;
};
type Item = { id: string; nome: string; final?: string };
type Pessoa = Item & { profissional: string; modalidade: string };
type Profissional = { id: string; login: string; modalidade: string };
type Recurso = Item & { tipo: string; capacidade: number };
type Servico = Item & {
  modalidade: string;
  duracao: number;
  preparo: number;
  capacidade: number;
  equipamento: string;
};
type Reserva = Pessoa & {
  inicio: string;
  fim: string;
  estado: string;
  motivo: string;
  sala: string;
  servico: string;
  paciente: string;
  ocorrencia: string;
  ocupadas: number;
  ativa: boolean;
  capacidade: number;
  futuro: boolean;
  reposicao: string;
  anterior: string;
};
type Dados = {
  profissionais: Profissional[];
  pacientes: Pessoa[];
  recursos: Recurso[];
  servicos: Servico[];
  reservas: Reserva[];
  bloqueios: {
    id: string;
    tipo: string;
    alvo: string;
    motivo: string;
    inicio: string;
    fim: string;
  }[];
  espera: (Item & { ocorrencia: string; paciente: string })[];
};
type Previa = {
  previa: {
    inicio: string;
    original?: string;
    fim: string;
    conflitos: string[];
    feriados: string[];
    alternativas: string[];
  }[];
  confirmacao: string;
  erro?: string;
  gravada?: boolean;
};
const modalidades = ["pilates", "acupuntura", "fisioterapia"];
const dias = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];
const dia = (data: string) => data.slice(0, 10).split("-").reverse().join("/");
const instante = (data: string) => dia(data) + " · " + data.slice(11, 16);
const somar = (data: string, n: number) =>
  new Date(Date.parse(data) + 86400000 * n).toISOString().slice(0, 10);

const opcoes = (items: Item[]) =>
  items.map((i) => (
    <option key={i.id} value={i.id}>
      {i.nome}
      {i.final && " · final " + i.final}
    </option>
  ));
function escolha(
  nome: string,
  campo: string,
  opcoes: ReactNode,
  primeiro = "Selecione",
  valor?: string,
  alterar?: (v: string) => void,
) {
  return (
    <label>
      {nome}
      <select
        name={campo}
        required={primeiro === "Selecione"}
        value={valor}
        onChange={alterar ? (e) => alterar(e.target.value) : undefined}
      >
        <option value="">{primeiro}</option>
        {opcoes}
      </select>
    </label>
  );
}
function campo(
  nome: string,
  chave: string,
  tipo = "text",
  valor = "",
  min = 1,
  max = 100,
) {
  return (
    <label>
      {nome}
      <input
        name={chave}
        type={tipo}
        required
        defaultValue={valor}
        maxLength={80}
        min={tipo === "number" ? min : undefined}
        max={tipo === "number" ? max : undefined}
      />
    </label>
  );
}
function valores(form: HTMLFormElement) {
  return Object.fromEntries(new FormData(form));
}

export function Agenda({ atalho, busy, editar, fuso, enviar }: Props) {
  const hoje = new Intl.DateTimeFormat("sv-SE", { timeZone: fuso }).format(
    new Date(),
  );
  const [filtro, setFiltro] = useState({
    data: hoje,
    visao: "dia",
    profissional: "",
    sala: "",
    modalidade: "",
  });
  const [dados, setDados] = useState<Dados>();
  const [aviso, setAviso] = useState("");
  const [tipo, setTipo] = useState("unidade");
  const [rascunho, setRascunho] = useState({
    inicio: hoje,
    termino: hoje,
    horario: "18:00",
    frequencia: "1",
    dias: "24",
    paciente: "",
    profissional: "",
    sala: "",
    servico: "",
    alvo: "",
    escopo: "",
    reposicao: "",
    excecoes: "",
    confirmacao: "",
  });
  const [serie, setSerie] = useState(false);
  const [previa, setPrevia] = useState<Previa>();
  const [motivo, setMotivo] = useState("");
  const [acao, setAcao] = useState<{ id: string; estado: string }>();
  const topo = useRef<HTMLHeadingElement>(null);
  const resultado = useRef<HTMLDivElement>(null);
  function consultar(novo = filtro, mensagem = "") {
    enviar("agenda/listar", novo, (res) => {
      setFiltro(novo);
      setDados(res as Dados);
      setAviso(mensagem);
    });
  }
  useImperativeHandle(
    atalho,
    () => (data, modalidade, profissional) =>
      consultar({
        ...filtro,
        data,
        modalidade,
        profissional,
        sala: "",
        visao: "dia",
      }),
  );
  function salvar(rota: string, body: object) {
    enviar("agenda/" + rota, body, (res) => {
      const erro = (res as { erro?: string }).erro;
      if (erro) {
        setAviso(erro);
        return;
      }
      setAcao(undefined);
      setMotivo("");
      setPrevia(undefined);
      queueMicrotask(() => consultar(filtro, "Alteração registrada."));
    });
  }
  function alterar(campos: Partial<typeof rascunho>) {
    setRascunho({ ...rascunho, ...campos });
    setPrevia(undefined);
  }
  function planejar(confirmacao = "") {
    const b = { ...rascunho, confirmacao };
    if (!serie) {
      b.termino = b.inicio;
      b.dias = String(new Date(b.inicio).getUTCDay());
      b.excecoes = "";
    }
    enviar("agenda/planejar", b, (res) => {
      const p = res as Previa;
      if (p.gravada) {
        setPrevia(undefined);
        alterar({ alvo: "", escopo: "", reposicao: "", excecoes: "" });
        queueMicrotask(() =>
          consultar(
            {
              ...filtro,
              data: b.inicio,
              visao: serie ? "semana" : filtro.visao,
            },
            p.previa.length + " reserva(s) registrada(s).",
          ),
        );
        return;
      }
      setPrevia(p);
      requestAnimationFrame(() => resultado.current?.focus());
    });
  }
  function ajustar(inicio: string, horario: string) {
    if (!serie) {
      alterar({ horario });
      return;
    }
    const data = inicio.slice(0, 10);
    const excecoes = rascunho.excecoes
      .split(",")
      .filter((v) => v && !v.startsWith(data));
    alterar({ excecoes: [...excecoes, data + "=" + horario].join(",") });
  }
  if (!dados)
    return (
      <Panel title="Agenda">
        <button disabled={busy} onClick={() => consultar()}>
          Abrir agenda
        </button>
      </Panel>
    );
  const salas = dados.recursos.filter((r) => r.tipo === "sala");
  const equipamentos = dados.recursos.filter((r) => r.tipo === "equipamento");
  const profissionais = Array.from(
    new Map(
      dados.profissionais.map((p) => [p.id, { nome: p.login, id: p.id }]),
    ).values(),
  );
  const pacientes = Array.from(
    new Map(dados.pacientes.map((p) => [p.id, p])).values(),
  );
  const servico = dados.servicos.find((s) => s.id === rascunho.servico);
  const habilitados = profissionais.filter((p) =>
    dados.profissionais.some(
      (h) => h.id === p.id && h.modalidade === servico?.modalidade,
    ),
  );
  const vinculados = dados.pacientes.filter(
    (p) =>
      p.profissional === rascunho.profissional &&
      p.modalidade === servico?.modalidade,
  );
  const nome = (lista: Item[], id: string) =>
    lista.find((i) => i.id === id)?.nome ?? "";
  const periodo = filtro.visao === "semana" ? 7 : 1;
  const alvos =
    tipo === "paciente"
      ? pacientes
      : tipo === "profissional"
        ? profissionais
        : tipo === "sala"
          ? salas
          : tipo === "equipamento"
            ? equipamentos
            : [];
  function selecionar(r: Reserva, escopo: string, paciente = r.paciente) {
    setSerie(false);
    alterar({
      inicio: r.inicio.slice(0, 10),
      horario: r.inicio.slice(11),
      paciente,
      profissional: r.profissional,
      sala: r.sala,
      servico: r.servico,
      alvo: escopo ? r.id : "",
      escopo,
      reposicao: escopo || paciente !== r.paciente ? "" : r.id,
      excecoes: "",
    });
    topo.current?.focus();
  }
  return (
    <Panel title="Agenda">
      <fieldset disabled={busy} className="agenda">
        <p role="status">{busy ? "Carregando…" : aviso}</p>
        <form
          key={JSON.stringify(filtro)}
          onSubmit={(e) => {
            e.preventDefault();
            consultar({ ...filtro, ...valores(e.currentTarget) });
          }}
        >
          <div className="grade">
            <label>
              Data
              <input
                type="date"
                name="data"
                required
                defaultValue={filtro.data}
                key={filtro.data}
              />
            </label>
            <label>
              Visão
              <select
                name="visao"
                defaultValue={filtro.visao}
                key={filtro.visao}
              >
                <option value="dia">Dia</option>
                <option value="semana">Semana</option>
              </select>
            </label>
            {editar &&
              escolha(
                "Profissional",
                "profissional",
                opcoes(profissionais),
                "Todos",
              )}
            {escolha("Sala", "sala", opcoes(salas), "Todas")}
            {escolha(
              "Modalidade",
              "modalidade",
              modalidades.map((m) => <option key={m}>{m}</option>),
              "Todas",
            )}
          </div>
          <button>Consultar agenda</button>
        </form>
        <button
          onClick={() =>
            consultar({ ...filtro, data: somar(filtro.data, -periodo) })
          }
        >
          Anterior
        </button>
        <button onClick={() => consultar({ ...filtro, data: hoje })}>
          Hoje
        </button>
        <button
          onClick={() =>
            consultar({ ...filtro, data: somar(filtro.data, periodo) })
          }
        >
          Próximo
        </button>
        <small>{fuso}</small>
        {Array.from({ length: periodo }, (_, i) => {
          const data = somar(filtro.data, i);
          const reservas = dados.reservas.filter((r) =>
            r.inicio.startsWith(data),
          );
          const bloqueios = dados.bloqueios.filter(
            (b) => b.inicio.slice(0, 10) <= data && b.fim > data + "T00:00",
          );
          return (
            <div key={data}>
              <h3>
                {dias[new Date(data).getUTCDay()]} · {dia(data)}
              </h3>
              {!reservas.length && !bloqueios.length && (
                <p>Sem horários registrados.</p>
              )}
              {bloqueios.map((b) => (
                <aside key={b.id}>
                  {b.tipo}{" "}
                  {nome(
                    [...pacientes, ...profissionais, ...dados.recursos],
                    b.alvo,
                  )}{" "}
                  · {b.motivo}
                  <br />
                  {instante(b.inicio)} até {instante(b.fim)}
                  {editar && (
                    <button onClick={() => salvar("liberar", { alvo: b.id })}>
                      Liberar
                    </button>
                  )}
                </aside>
              ))}
              {Array.from(new Set(reservas.map((r) => r.ocorrencia))).map(
                (id) => {
                  const grupo = reservas.filter((r) => r.ocorrencia === id);
                  const turma = grupo[0]!;
                  const fila = dados.espera.filter((e) => e.ocorrencia === id);
                  const servicoTurma = dados.servicos.find(
                    (s) => s.id === turma.servico,
                  );
                  const equipamento = servicoTurma?.equipamento;
                  return (
                    <section key={id} className="turma">
                      <h4>
                        {turma.inicio.slice(11)} – {turma.fim.slice(11)} ·{" "}
                        {nome(dados.servicos, turma.servico)}
                      </h4>
                      {servicoTurma?.modalidade === "acupuntura" && (
                        <p>
                          Preparo após a sessão · {servicoTurma.preparo} min
                        </p>
                      )}
                      <div>
                        {nome(profissionais, turma.profissional)} ·{" "}
                        {nome(salas, turma.sala)}{" "}
                        {equipamento && "· " + nome(equipamentos, equipamento)}
                      </div>
                      <p>
                        {turma.ocupadas}/{turma.capacidade} vagas ocupadas{" "}
                        {turma.futuro &&
                          turma.ativa &&
                          "· " +
                            (turma.capacidade - turma.ocupadas) +
                            " livres"}
                      </p>
                      {grupo.map((r) => (
                        <article key={r.id}>
                          <strong>{r.nome}</strong>
                          <div>
                            {r.estado} {r.motivo} {r.reposicao && "· Reposição"}{" "}
                            {r.anterior && "· Novo horário"}
                          </div>
                          {editar &&
                            ["agendada", "confirmada"].includes(r.estado) && (
                              <>
                                {r.estado === "agendada" && (
                                  <button
                                    onClick={() =>
                                      salvar("estado", {
                                        alvo: r.id,
                                        estado: "confirmada",
                                        motivo: "",
                                      })
                                    }
                                  >
                                    Confirmar
                                  </button>
                                )}
                                <button
                                  onClick={() =>
                                    salvar("estado", {
                                      alvo: r.id,
                                      estado: "chegada",
                                      motivo: "",
                                    })
                                  }
                                >
                                  Chegada
                                </button>
                                {(r.futuro
                                  ? ["cancelada"]
                                  : ["falta", "cancelada"]
                                ).map((estado) => (
                                  <button
                                    key={estado}
                                    onClick={() => {
                                      setMotivo("");
                                      setAcao({ id: r.id, estado });
                                    }}
                                  >
                                    {estado === "falta" ? "Falta" : "Cancelar"}
                                  </button>
                                ))}
                                {acao?.id === r.id && (
                                  <form
                                    onSubmit={(e) => {
                                      e.preventDefault();
                                      salvar("estado", {
                                        alvo: r.id,
                                        estado: acao.estado,
                                        motivo,
                                      });
                                    }}
                                  >
                                    <label>
                                      Motivo administrativo
                                      <input
                                        value={motivo}
                                        maxLength={80}
                                        required
                                        onChange={(e) =>
                                          setMotivo(e.target.value)
                                        }
                                      />
                                    </label>
                                    <button>
                                      Registrar{" "}
                                      {acao.estado === "falta"
                                        ? "falta"
                                        : "cancelamento"}
                                    </button>
                                  </form>
                                )}
                                {r.futuro && (
                                  <>
                                    <button
                                      onClick={() => selecionar(r, "uma")}
                                    >
                                      Remarcar uma data
                                    </button>
                                    <button
                                      onClick={() => selecionar(r, "proximas")}
                                    >
                                      Remarcar esta e as próximas
                                    </button>
                                  </>
                                )}
                              </>
                            )}
                          {editar &&
                            ["falta", "cancelada"].includes(r.estado) && (
                              <button onClick={() => selecionar(r, "")}>
                                Repor sessão
                              </button>
                            )}
                        </article>
                      ))}
                      {editar && (
                        <details key={id}>
                          <summary>
                            Espera · {turma.inicio.slice(11)} · {fila.length}{" "}
                            pessoa(s)
                          </summary>
                          {fila.map((e) => (
                            <div key={e.id}>
                              {e.nome}
                              <button
                                onClick={() =>
                                  salvar("espera", {
                                    alvo: e.id,
                                    paciente: e.paciente,
                                    acao: "retirar",
                                  })
                                }
                              >
                                Retirar
                              </button>
                              <button
                                disabled={
                                  !turma.futuro ||
                                  turma.ocupadas >= turma.capacidade
                                }
                                onClick={() =>
                                  selecionar(turma, "", e.paciente)
                                }
                              >
                                Oferecer vaga
                              </button>
                            </div>
                          ))}
                          {turma.futuro && turma.ativa && (
                            <form
                              onSubmit={(e) => {
                                e.preventDefault();
                                salvar("espera", {
                                  alvo: id,
                                  paciente: valores(e.currentTarget).paciente,
                                  acao: "entrar",
                                });
                              }}
                            >
                              {escolha(
                                "Paciente na espera",
                                "paciente",
                                opcoes(
                                  dados.pacientes.filter(
                                    (p) =>
                                      p.profissional === turma.profissional &&
                                      p.modalidade === turma.modalidade,
                                  ),
                                ),
                              )}
                              <button>Entrar na espera</button>
                            </form>
                          )}
                        </details>
                      )}
                    </section>
                  );
                },
              )}
            </div>
          );
        })}
        {editar && (
          <>
            <h3 ref={topo} tabIndex={-1}>
              {rascunho.alvo
                ? rascunho.escopo === "uma"
                  ? "Remarcar uma data"
                  : "Remarcar esta e as próximas"
                : rascunho.reposicao
                  ? "Reposição"
                  : "Nova reserva"}
            </h3>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                planejar();
              }}
            >
              <fieldset
                disabled={!!(rascunho.alvo || rascunho.reposicao)}
                className="grade"
              >
                {escolha(
                  "Serviço",
                  "servico",
                  opcoes(dados.servicos),
                  "Selecione",
                  rascunho.servico,
                  (v) =>
                    alterar({ servico: v, profissional: "", paciente: "" }),
                )}
                {escolha(
                  "Profissional",
                  "profissional",
                  opcoes(habilitados),
                  "Selecione",
                  rascunho.profissional,
                  (v) => alterar({ profissional: v, paciente: "" }),
                )}
                {escolha(
                  "Paciente",
                  "paciente",
                  opcoes(vinculados),
                  "Selecione",
                  rascunho.paciente,
                  (v) => alterar({ paciente: v }),
                )}
                {escolha(
                  "Sala",
                  "sala",
                  opcoes(salas),
                  "Selecione",
                  rascunho.sala,
                  (v) => alterar({ sala: v }),
                )}
              </fieldset>
              {servico && (
                <small>
                  {servico.duracao} min · preparo {servico.preparo} min · até{" "}
                  {servico.capacidade} vaga(s) ·{" "}
                  {nome(equipamentos, servico.equipamento)}
                </small>
              )}
              <div className="grade">
                <label>
                  Data inicial
                  <input
                    type="date"
                    required
                    value={rascunho.inicio}
                    onChange={(e) =>
                      alterar({
                        inicio: e.target.value,
                        termino: e.target.value,
                        excecoes: "",
                      })
                    }
                  />
                </label>
                <label>
                  Horário
                  <input
                    type="time"
                    required
                    value={rascunho.horario}
                    onChange={(e) => alterar({ horario: e.target.value })}
                  />
                </label>
              </div>
              {!rascunho.alvo && !rascunho.reposicao && (
                <label>
                  <input
                    type="checkbox"
                    checked={serie}
                    onChange={(e) => {
                      setSerie(e.target.checked);
                      alterar({ excecoes: "" });
                    }}
                  />
                  Repetir
                </label>
              )}
              {serie && (
                <>
                  <div className="grade">
                    <label>
                      Até
                      <input
                        type="date"
                        required
                        min={rascunho.inicio}
                        value={rascunho.termino}
                        onChange={(e) =>
                          alterar({ termino: e.target.value, excecoes: "" })
                        }
                      />
                    </label>
                    <label>
                      Intervalo em semanas
                      <input
                        type="number"
                        required
                        min="1"
                        max="12"
                        value={rascunho.frequencia}
                        onChange={(e) =>
                          alterar({ frequencia: e.target.value, excecoes: "" })
                        }
                      />
                    </label>
                  </div>
                  <div>
                    {dias.map((d, i) => (
                      <label key={i}>
                        <input
                          type="checkbox"
                          checked={rascunho.dias.includes(String(i))}
                          onChange={(e) =>
                            alterar({
                              dias: e.target.checked
                                ? rascunho.dias + i
                                : rascunho.dias.replace(String(i), ""),
                              excecoes: "",
                            })
                          }
                        />
                        {d}{" "}
                      </label>
                    ))}
                  </div>
                </>
              )}
              <button disabled={serie && !rascunho.dias}>Ver prévia</button>
              {(rascunho.alvo || rascunho.reposicao) && (
                <button
                  type="button"
                  onClick={() =>
                    alterar({ alvo: "", escopo: "", reposicao: "" })
                  }
                >
                  Voltar à nova reserva
                </button>
              )}
            </form>
            {previa && (
              <div ref={resultado} tabIndex={-1}>
                <h3>Prévia · {previa.previa.length} data(s)</h3>
                <p role="status">{previa.erro}</p>
                {previa.previa.map((item) => (
                  <article key={item.inicio}>
                    {item.original && (
                      <div>Antes · {instante(item.original)}</div>
                    )}
                    <strong>
                      {instante(item.inicio)} – {item.fim.slice(11)}
                    </strong>
                    <div>
                      {item.feriados.map((f) => "Feriado · " + f).join(" · ")}{" "}
                      {item.conflitos.join(" · ") || "Disponível"}
                    </div>
                    {serie && item.conflitos.length > 0 && (
                      <label>
                        Ajustar só esta data
                        <input
                          type="time"
                          defaultValue={item.inicio.slice(11)}
                          onChange={(e) => {
                            if (e.target.value)
                              ajustar(item.inicio, e.target.value);
                          }}
                        />
                      </label>
                    )}
                    {item.alternativas.map((h) => (
                      <button key={h} onClick={() => ajustar(h, h.slice(11))}>
                        Usar {h.slice(11)}
                      </button>
                    ))}
                  </article>
                ))}
                {previa.confirmacao && (
                  <button onClick={() => planejar(previa.confirmacao)}>
                    {rascunho.alvo
                      ? "Confirmar remarcação"
                      : "Confirmar reservas"}
                  </button>
                )}
              </div>
            )}
            {rascunho.excecoes && (
              <p>
                Horários ajustados ·{" "}
                {rascunho.excecoes
                  .split(",")
                  .map((v) => instante(v.replace("=", "T")))
                  .join(" · ")}{" "}
                <button onClick={() => alterar({ excecoes: "" })}>
                  Desfazer ajustes
                </button>
              </p>
            )}
            <details>
              <summary>Serviços, recursos e bloqueios</summary>
              <h3>Recursos</h3>
              {dados.recursos.map((r) => (
                <div key={r.id}>
                  {r.nome} · {r.tipo} · {r.capacidade} vaga(s)
                </div>
              ))}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  salvar("recurso", valores(e.currentTarget));
                }}
              >
                <label>
                  Tipo de recurso
                  <select name="tipo">
                    <option value="sala">Sala</option>
                    <option value="equipamento">Equipamento</option>
                  </select>
                </label>
                {campo("Nome do recurso", "nome")}
                {campo("Capacidade", "capacidade", "number", "1")}
                <button>Cadastrar recurso</button>
              </form>
              <h3>Serviços</h3>
              {dados.servicos.map((s) => (
                <div key={s.id}>
                  {s.nome} · {s.modalidade} · {s.duracao} + {s.preparo} min ·{" "}
                  {s.capacidade} vaga(s) · {nome(equipamentos, s.equipamento)}
                </div>
              ))}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  salvar("servico", valores(e.currentTarget));
                }}
              >
                {campo("Nome do serviço", "nome")}
                {escolha(
                  "Modalidade do serviço",
                  "modalidade",
                  modalidades.map((m) => <option key={m}>{m}</option>),
                )}
                <div className="grade">
                  {campo(
                    "Duração em minutos",
                    "duracao",
                    "number",
                    "50",
                    1,
                    480,
                  )}
                  {campo(
                    "Preparo em minutos",
                    "preparo",
                    "number",
                    "10",
                    0,
                    120,
                  )}
                </div>
                {campo(
                  "Vagas (1 fora do Pilates)",
                  "capacidade",
                  "number",
                  "1",
                )}
                {escolha(
                  "Equipamento",
                  "equipamento",
                  opcoes(equipamentos),
                  "Nenhum",
                )}
                <button>Cadastrar serviço</button>
              </form>
              <h3>Bloqueios e feriados</h3>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  salvar("bloqueio", { alvo: "", ...valores(e.currentTarget) });
                }}
              >
                <label>
                  Tipo de bloqueio
                  <select
                    name="tipo"
                    value={tipo}
                    onChange={(e) => setTipo(e.target.value)}
                  >
                    {[
                      "unidade",
                      "feriado",
                      "sala",
                      "equipamento",
                      "profissional",
                      "paciente",
                    ].map((t) => (
                      <option key={t}>{t}</option>
                    ))}
                  </select>
                </label>
                {!["unidade", "feriado"].includes(tipo) &&
                  escolha("Aplicar a", "alvo", opcoes(alvos))}
                {campo("Início", "inicio", "datetime-local")}
                {campo("Fim", "fim", "datetime-local")}
                {campo("Motivo administrativo", "motivo")}
                <button>
                  Registrar {tipo === "feriado" ? "feriado" : "bloqueio"}
                </button>
              </form>
            </details>
          </>
        )}
      </fieldset>
    </Panel>
  );
}
