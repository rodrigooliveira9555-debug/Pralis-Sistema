import { Ocorrencias as O } from "@cicluz/shared";
import { describe, expect, it } from "vitest";

// Catálogo, escada e avisos das ocorrências (DP bloco 08c): as mesmas regras na tela (servidor/telas-site/src/telas/tipos-ocorrencia) e no servidor.
const C = O.Catalogo;
const linha = (x: Partial<O.Catalogo.LinhaCatalogo> = {}): O.Catalogo.LinhaCatalogo => ({
  tipo: "advertencia",
  grupo: "A",
  nivel: "leve",
  categoriaId: "cat-1",
  categoriaNome: "Cumprimento de Horários e Disciplina",
  orientacao: null,
  ...x
});

describe("catálogo: grupos e níveis da especificação (o que o banco também recusa)", () => {
  it("A–D com Leve/Médio/Grave; E só declaração e falta justificada, com Registro ou Positiva", () => {
    expect(C.errosDaLinha(linha())).toEqual([]);
    expect(C.errosDaLinha(linha({ nivel: "registro" }))).toHaveLength(1);
    expect(C.errosDaLinha(linha({ grupo: "E" }))).toHaveLength(2);
    expect(C.errosDaLinha(linha({ grupo: "E", tipo: "falta_justificada", nivel: "registro" }))).toEqual([]);
    expect(C.errosDaLinha(linha({ grupo: "E", tipo: "declaracao", nivel: null }))).toEqual([]);
    expect(C.errosDaLinha(linha({ categoriaId: null }))).toHaveLength(1);
  });
  it("08d: os seis tipos novos só no grupo E, com Registro ou Positiva", () => {
    for (const tipo of C.TIPOS_SO_GRUPO_E) {
      expect(C.errosDaLinha(linha({ grupo: "E", tipo, nivel: "registro" }))).toEqual([]);
      expect(C.errosDaLinha(linha({ grupo: "E", tipo, nivel: null }))).toEqual([]);
      expect(C.errosDaLinha(linha({ grupo: "A", tipo, nivel: null }))).toEqual([expect.stringMatching(/só no grupo E/)]);
      expect(C.grupoSugerido(tipo, "Qualquer categoria")).toBe("E");
    }
    expect(C.errosDaLinha(linha({ grupo: "E", tipo: "reconhecimento", nivel: "positiva" }))).toEqual([]);
    expect(C.errosDaLinha(linha({ grupo: "E", tipo: "ferias", nivel: "leve" }))).toHaveLength(1);
    expect(C.errosDaLinha(linha({ grupo: "E" }))[0]).toMatch(/férias, afastamento, retorno de afastamento, licença, falta legal e reconhecimento/);
  });
  it("transferência: as 4 categorias da matriz viram A–D; declaração e falta justificada, E; Moderado vira Médio", () => {
    expect(C.grupoSugerido("advertencia", "Cumprimento de Horários e Disciplina")).toBe("A");
    expect(C.grupoSugerido("suspensao", "Cumprimento de Atividades e Rotinas")).toBe("B");
    expect(C.grupoSugerido("advertencia", "Apresentação e Higiene Pessoal")).toBe("C");
    expect(C.grupoSugerido("justa_causa", "Respeito, Comunicação e Relacionamento")).toBe("D");
    expect(C.grupoSugerido("falta_justificada", "Cumprimento de Horários e Disciplina")).toBe("E");
    expect(C.grupoSugerido("advertencia", "Categoria nova")).toBeNull();
    expect(C.nivelDoAparelho("Moderado")).toBe("medio");
    expect(C.nivelDoAparelho("")).toBeNull();
  });
});

describe("escada por reincidência (só sugere)", () => {
  it("o padrão é o da especificação 2.8 e passa na conferência", () => {
    for (const n of C.NIVEIS_COM_PUNICAO) expect(C.errosDaEscala(C.ESCALA_PADRAO[n])).toEqual([]);
    expect(C.ESCALA_PADRAO.leve.map(C.textoDoPasso)).toEqual([
      "Comunicado formal",
      "Advertência escrita",
      "Suspensão de 1 a 2 dias",
      "Suspensão de 2 a 3 dias",
      "Justa causa"
    ]);
  });
  it("recusa buraco nos passos, dias fora da suspensão e faixa invertida", () => {
    expect(C.errosDaEscala([{ passo: 2, medida: "advertencia", diasMin: null, diasMax: null }])).toHaveLength(1);
    expect(C.errosDaEscala([{ passo: 1, medida: "advertencia", diasMin: 1, diasMax: 2 }])).toHaveLength(1);
    expect(C.errosDaEscala([{ passo: 1, medida: "suspensao", diasMin: 3, diasMax: 2 }])).toHaveLength(1);
    expect(C.errosDaEscala([{ passo: 1, medida: "suspensao", diasMin: null, diasMax: null }])).toHaveLength(1);
    expect(C.errosDaEscala([])).toHaveLength(1);
  });
  it("conta só a mesma categoria e nível, dentro do período, sem as canceladas; depois do último, repete o último", () => {
    const a = (id: string, data: string, x: Partial<O.Catalogo.Anterior> = {}): O.Catalogo.Anterior => ({
      id,
      tipo: "advertencia",
      data,
      situacao: "concluido",
      categoriaId: "cat-1",
      nivel: "leve",
      ...x
    });
    const base = { nivel: "leve", categoriaId: "cat-1", data: "2026-12-08", periodoMeses: 6, escala: C.ESCALA_PADRAO.leve };
    expect(C.sugestaoDaEscala({ ...base, anteriores: [] })?.passo.medida).toBe("comunicado");
    const anteriores = [
      a("1", "2026-10-01"),
      a("2", "2026-05-01"), // fora dos 6 meses
      a("3", "2026-11-01", { situacao: "cancelado" }),
      a("4", "2026-11-02", { categoriaId: "cat-2" }),
      a("5", "2026-11-03", { nivel: "grave" }),
      a("6", "2026-11-04", { tipo: "falta_injustificada" })
    ];
    const s = C.sugestaoDaEscala({ ...base, anteriores });
    expect(s?.contadas).toBe(1);
    expect(s?.passo.medida).toBe("advertencia");
    expect(s?.desde).toBe("2026-06-08");
    const muitas = Array.from({ length: 9 }, (_, i) => a(`m${i}`, `2026-11-${String(i + 10)}`));
    expect(C.sugestaoDaEscala({ ...base, anteriores: muitas })?.passo.medida).toBe("justa_causa");
    expect(C.sugestaoDaEscala({ ...base, nivel: "registro", anteriores })).toBeNull();
  });
  it("período em meses respeita o fim do mês", () => {
    expect(C.menosMeses("2026-03-31", 1)).toBe("2026-02-28");
    expect(C.menosMeses("2026-12-08", 12)).toBe("2025-12-08");
  });
});

