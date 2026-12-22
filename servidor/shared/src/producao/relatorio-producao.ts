import type { Custo } from "./ficha-tecnica-contas.ts";
import type { EtapaOrdem, OrdemProducao, PedidoProducao } from "./pedidos.ts";
import * as D from "./producao-dominio.ts";

// P-97, entrega 7 (17/12/2026): os relatórios da produção. Por produto (o relatório de antes: pedido, produzido, abastecido, sobra,
// descarte), por dia (o que ficou pronto em cada dia, o tempo gasto e o custo), por profissional (as etapas que cada pessoa fez, o tempo
// e o custo delas) e as estimativas (o que as ordens ainda abertas vão pedir de tempo, de pessoas e de ingredientes).
// O tempo gasto vem do início e do fim de cada etapa marcados no Mapa de Produção, com quem fez (P-97, pergunta 9, Zé: a conta logada ou
// a pessoa escolhida). O custo é a conta da Ficha Técnica na quantidade da ordem (Zé, 17/12: nenhuma fórmula nova de dinheiro).

/** materiais = a embalagem e a limpeza das sub-etapas (P-99, pergunta 2). */
export type ValorDeCusto = { ingredientes: number; maoDeObra: number; energia: number; materiais: number; total: number };
/** O custo da ordem (null: sem ficha, ou quem pede não vê os custos). */
export type CustoDaOrdem = (o: OrdemProducao) => Custo | null;

const FUSO = "America/Sao_Paulo";
const formatoDia = new Intl.DateTimeFormat("en-CA", { timeZone: FUSO, year: "numeric", month: "2-digit", day: "2-digit" });
/** O dia (AAAA-MM-DD) do instante, na hora da loja. */
export const diaDaLoja = (iso: string): string => formatoDia.format(new Date(iso));
/** Minutos entre o início e o fim (null se falta um dos dois ou o fim vem antes). */
export function minutosGastos(e: Pick<EtapaOrdem, "inicio" | "fim">): number | null {
  if (!e.inicio || !e.fim) return null;
  const m = (Date.parse(e.fim) - Date.parse(e.inicio)) / 60000;
  return Number.isFinite(m) && m >= 0 ? D.arred(m, 1) : null;
}
/** Quando a ordem ficou pronta: o fim mais tarde das etapas (só se todas terminaram). */
export function prontaEm(o: OrdemProducao): string | null {
  if (o.status === "cancelada" || !o.etapas.length || D.situacaoOrdem(o) !== "pronta") return null;
  return o.etapas.reduce<string | null>((m, e) => (e.fim && (!m || e.fim > m) ? e.fim : m), null);
}

const zero = (): ValorDeCusto => ({ ingredientes: 0, maoDeObra: 0, energia: 0, materiais: 0, total: 0 });
const somar = (a: ValorDeCusto, b: ValorDeCusto): ValorDeCusto => ({
  ingredientes: a.ingredientes + b.ingredientes,
  maoDeObra: a.maoDeObra + b.maoDeObra,
  energia: a.energia + b.energia,
  materiais: a.materiais + b.materiais,
  total: a.total + b.total
});
const arredCusto = (c: ValorDeCusto): ValorDeCusto => ({ ingredientes: D.arred(c.ingredientes, 2), maoDeObra: D.arred(c.maoDeObra, 2), energia: D.arred(c.energia, 2), materiais: D.arred(c.materiais, 2), total: D.arred(c.total, 2) });
const doCusto = (c: Pick<Custo, "ingredientes" | "maoDeObra" | "energia" | "materiais" | "total">): ValorDeCusto => ({ ingredientes: c.ingredientes, maoDeObra: c.maoDeObra, energia: c.energia, materiais: c.materiais, total: c.total });

/** Soma de custos que sabe quantas ordens ficaram de fora (sem ficha ou sem custo). */
function acumulador() {
  let valor = zero();
  let comCusto = 0;
  let semCusto = 0;
  return {
    add(c: ValorDeCusto | null) {
      if (c) {
        valor = somar(valor, c);
        comCusto++;
      } else semCusto++;
    },
    get: () => ({ custo: comCusto ? arredCusto(valor) : null, semCusto })
  };
}

