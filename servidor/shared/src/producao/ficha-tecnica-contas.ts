import { calcularPrecoVenda } from "../produto/regras.ts";
import {
  COMPONENTE_EMBALAGEM,
  bensDaEtapa,
  donosDaEstrutura,
  gramasDoItem,
  itensDaEtapa,
  naOrdemDoDesenho,
  usosDaEtapa,
  vezesDoTempo,
  type EtapaFicha,
  type FichaTecnica,
  type ItemEstrutura,
  type ProdutoDaFicha,
  type RendimentoDoPedido,
  type TipoSubetapa,
  unidadeDaReceita,
} from "./ficha-tecnica-regras.ts";
import {
  NOMES_NIVEL_PROFISSIONAL,
  type NivelProfissional,
} from "./quem-executa.ts";
import type { OrigemDoCusto } from "./ficha-tecnica-marcas.ts";

/*
 * Ficha Técnica — as contas (Bloco C, C3, 11/12/2026; fórmulas do plano docs/ficha-produto/estrutura-e-processos.md, seção 5.2, aprovadas pelo
 * Zé em 11/12/2026). Regras puras: o servidor junta os números (custo dos produtos, salários, parâmetros, TACO) e chama estas funções.
 *  - Plano: por etapa, os itens escalados para a quantidade, os ciclos (capacidade da etapa; sem ela, o ciclo do equipamento principal) e os
 *    tempos: produção = tempo de um ciclo × ciclos; pessoa = produção × fração presa (com 1, parcial minutos presos ÷ tempo, sem 0) + apoio.
 *  - C1 ingredientes = Σ quantidade na unidade do estoque × custo da unidade; o item que é produto base custa o que a ficha padrão dele diz
 *    (custo total ÷ rende), descendo quantos níveis houver. C2 mão de obra = Σ minutos da pessoa × custo do minuto do NÍVEL
 *    mínimo da etapa (Bloco E3, pergunta 8: o maior salário vigente entre os cargos daquele nível; quem-executa.ts › salarioDoNivel). C3 energia =
 *    Σ tempo de produção ÷ 60 × consumo por hora × preço. C5 embalagem e limpeza das sub-etapas (P-99, pergunta 2; Zé, 22/12/2026) = Σ
 *    quantidade × vezes do modo da sub-etapa, na unidade do estoque × custo da unidade. C4 total = C1 + C2 + C3 + C5. Valor de venda = custo por unidade × (1 + margem), margem
 *    do produto ou a do grupo, arredondado para cima no passo da loja (calcularPrecoVenda). Por quilo = por unidade × 1000 ÷ gramas da unidade.
 *  - Nutrição: Σ gramas × valores por 100 g dos itens (sem a embalagem; a base pela ficha dela), por 100 g do produto pronto e por porção.
 */
type Ficha = Omit<FichaTecnica, "versao">;
const arred = (n: number, casas = 3) => {
  const f = 10 ** casas;
  return Math.round((n + Number.EPSILON) * f) / f;
};
const centavos = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;

/* ---------- Unidades ---------- */
const FATOR: Record<string, [string, number]> = {
  G: ["KG", 0.001],
  KG: ["KG", 1],
  ML: ["LT", 0.001],
  LT: ["LT", 1],
  L: ["LT", 1],
};
const base = (qtd: number, un: string): [number, string] => {
  const f = FATOR[un];
  return f ? [qtd * f[1], f[0]] : [qtd, un];
};
/** O que a conta precisa do produto para converter (o conteúdo de uma unidade e a transformação do receituário). */
export type ProdutoParaConverter = Pick<
  ProdutoDaFicha,
  "unidade" | "quantidadeIndividual" | "unidadeIndividual" | "pesoDrenado"
> & { transformacao?: { quantidade: number; unidade: string } | null };
/**
 * Quantidade da ficha na unidade do estoque do produto (ex.: 60 KG de farinha em saco de 25 KG = 2,4), a mesma conta do site antigo
 * (dominio.js › converter): a mesma unidade; kg↔g e l↔ml; ou o conteúdo de uma unidade do produto (quantidade individual ou a
 * transformação do receituário). Sem caminho de conversão, null.
 */
