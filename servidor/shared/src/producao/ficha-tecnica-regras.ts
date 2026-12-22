import {
  processoDaEtapa,
  type ProcessoCatalogo,
} from "../patrimonio-dominio.ts";
import {
  NIVEIS_PROFISSIONAIS,
  NOMES_NIVEL_PROFISSIONAL,
  quemPodeExecutar,
  type CargoParaEtapa,
  type NivelProfissional,
} from "./quem-executa.ts";
import type { MarcaEscolhida } from "./ficha-tecnica-marcas.ts";

/*
 * Ficha Técnica (Bloco C do plano docs/ficha-produto/estrutura-e-processos.md = entrega 6 da migração React; 0072, SQL aprovado pelo Zé
 * em 11/12/2026). Fonte única das regras: o servidor confere com elas e a tela React usa as mesmas.
 *  - Estrutura = o que o produto é feito de: componente (ingrediente, massa, recheio, cobertura, embalagem…) + produto + quantidade.
 *  - Etapas = o que se faz com ele, cada uma com o bloco do PDF (seção 5). Pré-pesagem e "separar as bases" são automáticas (seção 4.2).
 *  - tempoMin é POR CICLO (P-80, resposta 1): o nº de ciclos sai da quantidade e da capacidade.
 */

/* ---------- Listas ---------- */
export const COMPONENTE_INGREDIENTE = "comp-ingrediente";
export const COMPONENTE_MASSA = "comp-massa";
export const COMPONENTE_RECHEIO = "comp-recheio";
export const COMPONENTE_COBERTURA = "comp-cobertura";
export const COMPONENTE_EMBALAGEM = "comp-embalagem";
/** Carga inicial dos componentes (a mesma da migration 0072), na ordem da tela. */
export const COMPONENTES_INICIAIS: readonly (readonly [
  id: string,
  nome: string,
])[] = [
  [COMPONENTE_INGREDIENTE, "Ingrediente"],
  [COMPONENTE_MASSA, "Massa"],
  [COMPONENTE_RECHEIO, "Recheio"],
  [COMPONENTE_COBERTURA, "Cobertura"],
  [COMPONENTE_EMBALAGEM, "Embalagem"],
];
/** PDF 2.1: massa, recheio e cobertura são sempre um produto base (com ficha própria). */
export const COMPONENTES_SO_BASE: readonly string[] = [
  COMPONENTE_MASSA,
  COMPONENTE_RECHEIO,
  COMPONENTE_COBERTURA,
];

export const ACOMPANHAMENTOS_ETAPA = ["com", "sem", "parcial"] as const;
export type AcompanhamentoEtapa = (typeof ACOMPANHAMENTOS_ETAPA)[number];
export const NOMES_ACOMPANHAMENTO: Record<AcompanhamentoEtapa, string> = {
  com: "Com acompanhamento (a pessoa fica a etapa toda)",
  sem: "Sem acompanhamento (o equipamento trabalha sozinho)",
  parcial: "Parcial (a pessoa atua no início ou no fim)",
};
/** Os 5 níveis de hoje (a troca para 3 espera a pergunta 7 do plano). */
// Fonte única com o nível do cargo (Bloco E): a escala e os nomes moram em quem-executa.ts.
export const NIVEIS_ETAPA = NIVEIS_PROFISSIONAIS;
export type NivelEtapa = NivelProfissional;
export const NOMES_NIVEL = NOMES_NIVEL_PROFISSIONAL;
/*
 * Demanda de 21/12/2026, entrega 4 (0091; Zé aprovou o plano em 21/12, P-99), no desenho do Rodrigo (folha 1): cada etapa tem sub-etapas,
 * nesta ordem: 1 Patrimônio (equipamentos, utensílios, mobiliário), 2 Embalagem, 3 Material de limpeza, 4 Ingredientes. Cada uma tem o
 * nível profissional, os itens, a tarefa (organizar, higienizar, deslocar, conferir; uma ou mais), o tempo nos 3 modos e o acompanhamento.
 * Elas substituem o 5S (os sensos saíram: Organização virou Organizar, Higiene virou Higienizar), os bens e os ingredientes da etapa e o
 * tempo da própria etapa. O tempo da máquina trabalhando sozinha (o forno assando) é uma sub-etapa Patrimônio "sem acompanhamento".
 */
export const TIPOS_SUBETAPA = [
  "patrimonio",
  "embalagem",
  "limpeza",
  "ingredientes",
] as const;
export type TipoSubetapa = (typeof TIPOS_SUBETAPA)[number];
export const NOMES_TIPO_SUBETAPA: Record<TipoSubetapa, string> = {
  patrimonio: "Patrimônio",
  embalagem: "Embalagem",
  limpeza: "Material de limpeza",
  ingredientes: "Ingredientes",
};
export const TAREFAS_SUBETAPA = [
  "organizar",
  "higienizar",
  "deslocar",
  "conferir",
] as const;
export type TarefaSubetapa = (typeof TAREFAS_SUBETAPA)[number];
export const NOMES_TAREFA: Record<TarefaSubetapa, string> = {
  organizar: "Organizar",
  higienizar: "Higienizar",
  deslocar: "Deslocar",
  conferir: "Conferir",
};
export const UNIDADES_CAPACIDADE = ["KG", "LT", "UN", "UTS"] as const;
export const AUTOMATICAS = ["pre_pesagem", "separar_bases"] as const;
export type Automatica = (typeof AUTOMATICAS)[number];
/** O processo do catálogo (ids fixos da carga inicial, Bloco A) de cada etapa automática. */
export const PROCESSO_DA_AUTOMATICA: Record<Automatica, string> = {
  pre_pesagem: "proc-pre-pesar",
  separar_bases: "proc-separar-bases",
};

/* ---------- Tipos ---------- */
export type ItemEstrutura = {
  id: string;
  componenteId: string;
  /** A marca (MER - Produtos). Na linha com ingrediente é a marca de referência: a que vale no custo é a escolhida pela compra (comMarcas). */
  produtoId: string;
  quantidade: number;
  unidade: string;
  /** P-96: como entra (peneirada, pomada…). */
  corte?: string | null;
  /** P-97, entrega 1: o nome comum (o ingrediente da TACO) do insumo comprado; null = produto base (ou marca ainda sem nome comum). */
  ingredienteId?: string | null;
};
/*
 * Demanda de 21/12/2026, entrega 3 (0089; Zé aprovou em 21/12): o tempo em 3 modos, os mesmos no equipamento e na etapa (o "independente"
 * de antes é o fixo). Fixo = uma vez; por unidade = vezes a quantidade pedida (na unidade do produto: modelar um pão, 0:00:10); por ciclo =
 * vezes os ciclos (a capacidade de X até Y por ciclo).
 */
export const MODOS_TEMPO = ["fixo", "por_unidade", "por_ciclo"] as const;
export type ModoTempo = (typeof MODOS_TEMPO)[number];
export const NOMES_MODO_TEMPO: Record<
  ModoTempo,
  { titulo: string; detalhe: string }
> = {
  fixo: { titulo: "Fixo", detalhe: "Independente da quantidade pedida" },
  por_unidade: {
    titulo: "Por unidade",
    detalhe: "Multiplica pela quantidade pedida",
  },
  por_ciclo: {
    titulo: "Por ciclo",
    detalhe: "A cada tantas unidades (de X até Y)",
  },
};
/** Quantas vezes o tempo conta: fixo 1; por unidade a quantidade pedida; por ciclo os ciclos (no mínimo 1). */
export function vezesDoTempo(
  modo: ModoTempo | null | undefined,
  ciclos: number,
  quantidade: number,
): number {
  if (modo === "fixo") return 1;
  if (modo === "por_unidade") return Math.max(0, Number(quantidade) || 0);
  return Math.max(1, ciclos);
}
/**
 * Um item da sub-etapa: um bem do Patrimônio (Patrimônio), um produto (Embalagem e Material de limpeza; com a quantidade, entra no custo:
 * P-99, pergunta 2) ou uma linha da estrutura (Ingredientes: só marca, pergunta 3). principal = o equipamento que dá a capacidade do ciclo da etapa.
 */
