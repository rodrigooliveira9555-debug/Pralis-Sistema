import { describe, expect, it } from "vitest";
import { Abastecimento as AB, ExecucaoOrdem as EX, PedidoPlanejamento as PP, type OrdemProducao, type PedidoProducao, type RegraDoResumo } from "@cicluz/shared";

// O planejamento dos pedidos de produção, com o contexto em memória. Eram os casos de tests/producao-telas.mjs (o site antigo sem servidor),
// que saiu com dist/producao (23/12/2026). Dados fictícios: pão de 65 g, de 18 em 18, ficha para 36, masseira de 3 a 40 kg.
const HOJE = "2026-12-23";
const AGORA = "2026-12-23T10:00:00.000Z";
const PAO = "p-pao";
const MASSA = "p-massa";

const regra = (x: Partial<RegraDoResumo> = {}): RegraDoResumo => ({
  produtoId: PAO, nome: "PÃO DE SAL", papel: "final", situacaoFicha: "completa", montagem: false, baseDoEstoque: null, baseProdutoId: null, equipamentoId: "masseira", unidade: "un",
  minimo: 18, multiplo: true, maximo: null, utensilioPadraoId: "assadeira", porUtensilio: 36, utensiliosPorCiclo: 4, capacidadeHora: null, modelo: "estoque", modoEstoque: null,
  pedidoLoja: 18, setorResponsavelId: null, setorResponsavelNome: null, producao: { localProducaoId: "cozinha", localEstoqueId: null, conferencia: "nenhuma", porUnidade: {} }, versaoProducao: null,
  estoquesHorario: [], ...x
});
const base = (x: Partial<RegraDoResumo> = {}) =>
  regra({ produtoId: MASSA, nome: "MASSA PÃO DE SAL", papel: "base", unidade: "kg", minimo: null, multiplo: false, utensilioPadraoId: null, porUtensilio: null, equipamentoId: null, utensiliosPorCiclo: null, modelo: null, pedidoLoja: null, producao: null, ...x });
const APTOS = [{ cargoKey: "padeiro", cargoNome: "Padeiro" }];
const fichaPao = (extra: object = {}) => ({
  id: "ft-pao", produtoId: PAO, padrao: true, quantidadeBase: 36, pesoUnitarioG: 65, ...extra,
  etapas: [
    { id: "a", processo: "proc-pre-pesar", ingredientes: [{ produtoId: "farinha", quantidade: 30, unidade: "KG" }], recursos: [{ patrimonioId: "", tempoMin: 15, acompanhamento: 1, nivel: "ajudante", cargosAptos: APTOS }] },
    { id: "b", processo: "proc-misturar", ingredientes: [{ produtoId: "farinha", quantidade: 30, unidade: "KG" }], recursos: [{ patrimonioId: "masseira", tempoMin: 20, acompanhamento: 0, principal: true }] },
    { id: "c", processo: "proc-assar", ingredientes: [], recursos: [{ patrimonioId: "", tempoMin: 25, acompanhamento: 0.2 }] }
  ]
});
const fichaMassa = { id: "ft-massa", produtoId: MASSA, padrao: true, quantidadeBase: 10, etapas: [{ id: "m", processo: "proc-misturar", ingredientes: [], recursos: [{ patrimonioId: "masseira", tempoMin: 10, acompanhamento: 1 }] }] };

function contexto(x: { regras?: RegraDoResumo[]; saldo?: number; fichas?: object[]; empresas?: PP.EmpresaDoContexto[] } = {}): PP.Contexto {
  let seq = 0;
  return {
    hoje: HOJE, agoraIso: AGORA, horaDaLoja: 7, regras: x.regras ?? [regra()],
    produtos: [
      { id: PAO, nome: "PÃO DE SAL", unidade: "UN", saldo: x.saldo ?? 0, estoqueMin: 36, estoqueMax: 216 },
      { id: MASSA, nome: "MASSA PÃO DE SAL", unidade: "KG", saldo: 0 }
    ],
    empresas: x.empresas ?? [{ id: "emp-m", nome: "Matriz", vinculo: "matriz" }, { id: "emp-f", nome: "Franquia", vinculo: "franquia" }],
    locais: [{ id: "cozinha", nome: "Cozinha central", empresaId: "emp-m", modelo: "unificada", atende: ["emp-m", "emp-f"], ativo: true }],
    regrasVinculo: { matriz: "transferencia", filial: "transferencia", franquia: "compra_venda", parceira: "compra_venda" },
    fichas: (x.fichas ?? [fichaPao()]) as PP.Contexto["fichas"],
    bens: [
      { id: "masseira", nome: "MASSEIRA 40 KG", categoria: "MAC", ativo: true, ciclos: [{ tipo: "discreto", unidade: "KG", utensilioId: "", minimo: 3, maximo: 40, tempoMin: 12, tempoPor: "ciclo" }] },
      { id: "assadeira", nome: "ASSADEIRA 58X68", categoria: "UTS", ativo: true }
    ] as unknown as PP.Contexto["bens"],
    processos: [], cascatas: [], pedidos: [], ordens: [], novoId: (p) => p + "-" + ++seq
  };
}
const certo = <T extends object>(r: T | { erro: string }): T => {
  if ("erro" in r) throw new Error(r.erro);
  return r;
};
const primeiro = <T>(l: readonly T[]): T => {
  const x = l[0];
  if (x === undefined) throw new Error("lista vazia");
  return x;
};
const extra = (c: PP.Contexto, quantidade: number, unidadeId = "emp-m", produtoId = PAO) =>
  PP.pedidoExtra(c, { dataEntrega: HOJE, janelaDe: "15:00", janelaAte: "16:00", itens: [{ produtoId, quantidade }], responsavelId: "conta-ana", unidadeId });