export function naUnidadeDoEstoque(
  qtd: number,
  unidade: string,
  p: ProdutoParaConverter | null | undefined,
): number | null {
  const r = naUnidadeBruta(qtd, unidade, p);
  // P-96 (recomendação, chamada de 11/12/2026): com peso drenado, a ficha pesa o que se aproveita (milho sem o líquido). Cada embalagem
  // rende o drenado, não o conteúdo: a quantidade do estoque cresce na razão conteúdo ÷ drenado (lata de 200 g que rende 130 g:
  // 130 g na ficha = 1 lata). Só vale para a ficha em peso ou volume (g, kg, ml, l); sem conteúdo ou com drenado inválido, fica como era.
  const drenado = Number(p?.pesoDrenado);
  const u = String(unidade || "").toUpperCase();
  if (
    r == null ||
    !p ||
    !(drenado > 0) ||
    !(Number(p.quantidadeIndividual) > 0)
  )
    return r;
  const [conteudo, b] = base(
    Number(p.quantidadeIndividual),
    String(p.unidadeIndividual || "").toUpperCase(),
  );
  const [, bFicha] = base(1, u);
  // O drenado é digitado em g (ou ml): vai para a mesma base do conteúdo (kg ou l).
  const [drenadoBase] = base(drenado, b === "LT" ? "ML" : "G");
  if (b !== bFicha || (b !== "KG" && b !== "LT") || !(drenadoBase < conteudo))
    return r;
  return arred((r * conteudo) / drenadoBase, 4);
}
function naUnidadeBruta(
  qtd: number,
  unidade: string,
  p: ProdutoParaConverter | null | undefined,
): number | null {
  if (!p || !(qtd >= 0)) return null;
  const uP = String(p.unidade || "").toUpperCase();
  const u = String(unidade || "").toUpperCase();
  if (u === uP) return arred(qtd, 4);
  const [q, b] = base(qtd, u);
  const fp = FATOR[uP];
  if (fp && fp[0] === b) return arred(q / fp[1], 4);
  const conteudos: [number, string][] = [];
  if (Number(p.quantidadeIndividual) > 0 && p.unidadeIndividual)
    conteudos.push(
      base(
        Number(p.quantidadeIndividual),
        String(p.unidadeIndividual).toUpperCase(),
      ),
    );
  if (p.transformacao && Number(p.transformacao.quantidade) > 0)
    conteudos.push(
      base(
        Number(p.transformacao.quantidade),
        String(p.transformacao.unidade || "").toUpperCase(),
      ),
    );
  const c = conteudos.find(([v, x]) => x === b && v > 0);
  return c ? arred(q / c[0], 4) : null;
}
/** As unidades da linha da estrutura, na ordem em que aparecem na tela. */
export const UNIDADES_DA_LINHA = ["KG", "G", "LT", "ML", "UN"] as const;
/**
 * Demanda de 21/12/2026, entrega 1 (Rodrigo, G2 13:00–17:31: "não existe litro de farinha"; Zé, 21/12: "fixa, sem escolher"): a unidade da
 * linha da estrutura é a da receita (ficha-tecnica-regras.ts › unidadeDaReceita): KG ou LT do que vem dentro da embalagem; UN só sem
 * conteúdo no cadastro (o ovo). Corrigida em 22/12: antes era a unidade do estoque, e o sal em pacote de 1 KG pedia UN.
 */
export const unidadeDoCadastro = unidadeDaReceita;
/** A unidade que a linha toma ao escolher o item: a da receita; sem ela, a que a linha já tinha. */
export const unidadeParaLinha = (
  atual: string,
  p: ProdutoParaConverter | null | undefined,
): string => unidadeDaReceita(p) ?? (String(atual || "").toUpperCase() || "KG");
/** Quantidade de uma unidade em outra do mesmo produto: kg↔g, l↔ml, ou passando pela unidade do estoque (UN de 1 KG = 1 KG). null = não dá. */
function emOutraUnidade(
  qtd: number,
  de: string,
  para: string,
  p: ProdutoParaConverter | null | undefined,
): number | null {
  const [q, b] = base(qtd, String(de || "").toUpperCase());
  const alvo = String(para || "").toUpperCase();
  if (b === alvo) return arred(q, 4);
  const noEstoque = naUnidadeBruta(qtd, de, p);
  if (noEstoque == null || !p) return null;
  const est = String(p.unidade || "").toUpperCase();
  const [qe, be] = base(noEstoque, est);
  if (be === alvo) return arred(qe, 4);
  if (est !== "UN") return null;
  const conteudos: [number, string][] = [];
  if (Number(p.quantidadeIndividual) > 0 && p.unidadeIndividual)
    conteudos.push(
      base(
        Number(p.quantidadeIndividual),
        String(p.unidadeIndividual).toUpperCase(),
      ),
    );
  if (p.transformacao && Number(p.transformacao.quantidade) > 0)
    conteudos.push(
      base(
        Number(p.transformacao.quantidade),
        String(p.transformacao.unidade || "").toUpperCase(),
      ),
    );
  const c = conteudos.find(([v, x]) => x === alvo && v > 0);
  return c ? arred(noEstoque * c[0], 4) : null;
}
/**
 * A linha salva antes com outra unidade (ex.: 15 G de fermento; ou 0,2 UN de sal em pacote de 1 KG) passa para a unidade da receita com a
 * quantidade convertida pela mesma conta do custo e da baixa (0,015 KG; 0,2 KG). null = não converte (o cadastro não sabe o peso): a pessoa
 * digita de novo.
 */
