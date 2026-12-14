import {
  capacidadeDaBatida,
  conferirQuantidade,
  ehEquipamentoDeProducao,
  ehEquipamentoChave,
  faltasDoEquipamento,
  modoDoEquipamento,
  PatrimonioDominio,
  utensiliosPorCiclo,
  type BaseDaFicha,
  type ComoSePede,
  type EquipamentoDaFicha,
  type OpcoesFicha,
  type PerfilSessao,
  type UnidadeFicha
} from "@cicluz/shared";
import { type TransacaoBanco } from "../banco/conexao.ts";
import { conflito, ErroDominio } from "../erros.ts";
import { listarBens, locaisDaProducao, type BemComVinculos } from "../patrimonio/patrimonio.repository.ts";
import {
  atualizarRegra,
  basesComRegra,
  inserirRegra,
  obterRegra,
  regrasDaEmpresa,
  tiposProcessoAtivos,
  trocarProcessos,
  trocarUtensilios,
  type NovaRegra
} from "./fichas.repository.ts";
import { acertarSituacaoPelasFichasTecnicas } from "../producao/fichas-tecnicas.service.ts";
import { gravarEstoquesDaFicha } from "./producao-produto.service.ts";
import { estoquesDosProdutos } from "./producao-produto.repository.ts";

// Ficha do Produto, Bloco B (B3 e B4): o "Como se pede" (como fica pronto, quantidade do pedido e modelo de pedido) é gravado pelo
// cadastro de produtos, na mesma transação do produto (produtos.service.ts). As tabelas são as da Etapa 1 (0026, 0029, 0042). A Ficha só lê.

const numeroOuNulo = (v: string | null) => (v == null ? null : Number(v));
export const invalido = (mensagem: string, campo: string) => new ErroDominio(mensagem, 400, "FICHA_INVALIDA", { campo });

/* ---------- Opções: processos, equipamentos e bases ---------- */
function equipamentoDaFicha(b: BemComVinculos, todos: BemComVinculos[], locaisProducao: Set<string>): EquipamentoDaFicha {
  const bens = todos.map((x) => ({ id: x.bem.id, dados: (x.bem.dados ?? {}) as Record<string, unknown> }));
  const dados = (b.bem.dados ?? {}) as Record<string, unknown>;
  const eu = { id: b.bem.id, dados };
  const utensilios = b.utensilioIds
    .map((u) => todos.find((x) => x.bem.id === u))
    .filter((u): u is BemComVinculos => Boolean(u) && u!.bem.situacao === "ativo");
  return {
    id: b.bem.id,
    nome: b.bem.nome,
    numero: b.bem.numero,
    processoIds: b.processoIds,
    modo: modoDoEquipamento(eu),
    porBatida: capacidadeDaBatida(eu),
    utensilios: utensilios.map((u) => ({ id: u.bem.id, nome: u.bem.nome, porCiclo: utensiliosPorCiclo(eu, u.bem.id, bens) })),
    chave: ehEquipamentoChave(dados),
    // Por ciclo sem utensílio (ex.: masseira sem a cuba cadastrada) fica pendente: antes aparecia e não salvava.
    faltas: faltasDoEquipamento({ ...dados, categoria: b.bem.categoria, localNaProducao: Boolean(b.bem.localId && locaisProducao.has(b.bem.localId)), processoIds: b.processoIds, utensilioIds: utensilios.map((u) => u.bem.id) })
  };
}

