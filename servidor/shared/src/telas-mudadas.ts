// Telas que mudaram de lugar no menu do site. A Agenda guarda o endereço da tela na tarefa e na escolha do ícone: o antigo é lido como
// o de hoje, sem mexer no que está gravado. 22/12/2026 (Marco): o DP fica em Saídas · Despesas; o menu Gestão de Pessoas saiu, e
// Admissão, Período de Teste e Demissão ficam em Relatórios. A mesma lista está em dist/rotas.js (o site antigo não importa daqui);
// servidor/tests/unidade/telas-mudadas.test.ts confere que são iguais.

const LANCAMENTOS = "saidas-despesas/lancamentos-colaboradores";
const CADASTROS = "saidas-despesas/cadastros-geral-colaboradores";
const RELATORIOS = "saidas-despesas/relatorios";

/** Menu/seção antigos → cartão → menu/seção de hoje ("" vale para a própria seção e para os cartões sem linha). */
export const TELAS_MUDADAS: Record<string, Record<string, string>> = {
  "saidas-despesas/lancamentos-colaboradores": {
    trial: RELATORIOS,
    admission: RELATORIOS,
    dismissal: RELATORIOS,
  },
  "saidas-despesas/lancamentos": {
    "despesas-colaboradores": LANCAMENTOS,
    "folha-importacao": LANCAMENTOS,
  },
  "gestao-de-pessoas/cadastros": { "": CADASTROS },
  "gestao-de-pessoas/colaboradores": { "": CADASTROS },
  "gestao-de-pessoas/lancamentos": { "": LANCAMENTOS },
  "gestao-de-pessoas/ponto-eletronico": { "": LANCAMENTOS },
  "gestao-de-pessoas/processos": { "": RELATORIOS, capacitacao: LANCAMENTOS },
  "gestao-de-pessoas/avaliacoes": { "": "avaliacoes" },
  "gestao-de-pessoas/pastas-e-documentacoes": {
    "": "saidas-despesas/pastas-documentos",
  },
  "gestao-de-pessoas/relatorios": { "": RELATORIOS },
};

/** O endereço de hoje de uma tela ("#/menu/seção/cartão…"). Endereço que não mudou volta igual. */
export function enderecoAtualDaTela(endereco: string): string {
  if (!endereco.startsWith("#/")) return endereco;
  const rota = endereco.slice(2).split("/").filter(Boolean);
  const lista = TELAS_MUDADAS[rota.slice(0, 2).join("/")];
  const novo = lista?.[rota[2] ?? ""] || lista?.[""];
  return novo ? "#/" + [novo, ...rota.slice(2)].join("/") : endereco;
}