export type ItemSubetapa = {
  bemId: string | null;
  produtoId: string | null;
  estruturaId: string | null;
  quantidade: number | null;
  unidade: string | null;
  principal: boolean;
};
export type Subetapa = {
  id: string;
  tipo: TipoSubetapa;
  nivel: NivelEtapa | null;
  tarefas: TarefaSubetapa[];
  /** Minutos (com segundos: 4 casas), no modo de MODOS_TEMPO. */
  tempoMin: number;
  tempoModo: ModoTempo;
  acompanhamento: AcompanhamentoEtapa;
  /** No parcial, os minutos em que a pessoa fica presa (≤ o tempo). */
  minutosPresos: number | null;
  /** Roda ao mesmo tempo que a sub-etapa anterior (dois equipamentos juntos): a etapa conta o maior. */
  juntoAnterior: boolean;
  /** O que quem cadastra quer acrescentar (o passo a passo é montado pelo sistema: entrega 5). */
  observacao: string | null;
  itens: ItemSubetapa[];
};
export const subetapaVazia = (id: string, tipo: TipoSubetapa): Subetapa => ({
  id,
  tipo,
  nivel: null,
  tarefas: [],
  tempoMin: 0,
  tempoModo: "fixo",
  acompanhamento: "com",
  minutosPresos: null,
  juntoAnterior: false,
  observacao: null,
  itens: [],
});
export const itemVazio = (): ItemSubetapa => ({
  bemId: null,
  produtoId: null,
  estruturaId: null,
  quantidade: null,
  unidade: null,
  principal: false,
});
/** As sub-etapas na ordem do desenho (Patrimônio, Embalagem, Limpeza, Ingredientes); dentro do tipo, a ordem em que foram postas. */
export const naOrdemDoDesenho = <S extends Pick<Subetapa, "tipo">>(
  lista: readonly S[],
): S[] =>
  lista
    .map((s, i) => [s, i] as const)
    .sort(
      (a, b) =>
        TIPOS_SUBETAPA.indexOf(a[0].tipo) - TIPOS_SUBETAPA.indexOf(b[0].tipo) ||
        a[1] - b[1],
    )
    .map(([s]) => s);
/** Os ingredientes (linhas da estrutura) que a etapa marca, pelas sub-etapas Ingredientes. */
export const itensDaEtapa = (e: Pick<EtapaFicha, "subetapas">): string[] => [
  ...new Set(
    e.subetapas
      .filter((s) => s.tipo === "ingredientes")
      .flatMap((s) =>
        s.itens
          .map((i) => i.estruturaId)
          .filter((x): x is string => Boolean(x)),
      ),
  ),
];
/** Os bens do Patrimônio da etapa (das sub-etapas Patrimônio, sem repetir), com o principal. */
export function bensDaEtapa(
  e: Pick<EtapaFicha, "subetapas">,
): { bemId: string; principal: boolean }[] {
  const m = new Map<string, boolean>();
  for (const s of e.subetapas)
    for (const i of s.itens)
      if (i.bemId) m.set(i.bemId, Boolean(m.get(i.bemId)) || i.principal);
  return [...m].map(([bemId, principal]) => ({ bemId, principal }));
}
/**
 * Demanda de 21/12, entrega 3: algum tempo da etapa conta por ciclo? Só então a capacidade por ciclo (de X até Y) muda a conta. Desde 22/12
 * (P-99, pergunta 2) a quantidade da embalagem e do material de limpeza também segue o modo da sub-etapa.
 */
export const temTempoPorCiclo = (e: Pick<EtapaFicha, "subetapas">): boolean =>
  e.subetapas.some(
    (s) =>
      s.tempoModo === "por_ciclo" &&
      (s.tempoMin > 0 ||
        s.itens.some((i) => i.produtoId && Number(i.quantidade) > 0)),
  );
export type CargoDaEtapa = { cargoKey: string; cargoNome: string };
export type EtapaFicha = {
  id: string;
  automatica: Automatica | null;
  processoId: string | null;
  processoAntigo: string | null;
  /** Componente que a etapa trabalha; null = o produto montado. */
  alvoComponenteId: string | null;
  localId: string | null;
  instrucao: string;
  faixaDe: number | null;
  faixaAte: number | null;
  gargalo: boolean;
  capacidadeMin: number | null;
  capacidadeMax: number | null;
  capacidadeUnidade: (typeof UNIDADES_CAPACIDADE)[number] | null;
  /** O cargo de antes (só guardado: quem faz sai do nível de cada sub-etapa). */
  cargoKey: string | null;
  cargoNome: string | null;
  cargosAlternativos: CargoDaEtapa[];
  /** Demanda de 21/12, entrega 4: as sub-etapas (o tempo, o nível, os bens e os ingredientes da etapa moram nelas). */
  subetapas: Subetapa[];
};
export type FichaTecnica = {
  id: string;
  produtoId: string;
  nome: string;
  padrao: boolean;
  ativa: boolean;
  /** Quantas unidades de pedido a ficha rende (a "quantidade-base" de antes: a estrutura é para ela). */
  rende: number;
  producaoDe: number | null;
  producaoAte: number | null;
  pesoFinalKg: number | null;
  pesoUnitarioG: number | null;
  porcaoG: number | null;
  estrutura: ItemEstrutura[];
  etapas: EtapaFicha[];
  versao: number;
};
export type Componente = {
  id: string;
  nome: string;
  ordem: number;
  ativo: boolean;
};
/**
 * P-99, pergunta 1 (Zé, 22/12/2026): o rendimento da ficha é o pedido mínimo do Como se pede. A quantidade já está na unidade em que o
 * rendimento conta (contas › rendimentoDoPedido); a unidade é só para mostrar.
 */
export type RendimentoDoPedido = { quantidade: number; unidade: string };
export const mesmoRendimento = (a: number, b: number) => Math.abs(a - b) < 5e-4;
export type FichasTecnicasResposta = {
  fichas: FichaTecnica[];
  componentes: Componente[];
  podeEditar: boolean;
  /** Bloco E2: os cargos ligados a cada produto fabricado (posto no setor responsável ou nos lugares dele), com o nível de cada um. */
  cargosPorProduto: Record<string, CargoParaEtapa[]>;
  /** P-97, entrega 1: a marca de cada nome comum usado nas fichas (a da compra recente mais barata), por id do ingrediente. */
  marcas: Record<string, MarcaEscolhida>;
  /** P-99, pergunta 1: o rendimento de cada produto com pedido mínimo; sem o produto aqui, o rendimento é digitado. */
  rendimentos: Record<string, RendimentoDoPedido>;
  /** Os nomes comuns (ingredientes) para a estrutura: nome (o da TACO), marcas e se está ativo. */
  ingredientes: {
    id: string;
    nome: string;
    ativo: boolean;
    produtoIds: string[];
    tacoCodigo: number | null;
    tbcaCodigo: string | null;
  }[];
};
/** O que a tela manda para criar ou editar (o esquema Zod do mesmo formato fica em ficha-tecnica-esquemas.ts). */
export type FichaTecnicaEntrada = Omit<FichaTecnica, "id" | "versao">;
export type ComponenteEntrada = { nome: string; ativo: boolean };

/* ---------- Etapas automáticas (PDF 4.2) ---------- */
/** O que a regra precisa saber de cada produto da estrutura. */
export type ProdutoDaFicha = {
  id: string;
  nome: string;
  base: boolean;
  unidade?: string | null;
  quantidadeIndividual?: number | null;
  unidadeIndividual?: string | null;
  /** P-92: peso de cada unidade (g) do ingrediente vendido por unidade (ovo = 50). */ pesoUnidadeG?:
    number | null;
  /** P-96: peso drenado de cada embalagem (G ou ML), menor que o conteúdo. */ pesoDrenado?:
    number | null;
  /** P-96: densidade (g por ml) do líquido; vazio = 1 (como a água). */ densidade?:
    number | null;
  /** Base: quanto vem em cada unidade guardada (massa em UN de 1,5 KG). */ transformacao?: {
    quantidade: number;
    unidade: string;
  } | null;
};

/**
 * A unidade da linha da estrutura (demanda de 21/12/2026, entrega 1; Zé: "fixa, sem escolher"; corrigida em 22/12: o sal comprado em
 * pacote de 1 KG pedia UN). A receita pesa ou mede o que vem dentro da embalagem:
 * - estoque em KG ou LT ("L" do cadastro antigo é o litro): essa;
 * - estoque em UN com o conteúdo no cadastro (quantidade individual ou a transformação do receituário): KG se o conteúdo é peso (G ou KG),
 *   LT se é volume (ML ou LT). Ex.: sal em pacote de 1 KG = KG; KitKat de 41,5 G = KG; leite em caixa de 1 L = LT;
 * - estoque em UN sem conteúdo (o ovo): UN;
 * - sem unidade no cadastro: null (a linha escolhe, até o cadastro ser completado).
 */
export function unidadeDaReceita(
  p:
    | Pick<
        ProdutoDaFicha,
        | "unidade"
        | "quantidadeIndividual"
        | "unidadeIndividual"
        | "transformacao"
      >
    | null
    | undefined,
): string | null {
  const est = String(p?.unidade ?? "")
    .trim()
    .toUpperCase();
  if (est === "KG" || est === "LT") return est;
  if (est === "L") return "LT";
  if (est !== "UN") return null;
  const conteudos = [
    Number(p?.quantidadeIndividual) > 0 ? p?.unidadeIndividual : null,
    p?.transformacao && Number(p.transformacao.quantidade) > 0
      ? p.transformacao.unidade
      : null,
  ].map((u) =>
    String(u ?? "")
      .trim()
      .toUpperCase(),
  );
  for (const u of conteudos) {
    if (u === "KG" || u === "G") return "KG";
    if (u === "LT" || u === "L" || u === "ML") return "LT";
  }
  return "UN";
}

