import { useImperativeHandle, useState, useRef, type FormEvent } from "react";
import { Panel } from "./components";

type Pessoa = {
  id: string;
  nome: string;
  final: string;
  estado: string;
  paciente: boolean;
  acao: string;
  retorno: string;
};
type Profissional = { id: string; login: string; modalidade: string };
type Lista = {
  lista: Pessoa[];
  equipe: Profissional[];
  profissionais: Profissional[];
};
type Cadastro = Pessoa & {
  versao: number;
  telefone: string;
  origem: string;
  horario: string;
  responsavel: string;
  contato: string;
  telefone_contato: string;
  representante: string;
  representacao: string;
  aviso: string;
  divulgacao: string;
};
type Detalhe = {
  cadastro: Cadastro;
  pedidos: {
    id: string;
    tipo: string;
    solicitante: string;
    prazo: string;
    responsavel: string;
    verificacao: string;
    concluido: boolean;
  }[];
  historico: {
    momento: string;
    login: string;
    evento: string;
    pedido: string | null;
  }[];
  vinculos: Profissional[];
};
type Revisao = { duplicados: Pessoa[]; confirmacao: string };
type Props = {
  atalho?: React.Ref<(id: string) => void>;
  busy: boolean;
  login: string;
  fuso: string;
  enviar: (
    rota: string,
    body: object,
    receber: (dados: unknown) => void,
  ) => void;
};
const dia = (data: string) => data.split("-").reverse().join("/");
const resumo = (p: Pessoa) =>
  p.nome +
  " · final " +
  p.final +
  " · " +
  (p.paciente ? "Paciente" : "Contato") +
  " · " +
  p.estado;
