import { useCallback, useLayoutEffect, useRef, useState, type ReactElement } from "react";
import { flushSync } from "react-dom";
import { BotaoExcluirItem } from "../../componentes/AcoesDaLista.tsx";
import { novoId, type ListarMaquinas } from "./Operadora.tsx";
import { BarraDeEscolha, Caixa, DESENHOS_OPCAO, DESENHOS_VALOR, Linha, LinhaDe, Quadro, Secao } from "./pecas.tsx";
import * as R from "./regras.ts";
import type { CampoData, Escolha, ItemDeEscolha } from "./site.ts";
import type { Controle } from "./tela.tsx";

// Etapa 3 do cadastro da operadora (antes em dist/financeiro/operadoras-etapas.js): os custos que a operadora cobra pelas máquinas,
// cada um com a base de cobrança, o valor, a faixa de faturamento e a vigência, e o texto livre dos custos fixos (fees.overhead).
// Cada custo é um quadro com uma linha por campo; as linhas que dependem da escolha (Outro custo, % do faturamento, faixa, máquinas que
// pagam) entram e saem sem tirar as outras do lugar: o campo em que se digita não perde o foco (o defeito da antiga, que remontava o
// quadro a cada tecla e deixava os valores em dinheiro sem como digitar).

export type LeituraDosCustos = { ler: () => R.Custo[] | { erro: string } };
type CustoVivo = { tela: () => R.CustoNaTela; focar: (campo: string) => void };

const TEXTOS = ["descricao", "valorReais", "valorPerc", "faixaDe", "faixaAte", "obs"] as const;
type Texto = (typeof TEXTOS)[number];
/** O valor que o select mostra (o que não é opção fica sem escolha, como no select da antiga). */
const doSelect = (opcoes: (string | [string, string])[], v: string) =>
  opcoes.some((o) => (Array.isArray(o) ? o[0] : o) === v) ? v : "";

/** Os selects que já receberam o valor inicial (e os botões, nas escolhas curtas). */
const postos = new WeakSet<HTMLSelectElement>();

type PropsDoCusto = {
  ctl: Controle;
  dados: Partial<R.Custo>;
  numero: number;
  focar: boolean;
  versao: number;
  listarMaquinas: ListarMaquinas;
  itensDespesa: (atual: string | undefined) => ItemDeEscolha[];
  registrar: (c: CustoVivo | null) => void;
  aoExcluir: () => void;
};

