import { useEffect, useLayoutEffect, useReducer, useRef, useState, type KeyboardEvent } from "react";
import { createRoot } from "react-dom/client";
import { flushSync } from "react-dom";
import { site } from "../../site/globais.ts";
import { abrirPopup } from "../vendas-pdv/Popup.tsx";
import { paginacao, textoSincronia } from "../vendas-pdv/regras.ts";
import { Secao, Vazio } from "../vendas-pdv/VendasTela.tsx";
import { consultar as consultarApi, estado, reiniciarFiltro, situacao } from "./dados.ts";
import { Detalhe } from "./Detalhe.tsx";
import { Filtros } from "./Filtros.tsx";
import { Alertas, Analise, Contestacoes, Resumo, Tabela, type Coluna } from "./Paineis.tsx";
import {
  csv,
  diaEHora,
  filtradas,
  formaComParcelas,
  hora,
  horaDaLinha,
  maquininhas,
  mensagemErro,
  moeda,
  nomeDoCsv,
  ordenadas as emOrdem,
  situacaoDaVenda,
} from "./regras.ts";
import type { ErroApi, Fonte, Venda } from "./tipos.ts";

// Entradas › API › VND - API Cartões (Stone). Três cartões, uma tela: Padaria TNP, HORA Restaurante e Padaria Lisboa (index.tsx, FONTES).
// O S2 não guarda venda: pergunta à própria API (/api/cartoes?fonte=…), que lê o painel Stone com o token no servidor. De cima para baixo:
//   1. Abas das maquininhas (Todas · PDV 1 … · Retaguarda) e o Sincronizar.
//   2. Filtros (Filtros.tsx): período e busca à vista; forma, bandeira e situação em "Mais filtros".
//   3. Resumo (Paineis.tsx): aprovado, ticket médio, cancelamentos, recusadas, contestações; taxas quando a Stone liberar.
//   4. Por maquininha, por forma de pagamento e por bandeira (tocar filtra).
//   5. Contestações e Alertas, quando há.
//   6. Vendas: a tabela, com Detalhes (o popup, Detalhe.tsx) e Exportar CSV.
// Sozinha, a tela lê de novo a cada minuto enquanto está à vista. Os dados ficam em dados.ts. Antes em dist/cartao-api/tela.js.

export const COR = "#eab308";
export const COR_TEXTO = "#785600";
const INTERVALO_AO_VIVO = 60_000;

type Fase = { tipo: "carregando" } | { tipo: "desligada" } | { tipo: "falha"; erro: string } | { tipo: "pronta" };

