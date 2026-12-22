import {
  contaCadastroSchema,
  ordenarContas,
  salvarConta,
  type ContaCadastro,
  type DocumentosDeContas,
} from "@cicluz/shared";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { describe, expect, it } from "vitest";
import { mover, ordenadas } from "./GruposContas";
import { PADARIA } from "./icones";

const docs = (): DocumentosDeContas => ({
  grupos: { contas: ["CNT Banco", "CNT Cofre"], outra: ["fica"] },
  detalhes: { "CNT Banco": { document: "DOC/F", status: "ATIVA", icon: "bank-itau", color: "#123456", extra: 1 } },
});
const entrada = (p: object) =>
  contaCadastroSchema.parse({
    original: null,
    nome: "cnt caixa nova",
    documento: null,
    situacao: "ATIVA",
    icone: "transfer",
    ...p,
  });

describe("cadastro de contas (as regras do editAccount do site)", () => {
  it("conta nova entra no fim, com o nome formatado; o resto dos documentos fica igual", () => {
    const r = salvarConta(docs(), entrada({}));
    expect(r).toMatchObject({
      docs: {
        grupos: { contas: ["CNT Banco", "CNT Cofre", "CNT Caixa Nova"], outra: ["fica"] },
        detalhes: { "CNT Caixa Nova": { document: "", status: "ATIVA", icon: "transfer", color: "#f97316" } },
      },
    });
  });
  it("trocar o nome mantém o lugar e leva os detalhes junto", () => {
    const r = salvarConta(
      docs(),
      entrada({ original: "CNT Banco", nome: "CNT Itaú", situacao: "INATIVA", icone: "text:ITA" }),
    );
    if ("erro" in r) throw new Error(r.erro);
    expect(r.docs.grupos.contas).toEqual(["CNT Itaú", "CNT Cofre"]);
    expect(r.docs.detalhes).toEqual({
      "CNT Itaú": { document: "", status: "INATIVA", icon: "text:ITA", color: "#123456", extra: 1 },
    });
  });
  it("recusa nome repetido (sem diferenciar maiúsculas), conta que sumiu e identificador fora do padrão", () => {
    expect(salvarConta(docs(), entrada({ nome: "CNT COFRE" }))).toEqual({ erro: "Esta conta já existe." });
    expect(salvarConta(docs(), entrada({ original: "CNT Sumiu" }))).toEqual({
      erro: "Conta não encontrada; atualize a tela.",
    });
    expect(() => entrada({ icone: "text:ABCD" })).toThrow();
    expect(() => entrada({ icone: "text: " })).toThrow();
    expect(() => entrada({ icone: '"><script>' })).toThrow();
    expect(() => entrada({ nome: "  " })).toThrow();
  });
  it("a ordem só aceita as mesmas contas: nenhuma some nem entra", () => {
    expect(ordenarContas(docs(), ["CNT Cofre", "CNT Banco"])).toMatchObject({
      docs: { grupos: { contas: ["CNT Cofre", "CNT Banco"] } },
    });
    for (const l of [["CNT Cofre"], ["CNT Cofre", "CNT Cofre"], ["CNT Cofre", "CNT Outra"]])
      expect(ordenarContas(docs(), l)).toHaveProperty("erro");
  });
  it("ativas primeiro; subir e descer só dentro da mesma parte", () => {
    const c = (nome: string, situacao: "ATIVA" | "INATIVA" = "ATIVA"): ContaCadastro => ({
      nome,
      situacao,
      documento: null,
      icone: "transfer",
    });
    const l = [c("Z"), c("I", "INATIVA"), c("A")];
    expect(ordenadas(l, "name").map((x) => x.nome)).toEqual(["A", "Z", "I"]);
    expect(ordenadas(l, "manual").map((x) => x.nome)).toEqual(["Z", "A", "I"]);
    expect(mover(ordenadas(l, "manual"), "Z", 1)).toEqual(["A", "Z", "I"]);
    expect(mover(ordenadas(l, "manual"), "A", 1)).toBeNull();
  });
  it("os ícones da padaria são os mesmos do site (dist/bakery-icons.js)", () => {
    const janela: { CicluzBakeryIcons?: unknown } = {};
    const linha = readFileSync(new URL("../../../../../dist/bakery-icons.js", import.meta.url), "utf8")
      .split(/\r?\n/)
      .filter((l) => l.startsWith("window.CicluzBakeryIcons"))
      .join("\n");
    runInNewContext(linha, { window: janela });
    expect(JSON.parse(JSON.stringify(janela.CicluzBakeryIcons))).toEqual(PADARIA);
  });
});
