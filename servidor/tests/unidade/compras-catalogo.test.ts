import { describe, expect, it } from "vitest";
import {
  decidirVinculoNoDocumento,
  definirPrecoBaseNoDocumento,
  inicioDoPeriodo,
  ordenarVinculos,
  precoBaseVigente,
  precosBaseDoDocumento,
  produtosDoPrecoBase,
  registrosDeCompra,
  resumoDoHistorico,
  versoesDoPrecoBase,
  vincularNoDocumento,
  vinculosDoDocumento,
  type ProdutoDoCatalogo
} from "@cicluz/shared";

// MER - Catálogo e Preço-Base (migração para React, entrega 12): as regras que saíram de dist/compras/servico.js, dados.js e telas-cadastro.js.
const ajuda = { agoraIso: "2026-12-21T12:00:00.000Z", hoje: "2026-12-21", novoId: (p: string) => p + "-novo" };

describe("catálogo e preço-base: regras", () => {
  it("lê o catálogo do documento como a tela antiga (situação e origem desconhecidas viram aprovado e compras)", () => {
    const v = vinculosDoDocumento({ catalogo: [{ id: "v", fornecedorId: "f", produtoId: "p", status: "?", origem: "?", precoOfertado: "12.5" }, { id: "sem-produto", fornecedorId: "f" }] });
    expect(v).toEqual([{ id: "v", fornecedorId: "f", produtoId: "p", origem: "compras", status: "aprovado", precoOfertado: 12.5, criadoEm: "" }]);
    expect(vinculosDoDocumento(null)).toEqual([]);
  });

  it("vincular: nasce aprovado, o par não se repete (o rejeitado volta) e o documento de entrada não muda", () => {
    const doc = { catalogo: [{ id: "v1", fornecedorId: "f", produtoId: "p", origem: "compras", status: "rejeitado" }], outra: 1 };
    const r = vincularNoDocumento(doc, { fornecedorId: "f", produtoId: "p", precoOfertadoCentavos: 1050 }, { fornecedor: true, produto: true }, ajuda);
    expect(r.ok && r.valor).toEqual({ id: "v-novo", fornecedorId: "f", produtoId: "p", origem: "compras", status: "aprovado", precoOfertado: 10.5, criadoEm: ajuda.agoraIso });
    expect(r.ok && (r.doc["catalogo"] as unknown[]).length).toBe(2);
    expect(r.ok && r.doc["outra"]).toBe(1);
    expect(doc.catalogo).toHaveLength(1);
    const repetido = r.ok ? vincularNoDocumento(r.doc, { fornecedorId: "f", produtoId: "p", precoOfertadoCentavos: null }, { fornecedor: true, produto: true }, ajuda) : null;
    expect(repetido).toEqual({ ok: false, erro: "Este vínculo já existe.", campo: "produtoId" });
    expect(vincularNoDocumento({}, { fornecedorId: "f", produtoId: "p", precoOfertadoCentavos: null }, { fornecedor: false, produto: true }, ajuda).ok).toBe(false);
  });

  it("decidir: só a sugestão pendente do fornecedor", () => {
    const doc = { catalogo: [{ id: "s", fornecedorId: "f", produtoId: "p", origem: "fornecedor", status: "pendente" }, { id: "c", fornecedorId: "f", produtoId: "q", origem: "compras", status: "pendente" }] };
    const r = decidirVinculoNoDocumento(doc, "s", "rejeitado");
    expect(r.ok && (r.doc["catalogo"] as { status: string }[])[0]?.status).toBe("rejeitado");
    expect(decidirVinculoNoDocumento(doc, "c", "aprovado").ok).toBe(false);
    expect(decidirVinculoNoDocumento(doc, "nao-existe", "aprovado").ok).toBe(false);
  });

  it("preço-base: fecha o vigente hoje, a nova versão é manual; igual (até 4 casas) recusa", () => {
    const doc = { precosBase: [{ id: "a", produtoId: "p", valor: 9.9, origem: "importacao", desde: "2026-10-01", ate: null }, { id: "o", produtoId: "q", valor: 1, origem: "manual", desde: "2026-10-01", ate: null }] };
    const r = definirPrecoBaseNoDocumento(doc, "p", 949, ajuda);
    expect(r.ok && r.valor).toEqual({ id: "pb-novo", produtoId: "p", valor: 9.49, origem: "manual", desde: "2026-12-21", ate: null });
    const precos = r.ok ? precosBaseDoDocumento(r.doc) : [];
    expect(precos.find((x) => x.id === "a")?.ate).toBe("2026-12-21");
    expect(precos.find((x) => x.id === "o")?.ate).toBeNull();
    expect(precoBaseVigente(precos, "p")?.valor).toBe(9.49);
    expect(versoesDoPrecoBase(precos, "p").map((x) => x.id)).toEqual(["pb-novo", "a"]);
    expect(definirPrecoBaseNoDocumento(doc, "p", 990, ajuda)).toMatchObject({ ok: false, erro: "O valor é igual ao preço-base atual." });
    // Da cotação vem com 4 casas: 9,1234 não é igual a 9,12.
    expect(definirPrecoBaseNoDocumento({ precosBase: [{ produtoId: "p", valor: 9.1234, desde: "2026-11-01" }] }, "p", 912, ajuda).ok).toBe(true);
  });

  it("histórico: o importado e os pedidos não cancelados, agrupados por produto e fornecedor no período", () => {
    const doc = {
      historico: [
        { produtoId: "p", fornecedorId: "f", data: "2026-12-10", custo: 9.5, quantidade: 10 },
        { produtoId: "p", fornecedorId: "f", data: "2026-11-10", custo: 8.75, quantidade: 5 },
        { produtoId: "p", fornecedorId: "f", data: "2026-06-01", custo: 7, quantidade: 1 }
      ],
      pedidos: [
        { fornecedorId: "g", status: "recebido", criadoEm: "2026-12-15T10:00:00Z", itens: [{ produtoId: "p", custo: 9, pedida: 2 }] },
        { fornecedorId: "g", status: "cancelado", criadoEm: "2026-12-15T10:00:00Z", itens: [{ produtoId: "p", custo: 1, pedida: 99 }] }
      ]
    };
    const r = resumoDoHistorico(registrosDeCompra(doc), inicioDoPeriodo("2026-12-21", 3));
    expect(r).toEqual([
      { produtoId: "p", fornecedorId: "f", ultima: "2026-12-10", ultimo: 9.5, menor: 8.75, maior: 9.5, compras: 2, quantidade: 15 },
      { produtoId: "p", fornecedorId: "g", ultima: "2026-12-15", ultimo: 9, menor: 9, maior: 9, compras: 1, quantidade: 2 }
    ]);
    // O começo do período vira o mês como o JavaScript (31/03 − 1 mês = 03/03).
    expect([inicioDoPeriodo("2026-12-21", 3), inicioDoPeriodo("2026-03-31", 1), inicioDoPeriodo("2026-01-15", 12)]).toEqual(["2026-09-21", "2026-03-03", "2025-01-15"]);
  });

  it("as listas: pendentes primeiro e pelo fornecedor; o preço-base só para produto ativo e liberado para compra", () => {
    const nomes: Record<string, string> = { a: "ATACADO", b: "BEBIDAS" };
    const v = (id: string, fornecedorId: string, status: "aprovado" | "pendente") => ({ id, fornecedorId, produtoId: "p", origem: "compras" as const, status, precoOfertado: null, criadoEm: "" });
    expect(ordenarVinculos([v("1", "a", "aprovado"), v("2", "b", "pendente"), v("3", "b", "aprovado")], (id) => nomes[id] ?? "").map((x) => x.id)).toEqual(["2", "1", "3"]);
    const p = (id: string, descricao: string, ativo: boolean, liberadoCompra: boolean): ProdutoDoCatalogo => ({ id, descricao, codigoInterno: "", unidade: "UN", ativo, liberadoCompra, precoBase: null });
    expect(produtosDoPrecoBase([p("1", "ZEBRA", true, true), p("2", "ABACATE", true, true), p("3", "INATIVO", false, true), p("4", "NAO COMPRA", true, false)]).map((x) => x.id)).toEqual(["2", "1"]);
  });
});
