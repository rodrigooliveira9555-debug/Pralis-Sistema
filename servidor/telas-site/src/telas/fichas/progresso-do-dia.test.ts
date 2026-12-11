import { describe, expect, it } from "vitest";
import { progressoDaCopia, type ProgressoDaPessoa } from "@cicluz/shared/dp/rotina-setor-regras.ts";
import { pessoasDoDia, resumoDoDia, seloDoDia, textoDoDia } from "./progresso-do-dia.ts";

// Dados fictícios.
const HOJE = "2026-12-11";
const at = (...marcadas: boolean[]) => marcadas.map((concluida) => ({ concluida }));
const pessoa = (usuarioId: string, nome: string, p: ReturnType<typeof progressoDaCopia>): ProgressoDaPessoa => ({
  usuarioId,
  nome,
  ...p,
});

describe("rotina do setor: progresso de hoje de cada pessoa", () => {
  it("a cópia em hoje mostra o que foi marcado; depois de hoje, já fez; antes de hoje, ficou para trás", () => {
    expect(progressoDaCopia({ data: HOJE, atividades: at(false, false) }, HOJE)).toMatchObject({
      situacao: "nao-comecou",
      feitas: 0,
      total: 2,
    });
    expect(progressoDaCopia({ data: HOJE, atividades: at(true, false, true) }, HOJE)).toMatchObject({
      situacao: "andamento",
      feitas: 2,
      total: 3,
    });
    expect(
      progressoDaCopia({ data: "2026-12-12", atividades: at(false, false) }, HOJE, "2026-12-11T12:42:00.000Z"),
    ).toEqual({
      situacao: "feita",
      feitas: 2,
      total: 2,
      dia: HOJE,
      concluidaEm: "2026-12-11T12:42:00.000Z",
    });
    expect(progressoDaCopia({ data: "2026-12-09", atividades: at(true, false) }, HOJE)).toMatchObject({
      situacao: "atrasada",
      feitas: 1,
      dia: "2026-12-09",
    });
  });

  it("atrasada primeiro, depois quem não começou, quem está fazendo e quem terminou; com o setor de cada rotina", () => {
    const l = pessoasDoDia([
      {
        setor: "Padaria",
        progresso: [pessoa("a", "Ana", progressoDaCopia({ data: "2026-12-12", atividades: at(true) }, HOJE))],
      },
      {
        setor: "Caixa",
        progresso: [
          pessoa("b", "Bia", progressoDaCopia({ data: HOJE, atividades: at(true, false) }, HOJE)),
          pessoa("c", "Caio", progressoDaCopia({ data: "2026-12-10", atividades: at(false) }, HOJE)),
          pessoa("d", "Davi", progressoDaCopia({ data: HOJE, atividades: at(false) }, HOJE)),
        ],
      },
    ]);
    expect(l.map((p) => [p.nome, p.setor, p.situacao])).toEqual([
      ["Caio", "Caixa", "atrasada"],
      ["Davi", "Caixa", "nao-comecou"],
      ["Bia", "Caixa", "andamento"],
      ["Ana", "Padaria", "feita"],
    ]);
    expect(resumoDoDia(l, HOJE)).toBe(
      "Hoje, 11/12: 1 de 4 pessoas concluíram · 1 atrasada · 1 em andamento · 1 não começou",
    );
    expect(seloDoDia(l[0]!)).toEqual({ estado: "atencao", texto: "Atrasada desde 10/12" });
    expect(seloDoDia(l[2]!)).toEqual({ estado: "andamento", texto: "Em andamento" });
    expect(textoDoDia(l[2]!)).toBe("Caixa · 1 de 2 atividades");
    expect(textoDoDia(l[3]!)).toMatch(/^Padaria · (concluiu às \d{2}:\d{2}|1 de 1 atividade)$/);
  });

  it("uma pessoa só (a rotina da vaga): o nome e como ela está, sem '1 de 1'", () => {
    const l = pessoasDoDia([
      {
        setor: "Caixa",
        progresso: [pessoa("b", "Bia", progressoDaCopia({ data: HOJE, atividades: at(false) }, HOJE))],
      },
    ]);
    expect(resumoDoDia(l, HOJE)).toBe("Hoje, 11/12: Bia · Não começou");
  });
});
