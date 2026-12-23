import { documentoDoAparelho } from "../../site/documento.ts";
import { dobrar, hoje } from "../../site/formato.ts";
import { site } from "../../site/globais.ts";
import { emVigor, TIPOS, type Referencia } from "./regras.ts";

// cicluz-referencias-pagamento-v1, no aparelho, com o mesmo JSON do antigo dist/payment-refs.js.

export const doc = documentoDoAparelho<{ version: number; refs: Referencia[] }>(
  "cicluz-referencias-pagamento-v1",
  { version: 1, refs: [] },
  (d) => d.version === 1 && Array.isArray(d.refs),
);

/** Os setores que a plataforma já usa: o dos colaboradores e as áreas da Ficha de Cargos. */
export function setoresConhecidos(): string[] {
  const nomes = new Map<string, string>();
  const juntar = (ler: () => (string | null | undefined)[]) => {
    try {
      for (const n of ler()) if (n) nomes.set(dobrar(n), n);
    } catch {
      // Sem um dos cadastros, a sugestão fica com o que houver.
    }
  };
  juntar(() => {
    const P = site().CicluzPeople;
    P?.load();
    return (P?.get().people ?? []).map((p) => p.sector);
  });
  juntar(() => {
    const d = JSON.parse(localStorage.getItem("cicluz-job-profiles-v1") || "null") as {
      areas?: { name?: string }[];
    } | null;
    return (d?.areas ?? []).map((a) => a.name);
  });
  return [...nomes.values()].sort((a, b) => a.localeCompare(b, "pt-BR"));
}

/** window.CicluzPaymentRefs: o valor em vigor, lido pelo Período de Teste. */
export const PONTE = {
  KINDS: TIPOS.map((t) => ({ id: t.id, name: t.nome, unit: t.unidade })),
  current: (setor: string, tipo: string, dia = hoje()) => emVigor(doc.ler().refs, setor, tipo, dia),
  knownSectors: setoresConhecidos,
};
