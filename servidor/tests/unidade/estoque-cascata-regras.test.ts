import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import {
  acoesDaCascata,
  avisoDeCapacidade,
  capacidadeNoBem,
  conferirNiveis,
  niveisDoProduto,
  prontoEmDaTransferencia,
  saldosDosNiveis,
  type NivelCascata
} from "@cicluz/shared";

// Estoque em cascata (Bloco D, PDF de 09/12/2026, seção 6.2): congelado → resfriado. Produto e bens fictícios.
const nivel = (id: string, ordem: number, extra: Partial<NivelCascata> = {}): NivelCascata => ({
  id, ordem, nome: id, minimo: null, maximo: null, bemId: null, setorId: null, tempoAlimentacaoH: null, ...extra
});
const congelado = nivel("congelado", 1, { minimo: 20, maximo: 60 });
const resfriado = nivel("resfriado", 2, { tempoAlimentacaoH: 12 });
const agora = new Date("2026-12-11T10:00:00Z");

describe("níveis do produto", () => {
  it("o último nível lê o mínimo e o máximo do produto (fonte única da P-71 b)", () => {
    const n = niveisDoProduto([resfriado, congelado], { estoqueMin: "10", estoqueMax: 30 });
    expect(n.map((x) => x.id)).toEqual(["congelado", "resfriado"]);
    expect(n[1]).toMatchObject({ minimo: 10, maximo: 30 });
    expect(n[0]).toMatchObject({ minimo: 20, maximo: 60 });
  });
  it("um nível só não é cascata", () => {
    expect(niveisDoProduto([congelado], { estoqueMin: 1 })).toEqual([]);
  });
});

describe("conferir os níveis", () => {
  it("vazio vale (sem cascata) e um nível só não", () => {
    expect(conferirNiveis([])).toEqual([]);
    expect(conferirNiveis([{ nome: "Congelado" }])[0]?.campo).toBe("niveis");
  });
  it("nome obrigatório, sem repetir (sem diferença de acento e caixa)", () => {
    const e = conferirNiveis([{ nome: "Resfriado" }, { nome: "  resfriádo " }]);
    expect(e).toEqual([expect.objectContaining({ indice: 1, campo: "nome" })]);
    expect(conferirNiveis([{ nome: "" }, { nome: "B" }])[0]).toMatchObject({ indice: 0, campo: "nome" });
  });
  it("máximo maior ou igual ao mínimo nos níveis de cima; o último não confere (é o do produto)", () => {
    expect(conferirNiveis([{ nome: "A", minimo: 10, maximo: 5 }, { nome: "B", minimo: 10, maximo: 5 }])).toEqual([
      expect.objectContaining({ indice: 0, campo: "maximo" })
    ]);
  });
  it("o nível 1 é alimentado pela produção: sem tempo de alimentação", () => {
    expect(conferirNiveis([{ nome: "A", tempoAlimentacaoH: 2 }, { nome: "B", tempoAlimentacaoH: 12 }])).toEqual([
      expect.objectContaining({ indice: 0, campo: "tempoAlimentacaoH" })
    ]);
    expect(conferirNiveis([{ nome: "A" }, { nome: "B", tempoAlimentacaoH: 0 }])[0]).toMatchObject({ indice: 1, campo: "tempoAlimentacaoH" });
  });
});

describe("saldo por nível", () => {
  it("os de cima somam os movimentos; o último é o total menos os de cima; o que chega fica separado", () => {
    const s = saldosDosNiveis(
      [congelado, resfriado],
      [
        { nivelId: "congelado", soma: 25, chegando: [] },
        { nivelId: "resfriado", soma: 0, chegando: [{ quantidade: 5, disponivelEm: "2026-12-11T20:00:00Z" }, { quantidade: 3, disponivelEm: "2026-12-11T09:00:00Z" }] }
      ],
      40,
      agora
    );
    expect(s).toEqual([
      { nivelId: "congelado", saldo: 25, chegando: 0, disponivel: 25, prontoEm: null },
      { nivelId: "resfriado", saldo: 15, chegando: 5, disponivel: 10, prontoEm: "2026-12-11T20:00:00Z" }
    ]);
  });
});

