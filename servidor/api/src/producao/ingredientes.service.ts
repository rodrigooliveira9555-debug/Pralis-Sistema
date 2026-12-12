import { randomUUID } from "node:crypto";
import {
  ACAO_GERAL,
  TACO_OFICIAL,
  Taco,
  chaveDoNomeIngrediente,
  tacoImportadaSchema,
  type Ingrediente,
  type IngredienteEntrada,
  type IngredientesResposta,
  type LinhaTaco,
  type PerfilSessao,
  type TacoImportadaEntrada
} from "@cicluz/shared";
import { acaoFeita } from "../agenda/acoes-tela.service.ts";
import { banco } from "../banco/conexao.ts";
import { conflito, ErroDominio } from "../erros.ts";
import { documento } from "../fichas/producao-produto.repository.ts";
import { copiaFeita, marcarCopia } from "./locais.repository.ts";
import { exigirEditarParametros, exigirVerParametros, podeEditarParametros } from "./parametros-custo.service.ts";
import {
  apagarTacoImportada,
  atualizarIngrediente,
  excluirIngrediente,
  gravarTacoImportada,
  inserirIngrediente,
  listarIngredientes,
  obterIngrediente,
  obterTacoImportada,
  produtosDaEmpresa,
  type DadosIngrediente,
  type LinhaIngrediente
} from "./ingredientes.repository.ts";

// MER - Ingredientes Ficha Técnica / Tabela TACO (migração para React, entrega 5, 10/12/2026; 0065). Quem vê e quem grava: os mesmos dos
// parâmetros de custo e dos locais (vê quem vê produtos ou a produção; grava quem edita produtos). Toda rota confere sessão, permissão e
// empresa (a da sessão). As regras são as da tela de antes (servidor/shared/src/producao/taco.ts › validarIngrediente).
const TELA_NO_MENU = "#/saidas-mercadorias/cadastros-geral-producao/producao-ingredientes";
const invalido = (mensagem: string, campo: string) => new ErroDominio(mensagem, 400, "INGREDIENTE_INVALIDO", { campo });
const naoEncontrado = () => new ErroDominio("Ingrediente não encontrado.", 404, "NAO_ENCONTRADO");

/* ---------- A tabela TACO em uso: a importada da empresa ou a oficial ---------- */
export async function tabelaEmUso(empresaId: string) {
  const t = await obterTacoImportada(empresaId);
  return t ? { colunas: t.colunas as [string, string][], linhas: t.linhas as LinhaTaco[] } : TACO_OFICIAL;
}

/* ---------- Cópia única dos documentos antigos (cicluz-producao-v1 › ingredientes e cicluz-taco-v1) ---------- */
type IngredienteDoc = { id?: unknown; nome?: unknown; tacoCodigo?: unknown; ativo?: unknown; produtoIds?: unknown; produtoPrincipalId?: unknown };
const texto = (v: unknown) => (typeof v === "string" && v.trim() ? v.trim() : null);

/**
 * Traz, uma vez por empresa e por parte, o que a tela antiga guardou: os ingredientes (com o mesmo id) e a tabela importada. Só o que é
 * válido entra (nome repetido: o segundo fica só no documento; produto que não existe mais ou que já está noutro ingrediente: não liga);
 * os documentos ficam como estavam. A marca fica em producao_copias_documento, na mesma transação.
 */
