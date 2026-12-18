import { useSyncExternalStore } from "react";
import { site } from "../../site/globais.ts";
import type { EstadoCatalogo, RegistroOcorrencia } from "./regras.ts";

// De onde os painéis de Ocorrências e de Tipos leem: a tela de Ocorrências (src/telas/ocorrencias, window.CicluzOccurrences) e a de Tipos
// (dist/occurrence-catalog.js) guardam a lista e o catálogo do servidor e avisam quando mudam ("cicluz-ocorrencias-atualizadas",
// "cicluz-ocorrencias-catalogo-atualizado").
// O painel só lê; quem grava continua sendo a tela.

// "cicluz-ocorrencias-falhou" é só do painel (a leitura falhou): o aviso de "atualizadas" faria as outras telas lerem de novo, em laço.
const EVENTOS = [
  "cicluz-ocorrencias-atualizadas",
  "cicluz-ocorrencias-falhou",
  "cicluz-ocorrencias-catalogo-atualizado",
  "cicluz-pessoas-atualizadas",
];
let versao = 0;
function assinar(aviso: () => void) {
  const f = () => {
    versao++;
    aviso();
  };
  for (const e of EVENTOS) window.addEventListener(e, f);
  return () => {
    for (const e of EVENTOS) window.removeEventListener(e, f);
  };
}
/** Redesenha quando a lista, o catálogo ou as pessoas mudam. */
export const useVersao = () => useSyncExternalStore(assinar, () => versao);

export const ocorrencias = (): RegistroOcorrencia[] =>
  (site().CicluzOccurrences?.list() as RegistroOcorrencia[] | undefined) ?? [];
export const catalogo = (): EstadoCatalogo | null => site().CicluzOccurrenceCatalog?.estado() ?? null;

/** A lista do servidor já chegou? (sem o site novo, considera que sim). */
export const pronto = () => site().CicluzOccurrences?.pronto?.() ?? true;
/** A leitura falhou e não há lista nenhuma (a tabela mostra "Lista indisponível"). */
export const erro = () => site().CicluzOccurrences?.erro?.() ?? false;
export const podeEditar = () => site().CicluzOccurrences?.podeEditar?.() ?? false;

export const abrirTipos = () => site().showOccurrenceCatalog?.();
export const abrirOcorrencias = () => site().showOccurrences?.();
export const verDetalhes = (id: string) => site().CicluzOccurrences?.detalhes?.(id);
export const novaParaPessoa = (pessoaId: string) => site().CicluzOccurrences?.show({ collaboratorId: pessoaId });
