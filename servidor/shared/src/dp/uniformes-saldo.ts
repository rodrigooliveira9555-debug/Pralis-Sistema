// Regras do estoque de uniformes (DP bloco 07a). Fonte única: o servidor confere com elas antes de gravar e o site usa a cópia gerada
// dist/dp/uniformes-saldo-regras.js (window.CicluzUniformStock), que substitui o antigo dist/uniforms-stock.js com as mesmas funções.
// Funções puras sobre { movements, purchases, stock }, no formato das telas (tipos ENTREGUE/VENDIDO/DEVOLVIDO/DESCARTADO, status
// ATIVO/CORRIGIDO/CANCELADO). A fórmula do saldo é a mesma de antes:
//   SALDO = ESTOQUE INICIAL + COMPRAS + DEVOLUÇÕES − VENDAS − ENTREGAS − DESCARTES (inicial não configurado conta zero).
// Bloco 07c (Marco, 07/12/2026): na devolução com estado, só a peça com destino "estoque" soma (conserto, descarte, apuração e não
// devolvido não voltam ao saldo); a devolução antiga, sem estado, continua somando. Para o que está com a pessoa nada muda: toda
// peça da devolução, inclusive a não devolvida, sai da posse e fecha a pendência.
import { errosDoItem, voltaAoEstoque } from "./uniformes-devolucao.ts";


export type TipoMovimento = "VENDIDO" | "ENTREGUE" | "DEVOLVIDO" | "DESCARTADO";
export type StatusRegistro = "ATIVO" | "CORRIGIDO" | "CANCELADO";
export type ItemMovimento = {
  uniformId: string;
  quantity: number;
  unitPrice?: number | null;
  returnOf?: string | null;
  // Devolução (07c).
  estado?: string | null;
  destino?: string | null;
  motivo?: string | null;
  contestacao?: string | null;
};
export type Movimento = {
  id: string;
  date: string;
  collaboratorId: string;
  type: TipoMovimento | string;
  status: StatusRegistro | string;
  returnOf?: string | null;
  items: ItemMovimento[];
};
export type ItemCompra = { uniformId: string; quantity: number; unitPrice?: number | null };
export type Compra = { id: string; status: StatusRegistro | string; items: ItemCompra[] };
/** minimo (11/12/2026): o estoque mínimo da peça; null ou ausente = sem mínimo. */
export type EstoquePeca = { initial?: number | null; price?: number | null; cost?: number | null; minimo?: number | null };
export type Estado = {
  version: 1;
  movements: Movimento[];
  purchases: Compra[];
  stock: Record<string, EstoquePeca | undefined>;
  references: Record<string, { jobName?: string; items: { uniformId: string; quantity: number }[] } | undefined>;
};
export type Peca = { id: string; name: string };
export type Totais = {
  initial: number | null;
  configured: boolean;
  COMPRADO: number;
  VENDIDO: number;
  ENTREGUE: number;
  DEVOLVIDO: number;
  DESCARTADO: number;
  balance: number;
};
export type Erro = { uniformId?: string; movementId?: string; field?: string; message: string };

export const OUT = new Set(["VENDIDO", "ENTREGUE", "DESCARTADO"]);
export const WITHDRAWN = new Set(["VENDIDO", "ENTREGUE"]);
const TYPES = new Set([...OUT, "DEVOLVIDO"]);
const isoPattern = /^(\d{4})-(\d{2})-(\d{2})$/;

export function validDate(v: string | null | undefined) {
  const m = isoPattern.exec(v || "");
  if (!m || +m[1]! < 1) return false;
  const y = +m[1]!,
    mo = +m[2]!,
    d = +m[3]!,
    leap = y % 4 === 0 && (y % 100 !== 0 || y % 400 === 0);
  return mo >= 1 && mo <= 12 && d >= 1 && d <= [31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][mo - 1]!;
}
const positiveInt = (n: unknown) => Number.isInteger(n) && (n as number) >= 1;
const counted = <T extends { status: string }>(lista: T[]) => lista.filter((m) => m.status !== "CANCELADO");

export function emptyState(): Estado {
  return { version: 1, movements: [], purchases: [], stock: {}, references: {} };
}
function initialOf(stock: Estado["stock"], id: string) {
  const v = stock[id]?.initial;
  return Number.isInteger(v) && (v as number) >= 0 ? (v as number) : null;
}