/** Pede e guarda no contexto, como o servidor grava. */
const pedir = (c: PP.Contexto, quantidade: number, unidadeId?: string) => {
  const r = certo(extra(c, quantidade, unidadeId));
  c.pedidos.push(...r.pedidos);
  c.ordens.push(...r.ordens);
  return { pedido: primeiro(r.pedidos), ordens: r.ordens };
};

describe("pedido e estoque livre", () => {
  it("coberto pelo estoque fica pronto sem ordem; o reservado não é prometido de novo; o que falta sobe ao mínimo", () => {
    const c = contexto({ saldo: 100 });
    const a = pedir(c, 36);
    expect([a.pedido.status, a.ordens.length, PP.estoqueLivre(c, PAO)]).toEqual(["pronto", 0, 64]);
    const b = pedir(c, 72);
    expect(b.pedido.itens[0]).toMatchObject({ doEstoque: 64, produzir: 18 });
    expect(b.ordens.map((o) => o.quantidade)).toEqual([18]);
  });

  it("a prévia do motor desconta o estoque livre, como o envio", () => {
    const c = contexto({ saldo: 36 });
    const itens = [{ produtoId: PAO, quantidade: 72 }];
    expect(PP.previaDoMotor(c, itens, { unidadeId: "emp-m" }).grupos[0]?.kg).toBe(2.34);
    expect(PP.motorDosItens(c, itens).grupos[0]?.kg).toBe(4.68);
  });

  it("a loja pede pela regra dela: de 1 em 1 sem regra, de 6 em 6 com ela", () => {
    expect(extra(contexto({ regras: [regra({ pedidoLoja: null })] }), 5)).not.toHaveProperty("erro");
    expect(extra(contexto({ regras: [regra({ pedidoLoja: 6 })] }), 5)).toHaveProperty("erro");
    expect(extra(contexto({ regras: [regra({ pedidoLoja: 6 })] }), 12)).not.toHaveProperty("erro");
  });
});

describe("motor, cozinha e ordem", () => {
  it("abaixo do mínimo da masseira só informa: o pedido sai; 72 pães são 1 batida", () => {
    const c = contexto();
    expect(PP.previaDoMotor(c, [{ produtoId: PAO, quantidade: 18 }], { unidadeId: "emp-m" }).grupos[0]).toMatchObject({ kg: 1.17, abaixoDoMinimo: true });
    expect(pedir(c, 18).ordens).toHaveLength(1);
    expect(PP.motorDosItens(c, [{ produtoId: PAO, quantidade: 72 }]).grupos[0]).toMatchObject({ kg: 4.68, batidas: 1, abaixoDoMinimo: false });
  });

  it("a cozinha vai no item e na ordem; na mesma unidade sem regra entre partes, para a franquia compra e venda", () => {
    const daMatriz = pedir(contexto(), 72, "emp-m");
    expect(daMatriz.pedido.itens[0]).toMatchObject({ localProducaoId: "cozinha", tratamento: "" });
    expect(daMatriz.ordens[0]).toMatchObject({ localProducaoId: "cozinha", unidadeId: "emp-m", tratamento: "" });
    const daFranquia = pedir(contexto(), 18, "emp-f");
    expect(daFranquia.pedido.itens[0]?.tratamento).toBe("compra_venda");
    expect(daFranquia.ordens[0]?.tratamento).toBe("compra_venda");
  });

  it("60 kg na masseira de 40: 2 lotes e o tempo dobra; ingredientes escalados; quem pode fazer vai na ordem, sem cargo fixo", () => {
    const o = primeiro(pedir(contexto(), 72).ordens);
    expect(o.etapas.map((e) => [e.lotes, e.tempo])).toEqual([[1, 15], [2, 40], [1, 25]]);
    expect(o.etapas[0]?.ingredientes).toMatchObject([{ produtoId: "farinha", quantidade: 60 }]);
    const recurso = (o.etapas[0]?.recursos as Record<string, unknown>[])[0];
    expect(recurso).toMatchObject({ cargosAptos: APTOS, nivel: "ajudante" });
    expect(recurso).not.toHaveProperty("cargoNome");
  });
});

