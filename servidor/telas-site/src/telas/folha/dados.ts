import { documentoDoAparelho } from "../../site/documento.ts";
import { hierarquiaFinanceira, site } from "../../site/globais.ts";
import { COLUNAS_PADRAO, type Coluna, type DocumentoDaFolha, type PessoaDaFolha } from "./regras.ts";

// cicluz-folha-custos-v1, com o mesmo JSON de antes. É salário real de pessoas: fica só neste aparelho (não vai para o servidor, P-11) e
// nunca entra em teste, print ou log.

export const doc = documentoDoAparelho<DocumentoDaFolha>(
  "cicluz-folha-custos-v1",
  { version: 1, meses: {} },
  (d) => d.version === 1 && !!d.meses && typeof d.meses === "object",
);

declare const formatSystemName: ((nome: string) => string) | undefined;
/** Os reflexos da folha: os grupos de despesa de pessoal de DES - Grupos de Despesas, na ordem do cadastro padrão. */
export function colunas(): Coluna[] {
  const lista = hierarquiaFinanceira().despesas;
  const porId = new Map((Array.isArray(lista) ? lista : []).map((g) => [g.id, g]));
  return COLUNAS_PADRAO.flatMap((id) => {
    const g = porId.get(id);
    if (!g) return [];
    const nome = String(g.name || "");
    return [{ id, nome: typeof formatSystemName === "function" ? formatSystemName(nome) : nome }];
  });
}

export function pessoas(): PessoaDaFolha[] {
  const P = site().CicluzPeople;
  if (!P) return [];
  P.load();
  return (P.get().people ?? []).map((p) => ({
    id: p.id,
    nome: p.name,
    cpf: String(p.cpf || "").replace(/\D/g, ""),
    cargo: p.jobName || "",
    ativo: p.status === "ATIVO",
  }));
}

const OCULTAS = "cicluz-folha-colunas-ocultas";
/** Os reflexos escondidos neste aparelho (preferência da tela, não é dado do cadastro). */
export function ocultas(): Set<string> {
  try {
    const v: unknown = JSON.parse(localStorage.getItem(OCULTAS) || "[]");
    return new Set(Array.isArray(v) ? (v as string[]) : []);
  } catch {
    return new Set();
  }
}
export function guardarOcultas(ids: string[]) {
  try {
    localStorage.setItem(OCULTAS, JSON.stringify(ids));
  } catch {
    // Preferência do aparelho: sem espaço, a escolha vale só agora.
  }
}
