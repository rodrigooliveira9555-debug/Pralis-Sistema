import { randomUUID } from "node:crypto";
import {
  DADOS_DA_FICHA,
  DADOS_DO_S2,
  PERMISSAO_EDITAR_PRODUTOS,
  PERMISSAO_VER_PRODUTOS,
  ProdutoRegras,
  aceitaPromocao,
  casarGrupo,
  ehLocalDeVenda,
  ehVendido,
  casarLocal,
  marcacoesPadrao,
  nomeForaDaRegra,
  unidadesNoNome,
  AVISO_NOME_SEM_MEDIDA,
  origemPeloGrupo,
  UNIDADES_DE_ESTOQUE,
  papeisDosGrupos,
  vinculoManualDe,
  type FiltroProdutos,
  type ImportacaoProdutos,
  type ParametrosProdutos,
  type PaginaProdutos,
  type PerfilSessao,
  type ProdutoCriacao,
  type ProdutoCriacaoComCascata,
  type ProdutoEdicaoComCascata,
  type ProdutoResposta,
  type TransferenciaProdutos
} from "@cicluz/shared";
import { banco, type TransacaoBanco } from "../banco/conexao.ts";
import { exigirPermissao } from "../auth/permissoes.ts";
import { conflito, ErroDominio, proibido } from "../erros.ts";
import { sincronizarPromocoesNaAgenda } from "./promocoes-agenda.ts";
import { sincronizarPedidoLojaNaAgenda } from "./pedido-loja-agenda.ts";
import { acertarSituacaoDasFichas, conferirComoSePede, gravarComoSePede } from "../fichas/como-se-pede.service.ts";
import { obterRegra } from "../fichas/fichas.repository.ts";
import { localExiste } from "../fichas/producao-produto.repository.ts";
import { conferirNiveisDoProduto, exigirSemCascata, gravarNiveis } from "../estoque-cascata/estoque-cascata.service.ts";
import { acaoFeita } from "../agenda/acoes-tela.service.ts";
import {
  arredondamentoDaEmpresa,
  gravarArredondamento,
  arvoreDeGrupos,
  atualizarComVersao,
  bensDosLocais,
  gravarPromocoes,
  trocarLocaisVenda,
  gravarOrigem,
  produtosParaOrigem,
  atualizarVinculo,
  catalogoAtivado,
  contarProdutos,
  donoDoCodigoBarras,
  existeCodigo,
  gravarProdutos,
  gravarUltimoCodigo,
  gruposParaCasar,
  idsExistentes,
  inserirProduto,
  inserirSeNaoExiste,
  maiorCodigoGravado,
  travarEmpresa,
  listarAtivos,
  listarProdutos,
  locaisParaCasar,
  obterProduto,
  produtosPorAppOuCodigo,
  todosOsProdutos,
  travarUltimoCodigo,
  type LinhaProduto,
  type NovoProduto
} from "./produtos.repository.ts";

// Regra do código interno (veio do S1/app, era a de dist/compras/produto-regras.js e agora mora SÓ aqui): abaixo de
// 700000 é código de produto; o último código antes do S2 era 13129, então o primeiro produto novo é 13130.
const FAIXA_PRODUTO = 700_000;
const ULTIMO_CODIGO_DE_PRODUTO = 13_129;

const SEM_VER = "Você não tem acesso aos produtos (permissão de Compras).";
const SEM_EDITAR = "Você não pode cadastrar nem alterar produtos (permissão de Compras).";
const exigirVer = (perfil: PerfilSessao) => exigirPermissao(perfil, PERMISSAO_VER_PRODUTOS, SEM_VER);
const exigirEditar = (perfil: PerfilSessao) => exigirPermissao(perfil, PERMISSAO_EDITAR_PRODUTOS, SEM_EDITAR);
function exigirAdministrador(perfil: PerfilSessao) {
  if (perfil.papel !== "administrador") throw proibido("Só o administrador importa do app de produtos e revincula.", "ADMIN_ONLY");
}

function resposta(linha: { produto: LinhaProduto; semGrupo: boolean; semLocal: boolean; nomeComNumero: boolean; barrasRepetido: boolean; locaisVendaIds: string[] | null }): ProdutoResposta {
  const p = linha.produto;
  return {
    id: p.id, codigoInterno: p.codigoInterno, codigoBarras: p.codigoBarras, nome: p.nome, descricao: p.descricao, marca: p.marca,
    tipo: p.tipo as ProdutoResposta["tipo"], status: p.status as ProdutoResposta["status"], liberadoCompra: p.liberadoCompra,
    grupoId: p.grupoId, subgrupoId: p.subgrupoId, localId: p.localId, custo: p.custo, margem: p.margem, precoVenda: p.precoVenda,
    calculoAutomatico: p.calculoAutomatico, dados: (p.dados ?? {}) as Record<string, unknown>, appId: p.appId, versao: p.versao,
    semGrupo: Boolean(linha.semGrupo), semLocal: Boolean(linha.semLocal),
    origem: p.origem as ProdutoResposta["origem"], papelProducao: p.papelProducao as ProdutoResposta["papelProducao"],
    situacaoFicha: p.situacaoFicha as ProdutoResposta["situacaoFicha"], prazoFicha: p.prazoFicha == null ? null : String(p.prazoFicha).slice(0, 10),
    setorResponsavelId: p.setorResponsavelId, cargoResponsavelId: p.cargoResponsavelId,
    vendido: p.vendido, insumo: p.insumo, materialUso: p.materialUso, transferivel: p.transferivel,
    // RN03: o alerta "!" vale para número (conta do banco) e para unidade de medida no nome (pedido do Zé de 08/12/2026).
    nomeComNumero: Boolean(linha.nomeComNumero) || unidadesNoNome(p.nome).length > 0, barrasRepetido: Boolean(linha.barrasRepetido),
    locaisVendaIds: linha.locaisVendaIds ?? [], atualizadoEm: p.atualizadoEm.toISOString()
  };
}
// Origem pelo grupo (Ficha do Produto, passo 3): o papel de cada grupo sai da árvore de grupos da empresa (documento sincronizado).
type Situacao = "pendente" | "basica" | "completa" | null;
const papeisDe = async (empresaId: string, executor?: Parameters<typeof arvoreDeGrupos>[1]) => papeisDosGrupos(await arvoreDeGrupos(empresaId, executor));
const situacaoDe = (p: { origem: string; situacaoFicha: string | null } | null | undefined): Situacao =>
  p && p.origem === "fabricado" ? (p.situacaoFicha as Situacao) : null;
