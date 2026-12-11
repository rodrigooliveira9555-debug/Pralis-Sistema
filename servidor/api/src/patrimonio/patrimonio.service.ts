import { randomUUID } from "node:crypto";
import { cnpjValido, faltasDoEquipamento, PatrimonioDominio } from "@cicluz/shared";
import type {
  BemBaixa,
  BemCriacao,
  BemEdicao,
  BemResposta,
  FichaQueUsaBem,
  PerfilSessao,
  ResumoPatrimonio,
  SituacaoBem,
  TipoProcesso,
  TipoProcessoEntrada,
  TransferenciaPatrimonio,
  UtensiliosDoEquipamento
} from "@cicluz/shared";
import { banco, type TransacaoBanco } from "../banco/conexao.ts";
import { violouUnico } from "../acessos/acessos.service.ts";
import { produtosComNivelNoBem } from "../estoque-cascata/estoque-cascata.repository.ts";
import { conflito, ErroDominio, proibido } from "../erros.ts";
import {
  atualizarComVersao,
  atualizarTipoProcesso,
  bensComVinculosPendentes,
  documentoDaProducao,
  donoDoNumero,
  equipamentosQueUsam,
  fichasQueUsam,
  produtosQueVendemNo,
  excluirComVersao,
  gravarDados,
  idsDeBens,
  idsDeProcessos,
  inserirBem,
  inserirSeNaoExiste,
  inserirTipoProcesso,
  listarBens,
  locaisDaProducao,
  listarTiposProcesso,
  nomeDeProcessoEmUso,
  nomesDeProdutos,
  obterBem,
  travarTransferencia,
  apagarNaoConcluidos,
  trocarEquipamentosDoUtensilio,
  trocarVinculos,
  type BemComVinculos,
  type NovoBem
} from "./patrimonio.repository.ts";

// Quem pode, sem regra nova (era assim no documento cicluz-patrimonio-v1): toda conta ativa vê e grava; a
// conta de posto do caixa só vê; transferir os bens do aparelho é do administrador (como em Produtos).
// O administrador grava mesmo com um caixa ligado à conta dele (04/12/2026: a conta do dono tem o PDV 1 e não salvava nada).
export function exigirGravar(perfil: PerfilSessao) {
  if (perfil.posto && perfil.papel !== "administrador") throw proibido("A conta do caixa não altera o Patrimônio.", "POSTO_SO_LE");
}
function exigirAdministrador(perfil: PerfilSessao) {
  if (perfil.papel !== "administrador") throw proibido("Só o administrador transfere os bens do aparelho para o servidor.", "ADMIN_ONLY");
}

const naoEncontrado = () => new ErroDominio("Bem não encontrado no Patrimônio", 404, "NOT_FOUND");
const alterado = () =>
  conflito("Outra pessoa alterou este bem enquanto você editava. Feche e abra de novo para ver a versão atual.", "BEM_ALTERADO");
// Duas gravações ao mesmo tempo passam juntas pela conferência e esbarram no banco: vira 409 com a mensagem certa, não 500.
function traduzirErroDoBanco(erro: unknown): never {
  const pg = ((erro as { cause?: unknown })?.cause ?? erro) as { code?: string };
  if (violouUnico(erro, "patrimonio_bens_numero_uq")) throw conflito("Já existe um bem com este número de patrimônio.", "NUMERO_EM_USO");
  if (violouUnico(erro, "patrimonio_bens_empresa_id_id_pk")) throw conflito("Este bem já está cadastrado.", "BEM_JA_EXISTE");
  if (violouUnico(erro, "tipos_processo_nome_uq")) throw conflito("Já existe um processo com este nome.", "PROCESSO_REPETIDO");
  if (pg?.code === "23503") throw conflito("Um vínculo mudou ao mesmo tempo (utensílio ou processo em uso, ou que não existe mais). Atualize a tela.", "VINCULO_MUDOU");
  throw erro;
}
const vazioParaNulo = (v: string | null | undefined) => (v === undefined || v === null || v.trim() === "" ? null : v.trim());
const unicos = (ids: readonly string[]) => [...new Set(ids)];

