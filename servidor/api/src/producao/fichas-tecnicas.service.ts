import { randomUUID } from "node:crypto";
import {
  ACAO_GERAL,
  FichaTecnica as FT,
  QuemExecuta,
  type ComponenteEntrada,
  type ComponenteFicha,
  type FichaTecnicaDados,
  type FichaTecnicaEntrada,
  type FichasTecnicasResposta,
  type PerfilSessao,
  ProdutoFiscal,
  Taco
} from "@cicluz/shared";
import { acaoFeita } from "../agenda/acoes-tela.service.ts";
import { banco, type TransacaoBanco } from "../banco/conexao.ts";
import { conflito, ErroDominio } from "../erros.ts";
import { listarCargos, listarSalariosVigentes } from "../consultas/consultas.repository.ts";
import { recalcularSituacaoFicha, regraComABase, regrasDaEmpresa } from "../fichas/fichas.repository.ts";
import { arredondamentoDaEmpresa } from "../produtos/produtos.repository.ts";
import { documento } from "../fichas/producao-produto.repository.ts";
import { listarTiposProcesso } from "../patrimonio/patrimonio.repository.ts";
import {
  atualizarComponente,
  atualizarFicha,
  bensParaContas,
  bensParaFicha,
  excluirFicha,
  idsEmUso,
  inserirComponente,
  inserirComponentesIniciais,
  inserirFicha,
  listarComponentes,
  listarFichas,
  marcarPadrao,
  obterFicha,
  produtosParaFicha,
  tirarPadraoDasOutras,
  type ProdutoParaFicha
} from "./fichas-tecnicas.repository.ts";
import { ligarTodasAsLinhas, listarIngredientes } from "./ingredientes.repository.ts";
import { acertarNomesPelaTaco, itensTbcaEmUso, tabelaEmUso } from "./ingredientes.service.ts";
import { marcasDaEmpresa } from "./fichas-tecnicas-marcas.ts";
import { cargosPorProduto } from "./quem-executa.repository.ts";
import { copiaFeita, marcarCopia } from "./locais.repository.ts";
import { ordensComFicha } from "./pedidos.repository.ts";
import { trazerDoDocumento as trazerPedidosDoDocumento } from "./pedidos.service.ts";
import { lerParametros } from "./parametros-custo.repository.ts";
import { exigirEditarParametros, exigirVerParametros, podeEditarParametros } from "./parametros-custo.service.ts";

// Ficha Técnica (Bloco C do plano docs/ficha-produto/estrutura-e-processos.md, 0072). Quem vê e quem grava: os mesmos dos parâmetros de
// custo, dos locais e dos ingredientes (vê quem vê produtos ou a produção; grava quem edita produtos). Toda rota confere sessão, permissão e
// empresa (a da sessão). As regras são as do shared (producao/ficha-tecnica.ts), as mesmas da tela.
const TELA_NO_MENU = "#/saidas-mercadorias/cadastros-geral-producao/producao-fichas";
const PARTE_COPIA = "fichas-tecnicas";
const invalido = (mensagem: string) => new ErroDominio(mensagem, 400, "FICHA_TECNICA_INVALIDA");
const naoEncontrada = () => new ErroDominio("Ficha técnica não encontrada.", 404, "NAO_ENCONTRADO");
const repetido = (e: unknown) => (e as { code?: string; cause?: { code?: string } })?.code === "23505" || (e as { cause?: { code?: string } })?.cause?.code === "23505";
const contar = async (perfil: PerfilSessao, acao: string) => {
  await acaoFeita(perfil, acao, 1).catch(() => undefined);
  await acaoFeita(perfil, ACAO_GERAL, 1, new Date(), TELA_NO_MENU).catch(() => undefined);
};