export function naUnidadeDoCadastro(
  x: Pick<ItemEstrutura, "quantidade" | "unidade">,
  p: ProdutoParaConverter | null | undefined,
): { quantidade: number; unidade: string } | null {
  const u = unidadeDaReceita(p);
  if (!u) return null;
  if (String(x.unidade || "").toUpperCase() === u)
    return { quantidade: x.quantidade, unidade: u };
  const q = emOutraUnidade(x.quantidade, x.unidade, u, p);
  return q == null ? null : { quantidade: q, unidade: u };
}
/* ---------- P-99, pergunta 1 (Zé, 22/12/2026): o rendimento da ficha é o pedido mínimo do Como se pede ---------- */
/**
 * O rendimento que o pedido mínimo dá. O mínimo está sempre em un ou kg do produto (a assadeira entra pelo que cabe nela), e o rendimento
 * conta na mesma unidade do pedido: no produto final, é o próprio mínimo. O produto base é usado e baixado na unidade do ESTOQUE (o custo dele
 * nas outras fichas é custo ÷ rende): o mínimo passa para ela pela conversão de sempre. null = sem mínimo ou sem conversão: digitado.
 */
export function rendimentoDoPedido(
  regra: { minimo: number | null; unidade: string } | null | undefined,
  p:
    | (ProdutoParaConverter & { base: boolean; soBase?: boolean })
    | null
    | undefined,
): RendimentoDoPedido | null {
  const minimo = Number(regra?.minimo);
  if (!regra || !p || !(minimo > 0)) return null;
  const direto = { quantidade: arred(minimo), unidade: regra.unidade };
  const est = String(p.unidade || "").toUpperCase();
  if (!p.base || !est || est === regra.unidade.toUpperCase()) return direto;
  // O produto final que também serve de base é pedido numa unidade e usado em outra: não dá para saber qual vale, a pessoa digita.
  if (!p.soBase) return null;
  const q = naUnidadeBruta(minimo, regra.unidade, p);
  return q != null && arred(q) > 0
    ? { quantidade: arred(q), unidade: est.toLowerCase() }
    : null;
}
/**
 * A receita passada para outro rendimento: as quantidades da estrutura e o peso final na mesma proporção (o custo dos ingredientes por unidade
 * não muda). Não mudam: o que é por unidade (peso cru, porção), as faixas de quantidade, a capacidade do ciclo, os tempos e a quantidade da
 * embalagem e da limpeza das sub-etapas (seguem o modo). arredondadas = as linhas em que as 4 casas da quantidade pesam mais de 1%.
 */
export function ajustarRendimento<
  F extends Pick<Ficha, "rende" | "pesoFinalKg" | "estrutura">,
>(f: F, rende: number): { ficha: F; arredondadas: string[] } {
  if (!(f.rende > 0) || !(rende > 0)) return { ficha: f, arredondadas: [] };
  const fator = rende / f.rende;
  const arredondadas: string[] = [];
  const estrutura = f.estrutura.map((x) => {
    if (!(x.quantidade > 0)) return x;
    const exata = x.quantidade * fator;
    const quantidade = Math.max(0.0001, arred(exata, 4));
    if (Math.abs(quantidade - exata) / exata > 0.01) arredondadas.push(x.id);
    return { ...x, quantidade };
  });
  const pesoFinalKg =
    f.pesoFinalKg == null ? null : arred(f.pesoFinalKg * fator);
  return { ficha: { ...f, rende, pesoFinalKg, estrutura }, arredondadas };
}
/* ---------- P-99, pergunta 2 (Zé, 22/12/2026): embalagem e material de limpeza das sub-etapas ---------- */
/** As unidades em que a pessoa diz a quantidade: a do estoque e as que convertem para ela; sem unidade no cadastro, todas. */
export function unidadesDoMaterial(
  p: ProdutoParaConverter | null | undefined,
): string[] {
  const u = String(p?.unidade || "").toUpperCase();
  const est = u === "L" ? "LT" : u;
  if (!est) return [...UNIDADES_DA_LINHA];
  return [
    ...new Set([
      est,
      ...UNIDADES_DA_LINHA.filter((x) => naUnidadeBruta(1000, x, p) != null),
    ]),
  ];
}
/** A unidade que o item toma ao entrar: a embalagem, a do estoque (1 saco); a limpeza, ML ou G quando o produto é medido (10 ML de álcool). */
export function unidadePadraoDoMaterial(
  tipo: TipoSubetapa,
  p: ProdutoParaConverter | null | undefined,
): string {
  if (!p?.unidade) return "UN";
  const lista = unidadesDoMaterial(p);
  if (tipo === "limpeza")
    return ["ML", "G"].find((u) => lista.includes(u)) ?? lista[0]!;
  return lista[0]!;
}
/**
 * O produto já está entre estas linhas da estrutura como Embalagem (pela marca ou pelo nome comum)? Então ele conta só lá. As linhas são as que
 * entram na conta: a que nenhuma etapa marca não tem custo na estrutura e não tira o da sub-etapa.
 */
