// Ficha do Produto de Produção — regras PURAS (sem zod, sem dependências), escritas uma vez e usadas pela API, pela tela nova (React)
// e, por arquivo gerado, pelo site antigo: dist/producao/ficha-regras.js (window.CicluzFichaRegras), gerado por
// servidor/scripts/gerar-regras-ficha.mjs. Não edite o gerado; edite aqui e gere de novo.

export type UnidadeFicha = "un" | "kg";
/* ---------- Quantidade do pedido (Bloco C) ---------- */

/** E1.20: opções de pedido mínimo geradas pelo E1.13 ("1 ASSADEIRA 70X60 = 30 un"). */
export function opcoesDeMinimo(utensilios: readonly { utensilioId: string; nome: string; quantidade: number }[], unidade: UnidadeFicha) {
  return utensilios
    .filter((u) => u.quantidade > 0)
    .map((u) => ({ utensilioId: u.utensilioId, quantidade: u.quantidade, rotulo: `1 ${u.nome} = ${numero(u.quantidade)} ${unidade}` }));
}

/** RN05 / E1.21: a quantidade respeita o mínimo e, com "múltiplos", sai em múltiplos dele; o máximo pode passar de um ciclo. */
export function conferirQuantidade(
  quantidade: number | null | undefined,
  regra: { minimo: number | null; multiplo: boolean; maximo: number | null }
): string {
  if (quantidade == null) return "";
  if (!(quantidade > 0)) return "A quantidade deve ser maior que zero.";
  if (regra.minimo != null && quantidade < regra.minimo - 1e-9) return `A quantidade não pode ser menor que o mínimo (${numero(regra.minimo)}).`;
  if (regra.minimo != null && regra.multiplo) {
    const vezes = quantidade / regra.minimo;
    if (Math.abs(vezes - Math.round(vezes)) > 1e-6) return `A quantidade sai em múltiplos de ${numero(regra.minimo)} (${numero(regra.minimo)}, ${numero(regra.minimo * 2)}, ${numero(regra.minimo * 3)}…).`;
  }
  if (regra.maximo != null && quantidade > regra.maximo + 1e-9) return `A quantidade não pode passar do máximo (${numero(regra.maximo)}).`;
  return "";
}

/**
 * RN06 / E1.23: quantos ciclos o pedido dá, no utensílio padrão (quantidade ÷ (o que cabe no utensílio × utensílios por ciclo)).
 * Só informa: não arredonda nem sugere completar (a produção monta as fornadas reais, misturando produtos — RN07).
 */
export function ciclosDoPedido(quantidade: number, porUtensilio: number, utensiliosPorCiclo: number): number | null {
  if (!(quantidade > 0) || !(porUtensilio > 0) || !(utensiliosPorCiclo > 0)) return null;
  return quantidade / (porUtensilio * utensiliosPorCiclo);
}
/** Contínuo (E1.14): quantas horas o pedido leva na capacidade por hora. */
export function horasDoPedido(quantidade: number, capacidadeHora: number): number | null {
  if (!(quantidade > 0) || !(capacidadeHora > 0)) return null;
  return quantidade / capacidadeHora;
}
/** Texto de E1.23: "Isso equivale a 1,5 ciclo." / "Isso equivale a 2 ciclos." */
export function textoCiclos(ciclos: number | null): string {
  if (ciclos == null) return "";
  const n = Math.round(ciclos * 100) / 100;
  return `Isso equivale a ${numero(n)} ${n === 1 ? "ciclo" : "ciclos"}.`;
}

/**
 * RN10 / E1.34: horário limite do pedido por leitura reversa (fim da janela − tempo total de processo). Devolve "HH:MM" e se cai
 * no dia anterior; sem tempo (ficha incompleta), null — o horário é manual, com o aviso de RN11.
 */
export function horarioLimite(janelaFim: string, tempoTotalMin: number | null): { hora: string; diaAnterior: boolean } | null {
  if (tempoTotalMin == null || !(tempoTotalMin > 0) || !/^\d{2}:\d{2}$/.test(janelaFim)) return null;
  const [h, m] = janelaFim.split(":").map(Number) as [number, number];
  let total = h * 60 + m - Math.ceil(tempoTotalMin);
  const diaAnterior = total < 0;
  total = ((total % 1440) + 1440) % 1440;
  return { hora: `${String(Math.floor(total / 60)).padStart(2, "0")}:${String(total % 60).padStart(2, "0")}`, diaAnterior };
}