/* ---------- O contexto das regras ---------- */
/** P-99, pergunta 1 (Zé, 22/12/2026): o rendimento de cada produto pelo pedido mínimo do Como se pede (o do montado, pela base de agora). */
async function rendimentosDaEmpresa(empresaId: string, produtos: ReadonlyMap<string, ProdutoParaFicha>): Promise<Record<string, FT.RendimentoDoPedido>> {
  const { regras } = await regrasDaEmpresa(empresaId);
  const regraDe = new Map(regras.map((x) => [x.produto.id, x.regra]));
  const saida: Record<string, FT.RendimentoDoPedido> = {};
  for (const { produto, regra: propria } of regras) {
    const regra = regraComABase(propria, regraDe);
    const r = FT.rendimentoDoPedido({ minimo: regra.minimo == null ? null : Number(regra.minimo), unidade: regra.unidade }, produtos.get(produto.id));
    if (r) saida[produto.id] = r;
  }
  return saida;
}
async function contexto(empresaId: string, antes: FichaTecnicaDados | null = null) {
  const [produtos, { bens, processosDo, locais }, catalogo, componentes, fichas, ingredientes] = await Promise.all([
    produtosParaFicha(empresaId),
    bensParaFicha(empresaId),
    listarTiposProcesso(empresaId),
    listarComponentes(empresaId),
    listarFichas(empresaId),
    listarIngredientes(empresaId)
  ]);
  const ingredientePorId = new Map(ingredientes.map((i) => [i.id, i]));
  const fichasDo = new Map<string, FichaTecnicaDados[]>();
  for (const f of fichas) fichasDo.set(f.produtoId, [...(fichasDo.get(f.produtoId) ?? []), f]);
  const ctx: FT.ContextoFicha = {
    produto: (id) => produtos.get(id),
    fabricado: (id) => Boolean(produtos.get(id)?.fabricado),
    componentes,
    catalogo,
    processosDoBem: (id) => processosDo.get(id) ?? [],
    bemExiste: (id) => bens.has(id),
    localExiste: (id) => locais.has(id),
    antes,
    // A ficha que está sendo salva entra com a estrutura nova (o ciclo é conferido com ela, não com a gravada).
    estruturaDe: (produtoId) => (fichasDo.get(produtoId) ?? []).filter((f) => f.id !== antes?.id).flatMap((f) => f.estrutura.map((x) => x.produtoId)),
    // P-97, entrega 1: a linha com nome comum tem a marca de referência entre as marcas dele.
    ingrediente: (id) => ingredientePorId.get(id)
  };
  return { ctx, produtos, fichas, componentes };
}

/* ---------- Cópia única do documento antigo (cicluz-producao-v1 › fichas) ---------- */
/**
 * As fichas técnicas que a tela antiga guardou, convertidas (plano, seção 5.2): mesmo id da ficha (as ordens de produção apontam para ele),
 * estrutura e etapas por FT.fichaDeAntes, etapas automáticas no lugar. A ficha sem o mínimo (produto que não existe mais, rendimento zero)
 * fica só no documento, que não muda. Não grava nada.
 */
async function fichasDoDocumento(empresaId: string, executor: TransacaoBanco | typeof banco): Promise<Omit<FichaTecnicaDados, "versao">[]> {
  const doc = (await documento(empresaId, "cicluz-producao-v1", executor)) as { fichas?: unknown } | null;
  const antigas = Array.isArray(doc?.fichas) ? (doc.fichas as FT.FichaAntiga[]) : [];
  if (!antigas.length) return [];
  const [produtos, { bens, locais }, catalogo, usados] = await Promise.all([
    produtosParaFicha(empresaId, executor),
    bensParaFicha(empresaId, executor),
    listarTiposProcesso(empresaId, executor),
    idsEmUso(empresaId, executor)
  ]);
  const reservarId = (id: string) => {
    let novo = id.slice(0, 80);
    while (usados.has(novo)) novo = (id.slice(0, 60) + "-" + randomUUID().slice(0, 8)).slice(0, 80);
    usados.add(novo);
    return novo;
  };
  const vistas = new Set<string>();
  const comPadrao = new Set<string>();
  const novas: Omit<FichaTecnicaDados, "versao">[] = [];
  for (const a of antigas) {
    const idAntigo = typeof a.id === "string" ? a.id.trim() : "";
    if (!idAntigo || vistas.has(idAntigo) || usados.has(idAntigo)) continue;
    vistas.add(idAntigo);
    const f = FT.fichaDeAntes(a, { catalogo, produtoExiste: (id) => produtos.has(id), bemExiste: (id) => bens.has(id), localExiste: (id) => locais.has(id), reservarId });
    if (!f) continue;
    usados.add(f.id);
    // Uma padrão por produto (o banco garante): a primeira que vier.
    if (f.padrao && comPadrao.has(f.produtoId)) f.padrao = false;
    if (f.padrao) comPadrao.add(f.produtoId);
    // Faixa de produção invertida (a ficha antiga não conferia): fica só o "de".
    if (f.producaoDe != null && f.producaoAte != null && f.producaoDe > f.producaoAte) f.producaoAte = null;
    f.etapas = FT.sincronizarAutomaticas(f.etapas, f.estrutura, (id) => produtos.get(id), (tipo) => reservarId(f.id + "-" + tipo));
    novas.push(f);
  }
  return novas;
}

