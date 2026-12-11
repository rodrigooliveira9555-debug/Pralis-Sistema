import { z } from "zod";
import { processoDaEtapa, type ProcessoCatalogo } from "../patrimonio-dominio.ts";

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
export const NIVEIS_ETAPA = ["ajudante", "iniciante", "intermediario", "avancado", "especialista"] as const;
export type NivelEtapa = (typeof NIVEIS_ETAPA)[number];
export const NOMES_NIVEL: Record<NivelEtapa, string> = {
  ajudante: "Ajudante",
  iniciante: "Profissional iniciante",
  intermediario: "Profissional intermediário",
  avancado: "Profissional avançado",
  especialista: "Especialista"
};
export const ESCOPOS_APOIO = ["equipamento", "utensilio", "ingrediente"] as const;
export type EscopoApoio = (typeof ESCOPOS_APOIO)[number];
/** Sugestões da tarefa de apoio (PDF 5.3); a pessoa pode escrever outra. */
export const TAREFAS_APOIO_SUGERIDAS = ["Organizar", "Higienizar", "Separar"] as const;
export const UNIDADES_CAPACIDADE = ["KG", "LT", "UN", "UTS"] as const;
export const AUTOMATICAS = ["pre_pesagem", "separar_bases"] as const;
export type Automatica = (typeof AUTOMATICAS)[number];
/** O processo do catálogo (ids fixos da carga inicial, Bloco A) de cada etapa automática. */
export const PROCESSO_DA_AUTOMATICA: Record<Automatica, string> = { pre_pesagem: "proc-pre-pesar", separar_bases: "proc-separar-bases" };

/* ---------- Tipos ---------- */
export type ItemEstrutura = { id: string; componenteId: string; produtoId: string; quantidade: number; unidade: string };
export type BemDaEtapa = { bemId: string; papel: "equipamento" | "utensilio"; principal: boolean };
export type TarefaApoio = { id: string; tipo: string; escopo: EscopoApoio; tempoMin: number };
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
export type FichasTecnicasResposta = { fichas: FichaTecnica[]; componentes: Componente[]; podeEditar: boolean };

/* ---------- Entrada (Zod: o mesmo esquema na tela e no servidor) ---------- */
const idLivre = z.string().trim().min(1).max(80);
const numeroOuNulo = z.number().finite().nullable();
const texto = (max: number) => z.string().max(max);
export const itemEstruturaSchema = z.object({
  id: idLivre,
  componenteId: idLivre,
  produtoId: idLivre,
  quantidade: z.number().finite(),
  unidade: z.string().trim().min(1).max(10)
});
export const etapaFichaSchema = z.object({
  id: idLivre,
  automatica: z.enum(AUTOMATICAS).nullable(),
  processoId: idLivre.nullable(),
  processoAntigo: z.string().max(80).nullable(),
  alvoComponenteId: idLivre.nullable(),
  localId: idLivre.nullable(),
  instrucao: texto(500),
  faixaDe: numeroOuNulo,
  faixaAte: numeroOuNulo,
  gargalo: z.boolean(),
  capacidadeMin: numeroOuNulo,
  capacidadeMax: numeroOuNulo,
  capacidadeUnidade: z.enum(UNIDADES_CAPACIDADE).nullable(),
  tempoMin: z.number().finite(),
  acompanhamento: z.enum(ACOMPANHAMENTOS_ETAPA),
  minutosPresos: numeroOuNulo,
  nivelMinimo: z.enum(NIVEIS_ETAPA).nullable(),
  cargoKey: z.string().max(80).nullable(),
  cargoNome: z.string().max(120).nullable(),
  cargosAlternativos: z.array(z.object({ cargoKey: z.string().max(80), cargoNome: z.string().max(120) })).max(10),
  itens: z.array(idLivre).max(300),
  bens: z.array(z.object({ bemId: idLivre, papel: z.enum(["equipamento", "utensilio"]), principal: z.boolean() })).max(30),
  apoio: z.array(z.object({ id: idLivre, tipo: z.string().trim().min(1).max(40), escopo: z.enum(ESCOPOS_APOIO), tempoMin: z.number().finite() })).max(20)
});
export const fichaTecnicaEntradaSchema = z.object({
  produtoId: idLivre,
  nome: z.string().trim().min(1).max(60),
  padrao: z.boolean(),
  ativa: z.boolean(),
  rende: z.number().finite(),
  producaoDe: numeroOuNulo,
  producaoAte: numeroOuNulo,
  pesoFinalKg: numeroOuNulo,
  pesoUnitarioG: numeroOuNulo,
  porcaoG: numeroOuNulo,
  estrutura: z.array(itemEstruturaSchema).max(300),
  etapas: z.array(etapaFichaSchema).max(100)
});
export type FichaTecnicaEntrada = z.infer<typeof fichaTecnicaEntradaSchema>;
export const fichaTecnicaEdicaoSchema = fichaTecnicaEntradaSchema.extend({ versao: z.number().int().positive() });
export const componenteEntradaSchema = z.object({ nome: z.string().trim().min(1).max(40), ativo: z.boolean() });
export type ComponenteEntrada = z.infer<typeof componenteEntradaSchema>;

