import { useLayoutEffect, useReducer, useRef, useState, type KeyboardEvent } from "react";
import { Secao, Vazio } from "../vendas-pdv/VendasTela.tsx";
import { consultar as consultarApi, estado, reiniciarFiltro, situacao } from "./dados.ts";
import { detalhar } from "./Detalhe.tsx";
import { Filtros, Periodo } from "./Filtros.tsx";
import { Analise, Aplicacoes, Faturas, Resumo } from "./Paineis.tsx";
import {
  abaMarcada,
  abas as abasDasContas,
  avisos,
  comSinal,
  csv,
  diaLongo,
  faixa,
  filtrados,
  linhaDoLancamento,
  mensagemErro,
  moeda,
  nomeCategoria,
  nomeDoCsv,
  porDia,
  textoSincronia,
  todos,
} from "./regras.ts";
import type { Conta, Dados, ErroApi, Fonte, Lancamento } from "./tipos.ts";

// Transferências › API › CNT - API Open Finance (TNP, HORA e LI): o extrato bancário de cada empresa, lido pelo coletor do Meu Pluggy dela.
// Três cartões, uma tela (index.tsx, FONTES). O S2 não guarda extrato: pergunta à própria API (/api/extrato-tnp?fonte=…), que repassa ao
// coletor com o token no servidor. De cima para baixo, pouca coisa por vez:
//   1. Abas das contas (Contas · Conta corrente · Poupança · Cartão) e o Sincronizar.
//   2. Faixa de atualização (o banco é lido 1x por dia) e os avisos.
//   3. Período e Filtros (Filtros.tsx): busca, entradas/saídas e "Mais filtros".
//   4. Resumo do período (Paineis.tsx): saldo, entradas, saídas, cheque especial; no cartão, fatura, limite e vencimento.
//   5. Extrato por dia, com Detalhes (Detalhe.tsx) em cada lançamento e Exportar CSV.
//   6. Faturas (cartão), a análise (saídas por categoria e por operação; tocar filtra) e as aplicações (contas).
// Dinheiro em CENTAVOS inteiros (entrada positiva, saída negativa); pendente não entra nos totais da conta. Mesmo HTML da tela antiga
// (dist/extrato-tnp/tela.js, removida na migração de 22/12/2026).

/** Cor de Transferências (laranja), onde a tela mora. */
export const COR = "#f97316";
export const COR_TEXTO = "#9a3412";
const POR_VEZ = 200;

type Fase = { tipo: "carregando" } | { tipo: "desligada" } | { tipo: "falha"; erro: string } | { tipo: "pronta" };

