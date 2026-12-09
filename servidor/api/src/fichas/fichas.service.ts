import {
  conferirQuantidade,
  ehEquipamentoDeProducao,
  marcacoesPadrao,
  MEDIDAS_INDIVIDUAIS,
  type MedidaIndividual,
  faltasDoEquipamento,
  capacidadeDaBatida,
  modoDoEquipamento,
  PERMISSAO_VER_PRODUTOS,
  produtoCriacaoSchema,
  ProdutoRegras,
  utensiliosPorCiclo,
  vinculoManualDe,
  type BaseDaFicha,
  type ChavePermissao,
  type EquipamentoDaFicha,
  type FichaEtapa1,
  type FichaResposta,
  type ItemDasFichas,
  type OpcoesFicha,
  type PapelProducao,
  type PerfilSessao,
  type RegraDoResumo,
  type UnidadeFicha,
} from "@cicluz/shared";
import { exigirPermissao } from "../auth/permissoes.ts";
import { banco, type TransacaoBanco } from "../banco/conexao.ts";
import { conflito, ErroDominio } from "../erros.ts";
import {
  listarBens,
  locaisDaProducao,
  type BemComVinculos,
} from "../patrimonio/patrimonio.repository.ts";
import {
  atualizarComVersao,
  obterProduto,
} from "../produtos/produtos.repository.ts";
import {
  criarNaTransacao,
  exigirEditarProdutos,
  papeisDosGruposDa,
} from "../produtos/produtos.service.ts";
import {
  atualizarRegra,
  basesComRegra,
  documentoDaProducao,
  inserirRegra,
  listarFabricados,
  obterRegra,
  produtosComFichaTecnica,
  recalcularSituacaoFicha,
  regrasDaEmpresa,
  tiposProcessoAtivos,
  trocarUtensilios,
  type LinhaRegra,
  type NovaRegra,
} from "./fichas.repository.ts";
import {
  extrasDaEmpresa,
  gravarEstoquesDaFicha,
} from "./producao-produto.service.ts";
import {
  estoquesDosProdutos,
  localExiste,
  nomesDeLocais,
} from "./producao-produto.repository.ts";

// Ficha do Produto de Produção — Etapa 1 (passo 4). O produto fabricado NASCE aqui (RN01): o produto entra no cadastro geral com
// a origem "fabricado", o papel (final ou base) e a ficha PENDENTE (RN02: só gera ordem com a ficha completa, Etapa 5), no grupo
// de fabricação do papel (Zé, 02/12/2026: automático; o subgrupo é escolhido depois na Etapa 2).
//
// Quem pode (regra adotada, a confirmar com o Rodrigo — "quem pode cadastrar fichas" está nos pontos em aberto do documento dele):
// ver = quem vê produtos ou a produção; cadastrar e alterar = quem altera produtos (a Ficha cria um produto).
const PERMISSAO_VER_FICHAS: ChavePermissao[] = [
  ...PERMISSAO_VER_PRODUTOS,
  "producao_visualizar",
  "producao_lancar",
];
export const exigirVer = (perfil: PerfilSessao) =>
  exigirPermissao(
    perfil,
    PERMISSAO_VER_FICHAS,
    "Você não tem acesso às fichas de produto.",
  );

const numeroOuNulo = (v: string | null) => (v == null ? null : Number(v));
const horaCurta = (v: string | null) => (v ? v.slice(0, 5) : null);
const invalido = (mensagem: string, campo: string) =>
  new ErroDominio(mensagem, 400, "FICHA_INVALIDA", { campo });
const naoEncontrada = () =>
  new ErroDominio("Produto não encontrado", 404, "NOT_FOUND");