function resposta(l: BemComVinculos, locaisProducao: Set<string> = new Set()): BemResposta {
  const b = l.bem;
  return {
    id: b.id,
    numero: b.numero,
    nome: b.nome,
    categoria: b.categoria,
    situacao: b.situacao as SituacaoBem,
    localId: b.localId,
    processoIds: l.processoIds ?? [],
    utensilioIds: l.utensilioIds ?? [],
    dados: (b.dados ?? {}) as Record<string, unknown>,
    versao: b.versao,
    atualizadoEm: b.atualizadoEm.toISOString(),
    faltas: b.situacao === "ativo" ? faltasDoEquipamento({ ...((b.dados ?? {}) as Record<string, unknown>), categoria: b.categoria, localNaProducao: Boolean(b.localId && locaisProducao.has(b.localId)), processoIds: l.processoIds ?? [], utensilioIds: l.utensilioIds ?? [] }) : []
  };
}

function colunas(entrada: Omit<BemCriacao, "id" | "processoIds" | "utensilioIds">) {
  return {
    numero: vazioParaNulo(entrada.numero),
    nome: entrada.nome,
    categoria: vazioParaNulo(entrada.categoria),
    situacao: entrada.situacao,
    localId: vazioParaNulo(entrada.localId),
    dados: entrada.dados
  };
}

/** Confere número repetido e se os processos e utensílios existem, com mensagem clara (antes do erro do banco). */
async function conferir(tx: TransacaoBanco, empresaId: string, id: string, entrada: { numero: string | null; processoIds: string[]; utensilioIds: string[] }) {
  const numero = vazioParaNulo(entrada.numero);
  if (numero) {
    const dono = await donoDoNumero(tx, empresaId, numero);
    if (dono && dono.id !== id) throw conflito(`Já existe um bem com o número de patrimônio ${numero} (${dono.nome}).`, "NUMERO_EM_USO");
  }
  const processos = unicos(entrada.processoIds);
  const existentes = await idsDeProcessos(empresaId, processos, tx);
  if (processos.some((p) => !existentes.has(p))) throw new ErroDominio("Um dos processos escolhidos não existe mais. Atualize a tela.", 400, "PROCESSO_INEXISTENTE");
  const utensilios = unicos(entrada.utensilioIds).filter((u) => u !== id);
  const bens = await idsDeBens(empresaId, utensilios, tx);
  if (utensilios.some((u) => !bens.has(u))) throw new ErroDominio("Um dos utensílios escolhidos não existe mais no Patrimônio. Atualize a tela.", 400, "UTENSILIO_INEXISTENTE");
  return { processos, utensilios };
}

/**
 * As regras do cadastro do bem (as mesmas do site: servidor/shared/src/patrimonio-dominio.ts › validarBem), agora também no servidor
 * (migração para React, entrega 4, parte 1, 09/12/2026). O bloco 1 obrigatório (grupo, tipo, plaqueta...) continua conferido pelo
 * formulário; aqui valem as regras de forma (datas, valores, listas, peças, ciclos, vínculos) e o nome da máquina único.
 * Ao editar, só se recusa o que PIORA o bem: o Organograma (local), o VND (nome da máquina) e o utensílio que entra no equipamento gravam
 * bens antigos incompletos, e um problema que o bem já tinha não pode impedir essas gravações.
 */
