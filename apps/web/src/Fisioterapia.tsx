import { useState } from "react";
import type { Sessao } from "./Prontuario";

const campos = {
  historia: "História clínica",
  exame: "Exame físico",
  complementares: "Exames complementares",
  diagnostico: "Diagnóstico fisioterapêutico",
  prognostico: "Prognóstico fisioterapêutico",
  plano: "Plano de tratamento",
  atendimento: "Conduta realizada",
  evolucao: "Evolução",
  intercorrencias: "Intercorrências",
  motivo: "Justificativa da revisão do plano",
  alta: "Decisão e justificativa da alta",
};
const tipos = {
  inicial: "Avaliação inicial",
  sessao: "Sessão",
  reavaliacao: "Reavaliação",
  alta: "Alta profissional",
};
const medidas = {
  atividade: "Atividade",
  regiao: "Região",
  lado: "Lado",
  unidade: "Unidade",
  inicial: "Valor inicial",
  meta: "Meta",
  prazo: "Prazo",
  valor: "Medida atual",
};
type Meta = Record<keyof typeof medidas, string>;
export type Fisio = Record<keyof typeof campos, string> & {
  tipo: keyof typeof tipos;
  profissional: string;
  crefito: string;
  data: string;
  anterior: string;
  metas: Meta[];
};
const data = (s: string) => s.split("-").reverse().join("/");
function objetivo(m: Meta) {
  return [m.atividade, m.regiao, m.lado, m.unidade].join(" · ");
}
function plano(m: Meta) {
  return `Inicial ${m.inicial} · Meta ${m.meta} até ${data(m.prazo)}`;
}

export function FichaFisio({ f }: { f: Fisio }) {
  return (
    <>
      <h4>
        {tipos[f.tipo]} · {data(f.data)}
      </h4>
      <p>
        {f.profissional} · CREFITO {f.crefito}
      </p>
      {Object.entries(campos).map(
        ([k, n]) =>
          f[k as keyof typeof campos] && (
            <p key={k}>
              <strong>{n}</strong>
              <br />
              {f[k as keyof typeof campos]}
            </p>
          ),
      )}
      {f.metas.map((m, i) => (
        <p key={i}>
          <strong>{objetivo(m)}</strong>
          <br />
          {plano(m)} · {m.valor ? "Medida " + m.valor : "Sem medida"}
        </p>
      ))}
    </>
  );
}

export function Episodios({ sessoes }: { sessoes: Sessao[] }) {
  const episodios: Fisio[][] = [];
  for (const s of sessoes.slice().reverse()) {
    const f = s.fisioterapia;
    if (!s.momento || !f) continue;
    if (f.tipo === "inicial") episodios.push([]);
    episodios.at(-1)?.push(f);
  }
  return (
    <section>
      <h4>Fisioterapia · episódios</h4>
      {!episodios.length && <p>Sem avaliação inicial assinada.</p>}
      {episodios.map((lista, i) => {
        const atual = lista.at(-1)!;
        return (
          <details key={i} open={i === episodios.length - 1}>
            <summary>
              Início em {data(lista[0]!.data)} ·{" "}
              {atual.tipo === "alta"
                ? "Alta em " + data(atual.data)
                : "Em tratamento"}
            </summary>
            {atual.metas.map((m, j) => {
              const valores = lista.filter((f) => f.metas[j]!.valor);
              const ultimo = valores.at(-1)!.metas[j]!;
              const anterior = valores.at(-2)?.metas[j];
              return (
                <div key={j}>
                  <p>
                    <strong>{objetivo(m)}</strong>
                    <br />
                    {plano(m)}
                  </p>
                  <p>
                    {valores
                      .map((f) => data(f.data) + " · " + f.metas[j]!.valor)
                      .join(" → ")}
                  </p>
                  <p>
                    Variação desde o início{" "}
                    {Number(
                      (Number(ultimo.valor) - Number(m.inicial)).toFixed(6),
                    )}
                    {anterior &&
                      " · Desde a medida anterior " +
                        Number(
                          (
                            Number(ultimo.valor) - Number(anterior.valor)
                          ).toFixed(6),
                        )}
                    {Number(ultimo.valor) === Number(m.meta) &&
                      " · Valor da meta atingido"}
                  </p>
                </div>
              );
            })}
            <h4>Histórico do plano</h4>
            {lista
              .filter((f) => f.tipo === "inicial" || f.motivo)
              .map((f) => (
                <div key={f.data + f.anterior}>
                  <p>
                    <strong>
                      {data(f.data)} · {f.profissional}
                    </strong>
                    <br />
                    {f.plano}
                  </p>
                  {f.motivo && <p>Justificativa · {f.motivo}</p>}
                  {f.metas.map((m, j) => (
                    <p key={j}>
                      {objetivo(m)} · {plano(m)}
                    </p>
                  ))}
                </div>
              ))}
          </details>
        );
      })}
    </section>
  );
}