/** Insumos (comprados, sem a embalagem) e bases (produtos base) da estrutura. */
export function itensPorTipo(
  estrutura: readonly ItemEstrutura[],
  produto: (id: string) => ProdutoDaFicha | null | undefined,
) {
  const bases = estrutura.filter((x) => produto(x.produtoId)?.base);
  const insumos = estrutura.filter(
    (x) =>
      !produto(x.produtoId)?.base && x.componenteId !== COMPONENTE_EMBALAGEM,
  );
  return { insumos, bases };
}

export function etapaVazia(id: string): EtapaFicha {
  return {
    id,
    automatica: null,
    processoId: null,
    processoAntigo: null,
    alvoComponenteId: null,
    localId: null,
    instrucao: "",
    faixaDe: null,
    faixaAte: null,
    gargalo: false,
    capacidadeMin: null,
    capacidadeMax: null,
    capacidadeUnidade: null,
    cargoKey: null,
    cargoNome: null,
    cargosAlternativos: [],
    subetapas: [],
  };
}
/** A etapa com estes ingredientes marcados: troca os itens da 1ª sub-etapa Ingredientes (cria uma, se não houver; tira, se ficar vazia e sem tempo). */
export function comIngredientes(
  e: EtapaFicha,
  estruturaIds: readonly string[],
  novoId: () => string,
): EtapaFicha {
  const itens = estruturaIds.map((estruturaId) => ({
    ...itemVazio(),
    estruturaId,
  }));
  const i = e.subetapas.findIndex((s) => s.tipo === "ingredientes");
  if (i < 0)
    return itens.length
      ? {
          ...e,
          subetapas: [
            ...e.subetapas,
            { ...subetapaVazia(novoId(), "ingredientes"), itens },
          ],
        }
      : e;
  const s = e.subetapas[i]!;
  const vazia =
    !itens.length && !(s.tempoMin > 0) && !s.tarefas.length && !s.observacao;
  const subetapas = vazia
    ? e.subetapas.filter((_, k) => k !== i)
    : e.subetapas.map((x, k) => (k === i ? { ...x, itens } : x));
  return { ...e, subetapas };
}

/**
 * Põe as etapas automáticas no lugar: a pré-pesagem (1ª, com os insumos) quando há insumo comprado e "separar as bases" (logo depois, com as
 * bases) quando há produto base; sai a que não tem mais o que fazer. Na automática a pessoa só muda tempo, acompanhamento, nível, cargo e
 * apoio: o processo e os itens são da regra. novoId(tipo) dá o id da automática que nasce agora.
 * Sem a automática ainda, a primeira etapa feita à mão com o mesmo processo (a pré-pesagem que a ficha antiga já tinha) vira a automática,
 * com o tempo, o acompanhamento, o cargo e o nível dela, em vez de nascer outra na frente.
 */
export function sincronizarAutomaticas(
  etapas: readonly EtapaFicha[],
  estrutura: readonly ItemEstrutura[],
  produto: (id: string) => ProdutoDaFicha | null | undefined,
  novoId: (tipo: Automatica) => string,
): EtapaFicha[] {
  const { insumos, bases } = itensPorTipo(estrutura, produto);
  let manuais = etapas.filter((e) => !e.automatica);
  const auto = (
    tipo: Automatica,
    itens: readonly ItemEstrutura[],
  ): EtapaFicha[] => {
    if (!itens.length) return [];
    let antes = etapas.find((e) => e.automatica === tipo);
    if (!antes && manuais[0]?.processoId === PROCESSO_DA_AUTOMATICA[tipo]) {
      antes = manuais[0];
      manuais = manuais.slice(1);
    }
    const base = antes ?? etapaVazia(novoId(tipo));
    const etapa = {
      ...base,
      automatica: tipo,
      processoId: PROCESSO_DA_AUTOMATICA[tipo],
      processoAntigo: null,
      alvoComponenteId: null,
    };
    return [
      comIngredientes(
        etapa,
        itens.map((x) => x.id),
        () => etapa.id + "-ing",
      ),
    ];
  };
  return [
    ...auto("pre_pesagem", insumos),
    ...auto("separar_bases", bases),
    ...manuais,
  ];
}

/* ---------- Peso, perda e ciclos ---------- */
const arred = (n: number, casas = 3) => {
  const f = 10 ** casas;
  return Math.round((n + Number.EPSILON) * f) / f;
};
/** Gramas de uma linha da estrutura: KG/G direto; LT/ML não pesam (null); UN pelo peso da unidade do produto (G ou KG). */
export function gramasDoItem(
  x: Pick<ItemEstrutura, "quantidade" | "unidade">,
  p?: ProdutoDaFicha | null,
): number | null {
  const u = String(x.unidade || "").toUpperCase();
  if (u === "KG") return x.quantidade * 1000;
  if (u === "G") return x.quantidade;
  // P-96: litro e ml viram grama pela densidade do ingrediente (óleo 0,92 g/ml); sem ela, 1 g/ml (água, leite ≈ 1,03).
  const densidade = p && Number(p.densidade) > 0 ? Number(p.densidade) : 1;
  if (u === "LT" || u === "L") return x.quantidade * 1000 * densidade;
  if (u === "ML") return x.quantidade * densidade;
  if (u === "UN" && p && Number(p.quantidadeIndividual) > 0) {
    const ui = String(p.unidadeIndividual || "").toUpperCase();
    if (ui === "G") return x.quantidade * Number(p.quantidadeIndividual);
    if (ui === "KG")
      return x.quantidade * Number(p.quantidadeIndividual) * 1000;
  }
  // P-92: o ingrediente por unidade sem peso no conteúdo (ovo, 360 UN na caixa) usa o peso de cada unidade do cadastro.
  if (u === "UN" && p && Number(p.pesoUnidadeG) > 0)
    return x.quantidade * Number(p.pesoUnidadeG);
  return null;
}
/**
 * PDF 8.1: peso bruto = soma da estrutura antes do processo, em kg, sem a embalagem. faltam = os itens que não dá para pesar (litro, unidade
 * sem peso): o peso sai parcial e diz o que falta.
 */
export function pesoBruto(
  estrutura: readonly ItemEstrutura[],
  produto: (id: string) => ProdutoDaFicha | null | undefined,
) {
  let g = 0;
  const faltam: string[] = [];
  for (const x of estrutura) {
    if (x.componenteId === COMPONENTE_EMBALAGEM) continue;
    const p = produto(x.produtoId);
    const v = gramasDoItem(x, p);
    if (v == null) faltam.push(p?.nome ?? x.produtoId);
    else g += v;
  }
  return { kg: arred(g / 1000), faltam };
}
/** Perda de cocção = bruto − final (PDF 8.1; a ficha antiga fazia final − bruto). pct sobre o bruto. */
export function perdaDeCoccao(
  brutoKg: number | null | undefined,
  finalKg: number | null | undefined,
) {
  if (!(Number(brutoKg) > 0) || finalKg == null || !(Number(finalKg) >= 0))
    return null;
  const b = Number(brutoKg);
  const kg = arred(b - Number(finalKg));
  return { kg, pct: arred(kg / b, 4) };
}

/**
 * Base dentro de base sem ciclo (PDF 2.2): a estrutura de `produtoId` não pode chegar nele mesmo, direto ou por outras fichas. estruturaDe(id)
 * = os produtos das fichas do produto id (todas as fichas dele: qualquer uma pode virar a padrão). Devolve o caminho do ciclo ou null.
 */
export function cicloDeBases(
  produtoId: string,
  produtosDaEstrutura: readonly string[],
  estruturaDe: (id: string) => readonly string[],
): string[] | null {
  const visitados = new Set<string>();
  const busca = (id: string, caminho: string[]): string[] | null => {
    if (id === produtoId) return [...caminho, id];
    if (visitados.has(id)) return null;
    visitados.add(id);
    for (const filho of estruturaDe(id)) {
      const r = busca(filho, [...caminho, id]);
      if (r) return r;
    }
    return null;
  };
  for (const id of new Set(produtosDaEstrutura)) {
    const r = busca(id, [produtoId]);
    if (r) return r;
  }
  return null;
}

