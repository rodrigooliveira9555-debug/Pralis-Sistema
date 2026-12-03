import { describe, expect, it } from "vitest";
import { lerLocais } from "../../api/src/projecoes/estrutura.leitura.ts";

// DES - Quadro de Lotação (DP bloco 03b): postos com as vagas previstas lidos do documento cicluz-location-tree-v1. Dados fictícios.

const arvore = (postosSetor: unknown[], postosArea: unknown[] = []) => ({
  tree: [{ id: "a1", name: "Loja", postos: postosArea, children: [{ id: "s1", name: "Caixa", postos: postosSetor, children: [] }] }],
  history: []
});
const posto = (extra: Record<string, unknown> = {}) => ({ id: "pt-1", cargoId: "ref:3", horarioId: "hr-1", contratacao: "clt", pagamento: "mensalista", vagas: 4, ...extra });

describe("postos do DP: leitura da árvore de lugares", () => {
  it("posto do setor vira linha com as vagas previstas", () => {
    expect(lerLocais(arvore([posto()])).postos).toEqual([
      { id: "pt-1", localId: "s1", cargoId: "ref:3", horarioId: "hr-1", contratacao: "clt", pagamento: "mensalista", vagasPrevistas: 4 }
    ]);
  });

  it("sem vagas, fora de 0 a 99 ou em texto conta 1; zero vale", () => {
    const lidos = lerLocais(arvore([posto({ id: "a", vagas: undefined }), posto({ id: "b", vagas: 150 }), posto({ id: "c", vagas: "3" }), posto({ id: "d", vagas: 0 })])).postos;
    expect(lidos.map((p) => p.vagasPrevistas)).toEqual([1, 1, 1, 0]);
  });

  it("sem horário fica nulo; contratação e pagamento vazios têm o padrão da tela", () => {
    const [lido] = lerLocais(arvore([posto({ horarioId: "", contratacao: "", pagamento: undefined })])).postos;
    expect(lido).toMatchObject({ horarioId: null, contratacao: "clt", pagamento: "mensalista" });
  });

  it("posto gravado na área é ignorado (a área não tem posto)", () => {
    expect(lerLocais(arvore([], [posto()])).postos).toEqual([]);
  });

  it("id repetido e posto sem cargo viram erro com o lugar", () => {
    expect(() => lerLocais(arvore([posto(), posto()]))).toThrow(/id pt-1 repetido/);
    expect(() => lerLocais(arvore([posto({ cargoId: "" })]))).toThrow(/Posto 1 de Caixa, cargo/);
  });
});
