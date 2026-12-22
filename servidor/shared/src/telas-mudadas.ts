// Telas que mudaram de lugar no menu do site (21/12/2026, menu Gestão de Pessoas). A Agenda guarda o endereço da tela na tarefa e na
// escolha do ícone: o antigo é lido como o novo, sem mexer no que está gravado. A mesma lista está em dist/rotas.js (o site antigo não
// importa daqui); servidor/tests/unidade/telas-mudadas.test.ts confere que são iguais.

/** Menu/seção antigos → cartão → menu/seção novos ("" é a própria seção). */
export const TELAS_MUDADAS: Record<string, Record<string, string>> = {
  "saidas-despesas/lancamentos-colaboradores": {
    "": "gestao-de-pessoas/lancamentos",
    exams: "gestao-de-pessoas/lancamentos",
    uniforms: "gestao-de-pessoas/lancamentos",
    occurrences: "gestao-de-pessoas/lancamentos",
    trial: "gestao-de-pessoas/lancamentos",
    ponto: "gestao-de-pessoas/ponto-eletronico",
    admission: "gestao-de-pessoas/processos",
    dismissal: "gestao-de-pessoas/processos",
    capacitacao: "gestao-de-pessoas/processos",
    "despesas-colaboradores": "saidas-despesas/lancamentos",
    "folha-importacao": "saidas-despesas/lancamentos",
  },
  "saidas-despesas/cadastros-geral-colaboradores": {
    "": "gestao-de-pessoas/cadastros",
    simple: "gestao-de-pessoas/colaboradores",
    form: "gestao-de-pessoas/colaboradores",
    "config-area": "gestao-de-pessoas/cadastros",
    jobs: "gestao-de-pessoas/cadastros",
    "salary-update": "gestao-de-pessoas/cadastros",
    "plano-cargos": "gestao-de-pessoas/cadastros",
    "job-profiles": "gestao-de-pessoas/cadastros",
    "compras-organograma-multifuncional": "gestao-de-pessoas/cadastros",
    "jornada-shifts": "gestao-de-pessoas/cadastros",
    "occurrence-catalog": "gestao-de-pessoas/cadastros",
    "uniform-types": "gestao-de-pessoas/cadastros",
    pgr: "gestao-de-pessoas/cadastros",
  },
  "saidas-despesas/relatorios": {
    "vz-rel-des-uniformes": "gestao-de-pessoas/relatorios",
    "vz-rel-des-ocorrencias": "gestao-de-pessoas/relatorios",
    "exams-report": "gestao-de-pessoas/relatorios",
    collaborators: "gestao-de-pessoas/relatorios",
    "quadro-lotacao": "gestao-de-pessoas/relatorios",
    "mapa-loja": "gestao-de-pessoas/relatorios",
  },
  "saidas-despesas/pastas-documentos": {
    "vz-doc-des-contratos-colaboradores":
      "gestao-de-pessoas/pastas-e-documentacoes",
    "vz-doc-des-documentos-colaboradores":
      "gestao-de-pessoas/pastas-e-documentacoes",
  },
};

/** O endereço de hoje de uma tela ("#/menu/seção/cartão…"). Endereço que não mudou volta igual. */
export function enderecoAtualDaTela(endereco: string): string {
  if (!endereco.startsWith("#/")) return endereco;
  const rota = endereco.slice(2).split("/").filter(Boolean);
  if (rota[0] === "avaliacoes")
    return "#/" + ["gestao-de-pessoas", ...rota].join("/");
  const novo = TELAS_MUDADAS[rota.slice(0, 2).join("/")]?.[rota[2] ?? ""];
  return novo ? "#/" + [novo, ...rota.slice(2)].join("/") : endereco;
}