describe("o que a cascata pede", () => {
  const niveis = niveisDoProduto([congelado, resfriado], { estoqueMin: 10, estoqueMax: 30 });
  const saldos = (c: number, r: number, chegandoR = 0) => [
    { nivelId: "congelado", saldo: c, chegando: 0, disponivel: c, prontoEm: null },
    { nivelId: "resfriado", saldo: r, chegando: chegandoR, disponivel: r - chegandoR, prontoEm: null }
  ];
  it("resfriado abaixo do mínimo pede transferência do congelado, até o máximo", () => {
    const a = acoesDaCascata(niveis, saldos(40, 4));
    expect(a.transferencias).toEqual([{ deNivelId: "congelado", paraNivelId: "resfriado", quantidade: 26, falta: 0, horas: 12 }]);
    expect(a.producao).toBeNull();
  });
  it("o que já está chegando conta: não pede de novo", () => {
    expect(acoesDaCascata(niveis, saldos(40, 12, 8)).transferencias).toEqual([]);
  });
  it("transfere no máximo o que o congelado tem; o resto é falta", () => {
    expect(acoesDaCascata(niveis, saldos(6, 4)).transferencias[0]).toMatchObject({ quantidade: 6, falta: 20 });
  });
  it("congelado abaixo do mínimo pede a ordem de produção até o máximo, contando o que já está em produção", () => {
    expect(acoesDaCascata(niveis, saldos(15, 20)).producao).toEqual({ nivelId: "congelado", quantidade: 45 });
    expect(acoesDaCascata(niveis, saldos(15, 20), { emProducao: 10 }).producao).toBeNull();
  });
  it("consumo por hora (RN14, P-75, ainda sem regra): ausente = 0; com ele, dispara antes, pelo tempo de alimentação", () => {
    expect(acoesDaCascata(niveis, saldos(40, 12)).transferencias).toEqual([]);
    const a = acoesDaCascata(niveis, saldos(40, 12), { consumoHora: () => 1 });
    expect(a.transferencias[0]).toMatchObject({ quantidade: 30 }); // projetado 12 − 1 × 12 h = 0 → até 30
  });
  it("nível sem mínimo não pede nada", () => {
    const semMin = niveisDoProduto([nivel("c", 1), nivel("r", 2)], {});
    expect(acoesDaCascata(semMin, [])).toEqual({ transferencias: [], producao: null });
  });
});

describe("transferência feita", () => {
  it("fica pronta no fim do tempo de alimentação", () => {
    expect(prontoEmDaTransferencia(agora, 12)).toBe("2026-12-11T22:00:00.000Z");
    expect(prontoEmDaTransferencia(agora, null)).toBeNull();
  });
});

describe("D4: o máximo cabe no bem?", () => {
  const freezer = { nome: "Freezer 2", ciclos: [{ unidade: "UTS", maximo: 10, utensilioId: "caixa" }] };
  it("pelo utensílio: 10 caixas × 48 = 480 un", () => {
    expect(capacidadeNoBem(freezer, "un", { porUtensilio: (u) => (u === "caixa" ? 48 : null) })).toEqual({ capacidade: 480, motivo: "" });
    expect(avisoDeCapacidade({ nome: "Congelado", maximo: 500 }, freezer, "un", { porUtensilio: () => 48 })).toContain("não cabe em Freezer 2");
    expect(avisoDeCapacidade({ nome: "Congelado", maximo: 480 }, freezer, "un", { porUtensilio: () => 48 })).toBe("");
  });
  it("kg, g e un ↔ kg pelo peso da unidade", () => {
    expect(capacidadeNoBem({ ciclos: [{ unidade: "G", maximo: 5000 }] }, "kg").capacidade).toBe(5);
    expect(capacidadeNoBem({ ciclos: [{ unidade: "KG", maximo: 40 }] }, "un", { pesoUnidadeKg: 0.2 }).capacidade).toBe(200);
  });
  it("sem dado para converter: avisa que não deu para conferir (não trava)", () => {
    expect(avisoDeCapacidade({ nome: "Resfriado", maximo: 10 }, { nome: "Geladeira", ciclos: [{ unidade: "LT", maximo: 300 }] }, "kg")).toContain("litro");
    expect(avisoDeCapacidade({ nome: "Resfriado", maximo: 10 }, { nome: "Geladeira", ciclos: [] }, "kg")).toContain("sem capacidade cadastrada");
    expect(avisoDeCapacidade({ nome: "Resfriado", maximo: null }, freezer, "un")).toBe("");
  });
});

it("regras da cascata: arquivo gerado para o site igual à fonte", () => {
  const script = fileURLToPath(new URL("../../scripts/gerar-regras-cascata.mjs", import.meta.url));
  expect(() => execFileSync(process.execPath, [script, "--conferir"], { stdio: "pipe" })).not.toThrow();
});
