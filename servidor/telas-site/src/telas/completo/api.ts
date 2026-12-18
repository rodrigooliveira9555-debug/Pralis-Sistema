import type { DadosDoCompleto } from "./dados.ts";

// A API do Cadastro Completo (servidor/api/src/dp/colaboradores.controller.ts), a mesma de dist/dp/cadastro-completo.js: devolve
// { ok, data } ou { ok: false, erro, codigo, detalhes }. Quem decide quando gravar e com quem é o people.js (Etapa 3).

export type Resposta<T> =
  { ok: true; data: T } | { ok: false; erro: string; codigo: string; detalhes: { id?: string; nome?: string } | null };
type Completo = { dados?: DadosDoCompleto; versao?: number; atualizadoEm?: string; dependentes?: number };

type Corpo<T> = { data?: T; code?: string; details?: { id?: string; nome?: string }; title?: string };

async function pedir<T>(metodo: string, caminho: string, corpo?: unknown): Promise<Resposta<T>> {
  try {
    const r = await fetch("/api/dp/colaboradores/" + caminho, {
      method: metodo,
      credentials: "same-origin",
      headers: { "content-type": "application/json" },
      ...(corpo ? { body: JSON.stringify(corpo) } : {}),
    });
    let j: Corpo<T> | null = null;
    try {
      j = (await r.json()) as Corpo<T>;
    } catch {
      j = null;
    }
    if (r.ok) return { ok: true, data: j?.data as T };
    return {
      ok: false,
      codigo: j?.code || "",
      detalhes: j?.details || null,
      erro: j?.title || "Não foi possível falar com o servidor. Confira a internet e tente de novo.",
    };
  } catch {
    return { ok: false, codigo: "", detalhes: null, erro: "Sem conexão com o servidor. Nada foi gravado." };
  }
}

export const ler = (id: string) => pedir<{ completo: Completo | null }>("GET", encodeURIComponent(id) + "/completo");
export const gravar = (id: string, dados: DadosDoCompleto, versao: number | null | undefined) =>
  pedir<{ completo: Completo }>("PUT", encodeURIComponent(id) + "/completo", { dados, versao: versao ?? null });
export const gravarSemVinculo = (dados: DadosDoCompleto) =>
  pedir<{ id: string; completo: Completo }>("POST", "completo", { dados });