/* ---------- Opções (Bloco B): processos, equipamentos e bases ---------- */
function equipamentoDaFicha(
  b: BemComVinculos,
  todos: BemComVinculos[],
  locaisProducao: Set<string>,
): EquipamentoDaFicha {
  const bens = todos.map((x) => ({
    id: x.bem.id,
    dados: (x.bem.dados ?? {}) as Record<string, unknown>,
  }));
  const dados = (b.bem.dados ?? {}) as Record<string, unknown>;
  const eu = { id: b.bem.id, dados };
  const utensilios = b.utensilioIds
    .map((u) => todos.find((x) => x.bem.id === u))
    .filter(
      (u): u is BemComVinculos => Boolean(u) && u!.bem.situacao === "ativo",
    );
  return {
    id: b.bem.id,
    nome: b.bem.nome,
    numero: b.bem.numero,
    processoIds: b.processoIds,
    modo: modoDoEquipamento(eu),
    porBatida: capacidadeDaBatida(eu),
    utensilios: utensilios.map((u) => ({
      id: u.bem.id,
      nome: u.bem.nome,
      porCiclo: utensiliosPorCiclo(eu, u.bem.id, bens),
    })),
    // Por ciclo sem utensílio (ex.: masseira sem a cuba cadastrada) fica pendente: antes aparecia na Ficha e não salvava.
    faltas: faltasDoEquipamento({
      ...dados,
      categoria: b.bem.categoria,
      localNaProducao: Boolean(
        b.bem.localId && locaisProducao.has(b.bem.localId),
      ),
      processoIds: b.processoIds,
      utensilioIds: utensilios.map((u) => u.bem.id),
    }),
  };
}

async function montarOpcoes(perfil: PerfilSessao): Promise<OpcoesFicha> {
  const empresaId = perfil.empresa.id;
  const [tipos, bens, bases, producao] = await Promise.all([
    tiposProcessoAtivos(empresaId),
    listarBens(empresaId),
    basesComRegra(empresaId),
    locaisDaProducao(empresaId),
  ]);
  // Equipamentos de produção (P-76): ativos, marcados "É utilizado na produção?" ou com o local num setor da produção.
  const equipamentos = bens
    .filter(
      (b) =>
        b.bem.situacao === "ativo" &&
        ehEquipamentoDeProducao({
          categoria: b.bem.categoria,
          ...((b.bem.dados ?? {}) as Record<string, unknown>),
          localNaProducao: Boolean(
            b.bem.localId && producao.has(b.bem.localId),
          ),
        }),
    )
    .map((b) => equipamentoDaFicha(b, bens, producao));
  return {
    tiposProcesso: tipos,
    equipamentos,
    bases: bases.map((x): BaseDaFicha => ({
      id: x.id,
      nome: x.nome,
      minimo: numeroOuNulo(x.minimo),
      multiplo: x.multiplo,
      unidade: x.unidade as UnidadeFicha,
    })),
    marcaPadrao: perfil.empresa.nome,
  };
}
export async function opcoes(perfil: PerfilSessao) {
  exigirVer(perfil);
  return montarOpcoes(perfil);
}

export async function listar(perfil: PerfilSessao): Promise<ItemDasFichas[]> {
  exigirVer(perfil);
  return (await listarFabricados(perfil.empresa.id)).map((p) => ({
    id: p.id,
    codigoInterno: p.codigoInterno,
    nome: p.nome,
    papel: p.papel as ItemDasFichas["papel"],
    situacaoFicha: p.situacaoFicha as ItemDasFichas["situacaoFicha"],
    ativo: p.status === "ativo",
    temEtapa1: Boolean(p.temEtapa1),
  }));
}

