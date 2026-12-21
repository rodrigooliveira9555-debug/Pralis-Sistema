/*
 * Pedidos de Produção: o envio, o pedido extra, o cancelamento, a reposição e o pedido do dia do estoque de horário (P-97, entrega 6, parte 4;
 * 16/12/2026). Era dist/producao/servico.js (planejarItens, criarOrdens, enviarPedido, pedidoExtra, cancelarPedido, abaixoDoMinimo,
 * reporAutomatico, aprovarReposicao, processarEstoquesHorario), escrito no aparelho; agora o servidor faz, com as mesmas contas, linha a
 * linha. Os dados entram pelo Contexto (o servidor o monta das tabelas e do documento do Compras); as funções devolvem os registros
 * novos ou mudados, e quem chama grava (num lote: tudo ou nada). Nada aqui calcula dinheiro.
 */
import * as FR from "../ficha-regras.ts";
import { acoesDaCascata, saldosDosNiveis } from "../estoque-cascata-regras.ts";
import type { CascataDoProduto } from "../estoque-cascata.ts";
import type { RegraDoResumo } from "../ficha.ts";
import type { OrdemProducao, PedidoProducao, ItemPedidoProducao } from "./pedidos.ts";
import * as D from "./producao-dominio.ts";

/** O produto no estado da loja: o cadastro (unidade, mínimo e máximo) e o saldo do Compras. */
export type ProdutoDoContexto = {
  id: string;
  nome: string;
  unidade?: string | null;
  saldo: number;
  estoqueMin?: number | string | null;
  estoqueMax?: number | string | null;
};
export type EmpresaDoContexto = { id: string; nome: string; vinculo: string };
export type LocalDoContexto = { id: string; nome: string; empresaId: string | null; modelo: string; atende: string[]; ativo: boolean };
type FichaMotor = Parameters<typeof D.planoDaFicha>[0] & { id: string; produtoId?: string; ativa?: boolean; padrao?: boolean };
type Bem = Parameters<NonNullable<Parameters<typeof D.planoDaFicha>[2]>>[0] extends string ? never : NonNullable<ReturnType<NonNullable<Parameters<typeof D.planoDaFicha>[2]>>>;

export type Contexto = {
  /** Dia da loja (AAAA-MM-DD) e o instante (ISO) do que é gravado agora; a janela sugerida usa a hora da loja. */
  hoje: string;
  agoraIso: string;
  horaDaLoja: number;
  regras: RegraDoResumo[];
  produtos: ProdutoDoContexto[];
  empresas: EmpresaDoContexto[];
  locais: LocalDoContexto[];
  regrasVinculo: Record<string, string>;
  fichas: FichaMotor[];
  bens: Bem[];
  processos: Parameters<typeof D.motorDeCiclo>[1] extends infer C ? (C extends { processos?: infer P } ? NonNullable<P> : never) : never;
  cascatas: CascataDoProduto[];
  pedidos: PedidoProducao[];
  ordens: OrdemProducao[];
  novoId: (prefixo: string) => string;
};
type Erro = { erro: string };
const erro = (m: string): Erro => ({ erro: m });
const texto = (v: unknown) => String(v == null ? "" : v).trim();

/* ---------- Leituras do contexto ---------- */
const regra = (c: Contexto, id: string) => c.regras.find((r) => r.produtoId === id);
const produto = (c: Contexto, id: string) => c.produtos.find((p) => p.id === id);
export const nomeProduto = (c: Contexto, id: string) => regra(c, id)?.nome || produto(c, id)?.nome || "Produto";
const fichasDo = (c: Contexto, id: string) => c.fichas.filter((f) => f.produtoId === id);
export const fichaPadrao = (c: Contexto, id: string): FichaMotor | null =>
  fichasDo(c, id).find((f) => f.padrao && f.ativa !== false) ?? fichasDo(c, id).find((f) => f.ativa !== false) ?? null;
const bem = (c: Contexto, id: string) => c.bens.find((b) => (b as { id?: string }).id === id) ?? null;
const empresaPorId = (c: Contexto, id: string | null | undefined) => c.empresas.find((e) => e.id === id) ?? null;
const cascataDe = (c: Contexto, id: string) => c.cascatas.find((x) => x.produtoId === id && x.niveis.length >= 2) ?? null;
const saldo = (c: Contexto, id: string) => Number(produto(c, id)?.saldo) || 0;

