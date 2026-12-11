import { describe, expect, it } from "vitest";
import type { PendenciaLinha } from "@cicluz/shared/dp/avaliacao-setor-regras.ts";
import { casaFiltro, emAberto, ordenarAndamento, resumoDaAvaliacao, setoresDasPendencias } from "./painel.ts";

// Dados fictícios.
const HOJE = "2026-12-10";
const base: PendenciaLinha = {
  id: "x",
  avaliacaoId: "a1",
  localId: "copa",
  setor: "Copa",
  avaliadoEm: "2026-12-09T10:00:00.000Z",
  avaliadoPor: "Ana",
  tipo: "bem",
  bemId: "b1",
  produtoId: null,
  nome: "Forno",
  estado: "nao_funciona",
  motivo: "falta_peca",
  detalhe: "",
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
};
const p = (o: Partial<PendenciaLinha>): PendenciaLinha => ({ ...base, ...o });

const lista = [
  p({ id: "1" }),
  p({ id: "2", tipo: "insumo", bemId: null, produtoId: "farinha", nome: "Farinha", estado: null, quantidade: 2 }),
  p({
    id: "3",
    estado: "parcial",
    situacao: "confirmada",
    prazo: "2026-12-08",
    manutencaoId: "m1",
    manutencaoSituacao: "agendada",
  }),
  p({
    id: "4",
    estado: "parcial",
    situacao: "confirmada",
    prazo: "2026-12-20",
    manutencaoId: "m2",
    manutencaoSituacao: "agendada",
  }),
  p({ id: "5", situacao: "confirmada", prazo: "2026-12-01", manutencaoId: "m3", manutencaoSituacao: "realizada" }),
  p({
    id: "6",
    localId: "caixa",
    setor: "Caixa",
    estado: "faltando",
    bemId: null,
    situacao: "confirmada",
    prazo: "2026-12-15",
  }),
  p({ id: "7", tipo: "insumo", situacao: "confirmada", solicitacaoRef: "r1", estado: null }),
];

describe("avaliação do setor: resumo e andamento", () => {
  it("em aberto: pendente, manutenção agendada e aquisição; feita e pedido enviado não", () => {
    expect(lista.filter(emAberto).map((x) => x.id)).toEqual(["1", "2", "3", "4", "6"]);
  });

  it("conta pendentes, bens por estado, manutenções, aquisições, vencidas e o próximo prazo", () => {
    expect(resumoDaAvaliacao(lista, HOJE)).toEqual({
      pendentes: 2,
      parcial: 2,
      parado: 1,
      faltando: 1,
      insumos: 1,
      manutencoes: 2,
      aquisicoes: 1,
      vencidas: 1,
      proximoPrazo: "2026-12-15",
    });
  });

  it("andamento: a vencida primeiro, depois o prazo mais perto, o resolvido no fim", () => {
    const andamento = lista.filter((x) => x.situacao === "confirmada");
    expect(ordenarAndamento(andamento, HOJE).map((x) => x.id)).toEqual(["3", "6", "4", "5", "7"]);
  });

  it("filtros por setor e tipo; setores pelo nome", () => {
    expect(lista.filter((x) => casaFiltro(x, { setor: "caixa", tipo: "" })).map((x) => x.id)).toEqual(["6"]);
    expect(lista.filter((x) => casaFiltro(x, { setor: "", tipo: "insumo" })).map((x) => x.id)).toEqual(["2", "7"]);
    expect(lista.filter((x) => casaFiltro(x, { setor: "", tipo: "faltando" })).map((x) => x.id)).toEqual(["6"]);
    expect(setoresDasPendencias(lista)).toEqual([
      { id: "caixa", nome: "Caixa" },
      { id: "copa", nome: "Copa" },
    ]);
  });
});
