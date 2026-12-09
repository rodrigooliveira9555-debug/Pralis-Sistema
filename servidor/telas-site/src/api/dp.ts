import type { ChecklistResposta, GravacaoItem, Processo } from "@cicluz/shared/dp/checklist.ts";
import type { SetorEtapasResposta } from "@cicluz/shared/dp/setor-etapas.ts";

// Chamadas às rotas /api/dp do servidor (servidor/api/src/dp), com o mesmo cookie de sessão do site e as mesmas mensagens que as
// telas antigas mostravam (dist/dp/admissao-api.js). Nada fica guardado no aparelho.

const SEM_CONEXAO = "Sem conexão com o servidor. Nada foi gravado.";
const FALHOU = "Não foi possível gravar no servidor. Confira a internet e tente de novo.";
const MENSAGEM: Record<string, string> = {
  CHECKLIST_VERSAO: "Outro aparelho mudou este item agora. Feche e abra de novo antes de gravar.",
};

type Resposta<T> = { ok: true; data: T } | { ok: false; status: number; codigo: string; erro: string };

export async function pedir<T>(metodo: string, caminho: string, corpo?: unknown): Promise<Resposta<T>> {
  try {
    const r = await fetch("/api/dp/" + caminho, {
      method: metodo,
      credentials: "same-origin",
      // Sem corpo, sem content-type: o servidor recusa JSON vazio (o DELETE do PGR não leva corpo).
      ...(corpo === undefined ? {} : { headers: { "content-type": "application/json" }, body: JSON.stringify(corpo) }),
    });
    let j: { data?: T; code?: string; title?: string } | null = null;
    try {
      j = await r.json();
    } catch {
      /* resposta sem corpo */
    }
    if (r.ok) return { ok: true, data: j?.data as T };
    const codigo = j?.code || "";
    return { ok: false, status: r.status, codigo, erro: MENSAGEM[codigo] || j?.title || FALHOU };
  } catch {
    return { ok: false, status: 0, codigo: "", erro: SEM_CONEXAO };
  }
}

export type Lido<T> = { dados: T; erro?: undefined } | { dados?: undefined; erro: string };

/** GET /api/dp/checklist?processo= : os itens manuais gravados e as contas que podem responder pela pendência. */
export async function lerChecklist(processo: Processo): Promise<Lido<ChecklistResposta>> {
  const r = await pedir<ChecklistResposta>("GET", "checklist?processo=" + encodeURIComponent(processo));
  if (r.ok && r.data) return { dados: r.data };
  return {
    erro: !r.ok && r.status === 403 ? "Só quem edita pessoas vê o checklist de admissão." : r.ok ? FALHOU : r.erro,
  };
}

/** GET /api/dp/setor-etapas/:localId (bloco 14a): as etapas do lugar e os produtos e bens dele e dos de baixo. Lugar que saiu da
 *  Estrutura (404) volta marcado, para quem chama pular; sem acesso (403) também. */
export async function lerEtapasDoLugar(
  localId: string,
): Promise<Lido<SetorEtapasResposta> & { semAcesso?: boolean; foraDaEstrutura?: boolean }> {
  const r = await pedir<SetorEtapasResposta>("GET", "setor-etapas/" + encodeURIComponent(localId));
  if (r.ok && r.data) return { dados: r.data };
  if (!r.ok && r.status === 403) return { erro: "Você não tem acesso às etapas do setor.", semAcesso: true };
  if (!r.ok && r.codigo === "DP_SETOR_NAO_ENCONTRADO") return { erro: r.erro, foraDaEstrutura: true };
  return { erro: r.ok ? FALHOU : r.erro };
}

/** PUT /api/dp/colaboradores/:id/checklist/:processo/:item : devolve o checklist inteiro do processo, já gravado. */
export async function gravarItemChecklist(
  colaboradorId: string,
  processo: Processo,
  item: string,
  corpo: GravacaoItem,
): Promise<Lido<ChecklistResposta>> {
  const caminho = ["colaboradores", colaboradorId, "checklist", processo, item].map(encodeURIComponent).join("/");
  const r = await pedir<ChecklistResposta>("PUT", caminho, corpo);
  return r.ok ? { dados: r.data } : { erro: r.erro };
}