/* ---------- O que a Ficha do Produto diz ---------- */
/** D1: a base trabalha com estoque (o Como se pede diz "estoque", ou, sem resposta, tem cascata) ou é produzida direto. */
export const baseComEstoque = (c: Contexto, id: string) => {
  const r = regra(c, id);
  return Boolean(r && r.papel === "base" && r.modelo !== "direto" && (r.modelo === "estoque" || cascataDe(c, id)));
};
/** '' se o produto pode ser pedido à produção À MÃO; senão, o motivo (sem o Como se pede: RN01; produto base). */
export function motivoSemPedido(c: Contexto, id: string): string {
  const r = regra(c, id);
  const m = D.motivoSemPedido(nomeProduto(c, id), r ?? null);
  if (m) return m;
  if (r?.papel === "base")
    return (
      nomeProduto(c, id) +
      " é produto base: não é pedido à produção; " +
      (baseComEstoque(c, id) ? "a produção o repõe pelo estoque." : "a ordem dele sai junto com o pedido dos produtos que o usam.")
    );
  return "";
}
/** B7: a ordem que o sistema gera sozinho só sai com a ficha completa. */
export const motivoSemOrdemAutomatica = (c: Contexto, id: string) =>
  motivoSemPedido(c, id) || FR.motivoSemOrdemAutomatica(nomeProduto(c, id), (regra(c, id) ?? null) as Parameters<typeof FR.motivoSemOrdemAutomatica>[1]);
export const avisoFichaIncompleta = (c: Contexto, id: string) =>
  FR.avisoFichaIncompleta(nomeProduto(c, id), (regra(c, id) ?? null) as Parameters<typeof FR.avisoFichaIncompleta>[1]);
const comEstoquePadrao = (c: Contexto, id: string) => D.comEstoqueDaRegra(regra(c, id));
const modeloDe = (c: Contexto, id: string, unidadeId: string) => D.modeloDaUnidade(regra(c, id)?.producao ?? null, unidadeId, comEstoquePadrao(c, id));

/* ---------- Estoque livre ---------- */
const ABERTOS = ["enviado", "pronto"];
/** Saldo do Compras menos o que pedidos em andamento já reservaram (e a massa base feita para um pedido, até as outras ordens a consumirem). */
export function reservado(c: Contexto, produtoId: string, excetoPedidoId?: string): number {
  const doPedido = c.pedidos
    .filter((p) => ABERTOS.includes(p.status) && p.id !== excetoPedidoId)
    .reduce((s, p) => s + p.itens.filter((i) => i.produtoId === produtoId).reduce((t, i) => t + (i.doEstoque || 0) + Math.min(i.entrouEstoque || 0, i.produzir || 0), 0), 0);
  const daMassa = c.ordens
    .filter(
      (o) =>
        o.origem === "massa_base" &&
        o.produtoId === produtoId &&
        o.estoqueLancado &&
        o.status !== "cancelada" &&
        o.pedidoId !== excetoPedidoId &&
        c.ordens.some((x) => x.pedidoId === o.pedidoId && x.origem !== "massa_base" && x.status !== "cancelada" && !x.estoqueLancado)
    )
    .reduce((s, o) => s + o.quantidade, 0);
  return D.arred(doPedido + daMassa);
}
export const estoqueLivre = (c: Contexto, produtoId: string, excetoPedidoId?: string) => D.arred(saldo(c, produtoId) - reservado(c, produtoId, excetoPedidoId));

/** Unidade do pedido (P-71 F4): obrigatória só quando há empresas cadastradas; tem de existir. */
export function validarUnidade(c: Contexto, unidadeId: string): string {
  if (!c.empresas.length) return "";
  if (!unidadeId) return "Escolha a unidade que pede.";
  return c.empresas.some((e) => e.id === unidadeId) ? "" : "A unidade escolhida não existe mais em Configurações › Empresa.";
}

/* ---------- Motor de ciclo (só informação) ---------- */
export const motorDosItens = (c: Contexto, itens: { produtoId: string; quantidade: number }[]) =>
  D.motorDeCiclo(itens, {
    ficha: (id) => fichaPadrao(c, id),
    regra: (id) => regra(c, id),
    bem: (id) => bem(c, id),
    nome: (id) => nomeProduto(c, id),
    processos: c.processos
  });
/** Prévia do motor igual ao envio: o que vai ser produzido (o total menos o que sai do estoque livre, pelo modelo da unidade). */
export function previaDoMotor(c: Contexto, itens: { produtoId: string; quantidade: number | null }[], { unidadeId = "", pedidoId }: { unidadeId?: string; pedidoId?: string } = {}) {
  const aProduzir = itens
    .filter((i): i is { produtoId: string; quantidade: number } => Number(i.quantidade) > 0 && !motivoSemPedido(c, i.produtoId))
    .map((i) => {
      const { produzir } = modeloDe(c, i.produtoId, unidadeId).comEstoque
        ? D.aProduzir(i.quantidade, estoqueLivre(c, i.produtoId, pedidoId), regra(c, i.produtoId) ?? null)
        : { produzir: i.quantidade };
      return produzir > 0 ? { produtoId: i.produtoId, quantidade: produzir } : null;
    })
    .filter((x): x is { produtoId: string; quantidade: number } => x != null);
  return motorDosItens(c, aProduzir);
}

