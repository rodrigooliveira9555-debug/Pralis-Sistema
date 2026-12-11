// Devolução no desligamento (0076, P-91): crachá, chave e EPI que ficam fora do DES - Uniformes. Regras puras, sem Zod: a tela de
// DES - Demissão / Desligamento (React) importa daqui; a API confere com devolucoes.ts. O uniforme e o EPI entregues pelo DES - Uniformes
// continuam no item "Uniformes devolvidos" do checklist (não entram aqui, para não contar duas vezes).

export const TIPOS_DEVOLUCAO = ["cracha", "chave", "epi", "outro"] as const;
export type TipoDevolucao = (typeof TIPOS_DEVOLUCAO)[number];
export const ROTULO_TIPO: Record<TipoDevolucao, string> = {
  cracha: "Crachá",
  chave: "Chave",
  epi: "EPI fora do Uniformes",
  outro: "Outro item da empresa",
};
export const SITUACOES_DEVOLUCAO = ["pendente", "devolvido", "nao_devolvido"] as const;
export type SituacaoDevolucao = (typeof SITUACOES_DEVOLUCAO)[number];
export const ROTULO_SITUACAO: Record<SituacaoDevolucao, string> = {
  pendente: "A devolver",
  devolvido: "Devolvido",
  nao_devolvido: "Não devolvido",
};

export type ItemDevolucao = {
  id: string;
  colaboradorId: string;
  tipo: TipoDevolucao;
  descricao: string;
  identificacao: string;
  situacao: SituacaoDevolucao;
  devolvidoEm: string | null;
  observacao: string;
  versao: number;
  atualizadoEm: string;
};

export type ContagemDevolucao = { total: number; pendentes: number; devolvidos: number; naoDevolvidos: number };
export function contarDevolucoes(itens: readonly Pick<ItemDevolucao, "situacao">[]): ContagemDevolucao {
  return {
    total: itens.length,
    pendentes: itens.filter((i) => i.situacao === "pendente").length,
    devolvidos: itens.filter((i) => i.situacao === "devolvido").length,
    naoDevolvidos: itens.filter((i) => i.situacao === "nao_devolvido").length,
  };
}

/**
 * Situação do item "Crachá, chave e EPI devolvidos" do checklist da demissão. Sem nada lançado, pede ao DP que lance o que a pessoa tem
 * ou marque não aplicável. Com tudo resolvido (devolvido, ou não devolvido com o motivo), fica feito; o que não voltou aparece no texto
 * para o DP analisar. O sistema não decide desconto nenhum.
 */
export function situacaoDoChecklist(
  itens: readonly Pick<ItemDevolucao, "situacao">[],
  naoAplicavel: boolean,
): { estado: "feito" | "na" | "pendente"; texto: string } {
  const c = contarDevolucoes(itens);
  if (!c.total) {
    return naoAplicavel
      ? { estado: "na", texto: "Não aplicável" }
      : { estado: "pendente", texto: "Lance o que a pessoa tem a devolver" };
  }
  const plural = (n: number, um: string, varios: string) => n + " " + (n === 1 ? um : varios);
  if (c.pendentes) return { estado: "pendente", texto: plural(c.pendentes, "item a devolver", "itens a devolver") };
  return {
    estado: "feito",
    texto:
      plural(c.devolvidos, "devolvido", "devolvidos") +
      (c.naoDevolvidos ? " · " + plural(c.naoDevolvidos, "não devolvido", "não devolvidos") : ""),
  };
}
