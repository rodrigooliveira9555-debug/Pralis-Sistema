import { useLayoutEffect, useRef, useState, type ReactElement, type ReactNode, type RefObject } from "react";
import type { LinhaComparada } from "@cicluz/shared/caixa/comparativo.ts";
import { moeda, PERFIS } from "@cicluz/shared/caixa/motor.ts";
import { Linha, LinhaDe, Quadro, Secao as SecaoDoGrupo } from "../../componentes/JanelaDoSite.tsx";
import { siteDoCaixa } from "../../site/globais-vendas-caixa.ts";
import { Chips } from "../extrato-tnp/Filtros.tsx";
import { Vazio } from "../vendas-pdv/VendasTela.tsx";
import { caixa } from "./ponte.ts";

// Caixa — as peças das telas em React, com o mesmo HTML de dist/caixa/caixa-ui.js e de CicluzComprasUI (nota, situação, lista, tabela).

export const Corpo = ({ children }: { children: ReactNode }) => <div className="compras-corpo">{children}</div>;
export const Situacao = ({ texto, tom = "neutro" }: { texto: string; tom?: string }) => (
  <span className={"compras-situacao tom-" + tom}>{texto}</span>
);
export const Alerta = ({ children }: { children: ReactNode }) => <p className="caixa-alerta">{children}</p>;

/** O formulário linha por linha: grupos com título e quadro de linhas (nome à esquerda, valor à direita). */
export const Formulario = ({ children }: { children: ReactNode }) => (
  <div className="transferencia-tela transferencia-corpo caixa-formulario">{children}</div>
);
/** Grupo: título pequeno, o quadro com as linhas e, depois do quadro, as notas e os avisos. */
export const Grupo = ({ titulo, linhas, children }: { titulo: string; linhas: ReactNode; children?: ReactNode }) => (
  <SecaoDoGrupo titulo={titulo}>
    <Quadro>{linhas}</Quadro>
    {children}
  </SecaoDoGrupo>
);
export const Leitura = ({ rotulo, valor }: { rotulo: string; valor: string }) => (
  <Linha rotulo={rotulo}>
    <span className="transferencia-linha-valor">{valor}</span>
  </Linha>
);
export type Par = [string, string];
export const Leituras = ({ pares }: { pares: Par[] }) => (
  <>
    {pares.map(([n, v]) => (
      <Leitura key={n} rotulo={n} valor={v} />
    ))}
  </>
);
/** Linha com um campo de digitar ou escolher; obrigatorio põe o asterisco. */
export const LinhaCampo = ({
  rotulo,
  obrigatorio,
  children,
}: {
  rotulo: string;
  obrigatorio?: boolean;
  children: ReactElement<Record<string, unknown>>;
}) => <LinhaDe rotulo={rotulo + (obrigatorio ? " *" : "")}>{children}</LinhaDe>;

