import { Pgr as P } from "@cicluz/shared";
import { describe, expect, it } from "vitest";

// PGR, riscos e saneantes (DP bloco 13): regras puras de shared/src/dp/pgr.ts, usadas pelo servidor e pelas telas.

const comp = (id: string, nome: string, restrito: boolean, ativo = true, motivo = restrito ? "NR-15" : ""): P.Componente => ({
  id,
  nome,
  cas: null,
  restrito,
  motivo,
  ativo,
  versao: 1
});

describe("PGR: escala e tipos", () => {
  it("nível em 4 graus (D1) e tipos com psicossocial", () => {
    expect(P.NIVEIS.map((n) => n[1])).toEqual(["Baixo", "Médio", "Alto", "Muito alto"]);
    expect(P.TIPOS_DE_RISCO.map((t) => t[0])).toContain("psicossocial");
    expect(P.rotuloDoNivel("muito_alto")).toBe("Muito alto");
    expect(P.rotuloDoTipo("ergonomico")).toBe("Ergonômico");
  });

  it("riscos do cargo: o mais grave primeiro", () => {
    const base = { cargoChave: "ref:0", componenteId: null, medidas: "", epiPecas: [], versao: 1 };
    const lista: P.Risco[] = [
      { ...base, id: "1", tipo: "fisico", perigo: "Calor", nivel: "medio" },
      { ...base, id: "2", tipo: "psicossocial", perigo: "Metas", nivel: "alto" },
      { ...base, id: "3", tipo: "quimico", perigo: "Cloro", nivel: "alto" },
      { ...base, id: "4", cargoChave: "ref:1", tipo: "fisico", perigo: "Ruído", nivel: "muito_alto" }
    ];
    expect(P.riscosDoCargo(lista, "ref:0").map((r) => r.id)).toEqual(["3", "2", "1"]);
  });
});

describe("PGR: componente", () => {
  it("nome comparável sem acento, caixa e espaço duplo", () => {
    expect(P.chaveDoNome("  Hipoclorito  de SÓDIO ")).toBe("hipoclorito de sodio");
  });

  it("CAS: aceita sem traço e confere o dígito verificador", () => {
    expect(P.lerCas("7681529")).toBe("7681-52-9");
    expect(P.lerCas("")).toBeNull();
    expect(P.casValido("7681-52-9")).toBe(true);
    expect(P.casValido("7664-41-7")).toBe(true);
    expect(P.casValido("7681-52-8")).toBe(false);
  });

  it("restrito pede motivo; CAS inválido é recusado", () => {
    const ok = { nome: "Amônia", cas: "7664-41-7", restrito: true, motivo: "NR-15 anexo 11", ativo: true, versao: null };
    expect(P.componenteSchema.parse(ok).cas).toBe("7664-41-7");
    expect(P.componenteSchema.safeParse({ ...ok, motivo: "" }).success).toBe(false);
    expect(P.componenteSchema.safeParse({ ...ok, cas: "1234-56-0" }).success).toBe(false);
    expect(P.componenteSchema.parse({ ...ok, cas: "  " }).cas).toBeNull();
  });
});

describe("PGR: risco", () => {
  const base = { cargoChave: "ref:0", tipo: "quimico", perigo: "Cloro", nivel: "alto", componenteId: null, medidas: "", epiPecas: [], versao: null };
  it("só o químico leva componente; EPI sem repetir", () => {
    const id = "6f1c1d2e-3a4b-4c5d-8e6f-7a8b9c0d1e2f";
    expect(P.riscoSchema.safeParse({ ...base, componenteId: id }).success).toBe(true);
    expect(P.riscoSchema.safeParse({ ...base, tipo: "fisico", componenteId: id }).success).toBe(false);
    expect(P.riscoSchema.safeParse({ ...base, epiPecas: ["uni-60", "uni-60"] }).success).toBe(false);
    expect(P.riscoSchema.safeParse({ ...base, nivel: "critico" }).success).toBe(false);
  });
});

describe("saneante e alerta", () => {
  it("pendências: Anvisa, FDS e componentes (só aviso)", () => {
    expect(P.pendenciasDoSaneante({ registroAnvisa: "", fdsReferencia: " ", componentes: [] })).toEqual([
      "o nº de regularização na Anvisa",
      "a FDS",
      "os componentes"
    ]);
    expect(P.pendenciasDoSaneante({ registroAnvisa: "3.0000", fdsReferencia: "Pasta", componentes: ["a"] })).toEqual([]);
  });

  it("restritos da composição: só os ativos e restritos, por nome", () => {
    const cat = [comp("a", "Amônia", true), comp("b", "Água", false), comp("c", "Formol", true, false), comp("d", "Benzeno", true)];
    expect(P.restritosDaComposicao(["d", "a", "b", "c", "x"], cat).map((c) => c.nome)).toEqual(["Amônia", "Benzeno"]);
  });

  it("texto do alerta", () => {
    expect(P.textoDoAlerta("Limpa tudo", { componentes: [{ nome: "Amônia", motivo: "NR-15" }] })).toBe(
      "Limpa tudo contém componente restrito no PGR: Amônia (NR-15)."
    );
  });

  it("EPI do cadastro de tipos: só a categoria EPI, por nome; documento ilegível = nenhum", () => {
    const doc = JSON.stringify([
      { id: "uni-02", name: "TOUCA", category: "Boné ou Touca" },
      { id: "uni-61", name: "ÓCULOS", category: "EPI" },
      { id: "uni-60", name: "LUVA", category: "EPI" }
    ]);
    expect(P.episDoCadastro(doc)).toEqual([
      { id: "uni-60", nome: "LUVA" },
      { id: "uni-61", nome: "ÓCULOS" }
    ]);
    // O formato que a tela DES - Tipos de Uniforme grava de verdade: { version, tipos }.
    expect(P.episDoCadastro(JSON.stringify({ version: 1, tipos: JSON.parse(doc) as unknown }))).toEqual(P.episDoCadastro(doc));
    expect(P.episDoCadastro(JSON.stringify({ version: 1 }))).toEqual([]);
    expect(P.episDoCadastro("null")).toEqual([]);
    expect(P.episDoCadastro("{")).toEqual([]);
    expect(P.episDoCadastro(null)).toEqual([]);
  });
});