export function totals(state: Pick<Estado, "movements" | "purchases" | "stock">, uniformIds: string[]) {
  const out: Record<string, Totais> = {};
  for (const id of uniformIds) {
    const initial = initialOf(state.stock, id);
    out[id] = { initial, configured: initial !== null, COMPRADO: 0, VENDIDO: 0, ENTREGUE: 0, DEVOLVIDO: 0, DESCARTADO: 0, balance: initial || 0 };
  }
  for (const p of counted(state.purchases || []))
    for (const item of p.items) {
      const t = out[item.uniformId];
      if (!t) continue;
      t.COMPRADO += item.quantity;
      t.balance += item.quantity;
    }
  for (const m of counted(state.movements))
    for (const item of m.items) {
      const t = out[item.uniformId];
      if (!t) continue;
      if (m.type === "DEVOLVIDO") {
        if (!voltaAoEstoque(item)) continue;
        t.DEVOLVIDO += item.quantity;
        t.balance += item.quantity;
      } else {
        t[m.type as TipoMovimento] += item.quantity;
        t.balance -= item.quantity;
      }
    }
  return out;
}

/** Estoque mínimo da peça (11/12/2026): inteiro a partir de 0; qualquer outra coisa (vazio, null) = sem mínimo. */
export function minimumOf(stock: Estado["stock"], id: string): number | null {
  const v = stock?.[id]?.minimo;
  return Number.isInteger(v) && (v as number) >= 0 ? (v as number) : null;
}

/** Estoque baixo (11/12/2026, pedido do Marco): a peça tem estoque mínimo e o saldo atual chegou nele ou ficou abaixo. Sem mínimo,
 * nunca. É só aviso na tela: não bloqueia entrega, venda nem compra. */
export function lowStock(t: Pick<Totais, "balance">, minimo: number | null): boolean {
  return minimo !== null && t.balance <= minimo;
}

function returnedAgainst(movements: Movimento[], originId: string, uniformId: string, skipId?: string | null) {
  let n = 0;
  for (const m of counted(movements))
    if (m.id !== skipId && m.type === "DEVOLVIDO")
      for (const item of m.items) if (item.returnOf === originId && item.uniformId === uniformId) n += item.quantity;
  return n;
}
// Quanto de uma peça a pessoa ainda tem: entregue + vendido − devolvido.
export function held(movements: Movimento[], collaboratorId: string, uniformId: string, skipId?: string | null) {
  let n = 0;
  for (const m of counted(movements))
    if (m.id !== skipId && m.collaboratorId === collaboratorId)
      for (const item of m.items)
        if (item.uniformId === uniformId) {
          if (WITHDRAWN.has(m.type)) n += item.quantity;
          else if (m.type === "DEVOLVIDO") n -= item.quantity;
        }
  return n;
}
export function returnable(movements: Movimento[], originId: string, uniformId: string, skipId?: string | null) {
  const origin = counted(movements).find((m) => m.id === originId);
  const item = origin?.items.find((i) => i.uniformId === uniformId);
  return item ? item.quantity - returnedAgainst(movements, originId, uniformId, skipId) : 0;
}
// Retiradas anteriores da pessoa que ainda têm algo a devolver.
export function returnOrigins(movements: Movimento[], collaboratorId: string, skipId?: string | null) {
  return counted(movements).filter(
    (m) =>
      m.id !== skipId &&
      m.collaboratorId === collaboratorId &&
      WITHDRAWN.has(m.type) &&
      m.items.some((i) => returnable(movements, m.id, i.uniformId, skipId) > 0)
  );
}

// Integridade do estado inteiro: saldo nunca negativo e devolução nunca acima do retirado. Não depende da ordem.
export function integrity(state: Pick<Estado, "movements" | "purchases" | "stock">, uniforms: Peca[]) {
  const errors: Erro[] = [],
    name = (id: string) => uniforms.find((u) => u.id === id)?.name || id,
    ids = uniforms.map((u) => u.id),
    t = totals(state, ids);
  for (const id of ids) if (t[id]!.balance < 0) errors.push({ uniformId: id, message: "Saldo de " + name(id) + " ficaria negativo (" + t[id]!.balance + ")." });
  const live = counted(state.movements);
  for (const m of live)
    if (m.type === "DEVOLVIDO")
      for (const item of m.items) {
        if (item.returnOf) {
          const origin = live.find((o) => o.id === item.returnOf);
          const original = origin?.items.find((i) => i.uniformId === item.uniformId);
          if (!origin || !original || origin.collaboratorId !== m.collaboratorId || !WITHDRAWN.has(origin.type))
            errors.push({ uniformId: item.uniformId, movementId: m.id, message: "A devolução de " + name(item.uniformId) + " perderia a movimentação de origem." });
          else if (returnedAgainst(state.movements, origin.id, item.uniformId) > original.quantity)
            errors.push({
              uniformId: item.uniformId,
              movementId: m.id,
              message: "Devoluções de " + name(item.uniformId) + " superariam a quantidade retirada na movimentação de origem (" + original.quantity + ")."
            });
        }
      }
  const pairs = new Set<string>();
  for (const m of live) if (m.type === "DEVOLVIDO") for (const i of m.items) pairs.add(m.collaboratorId + "\u0000" + i.uniformId);
  for (const key of pairs) {
    const [collaboratorId, uniformId] = key.split("\u0000") as [string, string];
    if (held(state.movements, collaboratorId, uniformId) < 0)
      errors.push({ uniformId, message: "Devoluções de " + name(uniformId) + " superariam o total retirado pelo colaborador." });
  }
  return errors;
}

