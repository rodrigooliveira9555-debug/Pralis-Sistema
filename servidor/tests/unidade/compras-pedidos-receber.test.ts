import { describe, expect, it } from "vitest";
import { PedidosReceber as PR } from "@cicluz/shared";

// MER - Pedidos a Receber (migração para React, entrega 16): as regras que saíram de dist/compras/servico.js (receberPedido, cancelarPedido)
// e dominio.js (aplicarRecebimento, unidadesDeRecebimento), com os casos de tests/compras-dominio.cjs. Dados fictícios.
let n = 0;
const ajuda = { agoraIso: "2026-12-21T12:00:00.000Z", novoId: (p: string) => p + "-" + ++n, quem: "Pessoa de Teste" };
const itens = [
  { id: "i1", produtoId: "p1", pedida: 10, recebida: 0, devolvida: 0, pendente: 10 },
  { id: "i2", produtoId: "p2", pedida: 4, recebida: 0, devolvida: 0, pendente: 4 }
];
const entrada = (x: Partial<PR.EntradaDoItem> = {}): PR.EntradaDoItem => ({ recebido: 0, devolvido: 0, motivo: "", unidade: "", quantidadeNaUnidade: 0, ...x });
const doc = () => ({
  fornecedores: [{ id: "f1", nome: "FORNECEDOR TESTE" }],
  produtos: [{ id: "p1", saldo: 3 }],
  movimentos: [{ id: "mov-velho" }],
  pedidos: [
    { id: "ped", numero: 9901, origem: "agendamento", fornecedorId: "f1", status: "confirmado", criadoEm: "2026-12-20T10:00:00.000Z", itens: itens.map((i) => ({ ...i, custo: 7.5 })), eventos: [{ em: "2026-12-20T10:00:00.000Z", status: "confirmado", quem: "Cotação", obs: "" }] },
    { id: "ped-velho", numero: 12, origem: "rapida", fornecedorId: "f-sumiu", status: "recebido", criadoEm: "2026-11-01T10:00:00.000Z", itens: [], eventos: [] }
  ]
});

describe("Pedidos a Receber: aplicar o recebimento (os casos do site antigo)", () => {
  it("as recusas", () => {
    const erro = (r: ReturnType<typeof PR.aplicarRecebimento>) => ("erro" in r ? r.erro : "");
    expect(erro(PR.aplicarRecebimento("cancelado", itens, {}))).toMatch(/Só é possível/);
    expect(erro(PR.aplicarRecebimento("confirmado", itens, { i1: { recebido: 11 } }))).toMatch(/passa do que falta/);
    expect(erro(PR.aplicarRecebimento("confirmado", itens, { i1: { devolvido: 1 } }))).toMatch(/motivo/);
    expect(erro(PR.aplicarRecebimento("confirmado", itens, {}))).toMatch(/ao menos uma/);
    expect(erro(PR.aplicarRecebimento("confirmado", itens, { i1: { recebido: -1 } }))).toMatch(/negativas/);
  });
  it("parcial e total; a devolução fecha o item", () => {
    const parcial = PR.aplicarRecebimento("confirmado", itens, { i1: { recebido: 6 } });
    expect("erro" in parcial ? null : [parcial.status, parcial.itens[0]!.pendente]).toEqual(["recebido_parcial", 4]);
    const total = PR.aplicarRecebimento("confirmado", itens, { i1: { recebido: 9, devolvido: 1, motivo: "Avariado" }, i2: { recebido: 4 } });
    expect("erro" in total ? null : [total.status, total.itens[0]!.pendente, total.itens[0]!.devolvida]).toEqual(["recebido", 0, 1]);
  });
});

describe("Pedidos a Receber: unidades de recebimento", () => {
  it("a embalagem do Como se compra e as conversões de antes; a mesma unidade do estoque não conta", () => {
    expect(PR.unidadesDeRecebimento({ unidade: "UN", embalagem: "CX", qtdEmbalagem: 360, medidaCompra: "UN", conversoes: [] })).toEqual([{ unidade: "CX", fator: 360 }]);
    expect(PR.unidadesDeRecebimento({ unidade: "KG", embalagem: "SC", qtdEmbalagem: 25, medidaCompra: "KG", conversoes: [{ unidade: "FD", quantidade: 1, unidadesIndividuais: 50 }] })).toEqual([
      { unidade: "SC", fator: 25 },
      { unidade: "FD", fator: 50 }
    ]);
    expect(PR.unidadesDeRecebimento({ unidade: "UN", embalagem: "UN", qtdEmbalagem: 1, medidaCompra: "UN" })).toEqual([]);
  });
  it("Como se compra encadeado: cada referência de compra marcada, com o seu fator", () => {
    const leite = {
      unidade: "KG",
      embalagem: "PLT",
      qtdEmbalagem: 80,
      medidaCompra: "KG",
      conversoes: [],
      compraNiveis: [
        { unidade: "UN/PLT", quantidade: 1 },
        { unidade: "UN/CX", quantidade: 5 },
        { unidade: "UN/PCT", quantidade: 40 },
        { unidade: "KG", quantidade: 0.4 }
      ],
      compraReferencias: ["UN/PLT", "UN/PCT"],
      compraPrincipal: "UN/PLT"
    };
    expect(PR.unidadesDeRecebimento(leite)).toEqual([
      { unidade: "UN/PLT", fator: 80 },
      { unidade: "UN/PCT", fator: 0.4 }
    ]);
    expect(PR.textoNaForma(leite, 160, "UN/PLT")).toBe("2 UN/PLT (160 KG)");
    expect(PR.textoNaForma(leite, 160, "")).toBe("160 KG");
  });
});