const naoEncontrado = () => new ErroDominio("Produto não encontrado", 404, "NOT_FOUND");
const nulo = <T>(v: T | null | undefined) => (v === undefined || v === "" ? null : v);

/* ---------- Consultas ---------- */
export async function listar(perfil: PerfilSessao, filtro: FiltroProdutos): Promise<PaginaProdutos> {
  exigirVer(perfil);
  const [{ total, linhas }, contagens] = await Promise.all([listarProdutos(perfil.empresa.id, filtro), contarProdutos(perfil.empresa.id)]);
  return { itens: linhas.map(resposta), total, pagina: filtro.pagina, paginas: Math.max(1, Math.ceil(total / filtro.tamanho)), contagens };
}

// Resumo dos ATIVOS: o cadastro COMPLETO de cada ativo (a tela guarda no aparelho, edita a partir dele e funciona
// sem internet; Compras, Produção e estoque leem daqui). Os inativos só pela listagem paginada.
export async function resumo(perfil: PerfilSessao) {
  exigirVer(perfil);
  const [linhas, ativado] = await Promise.all([listarAtivos(perfil.empresa.id), catalogoAtivado(perfil.empresa.id)]);
  // ativado = o catálogo já está no servidor; antes disso a tela continua com os produtos do aparelho.
  return { ativado, produtos: linhas.map(resposta) };
}

/* ---------- G3.05: o arredondamento do preço sugerido (por empresa) ---------- */
export async function parametros(perfil: PerfilSessao): Promise<ParametrosProdutos> {
  exigirVer(perfil);
  return { arredondamentoPreco: await arredondamentoDaEmpresa(perfil.empresa.id) };
}
export async function gravarParametros(perfil: PerfilSessao, p: ParametrosProdutos): Promise<ParametrosProdutos> {
  if (perfil.papel !== "administrador") throw proibido("Só o administrador muda o arredondamento do preço.", "ADMIN_ONLY");
  await gravarArredondamento(perfil.empresa.id, p.arredondamentoPreco);
  return parametros(perfil);
}

/* ---------- Transferência dos produtos do aparelho (uma vez por empresa; nunca sobrescreve) ---------- */
export async function transferir(perfil: PerfilSessao, lote: TransferenciaProdutos) {
  exigirAdministrador(perfil);
  const empresaId = perfil.empresa.id;
  // Os lotes só inserem; o catálogo passa a valer (linha de produtos_codigo) no pedido de conclusão.
  await banco.transaction(async (tx) => {
    await travarEmpresa(tx, empresaId);
    const jaNoServidor = await idsExistentes(empresaId, lote.produtos.map((p) => p.id));
    // Produto antigo sem código interno (e que ainda não está no servidor) recebe o próximo código.
    let ultimo = Math.max(ULTIMO_CODIGO_DE_PRODUTO, lote.maiorCodigo, await maiorCodigoGravado(tx, empresaId));
    const papeis = await papeisDe(empresaId, tx);
    const linhas: NovoProduto[] = lote.produtos.filter((p) => !jaNoServidor.has(p.id)).map((p) => {
      const o = origemPeloGrupo(nulo(p.grupoId), papeis);
      const c = { ...comMarcacoes(colunas(p), o), ...o };
      let codigoInterno = nulo(p.codigoInterno);
      if (!codigoInterno) {
        ultimo += 1;
        if (ultimo >= FAIXA_PRODUTO) throw new ErroDominio("Faixa de código interno de produto esgotada", 409, "CODIGO_ESGOTADO");
        codigoInterno = String(ultimo).padStart(5, "0");
      }
      return {
        empresaId, id: p.id, codigoInterno, ...c, codigoBarras: c.codigoBarras ?? (p.codigoInterno ? null : codigoInterno),
        appId: nulo(p.appId), appLojaId: nulo(p.appLojaId), criadoPor: perfil.usuarioId, atualizadoPor: perfil.usuarioId
      };
    });
    await inserirSeNaoExiste(tx, linhas);
    if (lote.concluir) await gravarUltimoCodigo(tx, empresaId, Math.max(ULTIMO_CODIGO_DE_PRODUTO, lote.maiorCodigo));
  });
  // Quais do lote estão no servidor agora (inseridos agora ou antes). O que faltar fica no aparelho.
  const presentes = await idsExistentes(empresaId, lote.produtos.map((p) => p.id));
  return { recebidos: lote.produtos.length, presentes: presentes.size, faltando: lote.produtos.filter((p) => !presentes.has(p.id)).map((p) => ({ id: p.id, codigoInterno: p.codigoInterno ?? null })) };
}

export async function obter(perfil: PerfilSessao, id: string) {
  exigirVer(perfil);
  const linha = await obterProduto(perfil.empresa.id, id);
  if (!linha) throw naoEncontrado();
  return resposta(linha);
}

/* ---------- Cadastro ---------- */
function colunas(entrada: ProdutoCriacao) {
  return {
    nome: entrada.nome, descricao: entrada.descricao, marca: nulo(entrada.marca), codigoBarras: nulo(entrada.codigoBarras),
    tipo: entrada.tipo, status: entrada.status, liberadoCompra: entrada.status === "inativo" ? false : entrada.liberadoCompra,
    grupoId: nulo(entrada.grupoId), subgrupoId: nulo(entrada.subgrupoId), localId: nulo(entrada.localId),
    custo: nulo(entrada.custo), margem: nulo(entrada.margem), precoVenda: nulo(entrada.precoVenda),
    calculoAutomatico: entrada.calculoAutomatico, dados: entrada.dados,
    setorResponsavelId: nulo(entrada.setorResponsavelId), cargoResponsavelId: nulo(entrada.cargoResponsavelId),
    // P-76: só o que veio (sem o campo, fica como está).
    ...(entrada.vendido !== undefined ? { vendido: entrada.vendido } : {}),
    ...(entrada.insumo !== undefined ? { insumo: entrada.insumo } : {}),
    ...(entrada.materialUso !== undefined ? { materialUso: entrada.materialUso } : {}),
    ...(entrada.transferivel !== undefined ? { transferivel: entrada.transferivel } : {})
  };
}
/** Produto novo: o que ele é pela regra da P-76, se a entrada não disse. */
const comMarcacoes = <T extends { vendido?: boolean; insumo?: boolean; precoVenda: string | null }>(c: T, origem: { origem: string; papelProducao: string | null }) => {
  const padrao = marcacoesPadrao({ ...origem, precoVenda: c.precoVenda });
  return { ...c, vendido: c.vendido ?? padrao.vendido, insumo: c.insumo ?? padrao.insumo };
};

