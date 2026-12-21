import { processoDaEtapa, type ProcessoCatalogo } from "../patrimonio-dominio.ts";
import { NIVEIS_PROFISSIONAIS, NOMES_NIVEL_PROFISSIONAL, quemPodeExecutar, type CargoParaEtapa, type NivelProfissional } from "./quem-executa.ts";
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
export const COMPONENTES_INICIAIS: readonly (readonly [id: string, nome: string])[] = [
  [COMPONENTE_INGREDIENTE, "Ingrediente"],
  [COMPONENTE_MASSA, "Massa"],
  [COMPONENTE_RECHEIO, "Recheio"],
  [COMPONENTE_COBERTURA, "Cobertura"],
  [COMPONENTE_EMBALAGEM, "Embalagem"]
];
/** PDF 2.1: massa, recheio e cobertura são sempre um produto base (com ficha própria). */
export const COMPONENTES_SO_BASE: readonly string[] = [COMPONENTE_MASSA, COMPONENTE_RECHEIO, COMPONENTE_COBERTURA];

export const ACOMPANHAMENTOS_ETAPA = ["com", "sem", "parcial"] as const;
export type AcompanhamentoEtapa = (typeof ACOMPANHAMENTOS_ETAPA)[number];
export const NOMES_ACOMPANHAMENTO: Record<AcompanhamentoEtapa, string> = {
  com: "Com acompanhamento (a pessoa fica a etapa toda)",
  sem: "Sem acompanhamento (o equipamento trabalha sozinho)",
  parcial: "Parcial (a pessoa atua no início ou no fim)"
};
/** Os 5 níveis de hoje (a troca para 3 espera a pergunta 7 do plano). */
// Fonte única com o nível do cargo (Bloco E): a escala e os nomes moram em quem-executa.ts.
export const NIVEIS_ETAPA = NIVEIS_PROFISSIONAIS;
export type NivelEtapa = NivelProfissional;
export const NOMES_NIVEL = NOMES_NIVEL_PROFISSIONAL;
/*
 * P-97, entrega 3 (0085; Zé aprovou em 15/12/2026): o 5S da etapa (UOHPD), antes "tarefas de apoio". Senso, onde (e quais bens), o tempo
 * fixo ou por ciclo da etapa (vezes os ciclos: cresce com o pedido; o ambiente fica fixo) e uma descrição opcional. Entra no tempo da pessoa.
 */
export const SENSOS_5S = ["utilizacao", "organizacao", "higiene", "padronizacao", "disciplina"] as const;
export type Senso5S = (typeof SENSOS_5S)[number];
export const NOMES_SENSO: Record<Senso5S, string> = {
  utilizacao: "Utilização",
  organizacao: "Organização",
  higiene: "Higiene",
  padronizacao: "Padronização",
  disciplina: "Disciplina"
};
export const ESCOPOS_APOIO = ["ambiente", "equipamento", "utensilio", "ingrediente"] as const;
export type EscopoApoio = (typeof ESCOPOS_APOIO)[number];
export const NOMES_ESCOPO_5S: Record<EscopoApoio, string> = { ambiente: "Ambiente", equipamento: "Equipamentos", utensilio: "Utensílios", ingrediente: "Ingredientes" };
export const MODOS_TEMPO_5S = ["fixo", "por_ciclo"] as const;
export type ModoTempo5S = (typeof MODOS_TEMPO_5S)[number];
/** Minutos do 5S na etapa: fixo, ou o tempo vezes os ciclos da etapa. */
export const minutosDo5S = (a: Pick<TarefaApoio, "tempoMin" | "tempoModo">, ciclos: number) =>
  a.tempoModo === "por_ciclo" ? a.tempoMin * Math.max(1, ciclos) : a.tempoMin;
/** O nome do 5S para mostrar: "Higiene · Utensílios" (com a descrição, se houver). */
export const nomeDo5S = (a: Pick<TarefaApoio, "senso" | "escopo" | "tipo">) =>
  `${NOMES_SENSO[a.senso]} · ${NOMES_ESCOPO_5S[a.escopo]}${a.tipo ? ` (${a.tipo})` : ""}`;
export const UNIDADES_CAPACIDADE = ["KG", "LT", "UN", "UTS"] as const;
export const AUTOMATICAS = ["pre_pesagem", "separar_bases"] as const;
export type Automatica = (typeof AUTOMATICAS)[number];
/** O processo do catálogo (ids fixos da carga inicial, Bloco A) de cada etapa automática. */
export const PROCESSO_DA_AUTOMATICA: Record<Automatica, string> = { pre_pesagem: "proc-pre-pesar", separar_bases: "proc-separar-bases" };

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
export const NOMES_MODO_TEMPO: Record<ModoTempo, { titulo: string; detalhe: string }> = {
  fixo: { titulo: "Fixo", detalhe: "Independente da quantidade pedida" },
  por_unidade: { titulo: "Por unidade", detalhe: "Multiplica pela quantidade pedida" },
  por_ciclo: { titulo: "Por ciclo", detalhe: "A cada tantas unidades (de X até Y)" }
};
/** Quantas vezes o tempo conta: fixo 1; por unidade a quantidade pedida; por ciclo os ciclos (no mínimo 1). */
export function vezesDoTempo(modo: ModoTempo | null | undefined, ciclos: number, quantidade: number): number {
  if (modo === "fixo") return 1;
  if (modo === "por_unidade") return Math.max(0, Number(quantidade) || 0);
  return Math.max(1, ciclos);
}
export type BemDaEtapa = {
  bemId: string;
  papel: "equipamento" | "utensilio";
  principal: boolean;
  /**
   * P-97, entrega 4 (0086): o tempo deste equipamento ou utensílio (null = sem tempo próprio), no modo de MODOS_TEMPO (0089).
   * Acompanhamento e minutos presos como os da etapa. juntoAnterior = roda junto com o bem anterior.
   */
  tempoMin?: number | null;
  tempoModo?: ModoTempo | null;
  acompanhamento?: AcompanhamentoEtapa | null;
  minutosPresos?: number | null;
  juntoAnterior?: boolean;
};
/** Os bens da etapa que têm tempo próprio (entrega 4); vazio = vale o tempo da própria etapa. */
export const bensComTempo = (e: Pick<EtapaFicha, "bens">) => e.bens.filter((b) => b.tempoMin != null && b.acompanhamento != null);
/**
 * Demanda de 21/12, entrega 3: algum tempo da etapa conta por ciclo (o dos bens com tempo, senão o da etapa; ou um 5S por ciclo)? Só então a
 * capacidade por ciclo (de X até Y) muda a conta.
 */
