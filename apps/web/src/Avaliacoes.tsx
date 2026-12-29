import { useState, useRef, useEffect } from "react";
import type { Props, Sessao } from "./Prontuario";

type Instrumento = {
  id: string;
  nome: string;
  versao: number;
  finalidade: string;
  licenca: string;
  aprovacao: string;
  unidade: string;
  direcao: string;
  minimo: number;
  maximo: number;
  precisao: number;
  ausencia: string;
  formula: string;
};
type Leitura = {
  autor: string;
  momento: string;
  revisao: number;
  respostas: (number | null)[];
  resultado: number | null;
  meta: number | null;
  reavaliacao: string | null;
  interpretacao: string;
  justificativa: string;
};
type Medida = {
  id: string;
  reserva: string;
  inicio: string;
  leituras: Leitura[];
  desdeInicio: number | null;
  desdeAnterior: number | null;
};
type Serie = {
  coleta: string;
  instrumento: Instrumento;
  objetivo: string;
  contexto: string;
  medidas: Medida[];
};
type Historico = {
  instrumentos: Instrumento[];
  series: Serie[];
  intrassessao: {
    inicio: string;
    reserva: string;
    instrumento: Instrumento;
    objetivo: string;
    contexto: string;
    antes: number | null;
    depois: number | null;
    diferenca: number | null;
  }[];
};
const momento = (coleta: string) =>
  coleta === "antes"
    ? "Antes da sessão"
    : coleta === "depois"
      ? "Depois da sessão"
      : "Momento não informado";
const nome = (i: Instrumento) => i.nome + " · v" + i.versao;
const atual = (m: Medida) => m.leituras.at(-1)!;
const valor = (n: number | null) =>
  n === null ? "Sem medida" : String(n).replace(".", ",");
const delta = (n: number | null) =>
  n === null ? "—" : (n > 0 ? "+" : "") + valor(n).replace("-", "−");
const data = (s: string, fuso: string) =>
  new Date(s).toLocaleDateString("pt-BR", { timeZone: fuso });