/* ---------- Etapas automáticas (PDF 4.2) ---------- */
/** O que a regra precisa saber de cada produto da estrutura. */
export type ProdutoDaFicha = { id: string; nome: string; base: boolean; unidade?: string | null; quantidadeIndividual?: number | null; unidadeIndividual?: string | null };

/** Insumos (comprados, sem a embalagem) e bases (produtos base) da estrutura. */
export function itensPorTipo(estrutura: readonly ItemEstrutura[], produto: (id: string) => ProdutoDaFicha | null | undefined) {
  const bases = estrutura.filter((x) => produto(x.produtoId)?.base);
  const insumos = estrutura.filter((x) => !produto(x.produtoId)?.base && x.componenteId !== COMPONENTE_EMBALAGEM);
  return { insumos, bases };
}

export function etapaVazia(id: string): EtapaFicha {
  return {
    id, automatica: null, processoId: null, processoAntigo: null, alvoComponenteId: null, localId: null, instrucao: "", faixaDe: null, faixaAte: null,
    gargalo: false, capacidadeMin: null, capacidadeMax: null, capacidadeUnidade: null, tempoMin: 0, acompanhamento: "com", minutosPresos: null,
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
  if (u === "UN" && p && Number(p.quantidadeIndividual) > 0) {
    const ui = String(p.unidadeIndividual || "").toUpperCase();
    if (ui === "G") return x.quantidade * Number(p.quantidadeIndividual);
    if (ui === "KG") return x.quantidade * Number(p.quantidadeIndividual) * 1000;
  }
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
    if (!positivo(x.quantidade)) return n + "a quantidade deve ser maior que zero.";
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
    }
    if (e.gargalo) gargalos++;
    for (const [k, a] of e.apoio.entries()) {
      if (!a.tipo.trim()) return n + "tarefa de apoio " + (k + 1) + " sem nome.";
      if (!naoNegativo(a.tempoMin)) return n + "o tempo da tarefa de apoio não pode ser negativo.";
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

/* ---------- A ficha no formato do motor da Produção do site (planoDaFicha, cronograma, custo, nutrição, ordens) ---------- */
export type FichaDoMotor = {
  id: string; produtoId: string; nome: string; padrao: boolean; ativa: boolean; quantidadeBase: number; producaoDe: number | null; producaoAte: number | null;
  rendimentoBruto: number | null; rendimentoLiquido: number | null; pesoUnitarioG: number | null; porcaoG: number | null; massaBaseId: string;
  etapas: {
    id: string; processo: string; parte: string; faixaDe: number | null; faixaAte: number | null; localId: string; instrucao: string; automatica: Automatica | null;
    ingredientes: { produtoId: string; quantidade: number; unidade: string; componenteId: string }[];
    recursos: {
      patrimonioId: string; tempoMin: number; acompanhamento: number; cargoKey: string; cargoNome: string; cargosAlternativos: CargoDaEtapa[]; nivel: string;
      principal: boolean; faixaDe: null; faixaAte: null; apoio?: string;
    }[];
  }[];
};
const PARTE_DO_COMPONENTE: Record<string, string> = { [COMPONENTE_MASSA]: "massa", [COMPONENTE_RECHEIO]: "recheio", [COMPONENTE_COBERTURA]: "cobertura", [COMPONENTE_INGREDIENTE]: "ingrediente" };
/** Fração do tempo em que a pessoa fica presa (o "acompanhamento" do motor): com = 1, sem = 0, parcial = minutos presos ÷ tempo. */
export function fracaoPresa(e: Pick<EtapaFicha, "acompanhamento" | "minutosPresos" | "tempoMin">): number {
  if (e.acompanhamento === "com") return 1;
  if (e.acompanhamento === "sem") return 0;
  return e.tempoMin > 0 && e.minutosPresos != null ? Math.min(1, e.minutosPresos / e.tempoMin) : 0;
}
/**
 * Cada linha da estrutura conta UMA vez no motor (estoque, custo, peso da etapa): na primeira etapa não automática que a marca; se nenhuma
 * marca, na automática. A etapa vira um recurso (o equipamento principal, ou o primeiro, ou só mão de obra) e cada tarefa de apoio vira um
 * recurso sem equipamento, com a pessoa presa o tempo todo (PDF 5.3: entra no tempo da pessoa e no custo de mão de obra).
 */
export function fichaParaMotor(f: Omit<FichaTecnica, "versao">, extras: { pesoBrutoKg?: number | null } = {}): FichaDoMotor {
  const dono = new Map<string, string>();
  for (const e of f.etapas.filter((x) => !x.automatica)) for (const it of e.itens) if (!dono.has(it)) dono.set(it, e.id);
  for (const e of f.etapas.filter((x) => x.automatica)) for (const it of e.itens) if (!dono.has(it)) dono.set(it, e.id);
  const massa = f.estrutura.find((x) => x.componenteId === COMPONENTE_MASSA);
  return {
    id: f.id, produtoId: f.produtoId, nome: f.nome, padrao: f.padrao, ativa: f.ativa, quantidadeBase: f.rende, producaoDe: f.producaoDe, producaoAte: f.producaoAte,
    rendimentoBruto: extras.pesoBrutoKg ?? null, rendimentoLiquido: f.pesoFinalKg, pesoUnitarioG: f.pesoUnitarioG, porcaoG: f.porcaoG, massaBaseId: massa ? massa.produtoId : "",
    etapas: f.etapas.map((e) => {
      const principal = e.bens.find((b) => b.principal) ?? e.bens.find((b) => b.papel === "equipamento") ?? e.bens[0] ?? null;
      const pessoa = { cargoKey: e.cargoKey ?? "", cargoNome: e.cargoNome ?? "", cargosAlternativos: e.cargosAlternativos, nivel: e.nivelMinimo ?? "" };
      return {
        id: e.id,
        processo: e.processoId ?? e.processoAntigo ?? "",
        parte: e.alvoComponenteId ? (PARTE_DO_COMPONENTE[e.alvoComponenteId] ?? "") : "",
        faixaDe: e.faixaDe, faixaAte: e.faixaAte, localId: e.localId ?? "", instrucao: e.instrucao, automatica: e.automatica,
        ingredientes: f.estrutura.filter((x) => dono.get(x.id) === e.id).map((x) => ({ produtoId: x.produtoId, quantidade: x.quantidade, unidade: x.unidade, componenteId: x.componenteId })),
        recursos: [
          { patrimonioId: principal ? principal.bemId : "", tempoMin: e.tempoMin, acompanhamento: fracaoPresa(e), ...pessoa, principal: e.gargalo, faixaDe: null, faixaAte: null },
          ...e.apoio.map((a) => ({ patrimonioId: "", tempoMin: a.tempoMin, acompanhamento: 1, ...pessoa, principal: false, faixaDe: null, faixaAte: null, apoio: a.tipo }))
        ]
      };
    })
  };
}
