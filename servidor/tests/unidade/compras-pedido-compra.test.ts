import { describe, expect, it } from "vitest";
import { PedidoCompra as PC } from "@cicluz/shared";

// MER - Pedido de Compra (migração para React, entrega 15, parte 1): as regras que saíram de dist/compras/servico.js (enviarSolicitacao,
// abrirRodada) e dominio.js (formas de pedir, teto do estoque máximo, quem pode ser convidado), com os casos do site antigo. Dados fictícios.
let n = 0;
const ajuda = { agoraIso: "2026-12-21T12:00:00.000Z", agoraMs: Date.parse("2026-12-21T12:00:00.000Z"), novoId: (p: string) => p + "-" + ++n, novoToken: () => "tk-teste-" + ++n };
const refri = { id: "refri", descricao: "REFRIGERANTE COLA 2 LT", unidade: "UN", embalagem: "FD", qtdEmbalagem: 6, medidaCompra: "UN", saldo: 18, estoqueMax: 40 };
const agua = { id: "agua", descricao: "ÁGUA MINERAL", unidade: "UN", saldo: 5, estoqueMax: null };
// O "Como se compra" encadeado (09/12/2026, Zé), o mesmo exemplo de tests/compras-dominio.cjs.
const leite = {
  id: "leite",
  descricao: "LEITE EM PÓ",
  unidade: "KG",
  embalagem: "PLT",
  qtdEmbalagem: 80,
  medidaCompra: "KG",
  saldo: 0,
  estoqueMax: null,
  compraNiveis: [
    { unidade: "UN/PLT", quantidade: 1 },
    { unidade: "UN/CX", quantidade: 5 },
    { unidade: "UN/PCT", quantidade: 40 },
    { unidade: "KG", quantidade: 0.4 }
  ],
  compraReferencias: ["UN/PLT", "UN/PCT"],
  compraPrincipal: "UN/PLT"
};
const produtos = new Map<string, PC.CadastroDoPedido>([refri, agua].map((p) => [p.id, p as PC.CadastroDoPedido]));
const doc = () => ({
  fornecedores: [
    { id: "f-um", nome: "UM", situacao: "ativo", whatsapp: "(11) 90000-0001" },
    { id: "f-dois", nome: "DOIS", situacao: "ativo", whatsapp: "11900000002" },
    { id: "f-inativo", nome: "INATIVO", situacao: "inativo", whatsapp: "11900000003" },
    { id: "f-sem-zap", nome: "SEM ZAP", situacao: "ativo", whatsapp: "9000" }
  ],
  catalogo: [
    { id: "v-1", fornecedorId: "f-um", produtoId: "refri", status: "aprovado" },
    { id: "v-2", fornecedorId: "f-inativo", produtoId: "agua", status: "aprovado" },
    { id: "v-3", fornecedorId: "f-dois", produtoId: "refri", status: "sugerido" }
  ],
  precosBase: [
    { id: "pb-0", produtoId: "refri", valor: 7, ate: "2026-12-01" },
    { id: "pb-1", produtoId: "refri", valor: 7.5, ate: null }
  ],
  agendas: [{ id: "ag", produtoIds: ["refri", "agua"], prazoHoras: 12, margemPct: 20, recebimentoInicio: "07:00", recebimentoFim: "11:00" }],
  ocorrencias: [{ id: "oc", agendaId: "ag", solicitacaoId: "sol", situacao: "aguardando_conferencia" }],
  solicitacoes: [{ id: "sol", status: "rascunho", itens: [] }],
  rodadas: [{ id: "rod-velha", numero: 7 }],
  convites: []
});
const item = (produtoId: string, quantidade: number | null, x: Partial<PC.ItemDoEnvio> = {}): PC.ItemDoEnvio => ({ produtoId, quantidade, fornecedorId: "", compraEm: "", ...x });
const enviar = (itens: PC.ItemDoEnvio[], d = doc()) => PC.enviarNoDocumento(d, "oc", itens, (id) => produtos.get(id), ajuda);

describe("Pedido de Compra: formas de pedir", () => {
  it("produto de antes: a embalagem (com a conversão do Como se compra) e a unidade de estoque, que é a padrão", () => {
    expect(PC.formasDePedir(refri)).toEqual([
      { unidade: "FD", fator: 6 },
      { unidade: "UN", fator: 1 }
    ]);
    expect(PC.formaPadraoDePedir(refri)).toBe("UN");
    expect(PC.formasDePedir(agua)).toEqual([{ unidade: "UN", fator: 1 }]);
  });
  it("Como se compra encadeado: a referência marcada é a padrão; a conversão de antes ainda vale", () => {
    expect(PC.formasDePedir(leite)).toEqual([
      { unidade: "UN/PLT", fator: 80 },
      { unidade: "UN/PCT", fator: 0.4 },
      { unidade: "KG", fator: 1 }
    ]);
    expect(PC.formaPadraoDePedir(leite)).toBe("UN/PLT");
    expect(PC.fatorDaUnidade({ unidade: "UN", conversoes: [{ unidade: "CX", quantidade: 2, unidadesIndividuais: 24 }] }, "CX")).toBe(12);
    expect(PC.fatorDaUnidade({ unidade: "UN" }, "CX")).toBeNull();
  });
});

