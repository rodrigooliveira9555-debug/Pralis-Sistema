import { documentoDoAparelho, novoId } from "../../site/documento.ts";
import { nomeDaSessao } from "../../site/sessao.ts";
import type { ArquivoGuardado } from "../exames/tipos.ts";

// cicluz-contratos-v1, no aparelho, com o mesmo JSON do antigo dist/contracts.js: os modelos oficiais e as versões geradas (com os dados
// congelados). O contrato de experiência mora no servidor desde a 0074 (P-89): o que ficou aqui é descartado ao ler.

export type Modelo = { id: string; name: string; file: ArquivoGuardado; active: boolean; approvedAt: string };
export type Versao = {
  id: string;
  personId: string;
  number: number;
  modelId: string;
  modelName: string;
  start: string;
  at: string;
  by: string;
  snapshot: [string, string, string][];
  docRecordId: string;
  printedAt?: string;
};
type Documento = { version: number; models: Modelo[]; versions: Versao[]; experience?: unknown; alertDays?: unknown };

const KEY = "cicluz-contratos-v1";
const doc = documentoDoAparelho<Documento>(
  KEY,
  { version: 1, models: [], versions: [] },
  (d) => d.version === 1 && Array.isArray(d.models) && Array.isArray(d.versions),
);
export const { dados, leituraFalhou } = doc;
export function ler() {
  const d = doc.ler();
  if (!("experience" in d || "alertDays" in d)) return d;
  delete d.experience;
  delete d.alertDays;
  try {
    localStorage.setItem(KEY, JSON.stringify(d));
  } catch {
    // Sem espaço, descarta só da memória; tenta de novo na próxima leitura.
  }
  return d;
}

export const modelosAtivos = () => dados().models.filter((m) => m.active);
export const versoesDe = (pessoaId: string) => ler().versions.filter((v) => v.personId === pessoaId);
export const versaoPorId = (id: string) => dados().versions.find((v) => v.id === id);

export const guardarModelo = (nome: string, arquivo: ArquivoGuardado) =>
  doc.gravar((d) => ({
    ...d,
    models: [
      ...d.models,
      { id: novoId(), name: nome, file: arquivo, active: true, approvedAt: new Date().toISOString() },
    ],
  }));
export const alternarModelo = (id: string) =>
  doc.gravar((d) => ({ ...d, models: d.models.map((m) => (m.id === id ? { ...m, active: !m.active } : m)) }));
export const guardarVersao = (v: Omit<Versao, "by">) =>
  doc.gravar((d) => ({
    ...d,
    versions: [
      ...d.versions,
      {
        id: v.id,
        personId: v.personId,
        number: v.number,
        modelId: v.modelId,
        modelName: v.modelName,
        start: v.start,
        at: v.at,
        by: nomeDaSessao(),
        snapshot: v.snapshot,
        docRecordId: v.docRecordId,
      },
    ],
  }));
export const marcarImpressa = (id: string) =>
  doc.gravar((d) => ({
    ...d,
    versions: d.versions.map((v) => (v.id === id ? { ...v, printedAt: new Date().toISOString() } : v)),
  }));