async function trazerDoDocumento(empresaId: string): Promise<void> {
  const faltam = { ingredientes: !(await copiaFeita(empresaId, "ingredientes")), taco: !(await copiaFeita(empresaId, "taco")) };
  if (!faltam.ingredientes && !faltam.taco) return;
  const doc = (await documento(empresaId, "cicluz-producao-v1")) as { ingredientes?: unknown } | null;
  const lista = (Array.isArray(doc?.ingredientes) ? (doc.ingredientes as IngredienteDoc[]) : [])
    .map((i) => ({
      id: texto(i.id),
      nome: texto(i.nome),
      tacoCodigo: Number.isInteger(Number(i.tacoCodigo)) && Number(i.tacoCodigo) > 0 && i.tacoCodigo !== null && i.tacoCodigo !== "" ? Number(i.tacoCodigo) : null,
      ativo: i.ativo !== false,
      produtoIds: Array.isArray(i.produtoIds) ? i.produtoIds.map(texto).filter((x): x is string => Boolean(x)) : [],
      principal: texto(i.produtoPrincipalId)
    }))
    .filter((i): i is typeof i & { id: string; nome: string } => Boolean(i.id && i.nome && i.nome.length <= 80));
  const existentes = await produtosDaEmpresa(empresaId, [...new Set(lista.flatMap((i) => i.produtoIds))]);
  const tacoDoc = (await documento(empresaId, "cicluz-taco-v1")) as { nome?: unknown; colunas?: unknown; linhas?: unknown; importadaEm?: unknown } | null;
  const taco = tacoImportadaSchema.safeParse({ nome: texto(tacoDoc?.nome) ?? "Tabela importada", colunas: tacoDoc?.colunas, linhas: tacoDoc?.linhas });

  await banco.transaction(async (tx) => {
    if (faltam.ingredientes && (await marcarCopia(tx, empresaId, "ingredientes", lista.length))) {
      const usados = new Set<string>();
      const nomes = new Set<string>();
      for (const i of lista) {
        const chave = chaveDoNomeIngrediente(i.nome);
        if (nomes.has(chave)) continue;
        nomes.add(chave);
        const produtoIds = i.produtoIds.filter((p) => existentes.has(p) && !usados.has(p));
        produtoIds.forEach((p) => usados.add(p));
        const principal = i.principal && produtoIds.includes(i.principal) ? i.principal : (produtoIds[0] ?? null);
        await inserirIngrediente(tx, empresaId, i.id, { nome: i.nome, nomeChave: chave, tacoCodigo: i.tacoCodigo, produtoPrincipalId: principal, ativo: i.ativo, atualizadoPor: "copia-do-documento" }, produtoIds);
      }
    }
    if (faltam.taco && (await marcarCopia(tx, empresaId, "taco", taco.success ? taco.data.linhas.length : 0)) && taco.success) {
      const em = typeof tacoDoc?.importadaEm === "string" && !Number.isNaN(Date.parse(tacoDoc.importadaEm)) ? new Date(tacoDoc.importadaEm) : new Date();
      await gravarTacoImportada(tx, empresaId, { nome: taco.data.nome, colunas: taco.data.colunas, linhas: taco.data.linhas, importadaPor: "copia-do-documento", importadaEm: em });
    }
  });
}

/* ---------- Leitura ---------- */
const paraResposta = (i: LinhaIngrediente): Ingrediente => ({
  id: i.id,
  nome: i.nome,
  tacoCodigo: i.tacoCodigo,
  ativo: i.ativo,
  produtoIds: i.produtoIds,
  produtoPrincipalId: i.produtoPrincipalId,
  versao: i.versao
});

export async function obterIngredientes(perfil: PerfilSessao): Promise<IngredientesResposta> {
  exigirVerParametros(perfil);
  const empresaId = perfil.empresa.id;
  await trazerDoDocumento(empresaId);
  const [ingredientes, taco] = await Promise.all([listarIngredientes(empresaId), obterTacoImportada(empresaId)]);
  return {
    ingredientes: ingredientes.map(paraResposta),
    tacoImportada: taco
      ? { nome: taco.nome, colunas: taco.colunas as [string, string][], linhas: taco.linhas as LinhaTaco[], importadaEm: taco.importadaEm.toISOString() }
      : null,
    podeEditar: podeEditarParametros(perfil)
  };
}

/* ---------- Gravação ---------- */
async function conferir(empresaId: string, entrada: IngredienteEntrada, id?: string): Promise<{ dados: Omit<DadosIngrediente, "atualizadoPor">; produtoIds: string[] }> {
  const [existentes, tabela] = await Promise.all([listarIngredientes(empresaId), tabelaEmUso(empresaId)]);
  const msg = Taco.validarIngrediente({ id, nome: entrada.nome, tacoCodigo: entrada.tacoCodigo }, existentes, Taco.itensDe(tabela));
  if (msg) throw invalido(msg, msg.includes("código") ? "tacoCodigo" : "nome");
  const produtoIds = [...new Set(entrada.produtoIds)];
  const doBanco = await produtosDaEmpresa(empresaId, produtoIds);
  const antes = new Set(existentes.find((x) => x.id === id)?.produtoIds ?? []);
  for (const p of produtoIds) {
    if (!doBanco.has(p)) throw invalido("Um dos produtos escolhidos não existe mais em MER - Produtos.", "produtoIds");
    // Produto inativo só fica se já estava ligado (a tela só oferece os ativos).
    if (doBanco.get(p) !== "ativo" && !antes.has(p)) throw invalido("Só produto ativo pode ser ligado ao ingrediente.", "produtoIds");
    const outro = existentes.find((x) => x.id !== id && x.produtoIds.includes(p));
    if (outro) throw invalido(`Um dos produtos já está no ingrediente "${outro.nome}": um produto fica em um ingrediente só.`, "produtoIds");
  }
  const principal = entrada.produtoPrincipalId && produtoIds.includes(entrada.produtoPrincipalId) ? entrada.produtoPrincipalId : (produtoIds[0] ?? null);
  return {
    dados: { nome: entrada.nome.trim(), nomeChave: chaveDoNomeIngrediente(entrada.nome), tacoCodigo: entrada.tacoCodigo, produtoPrincipalId: principal, ativo: entrada.ativo },
    produtoIds
  };
}
const repetido = (e: unknown) => (e as { code?: string; cause?: { code?: string } })?.code === "23505" || (e as { cause?: { code?: string } })?.cause?.code === "23505";
const contar = async (perfil: PerfilSessao, acao: string) => {
  await acaoFeita(perfil, acao, 1).catch(() => undefined);
  await acaoFeita(perfil, ACAO_GERAL, 1, new Date(), TELA_NO_MENU).catch(() => undefined);
};
// Duas pessoas ao mesmo tempo: o banco barra o nome ou o produto repetido; a mensagem é a mesma da conferência.
const erroDeGravacao = (e: unknown) => (repetido(e) ? invalido("Já existe um ingrediente com este nome, ou um dos produtos já está noutro ingrediente.", "nome") : e);