export async function montarOpcoes(perfil: PerfilSessao): Promise<OpcoesFicha> {
  const empresaId = perfil.empresa.id;
  const [tipos, bens, bases, producao] = await Promise.all([tiposProcessoAtivos(empresaId), listarBens(empresaId), basesComRegra(empresaId), locaisDaProducao(empresaId)]);
  // Equipamentos de produção (P-76): ativos, marcados "É utilizado na produção?" ou com o local num setor da produção.
  const equipamentos = bens
    .filter((b) => b.bem.situacao === "ativo" && ehEquipamentoDeProducao({ categoria: b.bem.categoria, ...((b.bem.dados ?? {}) as Record<string, unknown>), localNaProducao: Boolean(b.bem.localId && producao.has(b.bem.localId)) }))
    .map((b) => equipamentoDaFicha(b, bens, producao));
  return {
    tiposProcesso: tipos,
    equipamentos,
    bases: bases.map((x): BaseDaFicha => ({ id: x.id, nome: x.nome, minimo: numeroOuNulo(x.minimo), multiplo: x.multiplo, unidade: x.unidade as UnidadeFicha })),
    marcaPadrao: perfil.empresa.nome
  };
}

/* ---------- Conferência com o que existe (o que o schema sozinho não sabe) ---------- */
type RegraConferida = Omit<NovaRegra, "empresaId" | "produtoId">;
/**
 * Os processos do produto (Zé, 11/12/2026: vários, e todos viram etapas da Ficha Técnica), sem repetir, na ordem da produção do catálogo.
 * Quem manda só o processo de antes (processoId) fica com ele como lista de um.
 */