/* ---------- Planejar e criar as ordens ---------- */
type Plano = { itens: ItemPedidoProducao[]; motor: { nome: string; massaBaseId: string; kg: number; kgConhecido: boolean; batidas: number | null; abaixoDoMinimo: boolean }[] };
/**
 * Valida e planeja: com estoque, sai do livre e só o que falta vira ordem (decisão do Zé, 05/11). O modelo vale por unidade, a cozinha do
 * produto precisa atender a unidade e cada item guarda a regra entre as partes. O pedido manual segue com a ficha incompleta (B7); a ordem
 * ainda precisa da ficha técnica (é dela que saem as etapas). O motor de ciclo só informa.
 */
export function planejarItens(c: Contexto, itens: { produtoId: string; quantidade: number }[], pedidoId: string | undefined, { unidadeId = "" }: { unidadeId?: string } = {}): Plano | Erro {
  if (!itens.length) return erro("Ponha a quantidade de ao menos um produto.");
  const mu = validarUnidade(c, unidadeId);
  if (mu) return erro(mu);
  const plano: ItemPedidoProducao[] = [];
  for (const i of itens) {
    const motivo = motivoSemPedido(c, i.produtoId);
    if (motivo) return erro(motivo);
    const r = regra(c, i.produtoId);
    // P-76: a loja pede pela regra dela (no "pede ao estoque", de N em N); o que falta produzir segue a regra da Ficha (aProduzir).
    const m = D.validarQuantidade(i.quantidade, r ? D.regraDaLoja(r) : null);
    if (m) return erro(nomeProduto(c, i.produtoId) + ": " + m);
    const conf = r?.producao ?? null;
    const modelo = modeloDe(c, i.produtoId, unidadeId);
    const lp = conf?.localProducaoId ? (c.locais.find((l) => l.id === conf.localProducaoId) ?? null) : null;
    if (!D.cozinhaAtende(lp, unidadeId))
      return erro(nomeProduto(c, i.produtoId) + ": a cozinha " + String(lp?.nome) + " não atende a unidade " + String(empresaPorId(c, unidadeId)?.nome ?? "") + " (MER - Locais de Produção).");
    const { doEstoque, produzir } = modelo.comEstoque ? D.aProduzir(i.quantidade, estoqueLivre(c, i.produtoId, pedidoId), r ?? null) : { doEstoque: 0, produzir: i.quantidade };
    if (produzir > 0 && !fichaPadrao(c, i.produtoId))
      return erro(nomeProduto(c, i.produtoId) + " ainda não tem ficha técnica. Cadastre na Ficha do Produto (MER - Produtos › o produto › Ficha › Ficha técnica).");
    const tratamento = lp ? D.tratamentoEntre(empresaPorId(c, lp.empresaId), empresaPorId(c, unidadeId), c.regrasVinculo) : "";
    plano.push({
      produtoId: i.produtoId,
      quantidade: i.quantidade,
      doEstoque,
      produzir,
      comEstoque: modelo.comEstoque,
      conferencia: modelo.conferencia as ItemPedidoProducao["conferencia"],
      localProducaoId: lp ? lp.id : "",
      tratamento: tratamento as ItemPedidoProducao["tratamento"]
    });
  }
  const motor = motorDosItens(c, plano.filter((x) => (x.produzir ?? 0) > 0).map((x) => ({ produtoId: x.produtoId, quantidade: x.produzir ?? 0 })));
  return {
    itens: plano,
    motor: motor.grupos.map((g) => ({ nome: g.nome, massaBaseId: g.massaBaseId, kg: g.kg, kgConhecido: g.kgConhecido, batidas: g.batidas, abaixoDoMinimo: g.abaixoDoMinimo }))
  };
}