/* ---------- Conferência com o que existe (o que o schema sozinho não sabe) ---------- */
// Devolve a regra pronta para gravar: o mínimo e os múltiplos do montado vêm da base (feita na hora) ou são 1 em 1 (do estoque).
function regraConferida(
  f: FichaEtapa1,
  op: OpcoesFicha,
): Omit<NovaRegra, "empresaId" | "produtoId"> {
  let unidade: UnidadeFicha = f.unidade;
  let minimo = f.minimo;
  let multiplo = f.multiplo;
  let utensilioPadraoId = f.utensilioPadraoId;
  if (f.montagem) {
    utensilioPadraoId = null;
    if (f.baseDoEstoque) {
      // Base com equipamento vem do estoque: pede-se de 1 em 1 (P-72 resposta 2).
      minimo = 1;
      multiplo = true;
      unidade = "un";
    } else {
      // Base feita na hora: o montado herda o ciclo dela (ex.: pão de ló, 5 na 70x60 → mínimo 5, múltiplos de 5).
      const base = op.bases.find((b) => b.id === f.baseProdutoId);
      if (!base)
        throw invalido(
          "A base escolhida não tem a Etapa 1 da ficha (ou não é um produto base ativo).",
          "baseProdutoId",
        );
      if (base.minimo == null)
        throw invalido(
          "A base escolhida ainda não tem o pedido mínimo.",
          "baseProdutoId",
        );
      minimo = base.minimo;
      multiplo = base.multiplo;
      unidade = base.unidade;
    }
  } else {
    if (f.processoId && !op.tiposProcesso.some((t) => t.id === f.processoId))
      throw invalido(
        "Este processo não existe mais ou está inativo.",
        "processoId",
      );
    const eq = op.equipamentos.find((e) => e.id === f.equipamentoId);
    if (!eq)
      throw invalido(
        "Este equipamento não está no Patrimônio (ou não está ativo).",
        "equipamentoId",
      );
    if (f.processoId && !eq.processoIds.includes(f.processoId))
      throw invalido(
        "Este equipamento não faz o processo escolhido. Ligue o processo ao equipamento no Patrimônio.",
        "equipamentoId",
      );
    if (eq.faltas.length)
      throw invalido(
        `O equipamento está pendente no Patrimônio: falta ${eq.faltas.join(", ")}.`,
        "equipamentoId",
      );
    if (eq.modo === "ciclo") {
      if (!f.utensilios.length)
        throw invalido(
          "Escolha ao menos um utensílio do equipamento.",
          "utensilios",
        );
      const doEquipamento = new Set(eq.utensilios.map((u) => u.id));
      if (f.utensilios.some((u) => !doEquipamento.has(u.utensilioId)))
        throw invalido(
          "Um dos utensílios não é deste equipamento.",
          "utensilios",
        );
      const padrao = f.utensilios.find(
        (u) => u.utensilioId === f.utensilioPadraoId,
      );
      // E1.13 por utensílio: o pedido sai na unidade do utensílio do mínimo.
      if (padrao) unidade = padrao.unidade;
      // E1.20: o mínimo é o que cabe em 1 utensílio escolhido.
      if (!padrao || Math.abs(padrao.quantidade - (f.minimo ?? 0)) > 1e-9)
        throw invalido(
          "O pedido mínimo é o que cabe em um dos utensílios escolhidos.",
          "minimo",
        );
    } else if (eq.modo === "batida") {
      // Batida (masseira, fritadeira; P-76): sem utensílio nem capacidade por hora; o mínimo é digitado.
      if (f.utensilios.length)
        throw invalido(
          "Este equipamento não usa utensílios: informe o pedido mínimo.",
          "utensilios",
        );
      utensilioPadraoId = null;
    } else {
      if (f.utensilios.length)
        throw invalido(
          "Equipamento contínuo não usa utensílios: informe a capacidade por hora.",
          "utensilios",
        );
      if (f.capacidadeHora == null)
        throw invalido(
          "Informe a capacidade por hora do equipamento contínuo.",
          "capacidadeHora",
        );
    }
  }
  if (f.maximo != null && minimo != null && f.maximo < minimo)
    throw invalido("O máximo não pode ser menor que o mínimo.", "maximo");
  if (
    f.maximo != null &&
    minimo != null &&
    multiplo &&
    Math.abs(f.maximo / minimo - Math.round(f.maximo / minimo)) > 1e-6
  ) {
    throw invalido("O máximo sai em múltiplos do mínimo.", "maximo");
  }
  return {
    processoId: f.processoId,
    equipamentoId: f.montagem ? null : f.equipamentoId,
    baseDoEstoque: f.montagem ? f.baseDoEstoque : null,
    baseProdutoId: f.montagem && !f.baseDoEstoque ? f.baseProdutoId : null,
    unidade,
    minimo: minimo == null ? null : String(minimo),
    utensilioPadraoId,
    multiplo,
    maximo: f.maximo == null ? null : String(f.maximo),
    capacidadeHora:
      f.montagem ||
      f.capacidadeHora == null ||
      op.equipamentos.find((e) => e.id === f.equipamentoId)?.modo !== "continuo"
        ? null
        : String(f.capacidadeHora),
    modelo: f.papel === "final" ? f.modelo : null,
    modoEstoque:
      f.papel === "final" && f.modelo === "estoque" ? f.modoEstoque : null,
    pedidoLoja:
      f.papel === "final" && f.modelo === "estoque" && f.pedidoLoja != null
        ? String(f.pedidoLoja)
        : null,
    janelaInicio: f.janelaInicio,
    janelaFim: f.janelaFim,
    horarioLimite: f.horarioLimite,
  };
}

