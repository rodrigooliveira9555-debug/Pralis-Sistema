import {
  useEffect,
  useLayoutEffect,
  useReducer,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import { createRoot } from "react-dom/client";
import { flushSync } from "react-dom";
import { site } from "../../site/globais.ts";
import {
  abasPdv,
  carregarOpcoes,
  consultar as consultarApi,
  estado,
  gruposDeVendas,
  reiniciarFiltro,
  situacao,
  subgruposSoComComputador,
} from "./dados.ts";
import { Detalhe } from "./Detalhe.tsx";
import { Filtros } from "./Filtros.tsx";
import { abrirPopup } from "./Popup.tsx";
import {
  dataCurta,
  hora,
  horaDaLinha,
  linhasPorPdv,
  linhasPorTipo,
  mensagemErro,
  moeda,
  notaDaJanela,
  numero,
  pagamentoDaLinha,
  paginacao,
  parteDe,
  rodapeDaBarra,
  rotuloStatus,
  somaDasLinhas,
  textoSincronia,
  ticketMedio,
  vendasTexto,
  type LinhaBarra,
} from "./regras.ts";
import type { AbaPdv, ErroApi, Estado, GrupoDeVendas, Venda } from "./tipos.ts";

// Vendas dos PDVs (CREARE) — a tela, em Entradas › API. De cima para baixo, pouca coisa por vez:
//   1. Abas dos PDVs (Todos · TNP-PC-CXPDV-1 a 4) e o botão Sincronizar, com a hora da última leitura.
//   2. Filtros (Filtros.tsx): período com data no calendário e hora; o resto em "Mais filtros".
//   3. Resumo: total vendido, ticket médio e canceladas.
//   4. Por PDV (só em Todos) e Por tipo de pagamento: tocar numa barra filtra (de novo, solta).
//   5. Vendas: a tabela, com Detalhes (o popup, Popup.tsx + Detalhe.tsx).
// Sincronizar lê de novo do Sistema Pralis na hora; sozinha, a tela lê a cada minuto enquanto está à vista. Os dados ficam em dados.ts (o
// mesmo objeto de window.CicluzVendasPdvDados). Os resultados mostram o retrato da última leitura (como a tela antiga, que só os redesenhava
// ao terminar uma leitura). Antes em dist/vendas-pdv/tela.js.

export const COR = "#eab308";
export const COR_TEXTO = "#785600";
const INTERVALO_AO_VIVO = 60_000;

type Fase = { tipo: "carregando" } | { tipo: "desligada" } | { tipo: "falha"; erro: string } | { tipo: "pronta" };
/** O que os resultados mostram: o estado no momento em que foram desenhados. */
type Retrato = Pick<
  Estado,
  "ordem" | "pagina" | "porPagina" | "vendas" | "totais" | "canceladas" | "porPdv" | "erro"
> & {
  pdvId: string;
  formaPagamentoId: string;
  umDia: boolean;
  janela: Estado["janelaAplicada"];
  abas: AbaPdv[];
  ocupado: boolean;
  vez: number;
};
/** O que é lido uma vez por montagem (abrir, trocar de aba, limpar): os grupos de vendas e o aviso dos subgrupos sem bem. */
type Montagem = { vez: number; grupos: GrupoDeVendas[]; soComputador: string[] };

export const Vazio = ({ titulo, texto }: { titulo: string; texto?: string }) => (
  <div className="compras-vazio">
    <b>{titulo}</b>
    {texto ? <p>{texto}</p> : null}
  </div>
);
export const Nota = ({ texto }: { texto: string }) => <p className="profiles-note">{texto}</p>;
export function Secao({
  titulo,
  contador,
  acoes,
  children,
}: {
  titulo: string;
  contador?: number;
  acoes?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <section className="compras-secao">
      <div className="compras-secao-cab">
        <h3>
          {titulo}
          {contador !== undefined ? (
            <span className={"compras-conta" + (contador ? " ativa" : "")}>{String(contador)}</span>
          ) : null}
        </h3>
        {acoes}
      </div>
      {children}
    </section>
  );
}

export function NumeroGrande({
  rotulo,
  valor,
  detalhe,
  tom,
}: {
  rotulo: string;
  valor: string;
  detalhe?: string;
  tom?: string;
}) {
  return (
    <div className={"vendas-pdv-numero" + (tom ? " tom-" + tom : "")}>
      <span className="vendas-pdv-numero-rotulo">{rotulo}</span>
      <strong>{valor}</strong>
      {detalhe ? <small>{detalhe}</small> : null}
    </div>
  );
}

function Resumo({ r }: { r: Retrato }) {
  const t = r.totais || { totalGeral: 0, quantidade: 0 };
  const c = r.canceladas;
  return (
    <Secao titulo="Resumo">
      <div className="compras-corpo">
        <div className="vendas-pdv-numeros">
          <NumeroGrande rotulo="Total vendido" valor={moeda(t.totalGeral)} detalhe={vendasTexto(t.quantidade)} />
          <NumeroGrande rotulo="Ticket médio" valor={moeda(ticketMedio(t))} />
          {c ? (
            <NumeroGrande
              rotulo="Canceladas"
              valor={numero(c.quantidade)}
              detalhe={c.quantidade ? moeda(c.totalGeral) + " dentro do total" : ""}
              tom={c.quantidade ? "negativo" : ""}
            />
          ) : null}
        </div>
      </div>
      {r.janela ? (
        <div className="compras-corpo">
          <Nota texto={notaDaJanela(r.janela, r.umDia)} />
        </div>
      ) : null}
      {r.formaPagamentoId ? (
        <div className="compras-corpo">
          <Nota texto="Com um tipo de pagamento escolhido, o total é só a parte paga nele (como no Sistema Pralis)." />
        </div>
      ) : null}
    </Secao>
  );
}

/** Barras: nome, valor, a parte do total e "N vendas". Tocar filtra (de novo, solta). Recriadas a cada leitura: a barra enche de novo. */
function Barras({
  linhas,
  total,
  marcado,
  aoTocar,
  vazio,
}: {
  linhas: LinhaBarra[];
  total: number;
  marcado?: string;
  aoTocar: (id: string) => void;
  vazio: string;
}) {
  if (!linhas.length) return <Vazio titulo={vazio} />;
  return (
    <ul className="vendas-pdv-barras">
      {linhas.map((l, i) => {
        const parte = parteDe(l.total, total);
        const marcada = marcado === l.id;
        return (
          <li key={i}>
            <button
              className={"vendas-pdv-barra" + (marcada ? " marcada" : "")}
              type="button"
              disabled={!l.id}
              aria-pressed={marcada}
              onClick={() => l.id && aoTocar(l.id)}
            >
              <span className="vendas-pdv-barra-topo">
                <b>{l.nome}</b>
                <span className="vendas-pdv-barra-valor">{moeda(l.total)}</span>
              </span>
              <span className="vendas-pdv-trilho">
                <span className="vendas-pdv-cheio" style={{ "--parte": (parte / 100).toFixed(4) } as CSSProperties} />
              </span>
              <span className="vendas-pdv-barra-rodape">{rodapeDaBarra(l.quantidade, parte)}</span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}

function Tabela({ r, aoDetalhar }: { r: Retrato; aoDetalhar: (x: Venda) => void }) {
  const itens = r.vendas.itens;
  if (!itens.length)
    return (
      <div className="compras-tabela-box">
        <Vazio titulo="Nenhuma venda neste filtro." />
      </div>
    );
  const rotulos = new Map(r.abas.map((a) => [a.id, a.rotulo]));
  const colunas: [string, (x: Venda) => ReactNode, string?][] = [
    ["Hora", (x) => horaDaLinha(x, r.umDia), "caixa-num vendas-pdv-hora"],
    ...(r.pdvId
      ? []
      : [
          ["PDV", (x: Venda) => (x.pdvId && rotulos.get(x.pdvId)) || x.pdvNome || "—"] as [
            string,
            (x: Venda) => string,
          ],
        ]),
    ["Operador", (x) => x.colaboradorNome || "—"],
    ["Pagamento", (x) => pagamentoDaLinha(x)],
    ["Valor", (x) => moeda(x.valorLiquido), "caixa-num"],
    [
      "Situação",
      (x) => {
        // Situação e, ao lado, o botão Detalhes (abre o popup da venda). É o único jeito de abrir o detalhe.
        const [t, tom] = rotuloStatus(x.status);
        return (
          <span className="vendas-pdv-situacao">
            <span className={"compras-situacao tom-" + tom}>{t}</span>
            <button
              className="btn secondary vendas-pdv-detalhes"
              type="button"
              aria-label={"Detalhes da venda das " + hora(x.dataVenda)}
              onClick={() => aoDetalhar(x)}
            >
              Detalhes
            </button>
          </span>
        );
      },
    ],
  ];
  return (
    <div className="compras-tabela-box">
      {/* A moldura de rolagem é a que o site põe em toda tabela (people-header-pilot.js): já vem aqui, para o site não mover a tabela do React. */}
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
            {itens.map((x, i) => (
              <tr key={x.id + "|" + i}>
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

export function VendasTela({ abertura, view }: { abertura: number; view: HTMLElement }) {
  const [fase, setFase] = useState<Fase>({ tipo: "carregando" });
  const [retrato, setRetrato] = useState<Retrato | null>(null);
  const [montagem, setMontagem] = useState<Montagem>({ vez: 0, grupos: [], soComputador: [] });
  const [, pintar] = useReducer((n: number) => n + 1, 0);
  const relogio = useRef<ReturnType<typeof setInterval> | null>(null);
  const pendente = useRef(false);
  const aberturaAtual = useRef(0);
  const vezDoRetrato = useRef(0);

  function desenhar() {
    const f = estado.filtro;
    setRetrato({
      ordem: estado.ordem,
      pagina: estado.pagina,
      porPagina: estado.porPagina,
      vendas: estado.vendas,
      totais: estado.totais,
      canceladas: estado.canceladas,
      porPdv: estado.porPdv,
      erro: estado.erro,
      pdvId: f.pdvId,
      formaPagamentoId: f.formaPagamentoId,
      umDia: f.dataInicio === f.dataFim,
      janela: estado.janelaAplicada,
      abas: abasPdv(),
      ocupado: estado.carregando,
      vez: ++vezDoRetrato.current,
    });
    pintar();
  }

  // Uma leitura por vez. Pedido no meio de outra (trocou filtro, aba ou página) fica pendente e roda logo depois.
  async function consultar() {
    if (estado.carregando) {
      pendente.current = true;
      return;
    }
    pendente.current = false;
    const pedido = consultarApi(); // marca "carregando" antes do primeiro await
    if (estado.atualizadoEm) pintar();
    else desenhar();
    await pedido;
    if (pendente.current) return void consultar();
    desenhar();
  }

  function parar() {
    if (relogio.current) clearInterval(relogio.current);
    relogio.current = null;
  }
  function programar() {
    parar();
    relogio.current = setInterval(() => {
      const aVista = view.classList.contains("show") && document.visibilityState === "visible";
      if (!aVista) return parar();
      void consultar();
    }, INTERVALO_AO_VIVO);
  }

  /** Monta topo + filtros + resultados (abrir, trocar de aba, limpar filtros) e consulta. */
  function montar() {
    setFase({ tipo: "pronta" });
    setRetrato(null);
    setMontagem((m) => ({ vez: m.vez + 1, grupos: gruposDeVendas(), soComputador: subgruposSoComComputador() }));
    void consultar();
    programar();
  }

  // Cada abertura (o cartão, o endereço do menu, o atalho do menu rápido): "Carregando…", a situação da ligação (só até dar certo uma vez),
  // as opções (PDVs, formas de pagamento, turnos) e a tela.
  useLayoutEffect(() => {
    const vez = ++aberturaAtual.current;
    parar();
    setFase({ tipo: "carregando" });
    void (async () => {
      try {
        if (estado.configurada === null) await situacao();
        if (vez !== aberturaAtual.current) return;
        if (!estado.configurada) return setFase({ tipo: "desligada" });
        if (!estado.opcoes.pdvs.length) await carregarOpcoes();
        if (vez !== aberturaAtual.current) return;
      } catch (e) {
        if (vez === aberturaAtual.current) setFase({ tipo: "falha", erro: mensagemErro(e as ErroApi) });
        return;
      }
      montar();
    })();
    // Uma abertura por mudança de "abertura"; as funções só usam refs, o estado de dados.ts e setters.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [abertura]);
  useEffect(() => parar, []);

  if (fase.tipo === "carregando") return <Vazio titulo="Carregando…" />;
  if (fase.tipo === "desligada")
    return (
      <Vazio
        titulo="A leitura das vendas ainda não foi ligada"
        texto="O S2 lê as vendas do Sistema Pralis, que recebe o robô do CREARE. Falta configurar a ligação entre os dois sistemas no servidor."
      />
    );
  if (fase.tipo === "falha")
    return (
      <>
        <Vazio titulo="Não foi possível abrir as vendas" texto={fase.erro} />
        <button
          className="btn secondary"
          type="button"
          onClick={() => {
            estado.configurada = null;
            site().CicluzVendasPdv?.abrir("relatorio");
          }}
        >
          Tentar de novo
        </button>
      </>
    );

  const f = estado.filtro;
  const abas: AbaPdv[] = [{ id: "", rotulo: "Todos", nome: "Todos os PDVs" }, ...abasPdv()];

  function escolherPdv(id: string) {
    if (estado.filtro.pdvId === id) return;
    estado.filtro.pdvId = id;
    estado.pagina = 1;
    montar();
  }
  // Setas trocam de aba (padrão de abas acessível).
  function teclasDasAbas(e: KeyboardEvent<HTMLDivElement>) {
    if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
    const i = abas.findIndex((a) => a.id === estado.filtro.pdvId);
    const prox = abas[(i + (e.key === "ArrowRight" ? 1 : -1) + abas.length) % abas.length];
    if (prox) escolherPdv(prox.id);
    requestAnimationFrame(() => view.querySelector<HTMLElement>(".vendas-pdv-aba.ativa")?.focus());
  }
  function detalhe(x: Venda) {
    const rotulos = new Map(abasPdv().map((a) => [a.id, a.rotulo]));
    abrirPopup({
      titulo: "Detalhes da venda",
      subtitulo: dataCurta(x.dataReferencia) + " às " + hora(x.dataVenda),
      cor: COR,
      corTexto: COR_TEXTO,
      montar(corpo) {
        flushSync(() =>
          createRoot(corpo).render(<Detalhe x={x} rotuloDoPdv={x.pdvId ? rotulos.get(x.pdvId) : undefined} />),
        );
      },
    });
  }

  const r = retrato;
  const porTipo = r ? linhasPorTipo(r.totais) : [];
  const pag = r ? paginacao(r.vendas.total, r.pagina, r.porPagina) : null;
  return (
    <>
      <div className="vendas-pdv-topo">
        <div className="vendas-pdv-abas" role="tablist" aria-label="PDV" onKeyDown={teclasDasAbas}>
          {abas.map((a) => {
            const marcada = f.pdvId === a.id;
            return (
              <button
                key={a.id}
                className={"vendas-pdv-aba" + (marcada ? " ativa" : "")}
                type="button"
                title={a.nome}
                role="tab"
                aria-selected={marcada}
                tabIndex={marcada ? 0 : -1}
                onClick={() => escolherPdv(a.id)}
              >
                {a.rotulo}
              </button>
            );
          })}
        </div>
        <div className="vendas-pdv-sincronia">
          <span className="vendas-pdv-vivo-texto" aria-live="polite">
            {textoSincronia(estado.carregando, estado.atualizadoEm)}
          </span>
          <button
            className={"btn vendas-pdv-sincronizar" + (estado.carregando ? " girando" : "")}
            type="button"
            title="Ler agora as vendas do Sistema Pralis"
            disabled={estado.carregando}
            onClick={() => void consultar()}
          >
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M20 11a8 8 0 0 0-14.3-4.9L4 8M4 4v4h4M4 13a8 8 0 0 0 14.3 4.9L20 16M20 20v-4h-4" />
            </svg>
            <span>Sincronizar</span>
          </button>
        </div>
      </div>
      {/* Subgrupos que só têm o computador antigo (sem bem no Patrimônio): a lista, para ligar cada um a um bem (Washington, 01/12/2026). */}
      {montagem.soComputador.length ? (
        <Nota
          texto={
            "Sem bem do Patrimônio (só o computador antigo): " +
            montagem.soComputador.join(", ") +
            ". Ligue cada um a um bem em Entradas › Cadastros Geral › VND - Grupos de Vendas › subgrupo › Dados do equipamento."
          }
        />
      ) : null}
      <Filtros
        key={montagem.vez}
        filtro={f}
        opcoes={estado.opcoes}
        grupos={montagem.grupos}
        aoMudar={() => {
          estado.pagina = 1;
          void consultar();
        }}
        aoLimpar={() => {
          reiniciarFiltro();
          montar();
        }}
        aoEscolherPdv={(id) => {
          estado.filtro.pdvId = "";
          escolherPdv(id);
        }}
      />
      <div>
        {r && r.erro ? (
          <div className="compras-corpo">
            <p className="profiles-error">{r.erro}</p>
            <button className="btn secondary" type="button" onClick={() => void consultar()}>
              Tentar de novo
            </button>
          </div>
        ) : null}
      </div>
      <div className="vendas-pdv-resultados" aria-busy={r ? r.ocupado : undefined}>
        {r ? (
          <>
            <Resumo r={r} />
            <div className={"vendas-pdv-lado" + (r.pdvId ? " so-um" : "")}>
              {!r.pdvId ? (
                <Secao titulo="Por PDV">
                  <div className="compras-corpo">
                    <Barras
                      key={r.vez}
                      linhas={linhasPorPdv(r.porPdv, r.abas)}
                      total={r.totais ? r.totais.totalGeral : 0}
                      aoTocar={escolherPdv}
                      vazio="Nenhum PDV vendeu neste filtro."
                    />
                  </div>
                </Secao>
              ) : null}
              <Secao titulo="Por tipo de pagamento">
                <div className="compras-corpo">
                  <Barras
                    key={r.vez}
                    linhas={porTipo}
                    total={somaDasLinhas(porTipo)}
                    marcado={r.formaPagamentoId}
                    aoTocar={(id) => {
                      f.formaPagamentoId = f.formaPagamentoId === id ? "" : id;
                      estado.pagina = 1;
                      montar();
                    }}
                    vazio="Nenhum pagamento neste filtro."
                  />
                </div>
              </Secao>
            </div>
            <Secao
              titulo="Vendas"
              contador={r.vendas.total}
              acoes={
                <button
                  className="compras-chip"
                  type="button"
                  title="Trocar a ordem"
                  onClick={() => {
                    estado.ordem = estado.ordem === "desc" ? "asc" : "desc";
                    estado.pagina = 1;
                    void consultar();
                  }}
                >
                  {r.ordem === "desc" ? "Mais recentes primeiro" : "Mais antigas primeiro"}
                </button>
              }
            >
              <Tabela r={r} aoDetalhar={detalhe} />
              {pag && pag.mostrar ? (
                <div className="vendas-pdv-paginacao">
                  <button
                    className="btn secondary"
                    type="button"
                    disabled={!pag.temAnterior}
                    onClick={() => {
                      estado.pagina -= 1;
                      void consultar();
                    }}
                  >
                    ‹ Anterior
                  </button>
                  <span>{pag.texto}</span>
                  <button
                    className="btn secondary"
                    type="button"
                    disabled={!pag.temProxima}
                    onClick={() => {
                      estado.pagina += 1;
                      void consultar();
                    }}
                  >
                    Próxima ›
                  </button>
                </div>
              ) : null}
            </Secao>
          </>
        ) : null}
      </div>
    </>
  );
}