const proximoNumero = (lista: { numero: number }[]) => lista.reduce((m, x) => Math.max(m, x.numero || 0), 0) + 1;
type NovaOrdem = {
  pedidoId?: string | null;
  origem: OrdemProducao["origem"];
  produtoId: string;
  quantidade: number;
  dataEntrega: string;
  janelaDe: string;
  janelaAte: string;
  aprovadoPor?: string | null;
  localProducaoId?: string;
  unidadeId?: string;
  tratamento?: string;
};
/** A ordem com a cópia do plano da ficha padrão no momento do envio (editar a ficha depois não mexe em produção em andamento). */
export function montarOrdem(c: Contexto, o: NovaOrdem, numerosUsados: { numero: number }[]): OrdemProducao {
  const f = fichaPadrao(c, o.produtoId);
  if (!f) throw new Error("ficha padrão de " + o.produtoId);
  const plano = D.planoDaFicha(f, o.quantidade, (id) => bem(c, id), { formato: D.formatoDaRegra(regra(c, o.produtoId)), bens: c.bens });
  return {
    id: c.novoId("op"),
    numero: proximoNumero([...c.ordens, ...numerosUsados]),
    pedidoId: o.pedidoId || null,
    origem: o.origem,
    aprovadoPor: o.aprovadoPor || null,
    produtoId: o.produtoId,
    fichaId: f.id,
    quantidade: o.quantidade,
    dataEntrega: o.dataEntrega,
    janelaDe: o.janelaDe,
    janelaAte: o.janelaAte,
    status: "ativa",
    // Cozinha, unidade que pediu e a regra entre as partes (P-71 F4).
    localProducaoId: o.localProducaoId || regra(c, o.produtoId)?.producao?.localProducaoId || "",
    unidadeId: o.unidadeId || "",
    tratamento: (o.tratamento || "") as OrdemProducao["tratamento"],
    etapas: plano.etapas.map((e) => {
      const x = e as typeof e & { id?: string; processo?: string; parte?: string; localId?: string; instrucao?: string };
      return {
        etapaId: x.id ?? null,
        numero: e.numero,
        processo: x.processo ?? "",
        parte: x.parte || "",
        localId: x.localId || "",
        instrucao: x.instrucao || "",
        ingredientes: e.ingredientes,
        kg: e.kg,
        lotes: e.lotes,
        tempo: e.tempo,
        tempoEquipe: e.tempoEquipe,
        recursos: e.recursos.map((r) => ({
          patrimonioId: r.patrimonioId || "",
          cargosAptos: Array.isArray((r as Record<string, unknown>)["cargosAptos"]) ? (r as Record<string, unknown>)["cargosAptos"] : [],
          nivel: ((r as Record<string, unknown>)["nivel"] as string) || "",
          acompanhamento: r.acompanhamento,
          lotes: r.lotes,
          tempo: r.tempo,
          // Demanda de 21/12, entrega 5: o passo a passo da sub-etapa, como estava na ficha no envio (o Mapa mostra a quem executa).
          ...(typeof (r as Record<string, unknown>)["passo"] === "string" ? { passo: (r as Record<string, unknown>)["passo"] as string } : {})
        })),
        inicio: null,
        fim: null,
        responsavelId: null
      };
    }),
    criadaEm: c.agoraIso
  };
}
/**
 * Massa base junto com o pedido (P-71 (i); P-72 resposta 1): o pedido que produz produtos com essa massa base gera antes a ordem dela, na
 * quantidade somada pelo motor. Só com a ficha do base completa, unidade KG ou G, e a base que não trabalha com estoque.
 */
function ordensDaMassa(c: Contexto, p: PedidoProducao, novas: OrdemProducao[]) {
  for (const g of (p.motor ?? []) as Plano["motor"]) {
    if (!g.massaBaseId || !(g.kg > 0) || g.kgConhecido === false) continue;
    if (baseComEstoque(c, g.massaBaseId)) continue;
    const r = regra(c, g.massaBaseId);
    const prod = produto(c, g.massaBaseId);
    const temFicha = fichasDo(c, g.massaBaseId).some((x) => x.ativa !== false);
    const unidade = String(prod?.unidade || (r && String(r.unidade) === "kg" ? "KG" : "")).toUpperCase();
    if (!r || r.papel !== "base" || FR.motivoSemOrdemAutomatica(nomeProduto(c, g.massaBaseId), r as Parameters<typeof FR.motivoSemOrdemAutomatica>[1]) || !prod || !temFicha || !["KG", "G"].includes(unidade)) continue;
    const quantidade = D.arred(unidade === "G" ? g.kg * 1000 : g.kg, 3);
    novas.push(montarOrdem(c, { pedidoId: p.id, origem: "massa_base", produtoId: g.massaBaseId, quantidade, dataEntrega: p.dataEntrega, janelaDe: p.janelaDe, janelaAte: p.janelaAte, unidadeId: p.unidadeId ?? "" }, novas));
  }
}
/** As ordens do pedido enviado; tudo saiu do estoque: o pedido já fica pronto para abastecer. */
function criarOrdens(c: Contexto, p: PedidoProducao): OrdemProducao[] {
  const novas: OrdemProducao[] = [];
  ordensDaMassa(c, p, novas);
  for (const i of p.itens)
    if ((i.produzir ?? 0) > 0)
      novas.push(
        montarOrdem(
          c,
          { pedidoId: p.id, origem: "pedido", produtoId: i.produtoId, quantidade: i.produzir ?? 0, dataEntrega: p.dataEntrega, janelaDe: p.janelaDe, janelaAte: p.janelaAte, localProducaoId: i.localProducaoId ?? "", unidadeId: p.unidadeId ?? "", tratamento: i.tratamento ?? "" },
          novas
        )
      );
  if (!novas.length) {
    p.status = "pronto";
    p.eventos = [...(p.eventos ?? []), { tipo: "pronto", em: c.agoraIso, obs: "atendido pelo estoque" }];
  }
  return novas;
}