/**
 * Traz para a tabela, uma vez por empresa, as fichas do documento. Acontece quando alguém lê ou grava a Ficha Técnica (a tela nova e a
 * porta do site); a marca fica em producao_copias_documento, na mesma transação. Com tx, roda dentro da transação de quem chama.
 */
export async function trazerFichasDoDocumento(empresaId: string, tx?: TransacaoBanco): Promise<void> {
  if (!tx) {
    if (await copiaFeita(empresaId, PARTE_COPIA)) return;
    return banco.transaction((t) => trazerFichasDoDocumento(empresaId, t));
  }
  if (await copiaFeita(empresaId, PARTE_COPIA, tx)) return;
  await inserirComponentesIniciais(empresaId, tx);
  const novas = await fichasDoDocumento(empresaId, tx);
  if (!(await marcarCopia(tx, empresaId, PARTE_COPIA, novas.length))) return;
  for (const f of novas) await inserirFicha(tx, empresaId, f, "copia-do-documento");
  // P-97 (0083): a linha copiada só com a marca passa ao nome comum dela.
  await ligarTodasAsLinhas(empresaId, tx);
  await acertarSituacaoPelasFichasTecnicas(tx, empresaId);
}

/**
 * As fichas técnicas da empresa como valem agora: as da tabela depois da cópia; antes dela, as do documento convertidas na hora (sem
 * gravar). Quem só consulta (a situação da ficha, o Patrimônio, o catálogo de processos) lê daqui, sem disparar a cópia: assim a cópia não
 * acontece cedo demais (ex.: na primeira gravação do documento, antes dos produtos chegarem ao servidor).
 */
export async function fichasTecnicasAtuais(empresaId: string, executor: TransacaoBanco | typeof banco = banco) {
  return (await copiaFeita(empresaId, PARTE_COPIA, executor)) ? listarFichas(empresaId, executor) : fichasDoDocumento(empresaId, executor);
}

/**
 * RN02 / B5: a situação da Ficha do Produto (completa = o Como se pede + uma ficha técnica ativa; senão, pendente). Roda na mesma transação
 * de toda gravação de ficha técnica, do Como se pede e da gravação do documento da Produção.
 */
export async function acertarSituacaoPelasFichasTecnicas(tx: TransacaoBanco, empresaId: string) {
  const ativas = (await fichasTecnicasAtuais(empresaId, tx)).filter((f) => f.ativa).map((f) => f.produtoId);
  await recalcularSituacaoFicha(tx, empresaId, new Set(ativas));
}
/* ---------- Leitura ---------- */
export async function obterFichasTecnicas(perfil: PerfilSessao): Promise<FichasTecnicasResposta> {
  exigirVerParametros(perfil);
  const empresaId = perfil.empresa.id;
  await trazerFichasDoDocumento(empresaId);
  await acertarNomesPelaTaco(empresaId);
  const [fichas, componentes, cargos, produtos] = await Promise.all([listarFichas(empresaId), listarComponentes(empresaId), cargosPorProduto(empresaId), produtosParaFicha(empresaId)]);
  // P-97, entrega 1: a marca de cada nome comum (a tela mostra; a Produção do site baixa o estoque dela).
  const [{ marcas, ingredientes }, rendimentos] = await Promise.all([marcasDaEmpresa(empresaId, fichas, produtos), rendimentosDaEmpresa(empresaId, produtos)]);
  return { fichas, componentes, podeEditar: podeEditarParametros(perfil), cargosPorProduto: cargos, marcas, ingredientes, rendimentos };
}
export async function obterFichaTecnica(perfil: PerfilSessao, id: string): Promise<FichaTecnicaDados> {
  exigirVerParametros(perfil);
  await trazerFichasDoDocumento(perfil.empresa.id);
  const f = await obterFicha(perfil.empresa.id, id);
  if (!f) throw naoEncontrada();
  return f;
}

/* ---------- Gravação ---------- */
/**
 * Ids das linhas: o que a tela mandou fica se já é desta ficha (ou é novo e ninguém usa); senão ganha um id novo, e as etapas que marcavam
 * a linha passam a apontar para o novo. Assim duas fichas nunca dividem id (a chave é empresa + id).
 */
