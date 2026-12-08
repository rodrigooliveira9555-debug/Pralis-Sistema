import { describe, expect, it } from "vitest";
import { Uniformes as U } from "@cicluz/shared";

// Devolução de uniforme com estado por peça (DP bloco 07c; decisões do Marco em 07/12/2026). Regras puras do shared, as mesmas da tela
// (cópia gerada em dist/dp/uniformes-devolucao-regras.js). Dados fictícios.
const D = U.Devolucao;
const S = U.Saldo;
const real = (c: number) => "R$ " + (c / 100).toFixed(2).replace(".", ",");

describe("devolução: estado, destino, motivo e contestação", () => {
  it("cada peça precisa de um dos 5 estados", () => {
    expect(D.ESTADOS).toEqual(["novo", "seminovo", "usado", "danificado", "nao_devolvido"]);
    expect(D.errosDoItem({}, "Camisa")).toEqual(["Informe o estado de Camisa."]);
    expect(D.errosDoItem({ estado: "rasgado" }, "Camisa")).toEqual(["Informe o estado de Camisa."]);
  });

  it("quem voltou tem destino; não devolvido não tem", () => {
    expect(D.errosDoItem({ estado: "usado" }, "Camisa")).toEqual(["Informe o destino de Camisa."]);
    expect(D.errosDoItem({ estado: "usado", destino: "estoque" }, "Camisa")).toEqual([]);
    expect(D.errosDoItem({ estado: "nao_devolvido", destino: "estoque", motivo: "Saiu sem devolver" }, "Camisa")).toEqual(["Camisa não devolvido não tem destino."]);
    expect(D.errosDoItem({ estado: "nao_devolvido", motivo: "Saiu sem devolver" }, "Camisa")).toEqual([]);
  });

  it("danificado e não devolvido pedem motivo de 10 a 500 letras; os outros não têm motivo nem contestação", () => {
    expect(D.errosDoItem({ estado: "danificado", destino: "conserto", motivo: "curto" }, "Camisa")).toEqual(["Motivo de Camisa com pelo menos 10 letras."]);
    expect(D.errosDoItem({ estado: "danificado", destino: "conserto", motivo: "x".repeat(501) }, "Camisa")).toEqual(["Motivo de Camisa com até 500 letras."]);
    expect(D.errosDoItem({ estado: "danificado", destino: "conserto", motivo: "Manga rasgada" }, "Camisa")).toEqual([]);
    expect(D.errosDoItem({ estado: "usado", destino: "estoque", motivo: "Manga rasgada" }, "Camisa")).toEqual(["Só danificado e não devolvido têm motivo."]);
    expect(D.errosDoItem({ estado: "usado", destino: "estoque", contestacao: "Não fui eu" }, "Camisa")).toEqual(["Só danificado e não devolvido têm contestação."]);
    expect(D.errosDoItem({ estado: "danificado", destino: "apuracao", motivo: "Manga rasgada", contestacao: "x".repeat(501) }, "Camisa")).toEqual([
      "Contestação de Camisa com até 500 letras."
    ]);
  });
});

describe("devolução: saldo (Marco, 07/12/2026: só o destino estoque volta)", () => {
  const entrega = { id: "e1", date: "2026-12-01", collaboratorId: "c1", type: "ENTREGUE", status: "ATIVO", items: [{ uniformId: "uni-05", quantity: 4 }] };
  const devolucao = (estado: string | null, destino: string | null, quantity = 1, id = "d1") => ({
    id,
    date: "2026-12-02",
    collaboratorId: "c1",
    type: "DEVOLVIDO",
    status: "ATIVO",
    returnOf: "e1",
    items: [{ uniformId: "uni-05", quantity, returnOf: "e1", estado, destino }]
  });
  const saldo = (...devolucoes: ReturnType<typeof devolucao>[]) =>
    S.totals({ ...S.emptyState(), stock: { "uni-05": { initial: 10 } }, movements: [entrega, ...devolucoes] }, ["uni-05"])["uni-05"]!;

  it("destino estoque soma; conserto, descarte, apuração e não devolvido não somam", () => {
    expect(saldo(devolucao("usado", "estoque")).balance).toBe(7);
    for (const destino of ["conserto", "descarte", "apuracao"]) expect(saldo(devolucao("danificado", destino)).balance).toBe(6);
    expect(saldo(devolucao("nao_devolvido", null)).balance).toBe(6);
    expect(saldo(devolucao("danificado", "conserto")).DEVOLVIDO).toBe(0);
  });

  it("devolução antiga, sem estado, continua voltando ao estoque", () => {
    expect(saldo(devolucao(null, null)).balance).toBe(7);
  });

  it("toda peça da devolução, até a não devolvida, sai do que está com a pessoa", () => {
    const movs = [entrega, devolucao("nao_devolvido", null, 1, "d1"), devolucao("danificado", "descarte", 2, "d2")];
    expect(S.held(movs, "c1", "uni-05")).toBe(1);
  });

  it("corrigir a devolução em conserto não devolve ao saldo o que nunca entrou", () => {
    const antes = devolucao("danificado", "conserto", 4);
    const estado = { ...S.emptyState(), stock: { "uni-05": { initial: 4 } }, movements: [entrega, antes] };
    // Saldo 0 (4 − 4, o conserto não voltou). Corrigir para "estoque" soma 4 e não pede nada do saldo.
    const corrigida = { ...antes, items: [{ ...antes.items[0]!, estado: "usado", destino: "estoque" }] };
    expect(S.validateMovement(corrigida, estado, [{ id: "uni-05", name: "Camisa" }])).toEqual([]);
  });
});

