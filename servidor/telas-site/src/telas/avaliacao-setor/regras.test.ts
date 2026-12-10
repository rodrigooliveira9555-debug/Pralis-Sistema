import { describe, expect, it } from "vitest";
import type { Lugar, PendenciaLinha } from "@cicluz/shared/dp/avaliacao-setor-regras.ts";
import {
  caminhoDoLugar,
  envioDe,
  lerQuantidade,
  seloDaPendencia,
  setoresParaEscolher,
  textoDoApontamento,
} from "./regras.ts";

const lugares: Lugar[] = [
  { id: "loja", paiId: null, nivel: 1, nome: "Loja" },
  { id: "copa", paiId: "loja", nivel: 2, nome: "Copa" },
  { id: "bancada", paiId: "copa", nivel: 3, nome: "Bancada" },
];

const pend = (extra: Partial<PendenciaLinha>): PendenciaLinha => ({
  id: "i1",
  avaliacaoId: "a1",
  localId: "copa",
  setor: "Copa",
  avaliadoEm: "2026-12-10T10:00:00.000Z",
  avaliadoPor: "Ana",
  tipo: "bem",
  bemId: "b1",
  produtoId: null,
  nome: "Máquina de café",
  estado: "parcial",
  motivo: "falta_peca",
  detalhe: "Sem o bico",
  sugestao: "",
  quantidade: null,
  situacao: "pendente",
  prazo: null,
  manutencaoId: null,
  manutencaoSituacao: "",
  solicitacaoRef: null,
  decididoPor: null,
  decididoEm: null,
  motivoDescarte: "",
  ...extra,
});

describe("avaliação do setor — regras da tela", () => {
  it("monta o caminho do lugar e lista só setores (nível 2 em diante)", () => {
    expect(caminhoDoLugar(lugares, "bancada")).toBe("Loja › Copa › Bancada");
    expect(setoresParaEscolher(lugares).map((s) => s.caminho)).toEqual(["Loja › Copa", "Loja › Copa › Bancada"]);
  });

  it("lê a quantidade com vírgula", () => {
    expect(lerQuantidade("2,5")).toBe(2.5);
    expect(lerQuantidade("1.000")).toBe(1000);
    expect(lerQuantidade(" ")).toBeNaN();
  });

  it("o envio leva só bens avaliados, tira o motivo de quem funciona e ignora linhas vazias", () => {
    const e = envioDe({
      localId: "copa",
      observacao: "  manhã ",
      bens: [
        { bemId: "b1", nome: "Café", estado: "parcial", motivo: "defeito_desgaste", detalhe: " x ", sugestao: "" },
        { bemId: "b2", nome: "Faca", estado: "funciona", motivo: "defeito_desgaste", detalhe: "", sugestao: "" },
        { bemId: "b3", nome: "Pia", estado: "", motivo: "", detalhe: "", sugestao: "" },
      ],
      faltando: [
        { chave: "f1", nome: "Amolador", detalhe: "", sugestao: "" },
        { chave: "f2", nome: " ", detalhe: "", sugestao: "" },
      ],
      insumos: [
        { chave: "i1", produtoId: "p1", quantidade: "3", detalhe: "" },
        { chave: "i2", produtoId: "", quantidade: "", detalhe: "" },
      ],
    });
    expect(e.observacao).toBe("manhã");
    expect(e.itens).toHaveLength(4);
    expect(e.itens[0]).toMatchObject({ bemId: "b1", motivo: "defeito_desgaste", detalhe: "x" });
    expect(e.itens[1]).toMatchObject({ bemId: "b2", motivo: null });
    expect(e.itens[2]).toMatchObject({ bemId: null, estado: "faltando", nome: "Amolador" });
    expect(e.itens[3]).toMatchObject({ tipo: "insumo", produtoId: "p1", quantidade: 3 });
  });

  it("descreve o apontamento e dá o selo de cada situação", () => {
    expect(textoDoApontamento(pend({}))).toBe("Funciona parcialmente · Falta peça · Sem o bico");
    expect(textoDoApontamento(pend({ tipo: "insumo", estado: null, motivo: null, quantidade: 2.5, detalhe: "" }))).toBe(
      "Faltam 2,5",
    );
    expect(seloDaPendencia(pend({}), "2026-12-10").estado).toBe("pendente");
    const conf = { situacao: "confirmada" as const, manutencaoId: "m1", manutencaoSituacao: "agendada" };
    expect(seloDaPendencia(pend({ ...conf, prazo: "2026-12-20" }), "2026-12-10")).toEqual({
      estado: "andamento",
      texto: "Manutenção até 20/12/2026",
    });
    expect(seloDaPendencia(pend({ ...conf, prazo: "2026-12-01" }), "2026-12-10").estado).toBe("atencao");
    expect(
      seloDaPendencia(pend({ ...conf, manutencaoSituacao: "realizada", prazo: "2026-12-01" }), "2026-12-10").estado,
    ).toBe("feito");
    expect(
      seloDaPendencia(pend({ situacao: "confirmada", estado: "faltando", prazo: "2026-12-20" }), "2026-12-10").texto,
    ).toBe("Aquisição até 20/12/2026");
    expect(
      seloDaPendencia(pend({ situacao: "confirmada", tipo: "insumo", solicitacaoRef: "r1" }), "2026-12-10").texto,
    ).toBe("Pedido urgente enviado");
  });
});