/** JSON com as chaves em ordem, para comparar o que veio da tela com o que o banco devolveu. */
function jsonEstavel(v: unknown): string {
  if (Array.isArray(v)) return "[" + v.map(jsonEstavel).join(",") + "]";
  if (v && typeof v === "object") {
    const o = v as Record<string, unknown>;
    return "{" + Object.keys(o).filter((k) => o[k] !== undefined).sort().map((k) => JSON.stringify(k) + ":" + jsonEstavel(o[k])).join(",") + "}";
  }
  return JSON.stringify(v ?? null);
}

/* ---------- O produto fabricado no cadastro (Ficha, Bloco B: B1 nasce aqui, B2 identidade, B3/B4 Como se pede) ---------- */
const invalido = (mensagem: string, campo: string) => new ErroDominio(mensagem, 400, "PRODUTO_INVALIDO", { campo });
// O que já valia antes do Bloco B: o comprado não vira fabricado pelo cadastro, nem o contrário (o fabricado troca só entre final e base).
const ORIGEM_NAO_MUDA = "O produto comprado não vira de fabricação própria (nem o contrário) pelo grupo: cadastre um produto novo (Novo produto › Produto de fabricação própria).";
const SO_DO_FABRICADO = "Como se pede e prazo da ficha são só do produto de fabricação própria.";
type Classe = { tipo: string; origem: string; papelProducao: string | null };

/**
 * Regras do cadastro conferidas também aqui (antes só a tela conferia), com a mesma fonte da tela (ProdutoRegras): promoção só
 * onde vale (revenda ou fabricado final) e sem sobreposição; local de venda só no que é vendido (o base não é); balança com validade;
 * estoque mínimo e máximo pela embalagem (no fabricado, o estoque é da Ficha, que confere o dela).
 */
function conferirVenda(c: Classe, dados: Record<string, unknown>, locaisVendaIds: string[] | undefined, antes?: Record<string, unknown>) {
  // Na edição, só o que mudou: inativar ou ligar um lugar não trava por promoção ou estoque antigos fora da regra.
  // Comparação sem depender da ordem das chaves (o banco guarda jsonb e reordena).
  const igual = (k: string) => Boolean(antes) && jsonEstavel(antes![k] ?? null) === jsonEstavel(dados[k] ?? null);
  const promocoes = dados["promocoes"];
  if (Array.isArray(promocoes) && promocoes.length) {
    // Onde a promoção vale é conferido sempre (o produto pode ter mudado de tipo); as regras da própria promoção, só se ela mudou.
    if (!aceitaPromocao(c)) throw invalido(ehVendido(c) ? "Promoção vale só para produto de revenda ou fabricado final." : "O produto base não é vendido: não tem promoção.", "promocoes");
    const erro = igual("promocoes") ? undefined : ProdutoRegras.validarPromocoesDoProduto(promocoes as ProdutoRegras.Promocao[])[0];
    if (erro) throw invalido(erro, "promocoes");
  }
  if (locaisVendaIds?.length && !ehVendido(c)) throw invalido("O produto base não é vendido: não tem local de venda.", "locaisVendaIds");
  // P-72 resposta 5 / P-76: a unidade de estoque é UN, KG ou LT (o conteúdo, ex.: 350 ML, vai na quantidade individual). Só quando muda.
  const unidade = dados["unidade"];
  if (unidade != null && !igual("unidade") && !(UNIDADES_DE_ESTOQUE as readonly string[]).includes(String(unidade).toUpperCase())) {
    throw invalido("A unidade de estoque é UN, KG ou LT. O conteúdo (ex.: 350 ML) vai em \"Cada unidade tem quanto\".", "medidaCompra");
  }
  // "Como se compra" encadeado e referência de venda (09/12/2026): as mesmas regras da tela (shared/src/produto/compra.ts). Só quando muda.
  const mudouCompra = !(igual("compraNiveis") && igual("compraReferencias") && igual("compraPrincipal"));
  if (Array.isArray(dados["compraNiveis"]) && mudouCompra) {
    const erro = ProdutoRegras.problemasDaCompra(ProdutoRegras.compraDosCamposAntigos(dados), false)[0];
    if (erro) throw invalido(erro, "compra");
  }
  const vendaUnidade = dados["vendaUnidade"];
  // A unidade que o produto de antes já tinha no conteúdo (ex.: DZ) passa, para não travar a edição dele.
  const herdada = Boolean(antes) && String(vendaUnidade) === String(antes!["unidadeIndividual"] ?? "");
  if (vendaUnidade && !igual("vendaUnidade") && !herdada && !(ProdutoRegras.UNIDADES_VENDA as readonly string[]).includes(String(vendaUnidade))) {
    throw invalido("A unidade da referência de venda é UN, KG, LT, G ou ML.", "vendaUnidade");
  }
  const balanca = ProdutoRegras.validarBalanca({ pesavel: dados["pesavel"], validadeBalanca: dados["validadeBalanca"] })[0];
  if (balanca) throw invalido(balanca, "validadeBalanca");
  // Fabricado (E1.31, agora na etapa Como se pede do cadastro): o mínimo menor que o máximo; não há embalagem de compra.
  if (c.origem === "fabricado" && !(igual("estoqueMin") && igual("estoqueMax"))) {
    const min = dados["estoqueMin"] == null || dados["estoqueMin"] === "" ? null : Number(dados["estoqueMin"]);
    const max = dados["estoqueMax"] == null || dados["estoqueMax"] === "" ? null : Number(dados["estoqueMax"]);
    if ((min != null && !(min >= 0)) || (max != null && !(max >= 0))) throw invalido("O estoque mínimo e o máximo são números de 0 para cima.", "estoqueMin");
    if (min != null && max != null && min >= max) throw invalido("O estoque mínimo deve ser menor que o máximo.", "estoqueMax");
  }
  if (c.origem !== "fabricado" && !(igual("qtdEmbalagem") && igual("estoqueMin") && igual("estoqueMax"))) {
    const numero = (v: unknown) => (v === undefined || v === null || v === "" ? null : Number(v));
    const estoque = ProdutoRegras.validarEstoquePorEmbalagem({ quantidadeCaixa: numero(dados["qtdEmbalagem"]), estoqueMin: numero(dados["estoqueMin"]), estoqueMax: numero(dados["estoqueMax"]) })[0];
    if (estoque) throw invalido(estoque.mensagem, estoque.campo);
  }
}