/* ---------- Equipamento e utensílios (Bloco B), a partir do Patrimônio ---------- */
type CicloDoBem = { tipo?: unknown; unidade?: unknown; utensilioId?: unknown; maximo?: unknown };
type Equivalencia = { utensilioId?: unknown; quantidade?: unknown };
type BemParaFicha = { id: string; dados: Record<string, unknown> };

const lista = <T>(v: unknown): T[] => (Array.isArray(v) ? (v as T[]) : []);
/**
 * Como o equipamento conta o que faz:
 * - contínuo: só ciclos contínuos, produz por hora (E1.14);
 * - ciclo: fornada contada em utensílios (ex.: 8 assadeiras), pede o que cabe em cada utensílio (E1.12/E1.13);
 * - batida: ciclo em peso, volume ou unidade, sem utensílio (masseira 40 kg, fritadeira 20 L; P-76). Pede só o mínimo e o máximo.
 */
export function modoDoEquipamento(bem: BemParaFicha): "ciclo" | "continuo" | "batida" {
  const ciclos = lista<CicloDoBem>(bem.dados["ciclos"]);
  if (ciclos.length > 0 && ciclos.every((c) => c.tipo === "continuo")) return "continuo";
  return ciclos.some((c) => c.tipo === "discreto" && c.unidade === "UTS") ? "ciclo" : "batida";
}
/** Batida: o máximo de uma batida e a unidade dela (ex.: 40 KG), para dizer "isso dá N batidas". */
export function capacidadeDaBatida(bem: BemParaFicha): { maximo: number; unidade: string } | null {
  const c = lista<CicloDoBem>(bem.dados["ciclos"]).find((x) => x.tipo === "discreto" && Number(x.maximo) > 0);
  return c ? { maximo: Number(c.maximo), unidade: String(c.unidade ?? "") } : null;
}
/** 1 deste utensílio = N daquele (equivalência cadastrada em qualquer um dos dois; P-71 F1). */
function fatorUtensilio(deId: string, paraId: string, bens: readonly BemParaFicha[]): number | null {
  if (deId === paraId) return 1;
  const por = (x: string) => bens.find((b) => b.id === x);
  const direto = lista<Equivalencia>(por(deId)?.dados["equivalencias"]).find((e) => e.utensilioId === paraId);
  if (direto && Number(direto.quantidade) > 0) return Number(direto.quantidade);
  const inverso = lista<Equivalencia>(por(paraId)?.dados["equivalencias"]).find((e) => e.utensilioId === deId);
  if (inverso && Number(inverso.quantidade) > 0) return 1 / Number(inverso.quantidade);
  return null;
}
/** Quantos utensílios deste tipo cabem num ciclo do equipamento (ex.: forno turbo = 8 de 70x60 ou 16 de 70x30). */
export function utensiliosPorCiclo(equipamento: BemParaFicha, utensilioId: string, bens: readonly BemParaFicha[]): number | null {
  for (const c of lista<CicloDoBem>(equipamento.dados["ciclos"])) {
    if (c.tipo !== "discreto" || c.unidade !== "UTS" || typeof c.utensilioId !== "string" || !(Number(c.maximo) > 0)) continue;
    const f = fatorUtensilio(c.utensilioId, utensilioId, bens);
    if (f != null) return Math.round(Number(c.maximo) * f * 1000) / 1000;
  }
  return null;
}

const numero = (n: number) => n.toLocaleString("pt-BR", { maximumFractionDigits: 3 });


/* ---------- Para o motor da Produção (passo 5) ---------- */
type RegraDePedido = { minimo: number | null; multiplo: boolean; maximo: number | null };
/** Passo do pedido: com "múltiplos", o mínimo; sem, não há passo (qualquer quantidade a partir do mínimo). */
export function passoDaRegra(r: RegraDePedido | null | undefined): number {
  return r && r.multiplo && r.minimo != null && r.minimo > 0 ? r.minimo : 0;
}
/**
 * O que falta produzir, arredondado PARA CIMA à regra: nunca abaixo do mínimo e, com "múltiplos", no próximo múltiplo dele; o máximo
 * da Ficha limita. Zero continua zero (nada a produzir).
 */