/** Baixa o CSV das vendas do recorte (o nome traz o negócio e o período). */
function baixarCsv(lista: Venda[]) {
  const blob = new Blob([csv(lista)], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = nomeDoCsv(estado.fonte, estado.desde, estado.ate);
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function detalhar(v: Venda) {
  abrirPopup({
    titulo: "Detalhes da venda",
    subtitulo: diaEHora(v.pagoEm),
    cor: COR,
    corTexto: COR_TEXTO,
    montar(corpo) {
      flushSync(() => createRoot(corpo).render(<Detalhe v={v} />));
    },
  });
}

export function CartaoTela({ fonte, abertura, view }: { fonte: Fonte; abertura: number; view: HTMLElement }) {
  const [fase, setFase] = useState<Fase>({ tipo: "carregando" });
  const [montagem, setMontagem] = useState(0);
  const [desenho, pintar] = useReducer((n: number) => n + 1, 0);
  const relogio = useRef<ReturnType<typeof setInterval> | null>(null);
  const pendente = useRef<{ remontar: boolean } | null>(null);
  const aberturaAtual = useRef(0);

  /** Lê de novo do painel. Com remontar, refaz os filtros (o período mudou: maquininhas e opções podem mudar). Uma leitura por vez: pedido
   *  no meio de outra fica pendente e roda logo depois. */
  async function consultar(remontar = false) {
    if (estado.carregando) {
      pendente.current = { remontar: remontar || Boolean(pendente.current?.remontar) };
      return;
    }
    const pedido = consultarApi(); // marca "carregando" antes do primeiro await
    pintar();
    await pedido;
    if (estado.fonte !== fonte) return;
    const depois = pendente.current;
    pendente.current = null;
    if (depois) return void consultar(remontar || depois.remontar);
    if (remontar) setMontagem((m) => m + 1);
    pintar();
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

  // Cada abertura (o cartão, o endereço do menu, o atalho do menu rápido): "Carregando…", a situação da ligação (uma vez por negócio), a
  // leitura do período e a tela.
  useLayoutEffect(() => {
    const vez = ++aberturaAtual.current;
    parar();
    setFase({ tipo: "carregando" });
    void (async () => {
      try {
        if (estado.configurado[fonte] === undefined) await situacao();
      } catch (e) {
        if (vez === aberturaAtual.current) setFase({ tipo: "falha", erro: mensagemErro(e as ErroApi) });
        return;
      }
      if (vez !== aberturaAtual.current) return;
      if (!estado.configurado[fonte]) return setFase({ tipo: "desligada" });
      await consultarApi();
      if (vez !== aberturaAtual.current || estado.fonte !== fonte) return;
      setFase({ tipo: "pronta" });
      setMontagem((m) => m + 1);
      programar();
    })();
    // Uma abertura por mudança de "abertura"; as funções só usam refs, o estado de dados.ts e setters.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [abertura]);
  useEffect(() => parar, []);

  if (fase.tipo === "carregando") return <Vazio titulo="Carregando…" />;
  if (fase.tipo === "desligada")
    return (
      <Vazio
        titulo="A leitura dos cartões ainda não foi ligada"
        texto="O S2 lê as vendas do painel Stone deste negócio. Falta configurar a ligação (endereço, token e empresa) no servidor."
      />
    );
  if (fase.tipo === "falha")
    return (
      <>
        <Vazio titulo="Não foi possível abrir as vendas de cartão" texto={fase.erro} />
        <button
          className="btn secondary"
          type="button"
          onClick={() => {
            delete estado.configurado[fonte];
            site().CicluzCartaoApi?.abrir(fonte);
          }}
        >
          Tentar de novo
        </button>
      </>
    );

  const f = estado.filtro;
  const abas = [{ serie: "", nome: "Todas" }, ...maquininhas(estado.dados)];

  /** A aba é o único lugar onde se escolhe a maquininha (a barra "Por maquininha" leva até ela). */
  function escolherMaquininha(serie: string) {
    if (estado.filtro.serie === serie) return;
    estado.filtro.serie = serie;
    estado.pagina = 1;
    pintar();
  }
  // Setas trocam de aba (padrão de abas acessível); o foco vai junto.
  function teclasDasAbas(e: KeyboardEvent<HTMLDivElement>) {
    if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
    const bs = [...e.currentTarget.children] as HTMLElement[];
    const i = bs.indexOf(document.activeElement as HTMLElement);
    bs[(i + (e.key === "ArrowRight" ? 1 : -1) + bs.length) % bs.length]?.click();
    requestAnimationFrame(() => view.querySelector<HTMLElement>(".vendas-pdv-aba.ativa")?.focus());
  }

  const d = estado.dados;
  const lista = d ? filtradas(d.vendas, f) : [];
  const ordenadas = emOrdem(lista);
  const pagina = Math.min(estado.pagina, Math.max(1, Math.ceil(ordenadas.length / estado.porPagina)));
  const pag = paginacao(ordenadas.length, pagina, estado.porPagina);
  const inicio = (pagina - 1) * estado.porPagina;
  const umDia = estado.desde === estado.ate;
  const colunas: Coluna<Venda>[] = [
    ["Hora", (v) => horaDaLinha(v, umDia), "caixa-num vendas-pdv-hora"],
    ...(f.serie ? [] : [["Maquininha", (v: Venda) => v.maquininha] as Coluna<Venda>]),
    ["Pagamento", (v) => formaComParcelas(v)],
    ["Bandeira", (v) => v.bandeira || "—"],
    ["Valor", (v) => moeda(v.valor), "caixa-num"],
    ["NSU", (v) => v.nsu || "—", "caixa-num cartao-api-nsu"],
    [
      "Situação",
      (v) => {
        const [t, tom] = situacaoDaVenda(v);
        return (
          <span className="vendas-pdv-situacao">
            <span className={"compras-situacao tom-" + tom}>{t}</span>
            <button
              className="btn secondary vendas-pdv-detalhes"
              type="button"
              aria-label={"Detalhes da venda das " + hora(v.pagoEm)}
              onClick={() => detalhar(v)}
            >
              Detalhes
            </button>
          </span>
        );
      },
    ],
  ];
  return (
    <>
      <div className="vendas-pdv-topo">
        <div className="vendas-pdv-abas" role="tablist" aria-label="Maquininha" onKeyDown={teclasDasAbas}>
          {abas.map((m) => {
            const marcada = f.serie === m.serie;
            // Nome da maquininha e, embaixo, a série em letra pequena ("Todas" não tem série).
            return (
              <button
                key={m.serie}
                className={"vendas-pdv-aba" + (marcada ? " ativa" : "")}
                type="button"
                title={m.serie ? "Série " + m.serie : "Todas as maquininhas"}
                aria-label={m.serie ? m.nome + ", série " + m.serie : "Todas as maquininhas"}
                role="tab"
                aria-selected={marcada}
                tabIndex={marcada ? 0 : -1}
                onClick={() => escolherMaquininha(m.serie)}
              >
                <span className="cartao-api-aba-nome">{m.nome}</span>
                {m.serie ? <small className="cartao-api-aba-serie">{m.serie}</small> : null}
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
            title="Ler agora as vendas do painel Stone"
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
      <Filtros
        key={montagem}
        estado={estado}
        aoMudarPeriodo={() => {
          estado.pagina = 1;
          void consultar(true);
        }}
        aoFiltrar={pintar}
        aoLimpar={() => {
          reiniciarFiltro();
          setMontagem((m) => m + 1);
          pintar();
        }}
      />
      <div>
        {estado.erro ? (
          <div className="compras-corpo" role="alert">
            <p className="profiles-error">{estado.erro}</p>
            <button className="btn secondary" type="button" onClick={() => void consultar()}>
              Tentar de novo
            </button>
          </div>
        ) : null}
      </div>
      <div className="vendas-pdv-resultados" aria-busy={estado.carregando}>
        {!d ? (
          <Vazio titulo={estado.carregando ? "Carregando…" : "Sem dados ainda."} />
        ) : (
          <>
            <Resumo lista={lista} filtro={f} dados={d} />
            <Analise
              vendas={d.vendas}
              filtro={f}
              vez={desenho}
              aoAlternar={(chave, id) => {
                f[chave] = f[chave] === id ? "" : id;
                estado.pagina = 1;
                pintar();
              }}
              aoEscolherMaquininha={escolherMaquininha}
            />
            <Contestacoes dados={d} serie={f.serie} />
            <Alertas dados={d} />
            <Secao
              titulo="Vendas"
              contador={ordenadas.length}
              acoes={
                <button
                  className="btn secondary"
                  type="button"
                  disabled={!ordenadas.length}
                  onClick={() => baixarCsv(ordenadas)}
                >
                  Exportar CSV
                </button>
              }
            >
              <Tabela
                colunas={colunas}
                linhas={ordenadas.slice(inicio, inicio + estado.porPagina)}
                vazio="Nenhuma venda neste filtro."
              />
              {pag.mostrar ? (
                <div className="vendas-pdv-paginacao">
                  <button
                    className="btn secondary"
                    type="button"
                    disabled={!pag.temAnterior}
                    onClick={() => {
                      estado.pagina = pagina - 1;
                      pintar();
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
                      estado.pagina = pagina + 1;
                      pintar();
                    }}
                  >
                    Próxima ›
                  </button>
                </div>
              ) : null}
            </Secao>
          </>
        )}
      </div>
    </>
  );
}
