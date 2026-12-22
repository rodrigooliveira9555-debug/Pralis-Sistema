import { z } from "zod";
import { fatorDaReferencia } from "../produto/compra.ts";
import type { Resultado } from "./catalogo-preco-base.ts";

// MER - Pedido de Compra (Saídas · Mercadorias › Lançamentos), migração para React, entrega 15, parte 1 (21/12/2026). As regras de
// dist/compras/servico.js (enviarSolicitacao, abrirRodada) e dominio.js (formas de pedir, teto do estoque máximo, quem pode ser convidado),
// as mesmas, agora no servidor. Os dados continuam no documento do Compras (cicluz-compras-v1 › ocorrencias, solicitacoes, rodadas,
// convites e catalogo), no formato de sempre: a MER - Cotação por Fornecedor e a página do fornecedor (ainda no site antigo) leem e
// gravam a partir deles (P-104). O pedido: o responsável põe a quantidade de cada produto do agendamento (na referência de compra
// escolhida, que vira unidade de estoque) e envia; abre a cotação (rodada) com um convite por fornecedor.

type Doc = Record<string, unknown>;
const texto = (v: unknown) => (v == null ? "" : String(v));
const lista = (doc: Doc | null | undefined, chave: string): Doc[] =>
  Array.isArray(doc?.[chave]) ? (doc![chave] as unknown[]).filter((x): x is Doc => Boolean(x) && typeof x === "object") : [];
const numeroOuNulo = (v: unknown) => (v == null || v === "" || !Number.isFinite(Number(v)) ? null : Number(v));
/** Número como a tela antiga mostrava (até 3 casas, vírgula). */
export const numeroBr = (v: number | null | undefined, casas = 3) => (v == null ? "—" : Number(v).toLocaleString("pt-BR", { maximumFractionDigits: casas }));

/* ---------- Formas de pedir (09/12/2026, Zé: "o pedido escolhe a referência") ---------- */
export type FormaDePedir = { unidade: string; fator: number };
/** Quantas unidades do estoque vale 1 da unidade: 1 na própria unidade; null se a unidade não tem conversão (dominio.js › fatorDaUnidade). */
export function fatorDaUnidade(produto: Doc | null | undefined, unidade: string): number | null {
  if (!produto || !unidade || unidade === produto["unidade"]) return 1;
  if (Array.isArray(produto["compraNiveis"])) {
    const f = fatorDaReferencia(produto, unidade);
    if (f != null && f > 0) return f;
  }
  const q = Number(produto["qtdEmbalagem"]);
  if (unidade === produto["embalagem"] && q > 0 && produto["medidaCompra"] === produto["unidade"]) return q;
  // Conversões de antes (não se cadastram mais): as que já estavam salvas continuam valendo.
  const c = lista(produto, "conversoes").find(
    (x) => x["unidade"] === unidade && Number(x["quantidade"]) > 0 && Number(x["unidadesIndividuais"]) > 0,
  );
  return c ? Number(c["unidadesIndividuais"]) / Number(c["quantidade"]) : null;
}
/** As referências de compra marcadas (ou, no produto de antes, a embalagem) e a própria unidade de estoque, por último. */
export function formasDePedir(produto: Doc | null | undefined): FormaDePedir[] {
  if (!produto) return [];
  const estoque = texto(produto["unidade"]) || "UN";
  const refs =
    Array.isArray(produto["compraNiveis"]) && Array.isArray(produto["compraReferencias"]) && (produto["compraReferencias"] as unknown[]).length
      ? (produto["compraReferencias"] as unknown[]).map(texto)
      : [texto(produto["embalagem"])];
  const outras = [...new Set(refs)]
    .filter((u) => u && u !== estoque && fatorDaUnidade(produto, u))
    .map((u) => ({ unidade: u, fator: fatorDaUnidade(produto, u)! }));
  return [...outras, { unidade: estoque, fator: 1 }];
}
/** A forma que o pedido já traz: a referência principal no formato novo; no produto de antes, a unidade de estoque. */
export function formaPadraoDePedir(produto: Doc | null | undefined): string {
  const formas = formasDePedir(produto);
  const principal = produto && Array.isArray(produto["compraNiveis"]) ? texto(produto["compraPrincipal"]) : "";
  return (formas.find((f) => f.unidade === principal) ?? formas[formas.length - 1] ?? { unidade: "" }).unidade;
}