const hojeIso = () => new Date().toISOString().slice(0, 10);
async function conferirRegras(empresaId: string, id: string, entrada: Omit<BemCriacao, "id">, antes: BemComVinculos | null) {
  const todos = await listarBens(empresaId);
  const bens = todos.filter((l) => l.bem.id !== id).map((l) => PatrimonioDominio.bemDaApi({ ...l.bem, processoIds: l.processoIds, utensilioIds: l.utensilioIds }));
  const ctx = { bens, hoje: hojeIso(), cnpjValid: cnpjValido, categoriaObrigatoria: false, dadosObrigatorios: false };
  const problemas = (b: Parameters<typeof PatrimonioDominio.bemDaApi>[0]) => PatrimonioDominio.problemasDoBem(PatrimonioDominio.normalizar(PatrimonioDominio.bemDaApi(b)), ctx);
  const depois = problemas({ ...entrada, id });
  if (!depois.length) return;
  const jaTinha = new Set(antes ? problemas({ ...antes.bem, processoIds: antes.processoIds, utensilioIds: antes.utensilioIds }) : []);
  const novo = depois.find((m) => !jaTinha.has(m));
  if (novo) throw new ErroDominio(novo, 400, "BEM_INVALIDO");
}

/* ---------- Fichas técnicas do site antigo (documento cicluz-producao-v1 › fichas, até a Ficha Técnica nova do bloco C) ---------- */
type FichaTecnica = { id: string; nome: string; produtoId: string; processos: string[]; bens: string[] };
const textoDe = (v: unknown) => (typeof v === "string" ? v : "");
const listaDe = (v: unknown): Record<string, unknown>[] => (Array.isArray(v) ? v.filter((x): x is Record<string, unknown> => Boolean(x) && typeof x === "object") : []);
/** As fichas técnicas do documento: os processos das etapas (como estão guardados) e os bens das etapas. Documento ilegível = nenhuma. */
export function fichasTecnicasDoDocumento(valor: string | null): FichaTecnica[] {
  if (!valor) return [];
  let doc: unknown;
  try {
    doc = JSON.parse(valor);
  } catch {
    return [];
  }
  const fichas = doc && typeof doc === "object" ? (doc as Record<string, unknown>)["fichas"] : null;
  return listaDe(fichas)
    .filter((f) => textoDe(f["id"]))
    .map((f) => {
      const etapas = listaDe(f["etapas"]);
      return {
        id: textoDe(f["id"]),
        nome: textoDe(f["nome"]),
        produtoId: textoDe(f["produtoId"]),
        processos: etapas.map((e) => textoDe(e["processo"])).filter(Boolean),
        bens: etapas.flatMap((e) => listaDe(e["recursos"]).map((r) => textoDe(r["patrimonioId"]))).filter(Boolean)
      };
    });
}
async function fichasTecnicas(empresaId: string, tx?: TransacaoBanco) {
  return fichasTecnicasDoDocumento(await documentoDaProducao(empresaId, tx));
}
/** "Do zero (Pão francês)": o nome da ficha técnica com o produto dela. */
async function comNomes(empresaId: string, fichas: FichaTecnica[], tx?: TransacaoBanco): Promise<FichaQueUsaBem[]> {
  const nomes = await nomesDeProdutos(empresaId, [...new Set(fichas.map((f) => f.produtoId).filter(Boolean))], tx);
  return fichas.map((f) => {
    const produto = nomes.get(f.produtoId);
    return { tipo: "tecnica", id: f.id, nome: `${f.nome || "Ficha técnica"}${produto ? ` (${produto})` : ""}` };
  });
}
/** Todas as fichas que usam o bem: a Ficha do Produto (equipamento principal ou utensílio) e a Ficha Técnica (equipamento de uma etapa). */
async function fichasQueUsamOBem(tx: TransacaoBanco, empresaId: string, bemId: string): Promise<FichaQueUsaBem[]> {
  const [doProduto, tecnicas] = await Promise.all([fichasQueUsam(tx, empresaId, bemId), fichasTecnicas(empresaId, tx)]);
  return [
    ...doProduto.map((p): FichaQueUsaBem => ({ tipo: "produto", id: p.id, nome: p.nome })),
    ...(await comNomes(empresaId, tecnicas.filter((f) => f.bens.includes(bemId)), tx))
  ];
}
const algunsNomes = (l: { nome: string }[]) => l.slice(0, 3).map((x) => x.nome).join(", ") + (l.length > 3 ? "…" : "");