function idsDaFicha(f: FichaTecnicaEntrada, fichaId: string, usadosPorOutras: Set<string>): Pick<FichaTecnicaDados, "estrutura" | "etapas"> {
  const novos = new Set<string>();
  const livre = (id: string, prefixo: string) => {
    const ok = /^[A-Za-z0-9_-]{1,80}$/.test(id) && !usadosPorOutras.has(id) && !novos.has(id) && id !== fichaId;
    const final = ok ? id : prefixo + "-" + randomUUID();
    novos.add(final);
    return final;
  };
  const trocaEstrutura = new Map<string, string>();
  const estrutura = f.estrutura.map((x) => {
    const id = livre(x.id, "est");
    trocaEstrutura.set(x.id, id);
    return { ...x, id };
  });
  const etapas = f.etapas.map((e) => ({
    ...e,
    id: livre(e.id, "eta"),
    instrucao: e.instrucao.trim(),
    // Demanda de 21/12, entrega 4: cada sub-etapa com id próprio; os ingredientes dela seguem a linha da estrutura (que pode ter trocado de id).
    subetapas: e.subetapas.map((s) => ({
      ...s,
      id: livre(s.id, "sub"),
      observacao: s.observacao?.trim() || null,
      itens: s.itens.map((i) => (i.estruturaId ? { ...i, estruturaId: trocaEstrutura.get(i.estruturaId) ?? i.estruturaId } : i))
    }))
  }));
  return { estrutura, etapas };
}

async function preparar(perfil: PerfilSessao, entrada: FichaTecnicaEntrada, fichaId: string, antes: FichaTecnicaDados | null) {
  const empresaId = perfil.empresa.id;
  const { ctx, produtos, fichas } = await contexto(empresaId, antes);
  ctx.rendimento = (await rendimentosDaEmpresa(empresaId, produtos))[entrada.produtoId] ?? null;
  const usados = await idsEmUso(empresaId);
  if (antes) {
    // As linhas desta ficha podem manter o id.
    for (const x of antes.estrutura) usados.delete(x.id);
    for (const e of antes.etapas) {
      usados.delete(e.id);
      for (const s of e.subetapas) usados.delete(s.id);
    }
  }
  const listas = idsDaFicha(entrada, fichaId, usados);
  const etapas = FT.sincronizarAutomaticas(listas.etapas, listas.estrutura, (id) => produtos.get(id), (tipo) => tipo + "-" + randomUUID());
  const ficha: Omit<FichaTecnicaDados, "versao"> = {
    id: fichaId,
    produtoId: entrada.produtoId,
    nome: entrada.nome.trim(),
    padrao: entrada.padrao && entrada.ativa,
    ativa: entrada.ativa,
    rende: entrada.rende,
    producaoDe: entrada.producaoDe,
    producaoAte: entrada.producaoAte,
    pesoFinalKg: entrada.pesoFinalKg,
    pesoUnitarioG: entrada.pesoUnitarioG,
    porcaoG: entrada.porcaoG,
    estrutura: listas.estrutura,
    etapas
  };
  if (antes && antes.produtoId !== ficha.produtoId) throw invalido("O produto da ficha não muda: duplique a ficha para outro produto.");
  const msg = FT.validarFichaTecnica(ficha, ctx);
  if (msg) throw invalido(msg);
  const outras = fichas.filter((x) => x.produtoId === ficha.produtoId && x.id !== fichaId);
  // A primeira ficha ativa do produto é a padrão; a inativa não é (salvarFicha de antes).
  if (ficha.ativa && !outras.some((x) => x.padrao && x.ativa)) ficha.padrao = true;
  // A padrão que ficou inativa passa a vez para outra ativa do produto.
  const sucessora = !ficha.ativa && antes?.padrao ? (outras.find((x) => x.ativa) ?? null) : null;
  return { ficha, sucessora };
}

const erroDeGravacao = (e: unknown) => (repetido(e) ? conflito("Outra pessoa mexeu nas fichas deste produto ao mesmo tempo. Abra de novo e salve.", "VERSAO_DESATUALIZADA") : e);