/* ---------- Fornecedor ---------- */
/** O número do WhatsApp fica cifrado no servidor (0102); o documento só diz se ele tem DDD. Registro ainda não copiado: conta os dígitos. */
export type FornecedorDoPedido = { id: string; nome: string; situacao: string; whatsappValido: boolean };
export function fornecedoresDoDocumento(doc: Doc | null): FornecedorDoPedido[] {
  return lista(doc, "fornecedores")
    .filter((f) => texto(f["id"]))
    .map((f) => ({
      id: texto(f["id"]),
      nome: texto(f["nome"]) || texto(f["nomeFantasia"]) || "Fornecedor sem nome",
      situacao: texto(f["situacao"]) || "ativo",
      whatsappValido: f["whatsappValido"] === true || texto(f["whatsapp"]).replace(/\D/g, "").length >= 10,
    }));
}
/** Só pode receber cotação quem está ativo e tem WhatsApp com DDD (≥ 10 dígitos). '' = pode. */
export function motivoNaoConvidavel(f: Pick<FornecedorDoPedido, "situacao" | "whatsappValido"> | null | undefined): string {
  if (!f) return "Fornecedor não encontrado";
  if (f.situacao !== "ativo") return "Fornecedor inativo";
  if (!f.whatsappValido) return "WhatsApp válido (com DDD)";
  return "";
}
export const podeConvidar = (f: Pick<FornecedorDoPedido, "situacao" | "whatsappValido"> | null | undefined) => motivoNaoConvidavel(f) === "";
/** Fornecedores aprovados no catálogo para o produto (dados.js › fornecedoresDoProduto). */
export function fornecedoresDoProduto(doc: Doc | null, fornecedores: readonly FornecedorDoPedido[], produtoId: string): FornecedorDoPedido[] {
  const porId = new Map(fornecedores.map((f) => [f.id, f]));
  return lista(doc, "catalogo")
    .filter((v) => v["produtoId"] === produtoId && v["status"] === "aprovado")
    .map((v) => porId.get(texto(v["fornecedorId"])))
    .filter((f): f is FornecedorDoPedido => Boolean(f));
}

/* ---------- Teto do estoque máximo (S1: ESTOQUE_MAXIMO_ULTRAPASSADO) ---------- */
export type ItemDoTeto = { produtoId: string; descricao: string; quantidade: number; saldo: number; estoqueMax: number | null };
/** Saldo + pedido ≤ máximo, somando por produto. Produto sem máximo não tem teto. As mensagens de cada pendência. */
export function pendenciasDeTeto(itens: readonly ItemDoTeto[]): string[] {
  const soma = new Map<string, number>();
  itens.forEach((i) => soma.set(i.produtoId, (soma.get(i.produtoId) ?? 0) + Number(i.quantidade || 0)));
  const vistos = new Set<string>();
  const pendencias: string[] = [];
  for (const i of itens) {
    if (vistos.has(i.produtoId)) continue;
    vistos.add(i.produtoId);
    if (i.estoqueMax == null) continue;
    const atual = Number(i.saldo || 0);
    const pedido = soma.get(i.produtoId) ?? 0;
    if (atual + pedido > i.estoqueMax + 1e-9)
      pendencias.push(`${i.descricao || i.produtoId}: pedido de ${numeroBr(pedido)} com saldo ${numeroBr(atual)} passa do máximo ${numeroBr(i.estoqueMax)}`);
  }
  return pendencias;
}

/* ---------- O que a tela manda ---------- */
export const itemDoEnvioSchema = z.object({
  produtoId: z.string().trim().min(1).max(120),
  // Na unidade de estoque (a tela converte da referência escolhida); vazio ou 0 = o produto não vai.
  quantidade: z.number().min(0).max(1e9).nullable().default(null),
  fornecedorId: z.string().max(120).default(""),
  compraEm: z.string().max(40).default(""),
});
export const envioSchema = z.object({ itens: z.array(itemDoEnvioSchema).max(500) });
export type ItemDoEnvio = z.infer<typeof itemDoEnvioSchema>;

/* ---------- Enviar aos fornecedores ---------- */
type Ajuda = { agoraIso: string; agoraMs: number; novoId: (prefixo: string) => string; novoToken: () => string };
const erro = <T>(mensagem: string): Resultado<T> => ({ ok: false, erro: mensagem });
const proximoNumero = (itens: Doc[]) => itens.reduce((m, x) => Math.max(m, Number(x["numero"]) || 0), 0) + 1;
/** O preço-base vigente (sem `ate`), congelado no envio como a referência da cotação. */
export const referenciaDoDocumento = (doc: Doc | null, produtoId: string): number | null => {
  const pb = lista(doc, "precosBase").find((p) => p["produtoId"] === produtoId && !p["ate"]);
  return pb ? numeroOuNulo(pb["valor"]) : null;
};
export type CadastroDoPedido = Doc & { id: string; descricao: string; unidade: string; saldo: number; estoqueMax: number | null };

