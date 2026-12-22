import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { Uniformes as U } from "@cicluz/shared";

// Uniformes no servidor (DP bloco 07a): o contrato da API e as regras de saldo, que são as mesmas da tela (cópia gerada em
// dist/dp/uniformes-saldo-regras.js). Dados fictícios.
const S = U.Saldo;
const pecas = [
  { id: "uni-05", name: "CAMISA M" },
  { id: "uni-01", name: "BONÉ UC" }
];
type Item = { uniformId: string; quantity: number; unitPrice?: number; returnOf?: string; estado?: string; destino?: string; motivo?: string };
const mov = (id: string, type: string, items: Item[], extra = {}) => ({
  id,
  date: "2026-12-07",
  collaboratorId: "c1",
  type,
  status: "ATIVO",
  items,
  ...extra
});
const estado = (initial: number) => ({ ...S.emptyState(), stock: { "uni-05": { initial } } });

describe("uniformes: saldo (mesma fórmula da tela)", () => {
  it("inicial + compras + devoluções − vendas − entregas − descartes; cancelado não conta", () => {
    const e = {
      ...estado(10),
      purchases: [{ id: "k1", status: "ATIVO", items: [{ uniformId: "uni-05", quantity: 5 }] }],
      movements: [
        mov("m1", "ENTREGUE", [{ uniformId: "uni-05", quantity: 3 }]),
        mov("m2", "VENDIDO", [{ uniformId: "uni-05", quantity: 1, unitPrice: 3990 }]),
        mov("m3", "DEVOLVIDO", [{ uniformId: "uni-05", quantity: 2, returnOf: "m1" }], { returnOf: "m1" }),
        mov("m4", "DESCARTADO", [{ uniformId: "uni-05", quantity: 4 }], { status: "CANCELADO" })
      ]
    };
    expect(S.totals(e, ["uni-05"])["uni-05"]!.balance).toBe(10 + 5 + 2 - 1 - 3);
    expect(S.held(e.movements, "c1", "uni-05")).toBe(2);
    expect(S.saleTotal(e.movements[1]!)).toBe(3990);
  });

  it("saída acima do saldo é recusada com o nome da peça", () => {
    const erros = S.validateMovement(mov("m1", "ENTREGUE", [{ uniformId: "uni-05", quantity: 11 }]), estado(10), pecas);
    expect(erros.map((e) => e.message)).toEqual(["Saldo insuficiente de CAMISA M: disponível 10."]);
  });

  it("devolução acima do retirado e cancelar a origem de uma devolução são recusados", () => {
    const e = { ...estado(10), movements: [mov("m1", "ENTREGUE", [{ uniformId: "uni-05", quantity: 2 }])] };
    const devolver = mov("m2", "DEVOLVIDO", [{ uniformId: "uni-05", quantity: 3, returnOf: "m1", estado: "usado", destino: "estoque" }], { returnOf: "m1" });
    expect(S.validateMovement(devolver, e, pecas)[0]!.message).toBe("Devolução de CAMISA M acima do retirado: máximo 2.");
    const comDevolucao = { ...e, movements: [...e.movements, { ...devolver, items: [{ uniformId: "uni-05", quantity: 1, returnOf: "m1" }] }] };
    const semOrigem = { ...comDevolucao, movements: comDevolucao.movements.map((m) => (m.id === "m1" ? { ...m, status: "CANCELADO" } : m)) };
    expect(S.integrity(semOrigem, pecas).some((x) => x.message.includes("perderia a movimentação de origem"))).toBe(true);
  });

  it("baixar o estoque inicial abaixo do que já saiu deixa o saldo negativo", () => {
    const e = { ...estado(1), movements: [mov("m1", "ENTREGUE", [{ uniformId: "uni-05", quantity: 3 }])] };
    expect(S.integrity(e, pecas)[0]!.message).toBe("Saldo de CAMISA M ficaria negativo (-2).");
  });
});