/**
 * RN03 (pedido do Zé de 08/12/2026): nome novo ou trocado sem número nem unidade de medida. O nome antigo que já está fora da regra não
 * impede salvar outra coisa (a lista mostra o "!"); a importação do app não passa por aqui (o nome é do app).
 */
function conferirNome(nome: string) {
  if (nomeForaDaRegra(nome)) throw invalido(AVISO_NOME_SEM_MEDIDA, "nome");
}

/**
 * P-72, resposta 6 (trava ligada em 21/12/2026, quando não havia nenhum repetido): o código de barras não se repete na empresa. Vale no
 * cadastro, na edição e na importação do app. O índice único produtos_barras_unico (0090) segura quem grava ao mesmo tempo.
 */
const CODIGO_BARRAS_EM_USO = "CODIGO_BARRAS_EM_USO";
const codigoBarrasEmUso = (codigo: string, dono: { nome: string; codigoInterno: string }) =>
  conflito(`O código de barras ${codigo} já é do produto ${dono.nome} (código ${dono.codigoInterno}).`, CODIGO_BARRAS_EM_USO);
async function conferirCodigoBarras(tx: TransacaoBanco, empresaId: string, codigo: string | null, ignorarId: string | null) {
  if (!codigo) return;
  const dono = await donoDoCodigoBarras(tx, empresaId, codigo, ignorarId);
  if (dono) throw codigoBarrasEmUso(codigo, dono);
}
/** Dois gravando o mesmo código ao mesmo tempo: o índice barra o segundo (23505; o drizzle embrulha em `cause`) e vira o mesmo 409. */
function barrasRepetidoNoBanco(e: unknown) {
  const pg = ((e as { cause?: unknown })?.cause ?? e) as { code?: string; constraint?: string } | undefined;
  return pg?.code === "23505" && pg.constraint === "produtos_barras_unico";
}
async function comTravaDoCodigoBarras<T>(fazer: () => Promise<T>): Promise<T> {
  try {
    return await fazer();
  } catch (e) {
    if (barrasRepetidoNoBanco(e)) throw conflito("Este código de barras acabou de ser gravado em outro produto. Confira e tente de novo.", CODIGO_BARRAS_EM_USO);
    throw e;
  }
}

/**
 * Preço por canal maior que zero e margem de 0% a 1000%: a tela já conferia, o servidor não (o Organograma grava sem a tela). Só o que
 * mudou é conferido: dado antigo fora da regra não impede salvar outra coisa do produto.
 */
function conferirPrecos(dados: Record<string, unknown>, margem: unknown, antes?: { dados: unknown; margem: unknown }) {
  const canais = (dados["precosCanal"] ?? {}) as Record<string, unknown>;
  const canaisAntes = ((antes?.dados as Record<string, unknown> | null)?.["precosCanal"] ?? {}) as Record<string, unknown>;
  for (const [canal, valor] of Object.entries(canais)) {
    if (antes && canaisAntes[canal] === valor) continue;
    if (!(typeof valor === "number" && Number.isFinite(valor) && valor > 0)) {
      throw invalido("O preço do canal precisa ser maior que zero (ou deixe em branco para usar o V. Venda).", "canal-" + canal);
    }
  }
  const m = margem == null || margem === "" ? null : Number(margem);
  const mAntes = antes?.margem == null ? null : Number(antes.margem);
  if (m != null && m !== mAntes && !(m >= 0 && m <= 10)) throw invalido("A margem precisa ficar entre 0% e 1000%.", "margem");
}

/** Os locais novos na lista têm de ser balcões ou vitrines do Patrimônio em uso; os que o produto já tinha continuam valendo. */
async function conferirLocais(tx: TransacaoBanco, empresaId: string, ids: string[], jaTinha: readonly string[]) {
  const novos = ids.filter((id) => !jaTinha.includes(id));
  const bens = new Map((await bensDosLocais(tx, empresaId, novos)).map((b) => [b.id, b]));
  for (const id of novos) {
    const b = bens.get(id);
    if (!b) throw invalido("Um dos locais de venda não existe mais no Patrimônio. Atualize a tela.", "locaisVendaIds");
    if (!ehLocalDeVenda(b.situacao, (b.dados as Record<string, unknown> | null)?.["subgrupoRetId"])) {
      throw invalido(`${b.nome} não é um balcão ou vitrine em uso no Patrimônio (grupo Vitrines / Balcões).`, "locaisVendaIds");
    }
  }
}


/** P-76: o setor responsável (quem responde pelo pedido) tem de existir na árvore de áreas e setores. Só o que mudou é conferido. */
async function conferirSetor(empresaId: string, setorId: string | null, antes: string | null = null) {
  if (setorId && setorId !== antes && !(await localExiste(empresaId, setorId))) throw invalido("Este setor não existe mais na árvore de áreas e setores.", "setorResponsavelId");
}

/** O histórico de nomes é escrito só pelo servidor: o que vier da tela não vale. */
const semHistorico = (dados: Record<string, unknown>) => Object.fromEntries(Object.entries(dados).filter(([k]) => k !== "historicoNomes"));