export function arredondarAoPedido(quantidade: number, r: RegraDePedido | null | undefined): number {
  if (!(quantidade > 0)) return 0;
  if (!r) return quantidade;
  let q = Math.max(quantidade, r.minimo ?? 0);
  const p = passoDaRegra(r);
  if (p) q = Math.ceil(q / p - 1e-9) * p;
  if (r.maximo != null && q > r.maximo + 1e-9) q = p ? Math.floor(r.maximo / p + 1e-9) * p : r.maximo;
  return Math.round(q * 1000) / 1000;
}
/**
 * P-76 (call de 04/12/2026): duas regras de pedido. No "pede ao estoque", a loja pede ao estoque de N em N (pedidoLoja; vazio = de 1
 * em 1), sem o máximo da produção; o estoque pede à produção pela regra da Ficha (ex.: 1 assadeira de 30). Nos outros modelos, a loja
 * pede direto pela regra da Ficha.
 */
export function regraDaLoja<R extends RegraDePedido & { modelo?: string | null; pedidoLoja?: number | null; utensilioPadraoId?: string | null }>(r: R): R {
  if (r.modelo !== "estoque") return r;
  return { ...r, minimo: r.pedidoLoja != null && r.pedidoLoja > 0 ? r.pedidoLoja : 1, multiplo: true, maximo: null, utensilioPadraoId: null };
}
/* ---------- Etapas 2 a 4 no cadastro de produtos (passo 6; P-72 resposta 8, opção a: um caminho só) ---------- */
type ProdutoParaEtapas = { tipo?: string | null; origem?: string | null; papelProducao?: string | null };
/** O produto nasceu (ou foi migrado) na Ficha: os campos da Etapa 1 só mudam lá. */
export const ehFabricado = (p: ProdutoParaEtapas) => p.origem === "fabricado";
/** P-72 resposta 1: o produto base nunca é vendido (sem preço, sem local de venda, sem promoção). */
export const ehVendido = (p: ProdutoParaEtapas) => !(p.origem === "fabricado" && p.papelProducao === "base");
/** Promoção: o produto de revenda e, desde a Ficha, o fabricado final ("liberar para o fabricado"). */
export const aceitaPromocao = (p: ProdutoParaEtapas) => (p.origem === "fabricado" ? p.papelProducao === "final" : p.tipo === "revenda");
/** O que, no fabricado, é da Etapa 1 da Ficha: no cadastro de produtos fica só para ler. */
export const CAMPOS_DA_FICHA = "situação, nome, marca, foto, grupo e estoque mínimo e máximo";

/*
 * G3.07 / E2.03: os locais de venda são os balcões e vitrines do Patrimônio, em ordem (1 = primário, 2 = secundário…): os bens do
 * grupo "Vitrines / Balcões" (subgrupo de RET › Investimento, pelo id), que não estejam inativos nem baixados.
 */
export const GRUPO_LOCAIS_DE_VENDA = "ret-g0s8";
export const MAX_LOCAIS_VENDA = 10;
export function ehLocalDeVenda(situacao: string | null | undefined, subgrupoRetId: unknown): boolean {
  return subgrupoRetId === GRUPO_LOCAIS_DE_VENDA && situacao !== "inativo" && situacao !== "baixado";
}
/** Nome de cada posição na lista de locais de venda. */
export function nomeDaOrdem(i: number): string {
  return ["Primário", "Secundário", "Terciário"][i] ?? `${i + 1}º`;
}

/** RN01/RN02: por que o produto ainda não pode ser pedido à produção ('' = pode). */
export function motivoSemPedido(nome: string, r: { situacaoFicha: "pendente" | "completa" } | null | undefined): string {
  if (!r) return `Faça a Etapa 1 da Ficha do Produto de ${nome} (como se pede) antes de pedir à produção.`;
  if (r.situacaoFicha !== "completa") return `A ficha de ${nome} está pendente: falta a ficha técnica (processo produtivo). Só gera ordem de produção com a ficha completa.`;
  return "";
}
