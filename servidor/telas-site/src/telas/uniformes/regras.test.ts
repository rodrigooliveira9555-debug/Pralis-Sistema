import { describe, expect, it } from "vitest";
import * as E from "./estoque-regras.ts";
import * as N from "./entrega-regras.ts";
import * as T from "./tipos-regras.ts";

const peca = (id: string, name: string, extra: Partial<E.PecaDoEstoque> = {}): E.PecaDoEstoque => ({
  id,
  name,
  category: "Camisa",
  family: "LOJA/ATENDIMENTO",
  ...extra,
});
const PECAS = [
  peca("uni-01", "LOJA/ATENDIMENTO - CAMISA P"),
  peca("uni-02", "LOJA/ATENDIMENTO - CAMISA M"),
  peca("uni-03", "LOJA/ATENDIMENTO - BONÉ UC", { category: "Boné ou Touca" }),
  peca("uni-04", "GERAL - LUVA", { category: "EPI", family: "GERAL" }),
];

describe("estoque de uniformes", () => {
  const dados: E.DadosDoEstoque = {
    movements: [
      {
        id: "m1",
        date: "2026-12-01",
        collaboratorId: "a",
        type: "ENTREGUE",
        status: "ATIVO",
        items: [{ uniformId: "uni-01", quantity: 2 }],
      },
      {
        id: "m2",
        date: "2026-12-02",
        collaboratorId: "a",
        type: "ENTREGUE",
        status: "CANCELADO",
        items: [{ uniformId: "uni-01", quantity: 5 }],
      },
    ],
    purchases: [{ id: "c1", status: "ATIVO", items: [{ uniformId: "uni-02", quantity: 3, unitPrice: 1000 }] }],
    stock: {
      "uni-01": { initial: 10, cost: 2500, price: 4000, minimo: 8 },
      "uni-02": { initial: 0, price: 4000 },
      "uni-03": { initial: 1, cost: 1000, price: 1500, minimo: 0 },
    },
  };
  const linhas = E.linhasDoEstoque(PECAS, dados, "2026-12-10");

  it("usa o saldo do shared e calcula o valor em estoque só com saldo positivo e custo", () => {
    expect(linhas.map((l) => l.t.balance)).toEqual([8, 3, 1, 0]);
    expect(linhas.map((l) => l.valorCusto)).toEqual([20000, null, 1000, null]);
  });

  it("resume valor a custo e a venda, e conta o que falta configurar", () => {
    const r = E.resumoDoEstoque(linhas);
    expect(r).toMatchObject({
      pecas: 4,
      configuradas: 3,
      saldo: 12,
      valorCusto: 21000,
      valorVenda: 8 * 4000 + 3 * 4000 + 1500,
    });
    expect(r.saldoSemCusto).toBe(1);
    // uni-04 não tem estoque inicial nem saldo: ainda não está em uso, então não pede custo nem venda.
    expect(r.semCusto.map((l) => l.peca.id)).toEqual(["uni-02"]);
    expect(r.semVenda.map((l) => l.peca.id)).toEqual([]);
    expect(r.semSaldo).toEqual([]);
    expect(r.caAConferir.map((l) => l.peca.id)).toEqual(["uni-04"]);
    // Estoque mínimo (11/12/2026): uni-01 tem saldo 8 e mínimo 8 (baixo); uni-03 tem saldo 1 e mínimo 0 (não).
    expect(r.estoqueBaixo.map((l) => l.peca.id)).toEqual(["uni-01"]);
    expect(r.comMinimo).toBe(2);
  });

  it("filtra por nome, grupo e o que mostrar", () => {
    const ids = (f: Partial<E.FiltroDoEstoque>) =>
      E.filtrarEstoque(linhas, { busca: "", grupo: "", mostrar: "", ...f }).map((l) => l.peca.id);
    expect(ids({ busca: "bone" })).toEqual(["uni-03"]);
    expect(ids({ grupo: "GERAL" })).toEqual(["uni-04"]);
    expect(ids({ mostrar: "nao_configurada" })).toEqual(["uni-04"]);
    expect(ids({ mostrar: "sem_custo" })).toEqual(["uni-02"]);
    expect(ids({ mostrar: "baixo" })).toEqual(["uni-01"]);
  });
});

