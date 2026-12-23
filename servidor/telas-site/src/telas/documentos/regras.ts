import type { ArquivoGuardado } from "../exames/tipos.ts";
import { CATEGORIAS } from "./categorias.ts";

// A situação dos documentos: anexar nunca conclui; só a conferência do DP conclui, e só o DP marca "não aplicável".

export type VersaoAnterior = {
  files: ArquivoGuardado[];
  receivedAt?: string | null;
  checkedAt?: string | null;
  checkedBy?: string;
  endedAt: string;
  reason: "substituído" | "removido";
};
export type AssinaturaExterna = {
  signer?: string;
  contact?: string;
  modality?: string;
  status?: "prepared" | "external";
  preparedAt?: string;
  preparedBy?: string;
  externalId?: string;
  signedAt?: string;
  finalFile?: ArquivoGuardado;
  evidence?: ArquivoGuardado | null;
  evidenceNote?: string;
  registeredAt?: string;
  registeredBy?: string;
};
export type Registro = {
  id: string;
  label: string;
  files: ArquivoGuardado[];
  versions: VersaoAnterior[];
  createdAt: string;
  receivedAt?: string | null;
  checkedAt?: string | null;
  checkedBy?: string;
  notes?: string;
  origin?: string;
  /** Versão do Contrato de Trabalho gerada pela plataforma. */
  generated?: { versionId: string; at: string; model: string };
  signMode?: string;
  viewedAt?: string;
  printedAt?: string;
  printedBy?: string;
  signedCollectedAt?: string;
  esign?: AssinaturaExterna;
};
export type DaCategoria = { na: { reason: string; at: string; by: string } | null; records: Registro[] };
export type Pessoal = {
  id: string;
  docType: string;
  owner: "colaborador" | "dependente";
  dependent: number | null;
  dependentName: string;
  origin: string;
  at: string;
  file: ArquivoGuardado;
  checkedAt: string | null;
  checkedBy: string;
  replacedAt?: string;
};
export type DaPessoa = {
  cats: Record<string, DaCategoria>;
  history: { at: string; text: string }[];
  personal?: Pessoal[];
};

export type Estado = "pending" | "review" | "done" | "na";
export const ESTADO: Record<Estado, { texto: string; cor: string; icone: "fechar" | "ponto" | "ok" | "traco" }> = {
  pending: { texto: "Pendente", cor: "p-red", icone: "fechar" },
  review: { texto: "Aguardando conferência", cor: "p-yellow", icone: "ponto" },
  done: { texto: "Concluído", cor: "p-green", icone: "ok" },
  na: { texto: "Não aplicável", cor: "", icone: "traco" },
};

export const temArquivo = (r: Registro) => !!r.files?.length;
export const estadoDoRegistro = (r: Registro): Exclude<Estado, "na"> =>
  !temArquivo(r) ? "pending" : r.checkedAt ? "done" : "review";
/** A categoria: "não aplicável" manda; depois, qualquer arquivo por conferir; depois, qualquer registro sem arquivo. */
export function estadoDaCategoria(c: DaCategoria | undefined): Estado {
  if (c?.na) return "na";
  const e = (c?.records ?? []).map(estadoDoRegistro);
  if (!e.length || e.every((x) => x === "pending")) return "pending";
  return e.includes("review") ? "review" : e.includes("pending") ? "pending" : "done";
}
export type Contagem = Record<Estado, number> & { total: number };
export const contar = (estados: Estado[]): Contagem => {
  const s: Contagem = { done: 0, review: 0, pending: 0, na: 0, total: estados.length };
  for (const e of estados) s[e]++;
  return s;
};
/** Os documentos de uma pessoa, para a Ficha. */
export function resumoDaPessoa(p: DaPessoa | undefined) {
  const s = contar(CATEGORIAS.map((c) => estadoDaCategoria(p?.cats[c.id])));
  const aplicaveis = s.total - s.na;
  return { ...s, abertos: aplicaveis - s.done, completo: aplicaveis > 0 && s.done === aplicaveis };
}

/** Os documentos pessoais em vigor (o que foi anexado de novo fica guardado como substituído). */
export const pessoaisEmVigor = (p: DaPessoa | undefined) => (p?.personal ?? []).filter((x) => !x.replacedAt);
export const titularDe = (r: Pessoal) =>
  r.owner === "dependente"
    ? "Dependente" + (r.dependentName ? ": " + r.dependentName : " " + ((r.dependent ?? 0) + 1))
    : "Colaborador";
/** O ASO é dado de saúde também entre os pessoais. */
export const pessoalSensivel = (tipo: string) => /\bASO\b/i.test(tipo);

export const tamanho = (n: number) =>
  n >= 1048576 ? (n / 1048576).toFixed(1).replace(".", ",") + " MB" : Math.max(1, Math.round(n / 1024)) + " KB";

/** O que falta na data do recebimento, ou "". */
export const erroDaData = (iso: string, hoje: string) =>
  !iso ? "Informe a data do recebimento (DD/MM/AAAA)." : iso > hoje ? "A data do recebimento não pode ser futura." : "";

export const FISICA = "Física";
export const FORMAS = [FISICA, "Eletrônica — integração futura"];
export type Passo = { label: string; state: "done" | "pending" | "blocked"; status: string; text: string };
/** O andamento: preparar, visualizar, imprimir ou assinar fora, coletar, anexar, conferir e concluir. */
export function andamento(r: Registro, temModelo: boolean): { passos: Passo[]; atual: number } {
  const eletronica = (r.signMode || FISICA) !== FISICA;
  const passos: [string, boolean][] = [
    ["Preparar", true],
    ["Visualizar", !!r.viewedAt || !temModelo],
    eletronica ? ["Assinar (serviço externo)", !!r.esign?.signedAt] : ["Imprimir", !!r.printedAt],
    ...(eletronica ? [] : ([["Coletar assinatura", !!r.signedCollectedAt]] as [string, boolean][])),
    ["Anexar", temArquivo(r)],
    ["Conferir", !!r.checkedAt],
    ["Concluir", estadoDoRegistro(r) === "done"],
  ];
  const agora = passos.findIndex((p) => !p[1]);
  return {
    passos: passos.map(([label, feito], i) => ({
      label,
      state: feito ? "done" : i === agora ? "pending" : "blocked",
      status: feito ? "Feito" : i === agora ? "Próxima etapa" : "Aguardando",
      text: "",
    })),
    atual: agora < 0 ? passos.length - 1 : agora,
  };
}
