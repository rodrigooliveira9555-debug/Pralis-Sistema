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
  type TacoImportadaEntrada,
  type TbcaImportada,
  type TbcaImportadaEntrada
} from "@cicluz/shared";
import { acaoFeita } from "../agenda/acoes-tela.service.ts";
import { banco, type TransacaoBanco } from "../banco/conexao.ts";
import { conflito, ErroDominio } from "../erros.ts";
import { documento } from "../fichas/producao-produto.repository.ts";
import { copiaFeita, marcarCopia } from "./locais.repository.ts";
import { exigirEditarParametros, exigirVerParametros, podeEditarParametros } from "./parametros-custo.service.ts";
import {
  apagarTacoImportada,
  apagarTbcaImportada,
  atualizarIngrediente,
  excluirIngrediente,
  gravarTacoImportada,
  gravarTbcaImportada,
  inserirIngrediente,
  ligarLinhasAoIngrediente,
  ligarTodasAsLinhas,
  listarIngredientes,
  obterIngrediente,
  obterTacoImportada,
  obterTbcaImportada,
  produtosDaEmpresa,
  resumoTbcaImportada,
  renomearIngrediente,
  usosNasFichas,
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
/** P-97, entrega 2: os alimentos da TBCA importada (vazio = não importada). */
export async function itensTbcaEmUso(empresaId: string, executor: TransacaoBanco | typeof banco = banco) {
  const t = await obterTbcaImportada(empresaId, executor);
  return t ? Taco.itensDe({ colunas: t.colunas as [string, string][], linhas: t.linhas as LinhaTaco[] }) : [];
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
      // P-97 (0083): um item da TACO = um nome comum entre os ativos. O repetido entra inativo e as marcas dele vão para o primeiro (a mesma
      // junção da 0083); o primeiro é gravado depois de juntar.
      const validos = lista.filter((i) => {
        const chave = chaveDoNomeIngrediente(i.nome);
        if (nomes.has(chave)) return false;
        nomes.add(chave);
        return true;
      });
      const juntos = validos.map((i) => ({ ...i, produtoIds: [...i.produtoIds], repetido: false }));
      const primeiroDoItem = new Map<number, (typeof juntos)[number]>();
      for (const i of juntos) {
        if (!i.ativo || i.tacoCodigo == null) continue;
        const primeiro = primeiroDoItem.get(i.tacoCodigo);
        if (!primeiro) primeiroDoItem.set(i.tacoCodigo, i);
        else {
          primeiro.produtoIds.push(...i.produtoIds);
          i.produtoIds = [];
          i.repetido = true;
        }
      }
      for (const i of juntos) {
        const produtoIds = i.produtoIds.filter((p) => existentes.has(p) && !usados.has(p));
        produtoIds.forEach((p) => usados.add(p));
        const principal = i.principal && produtoIds.includes(i.principal) ? i.principal : (produtoIds[0] ?? null);
        await inserirIngrediente(tx, empresaId, i.id, { nome: i.nome, nomeChave: chaveDoNomeIngrediente(i.nome), tacoCodigo: i.tacoCodigo, tbcaCodigo: null, produtoPrincipalId: principal, ativo: i.ativo && !i.repetido, atualizadoPor: i.repetido ? "copia-do-documento-0083" : "copia-do-documento" }, produtoIds);
      }
      // As fichas copiadas antes chegam com a marca só: passam ao nome comum.
      await ligarTodasAsLinhas(empresaId, tx);
    }
    if (faltam.taco && (await marcarCopia(tx, empresaId, "taco", taco.success ? taco.data.linhas.length : 0)) && taco.success) {
      const em = typeof tacoDoc?.importadaEm === "string" && !Number.isNaN(Date.parse(tacoDoc.importadaEm)) ? new Date(tacoDoc.importadaEm) : new Date();
      await gravarTacoImportada(tx, empresaId, { nome: taco.data.nome, colunas: taco.data.colunas, linhas: taco.data.linhas, importadaPor: "copia-do-documento", importadaEm: em });
    }
  });
}

/* ---------- P-97, entrega 1: o nome comum é o da TACO ---------- */
const PARTE_NOMES = "ingredientes-nome-taco";
/**
 * Dá a cada ingrediente ligado à TACO o nome do item dela (Taco.nomeComum). O nome que já é de outro ingrediente não é tomado (fica como
 * está, para a pessoa resolver na tela). Roda dentro da transação de quem chama.
 */