describe("avisos (só avisam)", () => {
  const at = (id: string, data: string, dias: number) => ({ id, tipo: "falta_justificada", data, dias, situacao: "pendente" });
  it("INSS: mais de 15 dias de atestado num só ou somados em 60 dias", () => {
    expect(C.avisoInss([], at("x", "2026-12-01", 15))).toBeNull();
    expect(C.avisoInss([], at("x", "2026-12-01", 16))).toMatch(/16 dias de atestado/);
    expect(C.avisoInss([at("a", "2026-11-01", 10)], at("x", "2026-12-01", 6))).toMatch(/16 dias/);
    expect(C.avisoInss([at("a", "2026-08-01", 10)], at("x", "2026-12-01", 6))).toBeNull();
    expect(C.avisoInss([{ ...at("a", "2026-11-01", 10), situacao: "cancelado" }], at("x", "2026-12-01", 6))).toBeNull();
  });
  it("exame de retorno a partir de 30 dias de afastamento", () => {
    expect(C.avisoRetorno(at("x", "2026-12-01", 29))).toBeNull();
    expect(C.avisoRetorno(at("x", "2026-12-01", 30))).toMatch(/exame de retorno/);
    expect(C.avisoRetorno({ ...at("x", "2026-12-01", 30), tipo: "afastamento" })).toMatch(/Afastamento de 30 dias/);
    expect(C.avisoRetorno({ ...at("x", "2026-12-01", 29), tipo: "afastamento" })).toBeNull();
    expect(C.avisoRetorno({ id: "x", tipo: "retorno_afastamento", data: "2026-12-01", dias: null, situacao: "pendente" })).toMatch(
      /DES - Emissão da Guia/
    );
    expect(C.avisoRetorno({ ...at("x", "2026-12-01", 30), tipo: "ferias" })).toBeNull();
  });
  it("08d: falta ou medida num dia de férias, licença ou afastamento recebe aviso", () => {
    const ferias = { id: "f", tipo: "ferias", data: "2026-12-01", dias: 10, situacao: "concluido" };
    const falta = { id: "x", tipo: "falta_injustificada", data: "2026-12-05", dias: 1, situacao: "pendente" };
    expect(C.avisoAusenciaDeDireito([ferias], falta)).toMatch(/férias lançadas \(10 dias desde 01\/12\/2026\)/);
    expect(C.avisoAusenciaDeDireito([ferias], { ...falta, data: "2026-12-11" })).toBeNull();
    expect(C.avisoAusenciaDeDireito([ferias], { ...falta, data: "2026-11-30", dias: 3 })).toMatch(/férias lançadas/);
    expect(C.avisoAusenciaDeDireito([ferias], { ...falta, data: "2026-11-28", dias: 3 })).toBeNull();
    expect(C.avisoAusenciaDeDireito([{ ...ferias, situacao: "cancelado" }], falta)).toBeNull();
    expect(C.avisoAusenciaDeDireito([{ ...ferias, tipo: "licenca" }], { ...falta, tipo: "advertencia", dias: null })).toMatch(
      /licença lançada/
    );
    expect(C.avisoAusenciaDeDireito([{ ...ferias, tipo: "afastamento" }], { ...falta, tipo: "falta_justificada" })).toBeNull();
    expect(C.avisos([ferias], falta, "2026-12-05", 30)).toHaveLength(1);
  });
  it("atestado abona a falta; a medida só cabe pela falta de aviso", () => {
    const lista = [at("a", "2026-12-01", 3)];
    expect(C.avisoAbono(lista, { id: "x", tipo: "falta_injustificada", data: "2026-12-02", dias: 1, situacao: "pendente" })).toMatch(/abonada/);
    expect(
      C.avisoAbono(lista, { id: "x", tipo: "advertencia", data: "2026-12-03", dias: null, situacao: "registrado", comunicado: false })
    ).toMatch(/falta de aviso/);
    expect(C.avisoAbono(lista, { id: "x", tipo: "advertencia", data: "2026-12-04", dias: null, situacao: "registrado" })).toBeNull();
  });
  it("imediatidade: medida lançada depois do limite", () => {
    const m = { id: "x", tipo: "suspensao", data: "2026-10-01", dias: 1, situacao: "registrado" };
    expect(C.avisoImediatidade(m, "2026-10-31", 30)).toBeNull();
    expect(C.avisoImediatidade(m, "2026-11-01", 30)).toMatch(/31 dias depois/);
    expect(C.avisoImediatidade({ ...m, tipo: "falta_injustificada" }, "2026-12-01", 30)).toBeNull();
  });
});