// Código interno gerado AQUI, com a linha de produtos_codigo travada: dois aparelhos ao mesmo tempo não repetem.
// B1 (Ficha, Bloco B): o produto de fabricação própria (final ou base, pelo grupo) também nasce aqui, com ou sem o Como se pede: pode ser
// vendido antes de ter a ficha. A Ficha não cria produto (antes o cadastro recusava o fabricado com FABRICADO_NA_FICHA).
export async function criar(perfil: PerfilSessao, entrada: ProdutoCriacaoComCascata) {
  exigirEditar(perfil);
  const empresaId = perfil.empresa.id;
  const { comoSePede, prazoFicha, estoqueNiveis, ...dadosProduto } = entrada;
  const origem = origemPeloGrupo(nulo(dadosProduto.grupoId), await papeisDe(empresaId));
  const fabricado = origem.origem === "fabricado";
  if (!fabricado && (comoSePede || prazoFicha)) throw invalido(SO_DO_FABRICADO, "comoSePede");
  // Bloco D: os níveis da cascata (só do produto base) são conferidos antes e gravados junto com o produto.
  if (estoqueNiveis) await conferirNiveisDoProduto(empresaId, origem.papelProducao, estoqueNiveis, comoSePede?.modelo);
  if (comoSePede && comoSePede.papel !== origem.papelProducao) throw invalido("O Como se pede é de um produto " + (origem.papelProducao === "base" ? "base" : "final") + " (pelo grupo escolhido).", "papel");
  const conferido = comoSePede ? await conferirComoSePede(perfil, null, comoSePede) : null;
  await conferirSetor(empresaId, nulo(dadosProduto.setorResponsavelId));
  // O fabricado não é comprado: nasce sem liberação de compra e com o tipo de antes "transformação" (como nascia na Ficha).
  const produto: ProdutoCriacao = fabricado ? { ...dadosProduto, liberadoCompra: false, tipo: "transformacao" } : dadosProduto;
  const id = await comTravaDoCodigoBarras(() => banco.transaction(async (tx) => {
    // O grupo é lido de novo dentro da transação: quem trocou a árvore de grupos no meio não cria produto com a origem errada.
    if (origemPeloGrupo(nulo(produto.grupoId), await papeisDe(empresaId, tx)).origem !== origem.origem) throw conflito("Os grupos de mercadorias mudaram agora. Tente de novo.", "GRUPOS_MUDARAM");
    conferirNome(produto.nome);
    conferirVenda({ tipo: produto.tipo, origem: origem.origem, papelProducao: origem.papelProducao }, produto.dados, produto.locaisVendaIds);
    conferirPrecos(produto.dados, produto.margem);
    const novoId = await criarNaTransacao(tx, perfil, { ...produto, dados: semHistorico(produto.dados) }, fabricado ? (prazoFicha ?? null) : null);
    if (produto.locaisVendaIds?.length) {
      await conferirLocais(tx, empresaId, produto.locaisVendaIds, []);
      await trocarLocaisVenda(tx, empresaId, novoId, produto.locaisVendaIds);
    }
    if (conferido) await gravarComoSePede(tx, perfil, novoId, conferido);
    if (estoqueNiveis?.length) await gravarNiveis(tx, perfil, novoId, estoqueNiveis);
    // Com a ficha técnica já feita (documento da Produção), o fabricado nasce completo (RN02).
    if (fabricado) await acertarSituacaoDasFichas(tx, empresaId);
    return novoId;
  }));
  const salvo = await comAgenda(perfil, id, []);
  await contarNaAgenda(perfil, "produtos:cadastrar", salvo);
  return salvo;
}

/** Cria o produto dentro da transação do cadastro (o produto e, no fabricado, o Como se pede juntos). Devolve o id. */
async function criarNaTransacao(tx: TransacaoBanco, perfil: PerfilSessao, entrada: ProdutoCriacao, prazoFicha: string | null) {
  exigirEditar(perfil);
  const empresaId = perfil.empresa.id;
  const ultimo = await travarUltimoCodigo(tx, empresaId, ULTIMO_CODIGO_DE_PRODUTO);
  const proximo = ultimo + 1;
  if (proximo >= FAIXA_PRODUTO) throw new ErroDominio("Faixa de código interno de produto esgotada", 409, "CODIGO_ESGOTADO");
  const codigoInterno = String(proximo).padStart(5, "0");
  const novoId = "p-" + randomUUID();
  const c = colunas(entrada);
  const origem = origemPeloGrupo(c.grupoId, await papeisDe(empresaId, tx));
  // Código de barras vazio recebe o código interno (regra do app de produtos).
  const codigoBarras = c.codigoBarras ?? codigoInterno;
  await conferirCodigoBarras(tx, empresaId, codigoBarras, null);
  await inserirProduto(tx, { empresaId, id: novoId, codigoInterno, ...comMarcacoes(c, origem), ...origem, prazoFicha, codigoBarras, criadoPor: perfil.usuarioId, atualizadoPor: perfil.usuarioId });
  await gravarUltimoCodigo(tx, empresaId, proximo);
  return novoId;
}
export { exigirEditar as exigirEditarProdutos };

