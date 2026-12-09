import { randomUUID } from "node:crypto";
import {
  ACAO_GERAL,
  chaveDoNomeTipo,
  gruposDoPatrimonio,
  tiposVindosDoDocumento,
  type PerfilSessao,
  type TipoPatrimonio,
  type TipoPatrimonioEntrada,
  type TiposPatrimonioResposta
} from "@cicluz/shared";
import { acaoFeita } from "../agenda/acoes-tela.service.ts";
import { banco } from "../banco/conexao.ts";
import { ErroDominio } from "../erros.ts";
import { documento } from "../fichas/producao-produto.repository.ts";
import { copiaFeita, marcarCopia } from "../producao/locais.repository.ts";
import { arvoreDeGrupos } from "../produtos/produtos.repository.ts";
import { exigirGravar } from "./patrimonio.service.ts";
import { atualizarTipo, bensComTipo, excluirTipo, inserirTipo, listarTipos, obterTipo, type LinhaTipo } from "./tipos.repository.ts";

// RET - Tipos de Patrimônio (migração para React, entrega 3, 09/12/2026; 0056). Quem pode é quem podia no documento antigo, igual aos bens
// do Patrimônio: toda conta da empresa vê e grava; a conta de posto do caixa só vê (exigirGravar). A empresa é sempre a da sessão.
const TELA_NO_MENU = "#/saidas-retiradas/cadastros-geral/asset-tipos";
const PARTE = "patrimonio-tipos";
const invalido = (mensagem: string, campo: string) => new ErroDominio(mensagem, 400, "TIPO_INVALIDO", { campo });
const naoEncontrado = () => new ErroDominio("Este tipo de patrimônio não existe mais.", 404, "NAO_ENCONTRADO");
const repetido = (nome: string) => invalido(`Já existe um tipo de patrimônio com o nome "${nome}".`, "nome");
const violouUnico = (e: unknown) => (e as { code?: string })?.code === "23505" || (e as { cause?: { code?: string } })?.cause?.code === "23505";
const podeGravar = (perfil: PerfilSessao) => !perfil.posto || perfil.papel === "administrador";

type DocPatrimonio = { tipos?: unknown; tiposIniciais?: unknown; tiposAnexoA?: unknown; bens?: unknown; bensNoServidor?: unknown } | null;

/**
 * Traz, uma vez por empresa, a lista que a tela antiga guardava (cicluz-patrimonio-v1 › tipos), com o MESMO id (os bens apontam para ele)
 * e as sementes que ela aplicava na primeira vez (Notebook/Computador/Celular e o Anexo A). O documento fica como estava. A marca fica
 * em producao_copias_documento na mesma transação: duas requisições juntas não copiam duas vezes.
 */
async function trazerDoDocumento(empresaId: string): Promise<void> {
  if (await copiaFeita(empresaId, PARTE)) return;
  const doc = (await documento(empresaId, "cicluz-patrimonio-v1")) as DocPatrimonio;
  const tipos = tiposVindosDoDocumento(doc, () => "tipo-" + randomUUID());
  await banco.transaction(async (tx) => {
    if (!(await marcarCopia(tx, empresaId, PARTE, tipos.length))) return;
    for (const t of tipos) await inserirTipo(tx, empresaId, t.id, { nome: t.nome, nomeChave: chaveDoNomeTipo(t.nome), grupoId: t.grupoId, ativo: t.ativo }, "copia-do-documento");
  });
}

/**
 * Quantos bens usam cada tipo: os da tabela do Patrimônio e, enquanto a empresa não levou os bens para o servidor (sem a marca
 * bensNoServidor), também os do documento. Cada bem conta uma vez.
 */
async function usosDosTipos(empresaId: string, doc?: DocPatrimonio): Promise<Map<string, number>> {
  const porBem = new Map<string, string>();
  const d = doc === undefined ? ((await documento(empresaId, "cicluz-patrimonio-v1")) as DocPatrimonio) : doc;
  if (!d?.bensNoServidor && Array.isArray(d?.bens)) {
    for (const b of d.bens as { id?: unknown; tipoId?: unknown }[]) if (typeof b?.id === "string" && typeof b.tipoId === "string" && b.tipoId) porBem.set(b.id, b.tipoId);
  }
  for (const b of await bensComTipo(empresaId)) porBem.set(b.bemId, b.tipoId);
  const usos = new Map<string, number>();
  for (const tipoId of porBem.values()) usos.set(tipoId, (usos.get(tipoId) ?? 0) + 1);
  return usos;
}

