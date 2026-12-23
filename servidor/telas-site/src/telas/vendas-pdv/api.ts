import type { PrimeiraVendaPdv } from "@cicluz/shared/vendas-pdv.ts";
import type { ErroApi, ListaVendas, Opcoes, Totais } from "./tipos.ts";

// Leituras de /api/vendas-pdv (servidor/api/src/vendas-pdv), com o cookie da sessão do site. Mesmo contrato que a tela antiga usava por
// CicluzSync.api: resposta { data }, erro com o status, o título e os detalhes do servidor. Nada fica no aparelho.

/** Lê um endereço da API ("/api/…"): devolve o data da resposta ou lança o ErroApi. A tela dos cartões Stone (cartao-api) usa a mesma. */
export async function lerDaApi<T>(endereco: string): Promise<T> {
  let r: Response;
  try {
    r = await fetch(endereco, { credentials: "same-origin" });
  } catch {
    throw { status: 0, message: "Sem conexão com o servidor." } satisfies ErroApi;
  }
  let j: { data?: T; title?: string; code?: string; message?: string; details?: ErroApi["detalhes"] } | null = null;
  try {
    const texto = await r.text();
    j = texto ? JSON.parse(texto) : null;
  } catch {
    j = null;
  }
  if (!r.ok)
    throw {
      status: r.status,
      ...(j?.code ? { codigo: j.code } : {}),
      message: j?.title || j?.message || "O servidor não respondeu como esperado.",
      detalhes: j?.details ?? null,
    } satisfies ErroApi;
  return (j && "data" in j ? j.data : j) as T;
}

const ler = <T>(caminho: string) => lerDaApi<T>("/api/vendas-pdv" + caminho);

export const lerSituacao = () => ler<{ configurada: boolean }>("/situacao");
export const lerOpcoes = () => ler<Opcoes>("/opcoes");
export const lerVendas = (busca: URLSearchParams) => ler<ListaVendas>("?" + busca.toString());
export const lerTotais = (busca: URLSearchParams) => ler<Totais>("/totais?" + busca.toString());
export const lerPrimeira = (busca: URLSearchParams) => ler<PrimeiraVendaPdv>("/primeira?" + busca.toString());
