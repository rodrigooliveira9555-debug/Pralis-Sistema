import { z } from "zod";
import type { Resultado } from "./catalogo-preco-base.ts";
import { fatorDaUnidade, numeroBr } from "./pedido-compra.ts";

// MER - Pedidos a Receber (Saídas · Mercadorias › Lançamentos), migração para React, entrega 16 (21/12/2026). As regras de
// dist/compras/servico.js (receberPedido, cancelarPedido) e dominio.js (aplicarRecebimento, unidadesDeRecebimento, SITUACOES_PEDIDO), as
// mesmas, agora no servidor. Os dados continuam no documento do Compras (cicluz-compras-v1 › pedidos, produtos[].saldo e movimentos), no
// formato de sempre: a Cotação (ainda no site antigo) cria os pedidos, e a Produção e o Abastecimento mexem no mesmo saldo (P-105).
// O recebimento conferido é a entrada de estoque da compra: o que entra vai para o saldo com um movimento no extrato.

type Doc = Record<string, unknown>;
const texto = (v: unknown) => (v == null ? "" : String(v));
const lista = (doc: Doc | null | undefined, chave: string): Doc[] =>
  Array.isArray(doc?.[chave]) ? (doc![chave] as unknown[]).filter((x): x is Doc => Boolean(x) && typeof x === "object") : [];
const n = (v: unknown) => (Number.isFinite(Number(v)) ? Number(v) : 0);
const q3 = (v: number) => +v.toFixed(3);

export type StatusPedido = "confirmado" | "recebido_parcial" | "recebido" | "cancelado";
/** Como a tela mostra a situação do pedido (o texto e o tom da etiqueta). */
export const SITUACOES_PEDIDO: Record<StatusPedido, { texto: string; tom: "info" | "atencao" | "positivo" | "negativo" }> = {
  confirmado: { texto: "Comprado", tom: "info" },
  recebido_parcial: { texto: "Recebido parcialmente", tom: "atencao" },
  recebido: { texto: "Recebido", tom: "positivo" },
  cancelado: { texto: "Cancelado", tom: "negativo" },
};
export const ORIGENS: Record<string, string> = { agendamento: "Agendamento", rapida: "Pedido urgente" };
export const aCaminho = (status: string) => status === "confirmado" || status === "recebido_parcial";

/**
 * Unidades em que o item pode ser recebido além da do estoque: as referências de compra marcadas; sem elas, a embalagem do Como se
 * compra; e as conversões de antes (só as que têm fator).
 */
export function unidadesDeRecebimento(produto: Doc | null | undefined): { unidade: string; fator: number }[] {
  if (!produto) return [];
  const refs = Array.isArray(produto["compraNiveis"]) && Array.isArray(produto["compraReferencias"]) ? (produto["compraReferencias"] as unknown[]).map(texto) : [];
  const todas = [...(refs.length ? refs : [texto(produto["embalagem"])]), ...lista(produto, "conversoes").map((c) => texto(c["unidade"]))];
  return [...new Set(todas)]
    .filter((u) => u && u !== produto["unidade"] && fatorDaUnidade(produto, u))
    .map((u) => ({ unidade: u, fator: fatorDaUnidade(produto, u)! }));
}
/** "2 UN/PLT (160 KG)": a quantidade do estoque na forma em que foi pedida; sem forma (ou na do estoque), "160 KG". */
export function textoNaForma(produto: Doc | null | undefined, quantidade: number, forma: string): string {
  const estoque = texto(produto?.["unidade"]);
  const base = numeroBr(quantidade) + (estoque ? " " + estoque : "");
  const f = forma && forma !== estoque ? fatorDaUnidade(produto, forma) : null;
  if (!f) return base;
  return numeroBr(q3(quantidade / f)) + " " + forma + " (" + base + ")";
}

/* ---------- Receber ---------- */
export const entradaDoItemSchema = z.object({
  // Na unidade de estoque (a tela converte da unidade escolhida).
  recebido: z.number().min(0).max(1e9).default(0),
  devolvido: z.number().min(0).max(1e9).default(0),
  motivo: z.string().trim().max(300).default(""),
  // Recebido em outra unidade (P-43): como chegou, para o extrato.
  unidade: z.string().trim().max(40).default(""),
  quantidadeNaUnidade: z.number().min(0).max(1e9).default(0),
});
export const recebimentoSchema = z.object({
  entrada: z.record(z.string().max(120), entradaDoItemSchema),
  observacao: z.string().trim().max(500).default(""),
});
export type EntradaDoItem = z.infer<typeof entradaDoItemSchema>;
type ItemDoPedido = { id: string; produtoId: string; pedida: number; recebida: number; devolvida: number; pendente: number };
type ItemRecebido = ItemDoPedido & { entrou: number; devolveu: number; motivo: string };