export async function criarFichaTecnica(perfil: PerfilSessao, entrada: FichaTecnicaEntrada): Promise<FichaTecnicaDados> {
  exigirEditarParametros(perfil);
  const empresaId = perfil.empresa.id;
  await trazerFichasDoDocumento(empresaId);
  const id = "ft-" + randomUUID();
  const { ficha } = await preparar(perfil, entrada, id, null);
  try {
    await banco.transaction(async (tx) => {
      if (ficha.padrao) await tirarPadraoDasOutras(tx, empresaId, ficha.produtoId, id);
      await inserirFicha(tx, empresaId, ficha, perfil.usuarioId);
      await acertarSituacaoPelasFichasTecnicas(tx, empresaId);
    });
  } catch (e) {
    throw erroDeGravacao(e);
  }
  await contar(perfil, "producao:salvar-ficha");
  return (await obterFicha(empresaId, id))!;
}

export async function editarFichaTecnica(perfil: PerfilSessao, id: string, entrada: FichaTecnicaEntrada & { versao: number }): Promise<FichaTecnicaDados> {
  exigirEditarParametros(perfil);
  const empresaId = perfil.empresa.id;
  await trazerFichasDoDocumento(empresaId);
  const antes = await obterFicha(empresaId, id);
  if (!antes) throw naoEncontrada();
  const { ficha, sucessora } = await preparar(perfil, entrada, id, antes);
  let gravou = false;
  try {
    gravou = await banco.transaction(async (tx) => {
      if (ficha.padrao) await tirarPadraoDasOutras(tx, empresaId, ficha.produtoId, id);
      const ok = await atualizarFicha(tx, empresaId, ficha, entrada.versao, perfil.usuarioId);
      if (ok && sucessora) await marcarPadrao(tx, empresaId, sucessora.id);
      if (ok) await acertarSituacaoPelasFichasTecnicas(tx, empresaId);
      return ok;
    });
  } catch (e) {
    throw erroDeGravacao(e);
  }
  if (!gravou) throw conflito("Outra pessoa salvou esta ficha antes de você. A tela foi atualizada: confira e salve de novo.", "VERSAO_DESATUALIZADA");
  await contar(perfil, "producao:salvar-ficha");
  return (await obterFicha(empresaId, id))!;
}

/** Cópia da ficha (ids novos, não é a padrão, nome com "(cópia)"), conferida como uma ficha nova. */
export async function duplicarFichaTecnica(perfil: PerfilSessao, id: string): Promise<FichaTecnicaDados> {
  exigirEditarParametros(perfil);
  await trazerFichasDoDocumento(perfil.empresa.id);
  const f = await obterFicha(perfil.empresa.id, id);
  if (!f) throw naoEncontrada();
  const nome = (f.nome.slice(0, 51) + " (cópia)").trim();
  // Demanda de 21/12, entrega 1: a cópia nasce com a unidade do cadastro em cada linha (a quantidade convertida pela conta do custo); a
  // linha que não converte fica como estava e a regra diz qual é.
  const produtos = await produtosParaFicha(perfil.empresa.id);
  const estrutura = f.estrutura.map((x) => {
    const c = FT.naUnidadeDoCadastro(x, produtos.get(x.produtoId));
    return c ? { ...x, ...c } : x;
  });
  // P-99, pergunta 1: a cópia é uma ficha nova: nasce com a receita ajustada ao pedido mínimo (a original não muda).
  const rendimento = (await rendimentosDaEmpresa(perfil.empresa.id, produtos))[f.produtoId];
  const { ficha } = FT.ajustarRendimento({ ...f, estrutura }, rendimento?.quantidade ?? f.rende);
  return criarFichaTecnica(perfil, { ...ficha, nome, padrao: false, ativa: true });
}

/** Esta passa a ser a padrão do produto (e fica ativa). */
export async function definirFichaPadrao(perfil: PerfilSessao, id: string): Promise<FichaTecnicaDados> {
  exigirEditarParametros(perfil);
  const empresaId = perfil.empresa.id;
  await trazerFichasDoDocumento(empresaId);
  const f = await obterFicha(empresaId, id);
  if (!f) throw naoEncontrada();
  await banco.transaction(async (tx) => {
    await tirarPadraoDasOutras(tx, empresaId, f.produtoId, id);
    await marcarPadrao(tx, empresaId, id);
    await acertarSituacaoPelasFichasTecnicas(tx, empresaId);
  });
  return (await obterFicha(empresaId, id))!;
}

/**
 * Excluir só a ficha que nunca virou ordem de produção (Rodrigo, 27/11/2026; Zé, 30/11/2026): a usada se inativa. As ordens ainda moram no
 * tabela producao_ordens (0087). Se era a padrão, outra ativa do produto passa a ser.
 */