export async function editar(perfil: PerfilSessao, id: string, entradaComFicha: ProdutoEdicaoComCascata) {
  exigirEditar(perfil);
  const empresaId = perfil.empresa.id;
  const { comoSePede, prazoFicha, estoqueNiveis, ...entrada } = entradaComFicha;
  if (estoqueNiveis) await conferirNiveisDoProduto(empresaId, origemPeloGrupo(nulo(entrada.grupoId), await papeisDe(empresaId)).papelProducao, estoqueNiveis, comoSePede?.modelo);
  // B3/B4: o Como se pede é conferido antes (lê o Patrimônio e os montados que usam esta base) e gravado junto com o produto.
  const conferido = comoSePede ? await conferirComoSePede(perfil, id, comoSePede) : null;
  const antes = await obterProduto(empresaId, id);
  await conferirSetor(empresaId, nulo(entrada.setorResponsavelId), antes?.produto.setorResponsavelId ?? null);
  let promocoesAntes: ProdutoRegras.Promocao[] = [];
  let statusAntes = "";
  await comTravaDoCodigoBarras(() => banco.transaction(async (tx) => {
    const atual = await obterProduto(empresaId, id, tx);
    if (!atual) throw naoEncontrado();
    statusAntes = atual.produto.status;
    const manual = { ...vinculoManualDe(atual.produto.dados) };
    const c = colunas(entrada);
    // Grupo ou local trocado à mão: o "Revincular" não desfaz.
    if (c.grupoId !== atual.produto.grupoId || c.subgrupoId !== atual.produto.subgrupoId) manual.grupo = true;
    if (c.localId !== atual.produto.localId) manual.local = true;
    const origem = origemPeloGrupo(c.grupoId, await papeisDe(empresaId, tx), situacaoDe(atual.produto));
    // B2: no fabricado, nome, marca, foto, grupo, gramatura e situação mudam aqui (antes só na Ficha). Comprado ↔ fabricado continua sem mudar.
    const fabricado = atual.produto.origem === "fabricado";
    if (fabricado !== (origem.origem === "fabricado")) throw conflito(ORIGEM_NAO_MUDA, "ORIGEM_NAO_MUDA");
    // O comprado que devolve "prazoFicha: null" (a resposta do produto traz o campo) passa: só o valor de verdade é recusado.
    if (!fabricado && (comoSePede || prazoFicha)) throw invalido(SO_DO_FABRICADO, "comoSePede");
    if (comoSePede && comoSePede.papel !== origem.papelProducao) throw invalido("O Como se pede é de um produto " + (origem.papelProducao === "base" ? "base" : "final") + " (pelo grupo escolhido).", "papel");
    // Trocar final ↔ base (pelo grupo FAB. PRÓPRIA PROD FINAL ou BASE) troca o que o produto é (P-76) e o modelo de pedido.
    const mudouPapel = fabricado && atual.produto.papelProducao !== origem.papelProducao;
    if (mudouPapel && !comoSePede && (await obterRegra(empresaId, id, tx))) {
      throw invalido("Final e base pedem à produção de jeitos diferentes: revise o Como se pede junto com a troca.", "comoSePede");
    }
    if (mudouPapel && origem.papelProducao === "base") {
      // P-72 resposta 1: o base não é vendido. Local de venda e promoção não somem calados: quem troca tira antes (ainda como final).
      const promocoes = (atual.produto.dados as Record<string, unknown> | null)?.["promocoes"];
      if (atual.locaisVendaIds?.length || (Array.isArray(promocoes) && promocoes.length)) {
        throw conflito("Para virar produto base (que não é vendido), tire antes os locais de venda e as promoções e salve; depois troque para base.", "BASE_COM_VENDA");
      }
    }
    if (c.nome !== atual.produto.nome) conferirNome(c.nome);
    if (c.codigoBarras !== atual.produto.codigoBarras) await conferirCodigoBarras(tx, empresaId, c.codigoBarras, id);
    conferirVenda({ tipo: c.tipo, ...origem }, c.dados, entrada.locaisVendaIds, (atual.produto.dados ?? {}) as Record<string, unknown>);
    conferirPrecos(c.dados as Record<string, unknown>, c.margem, { dados: atual.produto.dados, margem: atual.produto.margem });
    // E2.04 (Ficha do Produto): o fabricado final tem preço de venda maior que zero. Só quando o preço muda: o fabricado antigo sem
    // preço ainda salva outras coisas.
    const precoNovo = c.precoVenda == null ? null : Number(c.precoVenda);
    const precoAntes = atual.produto.precoVenda == null ? null : Number(atual.produto.precoVenda);
    // Sem preço (null) e 0 são o mesmo "sem preço": salvar o Como se pede de um final ainda sem preço não pede o preço (Bloco B).
    if (origem.origem === "fabricado" && origem.papelProducao === "final" && (precoNovo ?? 0) !== (precoAntes ?? 0) && !(precoNovo != null && precoNovo > 0)) {
      throw invalido("Informe o preço de venda (maior que zero).", "pontual");
    }
    // Histórico de nomes (quem mudou e quando) fica no próprio produto, gravado aqui: a tela não escreve histórico.
    const dadosAtuais = (atual.produto.dados ?? {}) as Record<string, unknown>;
    const historico = Array.isArray(dadosAtuais["historicoNomes"]) ? (dadosAtuais["historicoNomes"] as unknown[]) : [];
    const historicoNomes = c.nome !== atual.produto.nome
      ? [...historico, { nomeAnterior: atual.produto.nome, nomeNovo: c.nome, alteradoPor: perfil.nome, alteradoPorId: perfil.usuarioId, alteradoEm: new Date().toISOString() }]
      : historico;
    promocoesAntes = Array.isArray(dadosAtuais["promocoes"]) ? (dadosAtuais["promocoes"] as ProdutoRegras.Promocao[]) : [];
    const gravado = await atualizarComVersao(tx, empresaId, id, entrada.versao, {
      ...c, ...origem,
      // P-92: o vendido sai do papel novo (o base nunca é vendido); o "também base" (insumo) que a tela mandou vale.
      ...(mudouPapel ? { ...marcacoesPadrao({ origem: "fabricado", papelProducao: origem.papelProducao, precoVenda: null }), ...(entrada.insumo !== undefined ? { insumo: entrada.insumo || origem.papelProducao === "base" } : {}) } : {}),
      ...(fabricado && prazoFicha !== undefined ? { prazoFicha } : {}),
      dados: { ...semHistorico(c.dados), vinculoManual: manual, ...(historicoNomes.length ? { historicoNomes } : {}) }, atualizadoPor: perfil.usuarioId
    });
    if (!gravado) throw conflito("Outra pessoa alterou este produto enquanto você editava. Feche e abra de novo para ver a versão atual.", "PRODUTO_ALTERADO");
    if (entrada.locaisVendaIds) {
      await conferirLocais(tx, empresaId, entrada.locaisVendaIds, atual.locaisVendaIds ?? []);
      await trocarLocaisVenda(tx, empresaId, id, entrada.locaisVendaIds);
    }
    if (conferido) await gravarComoSePede(tx, perfil, id, conferido);
    // Bloco D: os níveis da cascata mudam junto; o produto que deixa de ser base não fica com cascata calada.
    if (estoqueNiveis) await gravarNiveis(tx, perfil, id, estoqueNiveis);
    else if (origem.papelProducao !== "base") await exigirSemCascata(tx, empresaId, id);
    if (fabricado) await acertarSituacaoDasFichas(tx, empresaId);
  }));
  const salvo = await comAgenda(perfil, id, promocoesAntes);
  await contarNaAgenda(perfil, statusAntes === "ativo" && salvo.status === "inativo" ? "produtos:excluir" : statusAntes === "inativo" && salvo.status === "ativo" ? "produtos:ativar" : "produtos:alterar", salvo);
  return salvo;
}