export function temTempoPorCiclo(e: Pick<EtapaFicha, "bens" | "tempoModo" | "apoio">): boolean {
  const bens = bensComTempo(e);
  const doTempo = bens.length ? bens.some((b) => (b.tempoModo ?? "por_ciclo") === "por_ciclo") : e.tempoModo === "por_ciclo";
  return doTempo || e.apoio.some((a) => a.tempoModo === "por_ciclo");
}
export type TarefaApoio = {
  id: string;
  senso: Senso5S;
  /** Descrição opcional (o que fazer: "lavar as assadeiras"). */
  tipo: string | null;
  escopo: EscopoApoio;
  tempoMin: number;
  tempoModo: ModoTempo5S;
  /** Quais equipamentos ou utensílios da etapa (vazio = todos os da etapa). */
  bemIds: string[];
};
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
  tempoMin: number;
  /** Demanda de 21/12, entrega 3 (0089): o modo do tempo da etapa sem equipamento com tempo próprio (antes, sempre por ciclo). */
  tempoModo: ModoTempo;
  acompanhamento: AcompanhamentoEtapa;
  minutosPresos: number | null;
  nivelMinimo: NivelEtapa | null;
  cargoKey: string | null;
  cargoNome: string | null;
  cargosAlternativos: CargoDaEtapa[];
  /** Ids das linhas da estrutura que entram nesta etapa. */
  itens: string[];
  bens: BemDaEtapa[];
  apoio: TarefaApoio[];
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
export type Componente = { id: string; nome: string; ordem: number; ativo: boolean };
export type FichasTecnicasResposta = {
  fichas: FichaTecnica[];
  componentes: Componente[];
  podeEditar: boolean;
  /** Bloco E2: os cargos ligados a cada produto fabricado (posto no setor responsável ou nos lugares dele), com o nível de cada um. */
  cargosPorProduto: Record<string, CargoParaEtapa[]>;
  /** P-97, entrega 1: a marca de cada nome comum usado nas fichas (a da compra recente mais barata), por id do ingrediente. */
  marcas: Record<string, MarcaEscolhida>;
  /** Os nomes comuns (ingredientes) para a estrutura: nome (o da TACO), marcas e se está ativo. */
  ingredientes: { id: string; nome: string; ativo: boolean; produtoIds: string[]; tacoCodigo: number | null; tbcaCodigo: string | null }[];
};
/** O que a tela manda para criar ou editar (o esquema Zod do mesmo formato fica em ficha-tecnica-esquemas.ts). */
export type FichaTecnicaEntrada = Omit<FichaTecnica, "id" | "versao">;
export type ComponenteEntrada = { nome: string; ativo: boolean };

/* ---------- Etapas automáticas (PDF 4.2) ---------- */
/** O que a regra precisa saber de cada produto da estrutura. */
export type ProdutoDaFicha = { id: string; nome: string; base: boolean; unidade?: string | null; quantidadeIndividual?: number | null; unidadeIndividual?: string | null; /** P-92: peso de cada unidade (g) do ingrediente vendido por unidade (ovo = 50). */ pesoUnidadeG?: number | null; /** P-96: peso drenado de cada embalagem (G ou ML), menor que o conteúdo. */ pesoDrenado?: number | null; /** P-96: densidade (g por ml) do líquido; vazio = 1 (como a água). */ densidade?: number | null };

/** Insumos (comprados, sem a embalagem) e bases (produtos base) da estrutura. */
export function itensPorTipo(estrutura: readonly ItemEstrutura[], produto: (id: string) => ProdutoDaFicha | null | undefined) {
  const bases = estrutura.filter((x) => produto(x.produtoId)?.base);
  const insumos = estrutura.filter((x) => !produto(x.produtoId)?.base && x.componenteId !== COMPONENTE_EMBALAGEM);
  return { insumos, bases };
}

export function etapaVazia(id: string): EtapaFicha {
  return {
    id, automatica: null, processoId: null, processoAntigo: null, alvoComponenteId: null, localId: null, instrucao: "", faixaDe: null, faixaAte: null,
    gargalo: false, capacidadeMin: null, capacidadeMax: null, capacidadeUnidade: null, tempoMin: 0, tempoModo: "por_ciclo", acompanhamento: "com", minutosPresos: null,
    nivelMinimo: null, cargoKey: null, cargoNome: null, cargosAlternativos: [], itens: [], bens: [], apoio: []
  };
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
  novoId: (tipo: Automatica) => string
): EtapaFicha[] {
  const { insumos, bases } = itensPorTipo(estrutura, produto);
  let manuais = etapas.filter((e) => !e.automatica);
  const auto = (tipo: Automatica, itens: readonly ItemEstrutura[]): EtapaFicha[] => {
    if (!itens.length) return [];
    let antes = etapas.find((e) => e.automatica === tipo);
    if (!antes && manuais[0]?.processoId === PROCESSO_DA_AUTOMATICA[tipo]) {
      antes = manuais[0];
      manuais = manuais.slice(1);
    }
    const base = antes ?? etapaVazia(novoId(tipo));
    return [{ ...base, automatica: tipo, processoId: PROCESSO_DA_AUTOMATICA[tipo], processoAntigo: null, alvoComponenteId: null, itens: itens.map((x) => x.id) }];
  };
  return [...auto("pre_pesagem", insumos), ...auto("separar_bases", bases), ...manuais];
}