export async function excluirFichaTecnica(perfil: PerfilSessao, id: string): Promise<void> {
  exigirEditarParametros(perfil);
  const empresaId = perfil.empresa.id;
  await trazerFichasDoDocumento(empresaId);
  const f = await obterFicha(empresaId, id);
  if (!f) throw naoEncontrada();
  // P-97, entrega 6 (0087): as ordens moram na tabela (trazidas do documento na primeira leitura); o banco também impede (chave estrangeira).
  await trazerPedidosDoDocumento(empresaId);
  const usos = await ordensComFicha(empresaId, id);
  if (usos) throw conflito("Esta ficha já foi usada em " + usos + (usos === 1 ? " ordem" : " ordens") + " de produção: inative-a em vez de excluir.", "FICHA_EM_USO");
  const outra = f.padrao ? (await listarFichas(empresaId)).find((x) => x.produtoId === f.produtoId && x.id !== id && x.ativa) : null;
  await banco.transaction(async (tx) => {
    await excluirFicha(empresaId, id, tx);
    if (outra) await marcarPadrao(tx, empresaId, outra.id);
    await acertarSituacaoPelasFichasTecnicas(tx, empresaId);
  });
}

/* ---------- Componentes (lista que cresce sem mudar código; PDF 2.1) ---------- */
export async function criarComponente(perfil: PerfilSessao, entrada: ComponenteEntrada): Promise<ComponenteFicha[]> {
  exigirEditarParametros(perfil);
  const empresaId = perfil.empresa.id;
  await inserirComponentesIniciais(empresaId);
  const atuais = await listarComponentes(empresaId);
  const ordem = atuais.reduce((m, c) => Math.max(m, c.ordem), -1) + 1;
  if (!(await inserirComponente(empresaId, "comp-" + randomUUID(), entrada.nome.trim(), ordem))) throw invalido("Já existe um componente com este nome.");
  return listarComponentes(empresaId);
}
export async function editarComponente(perfil: PerfilSessao, id: string, entrada: ComponenteEntrada): Promise<ComponenteFicha[]> {
  exigirEditarParametros(perfil);
  const empresaId = perfil.empresa.id;
  // O ingrediente é obrigatório em toda ficha (PDF 2.1): não se inativa.
  if (id === FT.COMPONENTE_INGREDIENTE && !entrada.ativo) throw invalido("O componente Ingrediente não se inativa: toda ficha tem ingrediente.");
  let ok = false;
  try {
    ok = await atualizarComponente(empresaId, id, entrada.nome.trim(), entrada.ativo);
  } catch (e) {
    if (repetido(e)) throw invalido("Já existe um componente com este nome.");
    throw e;
  }
  if (!ok) throw new ErroDominio("Componente não encontrado.", 404, "NAO_ENCONTRADO");
  return listarComponentes(empresaId);
}

/* ---------- Contas da ficha: custo, valor de venda, por quilo, tempos e nutrição (C3; fórmulas aprovadas, plano seção 5.2) ---------- */
const numero = (v: unknown): number | null => (v == null || v === "" || !Number.isFinite(Number(v)) ? null : Number(v));
type NoGrupo = { id?: unknown; name?: unknown; children?: unknown };
/** A margem padrão do grupo do produto (a mesma do cadastro de produtos: a tabela fiscal pelo nome do grupo e do subgrupo). */
function margemDoGrupo(arvore: unknown, grupoId: string | null, subgrupoId: string | null): number | null {
  const grupos = ((arvore as { mercadorias?: unknown } | null)?.mercadorias ?? []) as NoGrupo[];
  const g = Array.isArray(grupos) ? grupos.find((x) => x.id === grupoId) : undefined;
  if (!g) return null;
  const s = (Array.isArray(g.children) ? (g.children as NoGrupo[]) : []).find((x) => x.id === subgrupoId);
  const T = ProdutoFiscal.TABELAS_EXEMPLO;
  return ProdutoFiscal.margemPadraoDoGrupo(T, ProdutoFiscal.grupoParaFiscal(T, String(g.name ?? ""), s ? String(s.name ?? "") : ""));
}

/**
 * As contas da ficha para a quantidade (padrão: o que ela rende). Quem vê a ficha vê as contas; o salário dos cargos não sai daqui (só o
 * total da mão de obra), e o que não dá para calcular vai em `faltas` (a conta fica parcial, sem valor inventado).
 */
