import { useEffect, useLayoutEffect, useRef, type ReactNode, type Ref } from "react";
import { site } from "../../site/globais.ts";
import { SITUACOES_DA_ABA, situacaoDe } from "./regras.ts";
import type { Aba, Filtro, Opcoes } from "./tipos.ts";

// Filtros: dia (só em Fechadas), situação, funcionário e nº da comanda. Mesmo HTML das linhas de campo do site (U.campo de
// dist/compras/ui.js: o ícone pelo nome do campo, o rótulo e o controle). O dia é o campo de data do próprio site (U.campoData, com o
// calendário), posto no lugar pelo React. Quem usa remonta este bloco (key) ao trocar de aba ou limpar: os campos nascem com o filtro.

const svg = (desenho: string) => '<svg viewBox="0 0 24 24" aria-hidden="true">' + desenho + "</svg>";

function Linha({ rotulo, children, ref }: { rotulo: string; children?: ReactNode; ref?: Ref<HTMLLabelElement> }) {
  const desenho = site().CicluzComprasUI?.iconeDoCampo?.(rotulo) ?? "";
  return (
    <label className="compras-campo" ref={ref}>
      <span className="compras-campo-icone" aria-hidden="true" dangerouslySetInnerHTML={{ __html: svg(desenho) }} />
      <span className="compras-rotulo">{rotulo}</span>
      {children}
    </label>
  );
}

/** O campo de data do site dentro da linha "Dia"; o painel do calendário fica na seção, antes do corpo (como na tela antiga). */
function CampoDia({ valor, aoMudar }: { valor: string; aoMudar: (dia: string) => void }) {
  const linha = useRef<HTMLLabelElement>(null);
  const mudar = useRef(aoMudar);
  mudar.current = aoMudar;
  useLayoutEffect(() => {
    const U = site().CicluzComprasUI;
    const l = linha.current;
    if (!U?.campoData || !l) return;
    const dia = U.campoData({ valor, rotulo: "Dia" });
    dia.caixa.setAttribute("aria-label", "Dia");
    l.append(dia.caixa);
    const secao = l.closest("section");
    const corpo = secao?.querySelector(":scope > .compras-corpo");
    if (secao && corpo) secao.insertBefore(dia.painel, corpo);
    const aoTrocar = () => {
      const v = dia.valor();
      if (v) mudar.current(v);
    };
    dia.input.addEventListener("change", aoTrocar);
    return () => {
      dia.input.removeEventListener("change", aoTrocar);
      dia.caixa.remove();
      dia.painel.remove();
    };
    // Só na montagem: o bloco é remontado (key) quando o filtro recomeça.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return <Linha rotulo="Dia" ref={linha} />;
}

export function Filtros({
  aba,
  filtro,
  opcoes,
  aoMudar,
  aoLimpar,
}: {
  aba: Aba;
  /** O filtro atual. O nº e o dia não são controlados: nascem com ele quando o bloco monta. */
  filtro: Filtro;
  opcoes: Opcoes;
  aoMudar: (parte: Partial<Filtro>) => void;
  aoLimpar: () => void;
}) {
  const espera = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const numeroAtual = useRef(filtro.numero);
  useEffect(() => () => clearTimeout(espera.current), []);
  const situacoes = SITUACOES_DA_ABA[aba];
  const funcionarios = opcoes.funcionarios;
  return (
    <section className="compras-secao">
      <div className="compras-secao-cab">
        <h3>Filtros</h3>
      </div>
      <div className="compras-corpo">
        <div className="vendas-pdv-campos comandas-filtros">
          {aba === "fechadas" ? (
            <CampoDia valor={filtro.dia} aoMudar={(dia) => dia !== filtro.dia && aoMudar({ dia })} />
          ) : null}
          {situacoes.length ? (
            <Linha rotulo="Situação">
              <select
                aria-label="Situação"
                value={filtro.situacao}
                onChange={(e) => aoMudar({ situacao: e.currentTarget.value })}
              >
                <option value="">Todas</option>
                {situacoes.map((id) => (
                  <option key={id} value={id}>
                    {situacaoDe(id)[0]}
                  </option>
                ))}
              </select>
            </Linha>
          ) : null}
          <Linha rotulo="Funcionário">
            <select
              aria-label="Funcionário"
              value={filtro.funcionario}
              disabled={!funcionarios.length}
              onChange={(e) => aoMudar({ funcionario: e.currentTarget.value })}
            >
              <option value="">{funcionarios.length ? "Todos" : "Ninguém lançou ainda"}</option>
              {funcionarios.map((f) => (
                <option key={f.codigo} value={f.codigo}>
                  {f.nome}
                </option>
              ))}
            </select>
          </Linha>
          <Linha rotulo="Nº da comanda">
            <input
              type="text"
              defaultValue={filtro.numero}
              inputMode="numeric"
              placeholder="Ex.: 430"
              maxLength={7}
              autoComplete="off"
              aria-label="Nº da comanda"
              onInput={(e) => {
                const campo = e.currentTarget;
                campo.value = campo.value.replace(/\D/g, "");
                clearTimeout(espera.current);
                espera.current = setTimeout(() => {
                  if (campo.value !== numeroAtual.current) {
                    numeroAtual.current = campo.value;
                    aoMudar({ numero: campo.value });
                  }
                }, 450);
              }}
            />
          </Linha>
        </div>
        <div className="vendas-pdv-acoes">
          <button className="btn ghost" type="button" onClick={aoLimpar}>
            Limpar filtros
          </button>
        </div>
      </div>
    </section>
  );
}