/* ---------- Peso, perda e ciclos ---------- */
const arred = (n: number, casas = 3) => {
  const f = 10 ** casas;
  return Math.round((n + Number.EPSILON) * f) / f;
};
/** Gramas de uma linha da estrutura: KG/G direto; LT/ML não pesam (null); UN pelo peso da unidade do produto (G ou KG). */
export function gramasDoItem(x: Pick<ItemEstrutura, "quantidade" | "unidade">, p?: ProdutoDaFicha | null): number | null {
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
    if (ui === "KG") return x.quantidade * Number(p.quantidadeIndividual) * 1000;
  }
  // P-92: o ingrediente por unidade sem peso no conteúdo (ovo, 360 UN na caixa) usa o peso de cada unidade do cadastro.
  if (u === "UN" && p && Number(p.pesoUnidadeG) > 0) return x.quantidade * Number(p.pesoUnidadeG);
  return null;
}
/**
 * PDF 8.1: peso bruto = soma da estrutura antes do processo, em kg, sem a embalagem. faltam = os itens que não dá para pesar (litro, unidade
 * sem peso): o peso sai parcial e diz o que falta.
 */
export function pesoBruto(estrutura: readonly ItemEstrutura[], produto: (id: string) => ProdutoDaFicha | null | undefined) {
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
export function perdaDeCoccao(brutoKg: number | null | undefined, finalKg: number | null | undefined) {
  if (!(Number(brutoKg) > 0) || finalKg == null || !(Number(finalKg) >= 0)) return null;
  const b = Number(brutoKg);
  const kg = arred(b - Number(finalKg));
  return { kg, pct: arred(kg / b, 4) };
}

/**
 * Base dentro de base sem ciclo (PDF 2.2): a estrutura de `produtoId` não pode chegar nele mesmo, direto ou por outras fichas. estruturaDe(id)
 * = os produtos das fichas do produto id (todas as fichas dele: qualquer uma pode virar a padrão). Devolve o caminho do ciclo ou null.
 */
export function cicloDeBases(produtoId: string, produtosDaEstrutura: readonly string[], estruturaDe: (id: string) => readonly string[]): string[] | null {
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
  /** P-97, entrega 1: o nome comum (ingrediente) e as marcas dele; null = não existe. Sem a função, a linha com ingrediente não é conferida. */
  ingrediente?: (id: string) => { nome: string; ativo: boolean; produtoIds: readonly string[] } | null | undefined;
};
const positivo = (v: unknown) => typeof v === "number" && Number.isFinite(v) && v > 0;
const naoNegativo = (v: unknown) => typeof v === "number" && Number.isFinite(v) && v >= 0;

/** Primeira coisa errada da ficha, em português, ou "" (PDF 12 e as regras que a ficha antiga já tinha). */
export function validarFichaTecnica(f: FichaTecnicaEntrada, ctx: ContextoFicha): string {
  const prod = ctx.produto(f.produtoId);
  if (!prod) return "Escolha o produto da ficha.";
  if (!ctx.fabricado(f.produtoId)) return "Ficha técnica é de produto de fabricação própria.";
  if (!f.nome.trim()) return 'Dê um nome à ficha (ex.: "Do zero", "Com kit").';
  if (!positivo(f.rende)) return "Informe quantas unidades a ficha rende.";
  if (f.producaoDe != null && !naoNegativo(f.producaoDe)) return "A produção mínima não pode ser negativa.";
  if (f.producaoAte != null && !naoNegativo(f.producaoAte)) return "A produção máxima não pode ser negativa.";
  if (f.producaoDe != null && f.producaoAte != null && f.producaoDe > f.producaoAte) return 'A produção "de" não pode ser maior que "até".';
  if (f.pesoFinalKg != null && !naoNegativo(f.pesoFinalKg)) return "O peso final não pode ser negativo.";
  if (f.pesoUnitarioG != null && !positivo(f.pesoUnitarioG)) return "O peso por unidade deve ser maior que zero (ou deixe em branco).";
  if (f.porcaoG != null && !positivo(f.porcaoG)) return "A porção da tabela nutricional deve ser maior que zero (ou deixe em branco).";
  if (f.padrao && !f.ativa) return "A ficha padrão precisa estar ativa.";

  // Estrutura (PDF 2 e 12: ficha sem ingrediente não salva).
  if (!f.estrutura.length) return "A ficha precisa de ao menos um ingrediente na estrutura.";
  const ids = new Set<string>();
  for (const [i, x] of f.estrutura.entries()) {
    const n = "Estrutura, linha " + (i + 1) + ": ";
    if (ids.has(x.id)) return n + "linha repetida.";
    ids.add(x.id);
    const c = ctx.componentes.find((k) => k.id === x.componenteId);
    if (!c) return n + "escolha o componente.";
    const p = ctx.produto(x.produtoId);
    if (!p) return n + "escolha o item (insumo ou produto base).";
    if (x.produtoId === f.produtoId) return n + "o produto não pode entrar na própria ficha.";
    if (COMPONENTES_SO_BASE.includes(x.componenteId) && !p.base) return n + c.nome.toLowerCase() + " é sempre um produto base (com ficha própria).";
    if (x.ingredienteId && ctx.ingrediente) {
      const ing = ctx.ingrediente(x.ingredienteId);
      if (!ing) return n + "o ingrediente (nome comum) não existe mais.";
      if (p.base) return n + "produto base entra pelo próprio produto, não pelo nome comum.";
      // A marca de referência é uma das marcas do nome comum; a que já estava gravada na linha continua (a marca pode ter saído dele).
      const antes = ctx.antes?.estrutura.find((y) => y.id === x.id);
      const jaEstava = antes && antes.ingredienteId === x.ingredienteId && antes.produtoId === x.produtoId;
      if (!jaEstava && !ing.produtoIds.includes(x.produtoId)) return n + `a marca escolhida não está no nome comum "${ing.nome}".`;
    }
    if (!positivo(x.quantidade)) return n + "a quantidade deve ser maior que zero.";
    // Demanda de 21/12, entrega 1 (Zé, 21/12: "fixa, sem escolher"): a unidade da linha é a do estoque no cadastro do produto. A linha que
    // já estava gravada com outra unidade (antes da regra) continua até alguém mexer nela.
    const unidadeP = String(p.unidade ?? "").trim().toUpperCase();
    const doCadastro = unidadeP === "L" ? "LT" : unidadeP;
    if (["UN", "KG", "LT"].includes(doCadastro) && String(x.unidade || "").toUpperCase() !== doCadastro) {
      const antes = ctx.antes?.estrutura.find((y) => y.id === x.id);
      const jaEstava = antes && antes.produtoId === x.produtoId && String(antes.unidade).toUpperCase() === String(x.unidade).toUpperCase();
      if (!jaEstava) return n + `a unidade vem do cadastro do produto (${doCadastro}).`;
    }
  }
  const ciclo = cicloDeBases(f.produtoId, f.estrutura.map((x) => x.produtoId), ctx.estruturaDe);
  if (ciclo) return "Base dentro de si mesma: " + ciclo.map((id) => ctx.produto(id)?.nome ?? id).join(" › ") + ". Tire o item que fecha o ciclo.";

  // Etapas (PDF 4, 5 e 12).
  if (!f.etapas.length) return "A ficha precisa de ao menos uma etapa.";
  const idsEtapa = new Set<string>();
  let gargalos = 0;
  for (const [i, e] of f.etapas.entries()) {
    const n = "Etapa " + (i + 1) + ": ";
    if (idsEtapa.has(e.id)) return n + "etapa repetida.";
    idsEtapa.add(e.id);
    if (!e.automatica && !e.processoId && !e.processoAntigo) return n + "escolha o processo.";
    if (e.processoId && !ctx.catalogo.some((p) => p.id === e.processoId)) return n + "o processo não está no catálogo.";
    if (e.alvoComponenteId && !ctx.componentes.some((k) => k.id === e.alvoComponenteId)) return n + "o componente da etapa não existe.";
    if (e.localId && !ctx.localExiste(e.localId)) return n + "o local não existe mais.";
    if (e.faixaDe != null && !naoNegativo(e.faixaDe)) return n + 'a faixa "de" não pode ser negativa.';
    if (e.faixaAte != null && !naoNegativo(e.faixaAte)) return n + 'a faixa "até" não pode ser negativa.';
    if (e.faixaDe != null && e.faixaAte != null && e.faixaDe > e.faixaAte) return n + 'a faixa "de" não pode ser maior que "até".';
    if (!naoNegativo(e.tempoMin)) return n + "o tempo não pode ser negativo.";
    if (!MODOS_TEMPO.includes(e.tempoModo)) return n + "diga se o tempo é fixo, por unidade ou por ciclo.";
    if (e.acompanhamento === "parcial") {
      if (e.minutosPresos == null || !naoNegativo(e.minutosPresos)) return n + "no acompanhamento parcial, informe quantos minutos a pessoa fica presa.";
      if (e.minutosPresos > e.tempoMin) return n + "os minutos presos não podem passar do tempo da etapa.";
    }
    if (e.capacidadeMin != null && !naoNegativo(e.capacidadeMin)) return n + "a capacidade mínima não pode ser negativa.";
    if (e.capacidadeMax != null && !positivo(e.capacidadeMax)) return n + "a capacidade máxima deve ser maior que zero.";
    if (e.capacidadeMin != null && e.capacidadeMax != null && e.capacidadeMin > e.capacidadeMax) return n + "a capacidade mínima passa da máxima.";
    if ((e.capacidadeMin != null || e.capacidadeMax != null) && !e.capacidadeUnidade) return n + "diga em que a capacidade é medida.";
    for (const it of e.itens) if (!ids.has(it)) return n + "um dos ingredientes da etapa não está na estrutura.";
    if (new Set(e.itens).size !== e.itens.length) return n + "ingrediente repetido na etapa.";
    if (e.bens.filter((b) => b.principal).length > 1) return n + "marque um só equipamento principal.";
    if (new Set(e.bens.map((b) => b.bemId)).size !== e.bens.length) return n + "equipamento repetido.";
    const etapaAntes = ctx.antes?.etapas.find((x) => x.id === e.id);
    for (const b of e.bens) {
      if (!ctx.bemExiste(b.bemId)) return n + "um dos equipamentos não existe mais no Patrimônio.";
      // PDF 12: a etapa só aceita equipamento ligado ao processo dela (o que já estava gravado com o mesmo processo continua).
      const jaEstava = etapaAntes && etapaAntes.processoId === e.processoId && etapaAntes.bens.some((x) => x.bemId === b.bemId);
      if (b.papel === "equipamento" && e.processoId && !jaEstava && !ctx.processosDoBem(b.bemId).includes(e.processoId)) {
        const nome = ctx.catalogo.find((p) => p.id === e.processoId)?.nome ?? "";
        return n + "o equipamento escolhido não faz " + nome.toLowerCase() + " (Patrimônio › Quais processos este equipamento faz?).";
      }
      // P-97, entrega 4: o tempo e o acompanhamento do bem.
      if (b.tempoMin != null) {
        if (!naoNegativo(b.tempoMin)) return n + "o tempo de um equipamento não pode ser negativo.";
        if (!b.acompanhamento || !b.tempoModo || !MODOS_TEMPO.includes(b.tempoModo))
          return n + "diga o acompanhamento e se o tempo é fixo, por unidade ou por ciclo.";
        if (b.acompanhamento === "parcial") {
          if (b.minutosPresos == null || !naoNegativo(b.minutosPresos)) return n + "no acompanhamento parcial, informe quanto tempo a pessoa fica presa.";
          if (b.minutosPresos > b.tempoMin) return n + "o tempo preso não pode passar do tempo do equipamento.";
        }
      }
    }
    if (e.gargalo) gargalos++;
    // P-97, entrega 3: o 5S da etapa.
    for (const [k, a] of e.apoio.entries()) {
      const q = "5S " + (k + 1) + ": ";
      if (!SENSOS_5S.includes(a.senso)) return n + q + "escolha o senso (utilização, organização, higiene, padronização ou disciplina).";
      if (!naoNegativo(a.tempoMin)) return n + q + "o tempo não pode ser negativo.";
      if (a.escopo === "ambiente" && a.tempoModo !== "fixo") return n + q + "no ambiente o tempo é fixo (não cresce com os ciclos).";
      if (a.escopo === "ambiente" || a.escopo === "ingrediente") {
        if (a.bemIds.length) return n + q + "equipamentos e utensílios só no 5S de equipamentos ou de utensílios.";
      } else {
        // Os bens das etapas da ficha (o 5S final da produção higieniza os utensílios de todas as etapas).
        const daFicha = new Set(f.etapas.flatMap((x) => x.bens.filter((b) => b.papel === a.escopo).map((b) => b.bemId)));
        if (a.bemIds.some((id) => !daFicha.has(id))) return n + q + "marque só " + (a.escopo === "equipamento" ? "equipamentos" : "utensílios") + " das etapas desta ficha.";
        if (new Set(a.bemIds).size !== a.bemIds.length) return n + q + "bem repetido.";
      }
    }
  }
  if (gargalos > 1) return "Marque um só equipamento principal (gargalo) na ficha.";
  return "";
}

/* ---------- Cópia das fichas antigas (cicluz-producao-v1 › fichas) ---------- */
type RecursoAntigo = {
  patrimonioId?: unknown; tempoMin?: unknown; acompanhamento?: unknown; cargoKey?: unknown; cargoNome?: unknown; cargosAlternativos?: unknown;
  nivel?: unknown; faixaDe?: unknown; faixaAte?: unknown; principal?: unknown;
};
type EtapaAntiga = { id?: unknown; processo?: unknown; parte?: unknown; faixaDe?: unknown; faixaAte?: unknown; localId?: unknown; instrucao?: unknown; ingredientes?: unknown; recursos?: unknown };
export type FichaAntiga = {
  id?: unknown; produtoId?: unknown; nome?: unknown; padrao?: unknown; ativa?: unknown; quantidadeBase?: unknown; producaoDe?: unknown; producaoAte?: unknown;
  rendimentoLiquido?: unknown; pesoUnitarioG?: unknown; porcaoG?: unknown; massaBaseId?: unknown; etapas?: unknown;
};
const txt = (v: unknown) => (typeof v === "string" ? v.trim() : "");
const num = (v: unknown): number | null => (v === null || v === undefined || v === "" || !Number.isFinite(Number(v)) ? null : Number(v));
const PARTE_PARA_COMPONENTE: Record<string, string> = { massa: COMPONENTE_MASSA, recheio: COMPONENTE_RECHEIO, cobertura: COMPONENTE_COBERTURA, ingrediente: COMPONENTE_INGREDIENTE };
/** Acompanhamento de antes (0 a 1) → com/sem/parcial; no parcial, minutos presos = tempo × percentual (o tempo da equipe fica igual). */
export function acompanhamentoDeAntes(valor: unknown, tempoMin: number): { acompanhamento: AcompanhamentoEtapa; minutosPresos: number | null } {
  const v = num(valor) ?? 1;
  if (v >= 1) return { acompanhamento: "com", minutosPresos: null };
  if (v <= 0) return { acompanhamento: "sem", minutosPresos: null };
  return { acompanhamento: "parcial", minutosPresos: arred(tempoMin * v, 2) };
}
const maior = (a: number | null, b: number | null) => (a == null ? b : b == null ? a : Math.max(a, b));
const menor = (a: number | null, b: number | null) => (a == null ? b : b == null ? a : Math.min(a, b));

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
export function fichaDeAntes(a: FichaAntiga, ctx: ContextoCopia): Omit<FichaTecnica, "versao"> | null {
  const id = txt(a.id);
  const produtoId = txt(a.produtoId);
  const rende = num(a.quantidadeBase);
  if (!id || !produtoId || !ctx.produtoExiste(produtoId) || !(rende != null && rende > 0)) return null;
  const massaBaseId = txt(a.massaBaseId);
  const pesoUnitarioG = num(a.pesoUnitarioG);
  const estrutura: ItemEstrutura[] = [];
  const etapas: EtapaFicha[] = [];
  const etapasAntigas = Array.isArray(a.etapas) ? (a.etapas as EtapaAntiga[]) : [];
  let gargaloUsado = false;
  const reservar = ctx.reservarId ?? ((x: string) => x);
  etapasAntigas.forEach((e, i) => {
    const idEtapa = reservar(txt(e.id) || id + "-e" + (i + 1));
    const proc = processoDaEtapa(txt(e.processo), ctx.catalogo);
    const noCatalogo = ctx.catalogo.some((p) => p.id === proc);
    const itens: string[] = [];
    (Array.isArray(e.ingredientes) ? (e.ingredientes as { produtoId?: unknown; quantidade?: unknown; unidade?: unknown }[]) : []).forEach((x, k) => {
      const pid = txt(x.produtoId);
      const q = num(x.quantidade);
      if (!pid || !ctx.produtoExiste(pid) || pid === produtoId || !(q != null && q > 0)) return;
      const linha = { id: reservar(idEtapa + "-i" + (k + 1)), componenteId: pid === massaBaseId ? COMPONENTE_MASSA : COMPONENTE_INGREDIENTE, produtoId: pid, quantidade: q, unidade: (txt(x.unidade) || "KG").slice(0, 10) };
      estrutura.push(linha);
      itens.push(linha.id);
    });
    const recursos = Array.isArray(e.recursos) ? (e.recursos as RecursoAntigo[]) : [];
    const linhas: (RecursoAntigo | null)[] = recursos.length ? recursos : [null];
    linhas.forEach((r, k) => {
      const tempoMin = Math.max(0, num(r?.tempoMin) ?? 0);
      const bem = txt(r?.patrimonioId);
      const nivel = txt(r?.nivel);
      const gargalo = Boolean(r?.principal) && Boolean(bem) && ctx.bemExiste(bem) && !gargaloUsado;
      if (gargalo) gargaloUsado = true;
      const alternativos = Array.isArray(r?.cargosAlternativos)
        ? (r!.cargosAlternativos as { cargoKey?: unknown; cargoNome?: unknown }[]).map((c) => ({ cargoKey: txt(c.cargoKey), cargoNome: txt(c.cargoNome) })).filter((c) => c.cargoKey || c.cargoNome).slice(0, 10)
        : [];
      const de = maior(num(e.faixaDe), num(r?.faixaDe));
      const ate = menor(num(e.faixaAte), num(r?.faixaAte));
      etapas.push({
        ...etapaVazia(k === 0 ? idEtapa : reservar(idEtapa + "-" + (k + 1))),
        processoId: noCatalogo ? proc : null,
        processoAntigo: noCatalogo ? null : txt(e.processo) || "sem-processo",
        alvoComponenteId: PARTE_PARA_COMPONENTE[txt(e.parte)] ?? null,
        localId: txt(e.localId) && ctx.localExiste(txt(e.localId)) ? txt(e.localId) : null,
        instrucao: k === 0 ? txt(e.instrucao).slice(0, 500) : "",
        // Faixa da etapa cruzada com a da linha; se ficar invertida (nunca valia junto), a linha fica sem faixa própria.
        faixaDe: de != null && ate != null && de > ate ? num(e.faixaDe) : de,
        faixaAte: de != null && ate != null && de > ate ? num(e.faixaAte) : ate,
        gargalo,
        tempoMin,
        ...acompanhamentoDeAntes(r?.acompanhamento, tempoMin),
        nivelMinimo: (NIVEIS_ETAPA as readonly string[]).includes(nivel) ? (nivel as NivelEtapa) : null,
        cargoKey: txt(r?.cargoKey) || null,
        cargoNome: txt(r?.cargoNome) || null,
        cargosAlternativos: alternativos,
        itens: k === 0 ? itens : [],
        bens: bem && ctx.bemExiste(bem) ? [{ bemId: bem, papel: "equipamento", principal: true }] : []
      });
    });
  });
  if (massaBaseId && ctx.produtoExiste(massaBaseId) && massaBaseId !== produtoId && !estrutura.some((x) => x.produtoId === massaBaseId) && pesoUnitarioG != null && pesoUnitarioG > 0) {
    estrutura.push({ id: reservar(id + "-massa"), componenteId: COMPONENTE_MASSA, produtoId: massaBaseId, quantidade: arred((rende * pesoUnitarioG) / 1000, 4), unidade: "KG" });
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
    pesoUnitarioG: pesoUnitarioG != null && pesoUnitarioG > 0 ? pesoUnitarioG : null,
    porcaoG: porcao != null && porcao > 0 ? porcao : null,
    estrutura,
    etapas
  };
}

/* ---------- P-97, entrega 1: a marca de cada nome comum ---------- */
/**
 * A ficha com a marca escolhida em cada linha que tem nome comum (a da compra recente mais barata, escolhida no servidor): o resto das
 * contas (conversão, peso, custo, baixa do estoque) segue lendo produtoId. Sem marca escolhida, fica a marca de referência da linha.
 */
export function comMarcas<F extends Pick<FichaTecnica, "estrutura">>(f: F, marcaDe: (x: ItemEstrutura) => string | null | undefined): F {
  return {
    ...f,
    estrutura: f.estrutura.map((x) => {
      const marca = x.ingredienteId ? marcaDe(x) : null;
      return marca && marca !== x.produtoId ? { ...x, produtoId: marca } : x;
    })
  };
}
/**
 * A marca de cada linha pela escolha do nome comum: veio de compra, vale a da compra. Sem compra (custo do cadastro), a linha fica com a
 * marca dela se essa marca tem custo no cadastro ("como hoje"); senão, a do cadastro escolhida. Sem custo nenhum, a da linha.
 */
export function marcaDaLinha(marcas: Readonly<Record<string, Pick<MarcaEscolhida, "produtoId" | "origem" | "marcasComCadastro">>> | null | undefined) {
  return (x: ItemEstrutura): string | null => {
    const m = x.ingredienteId ? marcas?.[x.ingredienteId] : undefined;
    if (!m || !m.produtoId || m.origem === "sem_custo") return null;
    if (m.origem === "compra_recente" || m.origem === "compra_antiga") return m.produtoId;
    return m.marcasComCadastro.includes(x.produtoId) ? x.produtoId : m.produtoId;
  };
}

/* ---------- A ficha no formato do motor da Produção do site (planoDaFicha, cronograma, custo, nutrição, ordens) ---------- */
export type FichaDoMotor = {
  id: string; produtoId: string; nome: string; padrao: boolean; ativa: boolean; quantidadeBase: number; producaoDe: number | null; producaoAte: number | null;
  rendimentoBruto: number | null; rendimentoLiquido: number | null; pesoUnitarioG: number | null; porcaoG: number | null; massaBaseId: string;
  etapas: {
    id: string; processo: string; parte: string; faixaDe: number | null; faixaAte: number | null; localId: string; instrucao: string; automatica: Automatica | null;
    ingredientes: { produtoId: string; quantidade: number; unidade: string; componenteId: string }[];
    recursos: {
      patrimonioId: string; tempoMin: number; acompanhamento: number; nivel: string;
      /** Bloco E2: quem pode fazer (cargos ligados ao produto com nível ≥ o mínimo da etapa); o cronograma escolhe a pessoa entre eles. */
      cargosAptos: { cargoId: string; cargoNome: string }[];
      principal: boolean; faixaDe: null; faixaAte: null; apoio?: string;
      /** C15: a capacidade de um ciclo gravada na etapa (para este produto); o motor só usa a do equipamento sem ela. */
      capacidade?: { valor: number; unidade: string } | null;
      /** P-97, entrega 4: false = o tempo não repete pelos ciclos (fixo, conta uma vez); true ou ausente = repete pelos ciclos. */
      porCiclo?: boolean;
      /** Demanda de 21/12, entrega 3: true = o tempo multiplica pela quantidade pedida (vale antes do porCiclo). */
      porUnidade?: boolean;
      /** P-97, entrega 4: roda junto com o recurso anterior (a etapa conta o maior do grupo). */
      junto?: boolean;
    }[];
  }[];
};
const PARTE_DO_COMPONENTE: Record<string, string> = { [COMPONENTE_MASSA]: "massa", [COMPONENTE_RECHEIO]: "recheio", [COMPONENTE_COBERTURA]: "cobertura", [COMPONENTE_INGREDIENTE]: "ingrediente" };
/** Fração do tempo em que a pessoa fica presa (o "acompanhamento" do motor): com = 1, sem = 0, parcial = minutos presos ÷ tempo. */
export function fracaoPresa(e: { acompanhamento?: AcompanhamentoEtapa | null; minutosPresos?: number | null; tempoMin?: number | null }): number {
  if (e.acompanhamento === "com") return 1;
  if (e.acompanhamento === "sem" || !e.acompanhamento) return 0;
  return Number(e.tempoMin) > 0 && e.minutosPresos != null ? Math.min(1, e.minutosPresos / Number(e.tempoMin)) : 0;
}
/**
 * P-97, entrega 4: os usos de tempo da etapa para tantos ciclos e tanta quantidade pedida. Com bens com tempo próprio, um uso por bem; senão,
 * a própria etapa. Cada tempo conta pelo modo dele (vezesDoTempo: fixo 1, por unidade a quantidade, por ciclo os ciclos; demanda de 21/12,
 * entrega 3). Os que rodam "junto com o anterior" formam grupo: a etapa conta o maior de cada grupo e soma os grupos. A pessoa fica presa em
 * cada uso pela fração do acompanhamento dele (soma).
 */
export function usosDaEtapa(e: EtapaFicha, ciclos: number, quantidade: number) {
  const comTempo = bensComTempo(e);
  const usos = comTempo.length
    ? comTempo.map((b) => {
        const minutos = Number(b.tempoMin) * vezesDoTempo(b.tempoModo, ciclos, quantidade);
        return { bemId: b.bemId as string | null, juntoAnterior: Boolean(b.juntoAnterior), acompanhamento: b.acompanhamento!, minutos, presaMin: minutos * fracaoPresa(b) };
      })
    : [(() => {
        const minutos = e.tempoMin * vezesDoTempo(e.tempoModo, ciclos, quantidade);
        return { bemId: null as string | null, juntoAnterior: false, acompanhamento: e.acompanhamento, minutos, presaMin: minutos * fracaoPresa(e) };
      })()];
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
  return { usos, producaoMin, presaMin: usos.reduce((s, u) => s + u.presaMin, 0) };
}
/**
 * Cada linha da estrutura conta UMA vez no motor (estoque, custo, peso da etapa): na primeira etapa não automática que a marca; se nenhuma
 * marca, na automática. A etapa vira um recurso (o equipamento principal, ou o primeiro, ou só mão de obra) e cada tarefa de apoio vira um
 * recurso sem equipamento, com a pessoa presa o tempo todo (PDF 5.3: entra no tempo da pessoa e no custo de mão de obra).
 */
/** C15: a capacidade de um ciclo gravada na etapa, no formato do motor (só peso e unidade repetem o processo lá). */
const capacidadeDoMotor = (e: EtapaFicha) =>
  e.capacidadeMax != null && e.capacidadeMax > 0 && (e.capacidadeUnidade === "KG" || e.capacidadeUnidade === "UN") ? { valor: e.capacidadeMax, unidade: e.capacidadeUnidade } : null;
/**
 * O modo do tempo no formato do motor (demanda de 21/12, entrega 3): por ciclo leva a capacidade e repete pelos ciclos; fixo conta uma vez
 * (porCiclo false, como o "independente"); por unidade multiplica pela quantidade pedida. doBem = o recurso de um bem com tempo próprio, que
 * sempre levou porCiclo (o da etapa não levava): o formato dos casos de antes fica idêntico.
 */
const modoNoMotor = (
  modo: ModoTempo,
  e: EtapaFicha,
  doBem: boolean
): { capacidade: { valor: number; unidade: string } | null; porCiclo?: boolean; porUnidade?: boolean } =>
  modo === "fixo"
    ? { capacidade: null, porCiclo: false }
    : modo === "por_unidade"
      ? { capacidade: null, porCiclo: false, porUnidade: true }
      : { capacidade: capacidadeDoMotor(e), ...(doBem ? { porCiclo: true } : {}) };
export function fichaParaMotor(
  ficha: Omit<FichaTecnica, "versao">,
  extras: { pesoBrutoKg?: number | null; cargosLigados?: readonly CargoParaEtapa[]; marcaDe?: (x: ItemEstrutura) => string | null | undefined } = {}
): FichaDoMotor {
  // P-97, entrega 1: o motor (ordens, baixa do estoque) usa a marca escolhida pela compra; a ordem guarda a que valia quando foi criada.
  const f = extras.marcaDe ? comMarcas(ficha, extras.marcaDe) : ficha;
  const dono = new Map<string, string>();
  for (const e of f.etapas.filter((x) => !x.automatica)) for (const it of e.itens) if (!dono.has(it)) dono.set(it, e.id);
  for (const e of f.etapas.filter((x) => x.automatica)) for (const it of e.itens) if (!dono.has(it)) dono.set(it, e.id);
  const massa = f.estrutura.find((x) => x.componenteId === COMPONENTE_MASSA);
  return {
    id: f.id, produtoId: f.produtoId, nome: f.nome, padrao: f.padrao, ativa: f.ativa, quantidadeBase: f.rende, producaoDe: f.producaoDe, producaoAte: f.producaoAte,
    rendimentoBruto: extras.pesoBrutoKg ?? null, rendimentoLiquido: f.pesoFinalKg, pesoUnitarioG: f.pesoUnitarioG, porcaoG: f.porcaoG, massaBaseId: massa ? massa.produtoId : "",
    etapas: f.etapas.map((e) => {
      const principal = e.bens.find((b) => b.principal) ?? e.bens.find((b) => b.papel === "equipamento") ?? e.bens[0] ?? null;
      // E2: sem cargo fixo; quem faz sai do nível mínimo da etapa e dos cargos ligados ao produto (o custo também sai do nível: E3, pergunta 8).
      // O cargo antigo gravado na etapa não vai para o motor.
      const aptos = quemPodeExecutar(extras.cargosLigados ?? [], e.nivelMinimo).aptos;
      const pessoa = { nivel: e.nivelMinimo ?? "", cargosAptos: aptos.map((c) => ({ cargoId: c.id, cargoNome: c.nome })) };
      return {
        id: e.id,
        processo: e.processoId ?? e.processoAntigo ?? "",
        parte: e.alvoComponenteId ? (PARTE_DO_COMPONENTE[e.alvoComponenteId] ?? "") : "",
        faixaDe: e.faixaDe, faixaAte: e.faixaAte, localId: e.localId ?? "", instrucao: e.instrucao, automatica: e.automatica,
        ingredientes: f.estrutura.filter((x) => dono.get(x.id) === e.id).map((x) => ({ produtoId: x.produtoId, quantidade: x.quantidade, unidade: x.unidade, componenteId: x.componenteId })),
        recursos: [
          // P-97, entrega 4: um recurso por bem com tempo ("junto" roda com o anterior); sem bem com tempo, a etapa vira um recurso (o
          // equipamento principal, ou só mão de obra), como antes. Demanda de 21/12, entrega 3: o modo do tempo vai ao motor (modoNoMotor).
          ...(bensComTempo(e).length
            ? bensComTempo(e).map((b, i) => ({
                patrimonioId: b.bemId, tempoMin: Number(b.tempoMin), acompanhamento: fracaoPresa(b), ...pessoa, principal: e.gargalo && b.bemId === principal?.bemId,
                faixaDe: null, faixaAte: null, ...modoNoMotor(b.tempoModo ?? "por_ciclo", e, true), junto: i > 0 && Boolean(b.juntoAnterior)
              }))
            : [{ patrimonioId: principal ? principal.bemId : "", tempoMin: e.tempoMin, acompanhamento: fracaoPresa(e), ...pessoa, principal: e.gargalo, faixaDe: null, faixaAte: null, ...modoNoMotor(e.tempoModo, e, false) }]),
          // P-97, entrega 3: o 5S por ciclo repete como a etapa (a mesma capacidade dá os mesmos lotes no motor); o fixo conta uma vez.
          ...e.apoio.map((a) => ({
            patrimonioId: "", tempoMin: a.tempoMin, acompanhamento: 1, ...pessoa, principal: false, faixaDe: null, faixaAte: null, apoio: nomeDo5S(a),
            capacidade: a.tempoModo === "por_ciclo" ? capacidadeDoMotor(e) : null
          }))
        ]
      };
    })
  };
}
