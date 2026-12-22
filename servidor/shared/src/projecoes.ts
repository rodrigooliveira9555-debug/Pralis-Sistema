// Configurações › Usuários › Dados no Servidor (migração para React, entrega 17, 21/12/2026). Cada assunto gravado pelo site vira tabelas
// no banco a cada gravação (as "projeções"); a tela mostra se está em dia ou o que corrigir. Era dist/acessos/dados.js, com os mesmos
// assuntos e textos. Só o administrador acompanha (antes a regra só existia na tela; agora o servidor também confere).

/** Os assuntos que a tela mostra, na ordem e com os nomes de antes. */
export const ASSUNTOS_DA_TELA: readonly (readonly [assunto: string, nome: string])[] = [
  ["financeiro", "Financeiro (grupos, tipos de venda, bandeiras, operadoras e taxas)"],
  ["contas", "Contas"],
  ["cargos", "Cargos"],
  ["salarios", "Salários por vigência"],
  ["ficha-de-cargos", "Ficha de cargos"],
  ["locais", "Áreas e setores"],
  ["organograma", "Organograma"],
  ["identidade", "Ícones e cores próprios"],
];

export type SituacaoDoAssunto = { assunto: string; situacao: string; mensagem: string | null };
export type ProjecoesResposta = { assuntos: SituacaoDoAssunto[] };
export type LinhaDaTela = { assunto: string; nome: string; situacao: "em_dia" | "corrigir" | "sem_dados"; mensagem: string };

/** As linhas da tela: assunto sem registro (ou "sem_dados") é "Sem dados ainda"; "ok" é "Em dia"; o resto, "Precisa de correção". */
export function linhasDaTela(assuntos: readonly SituacaoDoAssunto[]): LinhaDaTela[] {
  const por = new Map(assuntos.map((a) => [a.assunto, a]));
  return ASSUNTOS_DA_TELA.map(([assunto, nome]) => {
    const a = por.get(assunto);
    const situacao = !a || a.situacao === "sem_dados" ? "sem_dados" : a.situacao === "ok" ? "em_dia" : "corrigir";
    return { assunto, nome, situacao, mensagem: a?.mensagem ?? "" };
  });
}