/**
 * Ações de tela da Agenda (P-53/P-58): cadastrar, editar, inativar e ativar produto contam para a tarefa ligada a elas, com o grupo
 * do produto. Contado AQUI, ao gravar (antes a tela contava): vale para a tela nova e para a lista do site. Falha na Agenda não
 * desfaz o produto.
 */
async function contarNaAgenda(perfil: PerfilSessao, acao: string, p: ProdutoResposta) {
  try {
    await acaoFeita(perfil, acao, 1, new Date(), undefined, p.grupoId ? p.grupoId + (p.subgrupoId ? "|" + p.subgrupoId : "") : "");
  } catch {
    // Agenda ainda não está no servidor, ou fora do expediente: o produto já está salvo.
  }
}

/**
 * Depois de gravar: a promoção agendada vira compromisso na Agenda (promocoes-agenda.ts) e a ligação (agendaItemIds) volta para o
 * produto. A Agenda que falhar não desfaz o produto: a resposta leva `agenda` com o total e as falhas, para a tela avisar.
 */
async function comAgenda(perfil: PerfilSessao, id: string, promocoesAntes: ProdutoRegras.Promocao[]): Promise<ProdutoResposta> {
  const salvo = await obter(perfil, id);
  const promocoes = Array.isArray(salvo.dados["promocoes"]) ? (salvo.dados["promocoes"] as ProdutoRegras.Promocao[]) : [];
  let total = 0;
  const falhas: string[] = [];
  let mexeu = false;
  if (promocoes.length || promocoesAntes.some((p) => p.agendaItemIds?.length)) {
    const agenda = await sincronizarPromocoesNaAgenda(perfil, { codigoInterno: salvo.codigoInterno, nome: salvo.nome, status: salvo.status, promocoes }, promocoesAntes);
    if (JSON.stringify(agenda.promocoes) !== JSON.stringify(promocoes)) await gravarPromocoes(perfil.empresa.id, id, agenda.promocoes);
    total += agenda.total;
    falhas.push(...agenda.falhas);
    mexeu = true;
  }
  // P-96: os dias e o horário em que a loja pede ao estoque viram um compromisso que se repete (pedido-loja-agenda.ts).
  const agendaId = typeof salvo.dados["pedidoLojaAgendaId"] === "string" ? (salvo.dados["pedidoLojaAgendaId"] as string) : null;
  const r = salvo.origem === "fabricado" ? await obterRegra(perfil.empresa.id, id) : null;
  if (agendaId || r?.regra.diasLoja?.length) {
    const regra = r ? { modelo: r.regra.modelo, diasLoja: r.regra.diasLoja, horarioLoja: r.regra.horarioLoja, pedidoLoja: r.regra.pedidoLoja == null ? null : Number(r.regra.pedidoLoja) } : null;
    const p = await sincronizarPedidoLojaNaAgenda(perfil, { id, codigoInterno: salvo.codigoInterno, nome: salvo.nome, status: salvo.status, agendaId }, regra);
    total += p.total;
    falhas.push(...p.falhas);
    mexeu = true;
  }
  if (!mexeu) return salvo;
  return { ...(await obter(perfil, id)), agenda: { total, falhas } };
}

/**
 * No fabricado, o que é da Etapa 1 dentro de `dados` (foto, estoque mín./máx.) fica como a Ficha deixou: com o valor dela, ou sem a
 * chave se a Ficha tirou (a foto tirada na Ficha não volta com a do app).
 */
function daFichaNo(dados: Record<string, unknown>, daFicha: Record<string, unknown> | null) {
  if (!daFicha) return dados;
  const d = { ...dados };
  for (const k of DADOS_DA_FICHA) {
    if (k in daFicha) d[k] = daFicha[k];
    else delete d[k];
  }
  return d;
}

