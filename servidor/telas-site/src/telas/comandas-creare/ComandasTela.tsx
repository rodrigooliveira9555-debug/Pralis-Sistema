import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent } from "react";
import { createRoot } from "react-dom/client";
import { flushSync } from "react-dom";
import { site } from "../../site/globais.ts";
import { lerDetalhe, lerIndicadores, lerLista, lerOpcoes, lerSituacao } from "./api.ts";
import { Detalhe, tituloDoDetalhe } from "./Detalhe.tsx";
import { Filtros } from "./Filtros.tsx";
import { Lista } from "./Lista.tsx";
import {
  ABAS,
  avisoRetrato,
  consulta,
  diaDosIndicadores,
  filtroVazio,
  mensagemErro,
  notaDiferentes,
  numero,
  placas,
  textoSincronia,
  type ErroApi,
} from "./regras.ts";
import type { Aba, Comanda, Filtro, Indicadores, ListaComandas, Opcoes } from "./tipos.ts";

// Sistema comandas (CREARE), em Entradas › API, só do administrador. De cima para baixo:
//   1. Abas Abertas · Fechadas · Status 4 (com contador) e, à direita, a hora do último retrato do robô e Sincronizar. Retrato com mais
//      de 5 minutos vira aviso: o robô da loja pode estar parado.
//   2. Indicadores: abertas agora, abandonadas, valor em aberto, esquecidas e o tempo médio aberta → paga do dia.
//   3. Filtros: dia (só em Fechadas), situação, funcionário e nº da comanda.
//   4. A lista, com a régua de tempo de cada comanda e o botão Detalhes, que abre o popup (Detalhe.tsx).
// Sozinha, a tela lê a cada minuto enquanto está à vista (e para ao sair dela ou ao desmontar). Antes em dist/comandas-creare/tela.js.

export const COR = "#eab308";
export const COR_TEXTO = "#785600";
const INTERVALO_AO_VIVO = 60_000;

type Fase = { tipo: "carregando" } | { tipo: "desligada" } | { tipo: "falha"; erro: string } | { tipo: "pronta" };
type Escolha = { aba: Aba; filtro: Filtro; pagina: number };
type Dados = {
  lista: ListaComandas;
  indicadores: Indicadores | null;
  erro: string;
  lidoEm: Date | null;
  /** Hora em que a leitura chegou: a régua e o "hoje" da lista ficam desta hora. */
  agora: number;
  /** A lista desta leitura anima (primeira pintura depois de abrir ou trocar de aba). */
  animar: boolean;
};

const Vazio = ({ titulo, texto }: { titulo: string; texto?: string }) => (
  <div className="compras-vazio">
    <b>{titulo}</b>
    {texto ? <p>{texto}</p> : null}
  </div>
);

function Placas({ indicadores: i, aba, agora }: { indicadores: Indicadores | null; aba: Aba; agora: number }) {
  return (
    <section className="compras-secao">
      <div className="compras-secao-cab">
        <h3>Agora</h3>
      </div>
      <div className="compras-corpo">
        {!i ? (
          <p className="profiles-note">Lendo os indicadores…</p>
        ) : (
          <div className="vendas-pdv-numeros comandas-numeros">
            {placas(i, agora).map((p) => (
              <div key={p.rotulo} className={"vendas-pdv-numero" + (p.tom ? " tom-" + p.tom : "")}>
                <span className="vendas-pdv-numero-rotulo">{p.rotulo}</span>
                <strong>{p.valor}</strong>
                {p.detalhe ? <small>{p.detalhe}</small> : null}
              </div>
            ))}
          </div>
        )}
      </div>
      {i && aba === "fechadas" && i.diferentesDaVendaNoDia ? (
        <div className="compras-corpo">
          <p className="profiles-note">{notaDiferentes(i, agora)}</p>
        </div>
      ) : null}
    </section>
  );
}