/** O que a conta da ficha precisa (as fichas com as marcas da compra recente, o contexto de custo e os dados da empresa), lido uma vez. */
async function prepararContas(perfil: PerfilSessao) {
  exigirVerParametros(perfil);
  const empresaId = perfil.empresa.id;
  await trazerFichasDoDocumento(empresaId);
  const hoje = new Date().toISOString().slice(0, 10);
  const [fichasGravadas, produtos, bens, parametros, salarios, cargosDaEmpresa, passo, arvore, ingredientes, tabela, itensTbca] = await Promise.all([
    listarFichas(empresaId),
    produtosParaFicha(empresaId),
    bensParaContas(empresaId),
    lerParametros(empresaId),
    listarSalariosVigentes(empresaId, hoje),
    listarCargos(empresaId),
    arredondamentoDaEmpresa(empresaId),
    documento(empresaId, "cicluz-financial-hierarchy-v1"),
    listarIngredientes(empresaId),
    tabelaEmUso(empresaId),
    itensTbcaEmUso(empresaId)
  ]);
  // P-97, entrega 1: cada linha com nome comum usa a marca da compra recente mais barata, com o custo dessa compra.
  const escolha = await marcasDaEmpresa(empresaId, fichasGravadas, produtos);
  const fichas = fichasGravadas.map((x) => FT.comMarcas(x, escolha.marcaDe));
  const fichaPadrao = (produtoId: string) =>
    fichas.find((x) => x.produtoId === produtoId && x.padrao && x.ativa) ?? fichas.find((x) => x.produtoId === produtoId && x.ativa) ?? null;
  const horasMes = numero(parametros?.horasMes);
  const encargos = numero(parametros?.encargosPct) ?? 0;
  // Bloco E3 (pergunta 8, P-92 item 7): o salário do nível = o MAIOR salário vigente entre os cargos com esse nível (pela chave do cargo).
  const salarioPorChave = new Map(salarios.map((s) => [s.cargoChave, numero(s.valorReais)]));
  const cargosComSalario = cargosDaEmpresa.map((c) => ({ nivel: c.nivel, salario: salarioPorChave.get(c.chave) ?? null }));
  const custoMinuto = (nivel: QuemExecuta.NivelProfissional) => {
    const valor = QuemExecuta.salarioDoNivel(nivel, cargosComSalario);
    return valor && valor > 0 && horasMes && horasMes > 0 ? (valor * (1 + encargos / 100)) / (horasMes * 60) : null;
  };
  const precoEnergia = (tipo: string) => {
    const v = numero(tipo === "gas" ? parametros?.precoGasKg : parametros?.precoKwh);
    return v != null && v > 0 ? v : null;
  };
  const marcasDe = new Map(ingredientes.map((i) => [i.id, i.produtoIds]));
  const doIngrediente = (ingredienteId: string, produtoId: string) => Boolean(marcasDe.get(ingredienteId)?.includes(produtoId));
  const ctx: FT.ContextoContas = { produto: escolha.produto, bem: (x) => bens.get(x), fichaPadrao, custoMinuto, precoEnergia, doIngrediente };
  return { fichasGravadas, fichas, escolha, ctx, produtos, bens, passo, arvore, ingredientes, tabela, itensTbca };
}

/**
 * RN10 / E1.34 (horário limite por leitura reversa): o tempo de produção da ficha padrão do produto para cada quantidade pedida (a mesma
 * conta da Ficha Técnica). Sem ficha ativa, ou sem tempo nas etapas, o tempo é null e o horário limite continua manual (RN11).
 */
export async function temposDoProduto(perfil: PerfilSessao, produtoId: string, quantidades: number[]): Promise<FT.TemposDoProduto> {
  const { ctx } = await prepararContas(perfil);
  const f = ctx.fichaPadrao(produtoId);
  if (!f) return { fichaId: null, fichaNome: null, tempos: quantidades.map((quantidade) => ({ quantidade, producaoMin: null })) };
  return {
    fichaId: f.id,
    fichaNome: f.nome,
    tempos: quantidades.map((quantidade) => {
      const min = FT.planoDaFichaTecnica(f, quantidade, ctx).producaoMin;
      return { quantidade, producaoMin: min > 0 ? min : null };
    })
  };
}

/**
 * P-97, entrega 7 (Zé, 17/12/2026): o custo de cada ordem do relatório pela ficha dela, na quantidade da ordem — a mesma conta da Ficha
 * Técnica, lida uma vez para todas as ordens. Ficha que não existe mais: sem custo (null). Exige ver os parâmetros de custo, como as contas.
 */