describe("uniformes: contrato da API", () => {
  const base = { tipo: "entregue", data: "2026-12-07", colaboradorId: "c1", devolucaoDe: null, versao: null };
  const item = { pecaId: "uni-05", quantidade: 1, valorUnitarioCentavos: null };

  it("lançamento: venda exige valor; só a venda tem valor; só a devolução tem origem; peça não repete", () => {
    expect(U.movimentoSchema.safeParse({ ...base, itens: [item] }).success).toBe(true);
    expect(U.movimentoSchema.safeParse({ ...base, tipo: "vendido", itens: [item] }).success).toBe(false);
    expect(U.movimentoSchema.safeParse({ ...base, itens: [{ ...item, valorUnitarioCentavos: 100 }] }).success).toBe(false);
    expect(U.movimentoSchema.safeParse({ ...base, devolucaoDe: "m1", itens: [item] }).success).toBe(false);
    // Bloco 07c: a devolução nova sempre tem o estado da peça.
    expect(U.movimentoSchema.safeParse({ ...base, tipo: "devolvido", devolucaoDe: "m1", itens: [item] }).success).toBe(false);
    expect(U.movimentoSchema.safeParse({ ...base, tipo: "devolvido", devolucaoDe: "m1", itens: [{ ...item, estado: "usado", destino: "estoque" }] }).success).toBe(true);
    expect(U.movimentoSchema.safeParse({ ...base, itens: [item, item] }).success).toBe(false);
    expect(U.movimentoSchema.safeParse({ ...base, data: "2026-02-30", itens: [item] }).success).toBe(false);
    expect(U.movimentoSchema.safeParse({ ...base, itens: [{ ...item, pecaId: "camisa" }] }).success).toBe(false);
  });

  it("vínculo do cargo: de 1 a 3 por peça (0 não grava linha)", () => {
    const cargo = (quantidade: number) => ({ cargos: [{ cargoChave: "ref:0", cargoNome: "FAXINEIRO", itens: [{ pecaId: "uni-05", quantidade }], versao: null }] });
    expect(U.cargosSchema.safeParse(cargo(3)).success).toBe(true);
    expect(U.cargosSchema.safeParse(cargo(4)).success).toBe(false);
    expect(U.cargosSchema.safeParse(cargo(0)).success).toBe(false);
  });

  it("peça e compra: valores em centavos maiores que zero; WhatsApp com DDD", () => {
    expect(U.pecaSchema.safeParse({ estoqueInicial: 0, custoCentavos: 1250, vendaCentavos: null, versao: null }).success).toBe(true);
    expect(U.pecaSchema.safeParse({ estoqueInicial: -1, custoCentavos: null, vendaCentavos: null, versao: null }).success).toBe(false);
    expect(U.pecaSchema.safeParse({ estoqueInicial: null, custoCentavos: 0, vendaCentavos: null, versao: null }).success).toBe(false);
    // Estoque mínimo (11/12/2026): inteiro a partir de 0, vazio (null) ou ausente (tela antiga).
    expect(U.pecaSchema.safeParse({ estoqueInicial: 1, custoCentavos: null, vendaCentavos: null, estoqueMinimo: 0, versao: null }).success).toBe(true);
    expect(U.pecaSchema.safeParse({ estoqueInicial: 1, custoCentavos: null, vendaCentavos: null, estoqueMinimo: null, versao: null }).success).toBe(true);
    expect(U.pecaSchema.safeParse({ estoqueInicial: 1, custoCentavos: null, vendaCentavos: null, estoqueMinimo: -1, versao: null }).success).toBe(false);
    expect(U.pecaSchema.safeParse({ estoqueInicial: 1, custoCentavos: null, vendaCentavos: null, estoqueMinimo: 2.5, versao: null }).success).toBe(false);
    const compra = { data: "2026-12-07", fornecedorId: null, fornecedorNome: null, itens: [{ pecaId: "uni-05", quantidade: 2, valorUnitarioCentavos: 2500 }], versao: null };
    expect(U.compraSchema.safeParse({ ...compra, whatsapp: "32999990001" }).success).toBe(true);
    expect(U.compraSchema.safeParse({ ...compra, whatsapp: "9999" }).success).toBe(false);
  });
});

describe("uniformes: estoque mínimo (11/12/2026)", () => {
  it("estoque baixo quando o saldo chega no mínimo ou fica abaixo; sem mínimo, nunca", () => {
    const stock = { "uni-05": { initial: 3, minimo: 3 }, "uni-01": { initial: 3, minimo: null } };
    expect(S.minimumOf(stock, "uni-05")).toBe(3);
    expect(S.minimumOf(stock, "uni-01")).toBeNull();
    expect(S.minimumOf({ "uni-05": { minimo: -2 } }, "uni-05")).toBeNull();
    expect(S.lowStock({ balance: 3 }, 3)).toBe(true);
    expect(S.lowStock({ balance: 2 }, 3)).toBe(true);
    expect(S.lowStock({ balance: 4 }, 3)).toBe(false);
    expect(S.lowStock({ balance: 0 }, null)).toBe(false);
    // O saldo é o de sempre: a entrega tira do estoque e leva a peça ao mínimo.
    const st = { ...S.emptyState(), stock, movements: [mov("m1", "ENTREGUE", [{ uniformId: "uni-05", quantity: 1 }])] };
    const t = S.totals(st, ["uni-05"])["uni-05"]!;
    expect(t.balance).toBe(2);
    expect(S.lowStock(t, S.minimumOf(stock, "uni-05"))).toBe(true);
  });
});

