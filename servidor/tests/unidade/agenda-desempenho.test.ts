import { describe, expect, it } from "vitest";
import { AgendaDesempenho as D, type DesempenhoPessoa } from "@cicluz/shared";

// Agenda › Desempenho (migração para React, 22/12/2026): as contas da tela, com os resultados da tela antiga (dist/agenda/rotina.js).
const pessoa = (x: Partial<DesempenhoPessoa> = {}): DesempenhoPessoa => ({
  usuarioId: "u1",
  nome: "Pessoa Teste",
  recebidas: 6,
  noPrazo: 3,
  foraDoPrazo: 1,
  naoFeitas: 0,
  emAberto: 2,
  tempoMedioRespostaHoras: 1.5,
  minutosForaExpediente: 90,
  diasForaSemExpediente: 1,
  minutosPorRemuneracao: {},
  ...x,
});

describe("Agenda › Desempenho: o período dos atalhos", () => {
  it("Este mês: do dia 1 ao último dia", () => {
    expect(D.periodoDoAtalho("mes", "2026-02-14")).toEqual({
      de: "2026-02-01",
      ate: "2026-02-28",
    });
    expect(D.periodoDoAtalho("mes", "2028-02-29")).toEqual({
      de: "2028-02-01",
      ate: "2028-02-29",
    });
  });
  it("Mês passado: o mês inteiro de antes, também na virada do ano", () => {
    expect(D.periodoDoAtalho("anterior", "2026-03-31")).toEqual({
      de: "2026-02-01",
      ate: "2026-02-28",
    });
    expect(D.periodoDoAtalho("anterior", "2027-01-10")).toEqual({
      de: "2026-12-01",
      ate: "2026-12-31",
    });
  });
  it("Últimos 7 dias: hoje e os seis de antes", () => {
    expect(D.periodoDoAtalho("7", "2026-03-03")).toEqual({
      de: "2026-02-25",
      ate: "2026-03-03",
    });
  });
  it("Confere o período antes de pedir ao servidor", () => {
    expect(D.conferirPeriodo({ de: "2026-03-02", ate: "2026-03-01" })).toBe(
      "O fim do período deve ser depois do início.",
    );
    expect(D.conferirPeriodo({ de: "", ate: "2026-03-01" })).toBe("Informe as duas datas do período.");
    expect(D.conferirPeriodo({ de: "2026-03-01", ate: "2026-03-01" })).toBe("");
  });
});

describe("Agenda › Desempenho: o cartão da pessoa", () => {
  it("% no prazo entre as concluídas; nada concluído = null", () => {
    expect(D.percentualNoPrazo(pessoa())).toBe(75);
    expect(D.percentualNoPrazo(pessoa({ noPrazo: 2, foraDoPrazo: 1 }))).toBe(67);
    expect(D.percentualNoPrazo(pessoa({ noPrazo: 0, foraDoPrazo: 0 }))).toBeNull();
  });
  it("Os textos de antes", () => {
    expect(D.minutosTexto(45)).toBe("45 min");
    expect(D.minutosTexto(120)).toBe("2 h");
    expect(D.minutosTexto(90)).toBe("1 h 30 min");
    expect(D.iniciais("Ana Maria Teste")).toBe("AM");
    expect(D.iniciais("")).toBe("?");
    expect(D.textoRecebidas(1)).toBe("1 compromisso recebido");
    expect(D.textoRecebidas(6)).toBe("6 compromissos recebidos");
    expect(D.textoRespostaMedia(1.5)).toBe("1,5 h");
    expect(D.textoRespostaMedia(null)).toBe("—");
    expect(D.textoForaDoExpediente(pessoa())).toBe("1 h 30 min + 1 dia de folga");
    expect(D.textoForaDoExpediente(pessoa({ minutosForaExpediente: 0, diasForaSemExpediente: 0 }))).toBe("0 min");
    expect(D.descricaoDaBarra(pessoa())).toBe("3 no prazo, 1 fora do prazo, 0 não feitas, 2 em aberto");
  });
});
