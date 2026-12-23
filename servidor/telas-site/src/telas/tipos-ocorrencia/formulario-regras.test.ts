import { describe, expect, it } from "vitest";
import * as F from "./formulario-regras.ts";
import { doAparelho } from "./transferencia.ts";

const campos = (extra: Partial<F.Campos> = {}): F.Campos => ({ ...F.VAZIO, ...extra });
const HORARIOS = "Cumprimento de Horários e Disciplina";

describe("grupo sugerido", () => {
  it("preenche só quando está vazio, pela categoria", () => {
    expect(F.comGrupoSugerido(campos({ tipo: "ADVERTÊNCIA" }), HORARIOS).grupo).toBe("A");
    expect(F.comGrupoSugerido(campos({ tipo: "ADVERTÊNCIA", grupo: "C", nivel: "leve" }), HORARIOS)).toMatchObject({
      grupo: "C",
      nivel: "leve",
    });
    expect(F.comGrupoSugerido(campos({ tipo: "ADVERTÊNCIA" }), "Categoria da empresa").grupo).toBe("");
  });
  it("tipo que só existe no E passa para o E; tipo disciplinar sai do E", () => {
    expect(F.comGrupoSugerido(campos({ tipo: "FÉRIAS", grupo: "A", nivel: "grave" }), "")).toMatchObject({
      grupo: "E",
      nivel: "",
    });
    expect(F.comGrupoSugerido(campos({ tipo: "SUSPENSÃO", grupo: "E", nivel: "registro" }), "")).toMatchObject({
      grupo: "",
      nivel: "",
    });
  });
});

describe("nível conforme o grupo", () => {
  it("troca de grupo mantém o nível que vale e limpa o que não vale", () => {
    expect(F.niveisDoGrupo("E")).toEqual(["registro", "positiva"]);
    expect(F.nivelQueVale("B", "medio")).toBe("medio");
    expect(F.nivelQueVale("E", "medio")).toBe("");
    expect(F.nivelQueVale("A", null)).toBe("");
  });
});

describe("pendência do cadastro", () => {
  const completo = campos({ tipo: "ADVERTÊNCIA", grupo: "A", nivel: "leve", cat: "c1", sub: "s1", doc: "none" });
  it("segue a ordem dos campos e libera o completo", () => {
    expect(F.pendencia(campos(), "", "")).toBe("Selecione o tipo de ocorrência.");
    expect(F.pendencia({ ...completo, grupo: "" }, "", "")).toBe("Selecione o grupo.");
    expect(F.pendencia({ ...completo, cat: F.NOVA }, " ", "")).toBe("Informe o nome da nova categoria.");
    expect(F.pendencia({ ...completo, sub: F.NOVA }, "", "")).toBe("Informe o nome da nova subcategoria.");
    expect(F.pendencia({ ...completo, doc: "" }, "", "")).toContain("Selecione o tipo de documento");
    expect(F.pendencia(completo, "", "")).toBeNull();
  });
  it("a regra do servidor também vale: disciplinar não entra no grupo E", () => {
    expect(F.pendencia({ ...completo, grupo: "E", nivel: "" }, "", "")).not.toBeNull();
  });
});

describe("orientação recomendada", () => {
  it("aparece numa linha e, sem mexer, grava com as quebras de antes", () => {
    const original = "Converse antes.\nRegistre a conversa. ";
    expect(F.umaLinha(original)).toBe("Converse antes. Registre a conversa.");
    expect(F.orientacaoParaGravar("Converse antes. Registre a conversa.", original)).toBe(original.trim());
    expect(F.orientacaoParaGravar(" Outra ", original)).toBe("Outra");
  });
});

describe("catálogo guardado no aparelho", () => {
  it("vira linhas do servidor; sem grupo conhecido, tipo ou id fica de fora e é contado", () => {
    const antigo = { id: "a1", type: "ADVERTÊNCIA", name: HORARIOS, catId: "c1", subId: "s1", subcategory: "Atraso" };
    const { linhas, ignorados } = doAparelho([
      { ...antigo, docCatId: "none", config: { severity: "Moderado", needsDP: true } },
      { ...antigo, id: "a2", name: "Categoria da empresa" },
      { ...antigo, id: "a3", type: "OUTRO" },
      null,
    ]);
    expect(ignorados).toBe(3);
    expect(linhas).toHaveLength(1);
    expect(linhas[0]).toMatchObject({
      id: "a1",
      tipo: "advertencia",
      grupo: "A",
      nivel: "medio",
      documentoId: null,
      exigeDp: true,
      exigeJuridico: false,
      ativo: true,
    });
  });
});
