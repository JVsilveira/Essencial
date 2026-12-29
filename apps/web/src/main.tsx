import { useEffect, useRef, useState, type FormEvent } from "react";
import { createRoot } from "react-dom/client";
import { Layout, Panel } from "./components";
import "./style.css";
import { Prontuario } from "./Prontuario";
import { Hoje } from "./Hoje";
import { Agenda } from "./Agenda";
import { Financeiro } from "./Financeiro";
import { Crm } from "./Crm";

type Conta = { id: string; login: string; ativa: boolean; funcoes: string[] };
type Evento = {
  momento: string;
  autor: string | null;
  acao: string;
  alvo: string | null;
  resultado: string;
  detalhe: string | null;
};
type Modo = "entrar" | "ativar" | "recuperar";
const funcoes = ["recepcao", "profissional", "financeiro", "gestao"];
const nomes: Record<string, string> = {
  recepcao: "Recepção",
  profissional: "Profissional",
  financeiro: "Financeiro",
  gestao: "Gestão",
  tecnica: "Administração técnica",
};
const titulos = {
  entrar: "Entrar",
  ativar: "Ativar conta",
  recuperar: "Recuperar acesso",
};

function App() {
  const [modo, setModo] = useState<Modo>("entrar");
  const [perfil, setPerfil] = useState<Conta>();
  const [convite, setConvite] = useState<{
    login: string;
    segredo: string;
    convite: string;
  }>();
  const [codigo, setCodigo] = useState("");
  const [contas, setContas] = useState<Conta[]>();
  const [eventos, setEventos] = useState<Evento[]>();
  const [mensagem, setMensagem] = useState("");
  const [busy, setBusy] = useState(false);
  const [fuso, setFuso] = useState<string>();
  const pendente = useRef(false);
  const timer = useRef<number>(undefined);
  const requisicao = useRef<AbortController>(undefined);
  const atendimento = useRef<
    ((paciente: string, reserva: string) => void) | null
  >(null);
  const retorno = useRef<((id: string) => void) | null>(null);
  const vagas = useRef<
    ((data: string, modalidade: string, profissional: string) => void) | null
  >(null);
  const [caixa, setCaixa] = useState(false);
  function limpar() {
    setCaixa(false);
    setMensagem("");
    requisicao.current?.abort();
    clearTimeout(timer.current);
    setPerfil(undefined);
    setFuso(undefined);
    setCodigo("");
    setConvite(undefined);
    setContas(undefined);
    setEventos(undefined);
    setModo("entrar");
  }
  useEffect(() => {
    const ocultar = () => limpar();
    window.addEventListener("pagehide", ocultar);
    return () => window.removeEventListener("pagehide", ocultar);
  }, []);
  async function enviar(
    rota: string,
    body: object = {},
    receber?: (dados: unknown) => void,
  ) {
    if (pendente.current) return;
    pendente.current = true;
    setBusy(true);
    setMensagem("");
    const controller = new AbortController();
    requisicao.current = controller;
    try {
      const res = await fetch("/api/acesso/" + rota, {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-Essencial": "1" },
        body: JSON.stringify(body),
        signal: AbortSignal.any([
          controller.signal,
          AbortSignal.timeout(10000),
        ]),
      });
      if (res.status === 401) {
        limpar();
        setMensagem("Sessão encerrada. Entre novamente.");
        return;
      }
      if (!res.ok) {
        setMensagem(
          res.status === 400
            ? rota === "avaliacao/coleta"
              ? "Confira o momento, a faixa, a precisão, as respostas obrigatórias e a data."
              : "Confira a faixa, a precisão, as respostas obrigatórias e a data."
            : res.status === 409
              ? rota === "prontuario/sequencia"
                ? "Já existe uma sequência com esse nome. Escolha outro."
                : "Conflito de versão. Confira o histórico antes de tentar novamente."
              : res.status === 429
                ? "Limite atingido. Aguarde dez minutos."
                : res.status === 403
                  ? "Acesso recusado. Confira os dados e as permissões. Se houve edição simultânea, reabra o cadastro."
                  : "Serviço indisponível. Tente novamente.",
        );
        return;
      }
      const data = await res.json();
      if (controller.signal.aborted) return;
      if (rota === "recuperar") {
        limpar();
        setModo("ativar");
        setConvite({ ...data, login: (body as { login: string }).login });
        return;
      }
      if (rota === "sair") {
        limpar();
        return;
      }
      clearTimeout(timer.current);
      timer.current = window.setTimeout(() => {
        limpar();
        setMensagem("Sessão encerrada por inatividade.");
      }, 900000);
      if (receber) {
        receber(data);
        return;
      }
      if (rota === "entrar" || rota === "ativar") {
        setPerfil(data);
        setCaixa(
          data.funcoes.includes("financeiro") &&
            !data.funcoes.some((f: string) =>
              ["gestao", "recepcao", "profissional"].includes(f),
            ),
        );
        setFuso(data.fuso);
        setConvite(undefined);
        setCodigo(data.recuperacao ?? "");
      } else if (rota === "contas") {
        setContas(data.contas);
        setEventos(undefined);
      } else if (rota === "auditoria") {
        setEventos(data.eventos);
        setContas(undefined);
      } else {
        setContas(undefined);
        setMensagem("Alteração registrada. Consulte as contas novamente.");
      }
    } catch {
      if (!controller.signal.aborted)
        setMensagem("Falha de comunicação. Tente novamente.");
    } finally {
      if (rota === "sair") limpar();
      pendente.current = false;
      setBusy(false);
    }
  }
  function autenticar(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void enviar(modo, Object.fromEntries(new FormData(event.currentTarget)));
  }
  async function conexao() {
    if (pendente.current) return;
    pendente.current = true;
    setBusy(true);
    try {
      const res = await fetch("/api/health", {
        signal: AbortSignal.timeout(5000),
      });
      if (!res.ok) throw new Error();
      const data = await res.json();
      setFuso(data.timezone);
      setMensagem(
        "API e banco conectados. Fuso horário de " + data.timezone + ".",
      );
    } catch {
      setMensagem("Banco indisponível. Tente novamente.");
    } finally {
      pendente.current = false;
      setBusy(false);
    }
  }
  return (
    <Layout>
      <h1>{perfil ? perfil.login : titulos[modo]}</h1>
      <p role="status">{busy ? "Aguarde…" : mensagem}</p>
      {perfil ? (
        <Panel title="Minha conta">
          <p>
            {perfil.funcoes.map((f) => nomes[f]).join(" · ") ||
              "Nenhuma função atribuída."}
          </p>
          {codigo && (
            <>
              <p>
                Guarde o código de recuperação em local seguro. Ele aparece uma
                única vez.
              </p>
              <code>{codigo}</code>
              <button onClick={() => setCodigo("")}>Já guardei</button>
            </>
          )}
          <button disabled={busy} onClick={() => enviar("sair")}>
            Sair
          </button>
          {perfil.funcoes.includes("tecnica") && (
            <>
              <button disabled={busy} onClick={() => enviar("contas")}>
                Contas
              </button>
              <button disabled={busy} onClick={() => enviar("auditoria")}>
                Auditoria
              </button>
            </>
          )}
        </Panel>
      ) : (
        <Panel title="Acesso individual">
          {convite && (
            <p>
              Cadastre a nova chave no autenticador por tempo e confirme o
              código em até 15 minutos. <code>{convite.segredo}</code>
            </p>
          )}
          <form key={modo} onSubmit={autenticar}>
            <label>
              Identificador
              <input
                name="login"
                required
                defaultValue={convite?.login}
                autoComplete="username"
              />
            </label>
            {modo === "ativar" && (
              <label>
                Convite
                <input
                  name="convite"
                  required
                  type="password"
                  defaultValue={convite?.convite}
                  autoComplete="off"
                />
              </label>
            )}
            <label>
              {modo === "ativar"
                ? "Nova senha (mínimo de 12 caracteres)"
                : "Senha"}
              <input
                name="senha"
                type="password"
                required
                minLength={12}
                maxLength={128}
                autoComplete={
                  modo === "ativar" ? "new-password" : "current-password"
                }
              />
            </label>
            {modo === "recuperar" ? (
              <label>
                Código de recuperação
                <input
                  name="recuperacao"
                  type="password"
                  required
                  autoComplete="off"
                />
              </label>
            ) : (
              <label>
                Código do autenticador
                <input
                  name="codigo"
                  required
                  inputMode="numeric"
                  pattern="[0-9]{6}"
                  autoComplete="one-time-code"
                />
              </label>
            )}
            <button disabled={busy}>{titulos[modo]}</button>
          </form>
          {(["entrar", "ativar", "recuperar"] as const)
            .filter((m) => m !== modo)
            .map((m) => (
              <button
                key={m}
                disabled={busy}
                onClick={() => {
                  limpar();
                  setModo(m);
                  setMensagem("");
                }}
              >
                {titulos[m]}
              </button>
            ))}
          <button disabled={busy} onClick={conexao}>
            Verificar conexão
          </button>
        </Panel>
      )}
      {contas && (
        <Panel title="Contas">
          {contas.map((c) => (
            <form
              key={c.id}
              onSubmit={(e) => {
                e.preventDefault();
                void enviar("permissoes", {
                  alvo: c.id,
                  funcoes: new FormData(e.currentTarget).getAll("funcao"),
                });
              }}
            >
              <strong>{c.login}</strong>
              {!c.ativa ? (
                "Desligada"
              ) : c.funcoes.includes("tecnica") ? (
                "Administração técnica"
              ) : (
                <>
                  {funcoes.map((f) => (
                    <label key={f}>
                      <input
                        type="checkbox"
                        name="funcao"
                        value={f}
                        defaultChecked={c.funcoes.includes(f)}
                      />
                      {nomes[f]}
                    </label>
                  ))}
                  <button disabled={busy}>Salvar funções</button>
                  {c.funcoes.includes("profissional") && (
                    <label>
                      Habilitação
                      <select name="modalidade">
                        <option>pilates</option>
                        <option>acupuntura</option>
                        <option>fisioterapia</option>
                      </select>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={(e) =>
                          enviar("habilitar", {
                            alvo: c.id,
                            modalidade: new FormData(e.currentTarget.form!).get(
                              "modalidade",
                            ),
                          })
                        }
                      >
                        Habilitar modalidade
                      </button>
                    </label>
                  )}
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => {
                      if (
                        confirm(
                          "Desligar " +
                            c.login +
                            " e revogar todas as sessões?",
                        )
                      )
                        void enviar("desligar", { alvo: c.id });
                    }}
                  >
                    Desligar
                  </button>
                </>
              )}
            </form>
          ))}
        </Panel>
      )}
      {eventos && (
        <Panel title="Últimos 50 eventos">
          {eventos.length === 0
            ? "Nenhum evento."
            : eventos.map((e, i) => (
                <p key={i}>
                  {new Date(e.momento).toLocaleString("pt-BR", {
                    timeZone: fuso ?? "America/Sao_Paulo",
                  })}{" "}
                  · {e.acao} · {e.resultado} · {e.autor ?? "Sem identificação"}{" "}
                  {e.alvo} {e.detalhe}
                </p>
              ))}
        </Panel>
      )}
      {perfil && (
        <Hoje
          conta={perfil.id}
          funcoes={perfil.funcoes}
          fuso={fuso!}
          busy={busy}
          enviar={enviar}
          caixa={caixa}
          alternar={() => setCaixa(!caixa)}
          expirar={limpar}
          atendimento={(p, r) => atendimento.current?.(p, r)}
          retorno={(id) => retorno.current?.(id)}
          vagas={(data, m, p) => {
            vagas.current?.(data, m, p);
            document
              .querySelector<HTMLElement>('[aria-label="Agenda"]')
              ?.scrollIntoView();
          }}
        />
      )}
      <div hidden={!caixa && perfil?.funcoes.includes("financeiro")}>
        {perfil?.funcoes.some((f) =>
          ["recepcao", "financeiro", "gestao"].includes(f),
        ) && <Financeiro perfil={perfil} busy={busy} enviar={enviar} />}
      </div>
      <div hidden={caixa}>
        {perfil?.funcoes.includes("profissional") && (
          <Prontuario
            atalho={atendimento}
            busy={busy}
            enviar={enviar}
            fuso={fuso!}
          />
        )}
        {perfil?.funcoes.some((f) =>
          ["recepcao", "profissional"].includes(f),
        ) && (
          <Agenda
            atalho={vagas}
            enviar={enviar}
            busy={busy}
            fuso={fuso!}
            editar={perfil.funcoes.includes("recepcao")}
          />
        )}
        {perfil?.funcoes.includes("recepcao") && (
          <Crm
            atalho={retorno}
            enviar={enviar}
            busy={busy}
            login={perfil.login}
            fuso={fuso!}
          />
        )}
      </div>
    </Layout>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