/** Linha de data (o calendário do site): tocar na linha abre o painel; com ele aberto, o toque só o fecha. */
export function LinhaData({
  rotulo,
  valor,
  aoMudar,
}: {
  rotulo: string;
  valor: string;
  aoMudar: (iso: string) => void;
}) {
  const linha = useRef<HTMLDivElement>(null);
  const mudar = useRef(aoMudar);
  mudar.current = aoMudar;
  useLayoutEffect(() => {
    const no = linha.current as (HTMLDivElement & { _aoTocar?: () => void }) | null;
    const d = siteDoCaixa().CicluzComprasUI?.campoData?.({ rotulo, valor });
    if (!no || !d) return;
    no.append(d.caixa, d.painel);
    d.input.addEventListener("change", () => mudar.current(d.valor()));
    d.input.addEventListener("input", () => {
      if (!d.input.value) mudar.current("");
    });
    let estavaAberto = false;
    const apertar = (e: Event) => {
      estavaAberto = !d.painel.hidden && !d.painel.contains(e.target as Node);
    };
    no.addEventListener("pointerdown", apertar);
    no._aoTocar = () => {
      if (estavaAberto) {
        estavaAberto = false;
        return;
      }
      d.input.focus();
      d.input.click();
    };
    return () => {
      no.removeEventListener("pointerdown", apertar);
      d.caixa.remove();
      d.painel.remove();
    };
    // O campo nasce com o valor; quem precisa recomeçar remonta a linha (key).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <div className="transferencia-linha transferencia-linha-abre" ref={linha}>
      <span className="transferencia-linha-rotulo">{rotulo}</span>
    </div>
  );
}

/** Escolha única em botões que guarda a própria marca (dentro das janelas, onde o corpo é desenhado uma vez). */
export function ChipsDaJanela<T extends string>({
  opcoes,
  inicial,
  aoEscolher,
}: {
  opcoes: [T, string][];
  inicial: T;
  aoEscolher: (v: T) => void;
}) {
  const [valor, setValor] = useState<T>(inicial);
  return (
    <Chips
      opcoes={opcoes}
      valor={valor}
      aoEscolher={(v) => {
        setValor(v);
        aoEscolher(v);
      }}
    />
  );
}

/**
 * A faixa "Demonstração…" com o "Ver como" (a escolha fica em estado.perfil; perfis limita as opções da tela). Conta de posto (P-66) opera
 * só o próprio caixa, como Operador, e não troca de perfil.
 */
export function FaixaDemo({ texto, perfis, aoMudar }: { texto: string; perfis?: string[]; aoMudar?: () => void }) {
  const C = caixa();
  const posto = C.postoDaSessao();
  const opcoes = perfis ? PERFIS.filter(([v]) => perfis.includes(v)) : PERFIS;
  if (posto) C.estado.perfil = "operador";
  else if (aoMudar && !opcoes.some(([v]) => v === C.estado.perfil)) C.estado.perfil = opcoes[0]![0];
  return (
    <div className="caixa-aviso caixa-faixa">
      <p className="profiles-note">{texto}</p>
      {posto ? (
        <p className="profiles-note">
          {"Conta do posto PDV" +
            posto.pdv +
            " · " +
            (posto.turno === "T" ? "Tarde" : "Manhã") +
            ": só este caixa e só as telas de Abertura, Turno e Fechamento."}
        </p>
      ) : aoMudar ? (
        <div className="caixa-perfil">
          <span className="compras-rotulo">Ver como</span>
          <Chips
            opcoes={opcoes}
            valor={C.estado.perfil}
            aoEscolher={(v) => {
              C.estado.perfil = v;
              aoMudar();
            }}
          />
        </div>
      ) : null}
    </div>
  );
}

/** Linha de lista (U.linhaLista) só de leitura: título, detalhe e o que vai à direita. */
export const LinhaDaLista = ({
  titulo,
  detalhe,
  direita,
}: {
  titulo: string;
  detalhe?: string;
  direita?: ReactNode;
}) => (
  <div className="compras-linha">
    <span className="compras-linha-texto">
      <b>{titulo}</b>
      {detalhe ? <small>{detalhe}</small> : null}
    </span>
    {direita ? <span className="compras-linha-direita">{direita}</span> : null}
  </div>
);

/** Coluna: rótulo, o valor da linha e a classe da célula. */
export type Coluna<T> = [string, (x: T) => ReactNode, string?];
/** A tabela do Compras (U.tabela); com aoClicar a linha toda abre (toque ou Enter). A moldura de rolagem é a que o site põe em toda tabela. */
export function Tabela<T>({
  colunas,
  linhas,
  vazio,
  chave,
  aoClicar,
  selecionada,
}: {
  colunas: Coluna<T>[];
  linhas: T[];
  vazio: string;
  chave: (x: T) => string;
  aoClicar?: (x: T) => void;
  selecionada?: (x: T) => boolean;
}) {
  if (!linhas.length)
    return (
      <div className="compras-tabela-box">
        <Vazio titulo={vazio} />
      </div>
    );
  return (
    <div className="compras-tabela-box">
      <div className="shell-table-scroll" tabIndex={0} role="region" aria-label="Tabela; deslize para os lados">
        <table className="compras-tabela">
          <thead>
            <tr>
              {colunas.map(([rotulo, , cls]) => (
                <th key={rotulo} className={cls} scope="col">
                  {rotulo}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {linhas.map((x) => (
              <tr
                key={chave(x)}
                className={
                  [selecionada?.(x) ? "selecionada" : "", aoClicar ? "clicavel" : ""].filter(Boolean).join(" ") ||
                  undefined
                }
                tabIndex={aoClicar ? 0 : undefined}
                onClick={
                  aoClicar
                    ? (e) => {
                        if (!(e.target as HTMLElement).closest("button,input,select,a")) aoClicar(x);
                      }
                    : undefined
                }
                onKeyDown={
                  aoClicar
                    ? (e) => {
                        if (e.key === "Enter") aoClicar(x);
                      }
                    : undefined
                }
              >
                {colunas.map(([rotulo, valor, cls]) => (
                  <td key={rotulo} className={cls}>
                    {valor(x)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

/** A grade Folha × PDV × Maquininha: a linha que diverge ganha a marca e a situação diz o que difere, uma frase por linha. */
export function Comparativo({ linhas, comMaquininha = true }: { linhas: LinhaComparada[]; comMaquininha?: boolean }) {
  const cabecalho: [string, string][] = [
    ["Campo", ""],
    ["Folha", " num"],
    ["PDV", " num"],
    ...(comMaquininha ? ([["Maquininha", " num"]] as [string, string][]) : []),
    ["Situação", ""],
  ];
  return (
    <div className={"caixa-comp" + (comMaquininha ? "" : " sem-maq")} role="table">
      <div className="caixa-comp-cab" role="row">
        {cabecalho.map(([r, x]) => (
          <span key={r} className={"caixa-comp-th" + x} role="columnheader">
            {r}
          </span>
        ))}
      </div>
      {linhas.map((l) => (
        <div key={l.rotulo} className={"caixa-comp-linha" + (l.problemas.length ? " diverge" : "")} role="row">
          <span className="caixa-comp-campo" role="rowheader">
            {l.rotulo}
          </span>
          <span className="caixa-comp-val" data-rotulo="Folha">
            {l.folha === null ? "—" : moeda(l.folha)}
          </span>
          <span className="caixa-comp-val" data-rotulo="PDV">
            {moeda(l.pdv)}
          </span>
          {comMaquininha ? (
            <span className="caixa-comp-val" data-rotulo="Maquininha">
              {l.maq === undefined ? "—" : l.maq === null ? "sem leitura" : moeda(l.maq)}
            </span>
          ) : null}
          <span className="caixa-comp-sit">
            {l.problemas.length ? (
              <>
                <Situacao texto={l.maior ? "▲▼ Diferença " + moeda(l.maior) : "Sem valor"} tom="negativo" />
                {l.problemas.map((p) => (
                  <small key={p}>{p}</small>
                ))}
              </>
            ) : (
              <Situacao texto="✓ Confere" tom="positivo" />
            )}
          </span>
        </div>
      ))}
    </div>
  );
}

const recolhidos = new Set<string>();
const vistos = new Set<string>();
/**
 * Seção que recolhe (Washington, 30/11/2026): a setinha na ponta direita do cabeçalho, ou o próprio cabeçalho, alterna. Nasce RECOLHIDA
 * quando o caixa abre (aberta = nasce aberta). O estado vive na sessão, por chave com o id do caixa: a tela que se redesenha não reabre o
 * bloco e um caixa novo recomeça. O nome lido pela seta leva o contador junto, como em dist/caixa/caixa-ui.js.
 */
export function SecaoRecolhivel({
  titulo,
  contador,
  acoes,
  chave: base,
  aberta = false,
  children,
}: {
  titulo: string;
  contador?: number;
  acoes?: ReactNode;
  chave: string;
  aberta?: boolean;
  children?: ReactNode;
}) {
  const [, redesenhar] = useState(0);
  const chave = (caixa().estado.abertura?.caixaId ?? "") + "|" + base;
  if (!vistos.has(chave)) {
    vistos.add(chave);
    if (!aberta) recolhidos.add(chave);
  }
  const fechado = recolhidos.has(chave);
  const rotulo = (fechado ? "Expandir " : "Recolher ") + titulo + (contador ?? "");
  const alternar = () => {
    if (!recolhidos.delete(chave)) recolhidos.add(chave);
    redesenhar((n) => n + 1);
  };
  return (
    <section className={"compras-secao caixa-recolhivel" + (fechado ? " caixa-recolhida" : "")}>
      <div
        className="compras-secao-cab caixa-cab-recolhe"
        onClick={(e) => {
          if (!(e.target as HTMLElement).closest("button, a, input, select")) alternar();
        }}
      >
        <h3>
          {titulo}
          {contador !== undefined ? (
            <span className={"compras-conta" + (contador ? " ativa" : "")}>{String(contador)}</span>
          ) : null}
        </h3>
        {acoes}
        <button
          className="caixa-seta"
          type="button"
          aria-expanded={!fechado}
          aria-label={rotulo}
          title={rotulo}
          onClick={alternar}
        >
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="m5 9 7 7 7-7" />
          </svg>
        </button>
      </div>
      {children}
    </section>
  );
}

/** Quadro grande do valor principal, no topo da janela: o campo com a máscara de dinheiro do site, aplicada na hora de digitar. */
export function QuadroValor({
  rotulo,
  nome,
  campo,
  inicial = "",
}: {
  rotulo: string;
  nome: string;
  campo: RefObject<HTMLInputElement | null>;
  inicial?: string;
}) {
  useLayoutEffect(() => {
    const i = campo.current;
    if (!i) return;
    if (inicial) i.value = inicial;
    const mascarar = () => {
      const R = (window as Window & { CicluzFieldRules?: { moneyMask(t: string): string } }).CicluzFieldRules;
      if (!R) return;
      i.value = R.moneyMask(i.value);
      i.setSelectionRange(i.value.length, i.value.length);
    };
    i.addEventListener("input", mascarar);
    return () => i.removeEventListener("input", mascarar);
    // O campo nasce com o valor; a janela é desenhada uma vez.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <div className="transferencia-valor-cab">
      <span className="transferencia-valor-rotulo">{rotulo}</span>
      <input
        ref={campo}
        type="text"
        inputMode="decimal"
        placeholder="R$ 0,00"
        autoComplete="off"
        className="transferencia-calc-tela"
        aria-label={nome}
      />
      <p className="transferencia-calc-resumo" role="status" />
    </div>
  );
}