/* ---------- Conferência (o que não deixa salvar) ---------- */
export type ContextoFicha = {
  produto: (id: string) => ProdutoDaFicha | null | undefined;
  /** O produto da ficha é fabricado (só fabricado tem ficha técnica). */
  fabricado: (id: string) => boolean;
  componentes: readonly Componente[];
  catalogo: readonly ProcessoCatalogo[];
  /** Processos que o bem faz (Patrimônio › "Quais processos este equipamento faz?"). */
  processosDoBem: (bemId: string) => readonly string[];
  bemExiste: (bemId: string) => boolean;
  localExiste: (localId: string) => boolean;
  /** A ficha como está gravada (na edição): o equipamento que já estava na etapa com o mesmo processo continua valendo. */
  antes?: FichaTecnica | null;
  estruturaDe: (produtoId: string) => readonly string[];
  /** P-99, pergunta 1: o pedido mínimo do Como se pede (null ou ausente = produto sem mínimo: o rendimento é digitado). */
  rendimento?: RendimentoDoPedido | null;
  /** P-97, entrega 1: o nome comum (ingrediente) e as marcas dele; null = não existe. Sem a função, a linha com ingrediente não é conferida. */
  ingrediente?: (
    id: string,
  ) =>
    | { nome: string; ativo: boolean; produtoIds: readonly string[] }
    | null
    | undefined;
};
const positivo = (v: unknown) =>
  typeof v === "number" && Number.isFinite(v) && v > 0;
const naoNegativo = (v: unknown) =>
  typeof v === "number" && Number.isFinite(v) && v >= 0;

/** Primeira coisa errada da ficha, em português, ou "" (PDF 12 e as regras que a ficha antiga já tinha). */
export function validarFichaTecnica(
  f: FichaTecnicaEntrada,
  ctx: ContextoFicha,
): string {
  const prod = ctx.produto(f.produtoId);
  if (!prod) return "Escolha o produto da ficha.";
  if (!ctx.fabricado(f.produtoId))
    return "Ficha técnica é de produto de fabricação própria.";
  if (!f.nome.trim()) return 'Dê um nome à ficha (ex.: "Do zero", "Com kit").';
  if (!positivo(f.rende)) return "Informe quantas unidades a ficha rende.";
  // P-99, pergunta 1: a ficha nova, ou com o rendimento mudado, rende o pedido mínimo. A que já estava gravada com outro continua.
  if (
    ctx.rendimento &&
    !mesmoRendimento(f.rende, ctx.rendimento.quantidade) &&
    !(ctx.antes && mesmoRendimento(f.rende, ctx.antes.rende))
  )
    return `O rendimento da ficha é o pedido mínimo do Como se pede (${ctx.rendimento.quantidade.toLocaleString("pt-BR", { maximumFractionDigits: 3 })} ${ctx.rendimento.unidade}).`;
  if (f.producaoDe != null && !naoNegativo(f.producaoDe))
    return "A produção mínima não pode ser negativa.";
  if (f.producaoAte != null && !naoNegativo(f.producaoAte))
    return "A produção máxima não pode ser negativa.";
  if (
    f.producaoDe != null &&
    f.producaoAte != null &&
    f.producaoDe > f.producaoAte
  )
    return 'A produção "de" não pode ser maior que "até".';
  if (f.pesoFinalKg != null && !naoNegativo(f.pesoFinalKg))
    return "O peso final não pode ser negativo.";
  if (f.pesoUnitarioG != null && !positivo(f.pesoUnitarioG))
    return "O peso por unidade deve ser maior que zero (ou deixe em branco).";
  if (f.porcaoG != null && !positivo(f.porcaoG))
    return "A porção da tabela nutricional deve ser maior que zero (ou deixe em branco).";
  if (f.padrao && !f.ativa) return "A ficha padrão precisa estar ativa.";

  // Estrutura (PDF 2 e 12: ficha sem ingrediente não salva).
  if (!f.estrutura.length)
    return "A ficha precisa de ao menos um ingrediente na estrutura.";
  const ids = new Set<string>();
  for (const [i, x] of f.estrutura.entries()) {
    const n = "Estrutura, linha " + (i + 1) + ": ";
    if (ids.has(x.id)) return n + "linha repetida.";
    ids.add(x.id);
    const c = ctx.componentes.find((k) => k.id === x.componenteId);
    if (!c) return n + "escolha o componente.";
    const p = ctx.produto(x.produtoId);
    if (!p) return n + "escolha o item (insumo ou produto base).";
    if (x.produtoId === f.produtoId)
      return n + "o produto não pode entrar na própria ficha.";
    if (COMPONENTES_SO_BASE.includes(x.componenteId) && !p.base)
      return (
        n +
        c.nome.toLowerCase() +
        " é sempre um produto base (com ficha própria)."
      );
    if (x.ingredienteId && ctx.ingrediente) {
      const ing = ctx.ingrediente(x.ingredienteId);
      if (!ing) return n + "o ingrediente (nome comum) não existe mais.";
      if (p.base)
        return (
          n + "produto base entra pelo próprio produto, não pelo nome comum."
        );
      // A marca de referência é uma das marcas do nome comum; a que já estava gravada na linha continua (a marca pode ter saído dele).
      const antes = ctx.antes?.estrutura.find((y) => y.id === x.id);
      const jaEstava =
        antes &&
        antes.ingredienteId === x.ingredienteId &&
        antes.produtoId === x.produtoId;
      if (!jaEstava && !ing.produtoIds.includes(x.produtoId))
        return n + `a marca escolhida não está no nome comum "${ing.nome}".`;
    }
    if (!positivo(x.quantidade))
      return n + "a quantidade deve ser maior que zero.";
    // Demanda de 21/12, entrega 1 (Zé, 21/12: "fixa, sem escolher"): a unidade da linha é a da receita (unidadeDaReceita). A linha que
    // já estava gravada com outra unidade (antes da regra) continua até alguém mexer nela.
    const doCadastro = unidadeDaReceita(p);
    if (doCadastro && String(x.unidade || "").toUpperCase() !== doCadastro) {
      const antes = ctx.antes?.estrutura.find((y) => y.id === x.id);
      const jaEstava =
        antes &&
        antes.produtoId === x.produtoId &&
        String(antes.unidade).toUpperCase() === String(x.unidade).toUpperCase();
      if (!jaEstava)
        return n + `a unidade vem do cadastro do produto (${doCadastro}).`;
    }
  }
  const ciclo = cicloDeBases(
    f.produtoId,
    f.estrutura.map((x) => x.produtoId),
    ctx.estruturaDe,
  );
  if (ciclo)
    return (
      "Base dentro de si mesma: " +
      ciclo.map((id) => ctx.produto(id)?.nome ?? id).join(" › ") +
      ". Tire o item que fecha o ciclo."
    );

  // Etapas (PDF 4, 5 e 12).
  if (!f.etapas.length) return "A ficha precisa de ao menos uma etapa.";
  const idsEtapa = new Set<string>();
  let gargalos = 0;
  for (const [i, e] of f.etapas.entries()) {
    const n = "Etapa " + (i + 1) + ": ";
    if (idsEtapa.has(e.id)) return n + "etapa repetida.";
    idsEtapa.add(e.id);
    if (!e.automatica && !e.processoId && !e.processoAntigo)
      return n + "escolha o processo.";
    if (e.processoId && !ctx.catalogo.some((p) => p.id === e.processoId))
      return n + "o processo não está no catálogo.";
    if (
      e.alvoComponenteId &&
      !ctx.componentes.some((k) => k.id === e.alvoComponenteId)
    )
      return n + "o componente da etapa não existe.";
    if (e.localId && !ctx.localExiste(e.localId))
      return n + "o local não existe mais.";
    if (e.faixaDe != null && !naoNegativo(e.faixaDe))
      return n + 'a faixa "de" não pode ser negativa.';
    if (e.faixaAte != null && !naoNegativo(e.faixaAte))
      return n + 'a faixa "até" não pode ser negativa.';
    if (e.faixaDe != null && e.faixaAte != null && e.faixaDe > e.faixaAte)
      return n + 'a faixa "de" não pode ser maior que "até".';
    if (e.capacidadeMin != null && !naoNegativo(e.capacidadeMin))
      return n + "a capacidade mínima não pode ser negativa.";
    if (e.capacidadeMax != null && !positivo(e.capacidadeMax))
      return n + "a capacidade máxima deve ser maior que zero.";
    if (
      e.capacidadeMin != null &&
      e.capacidadeMax != null &&
      e.capacidadeMin > e.capacidadeMax
    )
      return n + "a capacidade mínima passa da máxima.";
    if (
      (e.capacidadeMin != null || e.capacidadeMax != null) &&
      !e.capacidadeUnidade
    )
      return n + "diga em que a capacidade é medida.";
    if (e.gargalo) gargalos++;
    // Demanda de 21/12, entrega 4: as sub-etapas (desenho do Rodrigo, folha 1).
    const msg = validarSubetapas(e, n, ids, ctx);
    if (msg) return msg;
  }
  if (gargalos > 1)
    return "Marque um só equipamento principal (gargalo) na ficha.";
  return "";
}

