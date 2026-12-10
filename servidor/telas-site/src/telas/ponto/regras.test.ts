import { describe, expect, it } from "vitest";
import type { PessoaNoDia } from "@cicluz/shared/dp/ponto-respostas.ts";
import * as R from "./regras.ts";

// Regras de tela do ponto (DP bloco 10). Dados fictícios.

const pessoa = (parcial: Partial<PessoaNoDia> = {}): PessoaNoDia => ({
  colaboradorId: "c1",
  nome: "Ana Teste",
  posto: "Balconista · Loja",
  horario: "Manhã",
  previsto: {
    tipo: "trabalho",
    posicoes: [
      { posicao: 1, hora: "06:00" },
      { posicao: 2, hora: "09:00" },
      { posicao: 3, hora: "09:30" },
      { posicao: 4, hora: "15:00" },
    ],
  },
  batidas: [{ id: "b1", hora: "09:05", nsr: 3, origem: "relogio" }],
  ajustes: [],
  dia: { situacao: "ambiguo", pendente: true, motivo: "Batidas diferentes das posições.", posicoes: [], sobras: [] },
  ...parcial,
});

describe("regras da tela do ponto", () => {
  it("datas: dia, mês, andar e virada de ano", () => {
    expect(R.rotuloDia("2026-11-30")).toBe("Segunda-feira 30/11/2026");
    expect(R.rotuloMes("2026-12")).toBe("Dezembro 2026");
    expect(R.andarDia("2026-12-31", 1)).toBe("2027-01-01");
    expect(R.andarMes("2026-01", -1)).toBe("2025-12");
  });

  it("origem do dia: relógio, exemplo, os dois ou nenhum", () => {
    expect(R.textoOrigens([])).toMatch(/Nenhuma/);
    expect(R.textoOrigens(["relogio"])).toMatch(/relógio/);
    expect(R.textoOrigens(["exemplo"])).toMatch(/arquivo de exemplo/);
    expect(R.textoOrigens(["exemplo", "relogio"])).toMatch(/relógio e arquivo de exemplo/);
  });

  it("previsto em horas; folga e sem horário numa célula só", () => {
    expect(R.linhaPrevista(pessoa())).toEqual({ horas: ["06:00", "09:00", "09:30", "15:00"] });
    expect(R.linhaPrevista(pessoa({ previsto: { tipo: "folga" } }))).toEqual({ texto: "Folga" });
    expect(R.linhaPrevista(pessoa({ previsto: { tipo: "sem_horario", motivo: "Sem posto." } }))).toEqual({
      texto: "Sem posto.",
    });
  });

  it("realizado mostra as batidas brutas; sem batida diz se o arquivo já cobre o dia", () => {
    expect(R.textoRealizado(pessoa(), true)).toBe("09:05");
    expect(R.textoRealizado(pessoa({ batidas: [] }), true)).toBe("Sem batida");
    expect(R.textoRealizado(pessoa({ batidas: [] }), false)).toBe("Aguardando importação");
    expect(R.temExemplo(pessoa({ batidas: [{ id: "b", hora: "06:00", nsr: 1, origem: "exemplo" }] }))).toBe(true);
  });

  it("ajustado marca o que foge e mostra o ajuste", () => {
    const base = { posicao: 1 as const, previsto: "06:00", batidaId: null, diferenca: null, ajuste: null };
    expect(R.celulaAjustada({ ...base, hora: null, estado: "sem_marcacao" })).toMatchObject({
      texto: "Sem marcação",
      alerta: true,
    });
    expect(R.celulaAjustada({ ...base, hora: "06:12", diferenca: 12, estado: "fora" })).toMatchObject({
      alerta: true,
      dica: /\+12/,
    });
    const ajuste = {
      id: "a",
      posicao: 1 as const,
      tipo: "horario_informado" as const,
      batidaId: null,
      hora: "06:00",
      motivo: "Relógio parado",
      porNome: "Rita",
      criadoEm: "2026-12-01T10:00:00Z",
    };
    expect(R.celulaAjustada({ ...base, hora: "06:00", estado: "ajuste_informado", ajuste })).toEqual({
      texto: "06:00 (ajuste)",
      alerta: false,
      dica: "Ajuste: Relógio parado (Rita)",
    });
    expect(R.celulaAjustada(undefined).texto).toBe("—");
  });

  it("pendências são só os dias pendentes", () => {
    const ok = pessoa({
      colaboradorId: "c2",
      dia: { situacao: "ok", pendente: false, motivo: null, posicoes: [], sobras: [] },
    });
    expect(R.pendencias([pessoa(), ok]).map((p) => p.colaboradorId)).toEqual(["c1"]);
  });
});
