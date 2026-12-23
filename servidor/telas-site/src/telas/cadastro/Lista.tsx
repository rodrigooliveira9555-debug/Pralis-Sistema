import { memo, useLayoutEffect, useRef, type ReactNode } from "react";
import { Svg } from "../../componentes/Basicos.tsx";
import { BotaoTitulo, Vazio } from "../../componentes/PecasDoCompras.tsx";
import { site } from "../../site/globais.ts";
import { useLoja, type Loja } from "../../site/loja.ts";
import { acoesDaLinha } from "../horario-funcionamento/site.ts";

// A lista de entrada do DES - Simples Colaborador e do DES - Completo Colaborador C/Dependente, no padrão de VND - Clientes: o topo (as etapas da
// admissão), a seção com "Novo Colaborador" no título, a contagem e as colunas recolhíveis na ponta, a explicação e uma linha por pessoa.
// Antes em dist/gp-entrada.js. Aqui nada é excluído: a gaveta da linha tem o Editar e os atalhos da pessoa.

export type Atalho = { rotulo: string; d: string; abrir: () => void };
export type Item = {
  id: string;
  nome: string;
  /** O texto de cada coluna do meio, pela chave dela. */
  celulas: Record<string, string>;
  estado: string;
  abrir: () => void;
  atalhos: Atalho[];
};
export type DefLista = {
  grade: string;
  /** Onde o aparelho guarda as colunas escondidas. */
  preferencia: string;
  colunas: { chave: string; rotulo: string; ocultavel?: boolean }[];
  rotuloDoIcone: string;
  nota: string;
  contagem: [um: string, varios: string];
  vazio: { titulo: string; texto: string };
  itens: () => Item[];
  aoNovo: () => void;
  topo: () => ReactNode;
};
/** versao: sobe a cada vez que a lista se refaz; 0 enquanto a tela não abriu. */
export type EstadoDaLista = { versao: number };

const PESSOA = "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21a8 8 0 0 1 16 0";

function botaoDoAtalho(a: Atalho, nome: string) {
  const b = document.createElement("button");
  b.type = "button";
  b.title = a.rotulo + " " + nome;
  b.setAttribute("aria-label", b.title);
  b.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="' + a.d + '"/></svg>';
  b.onclick = (e) => {
    e.stopPropagation();
    a.abrir();
  };
  return b;
}

function Linha({ def, item }: { def: DefLista; item: Item }) {
  const linha = useRef<HTMLDivElement>(null);
  const gaveta = useRef<{ arrow: HTMLElement; actions: HTMLElement } | null>(null);
  // A seta e a gaveta são do site; a lixeira sai e entram os atalhos da pessoa.
  useLayoutEffect(() => {
    const row = linha.current!;
    const g = acoesDaLinha()?.({
      label: item.nome,
      container: row.parentElement!,
      onEdit: item.abrir,
      onDelete: () => {},
    });
    if (!g) return;
    [...g.actions.children].find((b) => /^Excluir/.test(b.getAttribute("aria-label") || ""))?.remove();
    g.actions.append(...item.atalhos.map((a) => botaoDoAtalho(a, item.nome)));
    row.append(g.arrow, g.actions);
    gaveta.current = g;
    // Só na montagem: cada desenho é uma lista nova.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <div
      ref={linha}
      className={"compras-linha em-colunas " + def.grade + " com-acoes account-list-row gp-linha"}
      tabIndex={0}
      aria-label={"Abrir " + item.nome}
      onClick={(e) => {
        if ((e.target as Element).closest("button")) return;
        const g = gaveta.current;
        // Com as ações abertas, o toque na linha só as fecha.
        if (g && !g.actions.hidden) {
          g.actions.hidden = true;
          g.arrow.setAttribute("aria-expanded", "false");
        } else item.abrir();
      }}
      onKeyDown={(e) => {
        if (e.target !== linha.current || e.key !== "Enter") return;
        e.preventDefault();
        item.abrir();
      }}
    >
      <span className="compras-linha-icones">
        <span className="compras-linha-icone" title={def.rotuloDoIcone} role="img" aria-label={def.rotuloDoIcone}>
          <Svg d={PESSOA} />
        </span>
      </span>
      <span className="compras-celula c-nome">
        <span className="c-nome-texto">{item.nome}</span>
      </span>
      {def.colunas
        .filter((c) => c.chave !== "nome" && c.chave !== "estado")
        .map((c) => (
          <span key={c.chave} className={"compras-celula c-" + c.chave}>
            {item.celulas[c.chave]}
          </span>
        ))}
      <span className="account-list-state">{item.estado}</span>
    </div>
  );
}

/** memo: só se refaz pela key (os itens são lidos do cadastro a cada desenho). */
const Quadro = memo(function Quadro({ def }: { def: DefLista }) {
  const secao = useRef<HTMLElement>(null);
  const caixa = useRef<HTMLDivElement>(null);
  const ponta = useRef<HTMLSpanElement>(null);
  const itens = def.itens();
  const temLinhas = itens.length > 0;
  // Peças do site: arrastar para rolar, o cabeçalho das colunas (a bolinha geral vai para a ponta) e a explicação que se fecha.
  useLayoutEffect(() => {
    const U = site().CicluzComprasUI;
    if (!U) return;
    U.arrastarParaRolar?.(caixa.current!);
    const cab = temLinhas
      ? U.cabecalhoColunas?.(def.grade, def.colunas, { lista: caixa.current!, preferencia: def.preferencia })
      : null;
    if (cab) caixa.current!.prepend(cab);
    if (cab?.botaoGeral) ponta.current!.append(cab.botaoGeral);
    U.infoDaLista?.(secao.current!, def.nota, def.preferencia);
    // Só na montagem: cada desenho é uma lista nova.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const contagem = itens.length + " " + def.contagem[itens.length === 1 ? 0 : 1];
  return (
    <section className="compras-secao" ref={secao}>
      <div className="compras-secao-cab">
        <h3>
          <BotaoTitulo dica="Cadastrar colaborador" aoClicar={def.aoNovo}>
            Novo Colaborador
          </BotaoTitulo>
        </h3>
        <span className="compras-secao-ponta" ref={ponta}>
          <span className="compras-contagem" role="img" aria-label={contagem} title={contagem}>
            {String(itens.length)}
          </span>
        </span>
      </div>
      <div className="compras-lista compras-lista-grade" ref={caixa}>
        {temLinhas ? (
          itens.map((i) => <Linha key={i.id} def={def} item={i} />)
        ) : (
          <Vazio titulo={def.vazio.titulo} texto={def.vazio.texto} />
        )}
      </div>
    </section>
  );
});

export function ListaDeEntrada({ def, loja }: { def: DefLista; loja: Loja<EstadoDaLista> }) {
  const { versao } = useLoja(loja);
  if (!versao) return null;
  return (
    <>
      <div className="dp-topo-entrada">{def.topo()}</div>
      <Quadro key={versao} def={def} />
    </>
  );
}
