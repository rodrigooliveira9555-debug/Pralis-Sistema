import { useRef } from "react";
import { TIPOS_DE_RISCO, type PgrResposta } from "@cicluz/shared/dp/pgr.ts";
import { BotaoIcone } from "../../componentes/Basicos.tsx";
import { SecaoLista } from "../../componentes/SecaoLista.tsx";
import type { ControlePgr, EstadoPgr } from "./controle.ts";
import * as R from "./regras.ts";

// Riscos por cargo (PLT §4.9.1; CONV L173 e L176), agrupados por cargo e, dentro dele, por tipo de risco, com busca e filtros (pedido
// do Marco, 10/12/2026). As janelas de cadastro ficam em JanelaRisco.tsx. Os exames do cargo (PCMSO) continuam em DES - Exames
// Ocupacionais › Exames por cargo.

type Cargo = { chave: string; nome: string };
type Filtros = Pick<EstadoPgr, "filtro" | "tipo" | "busca">;

const NOTA = "Os exames do cargo (PCMSO) ficam em DES - Exames Ocupacionais, em Exames por cargo.";

const plural = (n: number, um: string, varios: string) => n + " " + (n === 1 ? um : varios);

export function Riscos({
  ctl,
  d,
  cargos,
  nomes,
  f,
  semRisco,
}: {
  ctl: ControlePgr;
  d: PgrResposta;
  cargos: Cargo[];
  nomes: Map<string, string>;
  f: Filtros;
  semRisco: Set<string>;
}) {
  const busca = useRef<HTMLInputElement>(null);
  const cargoSel = useRef<HTMLSelectElement>(null);
  const grupos = R.gruposDosRiscos(d, nomes, { cargo: f.filtro, tipo: f.tipo, busca: f.busca });
  const filtrando = Boolean(f.filtro || f.tipo || f.busca.trim());
  const novo = (cargo: string) => ctl.mudar({ janela: { tipo: "risco", risco: null, cargo } });
  const limpar = () => {
    if (busca.current) busca.current.value = "";
    ctl.mudar({ filtro: "", tipo: "", busca: "" });
    // "Limpar os filtros" some ao limpar: o foco vai para o filtro de cargo em vez de cair no body.
    cargoSel.current?.focus();
  };
  const achados = grupos.reduce((s, g) => s + g.total, 0);
  return (
    <>
      <SecaoLista
        titulo="Riscos por cargo"
        corpo="livre"
        contagem={{ total: d.riscos.length, um: "risco", varios: "riscos" }}
      >
        <p className="profiles-note">{NOTA}</p>
        {d.riscos.length ? (
          <div className="form-fields uniforms-selector pgr-filtros">
            <label>
              Buscar
              <input
                ref={busca}
                type="search"
                placeholder="Perigo, medida, EPI…"
                aria-label="Buscar risco"
                onInput={(ev) => ctl.mudar({ busca: ev.currentTarget.value })}
              />
            </label>
            <label>
              Cargo
              <select
                ref={cargoSel}
                aria-label="Cargo"
                value={f.filtro}
                onChange={(ev) => ctl.mudar({ filtro: ev.currentTarget.value })}
              >
                <option value="">Todos os cargos</option>
                {cargos.map((c) => (
                  <option key={c.chave} value={c.chave}>
                    {c.nome + (semRisco.has(c.chave) ? " (sem risco)" : "")}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Tipo de risco
              <select
                aria-label="Tipo de risco"
                value={f.tipo}
                onChange={(ev) => ctl.mudar({ tipo: ev.currentTarget.value })}
              >
                <option value="">Todos os tipos</option>
                {TIPOS_DE_RISCO.map(([v, t]) => (
                  <option key={v} value={v}>
                    {t}
                  </option>
                ))}
              </select>
            </label>
          </div>
        ) : null}
        {d.podeEditar && d.riscos.length ? (
          <div className="actions">
            <button className="btn" type="button" onClick={() => novo(f.filtro)}>
              Novo risco
            </button>
          </div>
        ) : null}
        <p className="profiles-note" role="status">
          {filtrando && d.riscos.length
            ? "Mostrando " +
              plural(achados, "risco", "riscos") +
              " de " +
              plural(grupos.length, "cargo", "cargos") +
              "."
            : ""}
        </p>
        {!d.riscos.length ? (
          <Vazio podeEditar={d.podeEditar} aoComecar={() => novo(f.filtro)} />
        ) : grupos.length ? null : (
          <div className="compras-vazio pgr-vazio">
            <b>
              {f.filtro && !f.tipo && !f.busca.trim()
                ? "Nenhum risco cadastrado para " + (nomes.get(f.filtro) ?? "este cargo") + "."
                : "Nenhum risco com estes filtros."}
            </b>
            <p>Mude a busca ou os filtros, ou cadastre o risco que falta.</p>
            <button className="btn secondary" type="button" onClick={limpar}>
              Limpar os filtros
            </button>
          </div>
        )}
      </SecaoLista>
      {grupos.map((g) => (
        <GrupoDoCargo key={g.chave} g={g} d={d} ctl={ctl} />
      ))}
    </>
  );
}

/** Estado vazio que ensina: o que é, um exemplo e o botão para começar. */
function Vazio({ podeEditar, aoComecar }: { podeEditar: boolean; aoComecar: () => void }) {
  return (
    <div className="compras-vazio pgr-vazio">
      <b>Nenhum risco cadastrado ainda.</b>
      <p>
        O PGR (Programa de Gerenciamento de Riscos, NR-1) diz, para cada cargo, o que pode fazer mal no trabalho e o que
        a empresa faz para prevenir. Cadastre aqui o que o PGR da loja diz.
      </p>
      <p>
        Exemplo: Forneiro · Físico · Calor do forno · nível Alto · pausas e água por perto · EPI: luva térmica. Pressão
        por metas também entra, como risco psicossocial.
      </p>
      {podeEditar ? (
        <button className="btn" type="button" onClick={aoComecar}>
          Cadastrar o primeiro risco
        </button>
      ) : (
        <p>Quem edita colaboradores cadastra os riscos.</p>
      )}
    </div>
  );
}

/** Um quadro por cargo; dentro da tabela, um bloco (tbody) por tipo de risco com o nome do tipo na primeira linha. */
function GrupoDoCargo({ g, d, ctl }: { g: R.GrupoDoCargo; d: PgrResposta; ctl: ControlePgr }) {
  const colunas = ["Perigo", "Nível", "Medidas de prevenção", "EPI", ...(d.podeEditar ? ["Ações"] : [])];
  return (
    <SecaoLista titulo={g.cargo} corpo="livre" contagem={{ total: g.total, um: "risco", varios: "riscos" }}>
      <div className="shell-table-scroll" tabIndex={0} role="region" aria-label={"Riscos de " + g.cargo}>
        <table className="uniforms-table pgr-tabela">
          <thead>
            <tr>
              {colunas.map((h) => (
                <th key={h} scope="col" className={h === "Ações" ? "pgr-acoes" : undefined}>
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          {g.tipos.map((t) => (
            <tbody key={t.tipo}>
              <tr className="pgr-tipo">
                <th scope="rowgroup" colSpan={colunas.length}>
                  {t.rotulo + " · " + plural(t.linhas.length, "risco", "riscos")}
                </th>
              </tr>
              {t.linhas.map((l) => (
                <tr key={l.risco.id}>
                  <td>
                    {l.risco.perigo}
                    {l.componente ? <small className="uniforms-ref-note">{l.componente}</small> : null}
                  </td>
                  <td>
                    <span className={"pill " + R.PILL_DO_NIVEL[l.risco.nivel]}>{l.nivel}</span>
                  </td>
                  <td>{l.risco.medidas || "—"}</td>
                  <td>{l.epi || "—"}</td>
                  {d.podeEditar ? (
                    <td className="uniforms-row-actions">
                      <BotaoIcone
                        rotulo={"Editar o risco " + l.risco.perigo}
                        icone="editar"
                        destaque
                        onClick={() =>
                          ctl.mudar({ janela: { tipo: "risco", risco: l.risco, cargo: l.risco.cargoChave } })
                        }
                      />
                      <BotaoIcone
                        rotulo={"Tirar o risco " + l.risco.perigo}
                        icone="lixeira"
                        perigo
                        onClick={() =>
                          ctl.mudar({
                            janela: { tipo: "excluir", risco: l.risco, descricao: l.risco.perigo + " de " + l.cargo },
                          })
                        }
                      />
                    </td>
                  ) : null}
                </tr>
              ))}
            </tbody>
          ))}
        </table>
      </div>
    </SecaoLista>
  );
}