/** As sub-etapas de uma etapa: a 1ª coisa errada (com "Etapa N, sub-etapa M (tipo): ") ou "". estruturaIds = as linhas da estrutura. */
function validarSubetapas(
  e: EtapaFicha,
  n: string,
  estruturaIds: ReadonlySet<string>,
  ctx: ContextoFicha,
): string {
  const idsSub = new Set<string>();
  const etapaAntes = ctx.antes?.etapas.find((x) => x.id === e.id);
  const bensAntes = new Set(
    etapaAntes && etapaAntes.processoId === e.processoId
      ? bensDaEtapa(etapaAntes).map((b) => b.bemId)
      : [],
  );
  const ingredientes = new Set<string>();
  let principais = 0;
  for (const [k, s] of e.subetapas.entries()) {
    const q = `${n}sub-etapa ${k + 1} (${NOMES_TIPO_SUBETAPA[s.tipo] ?? s.tipo}): `;
    if (idsSub.has(s.id)) return q + "repetida.";
    idsSub.add(s.id);
    if (!TIPOS_SUBETAPA.includes(s.tipo))
      return (
        q +
        "escolha Patrimônio, Embalagem, Material de limpeza ou Ingredientes."
      );
    if (s.nivel != null && !NIVEIS_ETAPA.includes(s.nivel))
      return q + "escolha o nível profissional.";
    if (
      new Set(s.tarefas).size !== s.tarefas.length ||
      s.tarefas.some((t) => !TAREFAS_SUBETAPA.includes(t))
    )
      return (
        q + "escolha as tarefas (organizar, higienizar, deslocar, conferir)."
      );
    if (!naoNegativo(s.tempoMin)) return q + "o tempo não pode ser negativo.";
    if (!MODOS_TEMPO.includes(s.tempoModo))
      return q + "diga se o tempo é fixo, por unidade ou por ciclo.";
    if (!ACOMPANHAMENTOS_ETAPA.includes(s.acompanhamento))
      return q + "escolha o acompanhamento.";
    if (s.acompanhamento === "parcial") {
      if (s.minutosPresos == null || !naoNegativo(s.minutosPresos))
        return (
          q +
          "no acompanhamento parcial, informe quanto tempo a pessoa fica presa."
        );
      if (s.minutosPresos > s.tempoMin)
        return q + "o tempo preso não pode passar do tempo da sub-etapa.";
    }
    if (s.observacao != null && s.observacao.length > 500)
      return q + "a observação tem no máximo 500 caracteres.";
    const chaves = new Set<string>();
    for (const it of s.itens) {
      const quantos = [it.bemId, it.produtoId, it.estruturaId].filter(
        Boolean,
      ).length;
      if (quantos !== 1)
        return q + "cada item é um bem, um produto ou um ingrediente.";
      if (it.quantidade != null && !positivo(it.quantidade))
        return q + "a quantidade deve ser maior que zero (ou deixe em branco).";
      if (it.principal && !it.bemId)
        return q + "só um equipamento pode ser o principal.";
      if (it.principal) principais++;
      const chave = it.bemId ?? it.produtoId ?? it.estruturaId ?? "";
      if (chaves.has(chave)) return q + "item repetido.";
      chaves.add(chave);
      if (s.tipo === "patrimonio") {
        if (!it.bemId)
          return (
            q + "no Patrimônio, escolha equipamentos, utensílios ou mobiliário."
          );
        if (!ctx.bemExiste(it.bemId))
          return q + "um dos itens não existe mais no Patrimônio.";
        // PDF 12: o equipamento que faz o trabalho da etapa (sub-etapa sem tarefa: o forno assando) faz o processo dela; nas tarefas
        // (organizar, higienizar…) entra qualquer bem. O que já estava gravado com o mesmo processo continua.
        const processos = ctx.processosDoBem(it.bemId);
        const doTrabalho = !s.tarefas.length || it.principal;
        if (
          doTrabalho &&
          e.processoId &&
          processos.length &&
          !processos.includes(e.processoId) &&
          !bensAntes.has(it.bemId)
        ) {
          const nome =
            ctx.catalogo.find((p) => p.id === e.processoId)?.nome ?? "";
          return (
            q +
            "o equipamento escolhido não faz " +
            nome.toLowerCase() +
            " (Patrimônio › Quais processos este equipamento faz?)."
          );
        }
      } else if (s.tipo === "ingredientes") {
        if (!it.estruturaId)
          return q + "escolha os ingredientes da estrutura da ficha.";
        if (!estruturaIds.has(it.estruturaId))
          return q + "um dos ingredientes não está na estrutura.";
        if (ingredientes.has(it.estruturaId))
          return q + "ingrediente repetido na etapa.";
        ingredientes.add(it.estruturaId);
      } else {
        if (!it.produtoId)
          return (
            q +
            "escolha os produtos (" +
            (s.tipo === "embalagem" ? "embalagens" : "material de limpeza") +
            ")."
          );
        if (!ctx.produto(it.produtoId))
          return q + "um dos produtos não existe mais.";
        if (it.quantidade != null && !it.unidade)
          return q + "diga a unidade da quantidade.";
      }
    }
  }
  if (principais > 1) return n + "marque um só equipamento principal.";
  return "";
}

/* ---------- Cópia das fichas antigas (cicluz-producao-v1 › fichas) ---------- */
type RecursoAntigo = {
  patrimonioId?: unknown;
  tempoMin?: unknown;
  acompanhamento?: unknown;
  cargoKey?: unknown;
  cargoNome?: unknown;
  cargosAlternativos?: unknown;
  nivel?: unknown;
  faixaDe?: unknown;
  faixaAte?: unknown;
  principal?: unknown;
};
type EtapaAntiga = {
  id?: unknown;
  processo?: unknown;
  parte?: unknown;
  faixaDe?: unknown;
  faixaAte?: unknown;
  localId?: unknown;
  instrucao?: unknown;
  ingredientes?: unknown;
  recursos?: unknown;
};
export type FichaAntiga = {
  id?: unknown;
  produtoId?: unknown;
  nome?: unknown;
  padrao?: unknown;
  ativa?: unknown;
  quantidadeBase?: unknown;
  producaoDe?: unknown;
  producaoAte?: unknown;
  rendimentoLiquido?: unknown;
  pesoUnitarioG?: unknown;
  porcaoG?: unknown;
  massaBaseId?: unknown;
  etapas?: unknown;
};
const txt = (v: unknown) => (typeof v === "string" ? v.trim() : "");
const num = (v: unknown): number | null =>
  v === null || v === undefined || v === "" || !Number.isFinite(Number(v))
    ? null
    : Number(v);
const PARTE_PARA_COMPONENTE: Record<string, string> = {
  massa: COMPONENTE_MASSA,
  recheio: COMPONENTE_RECHEIO,
  cobertura: COMPONENTE_COBERTURA,
  ingrediente: COMPONENTE_INGREDIENTE,
};
/** Acompanhamento de antes (0 a 1) → com/sem/parcial; no parcial, minutos presos = tempo × percentual (o tempo da equipe fica igual). */
export function acompanhamentoDeAntes(
  valor: unknown,
  tempoMin: number,
): { acompanhamento: AcompanhamentoEtapa; minutosPresos: number | null } {
  const v = num(valor) ?? 1;
  if (v >= 1) return { acompanhamento: "com", minutosPresos: null };
  if (v <= 0) return { acompanhamento: "sem", minutosPresos: null };
  return { acompanhamento: "parcial", minutosPresos: arred(tempoMin * v, 2) };
}
const maior = (a: number | null, b: number | null) =>
  a == null ? b : b == null ? a : Math.max(a, b);
const menor = (a: number | null, b: number | null) =>
  a == null ? b : b == null ? a : Math.min(a, b);

export type ContextoCopia = {
  catalogo: readonly ProcessoCatalogo[];
  produtoExiste: (id: string) => boolean;
  bemExiste: (id: string) => boolean;
  localExiste: (id: string) => boolean;
  /** Id livre na empresa: o de antes, se ninguém usa; senão, outro (fichas copiadas umas das outras podem repetir id de etapa). */
  reservarId?: (id: string) => string;
};
/**
 * Ficha antiga → ficha nova, sem perder o que importa para a produção (plano, seção 5.2):
 *  - cada ingrediente de cada etapa vira uma linha da estrutura (a massa base vira Massa) e fica marcado na etapa de onde veio;
 *  - etapa com várias linhas de equipamento/tempo vira uma etapa por linha (mesmo processo, faixa cruzada), para cada tempo continuar igual;
 *  - acompanhamento em % → com/sem/parcial (acompanhamentoDeAntes); "parte do produto" → alvo; processo pelo par do catálogo (Bloco A);
 *  - a massa base fora dos ingredientes entra na estrutura com o peso que o motor antigo usava (rende × peso por unidade), se houver peso.
 * Devolve null se a ficha não tem o mínimo (produto que existe, rende > 0). As automáticas são postas depois, pelo servidor.
 */
