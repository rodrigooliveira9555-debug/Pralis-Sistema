import { describe, expect, it } from "vitest";
import { Cargos as C } from "@cicluz/shared";
import { lerCargos } from "../../api/src/projecoes/estrutura.leitura.ts";

// DES - Cargos C/Salários (DP bloco 03d): montar, validar, gravar e desativar sem mudar a posição dos cargos.
// Dados fictícios.

const catalogo: C.DadosCargo[] = [
  { nome: "FAXINEIRO", categoria: "CATEGORIA A", cbo: "5143-20", valor: "1.668,00", ano: "2025", titulo: "Faxineiro" },
  { nome: "PADEIRO", categoria: "CATEGORIA B", cbo: "8483-05", valor: "2.000,00", ano: "2025", titulo: "Padeiro" }
];
const locais = [
  { id: "a1", nome: "Repositor Noturno", categoria: "Loja", origem: "local", extra: "fica" },
  { id: "b2", nome: "Barista", categoria: "Café", origem: "local" }
];
const form = (parcial: Partial<C.FormularioCargo> = {}): C.FormularioCargo => ({
  nome: "Confeiteiro",
  nomeReduzido: "",
  modo: "icon",
  icone: "confeiteiro",
  sigla: "",
  categoria: "Produção",
  cbo: "8483-10",
  titulo: "Confeiteiro",
  sinonimos: "",
  descricao: "",
  ...parcial
});
let contador = 0;
const novoId = () => `novo-${++contador}`;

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

describe("sigla de 3 caracteres (DESIGN_SYSTEM 08/11/2026; conversa de 03/12: CAI para Caixa)", () => {
  it("sugere as 3 primeiras letras, em maiúsculo", () => {
    expect(C.sugerirSigla("Caixa")).toBe("CAI");
    expect(C.sugerirSigla("Operador de Caixa")).toBe("OPE");
    expect(C.sugerirSigla("Açougueiro")).toBe("AÇO");
  });

  it("modo sigla sem nada digitado usa a sugerida", () => {
    const r = C.validarCargo(form({ modo: "text", nome: "caixa" }), [], null);
    expect(r.ok && r.dados.sigla).toBe("CAI");
  });
});

describe("validar", () => {
  it("nome obrigatório e no máximo 120", () => {
    expect(C.validarCargo(form({ nome: "  " }), [], null)).toEqual({ ok: false, erros: { nome: "Informe o nome do cargo." } });
    expect(C.validarCargo(form({ nome: "x".repeat(121) }), [], null).ok).toBe(false);
  });

  it("recusa nome igual ao de outro cargo ativo (pessoas e horas extras escolhem o cargo pelo nome)", () => {
    const lista = C.montarCargos(catalogo, locais, {});
    expect(C.validarCargo(form({ nome: "BARISTA" }), lista, null).ok).toBe(false);
    expect(C.validarCargo(form({ nome: "Barista" }), lista, "local:1").ok).toBe(true);
    const comInativo = C.montarCargos(catalogo, [locais[0], { ...locais[1], inativo: true }], {});
    expect(C.validarCargo(form({ nome: "Barista" }), comInativo, null).ok).toBe(true);
  });

  it("arruma o nome, corta o reduzido em 15 e grava sempre a cor de antes", () => {
    const r = C.validarCargo(form({ nome: "auxiliar de confeitaria noturno" }), [], null);
    expect(r.ok && [r.dados.nome, r.dados.nomeReduzido, r.dados["color"]]).toEqual([
      "Auxiliar de Confeitaria Noturno",
      "Auxiliar de Con",
      "#7c3aed"
    ]);
  });
});

describe("gravar sem mudar a posição de ninguém", () => {
  const dados = (nome: string) => {
    const r = C.validarCargo(form({ nome }), [], null);
    if (!r.ok) throw new Error("form inválido");
    return r.dados;
  };

  it("cargo novo entra no FIM (antes entrava no começo e mudava a chave de todos)", () => {
    const g = C.gravarCargo(catalogo, locais, {}, null, dados("Confeiteiro"), novoId);
    expect(g.chave).toBe("local:2");
    expect((g.locais as C.DadosCargo[]).map((c) => c.nome)).toEqual(["Repositor Noturno", "Barista", "Confeiteiro"]);
    expect(g.locais[2]).toMatchObject({ id: "novo-1", origem: "local", valor: "", ano: "" });
  });

  it("editar o cadastrado troca no lugar e guarda id, salário de antes e campos desconhecidos", () => {
    const antes = [{ ...locais[0], valor: "1.500,00", ano: "2025" }, locais[1]];
    const g = C.gravarCargo(catalogo, antes, {}, "local:0", dados("Repositor da Noite"), novoId);
    expect(g.locais[0]).toMatchObject({ id: "a1", nome: "Repositor da Noite", valor: "1.500,00", ano: "2025", extra: "fica" });
    expect(g.locais[1]).toBe(locais[1]);
  });

  it("editar o de referência grava a alteração por cima do catálogo, sem mexer nos cadastrados", () => {
    const g = C.gravarCargo(catalogo, locais, {}, "ref:1", dados("Padeiro Chefe"), novoId);
    expect(g.mudouLocais).toBe(false);
    expect(g.alteracoes["1"]).toMatchObject({ deleted: false, data: { nome: "Padeiro Chefe", cbo: "8483-10", valor: "2.000,00" } });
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

describe("busca da lista", () => {
  it("acha por nome, CBO e categoria, sem acento", () => {
    const lista = C.montarCargos(catalogo, locais, {});
    expect(C.filtrarCargos(lista, "cafe", "").map((c) => c.nome)).toEqual(["Barista"]);
    expect(C.filtrarCargos(lista, "5143", "").map((c) => c.nome)).toEqual(["Faxineiro"]);
    expect(C.categoriasDe(lista)).toEqual(["Café", "Categoria A", "Categoria B", "Loja"]);
  });
});