export async function criarIngrediente(perfil: PerfilSessao, entrada: IngredienteEntrada): Promise<Ingrediente> {
  exigirEditarParametros(perfil);
  const empresaId = perfil.empresa.id;
  await trazerDoDocumento(empresaId);
  const { dados, produtoIds } = await conferir(empresaId, entrada);
  const id = "ing-" + randomUUID();
  try {
    const gravou = await banco.transaction((tx) => inserirIngrediente(tx, empresaId, id, { ...dados, atualizadoPor: perfil.usuarioId }, produtoIds));
    if (!gravou) throw invalido("Já existe um ingrediente com este nome.", "nome");
  } catch (e) {
    throw erroDeGravacao(e);
  }
  await contar(perfil, "producao:salvar-ingrediente");
  return paraResposta((await obterIngrediente(empresaId, id))!);
}

export async function editarIngrediente(perfil: PerfilSessao, id: string, entrada: IngredienteEntrada & { versao: number }): Promise<Ingrediente> {
  exigirEditarParametros(perfil);
  const empresaId = perfil.empresa.id;
  if (!(await obterIngrediente(empresaId, id))) throw naoEncontrado();
  const { dados, produtoIds } = await conferir(empresaId, entrada, id);
  let gravou = false;
  try {
    gravou = await atualizarIngrediente(empresaId, id, entrada.versao, { ...dados, atualizadoPor: perfil.usuarioId }, produtoIds);
  } catch (e) {
    throw erroDeGravacao(e);
  }
  if (!gravou) throw conflito("Outra pessoa salvou este ingrediente antes de você. A tela foi atualizada: confira e salve de novo.", "VERSAO_DESATUALIZADA");
  await contar(perfil, "producao:salvar-ingrediente");
  return paraResposta((await obterIngrediente(empresaId, id))!);
}

/** Excluir (a ficha técnica usa os produtos, não o ingrediente: nada aponta para ele). Os vínculos com os produtos saem junto. */
export async function removerIngrediente(perfil: PerfilSessao, id: string): Promise<void> {
  exigirEditarParametros(perfil);
  if (!(await excluirIngrediente(perfil.empresa.id, id))) throw naoEncontrado();
}

/** Troca a tabela em uso pela importada (CSV lido na tela com as regras de lerCsv; o servidor confere o formato de novo). */
export async function importarTaco(perfil: PerfilSessao, entrada: TacoImportadaEntrada): Promise<IngredientesResposta> {
  exigirEditarParametros(perfil);
  const empresaId = perfil.empresa.id;
  await trazerDoDocumento(empresaId);
  await gravarTacoImportada(banco, empresaId, { nome: entrada.nome, colunas: entrada.colunas, linhas: entrada.linhas, importadaPor: perfil.usuarioId });
  await contar(perfil, "producao:importar-taco");
  return obterIngredientes(perfil);
}

/** Volta à TACO oficial: a importada deixa de valer (sai da tabela; quem quiser de novo importa o CSV). */
export async function voltarTacoOficial(perfil: PerfilSessao): Promise<IngredientesResposta> {
  exigirEditarParametros(perfil);
  const empresaId = perfil.empresa.id;
  await trazerDoDocumento(empresaId);
  await apagarTacoImportada(empresaId);
  return obterIngredientes(perfil);
}