describe("uniformes: cópia do site igual à fonte", () => {
  it("dist/dp/uniformes-saldo-regras.js e uniformes-cargo-regras.js foram gerados do shared", () => {
    const script = fileURLToPath(new URL("../../scripts/gerar-regras-dp.mjs", import.meta.url));
    expect(() => execFileSync(process.execPath, [script, "--conferir"], { stdio: "pipe" })).not.toThrow();
  });
});

describe("uniformes: quem aparece na lista (Marco, 07/12/2026)", () => {
  const s = U.Cargo.situacaoNosUniformes;
  const periodo = (extra = {}) => ({ cancelado: false, decisao: null, ...extra });
  it("ativo e inativo como antes; candidato só com período de teste", () => {
    expect(s({ situacao: "ativo", periodo: null })).toEqual({ ativo: true, texto: "Ativo" });
    expect(s({ situacao: "inativo", periodo: null })).toEqual({ ativo: false, texto: "Inativo" });
    expect(s({ situacao: "candidato", periodo: null })).toBeNull();
    expect(s({ situacao: "candidato", periodo: periodo() })).toEqual({ ativo: true, texto: "Em período de teste" });
    expect(s({ situacao: "candidato", periodo: periodo({ decisao: "aprovado" }) })).toEqual({ ativo: true, texto: "Em período de teste" });
  });
  it("período cancelado ou reprovado e admissão cancelada ficam para devolver", () => {
    expect(s({ situacao: "candidato", periodo: periodo({ cancelado: true }) })).toEqual({ ativo: false, texto: "Período de teste encerrado" });
    expect(s({ situacao: "candidato", periodo: periodo({ decisao: "reprovado" }) })).toEqual({ ativo: false, texto: "Período de teste encerrado" });
    expect(s({ situacao: "cancelado", periodo: periodo() })).toEqual({ ativo: false, texto: "Admissão cancelada" });
    expect(s({ situacao: "cancelado", periodo: null })).toBeNull();
  });
});