async function renomearPelaTaco(
  tx: TransacaoBanco,
  empresaId: string,
  itens: ReturnType<typeof Taco.itensDe>,
  itensTbca?: ReturnType<typeof Taco.itensDe>
): Promise<number> {
  const lista = await listarIngredientes(empresaId, tx);
  // Entrega 2: com o alimento da TBCA ligado, o nome é o dele.
  const tbca = itensTbca ?? (await itensTbcaEmUso(empresaId, tx));
  const chaves = new Map(lista.map((i) => [i.nomeChave, i.id]));
  let n = 0;
  // Só os ativos: o repetido que a 0083 inativou (mesmo item da TACO) fica com o nome dele e não toma o nome do que ficou.
  for (const i of lista.filter((x) => x.ativo)) {
    const nome = Taco.nomeComum(i, itens, tbca);
    if (!nome || nome === i.nome) continue;
    const chave = chaveDoNomeIngrediente(nome);
    const dono = chaves.get(chave);
    if (dono && dono !== i.id) continue;
    chaves.delete(i.nomeChave);
    chaves.set(chave, i.id);
    await renomearIngrediente(tx, empresaId, i.id, nome, chave);
    n++;
  }
  return n;
}
/** O acerto único dos nomes (na primeira leitura depois da 0083); a marca fica em producao_copias_documento. */
export async function acertarNomesPelaTaco(empresaId: string): Promise<void> {
  if (await copiaFeita(empresaId, PARTE_NOMES)) return;
  // Antes, a cópia dos ingredientes do documento antigo: o acerto não pode passar na frente dela (senão os copiados depois ficariam com o
  // nome digitado).
  await trazerDoDocumento(empresaId);
  const itens = Taco.itensDe(await tabelaEmUso(empresaId));
  await banco.transaction(async (tx) => {
    if (!(await marcarCopia(tx, empresaId, PARTE_NOMES, 0))) return;
    await renomearPelaTaco(tx, empresaId, itens);
  });
}

/* ---------- Leitura ---------- */
const paraResposta = (i: LinhaIngrediente): Ingrediente => ({
  id: i.id,
  nome: i.nome,
  tacoCodigo: i.tacoCodigo,
  tbcaCodigo: i.tbcaCodigo ?? null,
  ativo: i.ativo,
  produtoIds: i.produtoIds,
  produtoPrincipalId: i.produtoPrincipalId,
  versao: i.versao
});

export async function obterIngredientes(perfil: PerfilSessao): Promise<IngredientesResposta> {
  exigirVerParametros(perfil);
  const empresaId = perfil.empresa.id;
  await trazerDoDocumento(empresaId);
  await acertarNomesPelaTaco(empresaId);
  const [ingredientes, taco, tbca] = await Promise.all([listarIngredientes(empresaId), obterTacoImportada(empresaId), resumoTbcaImportada(empresaId)]);
  return {
    ingredientes: ingredientes.map(paraResposta),
    tacoImportada: taco
      ? { nome: taco.nome, colunas: taco.colunas as [string, string][], linhas: taco.linhas as LinhaTaco[], importadaEm: taco.importadaEm.toISOString() }
      : null,
    tbca: tbca ? { nome: tbca.nome, importadaEm: tbca.importadaEm.toISOString(), alimentos: tbca.alimentos } : null,
    podeEditar: podeEditarParametros(perfil)
  };
}

/* ---------- Gravação ---------- */
async function conferir(empresaId: string, entrada: IngredienteEntrada, id?: string): Promise<{ dados: Omit<DadosIngrediente, "atualizadoPor">; produtoIds: string[] }> {
  const [existentes, tabela, itensTbca] = await Promise.all([listarIngredientes(empresaId), tabelaEmUso(empresaId), itensTbcaEmUso(empresaId)]);
  const itens = Taco.itensDe(tabela);
  const tbcaCodigo = entrada.tbcaCodigo ?? null;
  // P-97: com o alimento da TBCA (entrega 2) ou o item da TACO (entrega 1), o nome comum é o dele (o digitado só vale sem nenhum).
  const nome = Taco.nomeComum({ nome: entrada.nome, tacoCodigo: entrada.tacoCodigo, tbcaCodigo }, itens, itensTbca);
  const msg = Taco.validarIngrediente({ id, nome, tacoCodigo: entrada.tacoCodigo, tbcaCodigo, ativo: entrada.ativo }, existentes, itens, itensTbca);
  if (msg) throw invalido(msg, msg.includes("TBCA") ? "tbcaCodigo" : msg.includes("código") || msg.includes("TACO") ? "tacoCodigo" : "nome");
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
    dados: { nome, nomeChave: chaveDoNomeIngrediente(nome), tacoCodigo: entrada.tacoCodigo, tbcaCodigo, produtoPrincipalId: principal, ativo: entrada.ativo },
    produtoIds
  };
}
const repetido = (e: unknown) => (e as { code?: string; cause?: { code?: string } })?.code === "23505" || (e as { cause?: { code?: string } })?.cause?.code === "23505";
const contar = async (perfil: PerfilSessao, acao: string) => {
  await acaoFeita(perfil, acao, 1).catch(() => undefined);
  await acaoFeita(perfil, ACAO_GERAL, 1, new Date(), TELA_NO_MENU).catch(() => undefined);
};
// Duas pessoas ao mesmo tempo: o banco barra o nome ou o produto repetido; a mensagem é a mesma da conferência.
const erroDeGravacao = (e: unknown) => (repetido(e) ? invalido("Já existe um ingrediente com este nome ou com este item da TACO, ou um dos produtos já está noutro ingrediente.", "nome") : e);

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
  await ligarLinhasAoIngrediente(empresaId, id, produtoIds);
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
  await ligarLinhasAoIngrediente(empresaId, id, produtoIds);
  await contar(perfil, "producao:salvar-ingrediente");
  return paraResposta((await obterIngrediente(empresaId, id))!);
}