describe("devolução: valor sugerido (nunca desconto automático)", () => {
  it("% do parâmetro: danificado e não devolvido; os outros não têm", () => {
    expect(D.chaveDoPercentual("danificado")).toBe("desconto_uniforme_danificado_pct");
    expect(D.chaveDoPercentual("nao_devolvido")).toBe("desconto_uniforme_nao_devolvido_pct");
    expect(D.chaveDoPercentual("usado")).toBeNull();
  });

  it("venda × quantidade × % ÷ 100, arredondado ao centavo; sem venda cadastrada, sem valor", () => {
    expect(D.valorSugerido(3990, 1, 50)).toBe(1995);
    expect(D.valorSugerido(3999, 1, 50)).toBe(2000);
    expect(D.valorSugerido(3990, 2, 100)).toBe(7980);
    expect(D.valorSugerido(null, 1, 50)).toBeNull();
    expect(D.valorSugerido(0, 1, 50)).toBeNull();
    // Acima do inteiro do banco (erro de digitação): sem sugerido, em vez de derrubar a gravação.
    expect(D.valorSugerido(500000, 9999, 100)).toBeNull();
  });

  it("motivo conta caracteres como o banco: 5 emojis são 5, não 10", () => {
    expect(D.errosDoItem({ estado: "danificado", destino: "conserto", motivo: "😀😀😀😀😀" }, "Camisa")).toEqual(["Motivo de Camisa com pelo menos 10 letras."]);
  });

  it("bloqueado sem entrega de origem com termo assinado", () => {
    const entrega = { type: "ENTREGUE", status: "ATIVO", termoAssinadoEm: "2026-12-07" };
    expect(D.bloqueio(null)).toBe("sem entrega de origem");
    expect(D.bloqueio({ ...entrega, status: "CANCELADO" })).toBe("a entrega de origem foi cancelada");
    expect(D.bloqueio({ ...entrega, type: "VENDIDO" })).toBe("a origem não é uma entrega");
    expect(D.bloqueio({ ...entrega, termoAssinadoEm: null })).toBe("termo da entrega não assinado");
    expect(D.bloqueio(entrega)).toBeNull();
  });

  it("o texto mostra o sugerido, o bloqueio e a contestação", () => {
    const assinado = { type: "ENTREGUE", status: "ATIVO", termoAssinadoEm: "2026-12-07" };
    const item = { estado: "danificado", percentualSugerido: 50, valorSugerido: 1995 };
    expect(D.textoDoSugerido({ estado: "usado" }, assinado, real)).toBeNull();
    expect(D.textoDoSugerido(item, assinado, real)).toBe("Valor sugerido para apuração: R$ 19,95 (50% do valor de venda). Não é desconto automático.");
    expect(D.textoDoSugerido(item, null, real)).toBe("Desconto bloqueado: sem entrega de origem.");
    expect(D.textoDoSugerido({ ...item, contestacao: "Não fui eu" }, assinado, real)).toMatch(/^Em contestação pelo colaborador\. Valor sugerido/);
    expect(D.textoDoSugerido({ ...item, valorSugerido: null }, assinado, real)).toBe("Sem valor de venda cadastrado para sugerir (50%).");
  });
});

describe("devolução: contrato da API", () => {
  const base = { tipo: "devolvido", data: "2026-12-07", colaboradorId: "c1", devolucaoDe: "e1", versao: null };
  const item = { pecaId: "uni-05", quantidade: 1, valorUnitarioCentavos: null };
  const parse = (i: object, extra = {}) => U.movimentoSchema.safeParse({ ...base, ...extra, itens: [{ ...item, ...i }] });

  it("devolução sem estado, com destino errado ou motivo curto é recusada", () => {
    expect(parse({}).success).toBe(false);
    expect(parse({ estado: "usado" }).success).toBe(false);
    expect(parse({ estado: "nao_devolvido", destino: "estoque", motivo: "Saiu sem devolver" }).success).toBe(false);
    expect(parse({ estado: "danificado", destino: "conserto", motivo: "curto" }).success).toBe(false);
    expect(parse({ estado: "danificado", destino: "conserto", motivo: "Manga rasgada", contestacao: "Não fui eu" }).success).toBe(true);
  });

  it("estado só na devolução; o % e o valor sugerido nunca vêm da tela", () => {
    expect(parse({ estado: "usado", destino: "estoque" }, { tipo: "entregue", devolucaoDe: null }).success).toBe(false);
    const r = parse({ estado: "danificado", destino: "conserto", motivo: "Manga rasgada", percentualSugerido: 0, valorSugeridoCentavos: 0 });
    expect(r.success).toBe(true);
    expect(r.success && "percentualSugerido" in r.data.itens[0]!).toBe(false);
  });

  it("texto vazio vira null; espaços nas pontas saem", () => {
    const r = parse({ estado: "danificado", destino: "conserto", motivo: "  Manga rasgada  ", contestacao: "   " });
    expect(r.success && r.data.itens[0]).toMatchObject({ motivo: "Manga rasgada", contestacao: null });
  });
});