/* ---------- Consultas ---------- */
export async function resumo(_perfil: PerfilSessao): Promise<ResumoPatrimonio> {
  const empresaId = _perfil.empresa.id;
  const [bens, tipos, producao] = await Promise.all([listarBens(empresaId), listarTiposProcesso(empresaId), locaisDaProducao(empresaId)]);
  return { bens: bens.map((b) => resposta(b, producao)), tiposProcesso: PatrimonioDominio.ordenarProcessos(tipos) };
}

/**
 * A3: os utensílios do equipamento (os ligados a ele e os que os ciclos dele contam), com a situação e a capacidade do equipamento em cada
 * um. É a leitura que a etapa da Ficha Técnica nova (bloco C) usa para listar só os utensílios do equipamento escolhido.
 */
export async function utensiliosDoEquipamento(perfil: PerfilSessao, id: string): Promise<UtensiliosDoEquipamento> {
  const empresaId = perfil.empresa.id;
  const linha = await obterBem(empresaId, id);
  if (!linha) throw naoEncontrado();
  const bem = PatrimonioDominio.bemDaApi({ ...linha.bem, processoIds: linha.processoIds, utensilioIds: linha.utensilioIds });
  const ciclos = PatrimonioDominio.ciclosDoBem(bem);
  const ids = unicos([...linha.utensilioIds, ...ciclos.filter((c) => c.unidade === "UTS" && c.utensilioId).map((c) => c.utensilioId)]);
  const utensilios = (await listarBens(empresaId)).filter((l) => ids.includes(l.bem.id));
  return {
    equipamento: { id: linha.bem.id, nome: linha.bem.nome, situacao: linha.bem.situacao as SituacaoBem, processoIds: linha.processoIds },
    utensilios: utensilios.map((u) => ({
      id: u.bem.id,
      nome: u.bem.nome,
      situacao: u.bem.situacao as SituacaoBem,
      ciclos: ciclos
        .filter((c) => c.unidade === "UTS" && c.utensilioId === u.bem.id)
        .map((c) => ({ tipo: c.tipo, minimo: c.minimo, maximo: c.maximo, tempoMin: c.tempoMin, tempoPor: c.tempoPor }))
    }))
  };
}

export async function obter(perfil: PerfilSessao, id: string) {
  const [linha, producao] = await Promise.all([obterBem(perfil.empresa.id, id), locaisDaProducao(perfil.empresa.id)]);
  if (!linha) throw naoEncontrado();
  return resposta(linha, producao);
}

/* ---------- Cadastro ---------- */
// O id vem da tela (bem-<uuid>), como sempre foi: as fichas, os contratos e os subgrupos já apontam para ele.
export async function criar(perfil: PerfilSessao, entrada: BemCriacao) {
  exigirGravar(perfil);
  const empresaId = perfil.empresa.id;
  await banco.transaction(async (tx) => {
    if ((await idsDeBens(empresaId, [entrada.id], tx)).size) throw conflito("Este bem já está cadastrado.", "BEM_JA_EXISTE");
    const { processos, utensilios } = await conferir(tx, empresaId, entrada.id, entrada);
    await conferirRegras(empresaId, entrada.id, entrada, null);
    await inserirBem(tx, { empresaId, id: entrada.id, ...colunas(entrada), criadoPor: perfil.usuarioId, atualizadoPor: perfil.usuarioId });
    await trocarVinculos(tx, empresaId, entrada.id, processos, utensilios);
  }).catch(traduzirErroDoBanco);
  return obter(perfil, entrada.id);
}

/**
 * Editar. A6 (Ficha do Produto — Estrutura e Processos, 10/12/2026): se o ciclo ou a capacidade mudou, a resposta traz as fichas que usam o
 * bem (fichasAfetadas), para a tela avisar quem salvou. Nada é bloqueado nem mudado nas fichas.
 */