/** Recebido + devolvido ≤ o que falta; devolução pede o motivo e fecha o item. Todos os itens com nada a falta: recebido. */
export function aplicarRecebimento(
  status: string,
  itens: readonly ItemDoPedido[],
  entrada: Readonly<Record<string, Partial<EntradaDoItem>>>,
): { erro: string } | { itens: ItemRecebido[]; status: "recebido" | "recebido_parcial" } {
  if (!aCaminho(status)) return { erro: "Só é possível receber pedido comprado ou recebido parcialmente." };
  const novos: ItemRecebido[] = [];
  let algum = false;
  for (const item of itens) {
    const e = entrada[item.id] ?? {};
    const rec = n(e.recebido);
    const dev = n(e.devolvido);
    if (rec < 0 || dev < 0) return { erro: "Quantidades não podem ser negativas." };
    if (rec + dev > item.pendente + 1e-9) return { erro: "Recebido + devolvido passa do que falta em um item." };
    if (dev > 0 && !texto(e.motivo).trim()) return { erro: "Informe o motivo da devolução." };
    if (rec > 0 || dev > 0) algum = true;
    const pendente = dev > 0 ? 0 : q3(item.pendente - rec);
    novos.push({ ...item, recebida: q3(item.recebida + rec), devolvida: q3(item.devolvida + dev), pendente, entrou: rec, devolveu: dev, motivo: texto(e.motivo) });
  }
  if (!algum) return { erro: "Informe ao menos uma quantidade recebida ou devolvida." };
  return { itens: novos, status: novos.every((i) => i.pendente <= 0) ? "recebido" : "recebido_parcial" };
}
const itensDe = (p: Doc): ItemDoPedido[] =>
  lista(p, "itens").map((i) => ({ id: texto(i["id"]), produtoId: texto(i["produtoId"]), pedida: n(i["pedida"]), recebida: n(i["recebida"]), devolvida: n(i["devolvida"]), pendente: n(i["pendente"]) }));

type Ajuda = { agoraIso: string; novoId: (prefixo: string) => string; quem: string };
const erro = <T>(mensagem: string): Resultado<T> => ({ ok: false, erro: mensagem });

/** Recebe (ou devolve) os itens do pedido: o que entrou vai para o saldo com o movimento "recebimento_compra"; o evento fica no histórico. */
export function receberNoDocumento(
  doc: Doc,
  pedidoId: string,
  entrada: Readonly<Record<string, EntradaDoItem>>,
  observacao: string,
  ajuda: Ajuda,
): Resultado<{ status: "recebido" | "recebido_parcial" }> {
  const pedidos = lista(doc, "pedidos");
  const k = pedidos.findIndex((x) => x["id"] === pedidoId);
  if (k < 0) return erro("Pedido não encontrado.");
  const ped = pedidos[k]!;
  const r = aplicarRecebimento(texto(ped["status"]), itensDe(ped), entrada);
  if ("erro" in r) return erro(r.erro);
  const produtos = lista(doc, "produtos").map((p) => ({ ...p }));
  const movimentos = [...lista(doc, "movimentos")];
  const itens = lista(ped, "itens").map((i) => ({ ...i }));
  for (const novo of r.itens) {
    if (novo.entrou > 0) {
      let prod = produtos.find((x) => x["id"] === novo.produtoId);
      // No modo servidor, o documento guarda só o estado da loja: produto sem estado começa do zero (como a contagem faz).
      if (!prod) {
        prod = { id: novo.produtoId, saldo: 0, vendas3m: 0, compras3m: 0, lucro3m: 0 };
        produtos.push(prod);
      }
      const antes = n(prod["saldo"]);
      prod["saldo"] = q3(antes + novo.entrou);
      const e = entrada[novo.id];
      const comoChegou = e && e.unidade ? { unidadeRecebida: e.unidade, quantidadeRecebida: e.quantidadeNaUnidade } : {};
      movimentos.push({
        id: ajuda.novoId("mov"),
        em: ajuda.agoraIso,
        produtoId: novo.produtoId,
        pedidoId,
        tipo: "recebimento_compra",
        entrada: novo.entrou,
        saldoAnterior: antes,
        saldoPosterior: prod["saldo"],
        conferente: ajuda.quem,
        ...comoChegou,
      });
    }
    const item = itens.find((i) => i["id"] === novo.id);
    if (!item) continue;
    Object.assign(item, { recebida: novo.recebida, devolvida: novo.devolvida, pendente: novo.pendente });
    if (novo.devolveu > 0) item["devolucoes"] = [...lista(item, "devolucoes"), { quantidade: novo.devolveu, motivo: novo.motivo, em: ajuda.agoraIso }];
  }
  const novoPedido = { ...ped, itens, status: r.status, eventos: [...lista(ped, "eventos"), { em: ajuda.agoraIso, status: r.status, quem: ajuda.quem, obs: observacao }] };
  const todos = [...pedidos];
  todos[k] = novoPedido;
  return { ok: true, doc: { ...doc, pedidos: todos, produtos, movimentos }, valor: { status: r.status } };
}

