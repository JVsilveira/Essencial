import {
  CamposFisio,
  Episodios,
  FichaFisio,
  prepararCampos,
  type Fisio,
} from "./Fisioterapia";
import { Avaliacoes } from "./Avaliacoes";
import { useImperativeHandle, useState } from "react";
import { Panel } from "./components";

export type Props = {
  atalho?: React.Ref<(paciente: string, reserva: string) => void>;
  busy: boolean;
  fuso: string;
  enviar: (
    rota: string,
    dados: object,
    receber: (dados: unknown) => void,
  ) => void;
};
type Paciente = { id: string; nome: string; final: string };
export type Sessao = {
  fisioterapia?: Fisio;
  reserva: string;
  inicio: string;
  modalidade: string;
  momento: string | null;
  autor: string;
  versao: number | null;
  relato: string | null;
  tecnica: string;
  pontos: string;
  duracao: number | null;
  materiais: string;
  lote: string;
  retorno: string;
  plano: string;
  objetivos: string;
  atendimento: string;
  evolucao: string;
  intercorrencias: string;
  recursos: string | null;
  adaptacoes: string;
  resposta: string;
  observacoes: string;
  proxima_avaliacao: string;
  adendos: {
    id: string;
    autor: string;
    momento: string;
    justificativa: string;
    complemento: string;
  }[];
};
type Sequencia = { id: string; nome: string; atividades: string };
type Historico = {
  sequencias?: Sequencia[];
  frequencia?: { realizadas: number; faltas: number; chegadas: number };
  paciente: Paciente & { modalidades: string[] };
  sessoes: Sessao[];
};
const campos = [
  "plano",
  "objetivos",
  "atendimento",
  "evolucao",
  "intercorrencias",
] as const;
const extras = [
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
const nomes = {
  relato: "Relato antes da sessão",
  tecnica: "Técnica realizada",
  pontos: "Pontos ou regiões informados pelo profissional",
  duracao: "Duração em minutos",
  materiais: "Materiais",
  lote: "Lote, quando aplicável",
  retorno: "Retorno",
  recursos: "Recursos utilizados",
  adaptacoes: "Adaptações",
  resposta: "Resposta relatada",
  observacoes: "Observações",
  proxima_avaliacao: "Próxima avaliação",
  plano: "Plano da modalidade",
  objetivos: "Objetivos",
  atendimento: "Atendimento",
  evolucao: "Evolução",
  intercorrencias: "Intercorrências",
};
const assinatura = "Simulação sem validade jurídica";

function camposFicha(sessao: Sessao, editar = false) {
  if (sessao.relato != null || (editar && sessao.modalidade === "acupuntura"))
    return acupuntura;
  return sessao.modalidade === "pilates" && (editar || sessao.recursos != null)
    ? [...campos, ...extras]
    : campos;
}
function rotulo(c: keyof typeof nomes, acupuntura: boolean) {
  if (acupuntura && c === "resposta") return "Resposta após a sessão";
  if (acupuntura && c === "observacoes") return "Observações do profissional";
  return nomes[c];
}
function Ficha({ sessao }: { sessao: Sessao }) {
  if (sessao.fisioterapia) return <FichaFisio f={sessao.fisioterapia} />;
  return (
    <>
      {camposFicha(sessao).map((c) => (
        <p key={c}>
          <strong>
            {c === "atendimento" && sessao.recursos != null
              ? "Atividades realizadas"
              : rotulo(c, sessao.relato != null)}
          </strong>
          <br />
          {c === "proxima_avaliacao"
            ? sessao[c].split("-").reverse().join("/")
            : sessao[c]}
        </p>
      ))}
    </>
  );
}

export function Prontuario({ atalho, busy, enviar, fuso }: Props) {
  const [pacientes, setPacientes] = useState<Paciente[]>();
  const [historico, setHistorico] = useState<Historico>();
  const [aberta, setAberta] = useState<Sessao>();
  const [revisada, setRevisada] = useState<Sessao>();
  const [copia, setCopia] = useState("");
  const [alterada, setAlterada] = useState(false);
  const [aviso, setAviso] = useState("");
  const data = (s: string) =>
    new Date(s).toLocaleString("pt-BR", { timeZone: fuso });
  function abrir(paciente: string, reserva?: string) {
    enviar("prontuario/historico", { paciente }, (d) => {
      const dados = d as Historico;
      const sessao = dados.sessoes.find(
        (s) => s.reserva === reserva && !s.momento,
      );
      setHistorico(dados);
      setAlterada(false);
      setAberta(sessao);
      if (reserva)
        requestAnimationFrame(() =>
          document.getElementById("ficha-" + reserva)?.focus(),
        );
      setRevisada(undefined);
      setCopia("");
      setAviso("");
    });
  }
  useImperativeHandle(atalho, () => abrir);
  const paciente = historico?.paciente.id;
  const alvo = { paciente, reserva: aberta?.reserva };
  const versao = { ...alvo, versao: String(aberta?.versao ?? 0) };
  function concluir(rota: string, body: object) {
    enviar("prontuario/" + rota, { ...body, assinatura }, () => {
      setAberta(undefined);
      setRevisada(undefined);
      setHistorico(undefined);
      setAviso(
        rota === "concluir" ? "Sessão concluída." : "Adendo registrado.",
      );
      setCopia("");
    });
  }
  return (
    <Panel title="Prontuário">
      <div className="prontuario">
        <p>{assinatura}. Use somente dados fictícios.</p>
        <button
          disabled={busy}
          onClick={() =>
            enviar("prontuario/pacientes", {}, (d) =>
              setPacientes((d as { pacientes: Paciente[] }).pacientes),
            )
          }
        >
          Listar pacientes vinculados
        </button>
        {pacientes?.length === 0 && <p>Sem pacientes vinculados.</p>}
        {pacientes?.map((p) => (
          <button disabled={busy} key={p.id} onClick={() => abrir(p.id)}>
            {p.nome} · {p.final || p.id.slice(0, 8)}
          </button>
        ))}
        <p role="status">{aviso}</p>
        {historico && (
          <>
            <h3>{historico.paciente.nome}</h3>
            <button disabled={busy} onClick={() => abrir(paciente!)}>
              Atualizar histórico
            </button>
            <button
              disabled={busy}
              onClick={() =>
                enviar("prontuario/copia", { paciente }, (d) =>
                  setCopia(JSON.stringify(d, null, 2)),
                )
              }
            >
              Gerar cópia dos registros concluídos
            </button>
            {copia && (
              <label>
                Cópia autorizada (JSON)
                <textarea
                  readOnly
                  value={copia}
                  rows={8}
                  onFocus={(e) => e.target.select()}
                />
              </label>
            )}
            {!historico.sessoes.length && (
              <p>Sem atendimentos com chegada registrada.</p>
            )}
            {historico.frequencia && (
              <section>
                <h4>Frequência de Pilates · histórico completo</h4>
                <p>
                  Realizadas {historico.frequencia.realizadas} · Faltas{" "}
                  {historico.frequencia.faltas} · Chegadas em aberto{" "}
                  {historico.frequencia.chegadas}
                </p>
                <details key={paciente}>
                  <summary>Preparar sequência de atividades</summary>
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      const form = e.currentTarget;
                      enviar(
                        "prontuario/sequencia",
                        { paciente, ...Object.fromEntries(new FormData(form)) },
                        (d) => {
                          setHistorico({
                            ...historico,
                            sequencias: [
                              ...historico.sequencias!,
                              d as Sequencia,
                            ],
                          });
                          form.reset();
                          setAviso(
                            "Sequência disponível nas suas fichas de Pilates.",
                          );
                        },
                      );
                    }}
                  >
                    <label>
                      Nome da sequência
                      <input required name="nome" maxLength={80} />
                    </label>
                    <label>
                      Atividades comuns
                      <textarea required name="atividades" maxLength={4000} />
                    </label>
                    <button disabled={busy}>Salvar sequência</button>
                  </form>
                </details>
              </section>
            )}
            {historico.paciente.modalidades.includes("fisioterapia") && (
              <Episodios sessoes={historico.sessoes} />
            )}
            <Avaliacoes
              key={paciente}
              paciente={paciente!}
              sessoes={historico.sessoes}
              fuso={fuso}
              busy={busy}
              enviar={enviar}
            />
            {historico.sessoes.map((s) => (
              <article key={s.reserva} tabIndex={-1} id={"ficha-" + s.reserva}>
                <h4>
                  {data(s.inicio)} · {s.modalidade}
                </h4>
                {s.momento ? (
                  <>
                    <p>
                      Concluída em {data(s.momento)} · Autor {s.autor} ·{" "}
                      {assinatura}
                    </p>
                    <Ficha sessao={s} />
                    {s.adendos.map((a) => (
                      <div key={a.id}>
                        <strong>
                          Adendo · {data(a.momento)} · {a.autor}
                        </strong>
                        <p>{a.justificativa}</p>
                        <p>{a.complemento}</p>
                      </div>
                    ))}
                  </>
                ) : (
                  <p>
                    {s.versao
                      ? "Rascunho privado · versão " + s.versao
                      : "Aguardando registro"}
                  </p>
                )}
                {aberta?.reserva !== s.reserva ? (
                  <button
                    disabled={busy}
                    onClick={() => {
                      setAlterada(false);
                      setAberta(s);
                      setRevisada(undefined);
                      setAviso("");
                    }}
                  >
                    {s.momento ? "Adicionar adendo" : "Registrar atendimento"}
                  </button>
                ) : s.momento ? (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      concluir("adendo", {
                        ...alvo,
                        ...Object.fromEntries(new FormData(e.currentTarget)),
                      });
                    }}
                  >
                    <label>
                      Justificativa
                      <textarea
                        required
                        name="justificativa"
                        maxLength={4000}
                      />
                    </label>
                    <label>
                      Complemento
                      <textarea required name="complemento" maxLength={4000} />
                    </label>
                    <button disabled={busy}>Assinar adendo em simulação</button>
                  </form>
                ) : revisada ? (
                  <>
                    <h4>Revisão da versão {s.versao}</h4>
                    <Ficha sessao={revisada} />
                    <button
                      disabled={busy}
                      onClick={() => setRevisada(undefined)}
                    >
                      Voltar à edição
                    </button>
                    <button
                      disabled={busy}
                      onClick={() => concluir("concluir", versao)}
                    >
                      Assinar em simulação e concluir
                    </button>
                  </>
                ) : (
                  <form
                    key={s.versao}
                    onChange={() => setAlterada(true)}
                    onSubmit={(e) => {
                      e.preventDefault();
                      const camposSalvos = Object.fromEntries(
                        new FormData(e.currentTarget),
                      );
                      if (s.modalidade === "fisioterapia")
                        prepararCampos(camposSalvos);
                      enviar(
                        s.modalidade === "fisioterapia"
                          ? "prontuario/fisioterapia"
                          : s.modalidade === "acupuntura"
                            ? "prontuario/acupuntura"
                            : s.modalidade === "pilates"
                              ? "prontuario/pilates"
                              : "prontuario/rascunho",
                        { ...versao, ...camposSalvos },
                        (d) => {
                          const nova = {
                            ...s,
                            ...(s.modalidade === "fisioterapia"
                              ? { fisioterapia: (d as Sessao).fisioterapia }
                              : camposSalvos),
                            versao: (d as { versao: number }).versao,
                          };
                          setAlterada(false);
                          setAberta(nova);
                          setHistorico({
                            ...historico,
                            sessoes: historico.sessoes.map((item) =>
                              item.reserva === s.reserva ? nova : item,
                            ),
                          });
                          setAviso("Rascunho salvo no servidor.");
                        },
                      );
                    }}
                  >
                    {s.modalidade === "pilates" && (
                      <label>
                        Sequência de atividades
                        <select
                          disabled={busy}
                          defaultValue=""
                          onChange={(e) => {
                            const item = historico.sequencias?.find(
                              (v) => v.id === e.target.value,
                            );
                            const campo =
                              e.currentTarget.form?.elements.namedItem(
                                "atendimento",
                              );
                            if (item && campo instanceof HTMLTextAreaElement) {
                              campo.value = item.atividades;
                              setAlterada(true);
                              campo.focus();
                            }
                            e.target.value = "";
                          }}
                        >
                          <option value="">
                            Selecionar e substituir atividades
                          </option>
                          {historico.sequencias?.map((v) => (
                            <option key={v.id} value={v.id}>
                              {v.nome}
                            </option>
                          ))}
                        </select>
                        Revise as atividades para esta pessoa antes de concluir.
                      </label>
                    )}
                    {s.modalidade === "acupuntura" && (
                      <p>
                        Campos obrigatórios em validação com Aline. Registre o
                        acompanhamento com ou sem pontuação.
                      </p>
                    )}
                    {s.modalidade === "fisioterapia" ? (
                      <CamposFisio
                        sessao={s}
                        ultima={historico.sessoes.find(
                          (item) => item.momento && item.fisioterapia,
                        )}
                      />
                    ) : (
                      camposFicha(s, true).map((c) => (
                        <label key={c}>
                          {c === "atendimento" && s.modalidade === "pilates"
                            ? "Atividades realizadas"
                            : rotulo(c, s.modalidade === "acupuntura")}
                          {c === "duracao" ? (
                            <input
                              type="number"
                              name={c}
                              min={1}
                              max={9999}
                              step={1}
                              defaultValue={s[c] ?? ""}
                            />
                          ) : c === "proxima_avaliacao" ? (
                            <input type="date" name={c} defaultValue={s[c]} />
                          ) : (
                            <textarea
                              name={c}
                              defaultValue={
                                s[c] ??
                                (s.modalidade !== "acupuntura" &&
                                (c === "plano" || c === "objetivos")
                                  ? historico.sessoes.find(
                                      (item) =>
                                        item.inicio < s.inicio &&
                                        item.modalidade === s.modalidade &&
                                        item.momento,
                                    )?.[c]
                                  : "")
                              }
                              maxLength={4000}
                            />
                          )}
                        </label>
                      ))
                    )}
                    <button disabled={busy}>Salvar rascunho</button>
                    {alterada && <p>Salve as alterações antes de revisar.</p>}
                    {s.modalidade === "pilates" && (
                      <p>
                        Preencha todos os campos para revisar. Indique “Nenhuma”
                        quando aplicável.
                      </p>
                    )}
                    {s.versao && !alterada && (
                      <button
                        disabled={busy}
                        type="button"
                        onClick={() =>
                          enviar("prontuario/revisar", versao, (d) =>
                            setRevisada((d as { ficha: Sessao }).ficha),
                          )
                        }
                      >
                        Revisar versão salva
                      </button>
                    )}
                  </form>
                )}
              </article>
            ))}
          </>
        )}
      </div>
    </Panel>
  );
}
