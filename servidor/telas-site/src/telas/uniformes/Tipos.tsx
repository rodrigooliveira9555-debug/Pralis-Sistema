import { useEffect, useRef } from "react";
import { site } from "../../site/globais.ts";
import { useLoja, type Loja } from "../../site/loja.ts";
import { LinhaLista, Numero } from "../../componentes/LinhaLista.tsx";
import { SecaoLista } from "../../componentes/SecaoLista.tsx";
import * as T from "./tipos-regras.ts";

// Topo de DES - Tipos de Uniforme (pedido do Marco, 10/12/2026): o resumo do cadastro e "Uniforme por cargo", a leitura do quadro
// Tipo de Uniforme × Cargo — cada cargo numa linha com as peças que usa, sem precisar decifrar a grade. Editar continua no quadro (a
// janela do site, CicluzUniformTypes.abrirQuadro), que já abre filtrado no cargo. A lista dos tipos, abaixo, continua a do site.

export type EstadoTipos = { versao: number; filtro: T.FiltroDosKits; foco: number };
type TiposDoSite = { abrirQuadro(busca?: string): void };
const tiposDoSite = () => (window as unknown as { CicluzUniformTypes?: TiposDoSite }).CicluzUniformTypes;

const plural = (n: number, um: string, varios: string) => n + " " + (n === 1 ? um : varios);
const alguns = (nomes: string[]) => nomes.slice(0, 3).join(", ") + (nomes.length > 3 ? " e mais " + (nomes.length - 3) : "");

/** Os dados das duas partes (o resumo, em cima da lista de tipos, e o uniforme por cargo, embaixo); null antes da primeira leitura. */
function dados() {
  const w = site();
  const st = w.CicluzUniformStore;
  const D = w.CicluzUniformData;
  if (!st || !D || !st.carregado()) return null;
  const refs = st.get().references;
  const cargos = st.jobs().sort((a, b) => a.name.localeCompare(b.name, "pt-BR"));
  const kits = T.kitsPorCargo(cargos, refs, D.uniforms);
  return { kits, r: T.resumoDosTipos(D.uniforms, kits, refs) };
}
const quadro = (busca?: string) => tiposDoSite()?.abrirQuadro(busca);

export function ResumoDosTipos({ loja }: { loja: Loja<EstadoTipos> }) {
  useLoja(loja);
  const d = dados();
  if (!d) return null;
  const { r } = d;
  // "Ver" leva ao Uniforme por cargo (outra raiz, embaixo da lista) já filtrado nos cargos sem uniforme.
  const verSem = () => loja.mudar({ filtro: { busca: "", mostrar: "sem" }, foco: loja.ler().foco + 1 });
  return (
    <SecaoLista titulo="Resumo">
        <LinhaLista
          icone="camisa"
          titulo="Tipos de uniforme ativos"
          texto={plural(r.grupos, "grupo", "grupos") + " · " + plural(r.tipos - r.ativos, "inativo", "inativos")}
          direita={<Numero valor={r.ativos + " de " + r.tipos} />}
        />
        <LinhaLista
          icone="pessoa"
          titulo="Cargos sem uniforme"
          texto={
            r.cargosSemUniforme.length
              ? "Sem peça no quadro, a entrega não tem máximo: " + alguns(r.cargosSemUniforme.map((k) => k.nome)) + "."
              : "Todos os cargos têm peça no quadro."
          }
          direita={
            <>
              <Numero valor={r.cargosSemUniforme.length + " de " + r.cargos} alerta={r.cargosSemUniforme.length > 0} />
              {r.cargosSemUniforme.length ? (
                <button className="btn ghost" type="button" aria-label="Ver os cargos sem uniforme" onClick={verSem}>
                  Ver
                </button>
              ) : null}
            </>
          }
        />
        <LinhaLista
          icone="lista"
          titulo="Peças que nenhum cargo usa"
          texto={r.semCargo.length ? alguns(r.semCargo.map((p) => p.name)) + "." : "Toda peça ativa está em algum cargo."}
          direita={<Numero valor={r.semCargo.length} />}
        />
        <LinhaLista
          icone="grade"
          titulo="Vínculos no quadro"
          texto="Peça × cargo com quantidade de 1 a 3."
          direita={
            <>
              <Numero valor={r.vinculos} />
              <button className="btn ghost" type="button" onClick={() => quadro()}>
                Abrir o quadro
              </button>
            </>
          }
        />
    </SecaoLista>
  );
}

