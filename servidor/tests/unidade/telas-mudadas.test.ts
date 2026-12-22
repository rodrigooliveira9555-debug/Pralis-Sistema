import { createRequire } from "node:module";
import { describe, expect, it } from "vitest";
import { enderecoAtualDaTela, TELAS_MUDADAS } from "@cicluz/shared";

// O menu Gestão de Pessoas (21/12/2026) mudou o endereço das telas do DP. Link, favorito e tarefa da Agenda com o endereço antigo
// continuam abrindo a mesma tela, e o site (dist/rotas.js) e o servidor trocam pelo mesmo endereço.
const rotas = createRequire(import.meta.url)("../../../dist/rotas.js") as {
  MUDOU: Record<string, Record<string, string>>;
  enderecoAtual(e: string): string;
};

describe("telas que mudaram de lugar no menu", () => {
  it("a lista do servidor é igual à do site", () => {
    expect(TELAS_MUDADAS).toEqual(rotas.MUDOU);
  });

  it.each([
    [
      "#/saidas-despesas/lancamentos-colaboradores/trial",
      "#/gestao-de-pessoas/lancamentos/trial",
    ],
    [
      "#/saidas-despesas/lancamentos-colaboradores/admission",
      "#/gestao-de-pessoas/processos/admission",
    ],
    [
      "#/saidas-despesas/lancamentos-colaboradores/folha-importacao",
      "#/saidas-despesas/lancamentos/folha-importacao",
    ],
    [
      "#/saidas-despesas/cadastros-geral-colaboradores",
      "#/gestao-de-pessoas/cadastros",
    ],
    [
      "#/saidas-despesas/relatorios/mapa-loja",
      "#/gestao-de-pessoas/relatorios/mapa-loja",
    ],
    [
      "#/avaliacoes/avaliacao-do-setor",
      "#/gestao-de-pessoas/avaliacoes/avaliacao-do-setor",
    ],
    // Não mudaram: ficam iguais.
    [
      "#/saidas-despesas/relatorios/folha-custos",
      "#/saidas-despesas/relatorios/folha-custos",
    ],
    [
      "#/saidas-despesas/estoque/uniforms-stock",
      "#/saidas-despesas/estoque/uniforms-stock",
    ],
    [
      "#/gestao-de-pessoas/lancamentos/trial",
      "#/gestao-de-pessoas/lancamentos/trial",
    ],
    ["", ""],
  ])("%s → %s", (antigo, novo) => {
    expect(enderecoAtualDaTela(antigo)).toBe(novo);
    expect(rotas.enderecoAtual(antigo)).toBe(novo);
  });
});