/**
 * Excluir: os vínculos com os produtos saem junto. P-97, entrega 1: a ficha técnica aponta para o nome comum, então o que está em alguma ficha
 * não se exclui (inativa-se).
 */
export async function removerIngrediente(perfil: PerfilSessao, id: string): Promise<void> {
  exigirEditarParametros(perfil);
  const usos = await usosNasFichas(perfil.empresa.id, id);
  if (usos) throw conflito(`Este nome comum está em ${usos} ${usos === 1 ? "linha" : "linhas"} de ficha técnica: inative-o em vez de excluir.`, "INGREDIENTE_EM_USO");
  if (!(await excluirIngrediente(perfil.empresa.id, id))) throw naoEncontrado();
}

/** Troca a tabela em uso pela importada (CSV lido na tela com as regras de lerCsv; o servidor confere o formato de novo). */
export async function importarTaco(perfil: PerfilSessao, entrada: TacoImportadaEntrada): Promise<IngredientesResposta> {
  exigirEditarParametros(perfil);
  const empresaId = perfil.empresa.id;
  await trazerDoDocumento(empresaId);
  await banco.transaction(async (tx) => {
    await gravarTacoImportada(tx, empresaId, { nome: entrada.nome, colunas: entrada.colunas, linhas: entrada.linhas, importadaPor: perfil.usuarioId });
    // O nome comum acompanha a tabela em uso.
    await renomearPelaTaco(tx, empresaId, Taco.itensDe({ colunas: entrada.colunas, linhas: entrada.linhas as LinhaTaco[] }));
  });
  await contar(perfil, "producao:importar-taco");
  return obterIngredientes(perfil);
}

/* ---------- P-97, entrega 2: a TBCA importada por arquivo (0084) ---------- */
/** A TBCA inteira (milhares de alimentos): só a busca e a consulta carregam. null = não importada. */
export async function obterTbca(perfil: PerfilSessao): Promise<TbcaImportada | null> {
  exigirVerParametros(perfil);
  const t = await obterTbcaImportada(perfil.empresa.id);
  return t ? { nome: t.nome, colunas: t.colunas as [string, string][], linhas: t.linhas as TbcaImportada["linhas"], importadaEm: t.importadaEm.toISOString() } : null;
}
/**
 * Importa (ou troca) a TBCA da empresa: o arquivo que a empresa recebeu com a autorização da coordenação da TBCA (os termos dela não
 * permitem reproduzir os dados sem isso; P-97, pergunta 4). O nome comum dos ingredientes ligados acompanha a tabela nova.
 */
export async function importarTbca(perfil: PerfilSessao, entrada: TbcaImportadaEntrada): Promise<IngredientesResposta> {
  exigirEditarParametros(perfil);
  const empresaId = perfil.empresa.id;
  await trazerDoDocumento(empresaId);
  await banco.transaction(async (tx) => {
    await gravarTbcaImportada(tx, empresaId, { nome: entrada.nome, colunas: entrada.colunas, linhas: entrada.linhas, importadaPor: perfil.usuarioId });
    await renomearPelaTaco(tx, empresaId, Taco.itensDe(await tabelaEmUso(empresaId)), Taco.itensDe({ colunas: entrada.colunas, linhas: entrada.linhas as LinhaTaco[] }));
  });
  await contar(perfil, "producao:importar-tbca");
  return obterIngredientes(perfil);
}
/** Tira a TBCA: a nutrição volta a vir da TACO; os códigos TBCA ficam guardados nos ingredientes (aparecem avisados até religar). */
export async function removerTbca(perfil: PerfilSessao): Promise<IngredientesResposta> {
  exigirEditarParametros(perfil);
  const empresaId = perfil.empresa.id;
  await banco.transaction(async (tx) => {
    await apagarTbcaImportada(tx, empresaId);
    await renomearPelaTaco(tx, empresaId, Taco.itensDe(await tabelaEmUso(empresaId)), []);
  });
  return obterIngredientes(perfil);
}

/** Volta à TACO oficial: a importada deixa de valer (sai da tabela; quem quiser de novo importa o CSV). */
export async function voltarTacoOficial(perfil: PerfilSessao): Promise<IngredientesResposta> {
  exigirEditarParametros(perfil);
  const empresaId = perfil.empresa.id;
  await trazerDoDocumento(empresaId);
  await apagarTacoImportada(empresaId);
  await banco.transaction((tx) => renomearPelaTaco(tx, empresaId, Taco.itensDe(TACO_OFICIAL)));
  return obterIngredientes(perfil);
}