describe("Pedidos a Receber: gravar no documento", () => {
  it("receber: o saldo sobe, o movimento entra no extrato com quem conferiu, o item guarda a devolução e o histórico ganha o evento", () => {
    const r = PR.receberNoDocumento(doc(), "ped", { i1: entrada({ recebido: 9, devolvido: 1, motivo: "Avariado", unidade: "CX", quantidadeNaUnidade: 3 }), i2: entrada({ recebido: 2 }) }, "Chegou à tarde", ajuda);
    if (!r.ok) throw new Error(r.erro);
    const d = r.doc as ReturnType<typeof doc> & { produtos: Record<string, unknown>[]; movimentos: Record<string, unknown>[] };
    expect(r.valor.status).toBe("recebido_parcial");
    // p2 não tinha estado no documento (modo servidor): começa do zero.
    expect(d.produtos).toEqual([{ id: "p1", saldo: 12 }, { id: "p2", saldo: 2, vendas3m: 0, compras3m: 0, lucro3m: 0 }]);
    expect((d.movimentos as Record<string, unknown>[]).slice(1).map((m) => [m["produtoId"], m["tipo"], m["entrada"], m["saldoAnterior"], m["saldoPosterior"], m["conferente"], m["pedidoId"], m["unidadeRecebida"] ?? ""])).toEqual([
      ["p1", "recebimento_compra", 9, 3, 12, "Pessoa de Teste", "ped", "CX"],
      ["p2", "recebimento_compra", 2, 0, 2, "Pessoa de Teste", "ped", ""]
    ]);
    const ped = d.pedidos[0]!;
    expect(ped.itens.map((i) => [i.recebida, i.devolvida, i.pendente])).toEqual([
      [9, 1, 0],
      [2, 0, 2]
    ]);
    expect((ped.itens[0] as Record<string, unknown>)["devolucoes"]).toEqual([{ quantidade: 1, motivo: "Avariado", em: ajuda.agoraIso }]);
    expect(ped.eventos.at(-1)).toEqual({ em: ajuda.agoraIso, status: "recebido_parcial", quem: "Pessoa de Teste", obs: "Chegou à tarde" });
    expect(PR.receberNoDocumento(doc(), "nao-existe", {}, "", ajuda)).toEqual({ ok: false, erro: "Pedido não encontrado." });
  });
  it("cancelar: só o que está a caminho; o recebido continua no estoque", () => {
    const r = PR.cancelarNoDocumento(doc(), "ped", ajuda);
    if (!r.ok) throw new Error(r.erro);
    const ped = (r.doc as ReturnType<typeof doc>).pedidos[0]!;
    expect([ped.status, ped.eventos.at(-1)]).toEqual(["cancelado", { em: ajuda.agoraIso, status: "cancelado", quem: "Pessoa de Teste", obs: "" }]);
    expect(PR.cancelarNoDocumento(doc(), "ped-velho", ajuda)).toEqual({ ok: false, erro: "Este pedido não pode ser cancelado." });
  });
  it("a lista para a tela: do mais novo para o mais velho, com o fornecedor, a origem e o pedido na forma", () => {
    const lista = PR.pedidosDoDocumento(doc(), (id) => (id === "p1" ? { id, descricao: "PRODUTO UM", unidade: "UN", embalagem: "CX", qtdEmbalagem: 6, medidaCompra: "UN" } : undefined));
    expect(lista.map((p) => [p.numero, p.fornecedor, p.origem, p.status])).toEqual([
      [9901, "FORNECEDOR TESTE", "Agendamento", "confirmado"],
      [12, "", "Pedido urgente", "recebido"]
    ]);
    expect(lista[0]!.itens.map((i) => [i.descricao, i.unidade, i.custo, i.pedidaNaForma, i.unidades])).toEqual([
      ["PRODUTO UM", "UN", 7.5, "10 UN", [{ unidade: "CX", fator: 6 }]],
      ["—", "", 7.5, "4", []]
    ]);
  });
});