export async function editar(perfil: PerfilSessao, id: string, entrada: BemEdicao): Promise<BemResposta> {
  exigirGravar(perfil);
  const empresaId = perfil.empresa.id;
  const afetadas = await banco.transaction(async (tx) => {
    const antes = await obterBem(empresaId, id, tx);
    if (!antes) throw naoEncontrado();
    const { processos, utensilios } = await conferir(tx, empresaId, id, entrada);
    await conferirRegras(empresaId, id, entrada, antes);
    if (!(await atualizarComVersao(tx, empresaId, id, entrada.versao, { ...colunas(entrada), atualizadoPor: perfil.usuarioId }))) throw alterado();
    await trocarVinculos(tx, empresaId, id, processos, utensilios);
    const mudou = PatrimonioDominio.capacidadeMudou(
      PatrimonioDominio.bemDaApi({ ...antes.bem, processoIds: antes.processoIds, utensilioIds: antes.utensilioIds }),
      PatrimonioDominio.bemDaApi({ ...entrada, id })
    );
    return mudou ? fichasQueUsamOBem(tx, empresaId, id) : null;
  }).catch(traduzirErroDoBanco);
  const bem = await obter(perfil, id);
  return afetadas ? { ...bem, fichasAfetadas: afetadas } : bem;
}

/**
 * Baixa patrimonial (entrega 4, parte 2, 09/12/2026; antes só o site fazia): a regra é a do site (patrimonio-dominio.ts › aplicarBaixa):
 * motivo da lista, data válida e não futura; marca Baixado, tira das escolhas da Produção e registra no histórico. Não apaga nada.
 */
export async function baixar(perfil: PerfilSessao, id: string, pedido: BemBaixa) {
  exigirGravar(perfil);
  const empresaId = perfil.empresa.id;
  await banco.transaction(async (tx) => {
    const antes = await obterBem(empresaId, id, tx);
    if (!antes) throw naoEncontrado();
    const agora = new Date().toISOString();
    const r = PatrimonioDominio.aplicarBaixa(PatrimonioDominio.bemDaApi({ ...antes.bem, processoIds: antes.processoIds, utensilioIds: antes.utensilioIds }), pedido, hojeIso(), agora);
    if ("erro" in r) throw new ErroDominio(r.erro, 400, "BAIXA_INVALIDA");
    const api = PatrimonioDominio.bemParaApi(r.bem);
    if (!(await atualizarComVersao(tx, empresaId, id, pedido.versao, { ...colunas({ ...api, situacao: "baixado" }), atualizadoPor: perfil.usuarioId }))) throw alterado();
  }).catch(traduzirErroDoBanco);
  return obter(perfil, id);
}

/**
 * UT.03: em quais equipamentos o utensílio entra (o formulário do utensílio escolhe; antes o site mandava cada equipamento separado).
 * Só equipamentos que existem nesta empresa; o próprio utensílio não entra nele mesmo. Devolve os ids dos equipamentos em que ele entra.
 */