describe("massa base junto com o pedido", () => {
  const com = (b: RegraDoResumo) => contexto({ regras: [regra(), b], fichas: [fichaPao({ massaBaseId: MASSA }), fichaMassa] });
  const ordens = (c: PP.Contexto) => pedir(c, 72).ordens.map((o) => [o.origem, o.produtoId, o.quantidade]);

  it("a ordem da massa sai antes, com os kg somados", () => {
    expect(ordens(com(base()))).toEqual([["massa_base", MASSA, 4.68], ["pedido", PAO, 72]]);
  });
  it("a base com a ficha pendente não sai; o pão segue", () => {
    expect(ordens(com(base({ situacaoFicha: "pendente" })))).toEqual([["pedido", PAO, 72]]);
  });
  it("a base que trabalha com estoque não sai junto: a reposição a produz", () => {
    const c = com(base({ modelo: "estoque" }));
    expect(ordens(c)).toEqual([["pedido", PAO, 72]]);
    expect(PP.motivoSemPedido(c, MASSA)).toContain("a produção o repõe pelo estoque");
  });
  it("produto base não é pedido à produção", () => {
    const r = extra(com(base()), 10, "emp-m", MASSA);
    expect("erro" in r && r.erro).toContain("é produto base");
  });
});

describe("reposição pelo modo da Ficha", () => {
  const agora = new Date(AGORA);
  it("manual: nem sugestão nem ordem; sem o modo: espera o aval", () => {
    const manual = contexto({ regras: [regra({ modoEstoque: "manual" })] });
    expect([PP.abaixoDoMinimo(manual, "aval", agora), PP.reposicaoAutomatica(manual, agora)]).toEqual([[], []]);
    const semModo = contexto();
    expect(PP.abaixoDoMinimo(semModo, "aval", agora).map((x) => x.quantidade)).toEqual([216]);
    expect(PP.reposicaoAutomatica(semModo, agora)).toEqual([]);
  });
  it("automático: a ordem sai sozinha, para hoje, e não se repete", () => {
    const c = contexto({ regras: [regra({ modoEstoque: "automatico" })] });
    const novas = PP.reposicaoAutomatica(c, agora);
    expect(novas).toMatchObject([{ origem: "reposicao", aprovadoPor: "automatico", dataEntrega: HOJE, quantidade: 216 }]);
    c.ordens.push(...novas);
    expect(PP.reposicaoAutomatica(c, agora)).toEqual([]);
  });
});

describe("pedido do dia do estoque de horário", () => {
  const eh = (x: Partial<RegraDoResumo["estoquesHorario"][number]>) =>
    [{ estoqueId: "eh-1", nome: "Pães da manhã", janelaInicio: "06:00", janelaFim: "09:00", forma: "automatico", regraSobra: "proximo", ativo: true, quantidadePadrao: 36, horarioLimite: null, ...x }] as RegraDoResumo["estoquesHorario"];
  const com = (x: Parameters<typeof eh>[0], empresas?: PP.EmpresaDoContexto[]) => contexto({ regras: [regra({ modelo: "estoque_horario", estoquesHorario: eh(x) })], ...(empresas ? { empresas } : {}) });
  const uma = [{ id: "emp-m", nome: "Matriz", vinculo: "matriz" }];

  it("automático com uma unidade: vai direto à produção, uma vez por dia", () => {
    const c = com({}, uma);
    const r = PP.pedidosDoEstoqueHorario(c);
    expect(r.pedidos).toMatchObject([{ status: "enviado", janelaDe: "06:00", janelaAte: "09:00", unidadeId: "emp-m", itens: [{ quantidade: 36 }] }]);
    expect(r.ordens).toHaveLength(1);
    c.pedidos.push(...r.pedidos);
    c.ordens.push(...r.ordens);
    expect(PP.pedidosDoEstoqueHorario(c)).toEqual({ pedidos: [], ordens: [] });
  });
  it("automático com várias unidades: fica para fazer, com o motivo", () => {
    const r = PP.pedidosDoEstoqueHorario(com({}));
    expect(r.pedidos[0]?.status).toBe("rascunho");
    expect(r.pedidos[0]?.observacao).toContain("não saiu sozinho");
    expect(r.ordens).toEqual([]);
  });
  it("manual: fica para fazer, com o horário limite para a tela avisar", () => {
    const r = PP.pedidosDoEstoqueHorario(com({ forma: "manual", quantidadePadrao: null, horarioLimite: "00:00" }, uma));
    expect(r.pedidos).toMatchObject([{ status: "rascunho", horarioLimite: "00:00", itens: [{ produtoId: PAO, quantidade: null }] }]);
  });
});

