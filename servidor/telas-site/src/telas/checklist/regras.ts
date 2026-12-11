import type { GravacaoItem, ItemChecklist, ItemDefinido, Processo } from "@cicluz/shared/dp/checklist.ts";
import type { Pessoa } from "../../site/globais.ts";
import { dataBR, hoje } from "../../site/formato.ts";

// Regras de tela do checklist (admissão e demissão): de onde vem a situação de cada linha, o que está em aberto e o resumo da
// pessoa. Sem React e sem DOM, para testar sozinho (regras.test.ts).

export type Estado = "feito" | "na" | "andamento" | "pendente" | "atencao" | "bloqueado";
export type Situacao = { estado: Estado; texto: string };
/** Item da lista do shared (nome, fonte, situações manuais) com o que só a tela sabe: a tela de origem e o texto do "segue". */
export type ItemTela = ItemDefinido & { abrir?: (p: Pessoa) => void; segue?: string; etapa?: string };
export type Linha = Situacao & { def: ItemTela; m: ItemChecklist | null };
export type Resumo = { linhas: Linha[]; abertos: Linha[]; semDono: Linha[]; vencidos: Linha[]; completo: boolean };

/** Cor do selo (classes .pill do site) para cada estado. */
export const PILL: Record<Estado, string> = {
  feito: "p-green",
  na: "",
  andamento: "p-yellow",
  pendente: "p-yellow",
  atencao: "p-red",
  bloqueado: "p-red",
};

/** Itens do processo no shared, com o que a tela acrescenta a cada um. */
export const itensDaTela = (
  itens: readonly ItemDefinido[],
  extras: Partial<Record<string, Omit<ItemTela, keyof ItemDefinido>>>,
): ItemTela[] => itens.map((i) => ({ ...i, ...extras[i.id] }));

/** Item sem tela própria: o DP marca feito (com a data) ou não aplicável. */
export const manualFeito = (m: ItemChecklist | null | undefined): Situacao =>
  m?.situacao === "entregue"
    ? { estado: "feito", texto: "Feito em " + dataBR(m.concluidoEm) }
    : m?.situacao === "nao_aplicavel"
      ? { estado: "na", texto: "Não aplicável" }
      : { estado: "pendente", texto: "Pendente" };

export const aberto = (l: Situacao) => l.estado !== "feito" && l.estado !== "na";

/** O item aceita situação marcada à mão? Quando aceita "entregue", é um item que o DP marca como feito. */
export const temSituacaoManual = (def: ItemTela) => def.situacoes.length > 0;
export const marcaFeito = (def: ItemTela) => def.situacoes.includes("entregue");

export type Manuais = Map<string, ItemChecklist>;
export const chave = (colaboradorId: string, item: string) => colaboradorId + ":" + item;
export const indexar = (itens: ItemChecklist[]): Manuais =>
  new Map(itens.map((i) => [chave(i.colaboradorId, i.item), i]));

export function resumo(
  p: Pessoa,
  itens: ItemTela[],
  manuais: Manuais,
  situacao: (p: Pessoa, def: ItemTela, m: ItemChecklist | null) => Situacao,
  dia = hoje(),
): Resumo {
  const linhas = itens.map((def) => {
    const m = manuais.get(chave(p.id, def.id)) ?? null;
    return { def, m, ...situacao(p, def, m) };
  });
  const abertos = linhas.filter(aberto);
  return {
    linhas,
    abertos,
    semDono: abertos.filter((l) => !l.m?.responsavelId),
    vencidos: abertos.filter((l) => !!l.m?.prazo && l.m.prazo < dia),
    completo: !abertos.length,
  };
}

/** Frase ao lado da barra de progresso (que já mostra quantos faltam): só o que pede ação — sem responsável e prazo vencido. */
export const fraseDoResumo = (r: Resumo, textoCompleto: string) => {
  if (r.completo) return textoCompleto;
  const partes = [
    r.semDono.length ? r.semDono.length + " sem responsável" : "",
    r.vencidos.length ? r.vencidos.length + " com prazo vencido" : "",
  ].filter(Boolean);
  return partes.length ? "Atenção: " + partes.join(" · ") + "." : "Pendências com responsável e no prazo.";
};

/** O que vai ao servidor ao salvar a janela do item, ou a mensagem que impede a gravação (as mesmas da tela antiga). */
export function gravacao(
  campos: { situacao: string | null; concluidoEm: string; responsavelId: string; prazo: string; observacao: string },
  versao: number | null,
): { erro: string } | { corpo: GravacaoItem } {
  const s = (campos.situacao || null) as "entregue" | "nao_aplicavel" | null;
  const c = s === "entregue" ? campos.concluidoEm : null;
  const o = campos.observacao.trim();
  if (s === "entregue" && !c) return { erro: "Informe a data em que foi feito (DD/MM/AAAA)." };
  if (s === "nao_aplicavel" && !o) return { erro: "Diga na observação por que não se aplica." };
  return {
    corpo: {
      situacao: s,
      concluidoEm: c,
      responsavelId: campos.responsavelId || null,
      prazo: campos.prazo || null,
      observacao: o,
      versao,
    },
  };
}

export type { Processo };