export const embalagemNaEstrutura = (
  linhas: readonly Pick<
    ItemEstrutura,
    "componenteId" | "produtoId" | "ingredienteId"
  >[],
  produtoId: string,
  doIngrediente: (ingredienteId: string, produtoId: string) => boolean = () =>
    false,
): boolean =>
  linhas.some(
    (x) =>
      x.componenteId === COMPONENTE_EMBALAGEM &&
      (x.produtoId === produtoId ||
        Boolean(x.ingredienteId && doIngrediente(x.ingredienteId, produtoId))),
  );
/* ---------- Plano: ciclos e tempos ---------- */
export type CicloDoBem = {
  tipo?: string;
  unidade?: string;
  maximo?: number | null;
};
export type BemDaConta = {
  id: string;
  nome: string;
  energia?: string | null;
  consumoHora?: number | null;
  ciclos?: CicloDoBem[];
};
export type EtapaDoPlano = {
  etapa: EtapaFicha;
  /** Itens da estrutura que contam nesta etapa (cada item conta uma vez: na 1ª etapa que o marca; sem marca, na automática). */
  itens: (ItemEstrutura & { quantidadeEscalada: number })[];
  ciclos: number;
  producaoMin: number;
  pessoaMin: number;
  /** Demanda de 21/12, entrega 4: os minutos das sub-etapas com tarefa (organizar, higienizar, deslocar, conferir), já dentro do tempo de produção. */
  apoioMin: number;
  /** Cada uso de tempo: um por sub-etapa (o nível dela dá o custo da mão de obra; os bens dela, a energia). */
  usos: ReturnType<typeof usosDaEtapa>["usos"];
};
export type Plano = {
  quantidade: number;
  etapas: EtapaDoPlano[];
  producaoMin: number;
  pessoaMin: number;
  apoioMin: number;
  porAcompanhamento: Record<"com" | "sem" | "parcial", number>;
};

const naFaixa = (de: number | null, ate: number | null, q: number) =>
  (de == null || q >= de - 1e-9) && (ate == null || q <= ate + 1e-9);
/** Capacidade de um ciclo da etapa: a da própria etapa (para este produto); sem ela, o 1º ciclo em peso ou unidade do equipamento principal. */
function capacidade(
  e: EtapaFicha,
  bem: (id: string) => BemDaConta | null | undefined,
): { max: number; unidade: string } | null {
  if (
    e.capacidadeMax != null &&
    e.capacidadeMax > 0 &&
    e.capacidadeUnidade &&
    e.capacidadeUnidade !== "UTS"
  )
    return { max: e.capacidadeMax, unidade: e.capacidadeUnidade };
  const bens = bensDaEtapa(e);
  const principal = bens.find((b) => b.principal) ?? bens[0];
  const b = principal ? bem(principal.bemId) : null;
  const c = (b?.ciclos ?? []).find(
    (x) =>
      x.tipo === "discreto" &&
      ["KG", "G", "UN"].includes(String(x.unidade)) &&
      Number(x.maximo) > 0,
  );
  if (!c) return null;
  return c.unidade === "G"
    ? { max: Number(c.maximo) / 1000, unidade: "KG" }
    : { max: Number(c.maximo), unidade: String(c.unidade) };
}