function Evolucao({
  serie,
  fuso,
  editar,
  busy,
  acupuntura,
}: {
  acupuntura: boolean;
  serie: Serie;
  fuso: string;
  editar: (m: Medida) => void;
  busy: boolean;
}) {
  const { instrumento: i, medidas } = serie;
  const pontos = medidas
    .map((m, index) => ({ index, valor: atual(m).resultado }))
    .filter((p) => p.valor !== null);
  const ultima = pontos.at(-1);
  return (
    <article>
      <h4>
        {serie.objetivo} · {nome(i)}{" "}
        {acupuntura && "· " + momento(serie.coleta)}
      </h4>
      <p>
        {serie.contexto} · {i.unidade} ·{" "}
        {i.direcao === "menor" ? "Menos" : "Mais"} é melhor
      </p>
      {ultima && (
        <p>
          Tendência numérica · {valor(ultima.valor)} · Desde o início{" "}
          {delta(medidas[ultima.index]!.desdeInicio)} · Desde a anterior{" "}
          {delta(medidas[ultima.index]!.desdeAnterior)}
        </p>
      )}
      {ultima && (
        <div
          className="grafico"
          role="img"
          aria-label={
            "Gráfico em " +
            i.unidade +
            " · " +
            pontos
              .map(
                (p) =>
                  data(medidas[p.index]!.inicio, fuso) + " " + valor(p.valor),
              )
              .join(" · ")
          }
        >
          {pontos.map((p) => (
            <div key={p.index}>
              <span>{valor(p.valor)}</span>
              <div
                className="barra"
                style={{
                  height:
                    (105 * (p.valor! - i.minimo)) / (i.maximo - i.minimo) +
                    "px",
                }}
              />
              <span>{p.index + 1}</span>
            </div>
          ))}
        </div>
      )}
      <div
        className="rolagem"
        tabIndex={0}
        role="region"
        aria-label={"Medidas de " + serie.objetivo}
      >
        <table>
          <caption>Medidas em {i.unidade}</caption>
          <thead>
            <tr>
              <th scope="col">Sessão</th>
              <th scope="col">Resultado</th>
              <th scope="col">Desde o início</th>
              <th scope="col">Desde a anterior</th>
            </tr>
          </thead>
          <tbody>
            {medidas.map((m, index) => (
              <tr key={m.id}>
                <th scope="row">
                  {index + 1} ·{" "}
                  {acupuntura
                    ? new Date(m.inicio).toLocaleString("pt-BR", {
                        timeZone: fuso,
                      })
                    : data(m.inicio, fuso)}
                </th>
                <td>{valor(atual(m).resultado)}</td>
                <td>{delta(m.desdeInicio)}</td>
                <td>{delta(m.desdeAnterior)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {medidas.map((m, index) => (
        <details key={m.id}>
          <summary>
            Registro {index + 1} · {data(m.inicio, fuso)}
          </summary>
          {m.leituras.map((l) => (
            <div key={l.revisao}>
              <p>
                {l.revisao === 1 ? "Original" : "Adendo " + (l.revisao - 1)} ·{" "}
                {new Date(l.momento).toLocaleString("pt-BR", {
                  timeZone: fuso,
                })}{" "}
                · {l.autor}
              </p>
              {l.justificativa && <p>Justificativa · {l.justificativa}</p>}
              <p>
                Respostas · {l.respostas.map(valor).join(" / ")} · Resultado{" "}
                {valor(l.resultado)}
              </p>
              <p>
                Meta · {l.meta === null ? "—" : valor(l.meta)} · Reavaliação{" "}
                {l.reavaliacao?.split("-").reverse().join("/") ?? "—"}
              </p>
              <h5>Interpretação profissional</h5>
              <p>{l.interpretacao || "Sem registro"}</p>
            </div>
          ))}
          <button disabled={busy} onClick={() => editar(m)}>
            Adicionar adendo à medida {index + 1}
          </button>
        </details>
      ))}
    </article>
  );
}

export function Avaliacoes({
  busy,
  enviar,
  fuso,
  sessoes,
  paciente,
}: { sessoes: Sessao[]; paciente: string } & Props) {
  const [historico, setHistorico] = useState<Historico>();
  const [modalidade, setModalidade] = useState("");
  const [instrumento, setInstrumento] = useState("");
  const [adendo, setAdendo] = useState<Medida>();
  const [formulario, renovarFormulario] = useState(0);
  const justificativa = useRef<HTMLTextAreaElement>(null);
  useEffect(() => {
    if (adendo) justificativa.current?.focus();
  }, [adendo]);
  const [aviso, setAviso] = useState("");
  const i = historico?.instrumentos.find((item) => item.id === instrumento);
  const anterior = adendo && atual(adendo);
  const alvo = { paciente, modalidade };
  const acupuntura = modalidade === "acupuntura";
  const disponiveis = sessoes.filter((s) => s.modalidade === modalidade);
  function abrir(modalidade: string) {
    enviar("avaliacao/historico", { paciente, modalidade }, (dados) => {
      const h = dados as Historico;
      setHistorico(h);
      setModalidade(modalidade);
      setAdendo(undefined);
      renovarFormulario((n) => n + 1);
      setInstrumento(h.instrumentos[0]?.id ?? "");
      setAviso("");
    });
  }
  return (
    <section className="avaliacoes">
      <h3>Avaliações fictícias</h3>
      {[...new Set(sessoes.map((s) => s.modalidade))].map((m) => (
        <button
          key={m}
          disabled={busy}
          aria-pressed={m === modalidade}
          onClick={() => abrir(m)}
        >
          Avaliações de {m}
        </button>
      ))}
      <p role="status">{busy ? "Carregando…" : aviso}</p>
      {historico && (
        <>
          <h4>{modalidade}</h4>
          {i && (
            <form
              key={modalidade + adendo?.id + formulario}
              onSubmit={(e) => {
                e.preventDefault();
                const campos = Object.fromEntries(
                  new FormData(e.currentTarget),
                );
                const dados = {
                  ...alvo,
                  ...campos,
                  segunda: campos.segunda ?? "",
                };
                const body = adendo
                  ? {
                      ...dados,
                      avaliacao: adendo.id,
                      reserva: adendo.reserva,
                      revisao: String(anterior!.revisao),
                    }
                  : { ...dados, instrumento };
                enviar(
                  "avaliacao/" +
                    (adendo ? "adendo" : acupuntura ? "coleta" : "registrar"),
                  body,
                  (dados) => {
                    setAviso("Registro salvo.");
                    setHistorico(dados as Historico);
                    renovarFormulario((n) => n + 1);
                    setAdendo(undefined);
                  },
                );
              }}
            >
              <fieldset disabled={busy}>
                <legend>
                  {adendo ? "Adendo · " + nome(i) : "Nova avaliação"}
                </legend>
                {adendo ? (
                  <>
                    <p>
                      {data(adendo.inicio, fuso)}{" "}
                      {acupuntura &&
                        "· " +
                          momento(
                            historico.series.find((s) =>
                              s.medidas.includes(adendo),
                            )!.coleta,
                          )}{" "}
                      · Resultado anterior {valor(anterior!.resultado)}
                    </p>
                    <label>
                      Justificativa
                      <textarea
                        ref={justificativa}
                        name="justificativa"
                        required
                        maxLength={256}
                      />
                    </label>
                  </>
                ) : (
                  <>
                    <label>
                      Sessão
                      <select name="reserva">
                        {disponiveis.map((s) => (
                          <option key={s.reserva} value={s.reserva}>
                            {new Date(s.inicio).toLocaleString("pt-BR", {
                              timeZone: fuso,
                            })}
                          </option>
                        ))}
                      </select>
                    </label>
                    {acupuntura && (
                      <label>
                        Momento da coleta
                        <select name="coleta" required defaultValue="">
                          <option value="">Selecione</option>
                          <option value="antes">Antes da sessão</option>
                          <option value="depois">Depois da sessão</option>
                        </select>
                      </label>
                    )}
                    <label>
                      Instrumento
                      <select
                        value={instrumento}
                        onChange={(e) => setInstrumento(e.target.value)}
                      >
                        {historico.instrumentos.map((item) => (
                          <option key={item.id} value={item.id}>
                            {nome(item)}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label>
                      Objetivo
                      <input name="objetivo" required maxLength={256} />
                    </label>
                    <label>
                      Contexto de medição
                      <input name="contexto" required maxLength={256} />
                    </label>
                  </>
                )}
                <p>
                  {i.finalidade} · {i.licenca} · {i.aprovacao}
                </p>
                <p>
                  {i.minimo} a {i.maximo} {i.unidade} ·{" "}
                  {i.direcao === "menor" ? "Menos" : "Mais"} é melhor ·{" "}
                  {i.formula === "media"
                    ? "Média de duas respostas"
                    : "Resposta direta"}{" "}
                  ·{" "}
                  {i.ausencia === "obrigatoria"
                    ? "Resposta obrigatória"
                    : "Em branco registra sem medida"}
                </p>
                {[
                  "resposta",
                  ...(i.formula === "media" ? ["segunda"] : []),
                  "meta",
                ].map((campo, index) => (
                  <label key={campo}>
                    {campo === "meta"
                      ? "Meta"
                      : index
                        ? "Segunda resposta"
                        : "Resposta"}
                    <input
                      type="number"
                      name={campo}
                      min={i.minimo}
                      max={i.maximo}
                      step={10 ** -i.precisao}
                      required={
                        campo !== "meta" && i.ausencia === "obrigatoria"
                      }
                      defaultValue={
                        campo === "meta"
                          ? (anterior?.meta ?? "")
                          : (anterior?.respostas[index] ?? "")
                      }
                    />
                  </label>
                ))}
                <label>
                  Reavaliação
                  <input
                    type="date"
                    name="reavaliacao"
                    defaultValue={anterior?.reavaliacao ?? ""}
                  />
                </label>
                <label>
                  Interpretação profissional
                  <textarea
                    name="interpretacao"
                    maxLength={256}
                    defaultValue={anterior?.interpretacao}
                  />
                </label>
                <button type="submit">
                  {adendo ? "Salvar adendo" : "Registrar medida"}
                </button>
                {adendo && (
                  <button type="button" onClick={() => setAdendo(undefined)}>
                    Cancelar adendo
                  </button>
                )}
              </fieldset>
            </form>
          )}
          {!historico.series.length && <p>Sem medidas nesta modalidade.</p>}
          {acupuntura && historico.series.length > 0 && (
            <>
              <h4>Comparação na mesma sessão</h4>
              {historico.intrassessao.length === 0 && (
                <p>Sem coletas com momento informado.</p>
              )}
              {historico.intrassessao.map((p, index) => (
                <article key={index}>
                  <strong>
                    {new Date(p.inicio).toLocaleString("pt-BR", {
                      timeZone: fuso,
                    })}{" "}
                    · {nome(p.instrumento)}
                  </strong>
                  <p>
                    {p.objetivo} · {p.contexto}
                  </p>
                  <p>
                    Antes {valor(p.antes)} · Depois {valor(p.depois)} ·
                    Diferença (depois − antes) {delta(p.diferenca)}
                  </p>
                </article>
              ))}
              <h4>Evolução entre visitas</h4>
            </>
          )}
          {historico.series.map((s) => (
            <Evolucao
              key={s.medidas[0]!.id}
              acupuntura={acupuntura}
              serie={s}
              fuso={fuso}
              busy={busy}
              editar={(m) => {
                setInstrumento(s.instrumento.id);
                setAdendo(m);
              }}
            />
          ))}
        </>
      )}
    </section>
  );
}