export type Resultado = { pedidos: PedidoProducao[]; ordens: OrdemProducao[] };
const somenteComQuantidade = (itens: { produtoId: string; quantidade: number | null }[]) =>
  itens.filter((i): i is { produtoId: string; quantidade: number } => i.quantidade != null && Number(i.quantidade) !== 0).map((i) => ({ produtoId: i.produtoId, quantidade: Number(i.quantidade) }));

/** A loja envia o pedido "para fazer": as quantidades viram ordens de produção. */
export function enviarPedido(c: Contexto, pedidoId: string, itens: { produtoId: string; quantidade: number | null }[], responsavelId: string, unidadeId?: string): Resultado | Erro {
  const atual = c.pedidos.find((x) => x.id === pedidoId);
  if (!atual || atual.status !== "rascunho") return erro("Este pedido já foi enviado ou não existe mais.");
  const unidade = unidadeId !== undefined ? texto(unidadeId) : atual.unidadeId || "";
  const plano = planejarItens(c, somenteComQuantidade(itens), pedidoId, { unidadeId: unidade });
  if ("erro" in plano) return plano;
  const p: PedidoProducao = {
    ...atual,
    itens: plano.itens,
    unidadeId: unidade,
    motor: plano.motor,
    status: "enviado",
    enviadoEm: c.agoraIso,
    eventos: [...(atual.eventos ?? []), { tipo: "enviado", em: c.agoraIso, por: responsavelId || atual.responsavelId }]
  };
  return { pedidos: [p], ordens: criarOrdens(c, p) };
}

/** Pedido extra (pelo celular, durante o dia): já vai enviado. */
export function pedidoExtra(
  c: Contexto,
  e: { dataEntrega: string; janelaDe: string; janelaAte: string; itens: { produtoId: string; quantidade: number | null }[]; responsavelId: string; observacao?: string; unidadeId?: string }
): Resultado | Erro {
  if (!e.dataEntrega) return erro("Informe o dia.");
  if (!e.janelaDe || !e.janelaAte || e.janelaAte <= e.janelaDe) return erro("Informe a janela de demanda (de … até …).");
  if (!e.responsavelId) return erro("Escolha quem está pedindo.");
  const plano = planejarItens(c, somenteComQuantidade(e.itens), undefined, { unidadeId: texto(e.unidadeId) });
  if ("erro" in plano) return plano;
  const p: PedidoProducao = {
    id: c.novoId("pp"),
    numero: proximoNumero(c.pedidos),
    origem: "extra",
    status: "enviado",
    dataEntrega: e.dataEntrega,
    janelaDe: e.janelaDe,
    janelaAte: e.janelaAte,
    responsavelId: e.responsavelId,
    unidadeId: texto(e.unidadeId),
    observacao: texto(e.observacao),
    itens: plano.itens,
    motor: plano.motor,
    criadoEm: c.agoraIso,
    enviadoEm: c.agoraIso,
    eventos: [{ tipo: "enviado", em: c.agoraIso, por: e.responsavelId }]
  };
  return { pedidos: [p], ordens: criarOrdens(c, p) };
}

/** Cancelar: só o pedido que ainda não ficou pronto e cujas ordens ainda não começaram. */
export function cancelarPedido(c: Contexto, pedidoId: string): Resultado | Erro {
  const p = c.pedidos.find((x) => x.id === pedidoId);
  if (!p || !["rascunho", "enviado"].includes(p.status)) return erro("Só dá para cancelar pedido que ainda não ficou pronto.");
  const ordens = c.ordens.filter((o) => o.pedidoId === pedidoId);
  if (ordens.some((o) => D.situacaoOrdem(o) !== "aguardando")) return erro("A produção já começou este pedido. Fale com a produção antes de cancelar.");
  return {
    pedidos: [{ ...p, status: "cancelado", eventos: [...(p.eventos ?? []), { tipo: "cancelado", em: c.agoraIso }] }],
    ordens: ordens.map((o) => ({ ...o, status: "cancelada" as const }))
  };
}

/* ---------- Reposição (P-76, resposta 9: automático, semiautomático ou manual, pela Ficha) ---------- */
export const emReposicao = (c: Contexto, produtoId: string) =>
  c.ordens.filter((o) => o.origem === "reposicao" && o.produtoId === produtoId && o.status !== "cancelada" && !o.estoqueLancado).reduce((s, o) => s + o.quantidade, 0);
