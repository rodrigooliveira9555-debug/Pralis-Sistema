import { describe, expect, it } from "vitest";
import { indiceDaFicha } from "./indice-regras.ts";
import type { Grupo } from "./tipos.ts";

const zero = {
  education: 0,
  experience: 0,
  certificates: 0,
  technical: 0,
  behavior: 0,
  individual: 0,
  group: 0,
  collective: 0,
} as Record<Grupo, number>;

describe("ficha de cargos: índice e o que falta", () => {
  it("sem nada: identificação, todos os grupos e a ficha pendentes", () => {
    const s = indiceDaFicha({ cbo: "", missao: "", autonomia: "", porGrupo: zero, ficha: null });
    expect(s[0]).toEqual({
      id: "ficha-sec-identificacao",
      titulo: "Identificação e função",
      faltam: ["CBO", "Principal função", "Autonomia"],
    });
    expect(s).toHaveLength(10);
    expect(s.at(-1)!.faltam).toEqual(["Ficha do cargo ainda não preenchida"]);
  });
  it("ficha preenchida em parte: diz cada campo e cada seção de listas que falta", () => {
    const s = indiceDaFicha({
      cbo: "8483-05",
      missao: "Produzir pães",
      autonomia: "Média",
      porGrupo: { ...zero, education: 2 },
      ficha: {
        internalCode: "P1",
        leaderDirectJobId: "x",
        contractType: "CLT - MÊS",
        contract: "Exigido",
        primary: ["Assar"],
        unitIds: ["s1"],
      },
    });
    expect(s[0]!.faltam).toEqual([]);
    expect(s[1]!.faltam).toEqual([]);
    const ficha = s.at(-1)!.faltam;
    expect(ficha).toContain("Departamento / classificação");
    expect(ficha).not.toContain("Código interno do cargo");
    expect(ficha).not.toContain("Líder direto");
    expect(ficha).toContain("Regimento interno");
    expect(ficha).toContain("Atividades (3 campos vazios)");
    expect(ficha).toContain("Respeito e qualidade");
    expect(ficha).not.toContain("Áreas e setores do cargo");
    expect(ficha).toContain("Horários / escalas compatíveis");
  });
});
