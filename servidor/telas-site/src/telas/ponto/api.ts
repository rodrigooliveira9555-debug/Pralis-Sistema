import type {
  AjusteEnvio,
  ImportacaoResultado,
  ImportacoesResposta,
  PontoDiaResposta,
  PontoMesResposta,
  RelogioEnvio,
} from "@cicluz/shared/dp/ponto-respostas.ts";
import type { ColaboradoresResposta } from "@cicluz/shared/dp/colaboradores.ts";
import { pedir, type Lido } from "../../api/dp.ts";

// Rotas do ponto no servidor (servidor/api/src/dp/ponto.controller.ts). Nada fica no aparelho.

export const SEM_ACESSO = 'Você não tem acesso ao ponto. Peça a permissão "Ver colaboradores" ao administrador.';

type ComAcesso<T> = Lido<T> & { semAcesso?: boolean };

async function ler<T>(caminho: string): Promise<ComAcesso<T>> {
  const r = await pedir<T>("GET", caminho);
  if (r.ok) return { dados: r.data };
  return r.status === 403 ? { erro: SEM_ACESSO, semAcesso: true } : { erro: r.erro };
}
async function gravar<T>(metodo: string, caminho: string, corpo?: unknown): Promise<Lido<T>> {
  const r = await pedir<T>(metodo, caminho, corpo);
  return r.ok ? { dados: r.data } : { erro: r.erro };
}

export const lerDia = (data: string) => ler<PontoDiaResposta>("ponto/dia?data=" + encodeURIComponent(data));
export const lerMes = (colaboradorId: string, mes: string) =>
  ler<PontoMesResposta>(
    "ponto/colaboradores/" + encodeURIComponent(colaboradorId) + "/mes?mes=" + encodeURIComponent(mes),
  );
export const lerImportacoes = () => ler<ImportacoesResposta>("ponto/importacoes");

/** Quem pode ter ponto no mês: ativos e inativos (o desligado aparece para a conferência da rescisão); candidato e cancelado não. */
export async function lerPessoas(): Promise<ComAcesso<{ id: string; nome: string }[]>> {
  const r = await ler<ColaboradoresResposta>("colaboradores");
  if (r.erro !== undefined) return r;
  return {
    dados: r.dados.colaboradores
      .filter((p) => p.situacao === "ativo" || p.situacao === "inativo")
      .map((p) => ({ id: p.id, nome: p.nome + (p.situacao === "inativo" ? " (inativo)" : "") }))
      .sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR")),
  };
}

export const importar = (relogioId: string, nome: string, conteudo: string) =>
  gravar<ImportacaoResultado>("POST", "ponto/importacoes", { relogioId, nome, conteudo });
export const cadastrarRelogio = (corpo: RelogioEnvio) => gravar<{ id: string }>("POST", "ponto/relogios", corpo);
export const desativarRelogio = (id: string) =>
  gravar<{ id: string }>("POST", "ponto/relogios/" + encodeURIComponent(id) + "/desativar");
export const gerarExemplo = (de: string, ate: string) =>
  gravar<ImportacaoResultado>("POST", "ponto/exemplo", { de, ate });
export const apagarExemplo = () =>
  gravar<{ ajustes: number; batidas: number; importacoes: number }>("DELETE", "ponto/exemplo");
export const ajustar = (corpo: AjusteEnvio) => gravar<{ id: string }>("POST", "ponto/ajustes", corpo);