/** Saldo de cada nível e o que a cascata pede agora; null sem cascata. */
export function estadoCascata(c: Contexto, produtoId: string, agora: Date) {
  const cas = cascataDe(c, produtoId);
  if (!cas) return null;
  const saldos = saldosDosNiveis(cas.niveis, cas.brutos, saldo(c, produtoId), agora);
  return { ...cas, saldos, acoes: acoesDaCascata(cas.niveis, saldos, { emProducao: emReposicao(c, produtoId) }) };
}
/** As transferências que a cascata pede agora (a tela MER - Estoque em Cascata registra a feita). */
export function transferenciasPedidas(c: Contexto, agora: Date) {
  return c.cascatas
    .map((x) => estadoCascata(c, x.produtoId, agora))
    .filter((e): e is NonNullable<typeof e> => e != null)
    .flatMap((e) =>
      e.acoes.transferencias
        .filter((t) => t.quantidade > 0)
        .map((t) => ({ ...t, produtoId: e.produtoId, unidade: e.unidade, de: e.niveis.find((n) => n.id === t.deNivelId)?.nome ?? "", para: e.niveis.find((n) => n.id === t.paraNivelId)?.nome ?? "" }))
    );
}
export type SugestaoReposicao = { produtoId: string; saldo: number; livre: number; minimo: number | null; maximo: number | null; quantidade: number; setor: string; nivel?: string };
const numOuNulo = (v: unknown) => (v == null || v === "" ? null : Number(v));
/**
 * Produtos com estoque abaixo do mínimo, contando o livre e o que já está em reposição, no modo pedido. Só com a ficha completa (é ordem
 * automática). A base com estoque em cascata entra pelo nível 1; sem cascata, pelo mínimo e máximo do cadastro, como o produto final.
 */
export function abaixoDoMinimo(c: Contexto, modo: "aval" | "automatica", agora: Date): SugestaoReposicao[] {
  const finais = c.regras
    .filter((r) => r.papel !== "base" && D.comEstoqueDaRegra(r) && D.reposicaoDoModo(r) === modo && !motivoSemOrdemAutomatica(c, r.produtoId))
    .map((r) => ({ r, p: produto(c, r.produtoId) }))
    .filter((x): x is { r: RegraDoResumo; p: ProdutoDoContexto } => Boolean(x.p && x.p.estoqueMin != null && x.p.estoqueMin !== ""))
    .map(({ r, p }) => {
      const livre = D.arred(estoqueLivre(c, p.id) + emReposicao(c, p.id));
      return { produtoId: p.id, saldo: saldo(c, p.id), livre, minimo: Number(p.estoqueMin), maximo: numOuNulo(p.estoqueMax), quantidade: D.sugestaoReposicao(livre, r, p), setor: r.setorResponsavelNome || "" };
    });
  const semAuto = (r: RegraDoResumo) =>
    !D.motivoSemPedido(nomeProduto(c, r.produtoId), r) && !FR.motivoSemOrdemAutomatica(nomeProduto(c, r.produtoId), r as Parameters<typeof FR.motivoSemOrdemAutomatica>[1]);
  const basesSimples = c.regras
    .filter((r) => r.papel === "base" && r.modelo === "estoque" && !cascataDe(c, r.produtoId) && D.reposicaoDoModo(r) === modo && semAuto(r))
    .map((r) => ({ r, p: produto(c, r.produtoId) }))
    .filter((x): x is { r: RegraDoResumo; p: ProdutoDoContexto } => Boolean(x.p && x.p.estoqueMin != null && x.p.estoqueMin !== ""))
    .map(({ r, p }) => {
      const livre = D.arred(estoqueLivre(c, p.id) + emReposicao(c, p.id));
      return { produtoId: p.id, saldo: saldo(c, p.id), livre, minimo: Number(p.estoqueMin), maximo: numOuNulo(p.estoqueMax), quantidade: D.sugestaoReposicao(livre, r, p), setor: r.setorResponsavelNome || "" };
    });
  const bases = c.regras
    .filter((r) => r.papel === "base" && r.modelo !== "direto" && D.reposicaoDoModo(r) === modo && cascataDe(c, r.produtoId) && semAuto(r))
    .map((r): SugestaoReposicao | null => {
      const e = estadoCascata(c, r.produtoId, agora);
      if (!e || !e.acoes.producao) return null;
      const n1 = e.niveis[0];
      const s1 = e.saldos[0];
      if (!n1 || !s1) return null;
      return {
        produtoId: r.produtoId,
        saldo: s1.saldo,
        livre: D.arred(s1.saldo + emReposicao(c, r.produtoId)),
        minimo: n1.minimo,
        maximo: n1.maximo,
        quantidade: D.arred(FR.arredondarAoPedido(e.acoes.producao.quantidade, r)),
        setor: r.setorResponsavelNome || "",
        nivel: n1.nome
      };
    })
    .filter((x): x is SugestaoReposicao => x != null);
  return [...finais, ...basesSimples, ...bases].filter((x) => x.quantidade > 0);
}
/** Automático: abaixo do mínimo, a ordem de reposição sai sozinha, para hoje, na janela sugerida (daqui a 1 hora, por 3 horas). */
export function reposicaoAutomatica(c: Contexto, agora: Date): OrdemProducao[] {
  const lista = abaixoDoMinimo(c, "automatica", agora).filter((x) => fichaPadrao(c, x.produtoId));
  // A janela sugerida conta pela hora da loja (o servidor roda em UTC): uma data qualquer com essa hora no relógio de quem calcula.
  const j = D.janelaSugerida(new Date(2000, 0, 1, c.horaDaLoja), 3);
  const novas: OrdemProducao[] = [];
  for (const x of lista)
    novas.push(montarOrdem(c, { origem: "reposicao", produtoId: x.produtoId, quantidade: x.quantidade, dataEntrega: c.hoje, janelaDe: j.de, janelaAte: j.ate, aprovadoPor: "automatico" }, novas));
  return novas;
}
/** Semiautomático: o responsável dá o aval e a ordem de reposição sai. */
export function aprovarReposicao(
  c: Contexto,
  e: { produtoId: string; quantidade: number; dataEntrega: string; janelaDe: string; janelaAte: string; responsavelId: string }
): OrdemProducao | Erro {
  const r = regra(c, e.produtoId);
  const motivo = baseComEstoque(c, e.produtoId) ? D.motivoSemPedido(nomeProduto(c, e.produtoId), r ?? null) : motivoSemPedido(c, e.produtoId);
  if (motivo) return erro(motivo);
  if (!comEstoquePadrao(c, e.produtoId)) return erro("Este produto não trabalha com estoque (Ficha do Produto: modelo de pedido).");
  const m = D.validarQuantidade(e.quantidade, r ?? null);
  if (m) return erro(m);
  if (!fichaPadrao(c, e.produtoId)) return erro(nomeProduto(c, e.produtoId) + " ainda não tem ficha técnica.");
  if (!e.dataEntrega) return erro("Informe o dia.");
  if (!e.janelaDe || !e.janelaAte || e.janelaAte <= e.janelaDe) return erro("Informe até quando precisa ficar pronto (de … até …).");
  if (!e.responsavelId) return erro("Escolha quem aprovou.");
  return montarOrdem(c, { origem: "reposicao", produtoId: e.produtoId, quantidade: e.quantidade, dataEntrega: e.dataEntrega, janelaDe: e.janelaDe, janelaAte: e.janelaAte, aprovadoPor: e.responsavelId }, []);
}

