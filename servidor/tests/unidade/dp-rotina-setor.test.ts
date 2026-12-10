import { describe, expect, it } from "vitest";
import { compromissoIdSchema, RotinaSetor as RS } from "@cicluz/shared";

// Rotina do setor (DP 14.5): as atividades que vão da ficha do cargo para a Agenda e os ids que não podem mudar entre gravações.

describe("rotina do setor: atividades da ficha", () => {
  it("tira vazias e espaços sobrando, não repete (sem acento nem caixa) e mantém a ordem da ficha", () => {
    const a = RS.atividadesDaRotina(["  Abrir  o caixa ", "", "Conferir o troco", "abrir o CAIXA", "Conferir o tróco", "   "]);
    expect(a.map((x) => x.titulo)).toEqual(["Abrir o caixa", "Conferir o troco"]);
  });

  it("o id vem do texto: a mesma atividade tem o mesmo id em outra gravação, mesmo com acento ou caixa diferentes", () => {
    const [x] = RS.atividadesDaRotina(["Conferir o troco"]);
    const [y] = RS.atividadesDaRotina(["CONFERIR  o tróco"]);
    expect(x!.id).toBe(y!.id);
    expect(RS.atividadesDaRotina(["Fechar o caixa"])[0]!.id).not.toBe(x!.id);
    expect(compromissoIdSchema.safeParse(x!.id).success).toBe(true);
  });

  it("texto longo cabe na atividade da Agenda (200 caracteres)", () => {
    const [x] = RS.atividadesDaRotina(["a".repeat(450)]);
    expect(x!.titulo).toHaveLength(200);
    expect(x!.titulo.endsWith("…")).toBe(true);
  });
});

describe("rotina do setor: vínculo com a ficha", () => {
  it("um modelo por cargo e setor; o prefixo do cargo acha todos os setores dele e nenhum de outro cargo", () => {
    const v1 = RS.vinculoDaRotina("ref:1", "setor-padaria");
    expect(RS.vinculoDaRotina("ref:1", "setor-padaria")).toBe(v1);
    expect(RS.vinculoDaRotina("ref:1", "setor-caixa")).not.toBe(v1);
    expect(v1.startsWith(RS.prefixoDoCargo("ref:1"))).toBe(true);
    // ref:1 e ref:12 não se confundem pelo prefixo.
    expect(RS.vinculoDaRotina("ref:12", "setor-padaria").startsWith(RS.prefixoDoCargo("ref:1"))).toBe(false);
    expect(/^[A-Za-z0-9:_.-]{1,200}$/.test(v1)).toBe(true);
  });

  it("situação: fora, em dia ou desatualizada pela lista de atividades", () => {
    const atuais = RS.atividadesDaRotina(["Abrir o caixa", "Conferir o troco"]);
    expect(RS.situacao(undefined, atuais)).toBe("fora");
    expect(RS.situacao({ atividades: ["Abrir o caixa", "Conferir o troco"] }, atuais)).toBe("em-dia");
    expect(RS.situacao({ atividades: ["Abrir o caixa"] }, atuais)).toBe("desatualizada");
    expect(RS.situacao({ atividades: ["Conferir o troco", "Abrir o caixa"] }, atuais)).toBe("desatualizada");
  });

  it("o envio recusa setor repetido e aceita lista vazia (tirar da Agenda)", () => {
    expect(RS.envioSchema.safeParse({ cargoNome: "Caixa", setores: ["a", "a"], atividades: [] }).success).toBe(false);
    expect(RS.envioSchema.safeParse({ cargoNome: "Caixa", setores: [], atividades: [] }).success).toBe(true);
    expect(RS.envioSchema.safeParse({ cargoNome: "", setores: [], atividades: [] }).success).toBe(false);
  });

  it("setores de topo: o setor com o pai (ou um avô) também marcado sai; fora da árvore conta como de topo", () => {
    const pai: Record<string, string | null> = { loja: null, caixa: "loja", principal: "caixa", padaria: "loja", cozinha: null };
    const paiDe = (id: string) => pai[id];
    expect(RS.setoresDeTopo(["loja", "caixa", "principal"], paiDe)).toEqual(["loja"]);
    expect(RS.setoresDeTopo(["principal", "loja"], paiDe)).toEqual(["loja"]);
    expect(RS.setoresDeTopo(["caixa", "padaria", "cozinha", "sumiu"], paiDe)).toEqual(["caixa", "padaria", "cozinha", "sumiu"]);
    // Laço na árvore não trava.
    expect(RS.setoresDeTopo(["a"], (id) => (id === "a" ? "b" : "a"))).toEqual(["a"]);
  });
});