function Custo({
  ctl,
  dados,
  numero,
  focar,
  versao,
  listarMaquinas,
  itensDespesa,
  registrar,
  aoExcluir,
}: PropsDoCusto) {
  const { p } = ctl;
  const [id] = useState(() => dados.id || novoId());
  const [sel, setSel] = useState(() => ({
    tipo: doSelect(R.TIPOS_DE_CUSTO, dados.tipo || R.TIPOS_DE_CUSTO[0]!),
    cobrado: doSelect(R.COBRADO, dados.cobrado || "maquina"),
    calculo: doSelect(R.CALCULO, dados.calculo || "reais"),
    periodo: doSelect(R.PERIODOS, dados.periodicidade || "mes"),
    faixa: doSelect(R.FAIXAS, dados.faixa || "sem"),
    medida: doSelect(R.MEDIDA, dados.faixaMedida || "mes"),
  }));
  const [aplica, setAplica] = useState<{ aplicaA: "todas" | string[]; maq: { id: string; rotulo: string }[] }>(() => ({
    aplicaA: dados.aplicaA || "todas",
    maq: [],
  }));
  const aplicaAgora = useRef(aplica);
  aplicaAgora.current = aplica;
  const [, redesenhar] = useState(0);
  const quadro = useRef<HTMLElement | null>(null);
  // Os textos: o campo é do site enquanto aparece (máscara de dinheiro, formatação ao sair); quando some, o último texto fica guardado.
  const guardados = useRef<Record<Texto, string>>({
    descricao: dados.descricao == null ? "" : String(dados.descricao),
    valorReais: dados.calculo !== "percentual" && dados.valor != null ? R.moeda(dados.valor) : "",
    valorPerc: dados.calculo === "percentual" && dados.valor != null ? String(dados.valor).replace(".", ",") : "",
    faixaDe: dados.faixaDe != null ? R.moeda(dados.faixaDe) : "",
    faixaAte: dados.faixaAte != null ? R.moeda(dados.faixaAte) : "",
    obs: dados.obs == null ? "" : String(dados.obs),
  });
  const campos = useRef<Partial<Record<Texto, HTMLInputElement | null>>>({});
  const [refs] = useState(
    () =>
      Object.fromEntries(
        TEXTOS.map((t) => [
          t,
          (n: HTMLInputElement | null) => {
            const antes = campos.current[t];
            if (!n && antes) guardados.current[t] = antes.value;
            if (n && n !== antes) n.value = guardados.current[t];
            campos.current[t] = n;
          },
        ]),
      ) as Record<Texto, (n: HTMLInputElement | null) => void>,
  );
  const texto = (t: Texto) => (campos.current[t] ? campos.current[t]!.value : guardados.current[t]);
  // As peças do site: o Grupo de Despesa (nas Associações, embaixo do quadro) e as duas datas.
  const [site] = useState(() => {
    const UX = p.ux()!;
    const T = p.transferencias()!;
    const grupo = UX.escolhaNaLinha({
      rotulo: "Grupo de Despesa *",
      obrigatorio: true,
      valor: dados.expenseId || "",
      itens: () => itensDespesa(dados.expenseId),
      textoVazio: "Selecione o grupo ou subgrupo de despesa",
      rotuloBusca: "Buscar grupo ou subgrupo",
      vazio: "Nenhum grupo de despesa cadastrado.",
    });
    const data = (rotulo: string, valor: string | undefined) => {
      const d: CampoData = UX.campoData({ valor: valor || "", rotulo });
      return { no: T.abreAoTocarNaLinha(T.linha(rotulo, d.caixa, d.painel), d.input, d.painel), d };
    };
    const G = R.GROUP_CONFIG.despesas;
    const assoc = UX.blocoAssociacoes({ no: grupo, obrigatorio: true, cor: G.color, sigla: G.code, nome: G.title });
    return {
      grupo: grupo as Escolha,
      inicio: data("Início da vigência *", dados.inicio),
      fim: data("Fim da vigência", dados.fim),
      assoc,
    };
  });
  /** As máquinas que pagam: relidas da etapa 2 ao criar o custo, ao mudar Quem paga, a cada toque nos botões e ao entrar na etapa. */
  const repintar = (aplicaA: "todas" | string[]) => {
    const maq = listarMaquinas();
    setAplica({
      aplicaA: R.ajustarAplicaA(
        aplicaA,
        maq.map((m) => m.id),
      ),
      maq,
    });
  };
  const tela = (): R.CustoNaTela => ({
    id,
    aplicaA: aplicaAgora.current.aplicaA,
    tipo: sel.tipo,
    grupoDes: site.grupo.value,
    descricao: texto("descricao"),
    cobrado: sel.cobrado,
    calculo: sel.calculo,
    valorReais: texto("valorReais"),
    valorPerc: texto("valorPerc"),
    periodo: sel.periodo,
    faixa: sel.faixa,
    faixaDe: texto("faixaDe"),
    faixaAte: texto("faixaAte"),
    medida: sel.medida,
    inicio: site.inicio.d.valor(),
    fim: site.fim.d.valor(),
    obs: texto("obs"),
  });
  registrar({
    tela,
    focar: (campo) => {
      if (campo === "grupoDes") site.grupo.focus();
      else if (campo === "inicio") site.inicio.d.input.focus();
      else if (campo === "fim") site.fim.d.input.focus();
      else campos.current[campo as Texto]?.focus();
    },
  });
  useLayoutEffect(() => {
    // O resumo acompanha a digitação depois que o site formatou o campo: a máscara de dinheiro (validacao-de-campos.ts) ouve o "input" no
    // documento, registrada antes desta; ouvindo também no documento, o resumo lê o valor já formatado.
    const sec = quadro.current!.parentElement!;
    const ouvir = (e: Event) => {
      if (sec.contains(e.target as Node)) flushSync(() => redesenhar((v) => v + 1));
    };
    document.addEventListener("input", ouvir);
    document.addEventListener("change", ouvir);
    if (focar) campos.current.valorReais?.focus();
    return () => {
      document.removeEventListener("input", ouvir);
      document.removeEventListener("change", ouvir);
      registrar(null);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useLayoutEffect(() => {
    repintar(aplicaAgora.current.aplicaA);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [versao]);
  // Os ícones das linhas que acabaram de entrar.
  useLayoutEffect(() => {
    p.ux()?.iconarLinhas(quadro.current!);
  });

  const perc = sel.calculo === "percentual";
  const comFaixa = sel.faixa !== "sem";
  const mostraAplica = sel.cobrado === "maquina" && aplica.maq.length > 1;
  const escolha = (
    rotulo: string,
    chave: keyof typeof sel,
    opcoes: (string | [string, string])[],
    curta: boolean,
    iconeDe?: string,
    desenhos?: Record<string, string | string[]>,
  ): ReactElement =>
    // Escolha curta na barra de escolha (Rodrigo, 13/12/2026), como no cadastro; a longa segue no select.
    curta ? (
      <Linha key={chave} rotulo={rotulo} iconeDe={iconeDe} className="linha-com-barra">
        <BarraDeEscolha
          rotulo={rotulo}
          opcoes={opcoes.map((o) => (Array.isArray(o) ? o : [o, o]))}
          inicial={sel[chave]}
          desenhos={desenhos}
          aoMudar={(v) => {
            setSel((x) => ({ ...x, [chave]: v }));
            if (chave === "cobrado") repintar(aplicaAgora.current.aplicaA);
          }}
        />
      </Linha>
    ) : (
      <LinhaDe key={chave} rotulo={rotulo} iconeDe={iconeDe}>
        <select
          ref={(n) => {
            if (!n || postos.has(n)) return;
            postos.add(n);
            n.value = sel[chave];
          }}
          onChange={(e) => {
            const v = e.currentTarget.value;
            setSel((s) => ({ ...s, [chave]: v }));
            if (chave === "cobrado") repintar(aplicaAgora.current.aplicaA);
          }}
        >
          {opcoes.map((o) =>
            Array.isArray(o) ? (
              <option key={o[0]} value={o[0]}>
                {o[1]}
              </option>
            ) : (
              <option key={o} value={o}>
                {o}
              </option>
            ),
          )}
        </select>
      </LinhaDe>
    );
  const campo = (rotulo: string, t: Texto, o: { max?: number; placeholder?: string; money?: boolean }) => (
    <LinhaDe key={t} rotulo={rotulo}>
      <input
        type="text"
        autoComplete="off"
        maxLength={o.max}
        placeholder={o.placeholder}
        {...(o.money ? { "data-money": "true", inputMode: "numeric" as const } : {})}
        ref={refs[t]}
      />
    </LinhaDe>
  );
  const { aplicaA, maq } = aplica;
  const tocar = (novo: "todas" | string[]) => repintar(novo);
  const resumo = R.resumoDoCusto({
    aplicaA,
    tipo: sel.tipo,
    descricao: texto("descricao"),
    cobrado: sel.cobrado,
    calculo: sel.calculo,
    valorReais: texto("valorReais"),
    valorPerc: texto("valorPerc"),
    periodo: sel.periodo,
    faixa: sel.faixa,
    faixaDe: texto("faixaDe"),
    faixaAte: texto("faixaAte"),
    medida: sel.medida,
    inicio: site.inicio.d.valor(),
    fim: site.fim.d.valor(),
  });
  return (
    <Caixa
      className="operadora-item"
      pecas={[
        <Secao
          key="custo"
          titulo={"Custo " + numero}
          pecas={[
            <p key="resumo" className="profiles-note operator-cost-resumo">
              {resumo}
            </p>,
            <Quadro
              key="quadro"
              caixaRef={quadro}
              pecas={[
                escolha("Tipo de custo *", "tipo", R.TIPOS_DE_CUSTO, false),
                sel.tipo === "Outro custo" &&
                  campo("Qual é o custo? *", "descricao", { max: 80, placeholder: "Ex.: Taxa de reposição de chip" }),
                escolha("Quem paga", "cobrado", R.COBRADO, true, "Responsável", {
                  maquina: DESENHOS_OPCAO.maquininha,
                  operadora: DESENHOS_OPCAO.predio,
                }),
                mostraAplica && (
                  <Linha key="aplica" rotulo="Máquinas que pagam" iconeDe="Maquininha">
                    <div className="compras-chips" role="group">
                      {[{ id: "", rotulo: "Todas as máquinas" }, ...maq].map((m) => {
                        const marcado = m.id ? aplicaA === "todas" || aplicaA.includes(m.id) : aplicaA === "todas";
                        return (
                          <button
                            key={"m" + m.id}
                            className={"compras-chip" + (marcado ? " ativo" : "")}
                            type="button"
                            aria-pressed={marcado}
                            onClick={() => {
                              const v = !marcado;
                              if (!m.id) return tocar(v ? "todas" : maq.map((x) => x.id));
                              const atual = aplicaA === "todas" ? maq.map((x) => x.id) : aplicaA.slice();
                              const novo = v ? [...new Set([...atual, m.id])] : atual.filter((x) => x !== m.id);
                              tocar(novo.length ? novo : "todas");
                            }}
                          >
                            {m.rotulo}
                          </button>
                        );
                      })}
                    </div>
                  </Linha>
                ),
                escolha("Como é cobrado", "calculo", R.CALCULO, true, "Valor", {
                  reais: DESENHOS_VALOR.cifraoFixo,
                  percentual: DESENHOS_VALOR.percentual,
                }),
                perc
                  ? campo("Percentual do faturamento (%) *", "valorPerc", { placeholder: "Ex.: 0,5" })
                  : campo("Valor (R$) *", "valorReais", { money: true, placeholder: "R$ 0,00" }),
                escolha("De quanto em quanto tempo", "periodo", R.PERIODOS, false, "Frequência"),
                escolha("Vale em qual faixa de faturamento", "faixa", R.FAIXAS, false, "Limite"),
                comFaixa && campo("Faturamento a partir de (R$)", "faixaDe", { money: true, placeholder: "R$ 0,00" }),
                comFaixa &&
                  campo("Faturamento até (R$)", "faixaAte", { money: true, placeholder: "Vazio = sem limite" }),
                comFaixa &&
                  escolha("Faturamento medido", "medida", R.MEDIDA, true, "Período", {
                    mes: DESENHOS_OPCAO.mes,
                    ano: DESENHOS_OPCAO.ano,
                  }),
                site.inicio.no,
                site.fim.no,
                campo("Observações", "obs", { max: 200, placeholder: "Ex.: isento acima do combinado" }),
              ]}
            />,
          ]}
        />,
        site.assoc.quadro,
        <div key="rodape" className="compras-form-rodape compras-item-acoes">
          <span className="compras-item-acao">
            <BotaoExcluirItem rotulo="Excluir custo" aoExcluir={aoExcluir} />
          </span>
        </div>,
      ]}
    />
  );
}

export function CustosDaOperadora({
  ctl,
  item,
  versao,
  listarMaquinas,
  itensDespesa,
  textoCustos,
  registrar,
}: {
  ctl: Controle;
  item: R.No | null;
  versao: number;
  listarMaquinas: ListarMaquinas;
  itensDespesa: (atual: string | undefined) => ItemDeEscolha[];
  /** A linha do texto livre dos custos fixos (guardado em fees.overhead). */
  textoCustos: ReactElement;
  registrar: (l: LeituraDosCustos) => void;
}) {
  const [lista, setLista] = useState(() =>
    ((item && item.custosMaquina) || []).map((dados, i) => ({
      chave: i,
      dados: dados as Partial<R.Custo>,
      focar: false,
    })),
  );
  const proxima = useRef(lista.length);
  const vivos = useRef(new Map<number, CustoVivo>());
  const atual = useRef(lista);
  atual.current = lista;
  const painel = useRef<HTMLElement | null>(null);
  const em = () => atual.current.map((c) => vivos.current.get(c.chave)!).filter(Boolean);
  registrar({
    ler() {
      const cartoes = em();
      const r = R.lerCustos(cartoes.map((c) => c.tela()));
      if (!Array.isArray(r)) {
        cartoes[r.foco.i]?.focar(r.foco.campo);
        return { erro: r.erro };
      }
      return r;
    },
  });
  const ligar = useCallback((n: HTMLElement | null) => {
    painel.current = n;
  }, []);
  useLayoutEffect(() => {
    ctl.p.ux()?.iconarLinhas(painel.current!);
  });
  return (
    <section className="operator-costs" ref={ligar}>
      <p className="profiles-note">
        Registre os custos que a operadora cobra pelas máquinas: aluguel, mensalidade, adesão, instalação e outros. Cada
        custo diz quanto é, se é por máquina ou da operadora toda, de quanto em quanto tempo e, se for o caso, em que
        faixa de faturamento vale (ex.: aluguel isento acima de certo faturamento). Para valores diferentes por faixa,
        adicione uma linha por faixa. Aqui é só o cadastro: nenhum cálculo do sistema usa estes custos ainda.
      </p>
      <div className="operadora-itens">
        {lista.map((c, k) => (
          <Custo
            key={c.chave}
            ctl={ctl}
            dados={c.dados}
            numero={k + 1}
            focar={c.focar}
            versao={versao}
            listarMaquinas={listarMaquinas}
            itensDespesa={itensDespesa}
            registrar={(v) => {
              if (v) vivos.current.set(c.chave, v);
              else vivos.current.delete(c.chave);
            }}
            aoExcluir={() => setLista((l) => l.filter((x) => x.chave !== c.chave))}
          />
        ))}
      </div>
      <p className="profiles-note" hidden={lista.length > 0}>
        Nenhum custo cadastrado. Use os botões abaixo para começar.
      </p>
      <div className="compras-form-rodape operadora-rodape">
        {R.CUSTOS_RAPIDOS.map(([t, r]) => (
          <button
            key={t}
            className="btn compras-titulo-botao"
            type="button"
            title={"Adicionar " + t.toLocaleLowerCase("pt-BR")}
            aria-label={"Adicionar " + t.toLocaleLowerCase("pt-BR")}
            onClick={() =>
              setLista((l) => [...l, { chave: proxima.current++, dados: { tipo: t } as Partial<R.Custo>, focar: true }])
            }
          >
            {r}
            <svg className="footer-action-icon" viewBox="0 0 24 24" aria-hidden="true">
              <path d="M12 5v14M5 12h14" />
            </svg>
          </button>
        ))}
      </div>
      <Secao titulo="Custos fixos da operadora" pecas={[<Quadro key="q" pecas={[textoCustos]} />]} />
    </section>
  );
}