export async function calculadoraDeCustos(perfil: PerfilSessao): Promise<(fichaId: string, quantidade: number) => FT.Custo | null> {
  const { fichas, ctx } = await prepararContas(perfil);
  const feitas = new Map<string, FT.Custo | null>();
  return (fichaId, quantidade) => {
    const chave = fichaId + "|" + quantidade;
    if (!feitas.has(chave)) {
      const f = fichas.find((x) => x.id === fichaId);
      feitas.set(chave, f && quantidade > 0 ? FT.custoDaFichaTecnica(f, ctx, quantidade) : null);
    }
    return feitas.get(chave) ?? null;
  };
}

export async function contasDaFichaTecnica(perfil: PerfilSessao, id: string, quantidade?: number): Promise<FT.ContasDaFicha> {
  const { fichasGravadas, fichas, escolha, ctx, produtos, bens, passo, arvore, ingredientes, tabela, itensTbca } = await prepararContas(perfil);
  const f = fichas.find((x) => x.id === id);
  if (!f) throw naoEncontrada();
  const q = quantidade && quantidade > 0 ? quantidade : f.rende;
  const custo = FT.custoDaFichaTecnica(f, ctx, q);
  const plano = FT.planoDaFichaTecnica(f, q, ctx);
  const gramas = FT.gramasDaUnidade(f);
  const prod = produtos.get(f.produtoId);
  const valorVenda = FT.valorDeVenda(custo.unitario, prod?.margem ?? null, margemDoGrupo(arvore, prod?.grupoId ?? null, prod?.subgrupoId ?? null), passo);
  // Nutrição: o ingrediente ativo que lista o produto e o alimento dele na tabela TACO em uso.
  const itensTaco = Taco.itensDe(tabela);
  const valoresDe = (produtoId: string) => {
    const ing = ingredientes.find((i) => i.ativo && i.produtoIds.includes(produtoId));
    // P-97, entrega 2: com o alimento da TBCA ligado (e a TBCA importada), a nutrição vem dela; senão, da TACO.
    const alimento =
      (ing?.tbcaCodigo ? Taco.porCodigoTbca(itensTbca, ing.tbcaCodigo) : null) ?? (ing?.tacoCodigo != null ? Taco.porCodigo(itensTaco, ing.tacoCodigo) : null);
    return alimento ? (alimento.valores as Record<string, number | null>) : null;
  };
  const nutri = FT.nutricaoDaFichaTecnica(f, { produto: escolha.produto, fichaPadrao: ctx.fichaPadrao, valoresDe });
  const porPorcao = nutri.por100g && f.porcaoG ? Object.fromEntries(Object.entries(nutri.por100g).map(([k, v]) => [k, Math.round(((v * f.porcaoG!) / 100) * 100) / 100])) : null;
  return {
    quantidade: q,
    custo,
    custoQuilo: FT.porQuilo(custo.unitario, gramas),
    valorVenda,
    valorVendaQuilo: valorVenda != null ? FT.porQuilo(valorVenda, gramas) : null,
    gramasUnidade: gramas,
    tempos: { producaoMin: plano.producaoMin, pessoaMin: plano.pessoaMin, apoioMin: plano.apoioMin, porAcompanhamento: plano.porAcompanhamento, ciclos: plano.etapas.map((e) => ({ etapaId: e.etapa.id, ciclos: e.ciclos })) },
    nutricao: { por100g: nutri.por100g, porPorcao, porcaoG: f.porcaoG, faltas: nutri.faltas },
    avisos: FT.avisosDeCapacidade(f, (x) => bens.get(x)),
    marcas: (fichasGravadas.find((x) => x.id === id)?.estrutura ?? [])
      .filter((x) => x.ingredienteId)
      .map((x) => {
        const m = escolha.marcas[x.ingredienteId!];
        const produtoId = escolha.marcaDe(x) ?? x.produtoId;
        const mesma = Boolean(m && m.produtoId === produtoId);
        return {
          itemId: x.id,
          produtoId,
          origem: !m || m.origem === "sem_custo" ? "sem_custo" : mesma ? m.origem : "cadastro",
          precoBase: mesma ? m!.precoBase : null,
          unidadeBase: mesma ? m!.unidadeBase : null,
          compraEm: mesma ? m!.compraEm : null
        };
      })
  };
}
