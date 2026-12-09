import { Fragment } from "react";
import type { Controle, EstadoFichas } from "./controle.ts";
import { marcada } from "./Quadro.tsx";
import * as R from "./regras.ts";

// Matriz de Exigências (todas as áreas) e Ranking: as mesmas exigências e marcações do quadro por área.

const cls = (ligado: boolean) => (ligado ? "btn" : "btn secondary");

export function Global({ ctl, e, aba }: { ctl: Controle; e: EstadoFichas; aba: "matrix" | "ranking" }) {
  const dados = ctl.dados();
  const areas = ctl.areasEmOrdem();
  const pos = (id: string) => areas.findIndex((x) => x.id === id);
  const cargos = dados.roles
    .filter((r) => (!e.areaDaMatriz || r.areaId === e.areaDaMatriz) && ctl.fichaAtiva(r.sourceId))
    .sort((a, b) => pos(a.areaId) - pos(b.areaId));
  const contar = (r: (typeof cargos)[number]) => R.contar(r, dados.requirements);
  const marcas = dados.roles.reduce((s, r) => s + contar(r), 0);
  const nomeDaArea = (r: (typeof cargos)[number]) => areas.find((a) => a.id === r.areaId)?.name || r.areaName;
  const nomeDoCargo = ctl.nomeDoCargo;
  const escolherArea = (id: string) => {
    ctl.mudar({ areaDaMatriz: id });
    ctl.mostrarGlobal(aba);
  };
  const barra = (
    <div className="profiles-controls">
      <button className="btn secondary" type="button" onClick={ctl.mostrarQuadro}>
        Voltar ao quadro por área
      </button>
      <button className={cls(aba === "matrix")} type="button" onClick={() => ctl.mostrarGlobal("matrix")}>
        Matriz
      </button>
      <button className={cls(aba === "ranking")} type="button" onClick={() => ctl.mostrarGlobal("ranking")}>
        Ranking
      </button>
      {aba === "matrix" && cargos.length ? (
        <button
          className="btn secondary"
          type="button"
          onClick={() => {
            ctl.mudar({ ordenada: !e.ordenada });
            ctl.mostrarGlobal(aba);
          }}
        >
          {e.ordenada ? "Ordem por área" : "Ordenar cargos por exigência"}
        </button>
      ) : null}
    </div>
  );
  const chips = (
    <div className="profiles-chips">
      <button className={cls(!e.areaDaMatriz)} type="button" onClick={() => escolherArea("")}>
        Todas as áreas
      </button>
      {areas
        .filter((a) => dados.roles.some((r) => r.areaId === a.id))
        .map((a) => (
          <button key={a.id} className={cls(e.areaDaMatriz === a.id)} type="button" onClick={() => escolherArea(a.id)}>
            {a.name}
          </button>
        ))}
    </div>
  );
  const resumo = (
    <p className="profiles-note">
      {dados.roles.length + " cargo(s) · " + dados.requirements.length + " requisito(s) · " + marcas + " marcação(ões)"}
    </p>
  );
  if (!cargos.length)
    return (
      <div className="profiles-global">
        {barra}
        {chips}
        {resumo}
        <p className="profiles-empty">Nenhum cargo vinculado. Use o quadro por área para vincular cargos.</p>
      </div>
    );
  if (aba === "ranking")
    return (
      <div className="profiles-global">
        {barra}
        {chips}
        {resumo}
        <p className="profiles-note">
          Classificação dos cargos pela quantidade de requisitos marcados. Não avalia colaboradores.
        </p>
        <div className="uniforms-table-wrap">
          <table className="uniforms-table profiles-ranking">
            <thead>
              <tr>
                {["Posição", "Cargo", "Área", "Requisitos"].map((h) => (
                  <th key={h}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {[...cargos]
                .sort((a, b) => contar(b) - contar(a) || nomeDoCargo(a).localeCompare(nomeDoCargo(b), "pt-BR"))
                .map((r, i) => (
                  <tr key={r.id}>
                    <td className="uniforms-num">{String(i + 1)}</td>
                    <td>{nomeDoCargo(r)}</td>
                    <td>{nomeDaArea(r)}</td>
                    <td className="uniforms-num">{String(contar(r))}</td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
      </div>
    );
  const colunas = e.ordenada ? [...cargos].sort((a, b) => contar(b) - contar(a)) : cargos;
  return (
    <div className="profiles-global">
      {barra}
      {chips}
      {resumo}
      <div
        className="profiles-matrix"
        tabIndex={0}
        role="region"
        aria-label="Matriz de exigências; deslize para os lados"
      >
        <table className="profiles-table profiles-global-table">
          <thead>
            <tr>
              <th rowSpan={2} scope="col">
                Requisito / exigência
              </th>
              <th />
              {/* O antigo somava 1 a mais (colSpan = 0 vira 1 no navegador antes de contar os cargos); o desenho não muda. */}
              {R.cabecalhoDasAreas(colunas, e.ordenada, nomeDaArea).map((h, i) => (
                <th key={i} className="profiles-area-head" colSpan={e.ordenada ? undefined : h.span + 1}>
                  {h.nome}
                </th>
              ))}
            </tr>
            <tr>
              <th>Cargos</th>
              {colunas.map((r) => (
                <th key={r.id} scope="col">
                  <button className="profiles-job-link" type="button" onClick={() => ctl.mostrarPerfil(r.id)}>
                    {nomeDoCargo(r)}
                  </button>
                </th>
              ))}
            </tr>
            <tr>
              <th>Total de exigências</th>
              <td />
              {colunas.map((r) => (
                <td key={r.id} className="uniforms-num">
                  {String(contar(r))}
                </td>
              ))}
            </tr>
          </thead>
          <tbody>
            {R.GRUPOS.map(([g, nome]) => {
              const exigencias = R.exigenciasDaMatriz(dados.requirements, g, e.areaDaMatriz, colunas);
              if (!exigencias.length) return null;
              return (
                <Fragment key={g}>
                  <tr className="profiles-group">
                    <th scope="row" colSpan={2 + colunas.length}>
                      {nome}
                    </th>
                  </tr>
                  {exigencias.map((q) => (
                    <tr key={q.id}>
                      <th scope="row">{q.text}</th>
                      <td className="uniforms-num">
                        {String(dados.roles.filter((r) => r.required.includes(q.id)).length)}
                      </td>
                      {colunas.map((r) => (
                        <td key={r.id}>
                          <input
                            type="checkbox"
                            ref={marcada(r.required.includes(q.id))}
                            disabled={ctl.erroDeLeitura || undefined}
                            aria-label={q.text + " — " + nomeDoCargo(r)}
                            onChange={(ev) => ctl.marcarNaMatriz(r.id, q.id, ev.currentTarget.checked, aba)}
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
      </div>
    </div>
  );
}