/** Cancela o pedido a caminho: sai de "A caminho"; o que já foi recebido continua no estoque. */
export function cancelarNoDocumento(doc: Doc, pedidoId: string, ajuda: Omit<Ajuda, "novoId">): Resultado<{ id: string }> {
  const pedidos = lista(doc, "pedidos");
  const k = pedidos.findIndex((x) => x["id"] === pedidoId);
  if (k < 0 || !aCaminho(texto(pedidos[k]!["status"]))) return erro("Este pedido não pode ser cancelado.");
  const todos = [...pedidos];
  todos[k] = { ...pedidos[k]!, status: "cancelado", eventos: [...lista(pedidos[k], "eventos"), { em: ajuda.agoraIso, status: "cancelado", quem: ajuda.quem, obs: "" }] };
  return { ok: true, doc: { ...doc, pedidos: todos }, valor: { id: pedidoId } };
}

/* ---------- A resposta para a tela ---------- */
export type ItemNaTela = {
  id: string;
  produtoId: string;
  descricao: string;
  unidade: string;
  /** Em reais, como o pedido guardou (só mostra). */
  custo: number;
  pedida: number;
  pedidaNaForma: string;
  recebida: number;
  devolvida: number;
  pendente: number;
  unidades: { unidade: string; fator: number }[];
};
export type PedidoNaTela = {
  id: string;
  numero: number;
  fornecedorId: string;
  fornecedor: string;
  origem: string;
  status: StatusPedido;
  criadoEm: string;
  itens: ItemNaTela[];
  eventos: { em: string; status: string; quem: string; obs: string }[];
};
export type PedidosReceberResposta = { pedidos: PedidoNaTela[]; podeReceber: boolean };

/** Os pedidos do documento, do mais novo para o mais velho, com o que a tela mostra. `produto` traz o cadastro (para as unidades). */
export function pedidosDoDocumento(doc: Doc | null, produto: (id: string) => Doc | undefined): PedidoNaTela[] {
  const fornecedores = new Map(lista(doc, "fornecedores").map((f) => [texto(f["id"]), texto(f["nome"]) || texto(f["nomeFantasia"])]));
  return lista(doc, "pedidos")
    .filter((p) => texto(p["id"]) && texto(p["status"]) in SITUACOES_PEDIDO)
    .sort((a, b) => texto(b["criadoEm"]).localeCompare(texto(a["criadoEm"])))
    .map((p) => ({
      id: texto(p["id"]),
      numero: n(p["numero"]),
      fornecedorId: texto(p["fornecedorId"]),
      fornecedor: fornecedores.get(texto(p["fornecedorId"])) || "",
      origem: ORIGENS[texto(p["origem"])] ?? "Compra",
      status: texto(p["status"]) as StatusPedido,
      criadoEm: texto(p["criadoEm"]),
      itens: lista(p, "itens").map((i) => {
        const cad = produto(texto(i["produtoId"]));
        return {
          id: texto(i["id"]),
          produtoId: texto(i["produtoId"]),
          descricao: texto(cad?.["descricao"]) || "—",
          unidade: texto(cad?.["unidade"]),
          custo: n(i["custo"]),
          pedida: n(i["pedida"]),
          pedidaNaForma: textoNaForma(cad, n(i["pedida"]), texto(i["compraEm"])),
          recebida: n(i["recebida"]),
          devolvida: n(i["devolvida"]),
          pendente: n(i["pendente"]),
          unidades: unidadesDeRecebimento(cad),
        };
      }),
      eventos: lista(p, "eventos").map((e) => ({ em: texto(e["em"]), status: texto(e["status"]), quem: texto(e["quem"]), obs: texto(e["obs"]) })),
    }));
}
