import { describe, expect, it } from "vitest";
import { enderecoAtualDaTela } from "@cicluz/shared/telas-mudadas.ts";
import { enderecoAtual, lerEndereco, montarEndereco, rotaAtual, slug, slugMenu } from "./enderecos.ts";

// Os casos de tests/rotas.cjs e a troca dos endereços antigos (o servidor e o site leem a mesma lista: shared/src/telas-mudadas.ts).
describe("endereço das telas", () => {
  it.each([
    ["Entradas · Vendas / Faturamento", "entradas-vendas"],
    ["Transferências · Contas / Locais", "transferencias-contas"],
    ["Saídas · Despesas / Custos", "saidas-despesas"],
    ["Saídas · Mercadorias / CMV", "saidas-mercadorias"],
    ["Saídas · Retiradas / Investimentos", "saidas-retiradas"],
    ["Resultados · Relatórios", "resultados-relatorios"],
    ["Configurações", "configuracoes"],
    ["Agenda/Atividades", "agenda"],
    ["Gestão de Pessoas", "gestao-de-pessoas"],
  ])("menu %s → %s", (nome, esperado) => expect(slugMenu(nome)).toBe(esperado));

  it.each([
    ["Lançamentos Produção", "lancamentos-producao"],
    ["Gestão de Pessoas (revisar)", "gestao-de-pessoas-revisar"],
    ["caixa:abertura", "caixa-abertura"],
    ["vz-doc-Imagens", "vz-doc-imagens"],
  ])("%s → %s", (texto, esperado) => expect(slug(texto)).toBe(esperado));

  it("lê e monta o endereço", () => {
    expect(lerEndereco("#/configuracoes/senhas/acessos-senhas")).toEqual(["configuracoes", "senhas", "acessos-senhas"]);
    expect(lerEndereco("#/visao-geral/")).toEqual(["visao-geral"]);
    expect(lerEndereco("#/a/%E0%A4%A")).toEqual(["a", "%E0%A4%A"]);
    expect(lerEndereco("#cadastro-completo/abc")).toBeNull(); // o link de cadastro completo continua com o people.js
    expect(lerEndereco("")).toBeNull();
    expect(montarEndereco(["configuracoes", "usuarios", "acessos-usuarios"])).toBe(
      "#/configuracoes/usuarios/acessos-usuarios",
    );
  });

  it("os setores do menu têm endereços diferentes", () => {
    const setores = [
      "Entradas · Vendas / Faturamento",
      "Transferências · Contas / Locais",
      "Saídas · Despesas / Custos",
      "Saídas · Mercadorias / CMV",
      "Saídas · Retiradas / Investimentos",
      "Resultados · Relatórios",
      "Configurações",
      "Agenda/Atividades",
      "Entrevistas",
      "Gestão de Pessoas",
      "Visão geral",
    ];
    expect(new Set(setores.map(slugMenu)).size).toBe(setores.length);
  });

  it.each([
    ["#/saidas-despesas/lancamentos-colaboradores/trial", "#/gestao-de-pessoas/processos/trial"],
    ["#/saidas-despesas/lancamentos-colaboradores/admission", "#/gestao-de-pessoas/processos/admission"],
    ["#/saidas-despesas/lancamentos-colaboradores/folha-importacao", "#/saidas-despesas/lancamentos/folha-importacao"],
    ["#/saidas-despesas/cadastros-geral-colaboradores", "#/gestao-de-pessoas/cadastros"],
    ["#/saidas-despesas/relatorios/mapa-loja", "#/gestao-de-pessoas/relatorios/mapa-loja"],
    ["#/avaliacoes/avaliacao-do-setor", "#/gestao-de-pessoas/avaliacoes/avaliacao-do-setor"],
    // Não mudaram: ficam iguais.
    ["#/saidas-despesas/lancamentos/ti-despesas", "#/saidas-despesas/lancamentos/ti-despesas"],
    ["#/saidas-despesas/relatorios/folha-custos", "#/saidas-despesas/relatorios/folha-custos"],
    ["#/saidas-despesas/estoque/uniforms-stock", "#/saidas-despesas/estoque/uniforms-stock"],
    ["#/gestao-de-pessoas/processos/trial", "#/gestao-de-pessoas/processos/trial"],
    ["", ""],
  ])("%s abre %s, no site e no servidor", (antigo, novo) => {
    expect(enderecoAtual(antigo)).toBe(novo);
    expect(enderecoAtualDaTela(antigo)).toBe(novo);
  });

  it("a rota que não mudou volta a mesma (quem abre a tela compara por ela)", () => {
    const rota = ["configuracoes", "senhas"];
    expect(rotaAtual(rota)).toBe(rota);
  });
});
