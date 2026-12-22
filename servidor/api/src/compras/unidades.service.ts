import { randomUUID } from "node:crypto";
import {
  ACAO_GERAL,
  PERMISSAO_EDITAR_PRODUTOS,
  unidadesVindasDoDocumento,
  usosDasSiglas,
  type PerfilSessao,
  type UnidadeMedida,
  type UnidadeMedidaEntrada,
  type UnidadesMedidaResposta
} from "@cicluz/shared";
import { acaoFeita } from "../agenda/acoes-tela.service.ts";
import { exigirPermissao, tem } from "../auth/permissoes.ts";
import { banco } from "../banco/conexao.ts";
import { ErroDominio } from "../erros.ts";
import { documento } from "../fichas/producao-produto.repository.ts";
import { copiaFeita, marcarCopia } from "../producao/locais.repository.ts";
import { atualizarUnidade, dadosDosProdutos, excluirUnidade, inserirUnidade, listarUnidades, obterUnidade, type LinhaUnidade } from "./unidades.repository.ts";

// Unidades de Medida (migração para React, entrega 11, 21/12/2026; 0092). A empresa é sempre a da sessão.
// - Ver: toda conta da empresa (a lista de siglas aparece no cadastro do produto e na peça do patrimônio, como o documento antigo aparecia).
// - Gravar: quem mantém o cadastro de produtos (PERMISSAO_EDITAR_PRODUTOS; o administrador tem todas).
const TELA_NO_MENU = "#/saidas-mercadorias/cadastros-geral/compras-unidades";
const PARTE = "compras-unidades";
const invalido = (mensagem: string, campo: string) => new ErroDominio(mensagem, 400, "UNIDADE_INVALIDA", { campo });
const naoEncontrada = () => new ErroDominio("Esta unidade não existe mais.", 404, "NAO_ENCONTRADO");
const repetida = (sigla: string) => invalido(`Já existe uma unidade com a sigla "${sigla}".`, "sigla");
const violouUnico = (e: unknown) => (e as { code?: string })?.code === "23505" || (e as { cause?: { code?: string } })?.cause?.code === "23505";
const podeGravar = (perfil: PerfilSessao) => PERMISSAO_EDITAR_PRODUTOS.some((c) => tem(perfil, c));
const exigirGravar = (perfil: PerfilSessao) => exigirPermissao(perfil, PERMISSAO_EDITAR_PRODUTOS, "Você não pode mudar as unidades de medida.");

type DocCompras = { unidades?: unknown; produtos?: unknown } | null;

/**
 * Traz, uma vez por empresa, a lista que a tela antiga guardava (cicluz-compras-v1 › unidades) com o MESMO id; sem lista, as iniciais do
 * Compras. O documento fica como estava. A marca fica em producao_copias_documento na mesma transação: duas requisições juntas não copiam
 * duas vezes, e quem apagou unidades não as vê voltar.
 */
async function trazerDoDocumento(empresaId: string): Promise<void> {
  if (await copiaFeita(empresaId, PARTE)) return;
  const doc = (await documento(empresaId, "cicluz-compras-v1")) as DocCompras;
  const unidades = unidadesVindasDoDocumento(doc);
  await banco.transaction(async (tx) => {
    if (!(await marcarCopia(tx, empresaId, PARTE, unidades.length))) return;
    for (const u of unidades) await inserirUnidade(tx, empresaId, u.id, { sigla: u.sigla, nome: u.nome, ativa: u.ativa }, "copia-do-documento");
  });
}

/**
 * Quantos produtos usam cada sigla: os da tabela de produtos e os que ainda estão no documento do Compras (empresa que ainda não levou o
 * catálogo ao servidor; depois disso o documento só guarda o saldo, sem sigla nenhuma). Cada produto conta uma vez (pelo id).
 */