/* ---------- Estoque de horário: o pedido do dia (P-76, itens 1 a 3 da P-74) ---------- */
const hm = (h: string | null | undefined) => String(h ?? "").slice(0, 5);
/**
 * Um pedido por estoque de horário e dia, para a janela do estoque, com os produtos da Ficha. Automático (pedido fixo diário): vai direto
 * para a produção, com a quantidade fixa; se não puder sair sozinho, fica "para fazer" com o motivo. Manual: fica "para fazer", com a
 * quantidade fixa já posta, para o responsável pedir até o horário limite (depois dele a tela avisa, não trava).
 */
export function pedidosDoEstoqueHorario(c: Contexto): Resultado {
  const porEstoque = new Map<string, { e: RegraDoResumo["estoquesHorario"][number]; itens: { produtoId: string; quantidade: number | null; horarioLimite: string }[] }>();
  for (const r of c.regras) {
    if (r.papel === "base" || r.modelo !== "estoque_horario" || motivoSemPedido(c, r.produtoId)) continue;
    for (const e of r.estoquesHorario || []) {
      if (e.ativo === false) continue;
      const g = porEstoque.get(e.estoqueId) || { e, itens: [] };
      g.itens.push({ produtoId: r.produtoId, quantidade: e.quantidadePadrao != null ? e.quantidadePadrao : null, horarioLimite: hm(e.horarioLimite) });
      porEstoque.set(e.estoqueId, g);
    }
  }
  const unidadeId = c.empresas.length === 1 ? (c.empresas[0]?.id ?? "") : "";
  const saida: Resultado = { pedidos: [], ordens: [] };
  for (const { e, itens } of porEstoque.values()) {
    if (c.pedidos.some((x) => x.origem === "estoque_horario" && x.estoqueHorarioId === e.estoqueId && x.dataEntrega === c.hoje)) continue;
    const limite = itens.map((i) => i.horarioLimite).filter(Boolean).sort()[0] || "";
    const comum = {
      origem: "estoque_horario" as const,
      estoqueHorarioId: e.estoqueId,
      estoqueHorarioNome: e.nome,
      horarioLimite: limite,
      dataEntrega: c.hoje,
      janelaDe: hm(e.janelaInicio),
      janelaAte: hm(e.janelaFim),
      unidadeId
    };
    // B7: o pedido fixo é ordem automática: com a ficha de algum produto incompleta, fica "para fazer" com o motivo.
    const semAutomatica = e.forma === "automatico" ? itens.map((i) => motivoSemOrdemAutomatica(c, i.produtoId)).find(Boolean) : "";
    const plano =
      e.forma === "automatico"
        ? semAutomatica
          ? erro(semAutomatica)
          : planejarItens(c, itens.filter((i): i is typeof i & { quantidade: number } => (i.quantidade ?? 0) > 0).map((i) => ({ produtoId: i.produtoId, quantidade: i.quantidade })), undefined, { unidadeId })
        : null;
    const base = { id: c.novoId("pp"), numero: proximoNumero([...c.pedidos, ...saida.pedidos]), ...comum, criadoEm: c.agoraIso };
    if (plano && !("erro" in plano)) {
      const p: PedidoProducao = { ...base, status: "enviado", responsavelId: "automatico", itens: plano.itens, motor: plano.motor, enviadoEm: c.agoraIso, eventos: [{ tipo: "enviado", em: c.agoraIso, por: "automatico" }] };
      saida.pedidos.push(p);
      saida.ordens.push(...criarOrdens({ ...c, ordens: [...c.ordens, ...saida.ordens] }, p));
    } else {
      saida.pedidos.push({
        ...base,
        status: "rascunho",
        responsavelId: "",
        observacao: plano && "erro" in plano ? "O pedido automático não saiu sozinho: " + plano.erro : "",
        itens: itens.map((i) => ({ produtoId: i.produtoId, quantidade: i.quantidade })),
        eventos: []
      });
    }
  }
  return saida;
}