/* ---------- Por dia ---------- */
export type LinhaDoDia = {
  dia: string;
  ordens: number;
  produtos: { produtoId: string; quantidade: number }[];
  tempoGastoMin: number;
  tempoPrevistoMin: number;
  tempoEquipeMin: number;
  custo: ValorDeCusto | null;
  semCusto: number;
};
/** O que ficou pronto em cada dia do período (o dia em que terminou a última etapa), com o tempo gasto e o custo pela ficha. */
export function porDia(ordens: OrdemProducao[], de: string, ate: string, custoDe: CustoDaOrdem): LinhaDoDia[] {
  const dias = new Map<string, { ordens: OrdemProducao[] }>();
  for (const o of ordens) {
    const fim = prontaEm(o);
    if (!fim) continue;
    const dia = diaDaLoja(fim);
    if (dia < de || dia > ate) continue;
    dias.set(dia, { ordens: [...(dias.get(dia)?.ordens ?? []), o] });
  }
  return [...dias.entries()]
    .sort(([a], [b]) => b.localeCompare(a))
    .map(([dia, { ordens: lista }]) => {
      const produtos = new Map<string, number>();
      const custo = acumulador();
      let gasto = 0;
      let previsto = 0;
      let equipe = 0;
      for (const o of lista) {
        produtos.set(o.produtoId, (produtos.get(o.produtoId) ?? 0) + o.quantidade);
        for (const e of o.etapas) {
          gasto += minutosGastos(e) ?? 0;
          previsto += e.tempo ?? 0;
          equipe += e.tempoEquipe ?? 0;
        }
        const c = custoDe(o);
        custo.add(c ? doCusto(c) : null);
      }
      return {
        dia,
        ordens: lista.length,
        produtos: [...produtos.entries()].map(([produtoId, quantidade]) => ({ produtoId, quantidade: D.arred(quantidade) })),
        tempoGastoMin: D.arred(gasto, 1),
        tempoPrevistoMin: D.arred(previsto, 1),
        tempoEquipeMin: D.arred(equipe, 1),
        ...custo.get()
      };
    });
}

/* ---------- Por profissional ---------- */
export type EtapaFeita = {
  ordemNumero: number;
  produtoId: string;
  quantidade: number;
  etapa: number;
  processo: string;
  dia: string;
  gastoMin: number | null;
  previstoMin: number;
  custo: ValorDeCusto | null;
};
export type LinhaDoProfissional = {
  pessoaId: string;
  etapas: EtapaFeita[];
  tempoGastoMin: number;
  tempoPrevistoMin: number;
  custo: ValorDeCusto | null;
  semCusto: number;
};
/**
 * As etapas que cada pessoa concluiu no período (pelo dia do fim), com o tempo gasto e o custo da etapa pela ficha (o custo de cada etapa
 * da conta da Ficha Técnica, na quantidade da ordem). Etapa concluída sem responsável marcado fica em "Sem responsável" (pessoaId "").
 */
export function porProfissional(ordens: OrdemProducao[], de: string, ate: string, custoDe: CustoDaOrdem): LinhaDoProfissional[] {
  const pessoas = new Map<string, EtapaFeita[]>();
  for (const o of ordens.filter((x) => x.status !== "cancelada")) {
    const custo = custoDe(o);
    for (const e of o.etapas) {
      if (!e.fim) continue;
      const dia = diaDaLoja(e.fim);
      if (dia < de || dia > ate) continue;
      const daEtapa = custo && e.etapaId ? custo.etapas.find((x) => x.etapaId === e.etapaId) : null;
      const feita: EtapaFeita = {
        ordemNumero: o.numero,
        produtoId: o.produtoId,
        quantidade: o.quantidade,
        etapa: e.numero,
        processo: e.processo ?? "",
        dia,
        gastoMin: minutosGastos(e),
        previstoMin: e.tempo ?? 0,
        custo: daEtapa ? arredCusto(doCusto(daEtapa)) : null
      };
      const quem = e.responsavelId ?? "";
      pessoas.set(quem, [...(pessoas.get(quem) ?? []), feita]);
    }
  }
  return [...pessoas.entries()]
    .map(([pessoaId, etapas]) => {
      const custo = acumulador();
      etapas.forEach((x) => custo.add(x.custo));
      return {
        pessoaId,
        etapas: etapas.sort((a, b) => (b.dia + String(b.ordemNumero).padStart(8, "0")).localeCompare(a.dia + String(a.ordemNumero).padStart(8, "0")) || a.etapa - b.etapa),
        tempoGastoMin: D.arred(etapas.reduce((s, x) => s + (x.gastoMin ?? 0), 0), 1),
        tempoPrevistoMin: D.arred(etapas.reduce((s, x) => s + x.previstoMin, 0), 1),
        ...custo.get()
      };
    })
    .sort((a, b) => (a.pessoaId === "" ? 1 : b.pessoaId === "" ? -1 : b.etapas.length - a.etapas.length));
}