/** Grupo de fabricação do papel (FAB. PRÓPRIA PROD FINAL ou PROD BASE), achado pela marca do grupo. */
async function grupoDoPapel(
  tx: TransacaoBanco,
  empresaId: string,
  papel: PapelProducao,
) {
  const papeis = await papeisDosGruposDa(empresaId, tx);
  const grupo = [...papeis].find(([, p]) => p === papel)?.[0];
  if (!grupo) {
    const nome =
      papel === "final" ? "FAB. PRÓPRIA PROD FINAL" : "FAB. PRÓPRIA PROD BASE";
    throw conflito(
      `Falta o grupo ${nome} em MER - Grupos de Mercadorias.`,
      "GRUPO_DE_FABRICACAO_FALTA",
    );
  }
  return grupo;
}

const nomeDoProduto = (nome: string) =>
  nome.trim().replace(/\s+/g, " ").toLocaleUpperCase("pt-BR");
// A descrição (vai para o PDV) segue a mesma regra do cadastro de produtos: nome + quantidade + unidade individual. Antes a Ficha
// gravava só o nome e o cadastro regravava "NOME 50 G": cada tela desfazia a outra.
const descricaoDo = (nome: string, dados: Record<string, unknown>) =>
  ProdutoRegras.montarDescricao(
    nome,
    dados["quantidadeIndividual"],
    dados["unidadeIndividual"],
  ) || nome;
/** G1.09: nome final (nome + marca + conteúdo), à parte da descrição. */
// Nome final sem a marca desde 09/12/2026 (pedido do Zé): nome + conteúdo.
const nomeFinalDo = (nome: string, dados: Record<string, unknown>) =>
  ProdutoRegras.montarNomeFinal(
    nome,
    dados["quantidadeIndividual"],
    dados["unidadeIndividual"],
  );
/** O pedido como a Produção vai usar (no montado, o mínimo herdado da base), para conferir a quantidade fixa diária. */
const regraDoPedido = (
  r: { minimo?: string | null | undefined; multiplo?: boolean | undefined },
  f: FichaEtapa1,
) => ({
  minimo: r.minimo == null ? null : Number(r.minimo),
  multiplo: r.multiplo ?? true,
  maximo: f.maximo,
});
/** E1.31 só existe no "pede ao estoque": nos outros modelos (e no base) o estoque mínimo e máximo do produto fica como estava. */
const usaEstoqueMinMax = (f: FichaEtapa1) =>
  f.papel === "final" && f.modelo === "estoque";

/** O setor responsável tem de existir na árvore de áreas e setores da empresa. */
async function conferirSetor(empresaId: string, f: FichaEtapa1) {
  if (
    f.setorResponsavelId &&
    !(await localExiste(empresaId, f.setorResponsavelId))
  )
    throw invalido(
      "Este setor não existe mais na árvore de áreas e setores.",
      "setorResponsavelId",
    );
}

