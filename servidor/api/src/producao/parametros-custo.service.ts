import {
  ACAO_GERAL,
  CAMPOS_PARAMETROS_CUSTO,
  PERMISSAO_EDITAR_PARAMETROS_CUSTO,
  PERMISSAO_VER_PARAMETROS_CUSTO,
  parametroDoDocumento,
  type ParametrosCusto,
  type ParametrosCustoResposta,
  type PerfilSessao
} from "@cicluz/shared";
import { acaoFeita } from "../agenda/acoes-tela.service.ts";
import { exigirPermissao, tem } from "../auth/permissoes.ts";
import { conflito } from "../erros.ts";
import { documento } from "../fichas/producao-produto.repository.ts";
import { atualizarParametros, inserirParametros, lerParametros, type LinhaParametrosCusto } from "./parametros-custo.repository.ts";

// MER - Parâmetros de Custo (migração para React, entrega 1, 08/12/2026). Toda rota confere sessão, permissão e empresa (a da sessão).
export const exigirVerParametros = (perfil: PerfilSessao) => exigirPermissao(perfil, PERMISSAO_VER_PARAMETROS_CUSTO, "Você não tem acesso aos parâmetros de custo.");
export const exigirEditarParametros = (perfil: PerfilSessao) => exigirPermissao(perfil, PERMISSAO_EDITAR_PARAMETROS_CUSTO, "Você não pode mudar os parâmetros de custo.");
export const podeEditarParametros = (perfil: PerfilSessao) => PERMISSAO_EDITAR_PARAMETROS_CUSTO.some((c) => tem(perfil, c));

const TELA_NO_MENU = "#/saidas-mercadorias/cadastros-geral-producao/producao-custos";
const numero = (v: string | null) => (v == null ? null : Number(v));
const texto = (v: number | null) => (v == null ? null : String(v));
const VAZIO: ParametrosCusto = { horasMes: null, encargosPct: null, precoKwh: null, precoGasKg: null, janelaCompraDias: null };

function resposta(l: LinhaParametrosCusto | null, perfil: PerfilSessao): ParametrosCustoResposta {
  if (!l) return { ...VAZIO, versao: 0, atualizadoEm: null, atualizadoPor: null, podeEditar: podeEditarParametros(perfil) };
  return {
    horasMes: numero(l.horasMes),
    encargosPct: numero(l.encargosPct),
    precoKwh: numero(l.precoKwh),
    precoGasKg: numero(l.precoGasKg),
    janelaCompraDias: l.janelaCompraDias ?? null,
    versao: l.versao,
    atualizadoEm: l.atualizadoEm.toISOString(),
    atualizadoPor: l.atualizadoPor, // id de quem salvou, ou "copia-do-documento"
    podeEditar: podeEditarParametros(perfil)
  };
}

/**
 * Cópia única do que a tela antiga guardava em cicluz-producao-v1 › parametros para a tabela, na primeira leitura da empresa
 * (rodar de novo não muda nada). Só os números válidos; o documento fica como estava (nada é apagado).
 */
async function trazerDoDocumento(empresaId: string): Promise<void> {
  const doc = (await documento(empresaId, "cicluz-producao-v1")) as { parametros?: Record<string, unknown> } | null;
  const p = doc?.parametros;
  if (!p || typeof p !== "object") return;
  const valores = Object.fromEntries(CAMPOS_PARAMETROS_CUSTO.map((c) => [c.chave, parametroDoDocumento(c.chave, p[c.chave])])) as ParametrosCusto;
  if (Object.values(valores).every((v) => v == null)) return;
  await inserirParametros(empresaId, paraColunas(valores), "copia-do-documento");
}

const paraColunas = (p: ParametrosCusto) => ({
  horasMes: texto(p.horasMes),
  encargosPct: texto(p.encargosPct),
  precoKwh: texto(p.precoKwh),
  precoGasKg: texto(p.precoGasKg),
  // Ausente = mantém o gravado (a coluna não entra no UPDATE).
  ...(p.janelaCompraDias === undefined ? {} : { janelaCompraDias: p.janelaCompraDias })
});

export async function obterParametrosCusto(perfil: PerfilSessao): Promise<ParametrosCustoResposta> {
  exigirVerParametros(perfil);
  const empresaId = perfil.empresa.id;
  let linha = await lerParametros(empresaId);
  if (!linha) {
    await trazerDoDocumento(empresaId);
    linha = await lerParametros(empresaId);
  }
  return resposta(linha, perfil);
}

export async function salvarParametrosCusto(perfil: PerfilSessao, entrada: ParametrosCusto & { versao: number }): Promise<ParametrosCustoResposta> {
  exigirEditarParametros(perfil);
  const empresaId = perfil.empresa.id;
  const por = perfil.usuarioId;
  const valores = paraColunas(entrada);
  // A primeira gravação também faz a cópia do documento antes: quem salvou "por cima" de um valor antigo que nunca viu recebe o aviso.
  if (entrada.versao === 0) await trazerDoDocumento(empresaId);
  const gravou = entrada.versao === 0 ? await inserirParametros(empresaId, valores, por) : await atualizarParametros(empresaId, entrada.versao, valores, por);
  if (!gravou) throw conflito("Outra pessoa salvou os parâmetros antes de você. A tela foi atualizada: confira e salve de novo.", "VERSAO_DESATUALIZADA");
  // Agenda (P-53): "Editar parâmetros de custo" e "Salvar algo nesta tela" contam para as tarefas ligadas à tela, como contavam na
  // tela antiga (o endereço da tela no menu continua o mesmo; o cartão é que abre a tela nova).
  await acaoFeita(perfil, "producao:parametros", 1).catch(() => undefined);
  await acaoFeita(perfil, ACAO_GERAL, 1, new Date(), TELA_NO_MENU).catch(() => undefined);
  return resposta(await lerParametros(empresaId), perfil);
}
