import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { Cargos as C } from "@cicluz/shared";
import { lerCargos } from "../../api/src/projecoes/estrutura.leitura.ts";

// DES - Cargos C/Salários (DP bloco 03d): montar, gravar e desativar sem mudar a posição dos cargos.
// Dados fictícios.

const catalogo: C.DadosCargo[] = [
  { nome: "FAXINEIRO", categoria: "CATEGORIA A", cbo: "5143-20", valor: "1.668,00", ano: "2025", titulo: "Faxineiro" },
  { nome: "PADEIRO", categoria: "CATEGORIA B", cbo: "8483-05", valor: "2.000,00", ano: "2025", titulo: "Padeiro" }
];
const locais = [
  { id: "a1", nome: "Repositor Noturno", categoria: "Loja", origem: "local", extra: "fica" },
  { id: "b2", nome: "Barista", categoria: "Café", origem: "local" }
];
const dados = (nome: string): C.DadosCargo => ({ nome, categoria: "Produção", cbo: "8483-10", icon: "inherit" });
let contador = 0;
const novoId = () => `novo-${++contador}`;

describe("regras de cargos: cópia do site", () => {
  it("arquivo gerado dist/dp/cargos-regras.js igual à fonte", () => {
    const script = fileURLToPath(new URL("../../scripts/gerar-regras-cargos.mjs", import.meta.url));
    expect(() => execFileSync(process.execPath, [script, "--conferir"], { stdio: "pipe" })).not.toThrow();
  });
});

describe("montar a lista como o jobsCurrent() do site", () => {
  it("cadastrados primeiro (local:i), depois os de referência (ref:i), com nome arrumado", () => {
    const lista = C.montarCargos(catalogo, locais, { "1": { data: { ...catalogo[1], nome: "PADEIRO CHEFE" } } });
    expect(lista.map((c) => [c.chave, c.id, c.nome])).toEqual([
      ["local:0", "a1", "Repositor Noturno"],
      ["local:1", "b2", "Barista"],
      ["ref:0", "ref:0", "Faxineiro"],
      ["ref:1", "ref:1", "Padeiro Chefe"]
    ]);
  });

  it("o excluído de antes (deleted) e o desativado aparecem como inativos", () => {
    const lista = C.montarCargos(catalogo, [{ ...locais[0], inativo: true }, locais[1]], { "0": { deleted: true } });
    expect(lista.filter((c) => c.inativo).map((c) => c.chave)).toEqual(["local:0", "ref:0"]);
  });

  it("item quebrado no documento não tira a posição dos outros", () => {
    const lista = C.montarCargos([], [null, { nome: "Barista" }], {});
    expect(lista.map((c) => c.chave)).toEqual(["local:1"]);
  });
});

describe("nome repetido", () => {
  it("recusa nome igual ao de outro cargo ativo, sem maiúscula nem espaço fazer diferença", () => {
    const lista = C.montarCargos(catalogo, locais, {});
    expect(C.nomeRepetido(" BARISTA ", lista, null)).toBe(true);
    expect(C.nomeRepetido("faxineiro", lista, null)).toBe(true);
    expect(C.nomeRepetido("Confeiteiro", lista, null)).toBe(false);
  });

  it("o próprio cargo e os inativos não contam", () => {
    expect(C.nomeRepetido("Barista", C.montarCargos(catalogo, locais, {}), "local:1")).toBe(false);
    const comInativo = C.montarCargos(catalogo, [locais[0], { ...locais[1], inativo: true }], {});
    expect(C.nomeRepetido("Barista", comInativo, null)).toBe(false);
  });

  it("editar o cargo inativo não esbarra no ativo de mesmo nome (só conta ao reativar)", () => {
    const lista = C.montarCargos(catalogo, [{ ...locais[1], inativo: true }, { id: "c3", nome: "Barista" }], {});
    expect(C.nomeRepetido("Barista", lista, "local:0")).toBe(false);
    expect(C.nomeRepetido("Barista", lista.map((c) => ({ ...c, inativo: false })), "local:0")).toBe(true);
  });
});