/* ---------- Criar (o produto nasce na Ficha) ---------- */
export async function criar(perfil: PerfilSessao, f: FichaEtapa1) {
  exigirEditarProdutos(perfil);
  const empresaId = perfil.empresa.id;
  const op = await montarOpcoes(perfil);
  const regra = regraConferida(f, op);
  await conferirSetor(empresaId, f);
  const id = await banco.transaction(async (tx) => {
    const grupoId = await grupoDoPapel(tx, empresaId, f.papel);
    const nome = nomeDoProduto(f.nome);
    const medida = regra.unidade === "kg" ? "KG" : "UN";
    // Medida base do cadastro geral pela unidade da Ficha (un → UN, kg → KG); muda no cadastro do produto, se precisar. "unidade" é a
    // de estoque, a que a Produção lê (sem ela, a ordem da massa do base nunca saía).
    const peso = f.pesoUnidade ?? { quantidade: 0, medida };
    const dados = {
      ...(f.foto ? { fotoUrl: f.foto } : {}),
      estoqueMin: f.estoqueMin,
      estoqueMax: f.estoqueMax,
      unidadeIndividual: peso.medida,
      quantidadeIndividual: peso.quantidade,
      unidade: medida,
      criadoEm: new Date().toISOString(),
    };
    const dadosComNome = { ...dados, nomeExibicao: nomeFinalDo(nome, dados) };
    const entrada = produtoCriacaoSchema.parse({
      nome,
      descricao: descricaoDo(nome, dados),
      marca: f.marca,
      codigoBarras: null,
      tipo: "transformacao",
      status: f.ativo ? "ativo" : "inativo",
      // O fabricado não é comprado: nasce sem liberação de compra.
      liberadoCompra: false,
      grupoId,
      subgrupoId: null,
      localId: null,
      custo: null,
      margem: null,
      precoVenda: null,
      calculoAutomatico: false,
      setorResponsavelId: f.setorResponsavelId,
      dados: dadosComNome,
    });
    const produtoId = await criarNaTransacao(tx, perfil, entrada);
    await inserirRegra(tx, {
      empresaId,
      produtoId,
      ...regra,
      atualizadoPor: perfil.usuarioId,
    });
    await trocarUtensilios(
      tx,
      empresaId,
      produtoId,
      regra.equipamentoId ? f.utensilios : [],
    );
    await gravarEstoquesDaFicha(
      tx,
      empresaId,
      produtoId,
      f,
      regraDoPedido(regra, f),
    );
    // Com a ficha técnica já feita, a ficha nasce completa (RN02).
    await recalcularSituacaoFicha(
      tx,
      empresaId,
      produtosComFichaTecnica(await documentoDaProducao(empresaId, tx)),
    );
    return produtoId;
  });
  return obter(perfil, id);
}

/**
 * Base feita na hora: os montados que a usam herdam o mínimo e os múltiplos dela (o resumo lê da base atual). Se o mínimo novo deixar o
 * máximo ou a quantidade fixa diária de um montado fora da regra, a base não muda calada: pede para revisar o montado antes.
 */
async function conferirMontadosDaBase(
  empresaId: string,
  baseId: string,
  novo: { minimo: number | null; multiplo: boolean },
) {
  const { regras } = await regrasDaEmpresa(empresaId);
  const montados = regras.filter(
    (x) =>
      !x.regra.equipamentoId &&
      x.regra.baseDoEstoque === false &&
      x.regra.baseProdutoId === baseId,
  );
  if (!montados.length) return;
  const ligacoes = await estoquesDosProdutos(empresaId);
  const fora = montados.filter(({ produto, regra }) => {
    const r = { minimo: novo.minimo, multiplo: novo.multiplo, maximo: null };
    if (conferirQuantidade(numeroOuNulo(regra.maximo), r)) return true;
    return ligacoes.some(
      (l) =>
        l.ligacao.produtoId === produto.id &&
        conferirQuantidade(numeroOuNulo(l.ligacao.quantidadePadrao), r),
    );
  });
  if (fora.length) {
    throw conflito(
      `Com este mínimo, o máximo ou a quantidade fixa diária destes montados sai da regra: ${fora.map((x) => x.produto.nome).join(", ")}. Revise a Ficha deles antes.`,
      "MONTADO_FORA_DA_REGRA",
    );
  }
}

