import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { ProducaoDominio as D } from "@cicluz/shared";

// Regras puras da Produção (P-97, entrega 6, parte 2): servidor/shared/src/producao/producao-dominio.ts é a fonte única; o site antigo usa a
// cópia gerada dist/producao/dominio.js (os casos completos rodam em tests/producao-dominio.cjs, contra a cópia). Aqui: a cópia está igual
// à fonte e as regras que as telas React e o servidor vão usar valem no TypeScript. Dados fictícios.
describe("regras da Produção", () => {
  it("arquivo gerado dist/producao/dominio.js igual à fonte", () => {
    const script = fileURLToPath(new URL("../../scripts/gerar-regras-producao.mjs", import.meta.url));
    expect(() => execFileSync(process.execPath, [script, "--conferir"], { stdio: "pipe" })).not.toThrow();
  });

  it("do estoque primeiro; o que falta vira produção arredondada pela regra da Ficha", () => {
    const regra = { minimo: 18, multiplo: true, maximo: 216 };
    expect(D.aProduzir(54, 10, regra)).toEqual({ doEstoque: 10, produzir: 54 });
    expect(D.aProduzir(54, 100, regra)).toEqual({ doEstoque: 54, produzir: 0 });
    expect(D.sugestaoReposicao(3, regra, { estoqueMin: 10, estoqueMax: 40 })).toBe(54);
    expect(D.sugestaoReposicao(12, regra, { estoqueMin: 10, estoqueMax: 40 })).toBe(0);
  });

  it("situação da ordem pelas etapas e relatório pela data de entrega (rascunho e cancelado não entram)", () => {
    expect([D.situacaoOrdem({ etapas: [] }), D.situacaoOrdem({ etapas: [{ inicio: 1 }] }), D.situacaoOrdem({ etapas: [{ inicio: 1, fim: 2 }] }), D.situacaoOrdem({ status: "cancelada" })]).toEqual([
      "aguardando",
      "em_producao",
      "pronta",
      "cancelada"
    ]);
    const pedidos = [
      { status: "abastecido", dataEntrega: "2026-12-10", itens: [{ produtoId: "pa", quantidade: 54, real: 50, recebido: 49, sobra: 3, descarte: 1 }] },
      { status: "rascunho", dataEntrega: "2026-12-10", itens: [{ produtoId: "pa", quantidade: 10 }] }
    ];
    const ordens = [{ status: "ativa", dataEntrega: "2026-12-10", produtoId: "pa", quantidade: 54, etapas: [{ inicio: 1, fim: 2 }] }];
    expect(D.relatorio(pedidos, ordens, "2026-12-01", "2026-12-31")).toEqual([
      { produtoId: "pa", pedido: 54, produzido: 54, real: 49, sobra: 3, descarte: 1, desperdicio: 0.0204 }
    ]);
  });

  it("janela sugerida dentro do dia e turno pela hora em que a janela começa", () => {
    expect(D.janelaSugerida(new Date(2026, 0, 1, 7), 2)).toEqual({ de: "08:00", ate: "10:00" });
    expect(D.janelaSugerida(new Date(2026, 0, 1, 23), 2)).toEqual({ de: "22:00", ate: "23:00" });
    expect(["05:00", "14:00", "22:00"].map(D.turnoDe)).toEqual(["Manhã", "Tarde", "Fora do turno"]);
  });

  it("cronograma: a massa base antes das outras ordens do pedido; o equipamento faz uma coisa por vez", () => {
    const etapa = (numero: number, tempo: number, patrimonioId: string) => ({ numero, processo: "p" + numero, tempo, recursos: [{ patrimonioId, acompanhamento: 1 }] });
    const c = D.cronograma(
      [
        { id: "o1", numero: 2, janelaDe: "06:00", origem: "pedido", pedidoId: "pp1", etapas: [etapa(1, 20, "m1")] },
        { id: "o0", numero: 1, janelaDe: "06:00", origem: "massa_base", pedidoId: "pp1", etapas: [etapa(1, 15, "m1")] }
      ],
      { inicioMin: 300 }
    );
    expect(c.linhas.map((l) => [l.ordemId, l.inicioMin, l.fimMin])).toEqual([
      ["o0", 300, 315],
      ["o1", 315, 335]
    ]);
    expect(c.fimMin).toBe(335);
  });
});
