import { Fragment } from "react";
import type { Controle, EstadoFichas } from "./controle.ts";
import * as R from "./regras.ts";
import * as J from "./Janelas.tsx";

// Quadro por área: a área, os botões, a busca (o site leva o campo para o cabeçalho), a legenda e a tabela exigência × cargo.

/** Marca a caixa pela propriedade (checked como atributo mudaria o HTML do antigo, que só mexia na propriedade). */
export const marcada = (sim: boolean) => (n: HTMLInputElement | null) => {
  if (n) n.checked = sim;
};

export function Quadro({ ctl, e }: { ctl: Controle; e: EstadoFichas }) {
  const dados = ctl.dados();
  const areas = ctl.areas();
  const bloqueado = !e.areaId || ctl.erroDeLeitura;
  return (
    <>
      <div className="profiles-controls">
        <label>
          Área
          <select
            aria-label="Área do quadro"
            value={e.areaId}
            onChange={(ev) => ctl.escolherArea(ev.currentTarget.value)}
          >
            <option value="">Selecione a área</option>
            {areas.map((a) => (
              <option key={a.id} value={a.id}>
                {a.name}
              </option>
            ))}
          </select>
        </label>
        <button
          className="btn secondary"
          type="button"
          disabled={ctl.erroDeLeitura || undefined}
          onClick={() => J.novaArea(ctl)}
        >
          + Nova área
        </button>
        <button
          className="btn secondary"
          type="button"
          disabled={bloqueado || undefined}
          onClick={() => J.vincularCargo(ctl)}
        >
          + Vincular cargo
        </button>
        <button
          className="btn secondary"
          type="button"
          disabled={bloqueado || undefined}
          onClick={() => J.exigencia(ctl)}
        >
          + Adicionar exigência
        </button>
        <button className="btn secondary" type="button" onClick={() => ctl.mostrarGlobal("matrix")}>
          Matriz de Exigências
        </button>
      </div>
      <div className="profiles-search" hidden={!e.buscaAberta}>
        <input
          type="search"
          placeholder="Buscar exigência"
          aria-label="Buscar exigência na área"
          ref={(n) => {
            // O site leva o campo para o cabeçalho (fora desta raiz React): o ouvinte é do próprio campo. Campo novo começa com a busca atual.
            if (!n || buscas.has(n)) return;
            buscas.add(n);
            n.value = e.busca;
            n.addEventListener("input", () => ctl.buscar(n.value));
          }}
        />
      </div>
      <p className="profiles-note" role="status">
        {e.aviso ??
          (ctl.erroDeLeitura
            ? "Não foi possível ler o quadro salvo. Os dados foram preservados; recarregue a página."
            : "✓ Exigido · — Não exigido. Alterações salvas neste navegador.")}
      </p>
      <div
        className="profiles-matrix"
        tabIndex={0}
        role="region"
        aria-label="Exigências por cargo; deslize para os lados"
      >
        <Tabela
          key={e.geracao}
          ctl={ctl}
          e={e}
          areaNome={areas.find((a) => a.id === e.areaId)?.name || ""}
          dados={dados}
        />
      </div>
    </>
  );
}
const buscas = new WeakSet<HTMLInputElement>();

function Tabela({
  ctl,
  e,
  areaNome,
  dados,
}: {
  ctl: Controle;
  e: EstadoFichas;
  areaNome: string;
  dados: ReturnType<Controle["dados"]>;
}) {
  if (!e.areaId) return <p className="profiles-empty">Selecione uma área cadastrada ou crie uma área para começar.</p>;
  const cargos = dados.roles.filter((r) => r.areaId === e.areaId);
  if (!cargos.length)
    return (
      <p className="profiles-empty">
        Vincule os cargos desta área para montar o quadro. Cada cargo vem do cadastro de Cargos.
      </p>
    );
  const exigencias = dados.requirements.filter(
    (r) => r.areaId === e.areaId && R.dobrar(r.text).includes(R.dobrar(e.busca)),
  );
  return (
    <>
      <table className="profiles-table">
        <caption className="profiles-sr">{"Exigências da área " + areaNome}</caption>
        <thead>
          <tr>
            <th scope="col">Competência ou exigência</th>
            {cargos.map((r) => {
              const j = ctl.cargoDe(r);
              return (
                <th key={r.id} scope="col">
                  <button className="profiles-job-link" type="button" onClick={() => ctl.mostrarPerfil(r.id)}>
                    {j?.name || r.jobName}
                  </button>
                  <small>{j?.j.cbo ? "CBO " + j.j.cbo : r.cbo ? "CBO " + r.cbo : "CBO não informado"}</small>
                </th>
              );
            })}
          </tr>
        </thead>
        <tbody>
          {R.GRUPOS.map(([g, nome]) => {
            const itens = exigencias.filter((q) => q.group === g);
            if (!itens.length) return null;
            return (
              <Fragment key={g}>
                <tr className="profiles-group">
                  <th scope="row">{nome}</th>
                  {cargos.map((r) => (
                    <td key={r.id} />
                  ))}
                </tr>
                {itens.map((q) => (
                  <tr key={q.id}>
                    <th scope="row">
                      <button className="profiles-requirement" type="button" onClick={() => J.exigencia(ctl, q)}>
                        {q.text}
                      </button>
                    </th>
                    {cargos.map((r) => (
                      <td key={r.id}>
                        <input
                          type="checkbox"
                          ref={marcada(r.required.includes(q.id))}
                          disabled={ctl.erroDeLeitura || undefined}
                          aria-label={q.text + " — " + ctl.nomeDoCargo(r)}
                          onChange={(ev) => ctl.marcar(r.id, q.id, ev.currentTarget.checked)}
                        />
                      </td>
                    ))}
                  </tr>
                ))}
              </Fragment>
            );
          })}
        </tbody>
      </table>
      {!exigencias.length ? (
        <p className="profiles-empty">
          {e.busca
            ? "Nenhuma exigência encontrada."
            : "Adicione as exigências da área e marque em quais cargos se aplicam."}
        </p>
      ) : null}
    </>
  );
}