describe("Pedido de Compra: fornecedor e teto", () => {
  it("só convida quem está ativo e tem WhatsApp com DDD", () => {
    const fs = PC.fornecedoresDoDocumento(doc());
    expect(fs.map((f) => PC.motivoNaoConvidavel(f))).toEqual(["", "", "Fornecedor inativo", "WhatsApp válido (com DDD)"]);
    expect(PC.motivoNaoConvidavel(undefined)).toBe("Fornecedor não encontrado");
    expect(PC.fornecedoresDoProduto(doc(), fs, "refri").map((f) => f.id)).toEqual(["f-um"]);
  });
  it("o pedido não pode passar do estoque máximo (soma por produto; sem máximo, sem teto)", () => {
    const i = (q: number) => ({ produtoId: "refri", descricao: "REFRI", quantidade: q, saldo: 18, estoqueMax: 40 });
    expect(PC.pendenciasDeTeto([i(22)])).toEqual([]);
    expect(PC.pendenciasDeTeto([i(12), i(11)])).toEqual(["REFRI: pedido de 23 com saldo 18 passa do máximo 40"]);
    expect(PC.pendenciasDeTeto([{ ...i(1000), estoqueMax: null }])).toEqual([]);
  });
});

describe("Pedido de Compra: enviar aos fornecedores", () => {
  it("as recusas da tela antiga", () => {
    const erro = (r: ReturnType<typeof enviar>) => (r.ok ? "" : r.erro);
    expect(erro(enviar([item("refri", null), item("agua", 0)]))).toBe("Ponha a quantidade de ao menos um produto.");
    expect(erro(enviar([item("refri", 30)]))).toBe("Quantidade pedida passa do estoque máximo configurado. REFRIGERANTE COLA 2 LT: pedido de 30 com saldo 18 passa do máximo 40.");
    expect(erro(enviar([item("agua", 10)]))).toBe("Escolha o fornecedor de: ÁGUA MINERAL");
    expect(erro(enviar([item("agua", 10, { fornecedorId: "f-inativo" })]))).toBe("Fornecedor escolhido não pode ser convidado: Fornecedor inativo");
    expect(erro(enviar([item("outro", 1)]))).toBe("Produto fora do agendamento.");
    expect(erro(enviar([item("refri", 1), item("refri", 2)]))).toBe("Há produto repetido na lista.");
    const enviado = doc();
    enviado.ocorrencias[0]!.situacao = "enviada";
    expect(erro(enviar([item("refri", 1)], enviado))).toBe("Este pedido não está mais esperando envio.");
  });
  it("abre a cotação: a referência pedida, o preço-base congelado, um convite por fornecedor e o vínculo escolhido na hora", () => {
    const r = enviar([item("refri", 18, { compraEm: "FD" }), item("agua", 10, { fornecedorId: "f-dois", compraEm: "UN" })]);
    if (!r.ok) throw new Error(r.erro);
    const d = r.doc as ReturnType<typeof doc> & { rodadas: Record<string, unknown>[]; convites: Record<string, unknown>[]; catalogo: Record<string, unknown>[] };
    expect(r.valor.numero).toBe(8);
    expect(d.ocorrencias[0]!.situacao).toBe("enviada");
    expect(d.solicitacoes[0]).toMatchObject({ status: "em_cotacao", itens: [{ produtoId: "refri", quantidade: 18, compraEm: "FD" }, { produtoId: "agua", quantidade: 10 }] });
    const rod = (d.rodadas as Record<string, unknown>[]).find((x) => x["id"] === r.valor.rodadaId)!;
    expect(rod).toMatchObject({ numero: 8, solicitacaoId: "sol", status: "aberta", prazoHoras: 12, margemPct: 20, teto: null, recebimentoInicio: "07:00", recebimentoFim: "11:00", expiraEm: "2026-12-22T00:00:00.000Z" });
    expect(rod["itens"]).toEqual([
      { produtoId: "refri", quantidade: 18, compraEm: "FD", referencia: 7.5 },
      { produtoId: "agua", quantidade: 10, referencia: null }
    ]);
    expect(d.convites.map((c) => [c["fornecedorId"], (c["itens"] as string[]).join(), c["status"], c["whatsapp"]])).toEqual([
      ["f-um", "refri", "aberto", "enviado"],
      ["f-dois", "agua", "aberto", "enviado"]
    ]);
    expect(d.catalogo.find((v) => v["fornecedorId"] === "f-dois" && v["produtoId"] === "agua")).toMatchObject({ status: "aprovado", origem: "compras" });
    expect(PC.convitesDaRodada(d, r.valor.rodadaId).map((c) => [c.nome, c.itens, c.situacao])).toEqual([
      ["UM", 1, "enviado"],
      ["DOIS", 1, "enviado"]
    ]);
  });
  it("o aviso do componente restrito no PGR, como antes", () => {
    expect(PC.textoDoRestrito("DETERGENTE", [{ nome: "Ácido X", motivo: "corrosivo" }, { nome: "Y", motivo: "tóxico" }])).toBe(
      "DETERGENTE contém componente restrito no PGR: Ácido X (corrosivo); Y (tóxico)."
    );
  });
});