const paraResposta = (t: LinhaTipo, usos: Map<string, number>): TipoPatrimonio => ({ id: t.id, nome: t.nome, grupoId: t.grupoId, ativo: t.ativo, usos: usos.get(t.id) ?? 0 });

export async function obterTiposPatrimonio(perfil: PerfilSessao): Promise<TiposPatrimonioResposta> {
  const empresaId = perfil.empresa.id;
  await trazerDoDocumento(empresaId);
  const [tipos, usos, arvore] = await Promise.all([listarTipos(empresaId), usosDosTipos(empresaId), arvoreDeGrupos(empresaId)]);
  return { tipos: tipos.map((t) => paraResposta(t, usos)), grupos: gruposDoPatrimonio(arvore), podeEditar: podeGravar(perfil) };
}

/** O grupo precisa existir em RET - Grupos de Retiradas › Investimento. Ao editar, o grupo que o tipo já tinha continua valendo. */
async function conferirGrupo(empresaId: string, grupoId: string, atual?: string | null) {
  if (grupoId === atual) return;
  const grupos = gruposDoPatrimonio(await arvoreDeGrupos(empresaId));
  if (!grupos.some((g) => g.id === grupoId)) throw invalido("Este grupo não existe mais em RET - Grupos de Retiradas › Investimento. Atualize a tela.", "grupoId");
}
const contar = (perfil: PerfilSessao) => acaoFeita(perfil, ACAO_GERAL, 1, new Date(), TELA_NO_MENU).catch(() => undefined);

export async function criarTipoPatrimonio(perfil: PerfilSessao, entrada: TipoPatrimonioEntrada): Promise<TipoPatrimonio> {
  exigirGravar(perfil);
  const empresaId = perfil.empresa.id;
  await trazerDoDocumento(empresaId);
  await conferirGrupo(empresaId, entrada.grupoId);
  const id = "tipo-" + randomUUID();
  const dados = { nome: entrada.nome, nomeChave: chaveDoNomeTipo(entrada.nome), grupoId: entrada.grupoId, ativo: entrada.ativo };
  if (!(await inserirTipo(banco, empresaId, id, dados, perfil.usuarioId))) throw repetido(entrada.nome);
  await contar(perfil);
  return paraResposta((await obterTipo(empresaId, id))!, new Map());
}

export async function editarTipoPatrimonio(perfil: PerfilSessao, id: string, entrada: TipoPatrimonioEntrada): Promise<TipoPatrimonio> {
  exigirGravar(perfil);
  const empresaId = perfil.empresa.id;
  await trazerDoDocumento(empresaId);
  const atual = await obterTipo(empresaId, id);
  if (!atual) throw naoEncontrado();
  await conferirGrupo(empresaId, entrada.grupoId, atual.grupoId);
  try {
    await atualizarTipo(empresaId, id, { nome: entrada.nome, nomeChave: chaveDoNomeTipo(entrada.nome), grupoId: entrada.grupoId, ativo: entrada.ativo }, perfil.usuarioId);
  } catch (e) {
    if (violouUnico(e)) throw repetido(entrada.nome);
    throw e;
  }
  await contar(perfil);
  return paraResposta((await obterTipo(empresaId, id))!, await usosDosTipos(empresaId));
}

/** Tipo em uso por algum bem não se apaga: o caminho é inativar (sai das escolhas novas e continua no bem). */
export async function excluirTipoPatrimonio(perfil: PerfilSessao, id: string): Promise<void> {
  exigirGravar(perfil);
  const empresaId = perfil.empresa.id;
  await trazerDoDocumento(empresaId);
  if (!(await obterTipo(empresaId, id))) throw naoEncontrado();
  const q = (await usosDosTipos(empresaId)).get(id) ?? 0;
  if (q) throw invalido(`Este tipo está em ${q === 1 ? "1 patrimônio" : `${q} patrimônios`}. Inative-o em vez de excluir.`, "id");
  await excluirTipo(empresaId, id);
  await contar(perfil);
}