/* ---------- Editar a Etapa 1 ---------- */
export async function editar(
  perfil: PerfilSessao,
  produtoId: string,
  entrada: {
    ficha: FichaEtapa1;
    versaoProduto: number;
    versaoRegra: number | null;
  },
) {
  exigirEditarProdutos(perfil);
  const empresaId = perfil.empresa.id;
  const f = entrada.ficha;
  const op = await montarOpcoes(perfil);
  const regra = regraConferida(f, op);
  if (f.montagem && f.baseProdutoId === produtoId)
    throw invalido(
      "O produto não pode ser a base dele mesmo.",
      "baseProdutoId",
    );
  await conferirSetor(empresaId, f);
  await conferirMontadosDaBase(empresaId, produtoId, regraDoPedido(regra, f));
  await banco.transaction(async (tx) => {
    const atual = await obterProduto(empresaId, produtoId, tx);
    if (!atual || atual.produto.origem !== "fabricado") throw naoEncontrada();
    const p = atual.produto;
    // Trocar final ↔ base troca o grupo de fabricação (a origem continua saindo do grupo); o subgrupo volta a ser escolhido.
    const mudouPapel = p.papelProducao !== f.papel;
    const grupoId = mudouPapel
      ? await grupoDoPapel(tx, empresaId, f.papel)
      : p.grupoId;
    const dados: Record<string, unknown> = {
      ...((p.dados ?? {}) as Record<string, unknown>),
    };
    if (usaEstoqueMinMax(f))
      Object.assign(dados, {
        estoqueMin: f.estoqueMin,
        estoqueMax: f.estoqueMax,
      });
    if (f.foto) dados["fotoUrl"] = f.foto;
    else delete dados["fotoUrl"];
    if (f.pesoUnidade)
      Object.assign(dados, {
        quantidadeIndividual: f.pesoUnidade.quantidade,
        unidadeIndividual: f.pesoUnidade.medida,
      });
    // Grupo trocado pela Ficha é escolha de alguém: a importação e o "Revincular" do app não desfazem (antes o base voltava a final).
    if (mudouPapel)
      dados["vinculoManual"] = { ...vinculoManualDe(dados), grupo: true };
    if (mudouPapel && f.papel === "base") {
      // P-72 resposta 1: o base não é vendido. Local de venda e promoção não somem calados: quem troca tira antes no cadastro.
      const promocoes = Array.isArray(dados["promocoes"])
        ? (dados["promocoes"] as unknown[])
        : [];
      if (atual.locaisVendaIds?.length || promocoes.length) {
        throw conflito(
          "Para virar produto base (que não é vendido), tire antes os locais de venda e as promoções no cadastro do produto (Loja e Promoção).",
          "BASE_COM_VENDA",
        );
      }
    }
    const nome = nomeDoProduto(f.nome);
    dados["nomeExibicao"] = nomeFinalDo(nome, dados);
    const gravouProduto = await atualizarComVersao(
      tx,
      empresaId,
      produtoId,
      entrada.versaoProduto,
      {
        nome,
        descricao: descricaoDo(nome, dados),
        marca: f.marca,
        status: f.ativo ? "ativo" : "inativo",
        liberadoCompra: f.ativo ? p.liberadoCompra : false,
        grupoId,
        subgrupoId: mudouPapel ? null : p.subgrupoId,
        papelProducao: f.papel,
        setorResponsavelId: f.setorResponsavelId,
        dados,
        atualizadoPor: perfil.usuarioId,
        // P-76: final ↔ base troca o que o produto é (o final é vendido; o base é insumo).
        ...(mudouPapel
          ? marcacoesPadrao({
              origem: "fabricado",
              papelProducao: f.papel,
              precoVenda: null,
            })
          : {}),
      },
    );
    const alterada = () =>
      conflito(
        "Outra pessoa alterou esta ficha enquanto você editava. Feche e abra de novo para ver a versão atual.",
        "FICHA_ALTERADA",
      );
    if (!gravouProduto) throw alterada();
    if (entrada.versaoRegra == null) {
      // Fabricado que ainda não tinha a Etapa 1 (ex.: os que existiam antes da Ficha): a primeira gravação cria a regra.
      if (await obterRegra(empresaId, produtoId, tx)) throw alterada();
      await inserirRegra(tx, {
        empresaId,
        produtoId,
        ...regra,
        atualizadoPor: perfil.usuarioId,
      });
    } else if (
      !(await atualizarRegra(tx, empresaId, produtoId, entrada.versaoRegra, {
        ...regra,
        atualizadoPor: perfil.usuarioId,
      }))
    ) {
      throw alterada();
    }
    await trocarUtensilios(
      tx,
      empresaId,
      produtoId,
      regra.equipamentoId ? f.utensilios : [],
    );
    await gravarEstoquesDaFicha(
      tx,
      empresaId,
      produtoId,
      f,
      regraDoPedido(regra, f),
    );
    await recalcularSituacaoFicha(
      tx,
      empresaId,
      produtosComFichaTecnica(await documentoDaProducao(empresaId, tx)),
    );
  });
  return obter(perfil, produtoId);
}