/* ---------- Importação do app de produtos (lotes de até 500) ---------- */
export async function importar(perfil: PerfilSessao, lote: ImportacaoProdutos) {
  exigirAdministrador(perfil);
  const empresaId = perfil.empresa.id;
  const [grupos, nos, papeis] = await Promise.all([gruposParaCasar(empresaId), locaisParaCasar(empresaId), papeisDe(empresaId)]);
  return comTravaDoCodigoBarras(() => banco.transaction(async (tx) => {
    const existentes = await produtosPorAppOuCodigo(tx, empresaId, lote.produtos.map((p) => p.appId), lote.produtos.map((p) => p.codigoInterno));
    const porApp = new Map(existentes.filter((p) => p.appId).map((p) => [p.appId!, p]));
    const porCodigo = new Map(existentes.map((p) => [p.codigoInterno, p]));
    let novos = 0; let atualizados = 0;
    const linhas: NovoProduto[] = [];
    const vistos = new Set<string>();
    for (const n of lote.produtos) {
      const atual = porApp.get(n.appId) ?? porCodigo.get(n.codigoInterno);
      const id = atual?.id ?? "pi-" + n.codigoInterno;
      if (vistos.has(id)) throw new ErroDominio(`Produto repetido no lote: código ${n.codigoInterno}`, 400, "PRODUTO_REPETIDO_NO_LOTE");
      vistos.add(id);
      const dadosAtuais = (atual?.dados ?? {}) as Record<string, unknown>;
      // Fabricado: o grupo (final ou base), o nome, a marca, a situação, a foto e o estoque mín./máx. são do cadastro do S2; o app não desfaz.
      const fabricado = atual?.origem === "fabricado";
      const manual = { ...vinculoManualDe(dadosAtuais), ...(fabricado ? { grupo: true } : {}) };
      const casadoGrupo = casarGrupo(n.origemGrupo ?? "", grupos);
      const casadoLocal = casarLocal(n.origemLocais, nos);
      // O que só o S2 escreve (DADOS_DO_S2: preço por canal, lugares, histórico de nomes…) fica; o que o app manda segue o app, inclusive
      // o campo que ele apagou.
      const doS2 = Object.fromEntries(DADOS_DO_S2.filter((k) => k in dadosAtuais).map((k) => [k, dadosAtuais[k]]));
      const c = {
        ...colunas({ ...n, liberadoCompra: n.liberadoCompra ?? true }),
        ...(fabricado ? { nome: atual!.nome, descricao: atual!.descricao, marca: atual!.marca, status: atual!.status } : {})
      };
      const grupoFinal = manual.grupo ? atual!.grupoId : casadoGrupo?.grupoId ?? null;
      const o = origemPeloGrupo(grupoFinal, papeis, situacaoDe(atual));
      linhas.push({
        // P-76: o produto novo nasce marcado pela regra; o que já existe guarda o que tem (a importação não grava as marcações).
        empresaId, id, codigoInterno: n.codigoInterno, ...(atual ? c : comMarcacoes(c, o)), ...o,
        // Liberado para compra é do S2: produto que já existe mantém; novo ativo nasce liberado; inativo nunca.
        liberadoCompra: n.status === "inativo" ? false : atual ? atual.liberadoCompra : true,
        grupoId: manual.grupo ? atual!.grupoId : casadoGrupo?.grupoId ?? null,
        subgrupoId: manual.grupo ? atual!.subgrupoId : casadoGrupo?.subgrupoId ?? null,
        localId: manual.local ? atual!.localId : casadoLocal,
        dados: daFichaNo({ ...n.dados, ...doS2, ...(fabricado ? { vinculoManual: manual } : {}), origemApp: { grupo: n.origemGrupo ?? "", locais: n.origemLocais } }, fabricado ? dadosAtuais : null),
        appId: n.appId, appLojaId: nulo(n.appLojaId),
        criadoPor: atual?.criadoPor ?? perfil.usuarioId, atualizadoPor: perfil.usuarioId
      });
      if (atual) atualizados++; else novos++;
    }
    // Código interno de um produto novo não pode ser de outro produto que não casou (ex.: cadastrado à mão).
    for (const l of linhas) {
      const dono = await existeCodigo(tx, empresaId, l.codigoInterno);
      if (dono && dono !== l.id) throw conflito(`O código interno ${l.codigoInterno} já é de outro produto do S2.`, "CODIGO_EM_USO");
    }
    // P-72, resposta 6: o código de barras não se repete, nem dentro do lote nem com outro produto (a importação inteira para, com o nome).
    const barrasNoLote = new Map<string, NovoProduto>();
    for (const l of linhas) {
      const codigo = l.codigoBarras;
      if (!codigo) continue;
      const outro = barrasNoLote.get(codigo);
      if (outro) throw conflito(`O código de barras ${codigo} está em dois produtos do app: ${outro.nome} e ${l.nome}. Corrija no app e importe de novo.`, CODIGO_BARRAS_EM_USO);
      barrasNoLote.set(codigo, l);
      const dono = await donoDoCodigoBarras(tx, empresaId, codigo, l.id);
      if (dono && !linhas.some((x) => x.id === dono.id && x.codigoBarras !== codigo)) throw codigoBarrasEmUso(codigo, dono);
    }
    await gravarProdutos(tx, linhas);
    await gravarUltimoCodigo(tx, empresaId, Math.max(ULTIMO_CODIGO_DE_PRODUTO, lote.maiorCodigoApp));
    return { novos, atualizados };
  }));
}

/* ---------- Revincular por nome (depois de ajustar grupos ou a árvore de locais) ---------- */
export async function revincular(perfil: PerfilSessao) {
  exigirAdministrador(perfil);
  const empresaId = perfil.empresa.id;
  const [grupos, nos] = await Promise.all([gruposParaCasar(empresaId), locaisParaCasar(empresaId)]);
  return banco.transaction(async (tx) => {
    let mudaram = 0;
    for (const p of await todosOsProdutos(empresaId, tx)) {
      const dados = (p.dados ?? {}) as { origemApp?: { grupo?: string; locais?: string[] } };
      const origem = dados.origemApp;
      if (!origem) continue;
      // Fabricado: o grupo (final ou base) é do cadastro do S2.
      const manual = { ...vinculoManualDe(p.dados), ...(p.origem === "fabricado" ? { grupo: true } : {}) };
      const g = manual.grupo ? { grupoId: p.grupoId, subgrupoId: p.subgrupoId } : casarGrupo(origem.grupo ?? "", grupos) ?? { grupoId: null, subgrupoId: null };
      const localId = manual.local ? p.localId : casarLocal(origem.locais ?? [], nos);
      if (g.grupoId !== p.grupoId || g.subgrupoId !== p.subgrupoId || localId !== p.localId) {
        await atualizarVinculo(tx, empresaId, p.id, { grupoId: g.grupoId, subgrupoId: g.subgrupoId, localId });
        mudaram++;
      }
    }
    // Grupo trocado pelo revincular pode mudar a origem (fabricado ou comprado).
    await recalcularNaTransacao(tx, empresaId);
    return { mudaram };
  });
}

/* ---------- Origem de todos os produtos pelo grupo (migração dos fabricados, P-72 resposta 4) ---------- */
// Recalcula comprado/fabricado e final/base de cada produto pelo grupo dele; o fabricado que já era fabricado mantém a situação
// da ficha, e o que passa a ser fabricado nasce com a ficha PENDENTE. Só grava o que muda (idempotente: rodar de novo não muda nada).
async function recalcularNaTransacao(tx: TransacaoBanco, empresaId: string) {
  const papeis = await papeisDe(empresaId, tx);
  let fabricados = 0;
  let comprados = 0;
  for (const p of await produtosParaOrigem(tx, empresaId)) {
    const o = origemPeloGrupo(p.grupoId, papeis, situacaoDe(p));
    if (o.origem === p.origem && o.papelProducao === p.papelProducao && o.situacaoFicha === p.situacaoFicha) continue;
    await gravarOrigem(tx, empresaId, p.id, o);
    if (o.origem === "fabricado") fabricados++;
    else comprados++;
  }
  return { fabricados, comprados };
}
export async function recalcularOrigem(empresaId: string) {
  return banco.transaction((tx) => recalcularNaTransacao(tx, empresaId));
}
