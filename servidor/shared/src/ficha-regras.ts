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

const duracao = (min: number) => {
  const t = Math.ceil(min);
  return t < 60 ? `${t} min` : `${Math.floor(t / 60)} h${t % 60 ? ` ${String(t % 60).padStart(2, "0")} min` : ""}`;
};
/**
 * RN10 na tela do Como se pede: a sugestão do horário limite pela ficha técnica, para uma quantidade. Ex.: "Pela ficha técnica, 630 un
 * levam 2 h 10 min: pedir até 05:50." Sem janela ou sem tempo, null (o campo fica manual, com o aviso de RN11).
 */
export function sugestaoDeHorarioLimite(
  janelaFim: string,
  tempoTotalMin: number | null,
  quantidade: number,
  unidade: string,
): { hora: string; texto: string } | null {
  const h = horarioLimite(janelaFim, tempoTotalMin);
  if (!h || tempoTotalMin == null) return null;
  const q = numero(Math.round(quantidade * 1000) / 1000);
  const quando = h.diaAnterior ? `${h.hora} do dia anterior` : h.hora;
  return { hora: h.hora, texto: `Pela ficha técnica, ${q} ${unidade} levam ${duracao(tempoTotalMin)}: pedir até ${quando}.` };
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
/* ---------- O fabricado no cadastro de produtos (Ficha, Bloco B: o produto nasce no cadastro, a Ficha só lê) ---------- */
type ProdutoParaEtapas = { tipo?: string | null; origem?: string | null; papelProducao?: string | null };
/** Produto de fabricação própria (grupo FAB. PRÓPRIA PROD FINAL ou BASE): tem a etapa "Como se pede" no cadastro e a Ficha. */
export const ehFabricado = (p: ProdutoParaEtapas) => p.origem === "fabricado";
/** P-72 resposta 1: o produto base nunca é vendido (sem preço, sem local de venda, sem promoção). */
export const ehVendido = (p: ProdutoParaEtapas) => !(p.origem === "fabricado" && p.papelProducao === "base");
/** Promoção: o produto de revenda e, desde a Ficha, o fabricado final ("liberar para o fabricado"). */
export const aceitaPromocao = (p: ProdutoParaEtapas) => (p.origem === "fabricado" ? p.papelProducao === "final" : p.tipo === "revenda");

/* ---------- Situação e prazo da ficha (B5 e B6; pergunta 5 do plano em aberto) ---------- */
/**
 * B5: pendente → básica → completa. Quando a ficha é "básica" é a pergunta 5 do Rodrigo: até a resposta, nenhum produto fica básica
 * (Zé, 10/12/2026: "só preparar"); completa = o Como se pede e uma ficha técnica ativa (Zé, 02/12/2026); senão, pendente.
 */
export const SITUACOES_FICHA = ["pendente", "basica", "completa"] as const;
export type SituacaoFicha = (typeof SITUACOES_FICHA)[number];
const palavraDaSituacao = (s: string | null | undefined) => (s === "completa" ? "completa" : s === "basica" ? "básica" : "pendente");
export const rotuloDaSituacao = (s: string | null | undefined) => "Ficha " + palavraDaSituacao(s);
/**
 * B6: o prazo para completar a ficha do produto que já é vendido. Só avisa (o que acontece ao vencer é a pergunta 5: nada trava).
 * Devolve o aviso ('' = sem aviso: sem prazo ou ficha completa) e se venceu. Datas em ISO (AAAA-MM-DD); o texto em DD/MM/AA.
 */
export function avisoDoPrazo(prazo: string | null | undefined, situacao: string | null | undefined, hoje: string): { texto: string; vencido: boolean } {
  if (!prazo || situacao === "completa" || !/^\d{4}-\d{2}-\d{2}/.test(prazo)) return { texto: "", vencido: false };
  const [a, m, d] = prazo.slice(0, 10).split("-");
  const data = `${d}/${m}/${a!.slice(2)}`;
  const vencido = prazo.slice(0, 10) < hoje.slice(0, 10);
  return { texto: vencido ? `O prazo para completar a ficha venceu em ${data}.` : `Completar a ficha até ${data}.`, vencido };
}

/* ---------- RN01/RN02 com o B7: a ficha incompleta só não gera a ordem automática ---------- */
type RegraParaPedido = { situacaoFicha: string } | null | undefined;
/** Por que o produto não pode ser pedido à produção nem à mão ('' = pode): sem o Como se pede não há mínimo, múltiplos nem utensílio. */
export function motivoSemPedido(nome: string, r: RegraParaPedido): string {
  if (!r) return `Falta o Como se pede de ${nome} (MER - Produtos, cadastro do produto) para pedir à produção.`;
  return "";
}
/** B7: a ordem que o sistema gera sozinho (reposição automática ou semiautomática, pedido fixo do estoque de horário, massa do base) só com a ficha completa. */
export function motivoSemOrdemAutomatica(nome: string, r: RegraParaPedido): string {
  const m = motivoSemPedido(nome, r);
  if (m) return m;
  if (r!.situacaoFicha !== "completa") return `A ficha de ${nome} está ${palavraDaSituacao(r!.situacaoFicha)}: a ordem automática só sai com a ficha completa. O pedido manual continua.`;
  return "";
}
/** B7: o aviso do pedido manual de um produto com a ficha incompleta ('' = completa ou sem o Como se pede, que já tem o motivo). */
export function avisoFichaIncompleta(nome: string, r: RegraParaPedido): string {
  if (!r || r.situacaoFicha === "completa") return "";
  return `A ficha de ${nome} está ${palavraDaSituacao(r.situacaoFicha)}: o pedido manual segue, mas a ordem automática só sai com a ficha completa.`;
}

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