/* ---------- Textos da tela (os mesmos da tela antiga, dist/producao/telas-pedidos.js) ---------- */
const numeroBR = (v: number) => v.toLocaleString("pt-BR", { maximumFractionDigits: 3 });
/** A quantidade do pedido está na unidade do Como se pede (un ou kg); a do cadastro de produtos só vale sem ele. */
export const unidadeDoPedido = (c: Contexto, id: string) => {
  const r = regra(c, id);
  if (r?.unidade) return String(r.unidade);
  const p = produto(c, id);
  return p?.unidade ? p.unidade.toLowerCase() : "un";
};
const nomeBem = (c: Contexto, id: string) => String((bem(c, id) as { nome?: string } | null)?.nome ?? "Utensílio");
/** Como se pede, pela regra da Ficha: "De 18 em 18 un · máximo 216 · ASSADEIRA". */
function textoDaRegra(c: Contexto, id: string, r: RegraDoResumo): string {
  const passo = FR.passoDaRegra(r);
  const un = unidadeDoPedido(c, id);
  const partes = [passo ? "De " + numeroBR(passo) + " em " + numeroBR(passo) + " " + un : r.minimo != null ? "Mínimo " + numeroBR(r.minimo) + " " + un : "Quantidade livre"];
  if (r.maximo != null) partes.push("máximo " + numeroBR(r.maximo));
  if (r.utensilioPadraoId) partes.push(nomeBem(c, r.utensilioPadraoId));
  return partes.join(" · ");
}
/** O pedido da loja (padrão) e o da produção (na reposição). No "pede ao estoque" (P-76), as duas regras. */
export function textoRegra(c: Contexto, id: string, daProducao = false): string {
  const r = regra(c, id);
  if (!r) return "Sem o Como se pede (cadastro do produto)";
  if (daProducao || r.modelo !== "estoque") return textoDaRegra(c, id, r);
  const loja = D.regraDaLoja(r) ?? r;
  return "Loja: de " + numeroBR(Number(loja.minimo)) + " em " + numeroBR(Number(loja.minimo)) + " " + unidadeDoPedido(c, id) + " do estoque · produção: " + textoDaRegra(c, id, r);
}
/** Ciclos (RN06/RN07) ou horas no contínuo, só como informação: "Isso equivale a 1,5 ciclos." */
export function textoCiclosDe(r: RegraDoResumo | undefined, q: number): string {
  if (!r || !(q > 0)) return "";
  const ciclos = FR.ciclosDoPedido(q, Number(r.porUtensilio), Number(r.utensiliosPorCiclo));
  if (ciclos != null) return FR.textoCiclos(ciclos);
  const horas = FR.horasDoPedido(q, Number(r.capacidadeHora));
  return horas != null ? "Isso equivale a " + numeroBR(Math.round(horas * 100) / 100) + (Math.round(horas * 100) === 100 ? " hora de produção." : " horas de produção.") : "";
}