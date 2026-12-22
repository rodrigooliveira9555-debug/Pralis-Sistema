import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { AcoesDeTela, AgendaExibicao as E } from "@cicluz/shared";

// Regras de exibição da Agenda (shared/src/agenda/exibicao.ts, Agenda em React parte A1). Os 125 casos completos rodam em
// tests/agenda-dominio.cjs sobre o dist/agenda/dominio.js, que é GERADO desta fonte; aqui, que o arquivo está igual à fonte e alguns casos.
const AGORA = new Date(2026, 11, 22, 10, 0);

describe("exibição da agenda", () => {
  it("arquivo gerado dist/agenda/dominio.js igual à fonte", () => {
    const script = fileURLToPath(new URL("../../scripts/gerar-dominio-agenda.mjs", import.meta.url));
    expect(() => execFileSync(process.execPath, [script, "--conferir"], { stdio: "pipe" })).not.toThrow();
  }, 30000); // abre outro Node e compila: com a máquina cheia passa dos 5 s do Vitest

  it("as ações por tela são as mesmas que o site conta (dist/agenda/rotina.js)", () => {
    const rotina = readFileSync(fileURLToPath(new URL("../../../dist/agenda/rotina.js", import.meta.url)), "utf8");
    const literal = /const ACOES_POR_TELA = (\{[\s\S]*?\r?\n {2}\});/.exec(rotina)?.[1];
    expect(literal).toBeTruthy();
    expect(AcoesDeTela.ACOES_POR_TELA).toEqual(new Function("return " + literal)());
  });

  it("listas automáticas e contagens", () => {
    const itens = [
      { id: "a", titulo: "Atrasado", data: "2026-12-20" },
      { id: "b", titulo: "Hoje à tarde", data: "2026-12-22", hora: "15:00", sinalizado: true },
      { id: "c", titulo: "Semana que vem", data: "2026-12-29" },
      { id: "d", titulo: "Sem data" },
      { id: "e", titulo: "Feito", data: "2026-12-21", concluida: true },
    ];
    expect(E.contagens(itens, AGORA)).toEqual({ hoje: 2, programados: 3, todos: 4, sinalizados: 1, atrasados: 1, atribuidos: 0, concluidos: 1 });
    expect(E.agrupar(E.filtrar(itens, { automatica: "hoje" }, AGORA), "hoje", AGORA).map((g) => g.titulo)).toEqual(["Atrasados", "Tarde"]);
  });

  it("escrever do jeito que se fala", () => {
    expect(E.interpretar("Ligar para o contador amanhã às 10 #financeiro !", AGORA)).toEqual({
      titulo: "Ligar para o contador",
      data: "2026-12-23",
      hora: "10:00",
      etiquetas: ["financeiro"],
      prioridade: "alta",
    });
  });

  it("textos de data", () => {
    expect(E.rotuloData("2026-12-23", AGORA)).toBe("Amanhã");
    expect(E.tituloDia("2026-12-22")).toBe("Terça-feira, 22 de dezembro");
    expect(E.tituloSemana("2026-12-30")).toBe("27 de dezembro a 2 de janeiro");
  });
});