/**
 * Envia o pedido de uma data da agenda (servico.js › enviarSolicitacao). Recusa como antes: não está mais esperando envio; nenhuma
 * quantidade; passa do máximo; produto fora do agendamento; fornecedor escolhido que não pode ser convidado; produto sem fornecedor.
 * Grava os itens na solicitação, o vínculo escolhido na hora (aprovado), a rodada com a referência congelada e um convite por fornecedor.
 */
export function enviarNoDocumento(
  doc: Doc,
  ocorrenciaId: string,
  itens: readonly ItemDoEnvio[],
  produto: (id: string) => CadastroDoPedido | undefined,
  ajuda: Ajuda,
): Resultado<{ rodadaId: string; numero: number }> {
  const ocorrencias = lista(doc, "ocorrencias");
  const oc = ocorrencias.find((o) => o["id"] === ocorrenciaId);
  if (!oc || oc["situacao"] !== "aguardando_conferencia") return erro("Este pedido não está mais esperando envio.");
  const agenda = lista(doc, "agendas").find((a) => a["id"] === oc["agendaId"]);
  const sol = lista(doc, "solicitacoes").find((s) => s["id"] === oc["solicitacaoId"]);
  if (!agenda || !sol) return erro("Este pedido não está mais esperando envio.");
  const validos = itens.filter((i) => Number(i.quantidade) > 0);
  if (!validos.length) return erro("Ponha a quantidade de ao menos um produto.");
  const teto = pendenciasDeTeto(
    validos.map((i) => {
      const p = produto(i.produtoId);
      return { produtoId: i.produtoId, descricao: p?.descricao ?? "", quantidade: Number(i.quantidade), saldo: p?.saldo ?? 0, estoqueMax: p?.estoqueMax ?? null };
    }),
  );
  if (teto.length) return erro("Quantidade pedida passa do estoque máximo configurado. " + teto.join("; ") + ".");
  if (new Set(validos.map((i) => i.produtoId)).size !== validos.length) return erro("Há produto repetido na lista.");
  const produtoIds = (Array.isArray(agenda["produtoIds"]) ? (agenda["produtoIds"] as unknown[]) : []).map(texto);
  const fornecedores = fornecedoresDoDocumento(doc);
  const porId = new Map(fornecedores.map((f) => [f.id, f]));
  const semFornecedor: string[] = [];
  const porFornecedor = new Map<string, string[]>();
  for (const i of validos) {
    if (!produtoIds.includes(i.produtoId)) return erro("Produto fora do agendamento.");
    const p = produto(i.produtoId);
    let fs = fornecedoresDoProduto(doc, fornecedores, i.produtoId)
      .filter(podeConvidar)
      .map((f) => f.id);
    if (!fs.length && i.fornecedorId) {
      const escolhido = porId.get(i.fornecedorId);
      if (!podeConvidar(escolhido)) return erro("Fornecedor escolhido não pode ser convidado: " + motivoNaoConvidavel(escolhido));
      fs = [i.fornecedorId];
    }
    if (!fs.length) {
      semFornecedor.push(p?.descricao ?? i.produtoId);
      continue;
    }
    fs.forEach((f) => porFornecedor.set(f, [...(porFornecedor.get(f) ?? []), i.produtoId]));
  }
  if (semFornecedor.length) return erro("Escolha o fornecedor de: " + semFornecedor.join(", "));

  // O item: quantidade na unidade de estoque e, quando é uma das formas do produto (e não a própria unidade), em qual foi pedido.
  const itensDaSolicitacao = validos.map((i) => {
    const p = produto(i.produtoId);
    const ok = i.compraEm && p && i.compraEm !== p.unidade && formasDePedir(p).some((f) => f.unidade === i.compraEm);
    return { produtoId: i.produtoId, quantidade: Number(i.quantidade), ...(ok ? { compraEm: i.compraEm } : {}) };
  });
  // Vínculo escolhido na hora entra no catálogo como aprovado.
  const catalogo = lista(doc, "catalogo").map((v) => ({ ...v }));
  for (const i of validos.filter((x) => x.fornecedorId)) {
    const v = catalogo.find((x) => x["fornecedorId"] === i.fornecedorId && x["produtoId"] === i.produtoId);
    if (v) v["status"] = "aprovado";
    else catalogo.push({ id: ajuda.novoId("v"), fornecedorId: i.fornecedorId, produtoId: i.produtoId, origem: "compras", status: "aprovado", precoOfertado: null, criadoEm: ajuda.agoraIso });
  }
  const rodadas = lista(doc, "rodadas");
  const rodadaId = ajuda.novoId("rod");
  const numero = proximoNumero(rodadas);
  const prazoHoras = Number(agenda["prazoHoras"]) || 24;
  const rodada = {
    id: rodadaId,
    numero,
    solicitacaoId: texto(sol["id"]),
    status: "aberta",
    criadaEm: ajuda.agoraIso,
    expiraEm: new Date(ajuda.agoraMs + prazoHoras * 3600000).toISOString(),
    prazoHoras,
    margemPct: Number(agenda["margemPct"]) || 0,
    teto: null,
    recebimentoInicio: texto(agenda["recebimentoInicio"]),
    recebimentoFim: texto(agenda["recebimentoFim"]),
    // Preço-base congelado no envio.
    itens: itensDaSolicitacao.map((i) => ({ ...i, referencia: referenciaDoDocumento(doc, i.produtoId) })),
  };
  const convites = [...porFornecedor].map(([fornecedorId, ids]) => ({
    id: ajuda.novoId("cv"),
    rodadaId,
    fornecedorId,
    token: ajuda.novoToken(),
    status: "aberto",
    whatsapp: "enviado",
    itens: ids,
    resposta: null,
    rascunho: null,
    estados: {},
    contrapropostas: {},
    criadoEm: ajuda.agoraIso,
  }));
  return {
    ok: true,
    doc: {
      ...doc,
      catalogo,
      solicitacoes: lista(doc, "solicitacoes").map((s) => (s["id"] === sol["id"] ? { ...s, itens: itensDaSolicitacao, status: "em_cotacao" } : s)),
      ocorrencias: ocorrencias.map((o) => (o["id"] === ocorrenciaId ? { ...o, situacao: "enviada" } : o)),
      rodadas: [...rodadas, rodada],
      convites: [...lista(doc, "convites"), ...convites],
    },
    valor: { rodadaId, numero },
  };
}

