import { lowStock, minimumOf, totals, type Estado, type Totais } from "@cicluz/shared/dp/uniformes-saldo.ts";
import { ehEpi, situacaoDoCa, type Ca } from "@cicluz/shared/dp/uniformes-epi.ts";
import { dobrar } from "../../site/formato.ts";

// Regras de tela do Estoque › DES - Uniformes (pedido do Marco, 10/12/2026: "mais rica, profissional"). O saldo é o do shared
// (totals, a mesma fórmula do servidor e da tela antiga); aqui só o resumo em números e os filtros. O valor em estoque é só leitura:
// saldo positivo × custo (ou × venda) de cada peça, em centavos; peça sem o valor fica fora da conta e é contada à parte. Nenhuma
// fórmula de desconto ou de venda muda.

export type PecaDoEstoque = { id: string; name: string; category: string; family: string; active?: boolean };
export type EstoqueDaPeca = {
  initial?: number | null;
  price?: number | null;
  cost?: number | null;
  minimo?: number | null;
  ca?: Ca | null;
};
export type DadosDoEstoque = Pick<Estado, "movements" | "purchases"> & {
  stock: Record<string, EstoqueDaPeca | undefined>;
};

export type Mostrar = "" | "baixo" | "sem_saldo" | "sem_custo" | "sem_venda" | "nao_configurada" | "ca";
export const MOSTRAR: [Mostrar, string][] = [
  ["", "Todas as peças"],
  ["baixo", "Só com estoque baixo"],
  ["sem_saldo", "Só sem saldo"],
  ["sem_custo", "Só sem custo"],
  ["sem_venda", "Só sem valor de venda"],
  ["nao_configurada", "Só sem estoque inicial"],
  ["ca", "Só EPI com CA a conferir"],
];

const inteiro = (v: unknown): v is number => Number.isInteger(v) && (v as number) > 0;

export type LinhaDoEstoque = {
  peca: PecaDoEstoque;
  t: Totais;
  custo: number | null;
  venda: number | null;
  /** Saldo positivo × custo, em centavos (null sem custo ou sem saldo). */
  valorCusto: number | null;
  /** EPI com CA vencido, vencendo ou sem CA. */
  caAConferir: boolean;
  /** Estoque mínimo da peça (null = sem mínimo) e se o saldo chegou nele ou ficou abaixo (lowStock, do shared). */
  minimo: number | null;
  baixo: boolean;
};

export function linhasDoEstoque(pecas: PecaDoEstoque[], dados: DadosDoEstoque, hoje: string): LinhaDoEstoque[] {
  const t = totals(
    dados as Estado,
    pecas.map((p) => p.id),
  );
  return pecas.map((peca) => {
    const s = dados.stock[peca.id] || {};
    const custo = inteiro(s.cost) ? s.cost : null;
    const venda = inteiro(s.price) ? s.price : null;
    const x = t[peca.id]!;
    const minimo = minimumOf(dados.stock as Estado["stock"], peca.id);
    return {
      peca,
      t: x,
      custo,
      venda,
      valorCusto: custo !== null && x.balance > 0 ? x.balance * custo : null,
      caAConferir: ehEpi(peca.category) && situacaoDoCa(s.ca ?? null, hoje) !== "valido",
      minimo,
      baixo: lowStock(x, minimo),
    };
  });
}

export type ResumoDoEstoque = {
  pecas: number;
  configuradas: number;
  saldo: number;
  valorCusto: number;
  valorVenda: number;
  /** Peças com saldo positivo e sem o valor: ficam fora da conta do valor em estoque. */
  saldoSemCusto: number;
  saldoSemVenda: number;
  /** Peças com estoque mínimo e o saldo igual ou abaixo dele; comMinimo = quantas têm o mínimo informado. */
  estoqueBaixo: LinhaDoEstoque[];
  comMinimo: number;
  semSaldo: LinhaDoEstoque[];
  semCusto: LinhaDoEstoque[];
  semVenda: LinhaDoEstoque[];
  caAConferir: LinhaDoEstoque[];
};

/** O resumo conta as peças ativas e as inativas que ainda têm saldo (as outras não pedem nada). */
const conta = (l: LinhaDoEstoque) => l.peca.active !== false || l.t.balance !== 0;
/** Peça em uso: tem estoque inicial configurado ou saldo. Só ela pede custo e valor de venda (o resto do catálogo ainda não foi
 * usado, e contá-la deixaria o alerta sempre aceso). */
const emUso = (l: LinhaDoEstoque) => l.t.configured || l.t.balance !== 0;

export function resumoDoEstoque(linhas: LinhaDoEstoque[]): ResumoDoEstoque {
  const vivas = linhas.filter(conta);
  const r: ResumoDoEstoque = {
    pecas: vivas.length,
    configuradas: vivas.filter((l) => l.t.configured).length,
    saldo: 0,
    valorCusto: 0,
    valorVenda: 0,
    saldoSemCusto: 0,
    saldoSemVenda: 0,
    estoqueBaixo: vivas.filter((l) => l.baixo),
    comMinimo: vivas.filter((l) => l.minimo !== null).length,
    semSaldo: vivas.filter((l) => l.t.configured && l.t.balance <= 0),
    semCusto: vivas.filter((l) => emUso(l) && l.custo === null),
    semVenda: vivas.filter((l) => emUso(l) && l.venda === null),
    caAConferir: vivas.filter((l) => l.caAConferir),
  };
  for (const l of vivas) {
    r.saldo += l.t.balance;
    if (l.t.balance <= 0) continue;
    if (l.custo === null) r.saldoSemCusto += 1;
    else r.valorCusto += l.t.balance * l.custo;
    if (l.venda === null) r.saldoSemVenda += 1;
    else r.valorVenda += l.t.balance * l.venda;
  }
  return r;
}

export type FiltroDoEstoque = { busca: string; grupo: string; mostrar: Mostrar };

export function filtrarEstoque(linhas: LinhaDoEstoque[], f: FiltroDoEstoque) {
  const q = dobrar(f.busca.trim());
  return linhas.filter((l) => {
    if (q && !dobrar(l.peca.name).includes(q)) return false;
    if (f.grupo && l.peca.family !== f.grupo) return false;
    if (f.mostrar === "baixo") return l.baixo;
    if (f.mostrar === "sem_saldo") return l.t.configured && l.t.balance <= 0;
    if (f.mostrar === "sem_custo") return emUso(l) && l.custo === null;
    if (f.mostrar === "sem_venda") return emUso(l) && l.venda === null;
    if (f.mostrar === "nao_configurada") return !l.t.configured;
    if (f.mostrar === "ca") return l.caAConferir;
    return true;
  });
}

/** Os grupos de peça na ordem em que aparecem no cadastro. */
export const gruposDasPecas = (pecas: PecaDoEstoque[]) => [...new Set(pecas.map((p) => p.family))];