function campo(
  nome: string,
  titulo: string,
  valor = "",
  tipo = "text",
  obrigatorio = true,
) {
  return (
    <label>
      {titulo}
      <input
        name={nome}
        type={tipo}
        required={obrigatorio}
        defaultValue={valor}
        maxLength={120}
      />
    </label>
  );
}
function escolha(
  nome: string,
  titulo: string,
  opcoes: string[],
  valor = "",
  vazio = "",
) {
  return (
    <label>
      {titulo}
      <select name={nome} defaultValue={valor} required={!vazio}>
        {vazio && <option value="">{vazio}</option>}
        {opcoes.map((o) => (
          <option key={o}>{o}</option>
        ))}
      </select>
    </label>
  );
}
export function Crm({ atalho, busy, login, fuso, enviar }: Props) {
  const [lista, setLista] = useState<Lista>();
  const [detalhe, setDetalhe] = useState<Detalhe>();
  const [modo, setModo] = useState("lista");
  const [revisao, setRevisao] = useState<Revisao>();
  const [salvo, setSalvo] = useState("");
  const titulo = useRef<HTMLHeadingElement>(null);
  const busca = useRef("");
  const c = detalhe?.cadastro;
  const alvo = c?.id ?? "";
  function mostrar(tela: string) {
    setModo(tela);
    setRevisao(undefined);
    titulo.current?.focus();
  }
  function buscar(valor: string) {
    enviar("crm/buscar", { busca: valor }, (dados) => {
      busca.current = valor;
      setLista(dados as Lista);
      setDetalhe(undefined);
      mostrar("lista");
    });
  }
  function abrir(id: string) {
    enviar("crm/abrir", { alvo: id }, (dados) => {
      setDetalhe(dados as Detalhe);
      mostrar("detalhe");
    });
  }
  useImperativeHandle(atalho, () => abrir);
  function gravar(rota: string, body: object) {
    enviar("crm/" + rota, { alvo, ...body }, (dados) => {
      const resposta = dados as Revisao & { id: string };
      if (resposta.duplicados) {
        setRevisao(resposta);
        return;
      }
      setSalvo(resposta.id);
      mostrar("salvo");
    });
  }
  function enviarForm(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const valores = Object.fromEntries(new FormData(event.currentTarget));
    if (modo === "converter") {
      const [profissional, modalidade] = String(valores.vinculo).split("/");
      gravar(modo, {
        profissional,
        modalidade,
        confirmacao: revisao?.confirmacao ?? "",
      });
    } else if (modo === "salvar") {
      gravar(modo, {
        ...valores,
        versao: String(c?.versao ?? 0),
        confirmacao: revisao?.confirmacao ?? "",
      });
    } else gravar(modo, valores);
  }
  const responsavel = (valor?: string) => (
    <label>
      Responsável
      <select
        name="responsavel"
        required
        defaultValue={valor ?? lista?.equipe.find((e) => e.login === login)?.id}
      >
        {lista?.equipe.map((e) => (
          <option value={e.id} key={e.id}>
            {e.login}
          </option>
        ))}
      </select>
    </label>
  );
  function historico(pedido: string | null) {
    return detalhe?.historico
      .filter((h) => h.pedido === pedido)
      .map((h, i) => (
        <p key={i}>
          {new Date(h.momento).toLocaleString("pt-BR", { timeZone: fuso })} ·{" "}
          {h.login} · {h.evento}
        </p>
      ));
  }
  const titulos: Record<string, string> = {
    lista: "Contatos e pacientes",
    salvar: c ? "Editar cadastro" : "Novo contato",
    converter: "Converter em paciente",
    pedido: "Novo pedido",
    salvo: "Registro salvo",
    detalhe: c?.nome ?? "",
  };
  return (
    <Panel title="Relacionamento">
      <h3 tabIndex={-1} ref={titulo}>
        {titulos[modo]}
      </h3>
      <fieldset disabled={busy}>
        {modo === "lista" ? (
          <>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                buscar(String(new FormData(e.currentTarget).get("busca")));
              }}
            >
              <label>
                Nome ou telefone
                <input
                  name="busca"
                  type="search"
                  defaultValue={busca.current}
                  maxLength={120}
                />
              </label>
              <button>Buscar</button>
            </form>
            {lista && (
              <>
                <button onClick={() => mostrar("salvar")}>Novo contato</button>
                {!lista.lista.length && <p>Nenhum cadastro encontrado.</p>}
                {lista.lista.map((p) => (
                  <button
                    className="pessoa"
                    key={p.id}
                    onClick={() => abrir(p.id)}
                  >
                    {resumo(p)}
                    <small>
                      {p.acao} · {dia(p.retorno)}
                    </small>
                  </button>
                ))}
                {lista.lista.length === 100 && (
                  <p>Refine a busca para ver outros resultados.</p>
                )}
              </>
            )}
          </>
        ) : (
          <>
            <button onClick={() => buscar(busca.current)}>
              Voltar à lista
            </button>
            {c && ["salvar", "pedido", "converter"].includes(modo) && (
              <button onClick={() => mostrar("detalhe")}>Cancelar</button>
            )}
            {modo === "salvo" && (
              <button onClick={() => abrir(salvo)}>Ver cadastro</button>
            )}
            {modo === "detalhe" && c && detalhe && (
              <>
                <p>
                  {c.paciente ? "Paciente" : "Contato"} · {c.estado} ·{" "}
                  {c.telefone}
                </p>
                <p>
                  {c.origem} · {c.horario} ·{" "}
                  {lista?.equipe.find((e) => e.id === c.responsavel)?.login ??
                    "Responsável inativo"}
                </p>
                <p>
                  {c.acao} · {dia(c.retorno)}
                </p>
                {c.contato && (
                  <p>
                    Contato comum · {c.contato} · {c.telefone_contato}
                  </p>
                )}
                {c.representante && (
                  <p>
                    Representante legal · {c.representante} · {c.representacao}
                  </p>
                )}
                <p>
                  Ciência do aviso · {c.aviso || "Pendente"}
                  <br />
                  Divulgação · {c.divulgacao || "Sem autorização"}
                </p>
                {detalhe.vinculos.map((v) => (
                  <p key={v.login + v.modalidade}>
                    {v.login} · {v.modalidade}
                  </p>
                ))}
                {c.estado !== "arquivado" && (
                  <>
                    <button onClick={() => mostrar("salvar")}>Editar</button>
                    {c.estado === "ativo" && !c.paciente && (
                      <button onClick={() => mostrar("converter")}>
                        Converter em paciente
                      </button>
                    )}
                    <button
                      onClick={() =>
                        gravar("estado", {
                          estado: c.estado === "ativo" ? "pausado" : "ativo",
                        })
                      }
                    >
                      {c.estado === "ativo" ? "Pausar" : "Retomar"}
                    </button>
                    <button
                      onClick={() => {
                        if (
                          window.confirm(
                            "Arquivar este cadastro? O histórico será preservado.",
                          )
                        )
                          gravar("estado", { estado: "arquivado" });
                      }}
                    >
                      Arquivar
                    </button>
                  </>
                )}
                <h3>Pedidos de privacidade</h3>
                <button onClick={() => mostrar("pedido")}>Novo pedido</button>
                {detalhe.pedidos.map((p) => (
                  <article key={p.id}>
                    <strong>
                      {p.tipo === "acesso" ? "Acesso" : "Correção"} ·{" "}
                      {p.solicitante}
                    </strong>
                    <p>
                      Prazo {dia(p.prazo)} · {p.responsavel}
                    </p>
                    <p>
                      {p.verificacao || "Verificação pendente"} ·{" "}
                      {p.concluido ? "Concluído" : "Aberto"}
                    </p>
                    <details>
                      <summary>Histórico do pedido</summary>
                      {historico(p.id)}
                    </details>
                    {!p.concluido && login === p.responsavel && (
                      <button
                        onClick={() =>
                          gravar("atender", {
                            pedido: p.id,
                            verificacao: p.verificacao
                              ? ""
                              : p.solicitante === "Titular"
                                ? "Documento conferido"
                                : "Identidade e representação conferidas",
                          })
                        }
                      >
                        {p.verificacao
                          ? "Concluir pedido"
                          : p.solicitante === "Titular"
                            ? "Confirmar identidade conferida"
                            : "Confirmar identidade e representação conferidas"}
                      </button>
                    )}
                  </article>
                ))}
                <h3>Histórico administrativo</h3>
                {historico(null)}
              </>
            )}
            {["salvar", "converter", "pedido"].includes(modo) && (
              <form
                key={modo}
                onSubmit={enviarForm}
                onChange={() => setRevisao(undefined)}
              >
                {modo === "salvar" && (
                  <>
                    {campo("nome", "Nome", c?.nome)}
                    {campo("telefone", "Telefone com DDD", c?.telefone, "tel")}
                    {escolha(
                      "origem",
                      "Origem",
                      ["Instagram", "Indicação", "Outro"],
                      c?.origem,
                    )}
                    {escolha(
                      "horario",
                      "Preferência de horário",
                      ["Manhã", "Tarde", "Noite", "Flexível"],
                      c?.horario,
                    )}
                    {responsavel(c?.responsavel)}
                    {escolha(
                      "acao",
                      "Próxima ação",
                      [
                        "Ligar",
                        "Confirmar horário",
                        "Enviar horários",
                        "Aguardar retorno",
                      ],
                      c?.acao,
                    )}
                    {campo(
                      "retorno",
                      "Data da próxima ação",
                      c?.retorno,
                      "date",
                    )}
                    <h3>Contato comum</h3>
                    {campo(
                      "contato",
                      "Nome do contato",
                      c?.contato,
                      "text",
                      false,
                    )}
                    {campo(
                      "telefone_contato",
                      "Telefone do contato",
                      c?.telefone_contato,
                      "tel",
                      false,
                    )}
                    <h3>Representação legal</h3>
                    {detalhe?.pedidos.some(
                      (p) => !p.concluido && p.solicitante === "Representante",
                    ) && (
                      <p>
                        Conclua os pedidos do representante antes de alterar a
                        representação.
                      </p>
                    )}
                    {campo(
                      "representante",
                      "Representante legal",
                      c?.representante,
                      "text",
                      false,
                    )}
                    {escolha(
                      "representacao",
                      "Forma de representação",
                      ["Poder familiar", "Tutela", "Curatela", "Procuração"],
                      c?.representacao,
                      "Sem representação",
                    )}
                    {escolha(
                      "aviso",
                      "Ciência do aviso de privacidade",
                      ["v1"],
                      c?.aviso,
                      "Pendente",
                    )}
                    {escolha(
                      "divulgacao",
                      "Autorização para divulgação",
                      ["Autorizada", "Revogada"],
                      c?.divulgacao,
                      "Sem autorização",
                    )}
                  </>
                )}
                {modo === "converter" && (
                  <>
                    <p>
                      {c?.nome} · {c?.telefone}
                    </p>
                    <label>
                      Profissional habilitado
                      <select name="vinculo" required>
                        <option value="">Selecione</option>
                        {lista?.profissionais.map((p) => (
                          <option
                            key={p.id + p.modalidade}
                            value={p.id + "/" + p.modalidade}
                          >
                            {p.login} · {p.modalidade}
                          </option>
                        ))}
                      </select>
                    </label>
                    {!lista?.profissionais.length && (
                      <p>
                        Cadastre uma habilitação para o profissional antes de
                        continuar.
                      </p>
                    )}
                  </>
                )}
                {modo === "pedido" && (
                  <>
                    <p>{c?.nome}</p>
                    <label>
                      Tipo
                      <select name="tipo">
                        <option value="acesso">Acesso</option>
                        <option value="correcao">Correção</option>
                      </select>
                    </label>
                    {escolha(
                      "solicitante",
                      "Solicitante",
                      c?.representante
                        ? ["Titular", "Representante"]
                        : ["Titular"],
                    )}
                    {campo("prazo", "Prazo", "", "date")}
                    {responsavel()}
                  </>
                )}
                {revisao && (
                  <aside role="alert">
                    <strong>Possíveis duplicidades</strong>
                    {revisao.duplicados.map((p, i) => (
                      <p key={i}>{resumo(p)}</p>
                    ))}
                    <p>Confira se são pessoas distintas antes de confirmar.</p>
                  </aside>
                )}
                <button>
                  {revisao
                    ? "Confirmar cadastros distintos"
                    : modo === "converter"
                      ? "Converter"
                      : "Salvar"}
                </button>
              </form>
            )}
          </>
        )}
      </fieldset>
    </Panel>
  );
}
