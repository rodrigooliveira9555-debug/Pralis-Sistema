import type { PerfilSessao } from "@cicluz/shared";

// As contas que quem entrou pode usar de um lado (Rodrigo, 16/12/2026): o que está marcado no Acesso por Tela › Cadastros Geral ›
// CNT - Grupos de Contas. Essa configuração ainda mora só no aparelho (cicluz-acessos-telas-v1, com o cadastro de pessoas do DP), então
// quem calcula é o site (CicluzHierarquia.contasLiberadas), que deixa o resultado nesta aba antes de abrir a tela nova
// (telas-site/src/base/financeiro/porta-lancamentos.ts). Lado "o" = origem (o dinheiro sai: a conta única dos lançamentos), "d" = destino.
// Decisão registrada em docs/migracao-typescript/decisoes-cnt-lancamentos.md (D3).

export const CHAVE_CONTAS_LIBERADAS = "cicluz-contas-liberadas-v1";
export type Lado = "o" | "d";
type Guardado = { usuarioId: string; lados: Record<Lado, string[] | null> };

function lerGuardado(): Guardado | null {
  try {
    const g = JSON.parse(sessionStorage.getItem(CHAVE_CONTAS_LIBERADAS) ?? "null") as Guardado | null;
    return g && typeof g.usuarioId === "string" && g.lados && typeof g.lados === "object" ? g : null;
  } catch {
    return null;
  }
}

/**
 * Filtra os nomes de conta pelo lado. Administrador: todas. Sem o resultado do site nesta aba (a tela aberta direto pelo endereço),
 * nenhuma, com o aviso (semDados) para abrir pelo menu. manter = a conta já gravada (edição), que nunca some.
 */
export function contasDoLado(perfil: PerfilSessao, nomes: string[], lado: Lado, manter?: string | null) {
  if (perfil.papel === "administrador") return { contas: nomes, semDados: false };
  const g = lerGuardado();
  if (!g || g.usuarioId !== perfil.usuarioId)
    return { contas: nomes.filter((n) => manter && n === manter), semDados: true };
  const lista = g.lados[lado];
  if (!lista) return { contas: nomes, semDados: false };
  return { contas: nomes.filter((n) => lista.includes(n) || (manter && n === manter)), semDados: false };
}

export const AVISO_SEM_CONTAS =
  "Nenhuma conta liberada para você. O administrador libera em Acesso por Tela › Cadastros Geral › CNT - Grupos de Contas.";
export const AVISO_ABRIR_PELO_MENU = "Abra esta tela pelo menu do sistema para carregar as contas liberadas para você.";
