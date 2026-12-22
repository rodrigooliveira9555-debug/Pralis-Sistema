import { TiposExame as T } from "@cicluz/shared";
import { describe, expect, it } from "vitest";

// Regras dos tipos de exame (0093): a importação da lista antiga, a troca de nome e o que a guia tira do cadastro.
const tipo = (nome: string, preparatorio = "", prestadorId: string | null = null) => ({ nome, preparatorio, prestadorId });

describe("tipos de exame", () => {
  it("lê a lista antiga; vazia ou ilegível, vale a padrão", () => {
    expect(T.nomesDaListaAntiga('["Hemograma"]')).toEqual(["Hemograma"]);
    for (const v of [null, undefined, "[]", "{", '{"a":1}']) expect(T.nomesDaListaAntiga(v)).toEqual([...T.COMPLEMENTARES_PADRAO]);
  });

  it("importa sem repetir, sem Outros, sem os clínicos e sem nome fora do tamanho", () => {
    expect(
      T.complementaresParaImportar(["Audiometria", "Outros", " Raio-X  de tórax "], ["AUDIOMETRIA", "Hemograma", "Periodico", "x", "a".repeat(81)])
    ).toEqual(["Audiometria", "Raio-X de tórax", "Hemograma"]);
  });

  it("troca o nome sem repetir; lista sem o exame volta null", () => {
    expect(T.trocarNome(["Audiometria", "Hemograma"], "audiometria", "Audiometria tonal")).toEqual(["Audiometria tonal", "Hemograma"]);
    expect(T.trocarNome(["A1", "B1"], "A1", "B1")).toEqual(["B1"]);
    expect(T.trocarNome(["Hemograma"], "Glicemia", "Glicose")).toBeNull();
  });

  it("a guia tira o preparo e a clínica do cadastro, na ordem dela", () => {
    const tipos = [tipo("Glicemia", "Preparo A", "p2"), tipo("Periódico", "Preparo B", "p1"), tipo("Hemograma", "  ", "p1"), tipo("Audiometria")];
    const marcados = ["Hemograma", "Glicemia", "Exame antigo"];
    expect(T.preparosDaGuia(tipos, "Periódico", marcados)).toEqual([
      { exame: "Periódico", preparo: "Preparo B" },
      { exame: "Glicemia", preparo: "Preparo A" }
    ]);
    expect(T.clinicasDaGuia(tipos, "Periódico", marcados)).toEqual([
      { prestadorId: "p1", exames: ["Periódico", "Hemograma"] },
      { prestadorId: "p2", exames: ["Glicemia"] }
    ]);
    expect(T.preparosDaGuia(tipos, "Demissional", [])).toEqual([]);
  });
});
