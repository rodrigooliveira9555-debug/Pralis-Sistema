import { dobrar } from "../../site/formato.ts";

// Referências de Pagamento: os tipos e qual valor está em vigor. Nada vem preenchido e nada é calculado aqui: a regra de cálculo precisa
// ser confirmada com a empresa. Um valor novo do mesmo setor e tipo começa na data dele; os anteriores ficam de histórico.

export type Tipo = "trial" | "daily" | "double" | "overtime" | "transport";
export type Referencia = {
  id: string;
  sector: string;
  kind: Tipo;
  valueCents: number;
  /** Início da vigência, AAAA-MM-DD. */
  from: string;
  source: string;
  notes: string;
  createdAt: string;
  cancelledAt?: string;
};
export const TIPOS: { id: Tipo; nome: string; unidade: string }[] = [
  { id: "trial", nome: "Período de teste", unidade: "por dia" },
  { id: "daily", nome: "Diária", unidade: "por dia" },
  { id: "double", nome: "Dobra", unidade: "por dobra" },
  { id: "overtime", nome: "Hora extra", unidade: "por hora" },
  { id: "transport", nome: "Vale-transporte", unidade: "por vale" },
];
export const tipoDe = (id: string) => TIPOS.find((t) => t.id === id) ?? { id, nome: id, unidade: "" };

/** O valor em vigor de um setor e tipo no dia; null se a tabela oficial não foi informada. */
export const emVigor = (lista: Referencia[], setor: string, tipo: string, dia: string) =>
  lista
    .filter((r) => !r.cancelledAt && dobrar(r.sector) === dobrar(setor) && r.kind === tipo && r.from <= dia)
    .sort((a, b) => a.from.localeCompare(b.from) || a.createdAt.localeCompare(b.createdAt))
    .at(-1) ?? null;

export const paraLista = (lista: Referencia[]) =>
  lista
    .filter((r) => !r.cancelledAt)
    .sort(
      (a, b) =>
        a.sector.localeCompare(b.sector, "pt-BR") || a.kind.localeCompare(b.kind) || b.from.localeCompare(a.from),
    );

export function situacao(r: Referencia, lista: Referencia[], hoje: string): [texto: string, cor: string] {
  if (emVigor(lista, r.sector, r.kind, hoje)?.id === r.id) return ["Vigente", "p-green"];
  return r.from > hoje ? ["Programada", "p-yellow"] : ["Substituída", ""];
}

/** O que falta para salvar, tudo de uma vez. */
export function faltas(c: { setor: string; valor: number | null; de: string; fonte: string }) {
  const erros: string[] = [];
  if (!c.setor) erros.push("Informe o setor.");
  if (c.valor === null) erros.push("Informe o valor da tabela oficial.");
  if (!c.de) erros.push("Informe o início da vigência (DD/MM/AAAA).");
  if (!c.fonte) erros.push("Informe a fonte da informação.");
  return erros.join(" ");
}