export function ComandasTela({ abertura, view }: { abertura: number; view: HTMLElement }) {
  const [fase, setFase] = useState<Fase>({ tipo: "carregando" });
  const [escolha, setEscolha] = useState<Escolha>(() => ({ aba: "abertas", filtro: filtroVazio(), pagina: 1 }));
  const [opcoes, setOpcoes] = useState<Opcoes>({ funcionarios: [] });
  const [dados, setDados] = useState<Dados>({
    lista: { itens: [], total: 0 },
    indicadores: null,
    erro: "",
    lidoEm: null,
    agora: Date.now(),
    animar: false,
  });
  const [carregando, setCarregando] = useState(false);
  // Cada montagem (abrir, trocar de aba, limpar os filtros) recomeça os filtros e esconde os resultados até a primeira leitura.
  const [montagem, setMontagem] = useState(0);
  const [desenhado, setDesenhado] = useState(false);

  const escolhaAtual = useRef(escolha);
  const configurada = useRef<boolean | null>(null);
  const lendo = useRef(false);
  const pendente = useRef(false);
  const animar = useRef(false);
  const relogio = useRef<ReturnType<typeof setInterval> | null>(null);
  const pronta = useRef(false);
  const aberturaAtual = useRef(0);
  const abrindoDetalhe = useRef(false);

  const escolher = (nova: Escolha) => {
    escolhaAtual.current = nova;
    setEscolha(nova);
  };
  const aVista = () => view.classList.contains("show") && document.visibilityState === "visible";

  // Uma leitura por vez. Pedido no meio de outra (trocou aba, filtro ou página) fica pendente e roda logo depois: a resposta velha
  // nunca pinta a lista de outra aba.
  async function consultar() {
    if (lendo.current) {
      pendente.current = true;
      return;
    }
    pendente.current = false;
    lendo.current = true;
    setCarregando(true);
    const { aba, filtro, pagina } = escolhaAtual.current;
    let lido: { lista: ListaComandas; indicadores: Indicadores } | null = null;
    let erro = "";
    try {
      const [lista, indicadores] = await Promise.all([
        lerLista(consulta(aba, filtro, pagina)),
        lerIndicadores(diaDosIndicadores(aba, filtro)),
      ]);
      lido = { lista: { itens: lista.itens || [], total: lista.total || 0 }, indicadores };
    } catch (e) {
      erro = mensagemErro(e as ErroApi);
    }
    lendo.current = false;
    if (pendente.current) {
      void consultar();
      return;
    }
    setCarregando(false);
    setDados((antes) => {
      const lista = lido ? lido.lista : antes.lista;
      const anima = animar.current;
      if (lista.itens.length) animar.current = false;
      return {
        lista,
        indicadores: lido ? lido.indicadores : antes.indicadores,
        erro,
        lidoEm: lido ? new Date() : antes.lidoEm,
        agora: Date.now(),
        animar: anima,
      };
    });
    setDesenhado(true);
  }

  function parar() {
    if (relogio.current) clearInterval(relogio.current);
    relogio.current = null;
  }
  function programar() {
    parar();
    relogio.current = setInterval(() => {
      if (!aVista()) return parar();
      // Com o detalhe aberto a lista não é redesenhada: o foco volta ao botão Detalhes certo ao fechar.
      if (document.querySelector(".vendas-pdv-popup-fundo")) return;
      void consultar();
    }, INTERVALO_AO_VIVO);
  }

  function montar() {
    animar.current = true;
    pronta.current = true;
    setFase({ tipo: "pronta" });
    setMontagem((m) => m + 1);
    setDesenhado(false);
    void consultar();
    programar();
  }

  // Cada abertura (o cartão, o endereço do menu, o atalho CMD): "Carregando…", a situação da ligação (só na primeira vez que der
  // certo), os funcionários e a tela. Antes da pintura: o "Carregando…" aparece junto com a tela.
  useLayoutEffect(() => {
    const vez = ++aberturaAtual.current;
    pronta.current = false;
    parar();
    setFase({ tipo: "carregando" });
    void (async () => {
      try {
        if (configurada.current === null) configurada.current = (await lerSituacao()).configurada;
        if (vez !== aberturaAtual.current) return;
        if (!configurada.current) return setFase({ tipo: "desligada" });
        const lidas = await lerOpcoes();
        if (vez !== aberturaAtual.current) return;
        setOpcoes(lidas);
      } catch (e) {
        if (vez === aberturaAtual.current) setFase({ tipo: "falha", erro: mensagemErro(e as ErroApi) });
        return;
      }
      montar();
    })();
    // Uma abertura por mudança de "abertura"; as funções só usam refs e setters.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [abertura]);

  // Voltou para a aba do navegador com a tela aberta: lê na hora e religa o relógio. Ao desmontar, o relógio para.
  useEffect(() => {
    const voltou = () => {
      if (!relogio.current && pronta.current && aVista()) {
        void consultar();
        programar();
      }
    };
    document.addEventListener("visibilitychange", voltou);
    return () => {
      document.removeEventListener("visibilitychange", voltou);
      parar();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (fase.tipo === "carregando") return <Vazio titulo="Carregando…" />;
  if (fase.tipo === "desligada")
    return (
      <Vazio
        titulo="A leitura das comandas ainda não foi ligada"
        texto="O S2 lê as comandas do Sistema Pralis, que recebe o robô do CREARE. Falta configurar a ligação entre os dois sistemas no servidor."
      />
    );
  if (fase.tipo === "falha")
    return (
      <>
        <Vazio titulo="Não foi possível abrir as comandas" texto={fase.erro} />
        <button
          className="btn secondary"
          type="button"
          onClick={() => {
            configurada.current = null;
            site().CicluzComandasCreare?.abrir("painel");
          }}
        >
          Tentar de novo
        </button>
      </>
    );

  const { aba, filtro, pagina } = escolha;
  const i = dados.indicadores;
  const contagem: Record<Aba, number | undefined> = {
    abertas: i?.abertasAgora,
    fechadas: i?.fechadasNoDia,
    status4: i?.status4,
  };
  const aviso = avisoRetrato(i);

  function escolherAba(id: Aba) {
    if (escolhaAtual.current.aba === id) return;
    escolher({ aba: id, filtro: { ...escolhaAtual.current.filtro, situacao: "" }, pagina: 1 });
    montar();
  }
  function teclasDasAbas(e: KeyboardEvent<HTMLDivElement>) {
    if (!["ArrowRight", "ArrowLeft", "Home", "End"].includes(e.key)) return;
    e.preventDefault();
    const atual = ABAS.findIndex(([id]) => id === escolhaAtual.current.aba);
    const j =
      e.key === "Home"
        ? 0
        : e.key === "End"
          ? ABAS.length - 1
          : (atual + (e.key === "ArrowRight" ? 1 : -1) + ABAS.length) % ABAS.length;
    const proxima = ABAS[j];
    if (proxima) escolherAba(proxima[0]);
    requestAnimationFrame(() => view.querySelector<HTMLElement>(".vendas-pdv-aba.ativa")?.focus());
  }
  const mudarFiltro = (parte: Partial<Filtro>) => {
    escolher({ ...escolhaAtual.current, filtro: { ...escolhaAtual.current.filtro, ...parte }, pagina: 1 });
    void consultar();
  };
  const limpar = () => {
    escolher({ ...escolhaAtual.current, filtro: filtroVazio(), pagina: 1 });
    montar();
  };
  const paginar = (delta: number) => {
    escolher({ ...escolhaAtual.current, pagina: escolhaAtual.current.pagina + delta });
    void consultar();
  };
  async function abrirDetalhe(c: Comanda) {
    // Clique duplo é barrado pela marca (o botão não é desativado: o popup devolve o foco a ele).
    if (abrindoDetalhe.current) return;
    abrindoDetalhe.current = true;
    try {
      const d = await lerDetalhe(c.idComanda);
      site().CicluzVendasPdvPopup?.abrir({
        ...tituloDoDetalhe(d),
        cor: COR,
        corTexto: COR_TEXTO,
        montar(corpo) {
          flushSync(() => createRoot(corpo).render(<Detalhe c={d} />));
        },
      });
    } catch (e) {
      site().CicluzComprasUI?.avisar?.(mensagemErro(e as ErroApi));
    } finally {
      abrindoDetalhe.current = false;
    }
  }

  return (
    <>
      <div className="vendas-pdv-topo">
        <div className="vendas-pdv-abas" role="tablist" aria-label="Comandas" onKeyDown={teclasDasAbas}>
          {ABAS.map(([id, rotulo]) => {
            const marcada = aba === id;
            const valor = contagem[id];
            return (
              <button
                key={id}
                className={"vendas-pdv-aba" + (marcada ? " ativa" : "")}
                type="button"
                role="tab"
                aria-selected={marcada}
                aria-controls="comandas-painel"
                id={"comandas-aba-" + id}
                tabIndex={marcada ? 0 : -1}
                onClick={() => escolherAba(id)}
              >
                <span>{rotulo}</span>
                <span className="comandas-aba-contador" data-aba={id} hidden={valor === undefined}>
                  {valor === undefined ? "" : numero(valor)}
                </span>
              </button>
            );
          })}
        </div>
        <div className="vendas-pdv-sincronia">
          {/* Sem aria-live: a hora muda a cada minuto e o leitor de tela repetiria. Quem fala é o aviso de retrato velho. */}
          <span className="vendas-pdv-vivo-texto">{textoSincronia(carregando, i?.retratoEm, dados.lidoEm)}</span>
          <button
            className={"btn vendas-pdv-sincronizar" + (carregando ? " girando" : "")}
            type="button"
            title="Ler agora as comandas do Sistema Pralis"
            disabled={carregando}
            onClick={() => void consultar()}
          >
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M20 11a8 8 0 0 0-14.3-4.9L4 8M4 4v4h4M4 13a8 8 0 0 0 14.3 4.9L20 16M20 20v-4h-4" />
            </svg>
            <span>Sincronizar</span>
          </button>
        </div>
      </div>
      <p className="comandas-aviso-retrato" role="status" hidden={!aviso}>
        {aviso}
      </p>
      <div>
        {desenhado && dados.erro ? (
          <div className="compras-corpo">
            <p className="profiles-error" role="alert">
              {dados.erro}
            </p>
            <button className="btn secondary" type="button" onClick={() => void consultar()}>
              Tentar de novo
            </button>
          </div>
        ) : null}
      </div>
      <div>{desenhado ? <Placas indicadores={i} aba={aba} agora={dados.agora} /> : null}</div>
      <Filtros key={montagem} aba={aba} filtro={filtro} opcoes={opcoes} aoMudar={mudarFiltro} aoLimpar={limpar} />
      <div
        className="vendas-pdv-resultados comandas-resultados"
        id="comandas-painel"
        role="tabpanel"
        aria-labelledby={"comandas-aba-" + aba}
        aria-busy={carregando}
      >
        {desenhado ? (
          <Lista
            aba={aba}
            lista={dados.lista}
            pagina={pagina}
            agora={dados.agora}
            animar={dados.animar}
            aoDetalhar={(c) => void abrirDetalhe(c)}
            aoPaginar={paginar}
          />
        ) : null}
      </div>
    </>
  );
}