function processosDaLista(f: ComoSePede): string[] {
  const lista = f.processoIds.length ? f.processoIds : f.processoId ? [f.processoId] : [];
  return [...new Set(lista)];
}
/** Confere que cada processo existe e está ativo, e devolve a lista na ordem da produção (PatrimonioDominio.ordenarProcessos). */
function processosConferidos(f: ComoSePede, op: OpcoesFicha): string[] {
  const lista = processosDaLista(f);
  for (const p of lista) if (!op.tiposProcesso.some((t) => t.id === p)) throw invalido("Um dos processos não existe mais ou está inativo.", "processoIds");
  const ordem = new Map(PatrimonioDominio.ordenarProcessos(op.tiposProcesso).map((t, i) => [t.id, i]));
  return [...lista].sort((a, b) => (ordem.get(a) ?? 0) - (ordem.get(b) ?? 0));
}
// Devolve a regra pronta para gravar: o mínimo e os múltiplos do montado vêm da base (feita na hora) ou são 1 em 1 (do estoque).
function regraConferida(f: ComoSePede, op: OpcoesFicha): RegraConferida {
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
      if (!base) throw invalido("A base escolhida não tem o Como se pede (ou não é um produto base ativo).", "baseProdutoId");
      if (base.minimo == null) throw invalido("A base escolhida ainda não tem o pedido mínimo.", "baseProdutoId");
      minimo = base.minimo;
      multiplo = base.multiplo;
      unidade = base.unidade;
    }
  } else {
    const eq = op.equipamentos.find((e) => e.id === f.equipamentoId);
    if (!eq) throw invalido("Este equipamento não está no Patrimônio (ou não está ativo).", "equipamentoId");
    const lista = processosDaLista(f);
    if (lista.length && !lista.some((p) => eq.processoIds.includes(p))) {
      throw invalido("Este equipamento não faz nenhum dos processos escolhidos. Ligue o processo ao equipamento no Patrimônio.", "equipamentoId");
    }
    // P-92: só o equipamento chave é a referência do pedido.
    if (!eq.chave) throw invalido("Este equipamento não é chave: no Patrimônio, ele está marcado para não entrar na matriz da ficha técnica.", "equipamentoId");
    if (eq.faltas.length) throw invalido(`O equipamento está pendente no Patrimônio: falta ${eq.faltas.join(", ")}.`, "equipamentoId");
    if (eq.modo === "ciclo") {
      if (!f.utensilios.length) throw invalido("Escolha ao menos um utensílio do equipamento.", "utensilios");
      const doEquipamento = new Set(eq.utensilios.map((u) => u.id));
      if (f.utensilios.some((u) => !doEquipamento.has(u.utensilioId))) throw invalido("Um dos utensílios não é deste equipamento.", "utensilios");
      const padrao = f.utensilios.find((u) => u.utensilioId === f.utensilioPadraoId);
      // E1.13 por utensílio: o pedido sai na unidade do utensílio do mínimo.
      if (padrao) unidade = padrao.unidade;
      // E1.20: o mínimo é o que cabe em 1 utensílio escolhido.
      if (!padrao || Math.abs(padrao.quantidade - (f.minimo ?? 0)) > 1e-9) throw invalido("O pedido mínimo é o que cabe em um dos utensílios escolhidos.", "minimo");
    } else if (eq.modo === "batida") {
      // Batida (masseira, fritadeira; P-76): sem utensílio nem capacidade por hora; o mínimo é digitado.
      if (f.utensilios.length) throw invalido("Este equipamento não usa utensílios: informe o pedido mínimo.", "utensilios");
      utensilioPadraoId = null;
    } else {
      if (f.utensilios.length) throw invalido("Equipamento contínuo não usa utensílios: informe a capacidade por hora.", "utensilios");
      if (f.capacidadeHora == null) throw invalido("Informe a capacidade por hora do equipamento contínuo.", "capacidadeHora");
    }
  }
  if (f.maximo != null && minimo != null && f.maximo < minimo) throw invalido("O máximo não pode ser menor que o mínimo.", "maximo");
  if (f.maximo != null && minimo != null && multiplo && Math.abs(f.maximo / minimo - Math.round(f.maximo / minimo)) > 1e-6) {
    throw invalido("O máximo sai em múltiplos do mínimo.", "maximo");
  }
  // O processo do equipamento principal: o primeiro da lista que ele faz (o produto montado não tem equipamento: o primeiro da lista).
  const eqPrincipal = f.montagem ? null : op.equipamentos.find((e) => e.id === f.equipamentoId);
  const lista = processosDaLista(f);
  return {
    processoId: (eqPrincipal ? lista.find((p) => eqPrincipal.processoIds.includes(p)) : lista[0]) ?? null,
    equipamentoId: f.montagem ? null : f.equipamentoId,
    baseDoEstoque: f.montagem ? f.baseDoEstoque : null,
    baseProdutoId: f.montagem && !f.baseDoEstoque ? f.baseProdutoId : null,
    unidade,
    minimo: minimo == null ? null : String(minimo),
    utensilioPadraoId,
    multiplo,
    maximo: f.maximo == null ? null : String(f.maximo),
    capacidadeHora: f.montagem || f.capacidadeHora == null || op.equipamentos.find((e) => e.id === f.equipamentoId)?.modo !== "continuo" ? null : String(f.capacidadeHora),
    modelo: f.papel === "final" ? f.modelo : f.modelo === "estoque" || f.modelo === "direto" ? f.modelo : null,
    modoEstoque: f.modelo === "estoque" ? f.modoEstoque : null,
    pedidoLoja: f.papel === "final" && f.modelo === "estoque" && f.pedidoLoja != null ? String(f.pedidoLoja) : null,
    // P-92: os dias (em ordem, domingo primeiro) e o horário em que a loja pede ao estoque.
    diasLoja: f.papel === "final" && f.modelo === "estoque" && f.diasLoja.length ? [...f.diasLoja].sort((a, b) => a - b) : null,
    horarioLoja: f.papel === "final" && f.modelo === "estoque" && f.diasLoja.length ? f.horarioLoja : null,
    janelaInicio: f.janelaInicio,
    janelaFim: f.janelaFim,
    horarioLimite: f.horarioLimite
  };
}
/** O pedido como a Produção vai usar (no montado, o mínimo herdado da base), para conferir a quantidade fixa diária. */
const regraDoPedido = (r: RegraConferida, f: ComoSePede) => ({ minimo: r.minimo == null ? null : Number(r.minimo), multiplo: r.multiplo ?? true, maximo: f.maximo });