/* ---------- Ler ---------- */
function fichaDe(
  p: {
    nome: string;
    marca: string | null;
    status: string;
    papelProducao: string | null;
    setorResponsavelId: string | null;
    dados: unknown;
  },
  r: {
    regra: LinhaRegra;
    utensilios: { utensilioId: string; quantidade: string; unidade: string }[];
  } | null,
  estoques: FichaEtapa1["estoquesHorario"] = [],
): FichaEtapa1 {
  const dados = (p.dados ?? {}) as Record<string, unknown>;
  const regra = r?.regra;
  const num = (v: unknown) =>
    typeof v === "number" && Number.isFinite(v) ? v : null;
  return {
    ativo: p.status === "ativo",
    nome: p.nome,
    marca: p.marca,
    foto:
      typeof dados["fotoUrl"] === "string"
        ? (dados["fotoUrl"] as string)
        : null,
    papel: (p.papelProducao ?? "final") as PapelProducao,
    pesoUnidade: {
      quantidade: num(dados["quantidadeIndividual"]) ?? 0,
      medida: (MEDIDAS_INDIVIDUAIS as readonly string[]).includes(
        String(dados["unidadeIndividual"]),
      )
        ? (dados["unidadeIndividual"] as MedidaIndividual)
        : "UN",
    },
    setorResponsavelId: p.setorResponsavelId,
    processoId: regra?.processoId ?? null,
    montagem: Boolean(
      regra && !regra.equipamentoId && regra.baseDoEstoque != null,
    ),
    equipamentoId: regra?.equipamentoId ?? null,
    utensilios: (r?.utensilios ?? []).map((u) => ({
      utensilioId: u.utensilioId,
      quantidade: Number(u.quantidade),
      unidade: (u.unidade === "kg" ? "kg" : "un") as UnidadeFicha,
    })),
    capacidadeHora: numeroOuNulo(regra?.capacidadeHora ?? null),
    baseDoEstoque: regra?.baseDoEstoque ?? null,
    baseProdutoId: regra?.baseProdutoId ?? null,
    unidade: (regra?.unidade ?? "un") as UnidadeFicha,
    minimo: numeroOuNulo(regra?.minimo ?? null),
    utensilioPadraoId: regra?.utensilioPadraoId ?? null,
    multiplo: regra?.multiplo ?? true,
    maximo: numeroOuNulo(regra?.maximo ?? null),
    modelo: (regra?.modelo ?? null) as FichaEtapa1["modelo"],
    modoEstoque: (regra?.modoEstoque ?? null) as FichaEtapa1["modoEstoque"],
    pedidoLoja: numeroOuNulo(regra?.pedidoLoja ?? null),
    estoqueMin: num(dados["estoqueMin"]),
    estoqueMax: num(dados["estoqueMax"]),
    janelaInicio: horaCurta(regra?.janelaInicio ?? null),
    janelaFim: horaCurta(regra?.janelaFim ?? null),
    horarioLimite: horaCurta(regra?.horarioLimite ?? null),
    estoquesHorario: estoques,
  };
}

export async function obter(
  perfil: PerfilSessao,
  produtoId: string,
): Promise<FichaResposta> {
  exigirVer(perfil);
  const empresaId = perfil.empresa.id;
  const [linha, regra, ligacoes] = await Promise.all([
    obterProduto(empresaId, produtoId),
    obterRegra(empresaId, produtoId),
    estoquesDosProdutos(empresaId),
  ]);
  if (!linha || linha.produto.origem !== "fabricado") throw naoEncontrada();
  const p = linha.produto;
  return {
    produto: {
      id: p.id,
      codigoInterno: p.codigoInterno,
      nome: p.nome,
      papel: (p.papelProducao ?? "final") as PapelProducao,
      situacaoFicha: (p.situacaoFicha ?? "pendente") as "pendente" | "completa",
      versao: p.versao,
    },
    ficha: fichaDe(
      p,
      regra,
      ligacoes
        .filter((x) => x.ligacao.produtoId === produtoId)
        .map((x) => ({
          estoqueId: x.estoque.id,
          quantidadePadrao:
            x.ligacao.quantidadePadrao == null
              ? null
              : Number(x.ligacao.quantidadePadrao),
          horarioLimite: horaCurta(x.ligacao.horarioLimite),
        })),
    ),
    versaoRegra: regra?.regra.versao ?? null,
  };
}