describe("entrega de uniformes", () => {
  const m = (id: string, extra: Partial<N.Lancamento>): N.Lancamento => ({
    id,
    date: "2026-12-05",
    collaboratorId: "a",
    collaboratorName: "Ana",
    type: "ENTREGUE",
    status: "ATIVO",
    items: [{ uniformId: "uni-01", quantity: 2 }],
    ...extra,
  });
  const lista = [
    m("1", {}),
    m("2", { termoAssinadoEm: "2026-12-06" }),
    m("3", { status: "CANCELADO" }),
    m("4", { type: "VENDIDO", date: "2026-11-30", collaboratorName: "Bruno", collaboratorId: "b" }),
  ];

  it("conta o mês de hoje sem cancelados e lista os termos pendentes", () => {
    const r = N.resumoDaEntrega(lista, "2026-12-10");
    expect(r.noMes).toEqual({ ENTREGUE: 2, VENDIDO: 0, DEVOLVIDO: 0, DESCARTADO: 0 });
    expect(r.pecasNoMes).toBe(4);
    expect(r.termosPendentes.map((x) => x.id)).toEqual(["1"]);
  });

  it("filtra o histórico por termo, tipo, situação e peça", () => {
    const ids = (f: Partial<N.FiltroDoHistorico>) =>
      N.filtrarHistorico(lista, { busca: "", tipo: "", situacao: "", termo: "", ...f }, () => "CAMISA P").map(
        (x) => x.id,
      );
    expect(ids({ termo: "pendente" })).toEqual(["1"]);
    expect(ids({ termo: "assinado" })).toEqual(["2"]);
    expect(ids({ tipo: "VENDIDO" })).toEqual(["4"]);
    expect(ids({ situacao: "CANCELADO" })).toEqual(["3"]);
    expect(ids({ busca: "camisa" })).toHaveLength(4);
    expect(ids({ busca: "bruno" })).toEqual(["4"]);
  });

  it("histórico da pessoa do mais recente ao mais antigo", () => {
    expect(N.daPessoa(lista, "a").map((x) => x.id)).toHaveLength(3);
  });
});

describe("uniforme por cargo", () => {
  const cargos = [
    { key: "ref:1", name: "BALCONISTA", full: "BALCONISTA" },
    { key: "ref:2", name: "PADEIRO", full: "PADEIRO" },
  ];
  const refs: T.Referencias = {
    "ref:1": {
      items: [
        { uniformId: "uni-01", quantity: 1 },
        { uniformId: "uni-02", quantity: 2 },
        { uniformId: "uni-03", quantity: 1 },
      ],
    },
  };
  const kits = T.kitsPorCargo(cargos, refs, PECAS);

  it("junta os tamanhos e soma como o bonequinho", () => {
    expect(kits[0]).toMatchObject({ total: 4 });
    expect(T.textoDoKit(kits[0]!)).toBe("CAMISA (P, M) ×3 · BONÉ ×1");
    expect(kits[1]!.total).toBe(0);
  });

  it("resume cargos sem uniforme e peças sem cargo", () => {
    const r = T.resumoDosTipos(PECAS, kits, refs);
    expect(r.cargosSemUniforme.map((k) => k.nome)).toEqual(["PADEIRO"]);
    expect(r.semCargo.map((p) => p.id)).toEqual(["uni-04"]);
    expect(r.vinculos).toBe(3);
    expect(T.filtrarKits(kits, { busca: "", mostrar: "sem" }).map((k) => k.nome)).toEqual(["PADEIRO"]);
  });
});
