import { Treinamentos as T } from "@cicluz/shared";
import { describe, expect, it } from "vitest";

// Capacitação (DP bloco 15.1): validação do treinamento e correção do quiz (a mesma regra roda na tela, importada do shared).
const pergunta = (id: string, correta = 0, alternativas = ["Sim", "Não"]): T.Pergunta => ({
  id,
  enunciado: `Pergunta ${id}?`,
  alternativas,
  correta
});
const base = {
  titulo: "Integração da loja",
  descricao: null,
  videoUrl: "https://www.youtube.com/watch?v=exemplo",
  cargos: [],
  perguntas: [pergunta("p1"), pergunta("p2", 1)]
};

describe("treinamento", () => {
  it("válido: título, link https e ao menos uma pergunta com a certa marcada", () => {
    expect(T.errosDoTreinamento(base)).toEqual([]);
  });

  it("recusa link sem https, sem título e sem pergunta", () => {
    expect(T.errosDoTreinamento({ ...base, titulo: "ab", videoUrl: "http://x.com/v", perguntas: [] })).toEqual([
      "Informe o título (3 a 120 caracteres).",
      "Informe o link do vídeo, começando com https://.",
      "Inclua ao menos uma pergunta no quiz."
    ]);
    expect(T.videoValido("https://localhost")).toBe(false);
    expect(T.videoValido("javascript:alert(1)")).toBe(false);
    expect(T.videoValido("HTTPS://youtube.com/x")).toBe(false); // o CHECK do banco é minúsculo
    expect(["ativo", "candidato", "inativo", "cancelado"].map(T.podeLancarPara)).toEqual([true, true, false, false]);
    expect(T.videoValido("https://drive.google.com/file/d/1")).toBe(true);
  });

  it("pergunta: alternativas de 2 a 6, preenchidas, sem repetir, e a certa entre elas", () => {
    const erros = T.errosDoTreinamento({
      ...base,
      perguntas: [pergunta("a", 0, ["Só uma"]), pergunta("b", 0, ["Sim", "sim "]), pergunta("c", 2), pergunta("c")]
    });
    expect(erros).toEqual([
      "Pergunta repetida.",
      "1ª pergunta: de 2 a 6 alternativas, todas preenchidas.",
      "2ª pergunta: alternativa repetida.",
      "3ª pergunta: marque a alternativa certa."
    ]);
  });

  it("cargo repetido não", () => {
    expect(T.errosDoTreinamento({ ...base, cargos: ["ref:1", "ref:1"] })).toContain("Cargo repetido.");
  });
});

describe("correção do quiz", () => {
  const perguntas = [pergunta("p1"), pergunta("p2", 1), pergunta("p3", 2, ["A", "B", "C"])];

  it("conta os acertos e dá a nota de 0 a 100, arredondada", () => {
    const c = T.corrigir(perguntas, [
      { perguntaId: "p1", escolhida: 0 },
      { perguntaId: "p2", escolhida: 0 },
      { perguntaId: "p3", escolhida: 2 }
    ]);
    expect(c).toMatchObject({ acertos: 2, total: 3, nota: 67 });
    if ("itens" in c) expect(c.itens.map((x) => x.escolhida)).toEqual([0, 0, 2]);
    expect(T.notaDe(0, 3)).toBe(0);
    expect(T.notaDe(3, 3)).toBe(100);
    expect(T.textoDaNota({ acertos: 2, total: 3, nota: 67 })).toBe("67 (2 de 3)");
  });

  it("toda pergunta precisa de resposta", () => {
    expect(T.corrigir(perguntas, [{ perguntaId: "p2", escolhida: 1 }])).toEqual({
      erros: ["Responda todas as perguntas (faltam: 1, 3)."]
    });
  });

  it("recusa resposta repetida, fora das alternativas ou de pergunta que não existe", () => {
    const todas = perguntas.map((p) => ({ perguntaId: p.id, escolhida: 0 }));
    expect(T.corrigir(perguntas, [...todas, { perguntaId: "p1", escolhida: 1 }])).toEqual({ erros: ["Pergunta respondida duas vezes."] });
    expect(T.corrigir(perguntas, [...todas.slice(1), { perguntaId: "p1", escolhida: 2 }])).toEqual({
      erros: ["Resposta fora das alternativas."]
    });
    expect(T.corrigir(perguntas, [...todas, { perguntaId: "velha", escolhida: 0 }])).toEqual({
      erros: ["O quiz mudou enquanto a pessoa respondia. Abra de novo."]
    });
  });
});