export function UniformePorCargo({ loja }: { loja: Loja<EstadoTipos> }) {
  const { filtro: f, foco } = useLoja(loja);
  const busca = useRef<HTMLInputElement>(null);
  const mostrar = useRef<HTMLSelectElement>(null);
  const secao = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!foco) return;
    if (busca.current) busca.current.value = "";
    secao.current?.scrollIntoView({ block: "start", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
    mostrar.current?.focus({ preventScroll: true });
  }, [foco]);
  const d = dados();
  if (!d) return null;
  const { kits } = d;
  const lista = T.filtrarKits(kits, f);
  const mudar = (p: Partial<T.FiltroDosKits>) => loja.mudar({ filtro: { ...loja.ler().filtro, ...p } });
  const limpar = () => {
    if (busca.current) busca.current.value = "";
    loja.mudar({ filtro: { busca: "", mostrar: "" } });
    mostrar.current?.focus();
  };
  return (
    <div ref={secao} className="dp-foco" tabIndex={-1}>
        <SecaoLista titulo="Uniforme por cargo" corpo="livre" contagem={{ total: kits.length, um: "cargo", varios: "cargos" }}>
          <p className="profiles-note">
            O que cada cargo recebe, com os tamanhos juntos (como no bonequinho do lançamento). Para mudar, use Editar: abre o
            quadro Tipo de Uniforme × Cargo já no cargo.
          </p>
          {kits.length ? (
            <div className="form-fields uniforms-selector dp-filtros">
              <label>
                Buscar
                <input
                  ref={busca}
                  type="search"
                  placeholder="Cargo ou peça…"
                  aria-label="Buscar cargo ou peça"
                  onInput={(ev) => mudar({ busca: ev.currentTarget.value })}
                />
              </label>
              <label>
                Mostrar
                <select
                  ref={mostrar}
                  aria-label="Mostrar cargos"
                  value={f.mostrar}
                  onChange={(ev) => mudar({ mostrar: ev.currentTarget.value as T.FiltroDosKits["mostrar"] })}
                >
                  <option value="">Todos os cargos</option>
                  <option value="com">Só com uniforme</option>
                  <option value="sem">Só sem uniforme</option>
                </select>
              </label>
            </div>
          ) : null}
          <p className="profiles-note" role="status">
            {f.busca.trim() || f.mostrar ? "Mostrando " + plural(lista.length, "cargo", "cargos") + " de " + kits.length + "." : ""}
          </p>
          {!kits.length ? (
            <div className="compras-vazio dp-vazio">
              <b>Nenhum cargo cadastrado.</b>
              <p>Os cargos vêm de DES - Cargos C/Salários.</p>
            </div>
          ) : lista.length ? (
            <div className="compras-lista" role="group" aria-label="Uniforme por cargo">
              {lista.map((k) => (
                <LinhaLista
                  key={k.chave}
                  icone="pessoa"
                  titulo={k.nome}
                  texto={k.total ? T.textoDoKit(k) : "Sem peça no quadro: a entrega para este cargo não tem máximo."}
                  direita={
                    <>
                      <span className={k.total ? "account-list-state" : "account-list-state compras-alerta-texto"}>
                        {k.total ? plural(k.total, "peça", "peças") : "Sem uniforme"}
                      </span>
                      <button className="btn ghost" type="button" aria-label={"Editar o uniforme de " + k.nome} onClick={() => quadro(k.nome)}>
                        Editar
                      </button>
                    </>
                  }
                />
              ))}
            </div>
          ) : (
            <div className="compras-vazio dp-vazio">
              <b>Nenhum cargo com estes filtros.</b>
              <button className="btn secondary" type="button" onClick={limpar}>
                Limpar os filtros
              </button>
            </div>
          )}
        </SecaoLista>
    </div>
  );
}