// Regras de campo de um lançamento e, depois, a integridade do estado que ele produziria.
export function validateMovement(movement: Movimento, state: Pick<Estado, "movements" | "purchases" | "stock">, uniforms: Peca[]) {
  const errors: Erro[] = [],
    name = (id: string) => uniforms.find((u) => u.id === id)?.name || id;
  if (!validDate(movement.date)) errors.push({ field: "date", message: "Informe uma data válida." });
  if (!movement.collaboratorId) errors.push({ field: "collaborator", message: "Selecione o colaborador." });
  if (!TYPES.has(movement.type)) errors.push({ field: "type", message: "Selecione o tipo de movimentação." });
  const items = Array.isArray(movement.items) ? movement.items : [];
  if (!items.length) errors.push({ field: "items", message: "Selecione ao menos um uniforme." });
  const seen = new Set<string>();
  for (const item of items) {
    if (!uniforms.some((u) => u.id === item.uniformId)) {
      errors.push({ field: "items", message: "Uniforme desconhecido." });
      continue;
    }
    if (seen.has(item.uniformId)) errors.push({ field: "items", uniformId: item.uniformId, message: name(item.uniformId) + " foi selecionado mais de uma vez." });
    seen.add(item.uniformId);
    if (!positiveInt(item.quantity))
      errors.push({ field: "quantity", uniformId: item.uniformId, message: "Quantidade de " + name(item.uniformId) + " deve ser um número inteiro a partir de 1." });
    if (movement.type === "VENDIDO" && !(Number.isInteger(item.unitPrice) && (item.unitPrice as number) > 0))
      errors.push({ field: "price", uniformId: item.uniformId, message: "Informe o valor unitário de " + name(item.uniformId) + "." });
    if (movement.type === "DEVOLVIDO" && item.returnOf && item.returnOf !== movement.returnOf)
      errors.push({ field: "items", uniformId: item.uniformId, message: "Itens de uma devolução devem usar a mesma origem." });
    if (movement.type === "DEVOLVIDO")
      for (const message of errosDoItem(item, name(item.uniformId))) errors.push({ field: "devolucao", uniformId: item.uniformId, message });
  }
  if (errors.length) return errors;
  const next = { ...state, movements: [...state.movements.filter((m) => m.id !== movement.id), movement] };
  const t = totals(state, uniforms.map((u) => u.id)),
    own = state.movements.find((m) => m.id === movement.id);
  // A saída é comparada com o saldo disponível para este lançamento: a mensagem fica mais clara que a da integridade.
  if (OUT.has(movement.type))
    for (const item of items) {
      const back =
        own && own.status !== "CANCELADO"
          ? own.items
              .filter((i) => i.uniformId === item.uniformId)
              .reduce((n, i) => n + (own.type === "DEVOLVIDO" ? (voltaAoEstoque(i) ? -i.quantity : 0) : i.quantity), 0)
          : 0;
      const available = t[item.uniformId]!.balance + back;
      if (item.quantity > available)
        errors.push({ field: "quantity", uniformId: item.uniformId, message: "Saldo insuficiente de " + name(item.uniformId) + ": disponível " + Math.max(available, 0) + "." });
    }
  if (movement.type === "DEVOLVIDO")
    for (const item of items) {
      const limit = movement.returnOf
        ? returnable(state.movements, movement.returnOf, item.uniformId, movement.id)
        : held(state.movements, movement.collaboratorId, item.uniformId, movement.id);
      if (item.quantity > limit)
        errors.push({
          field: "quantity",
          uniformId: item.uniformId,
          message:
            limit > 0
              ? "Devolução de " + name(item.uniformId) + " acima do retirado: máximo " + limit + "."
              : "Não há retirada de " + name(item.uniformId) + " para devolver" + (movement.returnOf ? " nesta movimentação." : " por este colaborador.")
        });
    }
  if (errors.length) return errors;
  return integrity(next, uniforms);
}

export function saleTotal(movement: { type: string; items: { quantity: number; unitPrice?: number | null }[] }) {
  return movement.type === "VENDIDO"
    ? movement.items.reduce((n, i) => n + (Number.isInteger(i.unitPrice) ? (i.unitPrice as number) * i.quantity : 0), 0)
    : 0;
}
