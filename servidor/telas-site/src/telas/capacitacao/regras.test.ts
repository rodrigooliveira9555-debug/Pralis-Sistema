import { describe, expect, it } from "vitest";
import type { TreinamentoLinha } from "@cicluz/shared/dp/treinamentos-regras.ts";
import { casaBusca, envioDe, perguntaVazia, rascunhoDe, textoDosCargos, textoPessoas } from "./regras.ts";

const linha: TreinamentoLinha = {
  id: "t1",
  titulo: "Integração",
  descricao: null,
  videoUrl: "https://www.youtube.com/watch?v=ficticio",
  cargos: ["ref:1"],
  perguntas: [{ id: "p1", enunciado: "Lavar as mãos?", alternativas: ["Sim", "Não"], correta: 0 }],
  ativo: true,
  versao: 3,
  atualizadoEm: "2026-12-09T10:00:00.000Z",
  pessoas: 2,
};

describe("capacitação: rascunho da janela", () => {
  it("novo começa com uma pergunta vazia de duas alternativas, sem a certa marcada", () => {
    const r = rascunhoDe(null);
    expect(r.perguntas).toHaveLength(1);
    expect(r.perguntas[0]!.alternativas).toHaveLength(2);
    expect(r.perguntas[0]!.correta).toBe(-1);
    expect(envioDe(r, null)).toEqual({
      erros: [
        "Informe o título (3 a 120 caracteres).",
        "Informe o link do vídeo, começando com https://.",
        "1ª pergunta: escreva a pergunta.",
        "1ª pergunta: de 2 a 6 alternativas, todas preenchidas.",
        "1ª pergunta: marque a alternativa certa.",
      ],
    });
  });

  it("editar devolve o mesmo treinamento, com a versão lida e os textos aparados", () => {
    const r = rascunhoDe(linha);
    r.titulo = "  Integração  ";
    r.perguntas.push({ ...perguntaVazia(), enunciado: "Uniforme?", correta: 1 });
    r.perguntas[1]!.alternativas[0]!.texto = " Sim ";
    r.perguntas[1]!.alternativas[1]!.texto = "Não";
    const e = envioDe(r, linha.versao);
    expect("corpo" in e && e.corpo).toMatchObject({
      titulo: "Integração",
      descricao: null,
      cargos: ["ref:1"],
      versao: 3,
      perguntas: [
        { id: "p1", alternativas: ["Sim", "Não"], correta: 0 },
        { enunciado: "Uniforme?", alternativas: ["Sim", "Não"], correta: 1 },
      ],
    });
  });
});

describe("capacitação: textos e busca", () => {
  it("cargos: todos, pelos nomes, ou fora do cadastro", () => {
    const nomes = new Map([["ref:1", "Padeiro"]]);
    expect(textoDosCargos([], nomes)).toBe("Todos os cargos");
    expect(textoDosCargos(["ref:1", "ref:9"], nomes)).toBe("Padeiro, Cargo fora do cadastro");
    expect(textoPessoas(0)).toBe("Ninguém ainda");
    expect(textoPessoas(1)).toBe("1 pessoa");
  });

  it("busca por pessoa ou treinamento, sem acento", () => {
    const r = { colaboradorNome: "Ana Teste", treinamentoTitulo: "Integração da loja" };
    expect(casaBusca(r, "integracao")).toBe(true);
    expect(casaBusca(r, "ANA")).toBe(true);
    expect(casaBusca(r, "caixa")).toBe(false);
    expect(casaBusca(r, "  ")).toBe(true);
  });
});