export function fichaDeAntes(
  a: FichaAntiga,
  ctx: ContextoCopia,
): Omit<FichaTecnica, "versao"> | null {
  const id = txt(a.id);
  const produtoId = txt(a.produtoId);
  const rende = num(a.quantidadeBase);
  if (
    !id ||
    !produtoId ||
    !ctx.produtoExiste(produtoId) ||
    !(rende != null && rende > 0)
  )
    return null;
  const massaBaseId = txt(a.massaBaseId);
  const pesoUnitarioG = num(a.pesoUnitarioG);
  const estrutura: ItemEstrutura[] = [];
  const etapas: EtapaFicha[] = [];
  const etapasAntigas = Array.isArray(a.etapas)
    ? (a.etapas as EtapaAntiga[])
    : [];
  let gargaloUsado = false;
  const reservar = ctx.reservarId ?? ((x: string) => x);
  etapasAntigas.forEach((e, i) => {
    const idEtapa = reservar(txt(e.id) || id + "-e" + (i + 1));
    const proc = processoDaEtapa(txt(e.processo), ctx.catalogo);
    const noCatalogo = ctx.catalogo.some((p) => p.id === proc);
    const itens: string[] = [];
    (Array.isArray(e.ingredientes)
      ? (e.ingredientes as {
          produtoId?: unknown;
          quantidade?: unknown;
          unidade?: unknown;
        }[])
      : []
    ).forEach((x, k) => {
      const pid = txt(x.produtoId);
      const q = num(x.quantidade);
      if (
        !pid ||
        !ctx.produtoExiste(pid) ||
        pid === produtoId ||
        !(q != null && q > 0)
      )
        return;
      const linha = {
        id: reservar(idEtapa + "-i" + (k + 1)),
        componenteId:
          pid === massaBaseId ? COMPONENTE_MASSA : COMPONENTE_INGREDIENTE,
        produtoId: pid,
        quantidade: q,
        unidade: (txt(x.unidade) || "KG").slice(0, 10),
      };
      estrutura.push(linha);
      itens.push(linha.id);
    });
    const recursos = Array.isArray(e.recursos)
      ? (e.recursos as RecursoAntigo[])
      : [];
    const linhas: (RecursoAntigo | null)[] = recursos.length
      ? recursos
      : [null];
    linhas.forEach((r, k) => {
      const tempoMin = Math.max(0, num(r?.tempoMin) ?? 0);
      const bem = txt(r?.patrimonioId);
      const nivel = txt(r?.nivel);
      const gargalo =
        Boolean(r?.principal) &&
        Boolean(bem) &&
        ctx.bemExiste(bem) &&
        !gargaloUsado;
      if (gargalo) gargaloUsado = true;
      const alternativos = Array.isArray(r?.cargosAlternativos)
        ? (
            r!.cargosAlternativos as {
              cargoKey?: unknown;
              cargoNome?: unknown;
            }[]
          )
            .map((c) => ({
              cargoKey: txt(c.cargoKey),
              cargoNome: txt(c.cargoNome),
            }))
            .filter((c) => c.cargoKey || c.cargoNome)
            .slice(0, 10)
        : [];
      const de = maior(num(e.faixaDe), num(r?.faixaDe));
      const ate = menor(num(e.faixaAte), num(r?.faixaAte));
      const idDaEtapa = k === 0 ? idEtapa : reservar(idEtapa + "-" + (k + 1));
      // Demanda de 21/12, entrega 4: o tempo, o nível e o equipamento da linha viram uma sub-etapa Patrimônio; os ingredientes, uma
      // sub-etapa Ingredientes.
      const comBem = Boolean(bem) && ctx.bemExiste(bem);
      const subetapas: Subetapa[] = [];
      if (tempoMin > 0 || comBem)
        subetapas.push({
          ...subetapaVazia(reservar(idDaEtapa + "-p"), "patrimonio"),
          nivel: (NIVEIS_ETAPA as readonly string[]).includes(nivel)
            ? (nivel as NivelEtapa)
            : null,
          tempoMin,
          tempoModo: "por_ciclo",
          ...acompanhamentoDeAntes(r?.acompanhamento, tempoMin),
          itens: comBem
            ? [{ ...itemVazio(), bemId: bem, principal: true }]
            : [],
        });
      if (k === 0 && itens.length)
        subetapas.push({
          ...subetapaVazia(reservar(idDaEtapa + "-ing"), "ingredientes"),
          itens: itens.map((estruturaId) => ({ ...itemVazio(), estruturaId })),
        });
      etapas.push({
        ...etapaVazia(idDaEtapa),
        processoId: noCatalogo ? proc : null,
        processoAntigo: noCatalogo ? null : txt(e.processo) || "sem-processo",
        alvoComponenteId: PARTE_PARA_COMPONENTE[txt(e.parte)] ?? null,
        localId:
          txt(e.localId) && ctx.localExiste(txt(e.localId))
            ? txt(e.localId)
            : null,
        instrucao: k === 0 ? txt(e.instrucao).slice(0, 500) : "",
        // Faixa da etapa cruzada com a da linha; se ficar invertida (nunca valia junto), a linha fica sem faixa própria.
        faixaDe: de != null && ate != null && de > ate ? num(e.faixaDe) : de,
        faixaAte: de != null && ate != null && de > ate ? num(e.faixaAte) : ate,
        gargalo,
        cargoKey: txt(r?.cargoKey) || null,
        cargoNome: txt(r?.cargoNome) || null,
        cargosAlternativos: alternativos,
        subetapas,
      });
    });
  });
  if (
    massaBaseId &&
    ctx.produtoExiste(massaBaseId) &&
    massaBaseId !== produtoId &&
    !estrutura.some((x) => x.produtoId === massaBaseId) &&
    pesoUnitarioG != null &&
    pesoUnitarioG > 0
  ) {
    estrutura.push({
      id: reservar(id + "-massa"),
      componenteId: COMPONENTE_MASSA,
      produtoId: massaBaseId,
      quantidade: arred((rende * pesoUnitarioG) / 1000, 4),
      unidade: "KG",
    });
  }
  const pesoFinal = num(a.rendimentoLiquido);
  const porcao = num(a.porcaoG);
  return {
    id,
    produtoId,
    nome: (txt(a.nome) || "Ficha").slice(0, 60),
    padrao: Boolean(a.padrao) && a.ativa !== false,
    ativa: a.ativa !== false,
    rende,
    producaoDe: num(a.producaoDe),
    producaoAte: num(a.producaoAte),
    pesoFinalKg: pesoFinal != null && pesoFinal >= 0 ? pesoFinal : null,
    pesoUnitarioG:
      pesoUnitarioG != null && pesoUnitarioG > 0 ? pesoUnitarioG : null,
    porcaoG: porcao != null && porcao > 0 ? porcao : null,
    estrutura,
    etapas,
  };
}

/* ---------- P-97, entrega 1: a marca de cada nome comum ---------- */
/**
 * A ficha com a marca escolhida em cada linha que tem nome comum (a da compra recente mais barata, escolhida no servidor): o resto das
 * contas (conversão, peso, custo, baixa do estoque) segue lendo produtoId. Sem marca escolhida, fica a marca de referência da linha.
 */
export function comMarcas<F extends Pick<FichaTecnica, "estrutura">>(
  f: F,
  marcaDe: (x: ItemEstrutura) => string | null | undefined,
): F {
  return {
    ...f,
    estrutura: f.estrutura.map((x) => {
      const marca = x.ingredienteId ? marcaDe(x) : null;
      return marca && marca !== x.produtoId ? { ...x, produtoId: marca } : x;
    }),
  };
}
/**
 * A marca de cada linha pela escolha do nome comum: veio de compra, vale a da compra. Sem compra (custo do cadastro), a linha fica com a
 * marca dela se essa marca tem custo no cadastro ("como hoje"); senão, a do cadastro escolhida. Sem custo nenhum, a da linha.
 */
export function marcaDaLinha(
  marcas:
    | Readonly<
        Record<
          string,
          Pick<MarcaEscolhida, "produtoId" | "origem" | "marcasComCadastro">
        >
      >
    | null
    | undefined,
) {
  return (x: ItemEstrutura): string | null => {
    const m = x.ingredienteId ? marcas?.[x.ingredienteId] : undefined;
    if (!m || !m.produtoId || m.origem === "sem_custo") return null;
    if (m.origem === "compra_recente" || m.origem === "compra_antiga")
      return m.produtoId;
    return m.marcasComCadastro.includes(x.produtoId)
      ? x.produtoId
      : m.produtoId;
  };
}