export async function equipamentosDoUtensilio(perfil: PerfilSessao, utensilioId: string, equipamentoIds: string[]) {
  exigirGravar(perfil);
  const empresaId = perfil.empresa.id;
  const querem = unicos(equipamentoIds).filter((x) => x !== utensilioId);
  return banco.transaction(async (tx) => {
    if (!(await obterBem(empresaId, utensilioId, tx))) throw naoEncontrado();
    const existem = await idsDeBens(empresaId, querem, tx);
    if (querem.some((x) => !existem.has(x))) throw new ErroDominio("Um dos equipamentos escolhidos não existe mais no Patrimônio. Atualize a tela.", 400, "EQUIPAMENTO_INEXISTENTE");
    const hoje = new Set((await equipamentosQueUsam(tx, empresaId, utensilioId)).map((e) => e.id));
    const entrar = querem.filter((x) => !hoje.has(x));
    const sair = [...hoje].filter((x) => !querem.includes(x));
    await trocarEquipamentosDoUtensilio(tx, empresaId, utensilioId, entrar, sair, perfil.usuarioId);
    return { equipamentoIds: querem };
  }).catch(traduzirErroDoBanco);
}
/** Excluir só o que não está em uso (RI03); o caminho para o que está em uso é inativar ou dar baixa. */
export async function excluir(perfil: PerfilSessao, id: string, versao: number) {
  exigirGravar(perfil);
  const empresaId = perfil.empresa.id;
  await banco.transaction(async (tx) => {
    if (!(await obterBem(empresaId, id, tx))) throw naoEncontrado();
    const usam = await equipamentosQueUsam(tx, empresaId, id);
    if (usam.length) {
      const nomes = usam.slice(0, 3).map((u) => u.nome).join(", ") + (usam.length > 3 ? "…" : "");
      throw conflito(`Este utensílio entra em: ${nomes}. Inative-o em vez de excluir.`, "BEM_EM_USO", { equipamentos: usam.map((u) => u.id) });
    }
    // RI03 / A5: o que uma ficha usa não se exclui, só inativa (antes o banco barrava com "um vínculo mudou ao mesmo tempo"). Vale para a
    // Ficha do Produto e, desde 10/12/2026, para a Ficha Técnica do site antigo (antes só o site conferia, e a lista nova excluía).
    const fichas = await fichasQueUsam(tx, empresaId, id);
    if (fichas.length) {
      throw conflito(`Este bem é usado na Ficha do Produto de: ${algunsNomes(fichas)}. Inative-o em vez de excluir.`, "BEM_EM_USO", { produtos: fichas.map((p) => p.id) });
    }
    const tecnicas = (await fichasTecnicas(empresaId, tx)).filter((f) => f.bens.includes(id));
    if (tecnicas.length) {
      const comNome = await comNomes(empresaId, tecnicas, tx);
      throw conflito(`Este bem é usado na Ficha Técnica: ${algunsNomes(comNome)}. Inative-o em vez de excluir.`, "BEM_EM_USO", { fichasTecnicas: tecnicas.map((f) => f.id) });
    }
    // Bloco D: o bem onde fica um nível do estoque em cascata (ex.: o freezer do congelado) também não se exclui.
    const guardam = await produtosComNivelNoBem(empresaId, id, tx);
    if (guardam.length) {
      throw conflito(`Este bem guarda o estoque em cascata de: ${algunsNomes(guardam)}. Inative-o em vez de excluir.`, "BEM_EM_USO", { produtos: guardam.map((p) => p.id) });
    }
    const vendem = await produtosQueVendemNo(tx, empresaId, id);
    if (vendem.length) {
      const nomes = vendem.slice(0, 3).map((p) => p.nome).join(", ") + (vendem.length > 3 ? "…" : "");
      throw conflito(`Este bem é local de venda de: ${nomes}. Inative-o em vez de excluir.`, "BEM_EM_USO", { produtos: vendem.map((p) => p.id) });
    }
    if (!(await excluirComVersao(tx, empresaId, id, versao))) throw alterado();
  }).catch(traduzirErroDoBanco);
  return { excluido: id };
}

/* ---------- Transferência dos bens do aparelho (uma vez por empresa; nunca sobrescreve) ---------- */
// Os lotes só inserem. Os vínculos com processos e utensílios ficam guardados no bem até a conclusão, quando
// todos já chegaram; o que apontar para bem ou processo que não existe fica guardado no próprio bem (não se perde).
export async function transferir(perfil: PerfilSessao, lote: TransferenciaPatrimonio) {
  exigirAdministrador(perfil);
  const empresaId = perfil.empresa.id;
  await banco.transaction(async (tx) => {
    await travarTransferencia(tx, empresaId);
    // Recomeço: o que ficou de uma tentativa que não concluiu (bens ainda com os vínculos guardados) sai, e entra o documento como
    // está agora. O que já foi concluído nunca é apagado aqui.
    if (lote.recomecar) await apagarNaoConcluidos(tx, empresaId);
    const linhas: NovoBem[] = lote.bens.map((b) => ({
      empresaId,
      id: b.id,
      ...colunas(b),
      dados: { ...b.dados, _vinculosPendentes: { processoIds: b.processoIds, utensilioIds: b.utensilioIds } },
      criadoPor: perfil.usuarioId,
      atualizadoPor: perfil.usuarioId
    }));
    await inserirSeNaoExiste(tx, linhas);
    if (lote.concluir) await montarVinculosPendentes(tx, empresaId);
  });
  const presentes = await idsDeBens(empresaId, lote.bens.map((b) => b.id));
  return {
    recebidos: lote.bens.length,
    presentes: presentes.size,
    faltando: lote.bens.filter((b) => !presentes.has(b.id)).map((b) => ({ id: b.id, numero: b.numero, nome: b.nome }))
  };
}