/** O plano da ficha para uma quantidade (em unidades de pedido): só informa os ciclos, não arredonda o pedido (regra existente). */
export function planoDaFichaTecnica(
  f: Ficha,
  quantidade: number,
  ctx: {
    produto: (id: string) => ProdutoDaFicha | null | undefined;
    bem: (id: string) => BemDaConta | null | undefined;
  },
): Plano {
  const escala = f.rende > 0 ? quantidade / f.rende : 1;
  const dono = donosDaEstrutura(f.etapas);
  const etapas = f.etapas
    .filter((e) => naFaixa(e.faixaDe, e.faixaAte, quantidade))
    .map((e): EtapaDoPlano => {
      const itens = f.estrutura
        .filter((x) => dono.get(x.id) === e.id)
        .map((x) => ({
          ...x,
          quantidadeEscalada: arred(x.quantidade * escala, 4),
        }));
      const cap = capacidade(e, ctx.bem);
      let carga = 0;
      if (cap?.unidade === "UN") carga = quantidade;
      else if (cap) {
        // Peso (KG) ou volume (LT) dos itens da etapa (o que não converte não pesa).
        for (const x of itensDaEtapa(e)
          .map((id) => f.estrutura.find((y) => y.id === id))
          .filter((y): y is ItemEstrutura => Boolean(y))) {
          const g =
            cap.unidade === "KG"
              ? gramasDoItem(
                  { quantidade: x.quantidade * escala, unidade: x.unidade },
                  ctx.produto(x.produtoId),
                )
              : null;
          if (g != null) carga += g / 1000;
          else if (
            cap.unidade === "LT" &&
            FATOR[x.unidade.toUpperCase()]?.[0] === "LT"
          )
            carga += x.quantidade * escala * FATOR[x.unidade.toUpperCase()]![1];
        }
      }
      const ciclos =
        cap && carga > 0 ? Math.max(1, Math.ceil(carga / cap.max - 1e-9)) : 1;
      // Demanda de 21/12, entrega 4: um uso por sub-etapa, cada tempo pelo modo dele (fixo, por unidade da quantidade, por ciclo); as que
      // rodam juntas contam pelo maior. As tarefas (o 5S de antes) entram no tempo de produção, como no desenho.
      const t = usosDaEtapa(e, ciclos, quantidade);
      const producaoMin = arred(t.producaoMin, 2);
      const apoioMin = arred(
        t.usos.reduce((s, u) => s + (u.tarefas.length ? u.minutos : 0), 0),
        2,
      );
      const usos = t.usos.map((u) => ({
        ...u,
        minutos: arred(u.minutos, 2),
        presaMin: arred(u.presaMin, 2),
      }));
      return {
        etapa: e,
        itens,
        ciclos,
        producaoMin,
        apoioMin,
        usos,
        pessoaMin: arred(t.presaMin, 2),
      };
    });
  const soma = (fn: (x: EtapaDoPlano) => number) =>
    arred(
      etapas.reduce((s, x) => s + fn(x), 0),
      2,
    );
  return {
    quantidade,
    etapas,
    producaoMin: soma((x) => x.producaoMin),
    pessoaMin: soma((x) => x.pessoaMin),
    apoioMin: soma((x) => x.apoioMin),
    // Entrega 4: pelo acompanhamento de cada uso (equipamento ou a etapa).
    porAcompanhamento: {
      com: soma((x) =>
        x.usos.reduce(
          (s, u) => s + (u.acompanhamento === "com" ? u.minutos : 0),
          0,
        ),
      ),
      parcial: soma((x) =>
        x.usos.reduce(
          (s, u) => s + (u.acompanhamento === "parcial" ? u.minutos : 0),
          0,
        ),
      ),
      sem: soma((x) =>
        x.usos.reduce(
          (s, u) => s + (u.acompanhamento === "sem" ? u.minutos : 0),
          0,
        ),
      ),
    },
  };
}

/* ---------- Custo e valor de venda ---------- */
export type ContextoContas = {
  produto: (
    id: string,
  ) =>
    | (ProdutoDaFicha & {
        custoUnitario?: number | null;
        transformacao?: { quantidade: number; unidade: string } | null;
      })
    | null
    | undefined;
  bem: (id: string) => BemDaConta | null | undefined;
  /** A ficha padrão (ativa) de um produto base, para o custo e a nutrição subirem. */
  fichaPadrao: (produtoId: string) => Ficha | null | undefined;
  /**
   * R$ por minuto do nível (Bloco E3): o MAIOR salário vigente entre os cargos com esse nível × (1 + encargos) ÷ (horas por mês × 60);
   * null = nenhum cargo do nível com salário, ou falta horas por mês.
   */
  custoMinuto: (nivel: NivelProfissional) => number | null;
  /** Preço da energia por tipo (kWh, kg de gás); null = falta o preço. */
  precoEnergia: (tipo: string) => number | null;
  /** O produto é uma das marcas do nome comum? (a embalagem da estrutura pelo nome comum não conta de novo na sub-etapa) */
  doIngrediente?: (ingredienteId: string, produtoId: string) => boolean;
};
export type Custo = {
  quantidade: number;
  ingredientes: number;
  maoDeObra: number;
  energia: number;
  /** P-99, pergunta 2: a embalagem e o material de limpeza das sub-etapas. */
  materiais: number;
  total: number;
  unitario: number;
  faltas: string[];
  /** A ficha discriminada (chamada de 13/12/2026): o valor de cada linha da estrutura na quantidade (null = sem custo ou sem conversão). */
  itens: { itemId: string; valor: number | null }[];
  /** Cada item de embalagem e limpeza das sub-etapas: o valor (null = falta quantidade ou custo) ou naEstrutura (conta só lá). */
  itensDeMaterial: {
    subetapaId: string;
    produtoId: string;
    valor: number | null;
    naEstrutura: boolean;
  }[];
  /** P-97, entrega 5: o custo e os tempos de cada etapa (o resumo da ficha abre por etapa). */
  etapas: {
    etapaId: string;
    ciclos: number;
    producaoMin: number;
    pessoaMin: number;
    apoioMin: number;
    ingredientes: number;
    maoDeObra: number;
    energia: number;
    materiais: number;
    total: number;
  }[];
};

