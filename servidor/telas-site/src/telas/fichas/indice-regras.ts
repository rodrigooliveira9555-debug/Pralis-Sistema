import { CAMPOS_DE_LISTA, CAMPOS_DE_TEXTO, DOCUMENTOS, GRUPOS, SECAO_DA_LISTA, listaDa, textoDa } from "./regras.ts";
import type { Ficha, Grupo } from "./tipos.ts";

// Índice da ficha do cargo e o que falta preencher (10/12/2026, pedido do Marco: telas do DP mais ricas e fáceis de usar). Regra pura:
// só olha o que já está gravado (vínculo do cargo na área, exigências marcadas e a ficha do cargo); não muda nada.

export type SecaoDoIndice = { id: string; titulo: string; faltam: string[] };

/** As listas da ficha agrupadas como a janela mostra (Atividades · Respeito e qualidade · Premiações, benefícios e carreira). */
function secoesDasListas() {
  const secoes: [string, [string, string][]][] = [];
  for (const c of CAMPOS_DE_LISTA) {
    if (SECAO_DA_LISTA[c[0]]) secoes.push([SECAO_DA_LISTA[c[0]]!, []]);
    secoes[secoes.length - 1]?.[1].push(c);
  }
  return secoes;
}

export function indiceDaFicha(o: {
  cbo: string;
  missao: string;
  autonomia: string;
  /** Quantos itens exigidos (ou entregas) há em cada grupo. */
  porGrupo: Record<Grupo, number>;
  ficha: Ficha | null;
  /** "Ficha da vaga" quando a pessoa escolheu uma vaga em "Ficha de" (a ficha é a do cargo com os itens próprios da vaga). */
  tituloDaFicha?: string;
}): SecaoDoIndice[] {
  const tituloDaFicha = o.tituloDaFicha || "Ficha do cargo";
  const ident: string[] = [];
  if (!o.cbo.trim()) ident.push("CBO");
  if (!o.missao.trim()) ident.push("Principal função");
  if (!o.autonomia.trim()) ident.push("Autonomia");
  const secoes: SecaoDoIndice[] = [{ id: "ficha-sec-identificacao", titulo: "Identificação e função", faltam: ident }];
  for (const [g, nome] of GRUPOS)
    secoes.push({ id: "ficha-sec-" + g, titulo: nome, faltam: o.porGrupo[g] ? [] : ["Nenhum item ainda"] });
  const c = o.ficha;
  if (!c) {
    secoes.push({ id: "ficha-sec-ficha", titulo: tituloDaFicha, faltam: ["Ficha do cargo ainda não preenchida"] });
    return secoes;
  }
  const faltam: string[] = [];
  for (const [k, n] of CAMPOS_DE_TEXTO) {
    const valor = k === "leaderDirect" ? c.leaderDirectJobId || c.leaderDirect || "" : textoDa(c, k);
    if (!String(valor).trim()) faltam.push(n);
  }
  if (!c.contractType) faltam.push("Tipo de contratação");
  for (const [k, n] of DOCUMENTOS) if (!textoDa(c, k)) faltam.push(n);
  for (const [secao, campos] of secoesDasListas()) {
    const vazios = campos.filter(([k]) => !listaDa(c, k).length).length;
    if (vazios === campos.length) faltam.push(secao);
    else if (vazios) faltam.push(secao + " (" + vazios + (vazios === 1 ? " campo vazio)" : " campos vazios)"));
  }
  if (!c.unitIds?.length) faltam.push("Áreas e setores do cargo");
  if (!c.jornadaIds?.length) faltam.push("Horários / escalas compatíveis");
  secoes.push({ id: "ficha-sec-ficha", titulo: tituloDaFicha, faltam });
  return secoes;
}