/* ---------- A ficha no formato do motor da Produção do site (planoDaFicha, cronograma, custo, nutrição, ordens) ---------- */
export type FichaDoMotor = {
  id: string;
  produtoId: string;
  nome: string;
  padrao: boolean;
  ativa: boolean;
  quantidadeBase: number;
  producaoDe: number | null;
  producaoAte: number | null;
  rendimentoBruto: number | null;
  rendimentoLiquido: number | null;
  pesoUnitarioG: number | null;
  porcaoG: number | null;
  massaBaseId: string;
  etapas: {
    id: string;
    processo: string;
    parte: string;
    faixaDe: number | null;
    faixaAte: number | null;
    localId: string;
    instrucao: string;
    automatica: Automatica | null;
    ingredientes: {
      produtoId: string;
      quantidade: number;
      unidade: string;
      componenteId: string;
    }[];
    recursos: {
      patrimonioId: string;
      tempoMin: number;
      acompanhamento: number;
      nivel: string;
      /** Bloco E2: quem pode fazer (cargos ligados ao produto com nível ≥ o mínimo da etapa); o cronograma escolhe a pessoa entre eles. */
      cargosAptos: { cargoId: string; cargoNome: string }[];
      principal: boolean;
      faixaDe: null;
      faixaAte: null;
      apoio?: string;
      /** C15: a capacidade de um ciclo gravada na etapa (para este produto); o motor só usa a do equipamento sem ela. */
      capacidade?: { valor: number; unidade: string } | null;
      /** P-97, entrega 4: false = o tempo não repete pelos ciclos (fixo, conta uma vez); true ou ausente = repete pelos ciclos. */
      porCiclo?: boolean;
      /** Demanda de 21/12, entrega 3: true = o tempo multiplica pela quantidade pedida (vale antes do porCiclo). */
      porUnidade?: boolean;
      /** Demanda de 21/12, entrega 5: o passo a passo da sub-etapa (só quando o servidor passa os nomes). */
      passo?: string;
      /** P-97, entrega 4: roda junto com o recurso anterior (a etapa conta o maior do grupo). */
      junto?: boolean;
    }[];
  }[];
};
const PARTE_DO_COMPONENTE: Record<string, string> = {
  [COMPONENTE_MASSA]: "massa",
  [COMPONENTE_RECHEIO]: "recheio",
  [COMPONENTE_COBERTURA]: "cobertura",
  [COMPONENTE_INGREDIENTE]: "ingrediente",
};
/** Fração do tempo em que a pessoa fica presa (o "acompanhamento" do motor): com = 1, sem = 0, parcial = minutos presos ÷ tempo. */
export function fracaoPresa(e: {
  acompanhamento?: AcompanhamentoEtapa | null;
  minutosPresos?: number | null;
  tempoMin?: number | null;
}): number {
  if (e.acompanhamento === "com") return 1;
  if (e.acompanhamento === "sem" || !e.acompanhamento) return 0;
  return Number(e.tempoMin) > 0 && e.minutosPresos != null
    ? Math.min(1, e.minutosPresos / Number(e.tempoMin))
    : 0;
}
/** O nome das tarefas da sub-etapa ("Organizar · Higienizar"), ou "" sem tarefa. */
export const nomeDasTarefas = (s: Pick<Subetapa, "tarefas">) =>
  s.tarefas.map((t) => NOMES_TAREFA[t]).join(" · ");

/* ---------- Demanda de 21/12, entrega 5: o passo a passo escrito pelo sistema (G4 2:08–15:03; desenho, bloco 1.6) ---------- */
/** Minutos (com segundos) por extenso curto: "5 min 15 s", "1 h 30 min", "45 s", "2 h". */
export function duracaoPorExtenso(minutos: number): string {
  const total = Math.round(Math.max(0, minutos) * 60);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const partes = [
    h ? `${h} h` : "",
    m ? `${m} min` : "",
    s ? `${s} s` : "",
  ].filter(Boolean);
  return partes.length ? partes.join(" ") : "0 min";
}
const juntarComE = (lista: string[]) =>
  lista.length > 1
    ? `${lista.slice(0, -1).join(", ")} e ${lista[lista.length - 1]}`
    : (lista[0] ?? "");
const IMPERATIVO: Record<TarefaSubetapa, string> = {
  organizar: "organize",
  higienizar: "higienize",
  deslocar: "desloque",
  conferir: "confira",
};
const QUEM: Record<NivelEtapa, string> = {
  ajudante: "o ajudante",
  iniciante: "o profissional iniciante",
  intermediario: "o profissional intermediário",
  avancado: "o profissional avançado",
  especialista: "o especialista",
};
const O_QUE_SEPARAR: Record<TipoSubetapa, string> = {
  patrimonio: "",
  embalagem: " as embalagens",
  limpeza: " o material de limpeza",
  ingredientes: " os ingredientes",
};
const POR_MODO: Record<ModoTempo, string> = {
  fixo: "",
  por_unidade: " por unidade",
  por_ciclo: " por ciclo",
};
const maiuscula = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);
export type NomesDoPasso = {
  bem: (id: string) => string;
  produto: (id: string) => string;
  linha: (estruturaId: string) => string;
};
/**
 * O passo a passo de uma sub-etapa, montado das escolhas (sem IA), no jeito do exemplo do Rodrigo: "Na etapa de pré-pesagem, o ajudante
 * deverá separar: balança, colher e faca. Organize e higienize. Vocês têm 5 min." A máquina que trabalha sozinha (sem acompanhamento, sem
 * tarefa) vira "o equipamento forno turbo trabalha sozinho: 18 min por ciclo". O tempo do pedido (pedido de 2: 10 min) é o Mapa que acrescenta.
 */
export function passoAPasso(
  nomeDaEtapa: string,
  s: Subetapa,
  nomes: NomesDoPasso,
): string {
  const etapa = `Na etapa de ${nomeDaEtapa.toLocaleLowerCase("pt-BR")}, `;
  const quem = s.nivel ? QUEM[s.nivel] : "quem faz";
  const itens = s.itens
    .map((i) =>
      i.bemId
        ? nomes.bem(i.bemId)
        : i.produtoId
          ? nomes.produto(i.produtoId)
          : i.estruturaId
            ? nomes.linha(i.estruturaId)
            : "",
    )
    .filter(Boolean)
    .map((n) => n.toLocaleLowerCase("pt-BR"));
  const tempo =
    s.tempoMin > 0 ? duracaoPorExtenso(s.tempoMin) + POR_MODO[s.tempoModo] : "";
  const frases: string[] = [];
  const maquina =
    s.acompanhamento === "sem" &&
    !s.tarefas.length &&
    s.itens.some((i) => i.bemId);
  if (maquina) {
    const bens = s.itens
      .filter((i) => i.bemId)
      .map((i) => nomes.bem(i.bemId!).toLocaleLowerCase("pt-BR"));
    frases.push(
      `${etapa}${bens.length > 1 ? `os equipamentos ${juntarComE(bens)} trabalham sozinhos` : `o equipamento ${bens[0]} trabalha sozinho`}${tempo ? `: ${tempo}` : ""}.`,
    );
  } else {
    if (itens.length)
      frases.push(
        `${etapa}${quem} deverá separar${O_QUE_SEPARAR[s.tipo]}: ${juntarComE(itens)}.`,
      );
    const tarefas = s.tarefas.map((t) => IMPERATIVO[t]);
    if (tarefas.length)
      frases.push(
        itens.length
          ? `${maiuscula(juntarComE(tarefas))}.`
          : `${etapa}${quem} deverá ${juntarComE(s.tarefas.map((t) => NOMES_TAREFA[t].toLocaleLowerCase("pt-BR")))}.`,
      );
    if (!itens.length && !tarefas.length)
      frases.push(`${etapa}${quem} faz o trabalho da etapa.`);
    if (tempo) frases.push(`Vocês têm ${tempo}.`);
    if (s.acompanhamento === "parcial" && s.minutosPresos != null)
      frases.push(
        `Fique junto ${duracaoPorExtenso(s.minutosPresos)}; o resto o equipamento faz sozinho.`,
      );
  }
  if (s.observacao)
    frases.push(
      maiuscula(
        /[.!?]$/.test(s.observacao) ? s.observacao : s.observacao + ".",
      ),
    );
  return frases.join(" ");
}
/** O nome da etapa no passo a passo: o do processo (catálogo) ou o da automática. */
export const nomeDaEtapaNoPasso = (
  e: Pick<EtapaFicha, "automatica" | "processoId" | "processoAntigo">,
  nomeDoProcesso: (id: string) => string,
) =>
  e.automatica === "pre_pesagem"
    ? "pré-pesagem"
    : e.automatica === "separar_bases"
      ? "separar as bases"
      : e.processoId
        ? nomeDoProcesso(e.processoId)
        : (e.processoAntigo ?? "produção");