/** Custo da ficha para a quantidade (padrão: o que ela rende). `pilha` evita voltar a uma ficha já em conta (a base em ciclo não salva). */
export function custoDaFichaTecnica(
  f: Ficha,
  ctx: ContextoContas,
  quantidade: number = f.rende,
  pilha: Set<string> = new Set(),
): Custo {
  const plano = planoDaFichaTecnica(f, quantidade, ctx);
  const faltas = new Set<string>();
  let ingredientes = 0;
  let maoDeObra = 0;
  let energia = 0;
  let materiais = 0;
  const itensDeMaterial: Custo["itensDeMaterial"] = [];
  const naEstrutura = plano.etapas.flatMap((x) => x.itens);
  const porItem = new Map<string, number | null>();
  const proximo = new Set([...pilha, f.produtoId]);
  const porEtapa: Custo["etapas"] = [];
  // O custo de uma unidade do estoque: a base pela ficha padrão dela; o comprado pelo custo (a compra ou o cadastro). Um lugar só, para os
  // ingredientes e para a embalagem e a limpeza.
  const custoDaUnidade = (produtoId: string): number | null => {
    const p = ctx.produto(produtoId);
    if (p?.base) {
      const fb = pilha.has(produtoId) ? null : ctx.fichaPadrao(produtoId);
      if (fb && fb.rende > 0) {
        const cb = custoDaFichaTecnica(fb, ctx, fb.rende, proximo);
        cb.faltas.forEach((m) => faltas.add(m));
        return cb.total / fb.rende;
      }
      faltas.add("ficha técnica de " + (p.nome || "produto base"));
      return null;
    }
    return p && Number(p.custoUnitario) > 0 ? Number(p.custoUnitario) : null;
  };
  for (const et of plano.etapas) {
    const acumulado = { ingredientes, maoDeObra, energia, materiais };
    for (const x of et.itens) {
      const p = ctx.produto(x.produtoId);
      const q = naUnidadeDoEstoque(x.quantidadeEscalada, x.unidade, p);
      const unitario = custoDaUnidade(x.produtoId);
      if (q == null || unitario == null) {
        faltas.add("custo ou conversão de " + (p?.nome ?? "ingrediente"));
        porItem.set(x.id, null);
      } else {
        ingredientes += q * unitario;
        const antes = porItem.get(x.id);
        porItem.set(x.id, antes === null ? null : (antes ?? 0) + q * unitario);
      }
    }
    // Demanda de 21/12, entrega 4: a mão de obra de cada sub-etapa pelo nível dela.
    for (const u of et.usos) {
      if (!(u.presaMin > 0)) continue;
      const m = u.nivel ? ctx.custoMinuto(u.nivel) : null;
      if (m == null)
        faltas.add(
          u.nivel
            ? `salário de um cargo com o nível ${NOMES_NIVEL_PROFISSIONAL[u.nivel].toLocaleLowerCase("pt-BR")} ou horas por mês`
            : "nível profissional da sub-etapa",
        );
      else maoDeObra += u.presaMin * m;
    }
    // A energia de cada bem da sub-etapa pelos minutos dela (o forno assando, sem acompanhamento: só energia).
    const consumos = et.usos.flatMap((u) =>
      u.bemIds.map((bemId) => ({ bemId, minutos: u.minutos })),
    );
    for (const c of consumos) {
      const bem = ctx.bem(c.bemId);
      if (
        !bem?.energia ||
        bem.energia === "nenhuma" ||
        bem.energia === "solar" ||
        !(c.minutos > 0)
      )
        continue;
      const preco = ctx.precoEnergia(bem.energia);
      if (preco == null)
        faltas.add(bem.energia === "gas" ? "preço do gás" : "preço do kWh");
      else energia += (c.minutos / 60) * (Number(bem.consumoHora) || 0) * preco;
    }
    // P-99, pergunta 2: a embalagem e a limpeza, pela quantidade no modo da sub-etapa (fixo 1 vez, por unidade, por ciclo).
    for (const s of naOrdemDoDesenho(et.etapa.subetapas)) {
      if (s.tipo !== "embalagem" && s.tipo !== "limpeza") continue;
      const vezes = vezesDoTempo(s.tempoModo, et.ciclos, quantidade);
      for (const i of s.itens) {
        if (!i.produtoId) continue;
        const item = { subetapaId: s.id, produtoId: i.produtoId };
        if (embalagemNaEstrutura(naEstrutura, i.produtoId, ctx.doIngrediente)) {
          itensDeMaterial.push({ ...item, valor: null, naEstrutura: true });
          continue;
        }
        const p = ctx.produto(i.produtoId);
        const nome = p?.nome ?? "produto da sub-etapa";
        let valor: number | null = null;
        if (!(Number(i.quantidade) > 0)) faltas.add("quantidade de " + nome);
        else {
          const q = naUnidadeDoEstoque(
            arred(Number(i.quantidade) * vezes, 4),
            i.unidade ?? "",
            p,
          );
          const unitario = custoDaUnidade(i.produtoId);
          if (q == null || unitario == null)
            faltas.add("custo ou conversão de " + nome);
          else valor = q * unitario;
        }
        materiais += valor ?? 0;
        itensDeMaterial.push({
          ...item,
          valor: valor == null ? null : centavos(valor),
          naEstrutura: false,
        });
      }
    }
    // A parte da etapa é a diferença dos acumulados já arredondados: assim a soma das etapas fecha no centavo com o total da ficha.
    const parte = (depois: number, antes: number) =>
      centavos(centavos(depois) - centavos(antes));
    porEtapa.push({
      etapaId: et.etapa.id,
      ciclos: et.ciclos,
      producaoMin: et.producaoMin,
      pessoaMin: et.pessoaMin,
      apoioMin: et.apoioMin,
      ingredientes: parte(ingredientes, acumulado.ingredientes),
      maoDeObra: parte(maoDeObra, acumulado.maoDeObra),
      energia: parte(energia, acumulado.energia),
      materiais: parte(materiais, acumulado.materiais),
      total: parte(
        ingredientes + maoDeObra + energia + materiais,
        acumulado.ingredientes +
          acumulado.maoDeObra +
          acumulado.energia +
          acumulado.materiais,
      ),
    });
  }
  const total = centavos(ingredientes + maoDeObra + energia + materiais);
  return {
    quantidade,
    ingredientes: centavos(ingredientes),
    maoDeObra: centavos(maoDeObra),
    energia: centavos(energia),
    materiais: centavos(materiais),
    total,
    unitario: quantidade > 0 ? centavos(total / quantidade) : 0,
    faltas: [...faltas],
    etapas: porEtapa,
    itensDeMaterial,
    itens: f.estrutura.map((x) => {
      const v = porItem.get(x.id);
      return { itemId: x.id, valor: v == null ? null : centavos(v) };
    }),
  };
}