async function montarVinculosPendentes(tx: TransacaoBanco, empresaId: string) {
  const pendentes = await bensComVinculosPendentes(tx, empresaId);
  for (const p of pendentes) {
    const dados = { ...(p.dados as Record<string, unknown>) };
    const v = (dados["_vinculosPendentes"] ?? {}) as { processoIds?: string[]; utensilioIds?: string[] };
    delete dados["_vinculosPendentes"];
    const processos = unicos(v.processoIds ?? []);
    const utensilios = unicos(v.utensilioIds ?? []).filter((u) => u !== p.id);
    const [procOk, bensOk] = await Promise.all([idsDeProcessos(empresaId, processos, tx), idsDeBens(empresaId, utensilios, tx)]);
    const semCadastro = utensilios.filter((u) => !bensOk.has(u));
    if (semCadastro.length) dados["utensiliosSemCadastro"] = semCadastro;
    await gravarDados(tx, empresaId, p.id, dados);
    await trocarVinculos(tx, empresaId, p.id, processos.filter((x) => procOk.has(x)), utensilios.filter((u) => bensOk.has(u)));
  }
}

/* ---------- Catálogo de processos ---------- */
/** A lista da tela, na ordem da produção, com quantas fichas técnicas (site antigo) usam cada processo (a etapa antiga conta pelo par). */
export async function tiposDeProcesso(perfil: PerfilSessao): Promise<TipoProcesso[]> {
  const empresaId = perfil.empresa.id;
  const [tipos, tecnicas] = await Promise.all([listarTiposProcesso(empresaId), fichasTecnicas(empresaId)]);
  const porProcesso = new Map<string, number>();
  for (const f of tecnicas)
    for (const p of new Set(f.processos.map((v) => PatrimonioDominio.processoDaEtapa(v, tipos)))) porProcesso.set(p, (porProcesso.get(p) ?? 0) + 1);
  return PatrimonioDominio.ordenarProcessos(tipos).map((t) => ({ ...t, fichasTecnicas: porProcesso.get(t.id) ?? 0 }));
}

export async function criarTipoProcesso(perfil: PerfilSessao, entrada: TipoProcessoEntrada) {
  exigirGravar(perfil);
  const empresaId = perfil.empresa.id;
  if (await nomeDeProcessoEmUso(empresaId, entrada.nome, null)) throw conflito(`Já existe o processo ${entrada.nome}.`, "PROCESSO_REPETIDO");
  const id = "proc-" + randomUUID();
  await inserirTipoProcesso(empresaId, id, entrada.nome, entrada.ativo).catch(traduzirErroDoBanco);
  return (await listarTiposProcesso(empresaId)).find((t) => t.id === id)!;
}

// Renomear não mexe nos equipamentos (o vínculo é pelo id). Processo em uso não se apaga: inativa (RI03).
export async function editarTipoProcesso(perfil: PerfilSessao, id: string, entrada: TipoProcessoEntrada) {
  exigirGravar(perfil);
  const empresaId = perfil.empresa.id;
  if (await nomeDeProcessoEmUso(empresaId, entrada.nome, id)) throw conflito(`Já existe o processo ${entrada.nome}.`, "PROCESSO_REPETIDO");
  if (!(await atualizarTipoProcesso(empresaId, id, entrada.nome, entrada.ativo).catch(traduzirErroDoBanco))) throw new ErroDominio("Processo não encontrado", 404, "NOT_FOUND");
  return (await listarTiposProcesso(empresaId)).find((t) => t.id === id)!;
}