export function CamposFisio({
  sessao,
  ultima,
}: {
  sessao: Sessao;
  ultima?: Sessao;
}) {
  const salvo = sessao.fisioterapia;
  const anterior = ultima?.fisioterapia;
  const inicial = salvo
    ? salvo.tipo === "inicial"
    : !anterior || anterior.tipo === "alta";
  const base = salvo ?? (inicial ? undefined : anterior);
  const [tipo, setTipo] = useState(
    salvo?.tipo ?? (inicial ? "inicial" : "sessao"),
  );
  const [ids, setIds] = useState(() =>
    Array.from({ length: base?.metas.length ?? 1 }, (_, i) => i),
  );
  return (
    <>
      <input
        type="hidden"
        name="anterior"
        value={salvo?.anterior ?? ultima?.reserva ?? ""}
      />
      <label>
        Registro
        <select
          name="tipo"
          value={tipo}
          onChange={(e) => setTipo(e.target.value as Fisio["tipo"])}
        >
          {Object.entries(tipos)
            .filter(([k]) => inicial === (k === "inicial"))
            .map(([k, n]) => (
              <option key={k} value={k}>
                {n}
              </option>
            ))}
        </select>
      </label>
      <label>
        Nome profissional
        <input name="profissional" defaultValue={salvo?.profissional} />
      </label>
      <label>
        CREFITO
        <input name="crefito" defaultValue={salvo?.crefito} />
      </label>
      <p>
        Na avaliação inicial e na reavaliação, preencha os cinco campos
        clínicos. Quando aplicável, escreva “Não se aplica –” e informe o
        motivo. Registre a conduta, a evolução e as intercorrências em cada
        sessão.
      </p>
      {Object.entries(campos).map(([k, n]) => (
        <label
          key={k}
          hidden={
            (k === "motivo" && inicial) || (k === "alta" && tipo !== "alta")
          }
        >
          {n}
          <textarea
            name={k}
            maxLength={4000}
            defaultValue={
              salvo?.[k as keyof typeof campos] ??
              (k === "plano" ? base?.plano : "")
            }
          />
        </label>
      ))}
      <p>
        {inicial
          ? "Defina as metas do episódio. Use um prazo igual ou posterior à avaliação."
          : "Justifique mudanças no plano, no valor da meta ou no prazo. A alta exige decisão explícita."}
      </p>
      {ids.map((id, i) => (
        <fieldset key={id} className="objetivo-fisio">
          <legend>Objetivo {i + 1}</legend>
          {Object.entries(medidas)
            .filter(([k]) => !inicial || k !== "valor")
            .map(([k, n]) => {
              const nome = id + "." + k;
              const valor =
                k === "valor" && !salvo
                  ? ""
                  : base?.metas[i]?.[k as keyof Meta];
              return (
                <label key={k}>
                  {n}
                  {k === "lado" ? (
                    <select
                      name={nome}
                      defaultValue={valor}
                      disabled={!inicial}
                    >
                      {[
                        "Direito",
                        "Esquerdo",
                        "Bilateral",
                        "Sem lateralidade",
                      ].map((l) => (
                        <option key={l}>{l}</option>
                      ))}
                    </select>
                  ) : (
                    <input
                      name={nome}
                      type={
                        k === "prazo"
                          ? "date"
                          : ["inicial", "meta", "valor"].includes(k)
                            ? "number"
                            : "text"
                      }
                      step="any"
                      maxLength={100}
                      defaultValue={valor}
                      readOnly={
                        !inicial && !["meta", "prazo", "valor"].includes(k)
                      }
                    />
                  )}
                  {k === "lado" && !inicial && (
                    <input type="hidden" name={nome} value={valor} />
                  )}
                </label>
              );
            })}
          {inicial && ids.length > 1 && (
            <button
              type="button"
              onClick={() => setIds(ids.filter((v) => v !== id))}
            >
              Remover objetivo {i + 1}
            </button>
          )}
        </fieldset>
      ))}
      {inicial && ids.length < 12 && (
        <button type="button" onClick={() => setIds([...ids, ids.at(-1)! + 1])}>
          Adicionar objetivo
        </button>
      )}
    </>
  );
}

export function prepararCampos(campos: Record<string, FormDataEntryValue>) {
  const metas = new Map<string, Record<string, FormDataEntryValue>>();
  for (const [nome, valor] of Object.entries(campos)) {
    const [id, chave] = nome.split(".");
    if (!chave || !id) continue;
    const meta = metas.get(id) ?? {};
    meta[chave] = valor;
    metas.set(id, meta);
    delete campos[nome];
  }
  if (campos.tipo === "inicial")
    for (const m of metas.values()) m.valor = m.inicial!;
  if (campos.tipo !== "alta") campos.alta = "";
  campos.metas = JSON.stringify([...metas.values()]);
}