/** Gramas de uma unidade de pedido: o peso final ÷ o que rende; sem o peso final, o peso por unidade. */
export function gramasDaUnidade(
  f: Pick<Ficha, "pesoFinalKg" | "rende" | "pesoUnitarioG">,
): number | null {
  if (f.pesoFinalKg != null && f.pesoFinalKg > 0 && f.rende > 0)
    return (f.pesoFinalKg * 1000) / f.rende;
  return f.pesoUnitarioG != null && f.pesoUnitarioG > 0
    ? f.pesoUnitarioG
    : null;
}
/** Por quilo (regra de 3 pela gramatura). */
export const porQuilo = (valorUnidade: number, gramas: number | null) =>
  gramas && gramas > 0 ? centavos((valorUnidade * 1000) / gramas) : null;

/** Valor de venda sugerido = custo por unidade × (1 + margem do produto, ou a do grupo), para cima no passo da loja. null sem margem nenhuma. */
export function valorDeVenda(
  custoUnitario: number,
  margemProduto: number | null,
  margemGrupo: number | null,
  passoCentavos: number,
): number | null {
  if (!(custoUnitario > 0) || (margemProduto == null && margemGrupo == null))
    return null;
  return calcularPrecoVenda({
    auto: true,
    custo: custoUnitario,
    quantidadeCaixa: 1,
    margem: margemProduto,
    margemGrupo: margemGrupo ?? 0,
    passoCentavos,
  });
}

/* ---------- Nutrição (estimativa, só consulta) ---------- */
export type Nutricao = {
  por100g: Record<string, number> | null;
  totalG: number;
  faltas: string[];
};
/**
 * Por 100 g do produto pronto: soma dos valores (por 100 g) de cada item pelo peso dele, sem a embalagem; a base entra pela nutrição da
 * ficha padrão dela. Divide pelo peso final (já com a perda de cocção) ou, sem ele, pela soma dos itens. valoresDe(id) = valores por 100 g.
 */
