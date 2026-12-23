import { useRef, useState } from "react";
import { Botao } from "../../componentes/Basicos.tsx";
import { Erro } from "../../componentes/Mensagens.tsx";
import type { Navegacao } from "./controle.ts";
import { Botoes } from "./Pecas.tsx";
import {
  contar,
  CRITERIOS,
  EQUIPE,
  respostasEmBranco,
  textoDoPct,
  type Contexto,
  type Marca,
  type Resposta,
} from "./regras.ts";
import { linhasDoContexto } from "./site.ts";

// Os critérios de cada grupo: conforme, não conforme (com o motivo e a observação) ou não se aplica, e a conta que acompanha.

const OPCOES: [Marca, string][] = [
  ["ok", "✅ Conforme"],
  ["bad", "❌ Não conforme"],
  ["na", "N/A — Não se aplica"],
];
export const tituloDaModalidade = (c: Pick<Contexto, "mode"> & { category?: Contexto["category"] | "" }) =>
  c.mode === "individual" ? "Avaliação Individual" : "Avaliação em Equipe — " + EQUIPE[c.category || "produto"];

export function Criterios({ nav, contexto }: { nav: Navegacao; contexto: Contexto }) {
  const [respostas, setRespostas] = useState(() => respostasEmBranco(contexto.groups));
  const [linhas] = useState(() => linhasDoContexto(contexto));
  const [erro, setErro] = useState("");
  const mudar = (key: string, parcial: Partial<Resposta>) =>
    setRespostas((l) => l.map((r) => (r.key === key ? { ...r, ...parcial } : r)));
  const s = contar(respostas);
  const verResultado = () => {
    setErro("");
    if (!s.applicable)
      return setErro("Marque ao menos um critério como conforme ou não conforme para calcular o aproveitamento.");
    nav.ir({ tela: "resultado", contexto, respostas });
  };
  return (
    <>
      <div>
        <h3 className="uniforms-heading">{tituloDaModalidade(contexto)}</h3>
        <dl className="profiles-info">
          {linhas.flatMap(([nome, valor]) => [<dt key={nome}>{nome}</dt>, <dd key={nome + ":"}>{valor}</dd>])}
        </dl>
      </div>
      {contexto.groups.map((g) => (
        <section key={g} className="profiles-section avaliacoes-group">
          <h3>{CRITERIOS[g].title}</h3>
          {CRITERIOS[g].note ? <p className="profiles-note">{CRITERIOS[g].note}</p> : null}
          {respostas
            .filter((r) => r.group === g)
            .map((r) => (
              <Criterio key={r.key} resposta={r} motivos={CRITERIOS[g].reasons} mudar={(p) => mudar(r.key, p)} />
            ))}
        </section>
      ))}
      <p className="profiles-note" aria-live="polite">
        {`Conformes: ${s.ok} · Não conformes: ${s.bad} · Não se aplica: ${s.na} · Ainda não avaliados: ${s.pending} · Aproveitamento parcial: ${textoDoPct(s.pct)}`}
      </p>
      <Erro texto={erro} />
      <Botoes>
        <Botao secundario onClick={nav.voltar}>
          Voltar
        </Botao>
        <Botao onClick={verResultado}>Ver resultado</Botao>
      </Botoes>
    </>
  );
}

function Criterio({
  resposta: r,
  motivos,
  mudar,
}: {
  resposta: Resposta;
  motivos: string[] | undefined;
  mudar: (parcial: Partial<Resposta>) => void;
}) {
  const observacao = useRef<HTMLInputElement>(null);
  const marcar = (state: Marca) => {
    if (state === "bad") return mudar({ state });
    // Só o que não está conforme tem motivo e observação.
    if (observacao.current) observacao.current.value = "";
    mudar({ state, reason: "", note: "" });
  };
  return (
    <fieldset className="avaliacoes-item">
      <legend>{r.label}</legend>
      <div className="avaliacoes-options">
        {OPCOES.map(([marca, texto]) => (
          <label key={marca} className="avaliacoes-opt">
            <input
              type="radio"
              name={"av-" + r.key}
              defaultValue={marca}
              aria-label={r.label + " — " + texto}
              onChange={() => marcar(marca)}
            />
            <span>{texto}</span>
          </label>
        ))}
      </div>
      <div className="avaliacoes-extra" hidden={r.state !== "bad"}>
        {motivos ? (
          <select
            aria-label={"Motivo — " + r.label}
            value={r.reason}
            onChange={(e) => mudar({ reason: e.currentTarget.value })}
          >
            <option value="">O que houve?</option>
            {motivos.map((m) => (
              <option key={m} value={m}>
                {m}
              </option>
            ))}
          </select>
        ) : null}
        <input
          ref={observacao}
          maxLength={200}
          placeholder="Observação objetiva: o que precisa melhorar"
          aria-label={"Observação — " + r.label}
          onInput={(e) => mudar({ note: e.currentTarget.value })}
        />
      </div>
    </fieldset>
  );
}