/** O aviso do componente restrito no PGR (DP bloco 13.6; o mesmo texto de dp/pgr.ts › textoDoAlerta). Só avisa: nunca bloqueia. */
export const textoDoRestrito = (produto: string, componentes: readonly { nome: string; motivo: string }[]) =>
  `${produto} contém componente restrito no PGR: ${componentes.map((c) => `${c.nome} (${c.motivo})`).join("; ")}.`;

/* ---------- A resposta para a tela ---------- */
export type ProdutoParaPedir = {
  id: string;
  descricao: string;
  unidade: string;
  saldo: number;
  estoqueMax: number | null;
  bolinhas: ("vende" | "compra" | "lucro")[];
  formas: FormaDePedir[];
  formaPadrao: string;
  /** Os fornecedores que recebem (aprovados no catálogo e convidáveis); vazio = a tela pede para escolher. */
  vaiPara: string[];
  /** Os do catálogo que não podem receber, com o motivo. */
  indisponiveis: { nome: string; motivo: string }[];
};
export type PedidoParaEnviar = {
  ocorrenciaId: string;
  agendaId: string;
  grupoId: string;
  subgrupoId: string;
  data: string;
  hora: string;
  responsavelId: string;
  prazoHoras: number;
  margemPct: number;
  recebimentoInicio: string;
  recebimentoFim: string;
  /** Quantos produtos o agendamento tem (os não liberados ou inativos não aparecem para pedir). */
  totalProdutos: number;
  produtos: ProdutoParaPedir[];
};
export type AgendaSemPendencia = {
  id: string;
  grupoId: string;
  subgrupoId: string;
  produtos: number;
  resumo: string;
  responsavelId: string;
  proxima: { data: string; hora: string } | null;
};
export type ConviteEnviado = { id: string; fornecedorId: string; nome: string; whatsapp: string; itens: number; token: string; situacao: "respondeu" | "cotando" | "enviado" };
export type PedidoCompraResposta = {
  paraEnviar: PedidoParaEnviar[];
  agendados: AgendaSemPendencia[];
  fornecedores: { id: string; nome: string; motivo: string }[];
  podeEnviar: boolean;
};
export type EnvioResposta = { rodadaId: string; numero: number; expiraEm: string; convites: ConviteEnviado[]; linkExterno: boolean };

/** Os convites de uma cotação, para a janela "Enviado aos fornecedores". O WhatsApp vem da tabela cifrada: quem monta a resposta completa. */
export function convitesDaRodada(doc: Doc | null, rodadaId: string): ConviteEnviado[] {
  const porId = new Map(fornecedoresDoDocumento(doc).map((f) => [f.id, f]));
  return lista(doc, "convites")
    .filter((c) => c["rodadaId"] === rodadaId)
    .map((c) => {
      const f = porId.get(texto(c["fornecedorId"]));
      return {
        id: texto(c["id"]),
        fornecedorId: texto(c["fornecedorId"]),
        nome: f?.nome ?? "Fornecedor não encontrado",
        whatsapp: "",
        itens: Array.isArray(c["itens"]) ? (c["itens"] as unknown[]).length : 0,
        token: texto(c["token"]),
        situacao: c["resposta"] ? "respondeu" : c["rascunho"] ? "cotando" : "enviado",
      };
    });
}