export function nutricaoDaFichaTecnica(
  f: Ficha,
  ctx: {
    produto: ContextoContas["produto"];
    fichaPadrao: ContextoContas["fichaPadrao"];
    valoresDe: (produtoId: string) => Record<string, number | null> | null;
  },
  pilha: Set<string> = new Set(),
): Nutricao {
  const soma: Record<string, number> = {};
  const faltas = new Set<string>();
  let totalG = 0;
  const proximo = new Set([...pilha, f.produtoId]);
  for (const x of f.estrutura) {
    if (x.componenteId === COMPONENTE_EMBALAGEM) continue;
    const p = ctx.produto(x.produtoId);
    const g = gramasDoItem(x, p);
    if (g == null) {
      faltas.add("peso de " + (p?.nome ?? "item"));
      continue;
    }
    totalG += g;
    let valores: Record<string, number | null> | null = null;
    if (p?.base && !pilha.has(x.produtoId)) {
      const fb = ctx.fichaPadrao(x.produtoId);
      const nb = fb ? nutricaoDaFichaTecnica(fb, ctx, proximo) : null;
      nb?.faltas.forEach((m) => faltas.add(m));
      valores = nb?.por100g ?? null;
    } else valores = ctx.valoresDe(x.produtoId);
    if (!valores) {
      faltas.add(p?.nome ?? "item");
      continue;
    }
    for (const [k, v] of Object.entries(valores))
      if (typeof v === "number" && Number.isFinite(v))
        soma[k] = (soma[k] ?? 0) + (v * g) / 100;
  }
  const finalG =
    f.pesoFinalKg != null && f.pesoFinalKg > 0 ? f.pesoFinalKg * 1000 : totalG;
  const por100g =
    finalG > 0 && Object.keys(soma).length
      ? Object.fromEntries(
          Object.entries(soma).map(([k, v]) => [
            k,
            arred((v * 100) / finalG, 2),
          ]),
        )
      : null;
  return { por100g, totalG: arred(totalG, 1), faltas: [...faltas] };
}

/* ---------- O que a rota /produto/:id/tempos devolve (horário limite por leitura reversa, RN10) ---------- */
export type TemposDoProduto = {
  /** A ficha padrão do produto (a ativa marcada como padrão, ou a primeira ativa); null = o produto ainda não tem ficha técnica. */
  fichaId: string | null;
  fichaNome: string | null;
  /** Tempo de produção (minutos, o mesmo "Tempo de produção" da Ficha Técnica) de cada quantidade; null = a ficha não tem tempo. */
  tempos: { quantidade: number; producaoMin: number | null }[];
};

/* ---------- O que a rota /contas devolve (a tela mostra) ---------- */
export type ContasDaFicha = {
  quantidade: number;
  custo: Custo;
  custoQuilo: number | null;
  valorVenda: number | null;
  valorVendaQuilo: number | null;
  gramasUnidade: number | null;
  tempos: {
    producaoMin: number;
    pessoaMin: number;
    apoioMin: number;
    porAcompanhamento: Plano["porAcompanhamento"];
    ciclos: { etapaId: string; ciclos: number }[];
  };
  nutricao: {
    por100g: Record<string, number> | null;
    porPorcao: Record<string, number> | null;
    porcaoG: number | null;
    faltas: string[];
  };
  /** A capacidade gravada na etapa é diferente do ciclo atual do equipamento (o Patrimônio mudou depois: A6). */
  avisos: string[];
  /**
   * P-97, entrega 1: a marca que valeu em cada linha com nome comum e de onde veio o custo (compra recente, compra antiga, cadastro). O preço
   * por quilo (litro, unidade) e a data só vêm quando o custo saiu de compra ou do cadastro da marca escolhida.
   */
  marcas: {
    itemId: string;
    produtoId: string;
    origem: OrigemDoCusto;
    precoBase: number | null;
    unidadeBase: string | null;
    compraEm: string | null;
  }[];
};

/** Avisos da capacidade (A6): a etapa guarda a capacidade deste produto; se o ciclo do equipamento principal mudou, a pessoa confere. */
export function avisosDeCapacidade(
  f: Ficha,
  bem: (id: string) => BemDaConta | null | undefined,
): string[] {
  const avisos: string[] = [];
  f.etapas.forEach((e, i) => {
    if (
      e.capacidadeMax == null ||
      !e.capacidadeUnidade ||
      e.capacidadeUnidade === "UTS"
    )
      return;
    const bens = bensDaEtapa(e);
    const principal = bens.find((b) => b.principal) ?? bens[0];
    const b = principal ? bem(principal.bemId) : null;
    const c = (b?.ciclos ?? []).find(
      (x) =>
        x.tipo === "discreto" &&
        Number(x.maximo) > 0 &&
        (x.unidade === e.capacidadeUnidade ||
          (x.unidade === "G" && e.capacidadeUnidade === "KG")),
    );
    if (!b || !c) return;
    const max = c.unidade === "G" ? Number(c.maximo) / 1000 : Number(c.maximo);
    if (Math.abs(max - e.capacidadeMax) > 1e-9)
      avisos.push(
        `${i + 1}ª etapa: a capacidade gravada (${e.capacidadeMax} ${e.capacidadeUnidade.toLowerCase()}) é diferente do ciclo de ${b.nome} (${max} ${e.capacidadeUnidade.toLowerCase()}). Confira: o equipamento mudou no Patrimônio?`,
      );
  });
  return avisos;
}