describe("gravar sem mudar a posição de ninguém", () => {
  it("cargo novo entra no FIM (antes entrava no começo e mudava a chave de todos)", () => {
    const g = C.gravarCargo(catalogo, locais, {}, null, dados("Confeiteiro"), novoId);
    expect(g.chave).toBe("local:2");
    expect((g.locais as C.DadosCargo[]).map((c) => c.nome)).toEqual(["Repositor Noturno", "Barista", "Confeiteiro"]);
    expect(g.locais[2]).toMatchObject({ id: "novo-1", origem: "local", valor: "", ano: "" });
  });

  it("cargo novo guarda salário e ano digitados na tela", () => {
    const g = C.gravarCargo(catalogo, locais, {}, null, { ...dados("Confeiteiro"), valor: "2.100,00", ano: "2026" }, novoId);
    expect(g.locais[2]).toMatchObject({ valor: "2.100,00", ano: "2026" });
  });

  it("editar o cadastrado troca no lugar e guarda id, situação e campos desconhecidos", () => {
    const antes = [{ ...locais[0], inativo: true }, locais[1]];
    const g = C.gravarCargo(catalogo, antes, {}, "local:0", { ...dados("Repositor da Noite"), id: "outro" }, novoId);
    expect(g.locais[0]).toMatchObject({ id: "a1", nome: "Repositor da Noite", inativo: true, extra: "fica" });
    expect(g.locais[1]).toBe(locais[1]);
  });

  it("editar o de referência grava a alteração por cima do catálogo e não reativa", () => {
    const g = C.gravarCargo(catalogo, locais, { "1": { deleted: true } }, "ref:1", dados("Padeiro Chefe"), novoId);
    expect(g.mudouLocais).toBe(false);
    expect(g.alteracoes["1"]).toMatchObject({ deleted: true, data: { nome: "Padeiro Chefe", cbo: "8483-10", valor: "2.000,00" } });
  });

  it("desativar e reativar deixam o cargo no mesmo lugar", () => {
    const off = C.mudarSituacao(locais, {}, "local:0", true);
    expect(off.locais[0]).toMatchObject({ id: "a1", inativo: true });
    expect(off.locais).toHaveLength(2);
    const on = C.mudarSituacao(off.locais, {}, "local:0", false);
    expect(on.locais[0]).not.toHaveProperty("inativo");
    const ref = C.mudarSituacao(locais, { "0": { data: { nome: "X" } } }, "ref:0", true);
    expect(ref.alteracoes["0"]).toEqual({ data: { nome: "X" }, deleted: true });
  });
});

describe("servidor: a tabela de cargos deixa de fora o desativado, sem mudar a chave dos outros", () => {
  it("local:1 continua local:1 com o local:0 desativado", () => {
    const linhas = lerCargos(catalogo, [{ ...locais[0], inativo: true }, locais[1]], { "0": { deleted: true } });
    expect(linhas.map((l) => l.chave)).toEqual(["local:1", "ref:1"]);
  });
});

// Ficha do Produto, Bloco E1 (Marco, 13/12/2026): nível profissional opcional no cargo, coluna "nivel" da tabela (0079).
describe("servidor: o nível profissional do cargo vai para a tabela", () => {
  it("cadastrado e de referência (pela alteração) levam o nível; sem nível fica vazio", () => {
    const linhas = lerCargos(catalogo, [{ ...locais[0], nivel: "avancado" }, locais[1]], { "1": { data: { ...catalogo[1], nivel: "iniciante" } } });
    expect(linhas.map((l) => [l.chave, l.nivel])).toEqual([
      ["local:0", "avancado"],
      ["local:1", null],
      ["ref:0", null],
      ["ref:1", "iniciante"]
    ]);
  });

  it("guarda o id que postos e pessoas usam: o próprio do cadastrado (sem ele, a chave) e o ref:N do de referência", () => {
    const linhas = lerCargos(catalogo, [locais[0], { nome: "Sem Id" }], {});
    expect(linhas.map((l) => [l.chave, l.cargoId])).toEqual([
      ["local:0", "a1"],
      ["local:1", "local:1"],
      ["ref:0", "ref:0"],
      ["ref:1", "ref:1"]
    ]);
  });

  it("valor fora da escala vira vazio na tabela, sem derrubar a projeção dos outros cargos", () => {
    const linhas = lerCargos(catalogo, [{ ...locais[0], nivel: "mestre" }, { ...locais[1], nivel: 3 }], {});
    expect(linhas.slice(0, 2).map((l) => l.nivel)).toEqual([null, null]);
  });
});
