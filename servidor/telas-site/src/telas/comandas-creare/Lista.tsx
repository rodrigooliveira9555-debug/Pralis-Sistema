import type { CSSProperties, ReactNode } from "react";
import {
  TITULO_DA_ABA,
  VAZIO_DA_ABA,
  classeLinha,
  itensTexto,
  moeda,
  paginacao,
  quando,
  regua,
  situacaoDe,
} from "./regras.ts";
import type { Aba, Comanda, ListaComandas } from "./tipos.ts";

// A lista de comandas: abertas das mais antigas para as mais novas; fechadas das mais recentes (a ordem vem da API). Linhas em grade
// (não <table>): colunas na tela larga e cartão empilhado abaixo de 1100 px de lista, sem rolar de lado (vendas-pdv.css). Cada campo
// leva o rótulo (escondido na tela larga, onde o cabeçalho mostra; sempre lido pelo leitor de tela). Mesmo HTML da tela antiga.

type Coluna = [string, (c: Comanda, agora: number) => ReactNode, string?];

function Regua({ c, agora }: { c: Comanda; agora: number }) {
  const r = regua(c, agora);
  return (
    <div className="comandas-regua-celula">
      <span className="comandas-regua-texto">{r.texto}</span>
      <span className={"comandas-regua tom-" + r.tom} aria-hidden="true">
        <span className="comandas-regua-cheio" style={{ "--parte": r.parte.toFixed(4) } as CSSProperties} />
      </span>
    </div>
  );
}

/** Selo do tamanho do botão Detalhes, numa linha só, com um ponto da cor da situação (o texto diz a situação). */
function Selo({ c }: { c: Comanda }) {
  const [rotulo, tom, explica] = situacaoDe(c.situacao);
  return (
    <span className={"compras-situacao tom-" + tom + " comandas-selo"} title={explica || undefined}>
      {rotulo}
    </span>
  );
}

const Numero = ({ c }: { c: Comanda }) => (
  <span className="comandas-numero">
    <b>{String(c.numero)}</b>
    {c.mesa ? <small>{"mesa " + c.mesa}</small> : null}
    {c.nomeCliente ? <small>{c.nomeCliente}</small> : null}
  </span>
);

const Valor = ({ c }: { c: Comanda }) =>
  c.diferencaVendaCentavos ? (
    <span className="comandas-valor-duplo">
      <span>{moeda(c.valorTotalCentavos)}</span>
      <small className="comandas-diferenca">{"venda " + moeda(c.valorVendaCentavos)}</small>
    </span>
  ) : (
    <span>{moeda(c.valorTotalCentavos)}</span>
  );

function colunas(aba: Aba): Coluna[] {
  const comanda: Coluna = ["Comanda", (c) => <Numero c={c} />, "comandas-c-numero"];
  const situacao: Coluna = ["Situação", (c) => <Selo c={c} />, "comandas-c-situacao"];
  const abriu: Coluna = ["Abriu", (c, agora) => <span>{quando(c.abertaEm, agora)}</span>, "comandas-hora"];
  const itens: Coluna = ["Itens", (c) => <span>{itensTexto(c)}</span>, "comandas-num"];
  const valor: Coluna = ["Valor", (c) => <Valor c={c} />, "comandas-num"];
  const lancou: Coluna = ["Lançou", (c) => <span>{c.lancadoPor || "—"}</span>];
  const tempo = (titulo: string): Coluna => [titulo, (c, agora) => <Regua c={c} agora={agora} />, "comandas-c-regua"];
  if (aba === "fechadas")
    return [
      comanda,
      situacao,
      abriu,
      ["Fechou", (c, agora) => <span>{quando(c.fechadaEm, agora)}</span>, "comandas-hora"],
      tempo("Ficou aberta"),
      itens,
      valor,
      lancou,
    ];
  return [
    comanda,
    situacao,
    abriu,
    tempo("Tempo aberta"),
    itens,
    valor,
    lancou,
    ["Último item", (c, agora) => <span>{quando(c.ultimoLancamentoEm, agora)}</span>, "comandas-hora"],
  ];
}

export function Lista({
  aba,
  lista,
  pagina,
  agora,
  animar,
  aoDetalhar,
  aoPaginar,
}: {
  aba: Aba;
  lista: ListaComandas;
  pagina: number;
  /** A hora da leitura: a régua e o "hoje" ficam como estavam quando a lista chegou (não andam a cada redesenho). */
  agora: number;
  /** Linhas e réguas só animam ao abrir ou trocar de aba; a leitura de cada minuto troca os dados sem piscar. */
  animar: boolean;
  aoDetalhar: (c: Comanda) => void;
  aoPaginar: (delta: number) => void;
}) {
  const cols = colunas(aba);
  const pag = paginacao(lista.total, pagina);
  return (
    <section className="compras-secao">
      <div className="compras-secao-cab">
        <h3>
          {TITULO_DA_ABA[aba]}
          <span className={"compras-conta" + (lista.total ? " ativa" : "")}>{String(lista.total)}</span>
        </h3>
      </div>
      {aba === "status4" ? (
        <div className="compras-corpo">
          <p className="profiles-note">
            O CREARE nunca fechou estas comandas e não diz o que o status 4 significa. Ficam separadas para conferência.
          </p>
        </div>
      ) : null}
      {!lista.itens.length ? (
        <div className="compras-corpo">
          <div className="compras-vazio">
            <b>{VAZIO_DA_ABA[aba]}</b>
          </div>
        </div>
      ) : (
        <div className={"comandas-lista aba-" + aba + (animar ? " animar" : "")}>
          <div className="comandas-cab" aria-hidden="true">
            {cols.map(([titulo, , classe]) => (
              <span key={titulo} className={classe}>
                {titulo}
              </span>
            ))}
            <span />
          </div>
          <ul className="comandas-linhas" aria-label="Comandas">
            {lista.itens.map((c) => (
              <li key={c.idComanda} className={classeLinha(c, aba)}>
                {cols.map(([titulo, valorDe, classe]) => (
                  <div key={titulo} className={"comandas-cel" + (classe ? " " + classe : "")}>
                    <span className="comandas-rotulo">{titulo + ": "}</span>
                    {valorDe(c, agora)}
                  </div>
                ))}
                {/* O botão não é desativado: o popup guarda quem abriu e devolve o foco a ele. */}
                <button
                  className="btn secondary vendas-pdv-detalhes comandas-detalhes"
                  type="button"
                  aria-label={"Detalhes da comanda " + c.numero}
                  onClick={() => aoDetalhar(c)}
                >
                  Detalhes
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
      {pag.mostrar ? (
        <div className="vendas-pdv-paginacao">
          <button className="btn secondary" type="button" disabled={!pag.temAnterior} onClick={() => aoPaginar(-1)}>
            ‹ Anterior
          </button>
          <span>{pag.texto}</span>
          <button className="btn secondary" type="button" disabled={!pag.temProxima} onClick={() => aoPaginar(1)}>
            Próxima ›
          </button>
        </div>
      ) : null}
    </section>
  );
}