/* ---------- Estimativas (a partir dos pedidos: as ordens ainda abertas) ---------- */
type RecursoDaEtapa = { nivel?: unknown };
type IngredienteDaEtapa = { produtoId?: unknown; quantidade?: unknown; unidade?: unknown };
export type LinhaDaEstimativa = {
  dia: string;
  ordens: number;
  tempoProducaoMin: number;
  tempoEquipeMin: number;
  porNivel: { nivel: string; minutos: number }[];
  ingredientes: { produtoId: string; unidade: string; quantidade: number }[];
  custo: ValorDeCusto | null;
  semCusto: number;
};
/**
 * O que as ordens abertas (enviadas, ainda não prontas) vão pedir, por dia de entrega, de hoje em diante: o tempo de produção, o tempo de
 * equipe e por tipo de profissional (o nível de quem faz cada etapa), os ingredientes (o que falta das etapas não concluídas) e o custo.
 */
export function estimativas(ordens: OrdemProducao[], hoje: string, custoDe: CustoDaOrdem): LinhaDaEstimativa[] {
  const dias = new Map<string, OrdemProducao[]>();
  for (const o of ordens) {
    if (o.status === "cancelada" || D.situacaoOrdem(o) === "pronta" || o.dataEntrega < hoje) continue;
    dias.set(o.dataEntrega, [...(dias.get(o.dataEntrega) ?? []), o]);
  }
  return [...dias.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([dia, lista]) => {
      let producao = 0;
      let equipe = 0;
      const niveis = new Map<string, number>();
      const ingredientes = new Map<string, { produtoId: string; unidade: string; quantidade: number }>();
      const custo = acumulador();
      for (const o of lista) {
        for (const e of o.etapas.filter((x) => !x.fim)) {
          producao += e.tempo ?? 0;
          equipe += e.tempoEquipe ?? 0;
          // O nível de quem faz vem junto dos recursos da etapa (o mesmo em todos; o Mapa lê assim).
          const pessoa = ((e.recursos ?? []) as RecursoDaEtapa[]).find((r) => r.nivel);
          const nivel = pessoa ? String(pessoa.nivel) : "";
          niveis.set(nivel, (niveis.get(nivel) ?? 0) + (e.tempoEquipe ?? 0));
          for (const x of (e.ingredientes ?? []) as IngredienteDaEtapa[]) {
            if (!x.produtoId) continue;
            const unidade = String(x.unidade ?? "").toUpperCase();
            const chave = String(x.produtoId) + "|" + unidade;
            const atual = ingredientes.get(chave) ?? { produtoId: String(x.produtoId), unidade, quantidade: 0 };
            atual.quantidade += Number(x.quantidade) || 0;
            ingredientes.set(chave, atual);
          }
        }
        const c = custoDe(o);
        custo.add(c ? doCusto(c) : null);
      }
      return {
        dia,
        ordens: lista.length,
        tempoProducaoMin: D.arred(producao, 1),
        tempoEquipeMin: D.arred(equipe, 1),
        porNivel: [...niveis.entries()].filter(([, m]) => m > 0).map(([nivel, minutos]) => ({ nivel, minutos: D.arred(minutos, 1) })),
        ingredientes: [...ingredientes.values()].map((x) => ({ ...x, quantidade: D.arred(x.quantidade, 3) })),
        ...custo.get()
      };
    });
}

/* ---------- Por produto (o relatório de antes) ---------- */
export type LinhaDoProduto = { produtoId: string; pedido: number; produzido: number; real: number; sobra: number; descarte: number; desperdicio: number; vendas: number };
/** Pedido, produzido, abastecido, sobra, descarte e desperdício no período, para todos os produtos da produção (com zero). */
export function porProduto(
  pedidos: PedidoProducao[],
  ordens: OrdemProducao[],
  de: string,
  ate: string,
  produtosDaProducao: string[],
  vendas: (produtoId: string) => number
): LinhaDoProduto[] {
  const linhas = new Map(
    D.relatorio(pedidos as unknown as Parameters<typeof D.relatorio>[0], ordens as unknown as Parameters<typeof D.relatorio>[1], de, ate).map((l) => [l.produtoId, l as Omit<LinhaDoProduto, "vendas">])
  );
  for (const id of produtosDaProducao) if (!linhas.has(id)) linhas.set(id, { produtoId: id, pedido: 0, produzido: 0, real: 0, sobra: 0, descarte: 0, desperdicio: 0 });
  return [...linhas.values()].map((l) => ({ ...l, vendas: vendas(l.produtoId) }));
}