/**
 * Base feita na hora: os montados que a usam herdam o mínimo e os múltiplos dela (o resumo lê da base atual). Se o mínimo novo deixar o
 * máximo ou a quantidade fixa diária de um montado fora da regra, a base não muda calada: pede para revisar o montado antes.
 */
async function conferirMontadosDaBase(empresaId: string, baseId: string, novo: { minimo: number | null; multiplo: boolean }) {
  const { regras } = await regrasDaEmpresa(empresaId);
  const montados = regras.filter((x) => !x.regra.equipamentoId && x.regra.baseDoEstoque === false && x.regra.baseProdutoId === baseId);
  if (!montados.length) return;
  const ligacoes = await estoquesDosProdutos(empresaId);
  const fora = montados.filter(({ produto, regra }) => {
    const r = { minimo: novo.minimo, multiplo: novo.multiplo, maximo: null };
    if (conferirQuantidade(numeroOuNulo(regra.maximo), r)) return true;
    return ligacoes.some((l) => l.ligacao.produtoId === produto.id && conferirQuantidade(numeroOuNulo(l.ligacao.quantidadePadrao), r));
  });
  if (fora.length) {
    throw conflito(`Com este mínimo, o máximo ou a quantidade fixa diária destes montados sai da regra: ${fora.map((x) => x.produto.nome).join(", ")}. Revise o Como se pede deles antes.`, "MONTADO_FORA_DA_REGRA");
  }
}

/** O Como se pede conferido, pronto para gravar dentro da transação do produto. `produtoId` null = produto novo (ainda sem id). */
export type ComoSePedeConferido = { f: ComoSePede; regra: RegraConferida; processoIds: string[] };
export async function conferirComoSePede(perfil: PerfilSessao, produtoId: string | null, f: ComoSePede): Promise<ComoSePedeConferido> {
  const op = await montarOpcoes(perfil);
  const processoIds = processosConferidos(f, op);
  const regra = regraConferida(f, op);
  if (produtoId && f.montagem && f.baseProdutoId === produtoId) throw invalido("O produto não pode ser a base dele mesmo.", "baseProdutoId");
  if (produtoId) await conferirMontadosDaBase(perfil.empresa.id, produtoId, regraDoPedido(regra, f));
  return { f, regra, processoIds };
}

/** Grava (cria ou atualiza) a regra de pedido, os utensílios e os estoques de horário do fabricado, e acerta a situação da ficha. */
export async function gravarComoSePede(tx: TransacaoBanco, perfil: PerfilSessao, produtoId: string, { f, regra, processoIds }: ComoSePedeConferido) {
  const empresaId = perfil.empresa.id;
  // A transação do produto já passou pela versão do produto (a linha fica presa até o fim): a regra segue a versão que está gravada.
  const atual = await obterRegra(empresaId, produtoId, tx);
  if (!atual) await inserirRegra(tx, { empresaId, produtoId, ...regra, atualizadoPor: perfil.usuarioId });
  else if (!(await atualizarRegra(tx, empresaId, produtoId, atual.regra.versao, { ...regra, atualizadoPor: perfil.usuarioId }))) {
    throw conflito("Outra pessoa alterou este produto enquanto você editava. Feche e abra de novo para ver a versão atual.", "PRODUTO_ALTERADO");
  }
  await trocarUtensilios(tx, empresaId, produtoId, regra.equipamentoId ? f.utensilios : []);
  await trocarProcessos(tx, empresaId, produtoId, processoIds);
  await gravarEstoquesDaFicha(tx, empresaId, produtoId, f, regraDoPedido(regra, f));
}

/** RN02 / B5: completa = o Como se pede + ficha técnica ativa; senão, pendente (a "básica" espera a pergunta 5). */
export async function acertarSituacaoDasFichas(tx: TransacaoBanco, empresaId: string) {
  // Desde a Ficha Técnica nova (Bloco C, C2): a ficha técnica mora na tabela (antes da cópia, vale o documento).
  await acertarSituacaoPelasFichasTecnicas(tx, empresaId);
}