describe("uniformes × cargo (07b): bonequinho e trava do máximo", () => {
  const C = U.Cargo;
  const catalogo = [
    { id: "uni-03", name: "LOJA - CAMISA P" },
    { id: "uni-04", name: "LOJA - CAMISA M" },
    { id: "uni-01", name: "LOJA - BONÉ UC" },
    { id: "uni-50", name: "GERAL - CALÇADO 36" },
    { id: "uni-51", name: "GERAL - CALÇADO 37" }
  ];
  const vinculo = { key: "ref:0", jobName: "BALCONISTA", items: [{ uniformId: "uni-01", quantity: 3 }, { uniformId: "uni-04", quantity: 2 }, { uniformId: "uni-50", quantity: 1 }] };
  const movs = [
    mov("m1", "ENTREGUE", [{ uniformId: "uni-01", quantity: 1 }], { date: "2026-12-03" }),
    mov("m2", "ENTREGUE", [{ uniformId: "uni-03", quantity: 1 }], { date: "2026-12-04" })
  ];

  it("catálogo base: 56 peças, códigos uni-01..uni-56 na ordem", () => {
    expect(C.CATALOGO_BASE).toHaveLength(56);
    expect(C.pecasDoCatalogoBase()[0]).toEqual({ id: "uni-01", name: "LOJA/ATENDIMENTO - BONÉ UC" });
    expect(C.pecasDoCatalogoBase()[55]!.id).toBe("uni-56");
  });

  it("tamanho sai do nome, inclusive a numeração do calçado", () => {
    expect(C.semTamanho("LOJA - CAMISA GG")).toBe("LOJA - CAMISA");
    expect(C.semTamanho("GERAL - CALÇADO 38")).toBe("GERAL - CALÇADO");
    expect(C.tamanhoDe("GERAL - CALÇADO 38")).toBe("38");
    expect(C.semTamanho("LOJA - AVENTAL")).toBe("LOJA - AVENTAL");
  });

  it("vínculo do cargo pela chave e, se não achar, pelo nome; sem peças = sem vínculo", () => {
    const refs = { "ref:0": { jobName: "Balconista", items: vinculo.items }, "custom:x": { jobName: "PADEIRO", items: [] } };
    expect(C.vinculoDoCargo(refs, "ref:0", null)?.key).toBe("ref:0");
    expect(C.vinculoDoCargo(refs, "id-cadastrado", "BALCONISTA")?.key).toBe("ref:0");
    expect(C.vinculoDoCargo(refs, "custom:x", "PADEIRO")).toBeNull();
    expect(C.vinculoDoCargo(refs, null, null)).toBeNull();
  });

  it('bonequinho: "BONÉ 1 de 3", tamanhos juntos, última entrega e % entregue', () => {
    const s = C.situacaoDoCargo(movs, "c1", vinculo, catalogo);
    expect(s.linhas.map((l) => [l.grupo, l.comEle, l.previsto, l.pendente])).toEqual([
      ["LOJA - BONÉ", 1, 3, 2],
      ["LOJA - CAMISA", 1, 2, 1],
      ["GERAL - CALÇADO", 0, 1, 1]
    ]);
    expect(s.linhas[0]!.ultima).toEqual({ data: "2026-12-03", quantidade: 1 });
    expect(s.percentual).toBe(Math.round((2 * 100) / 6));
  });

  it("trava: só na entrega, só acima do máximo; fora do vínculo é máximo 0; sem vínculo não trava", () => {
    const entrega = (items: { uniformId: string; quantity: number }[], tipo = "ENTREGUE") => mov("novo", tipo, items);
    expect(C.excessos(entrega([{ uniformId: "uni-04", quantity: 1 }]), movs, vinculo, catalogo)).toEqual([]);
    const acima = C.excessos(entrega([{ uniformId: "uni-04", quantity: 2 }]), movs, vinculo, catalogo);
    expect(acima.map((e) => e.message)).toEqual(["Máximo 2 de LOJA - CAMISA para o cargo; já está com o colaborador 1 (última entrega em 04/12/2026)."]);
    expect(C.excessos(entrega([{ uniformId: "uni-51", quantity: 2 }]), movs, vinculo, catalogo)[0]!.maximo).toBe(1);
    expect(C.excessos(entrega([{ uniformId: "uni-99", quantity: 1 }]), movs, vinculo, catalogo)[0]!.message).toBe("uni-99 não está no vínculo do cargo.");
    expect(C.excessos(entrega([{ uniformId: "uni-04", quantity: 9 }], "VENDIDO"), movs, vinculo, catalogo)).toEqual([]);
    expect(C.excessos(entrega([{ uniformId: "uni-04", quantity: 9 }]), movs, null, catalogo)).toEqual([]);
  });

  it("correção: só trava a peça que aumentou", () => {
    const depois = [...movs, mov("m3", "ENTREGUE", [{ uniformId: "uni-04", quantity: 1 }])];
    const corrigida = { ...movs[1]!, date: "2026-12-05" };
    expect(C.excessos(corrigida, depois, vinculo, catalogo)).toEqual([]);
    const maior = { ...movs[1]!, items: [{ uniformId: "uni-03", quantity: 2 }] };
    expect(C.excessos(maior, depois, vinculo, catalogo, movs[1])).toHaveLength(1);
    const acimaJa = [...depois, mov("m4", "ENTREGUE", [{ uniformId: "uni-04", quantity: 1 }])];
    expect(C.excessos(corrigida, acimaJa, vinculo, catalogo, movs[1])).toEqual([]);
  });

  it("termo: data válida e versão", () => {
    expect(U.termoSchema.safeParse({ data: "2026-12-07", versao: 1 }).success).toBe(true);
    expect(U.termoSchema.safeParse({ data: null, versao: 1 }).success).toBe(true);
    expect(U.termoSchema.safeParse({ data: "2026-02-30", versao: 1 }).success).toBe(false);
  });
});

describe("chave do cargo cadastrado no uniforme", () => {
  const cadastrados = [{ nome: "CHAPEIRO FICTÍCIO", cbo: "5135-05" }];
  const chave = (nome: string, cbo: string) => "custom:" + JSON.stringify([nome, cbo]);

  it("acha o cargo pelo nome sem acento nem maiúscula, com o mesmo CBO", () => {
    expect(U.nomeDaChaveDeUniforme(chave("Chapeiro Ficticio", "5135-05"), cadastrados)).toBe("CHAPEIRO FICTÍCIO");
    expect(U.nomeDaChaveDeUniforme(chave("Chapeiro Fictício", ""), cadastrados)).toBeNull();
    expect(U.nomeDaChaveDeUniforme(chave("Outro", "5135-05"), cadastrados)).toBeNull();
  });

  it("chave de referência ou quebrada não é cargo cadastrado", () => {
    for (const c of ["ref:0", "custom:", "custom:{", "custom:[1]"]) expect(U.nomeDaChaveDeUniforme(c, cadastrados)).toBeNull();
  });
});