async function usosDasUnidades(empresaId: string): Promise<Map<string, number>> {
  const porProduto = new Map<string, unknown>();
  const doc = (await documento(empresaId, "cicluz-compras-v1")) as DocCompras;
  if (Array.isArray(doc?.produtos)) {
    for (const p of doc.produtos as { id?: unknown }[]) if (typeof p?.id === "string") porProduto.set(p.id, p);
  }
  for (const p of await dadosDosProdutos(empresaId)) porProduto.set(p.id, p.dados);
  return usosDasSiglas(porProduto.values());
}

const paraResposta = (u: LinhaUnidade, usos: Map<string, number>): UnidadeMedida => ({
  id: u.id,
  sigla: u.sigla,
  nome: u.nome,
  ativa: u.ativa,
  usos: usos.get(u.sigla) ?? 0
});
const contar = (perfil: PerfilSessao) => acaoFeita(perfil, ACAO_GERAL, 1, new Date(), TELA_NO_MENU).catch(() => undefined);

export async function obterUnidadesMedida(perfil: PerfilSessao): Promise<UnidadesMedidaResposta> {
  const empresaId = perfil.empresa.id;
  await trazerDoDocumento(empresaId);
  const [unidades, usos] = await Promise.all([listarUnidades(empresaId), usosDasUnidades(empresaId)]);
  return { unidades: unidades.map((u) => paraResposta(u, usos)), podeEditar: podeGravar(perfil) };
}

export async function criarUnidadeMedida(perfil: PerfilSessao, entrada: UnidadeMedidaEntrada): Promise<UnidadeMedida> {
  exigirGravar(perfil);
  const empresaId = perfil.empresa.id;
  await trazerDoDocumento(empresaId);
  const id = "un-" + randomUUID();
  if (!(await inserirUnidade(banco, empresaId, id, entrada, perfil.usuarioId))) throw repetida(entrada.sigla);
  await contar(perfil);
  return paraResposta((await obterUnidade(empresaId, id))!, await usosDasUnidades(empresaId));
}

/** A sigla em uso em produto não se troca (o produto guarda a sigla e ficaria com uma que não existe): muda só o nome e a situação. */
export async function editarUnidadeMedida(perfil: PerfilSessao, id: string, entrada: UnidadeMedidaEntrada): Promise<UnidadeMedida> {
  exigirGravar(perfil);
  const empresaId = perfil.empresa.id;
  await trazerDoDocumento(empresaId);
  const atual = await obterUnidade(empresaId, id);
  if (!atual) throw naoEncontrada();
  const usos = await usosDasUnidades(empresaId);
  if (entrada.sigla !== atual.sigla && (usos.get(atual.sigla) ?? 0) > 0) {
    throw invalido(`A sigla "${atual.sigla}" está em uso em produtos e não pode ser trocada.`, "sigla");
  }
  try {
    await atualizarUnidade(empresaId, id, entrada, perfil.usuarioId);
  } catch (e) {
    if (violouUnico(e)) throw repetida(entrada.sigla);
    throw e;
  }
  await contar(perfil);
  return paraResposta((await obterUnidade(empresaId, id))!, usos);
}

/** Unidade em uso em produto não se exclui (o produto ficaria sem a sigla): o caminho é inativar. */
export async function excluirUnidadeMedida(perfil: PerfilSessao, id: string): Promise<void> {
  exigirGravar(perfil);
  const empresaId = perfil.empresa.id;
  await trazerDoDocumento(empresaId);
  const atual = await obterUnidade(empresaId, id);
  if (!atual) throw naoEncontrada();
  const q = (await usosDasUnidades(empresaId)).get(atual.sigla) ?? 0;
  if (q) throw invalido(`"${atual.sigla} - ${atual.nome}" está em uso em ${q === 1 ? "1 produto" : `${q} produtos`}. Para tirar de uso, deixe a unidade inativa.`, "id");
  await excluirUnidade(empresaId, id);
  await contar(perfil);
}