function baixarCsv(lista: Lancamento[], contas: Conta[]) {
  const blob = new Blob([csv(lista, contas)], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = nomeDoCsv(estado.fonte, estado.desde, estado.ate);
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function LinhaDoLancamento({ l, d }: { l: Lancamento; d: Dados }) {
  const conta = d.todasAsContas.find((c) => c.contaId === l.contaId);
  const pendente = l.situacao === "PENDING";
  return (
    <li className={"extrato-tnp-lancamento" + (pendente ? " pendente" : "")}>
      <div className="extrato-tnp-lanc-texto">
        <b>{l.descricao || "—"}</b>
        <small>{linhaDoLancamento(l)}</small>
        {l.categoria ? <span className="extrato-tnp-categoria">{nomeCategoria(l.categoria)}</span> : null}
      </div>
      <div className="extrato-tnp-lanc-valor">
        <b className={l.valorCentavos < 0 ? "extrato-tnp-saida" : "extrato-tnp-entrada"}>{comSinal(l.valorCentavos)}</b>
        {pendente ? <span className="compras-situacao tom-atencao">Pendente</span> : null}
      </div>
      <button
        className="btn secondary extrato-tnp-detalhes"
        type="button"
        aria-label={"Detalhes de " + (l.descricao || "lançamento") + ", " + comSinal(l.valorCentavos)}
        onClick={() => detalhar(l, { conta, cor: COR, corTexto: COR_TEXTO })}
      >
        Detalhes
      </button>
    </li>
  );
}

function Extrato({
  d,
  lista,
  cartao,
  limite,
  aoMostrarMais,
}: {
  d: Dados;
  lista: Lancamento[];
  cartao: boolean;
  limite: number;
  aoMostrarMais: (primeiro: number) => void;
}) {
  const exportar = (
    <button
      className="btn secondary"
      type="button"
      disabled={!lista.length}
      title="Baixar os lançamentos filtrados (abre no Excel)"
      onClick={() => baixarCsv(lista, d.todasAsContas)}
    >
      Exportar CSV
    </button>
  );
  if (!lista.length) {
    const algum = todos(d).length > 0;
    return (
      <Secao titulo="Extrato" contador={0} acoes={exportar}>
        <div className="compras-corpo">
          <Vazio
            titulo={algum ? "Nenhum lançamento com estes filtros." : "Nenhum lançamento neste período."}
            texto={
              algum
                ? "Limpe os filtros para ver o período inteiro."
                : "Lembre: o movimento de hoje costuma aparecer amanhã."
            }
          />
        </div>
      </Secao>
    );
  }
  const blocos: { dia: ReturnType<typeof porDia>[number]; lancamentos: Lancamento[] }[] = [];
  let mostrados = 0;
  for (const dia of porDia(lista, cartao)) {
    if (mostrados >= limite) break;
    const lancamentos = dia.lancamentos.slice(0, limite - mostrados);
    mostrados += lancamentos.length;
    blocos.push({ dia, lancamentos });
  }
  return (
    <Secao titulo="Extrato" contador={lista.length} acoes={exportar}>
      <div className="extrato-tnp-dias">
        {blocos.map(({ dia, lancamentos }) => (
          <section key={dia.dia} className="extrato-tnp-dia">
            <header className="extrato-tnp-dia-cab">
              <h4>{diaLongo(dia.dia)}</h4>
              <span>{"Entradas +" + moeda(dia.entradas) + " · Saídas −" + moeda(Math.abs(dia.saidas))}</span>
            </header>
            <ul className="extrato-tnp-lancamentos">
              {lancamentos.map((l) => (
                <LinhaDoLancamento key={l.transacaoId} l={l} d={d} />
              ))}
            </ul>
          </section>
        ))}
      </div>
      {lista.length > mostrados ? (
        <div className="vendas-pdv-paginacao">
          <span>{"Mostrando " + mostrados + " de " + lista.length}</span>
          <button className="btn secondary" type="button" onClick={() => aoMostrarMais(mostrados)}>
            {"Mostrar mais " + Math.min(POR_VEZ, lista.length - mostrados)}
          </button>
        </div>
      ) : null}
    </Secao>
  );
}

export function ExtratoTela({ fonte, view }: { fonte: Fonte; view: HTMLElement }) {
  const [fase, setFase] = useState<Fase>({ tipo: "carregando" });
  const [, pintar] = useReducer((n: number) => n + 1, 0);
  const [limpeza, setLimpeza] = useState(0);
  const [desatualizado, setDesatualizado] = useState(false);
  const [tentativa, setTentativa] = useState(0);
  const limite = useRef(POR_VEZ);
  const focarDepois = useRef<(() => void) | null>(null);

  /** Lê de novo do coletor (uma leitura por vez, como a tela antiga). */
  async function consultar() {
    if (estado.carregando) return;
    const pedido = consultarApi(); // marca "carregando" antes do primeiro await
    pintar();
    await pedido;
    if (estado.fonte !== fonte) return;
    limite.current = POR_VEZ;
    pintar();
  }

  // Cada abertura: "Carregando…", a situação da ligação (uma vez por empresa) e a leitura do período.
  useLayoutEffect(() => {
    let vale = true;
    void (async () => {
      try {
        if (estado.configurado[fonte] === undefined) await situacao(fonte);
      } catch (e) {
        if (vale) setFase({ tipo: "falha", erro: mensagemErro(e as ErroApi) });
        return;
      }
      if (!vale || estado.fonte !== fonte) return;
      if (!estado.configurado[fonte]) return setFase({ tipo: "desligada" });
      setFase({ tipo: "pronta" });
      await consultar();
    })();
    return () => {
      vale = false;
    };
    // Uma vez por montagem (index.tsx remonta a cada abertura) e a cada "Tentar de novo" do erro ao abrir.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tentativa]);
  useLayoutEffect(() => {
    const f = focarDepois.current;
    focarDepois.current = null;
    if (f) f();
  });

  if (fase.tipo === "carregando") return <Vazio titulo="Carregando…" />;
  if (fase.tipo === "desligada")
    return (
      <Vazio
        titulo="Este extrato ainda não foi ligado"
        texto="O S2 lê o extrato do coletor do Meu Pluggy desta empresa. Falta publicar o coletor ou configurar a ligação no servidor."
      />
    );
  if (fase.tipo === "falha")
    return (
      <>
        <Vazio titulo="Não foi possível abrir o extrato" texto={fase.erro} />
        <button
          className="btn secondary"
          type="button"
          onClick={() => {
            setFase({ tipo: "carregando" });
            setTentativa((n) => n + 1);
          }}
        >
          Tentar de novo
        </button>
      </>
    );

  const d = estado.dados;
  const listaDeAbas = abasDasContas(d ? d.todasAsContas : []);
  const marcada = abaMarcada(listaDeAbas, estado.conta);
  const fx = faixa(d || { conexoes: [] });

  /** A aba muda na hora (e fica com o foco); o extrato da conta anterior fica esmaecido até o novo chegar. */
  function escolherConta(id: string) {
    if (estado.conta === id) return;
    estado.conta = id;
    reiniciarFiltro();
    setLimpeza((n) => n + 1);
    void consultar();
  }
  function teclasDasAbas(e: KeyboardEvent<HTMLDivElement>) {
    if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
    const bs = [...e.currentTarget.children] as HTMLElement[];
    const i = bs.indexOf(document.activeElement as HTMLElement);
    bs[(i + (e.key === "ArrowRight" ? 1 : -1) + bs.length) % bs.length]?.click();
    focarDepois.current = () => view.querySelector<HTMLElement>(".vendas-pdv-aba.ativa")?.focus();
  }
  /** Filtro mudou: só o resultado (o campo em que a pessoa digita fica onde está). */
  function soResultados() {
    limite.current = POR_VEZ;
    pintar();
  }

  let resultados;
  if (estado.erro)
    // Erro: nada da conta ou do período anterior fica à vista como se fosse o atual.
    resultados = (
      <div className="compras-corpo">
        <p className="profiles-error" role="alert">
          {estado.erro}
        </p>
        <button className="btn secondary" type="button" onClick={() => void consultar()}>
          Tentar de novo
        </button>
      </div>
    );
  else if (!d) resultados = <p className="extrato-tnp-carregando">Carregando o extrato…</p>;
  else {
    const lista = filtrados(d, estado.filtro);
    const conta = estado.conta ? d.todasAsContas.find((c) => c.contaId === estado.conta) || null : null;
    const cartao = Boolean(conta && conta.tipo === "CREDIT");
    // Primeiro o que se confere (resumo e lançamentos); depois as faturas, a análise e as aplicações.
    resultados = (
      <>
        <Resumo dados={d} lista={lista} conta={conta} filtro={estado.filtro} desde={estado.desde} ate={estado.ate} />
        <Extrato
          d={d}
          lista={lista}
          cartao={cartao}
          limite={limite.current}
          aoMostrarMais={(primeiro) => {
            // O foco vai para o primeiro lançamento que apareceu (o botão some ou muda de lugar).
            limite.current += POR_VEZ;
            focarDepois.current = () => view.querySelectorAll<HTMLElement>(".extrato-tnp-detalhes")[primeiro]?.focus();
            pintar();
          }}
        />
        {cartao ? <Faturas dados={d} /> : null}
        <Analise lista={lista} filtro={estado.filtro} cartao={cartao} aoFiltrar={soResultados} />
        {!estado.conta ? <Aplicacoes dados={d} /> : null}
      </>
    );
  }

  return (
    <>
      <div className="vendas-pdv-topo">
        <div className="extrato-tnp-abas">
          {/* As abas só aparecem depois da primeira leitura (antes, o lugar fica vazio, como na tela antiga). */}
          {d ? (
            <div className="vendas-pdv-abas" role="tablist" aria-label="Conta" onKeyDown={teclasDasAbas}>
              {listaDeAbas.map((a) => (
                <button
                  key={a.id + ":" + a.rotulo}
                  className={"vendas-pdv-aba" + (marcada === a.id ? " ativa" : "")}
                  type="button"
                  title={a.dica}
                  role="tab"
                  aria-selected={marcada === a.id}
                  tabIndex={marcada === a.id ? 0 : -1}
                  onClick={() => escolherConta(a.id)}
                >
                  {a.rotulo}
                </button>
              ))}
            </div>
          ) : null}
        </div>
        <div className="vendas-pdv-sincronia">
          <span className="vendas-pdv-vivo-texto" aria-live="polite">
            {textoSincronia(estado.carregando, estado.atualizadoEm)}
          </span>
          <button
            className={"btn vendas-pdv-sincronizar" + (estado.carregando ? " girando" : "")}
            type="button"
            title="Ler de novo o extrato guardado pelo coletor (o banco só é lido 1x por dia)"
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
      <div className="extrato-tnp-faixa">
        <div className="extrato-tnp-faixa-texto">
          <b>{fx.titulo}</b>
          <span>{fx.texto}</span>
        </div>
      </div>
      <div className="extrato-tnp-avisos">
        {d && !estado.erro
          ? avisos(d).map((t, i) => (
              <p key={i} className="extrato-tnp-aviso">
                {t}
              </p>
            ))
          : null}
      </div>
      <Periodo estado={estado} aoMudar={() => void consultar()} aoInvalido={(sim) => setDesatualizado(sim)} />
      {d ? (
        <Filtros
          estado={estado}
          limpeza={limpeza}
          aoFiltrar={soResultados}
          aoLimpar={() => {
            reiniciarFiltro();
            setLimpeza((n) => n + 1);
            soResultados();
          }}
        />
      ) : (
        <div />
      )}
      <div
        className={"vendas-pdv-resultados" + (desatualizado ? " desatualizado" : "")}
        aria-busy={estado.carregando ? true : undefined}
      >
        {resultados}
      </div>
    </>
  );
}