/**
 * Demanda de 21/12, entrega 4: os usos de tempo da etapa para tantos ciclos e tanta quantidade pedida: um por sub-etapa, na ordem do
 * desenho. Cada tempo conta pelo modo dele (vezesDoTempo: fixo 1, por unidade a quantidade, por ciclo os ciclos). Os que rodam "junto com o
 * anterior" formam grupo: a etapa conta o maior de cada grupo e soma os grupos. A pessoa fica presa em cada uso pela fração do acompanhamento
 * dele (soma), no nível da sub-etapa. bemIds = os bens da sub-etapa (a energia deles conta pelos minutos dela).
 */
export function usosDaEtapa(
  e: Pick<EtapaFicha, "subetapas">,
  ciclos: number,
  quantidade: number,
) {
  const usos = naOrdemDoDesenho(e.subetapas).map((s) => {
    const minutos = s.tempoMin * vezesDoTempo(s.tempoModo, ciclos, quantidade);
    return {
      subetapaId: s.id,
      tipo: s.tipo,
      nivel: s.nivel,
      tarefas: s.tarefas,
      bemIds: s.itens
        .map((i) => i.bemId)
        .filter((x): x is string => Boolean(x)),
      juntoAnterior: s.juntoAnterior,
      acompanhamento: s.acompanhamento,
      minutos,
      presaMin: minutos * fracaoPresa(s),
    };
  });
  let producaoMin = 0;
  let grupo = 0;
  usos.forEach((u, i) => {
    if (i > 0 && u.juntoAnterior) grupo = Math.max(grupo, u.minutos);
    else {
      producaoMin += grupo;
      grupo = u.minutos;
    }
  });
  producaoMin += grupo;
  return {
    usos,
    producaoMin,
    presaMin: usos.reduce((s, u) => s + u.presaMin, 0),
  };
}
/**
 * Dono de cada linha da estrutura (cada uma conta uma vez no estoque, no custo e no peso da etapa): a 1ª etapa não automática que a marca
 * numa sub-etapa Ingredientes; sem marca, a automática.
 */
export function donosDaEstrutura(
  etapas: readonly EtapaFicha[],
): Map<string, string> {
  const dono = new Map<string, string>();
  for (const e of etapas.filter((x) => !x.automatica))
    for (const it of itensDaEtapa(e)) if (!dono.has(it)) dono.set(it, e.id);
  for (const e of etapas.filter((x) => x.automatica))
    for (const it of itensDaEtapa(e)) if (!dono.has(it)) dono.set(it, e.id);
  return dono;
}
/** C15: a capacidade de um ciclo gravada na etapa, no formato do motor (só peso e unidade repetem o processo lá). */
const capacidadeDoMotor = (e: EtapaFicha) =>
  e.capacidadeMax != null &&
  e.capacidadeMax > 0 &&
  (e.capacidadeUnidade === "KG" || e.capacidadeUnidade === "UN")
    ? { valor: e.capacidadeMax, unidade: e.capacidadeUnidade }
    : null;
/**
 * O modo do tempo no formato do motor (demanda de 21/12, entrega 3): por ciclo leva a capacidade e repete pelos ciclos; fixo conta uma vez
 * (porCiclo false, como o "independente"); por unidade multiplica pela quantidade pedida.
 */
const modoNoMotor = (
  modo: ModoTempo,
  e: EtapaFicha,
): {
  capacidade: { valor: number; unidade: string } | null;
  porCiclo: boolean;
  porUnidade?: boolean;
} =>
  modo === "fixo"
    ? { capacidade: null, porCiclo: false }
    : modo === "por_unidade"
      ? { capacidade: null, porCiclo: false, porUnidade: true }
      : { capacidade: capacidadeDoMotor(e), porCiclo: true };
/**
 * Cada linha da estrutura conta UMA vez no motor (estoque, custo, peso da etapa): na primeira etapa não automática que a marca; se nenhuma
 * marca, na automática. Demanda de 21/12, entrega 4: cada sub-etapa vira um recurso (o equipamento principal dela, ou o primeiro bem, ou só
 * mão de obra), com o nível e quem pode fazer dela; a que tem tarefa leva o nome das tarefas (o rótulo do motor).
 */
export function fichaParaMotor(
  ficha: Omit<FichaTecnica, "versao">,
  extras: {
    pesoBrutoKg?: number | null;
    cargosLigados?: readonly CargoParaEtapa[];
    marcaDe?: (x: ItemEstrutura) => string | null | undefined;
    /** Demanda de 21/12, entrega 5: com os nomes, cada recurso leva o passo a passo da sub-etapa (o Mapa mostra a quem executa). */
    passos?: { nomes: NomesDoPasso; nomeDoProcesso: (id: string) => string };
  } = {},
): FichaDoMotor {
  // P-97, entrega 1: o motor (ordens, baixa do estoque) usa a marca escolhida pela compra; a ordem guarda a que valia quando foi criada.
  const f = extras.marcaDe ? comMarcas(ficha, extras.marcaDe) : ficha;
  const dono = donosDaEstrutura(f.etapas);
  const massa = f.estrutura.find((x) => x.componenteId === COMPONENTE_MASSA);
  return {
    id: f.id,
    produtoId: f.produtoId,
    nome: f.nome,
    padrao: f.padrao,
    ativa: f.ativa,
    quantidadeBase: f.rende,
    producaoDe: f.producaoDe,
    producaoAte: f.producaoAte,
    rendimentoBruto: extras.pesoBrutoKg ?? null,
    rendimentoLiquido: f.pesoFinalKg,
    pesoUnitarioG: f.pesoUnitarioG,
    porcaoG: f.porcaoG,
    massaBaseId: massa ? massa.produtoId : "",
    etapas: f.etapas.map((e) => {
      const principalDaEtapa =
        bensDaEtapa(e).find((b) => b.principal)?.bemId ?? null;
      // E2: sem cargo fixo; quem faz sai do nível da sub-etapa e dos cargos ligados ao produto (o custo também sai do nível: E3, pergunta 8).
      // O cargo antigo gravado na etapa não vai para o motor.
      const pessoa = (nivel: NivelEtapa | null) => ({
        nivel: nivel ?? "",
        cargosAptos: quemPodeExecutar(
          extras.cargosLigados ?? [],
          nivel,
        ).aptos.map((c) => ({ cargoId: c.id, cargoNome: c.nome })),
      });
      const subetapas = naOrdemDoDesenho(e.subetapas);
      return {
        id: e.id,
        processo: e.processoId ?? e.processoAntigo ?? "",
        parte: e.alvoComponenteId
          ? (PARTE_DO_COMPONENTE[e.alvoComponenteId] ?? "")
          : "",
        faixaDe: e.faixaDe,
        faixaAte: e.faixaAte,
        localId: e.localId ?? "",
        instrucao: e.instrucao,
        automatica: e.automatica,
        ingredientes: f.estrutura
          .filter((x) => dono.get(x.id) === e.id)
          .map((x) => ({
            produtoId: x.produtoId,
            quantidade: x.quantidade,
            unidade: x.unidade,
            componenteId: x.componenteId,
          })),
        // Sem sub-etapa, a etapa ainda entra no motor (um recurso de 0 min), para aparecer no cronograma e nas ordens.
        recursos: subetapas.length
          ? subetapas.map((s, i) => {
              const bens = s.itens.filter((x) => x.bemId);
              const bem = bens.find((x) => x.principal) ?? bens[0] ?? null;
              const nome = nomeDasTarefas(s);
              return {
                patrimonioId: bem?.bemId ?? "",
                tempoMin: s.tempoMin,
                acompanhamento: fracaoPresa(s),
                ...pessoa(s.nivel),
                principal:
                  e.gargalo &&
                  Boolean(bem?.bemId) &&
                  bem?.bemId === principalDaEtapa,
                faixaDe: null,
                faixaAte: null,
                ...modoNoMotor(s.tempoModo, e),
                junto: i > 0 && s.juntoAnterior,
                ...(nome ? { apoio: nome } : {}),
                ...(extras.passos
                  ? {
                      passo: passoAPasso(
                        nomeDaEtapaNoPasso(e, extras.passos.nomeDoProcesso),
                        s,
                        extras.passos.nomes,
                      ),
                    }
                  : {}),
              };
            })
          : [
              {
                patrimonioId: "",
                tempoMin: 0,
                acompanhamento: 0,
                ...pessoa(null),
                principal: e.gargalo,
                faixaDe: null,
                faixaAte: null,
                capacidade: null,
                porCiclo: false,
              },
            ],
      };
    }),
  };
}