/* ---------- Resumo para a Produção (passo 5): a regra de pedido de cada fabricado, pronta para o motor ---------- */
export async function resumo(perfil: PerfilSessao): Promise<RegraDoResumo[]> {
  exigirVer(perfil);
  const empresaId = perfil.empresa.id;
  const [{ regras, utensilios }, bens, extras, nomesDosLocais] =
    await Promise.all([
      regrasDaEmpresa(empresaId),
      listarBens(empresaId),
      extrasDaEmpresa(empresaId),
      nomesDeLocais(empresaId),
    ]);
  const paraFicha = bens.map((x) => ({
    id: x.bem.id,
    dados: (x.bem.dados ?? {}) as Record<string, unknown>,
  }));
  const regraDe = new Map(regras.map((x) => [x.produto.id, x.regra]));
  return regras.map(({ produto, regra: propria }): RegraDoResumo => {
    // Montado com a base feita na hora: mínimo, múltiplos e unidade são os da base AGORA (antes ficava a cópia do dia em que a ficha
    // do montado foi salva, e a base podia ter mudado).
    const base =
      !propria.equipamentoId &&
      propria.baseDoEstoque === false &&
      propria.baseProdutoId
        ? regraDe.get(propria.baseProdutoId)
        : undefined;
    const regra = base
      ? {
          ...propria,
          minimo: base.minimo,
          multiplo: base.multiplo,
          unidade: base.unidade,
        }
      : propria;
    const doPadrao = utensilios.find(
      (u) =>
        u.produtoId === produto.id && u.utensilioId === regra.utensilioPadraoId,
    );
    const equipamento = paraFicha.find((b) => b.id === regra.equipamentoId);
    return {
      produtoId: produto.id,
      nome: produto.nome,
      papel: (produto.papel ?? "final") as RegraDoResumo["papel"],
      situacaoFicha: (produto.situacao ??
        "pendente") as RegraDoResumo["situacaoFicha"],
      montagem: !regra.equipamentoId && regra.baseDoEstoque != null,
      baseDoEstoque: regra.baseDoEstoque,
      baseProdutoId: regra.baseProdutoId,
      equipamentoId: regra.equipamentoId,
      unidade: regra.unidade as UnidadeFicha,
      minimo: numeroOuNulo(regra.minimo),
      multiplo: regra.multiplo,
      maximo: numeroOuNulo(regra.maximo),
      utensilioPadraoId: regra.utensilioPadraoId,
      porUtensilio: doPadrao ? Number(doPadrao.quantidade) : null,
      utensiliosPorCiclo:
        equipamento && regra.utensilioPadraoId
          ? utensiliosPorCiclo(equipamento, regra.utensilioPadraoId, paraFicha)
          : null,
      capacidadeHora: numeroOuNulo(regra.capacidadeHora),
      modelo: regra.modelo as RegraDoResumo["modelo"],
      modoEstoque: regra.modoEstoque as RegraDoResumo["modoEstoque"],
      pedidoLoja: numeroOuNulo(regra.pedidoLoja),
      setorResponsavelId: produto.setorResponsavelId,
      setorResponsavelNome: produto.setorResponsavelId
        ? (nomesDosLocais.get(produto.setorResponsavelId) ?? null)
        : null,
      producao: extras.porProduto.get(produto.id)?.producao ?? null,
      versaoProducao: extras.porProduto.get(produto.id)?.versao ?? null,
      estoquesHorario: extras.estoquesPorProduto.get(produto.id) ?? [],
    };
  });
}