describe("do pedido à loja: execução e abastecimento", () => {
  const ctxEx = (c: PP.Contexto): EX.Contexto => ({
    agoraIso: AGORA, regras: c.regras,
    produto: (id) => (id === "farinha" ? { nome: "FARINHA", unidade: "SC", quantidadeIndividual: 25, unidadeIndividual: "KG" } : { nome: "PÃO DE SAL", unidade: "UN" })
  });
  const produzir = (c: PP.Contexto, p: PedidoProducao, o0: OrdemProducao) => {
    let o = o0;
    let pedido = p;
    let lancamento: EX.Lancamento | null | undefined = null;
    for (const e of o0.etapas) {
      const r = certo(EX.marcarEtapa(ctxEx(c), o, pedido, [o], e.numero, "concluir", "conta-jose"));
      o = r.ordem;
      pedido = r.pedido ?? pedido;
      lancamento = r.lancamento ?? lancamento;
    }
    return { pedido, movimentos: lancamento?.movimentos ?? [] };
  };
  const ctxAb = (c: PP.Contexto): AB.Contexto => ({ agoraIso: AGORA, regras: c.regras, curvaA: new Set(), nome: (id) => id });
  const soma = (m: { produtoId: string; quantidade: number }[], id: string) => m.filter((x) => x.produtoId === id).reduce((s, x) => s + x.quantidade, 0);

  it("a farinha usada em 2 etapas baixa 2 vezes, em sacos; o pão com estoque entra no saldo e fica marcado no item", () => {
    const c = contexto();
    const { pedido, ordens } = pedir(c, 72);
    const r = produzir(c, pedido, primeiro(ordens));
    expect(r.movimentos.filter((m) => m.produtoId === "farinha")).toHaveLength(2);
    expect(soma(r.movimentos, "farinha")).toBeCloseTo(-4.8, 6);
    expect(soma(r.movimentos, PAO)).toBe(72);
    expect(r.pedido.status).toBe("pronto");
    expect(r.pedido.itens[0]?.entrouEstoque).toBe(72);
    // Sem conferência: vai direto a abastecido, sem conferente, e sai do saldo.
    const ab = certo(AB.abastecer(ctxAb(c), r.pedido, { [PAO]: 72 }, ""));
    expect([ab.pedido.status, ab.pedido.itens[0]?.real, soma(ab.movimentos, PAO)]).toEqual(["abastecido", 72, -72]);
  });

  it("direto da produção não mexe no saldo, mesmo com o 'sai do estoque' antigo guardado na unidade", () => {
    const c = contexto({ saldo: 100, regras: [regra({ modelo: "direto", producao: { localProducaoId: null, localEstoqueId: null, conferencia: "nenhuma", porUnidade: { "emp-m": { comEstoque: true, conferencia: "" } } } })] });
    const { pedido, ordens } = pedir(c, 72);
    expect(pedido.itens[0]).toMatchObject({ doEstoque: 0, produzir: 72, comEstoque: false });
    const r = produzir(c, pedido, primeiro(ordens));
    const ab = certo(AB.abastecer(ctxAb(c), r.pedido, { [PAO]: 72 }, ""));
    expect([soma(r.movimentos, PAO), soma(ab.movimentos, PAO)]).toEqual([0, 0]);
  });

  it("conferência em 2 etapas só na curva A: sem produto da curva, não espera a loja", () => {
    const c = contexto({ regras: [regra({ modelo: "direto", producao: { localProducaoId: null, localEstoqueId: null, conferencia: "2", porUnidade: {} } })] });
    const { pedido, ordens } = pedir(c, 18);
    const pronto = produzir(c, pedido, primeiro(ordens)).pedido;
    const curva = certo(AB.abastecer(ctxAb(c), pronto, { [PAO]: 18 }, "conta-jose", "curva"));
    expect([curva.pedido.status, curva.pedido.itens[0]?.recebido]).toEqual(["abastecido", 18]);
    expect(certo(AB.abastecer(ctxAb(c), pronto, { [PAO]: 18 }, "conta-jose")).pedido.status).toBe("conferencia_loja");
  });
});
