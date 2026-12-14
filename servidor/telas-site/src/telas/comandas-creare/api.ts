import type { ErroApi } from "./regras.ts";
import type { DetalheComanda, Indicadores, ListaComandas, Opcoes } from "./tipos.ts";

// Leituras de /api/comandas-creare (servidor/api/src/comandas-creare, só do administrador), com o cookie da sessão do site. Mesmo
// contrato que a tela antiga usava por CicluzSync.api: resposta { data }, erro com o status e o título do servidor. Nada fica no
// aparelho.

async function ler<T>(caminho: string): Promise<T> {
  let r: Response;
  try {
    r = await fetch("/api/comandas-creare" + caminho, { credentials: "same-origin" });
  } catch {
    throw { status: 0, message: "Sem conexão com o servidor." } satisfies ErroApi;
  }
  let j: { data?: T; title?: string; message?: string } | null = null;
  try {
    const texto = await r.text();
    j = texto ? JSON.parse(texto) : null;
  } catch {
    j = null;
  }
  if (!r.ok)
    throw {
      status: r.status,
      message: j?.title || j?.message || "O servidor não respondeu como esperado.",
    } satisfies ErroApi;
  return (j && "data" in j ? j.data : j) as T;
}

export const lerSituacao = () => ler<{ configurada: boolean }>("/situacao");
export const lerOpcoes = () => ler<Opcoes>("/opcoes");
export const lerLista = (busca: string) => ler<ListaComandas>("?" + busca);
export const lerIndicadores = (dia: string) => ler<Indicadores>("/indicadores?dia=" + encodeURIComponent(dia));
export const lerDetalhe = (idComanda: number) => ler<DetalheComanda>("/" + encodeURIComponent(idComanda));
