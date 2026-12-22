import { createRequire } from "node:module";
import { describe, expect, it } from "vitest";
import { enderecoAtualDaTela, TELAS_MUDADAS } from "@cicluz/shared";

// O DP fica em Saídas · Despesas (Marco, 22/12/2026). Link, favorito e tarefa da Agenda com o endereço do menu Gestão de Pessoas, ou com
// o lugar antigo dos três processos, continuam abrindo a mesma tela, e o site (dist/rotas.js) e o servidor trocam pelo mesmo endereço.
const rotas = createRequire(import.meta.url)("../../../dist/rotas.js") as {
  MUDOU: Record<string, Record<string, string>>;
  enderecoAtual(e: string): string;
};

describe("telas que mudaram de lugar no menu", () => {
  it("a lista do servidor é igual à do site", () => {
    expect(TELAS_MUDADAS).toEqual(rotas.MUDOU);
  });

  it.each([
    ["#/gestao-de-pessoas/processos/trial", "#/saidas-despesas/relatorios/trial"],
    ["#/gestao-de-pessoas/processos/capacitacao", "#/saidas-despesas/lancamentos-colaboradores/capacitacao"],
    ["#/gestao-de-pessoas/cadastros/exam-types", "#/saidas-despesas/cadastros-geral-colaboradores/exam-types"],
    ["#/gestao-de-pessoas/colaboradores/simple", "#/saidas-despesas/cadastros-geral-colaboradores/simple"],
    ["#/gestao-de-pessoas/lancamentos/exams-result", "#/saidas-despesas/lancamentos-colaboradores/exams-result"],
    ["#/gestao-de-pessoas/lancamentos", "#/saidas-despesas/lancamentos-colaboradores"],
    ["#/gestao-de-pessoas/relatorios/mapa-loja", "#/saidas-despesas/relatorios/mapa-loja"],
    ["#/gestao-de-pessoas/avaliacoes/avaliacao-do-setor", "#/avaliacoes/avaliacao-do-setor"],
    ["#/gestao-de-pessoas/pastas-e-documentacoes/vz-doc-des-documentos-colaboradores", "#/saidas-despesas/pastas-documentos/vz-doc-des-documentos-colaboradores"],
    ["#/saidas-despesas/lancamentos-colaboradores/admission", "#/saidas-despesas/relatorios/admission"],
    ["#/saidas-despesas/lancamentos/folha-importacao", "#/saidas-despesas/lancamentos-colaboradores/folha-importacao"],
    // Não mudaram: ficam iguais.
    ["#/saidas-despesas/lancamentos-colaboradores/occurrences", "#/saidas-despesas/lancamentos-colaboradores/occurrences"],
    ["#/saidas-despesas/lancamentos/vz-lan-des-despesas", "#/saidas-despesas/lancamentos/vz-lan-des-despesas"],
    ["#/saidas-despesas/relatorios/trial", "#/saidas-despesas/relatorios/trial"],
    ["#/avaliacoes/avaliacao-em-equipe", "#/avaliacoes/avaliacao-em-equipe"],
    ["", ""],
  ])("%s → %s", (antigo, novo) => {
    expect(enderecoAtualDaTela(antigo)).toBe(novo);
    expect(rotas.enderecoAtual(antigo)).toBe(novo);
  });
});
