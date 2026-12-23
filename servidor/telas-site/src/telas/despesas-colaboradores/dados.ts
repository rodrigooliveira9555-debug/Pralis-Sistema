import { site } from "../../site/globais.ts";
import { andarMes } from "../ponto/regras.ts";
import { lerDaApi } from "../vendas-pdv/api.ts";
import type { ErroApi } from "../vendas-pdv/tipos.ts";

// Leitura das despesas de um colaborador (GET /api/lancamentos/despesas, credor Colaborador; a mesma DES - Despesas, no servidor desde a
// migration 0088). O mês é o do vencimento, como na lista de Despesas.

const POR_PAGINA = 100;
export const SEM_DP = "Só quem tem acesso ao DP vê as despesas de cada colaborador.";

export type Despesa = {
  id: string;
  dataVencimento: string;
  dataPagamento: string | null;
  observacao: string | null;
  grupoNome: string | null;
  valorTotal: string;
};
export type Resposta = { lancamentos: Despesa[]; total: number; valorTotal: string };

type Sessao = { perfil?: { papel?: string; permissoes?: string[] } };
type Lancamentos = {
  abrir(categoria: string, o: { credor: { tipo: "colaborador"; id: string; nome: string } }): void;
  editar(categoria: string, id: string): void;
};
const janela = window as { CicluzSessao?: Sessao; CicluzLancamentos?: Lancamentos };
export const lancamentos = () => janela.CicluzLancamentos;
export const pode = (chave: string) => !!janela.CicluzSessao?.perfil?.permissoes?.includes(chave);
/** De quem é cada despesa só o DP vê (Marco, 15/12/2026; a mesma regra do servidor, CREDOR_SO_DP). */
export const podeDp = () =>
  janela.CicluzSessao?.perfil?.papel === "administrador" || pode("pessoas_visualizar") || pode("pessoas_editar");

export async function lerDespesas(pessoaId: string, mes: string): Promise<{ resposta: Resposta } | { erro: string }> {
  const q = new URLSearchParams({
    credorTipo: "colaborador",
    credorId: pessoaId,
    dataInicio: mes + "-01",
    dataFim: fimDoMes(mes),
    pageSize: String(POR_PAGINA),
  });
  try {
    return { resposta: await lerDaApi<Resposta>("/api/lancamentos/despesas?" + q.toString()) };
  } catch (e) {
    const { status, codigo, message } = e as ErroApi;
    if (codigo === "CREDOR_SO_DP") return { erro: SEM_DP };
    if (status === 403) return { erro: "Você não tem permissão para ver lançamentos." };
    return { erro: message || "Não foi possível carregar as despesas." };
  }
}
/** O último dia do mês: o dia antes do primeiro dia do mês seguinte. */
export function fimDoMes(ym: string) {
  const d = new Date(andarMes(ym, 1) + "-01T12:00:00Z");
  d.setUTCDate(0);
  return d.toISOString().slice(0, 10);
}

/** Colaboradores do cadastro do DP: candidatos (o exame admissional), ativos e desligados (a rescisão); cancelado não (o servidor recusa). */
const ROTULO: Record<string, string> = { CANDIDATO: " (candidato)", INATIVO: " (desligado)" };
export function pessoas(): { id: string; nome: string; extra: string }[] {
  try {
    return site()
      .CicluzPeople!.selectable((p) => p.status !== "CANCELADO")
      .map((p) => ({ id: p.id, nome: p.name, extra: ROTULO[p.status ?? ""] ?? "" }))
      .sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));
  } catch {
    return [];
  }
}
