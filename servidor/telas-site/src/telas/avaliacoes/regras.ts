// Avaliações: os critérios (textos do Rodrigo) e as contas, sem tela e sem armazenamento. O avaliador marca o que está conforme, não
// conforme ou não se aplica; o aproveitamento = conformes ÷ (conformes + não conformes). Nada aqui calcula premiação, ponto ou venda:
// premiações e metas aguardam regras aprovadas.

export type Grupo = "horario" | "apresentacao" | "higiene" | "produto" | "ambiente" | "servico";
export type Categoria = "produto" | "ambiente" | "servico";
/** ok: conforme; bad: não conforme; na: não se aplica; vazio: ainda não avaliado (os nomes são os do documento gravado). */
export type Marca = "" | "ok" | "bad" | "na";
export type Resposta = {
  key: string;
  group: Grupo;
  groupTitle: string;
  label: string;
  state: Marca;
  reason: string;
  note: string;
};
/** De quem ou do que é a avaliação, com os grupos de critérios dela. */
export type Contexto = {
  mode: "individual" | "equipe";
  category?: Categoria;
  sectorId: string;
  personId?: string;
  productId?: string;
  groups: Grupo[];
};

export const CRITERIOS: Record<Grupo, { title: string; items: string[]; note?: string; reasons?: string[] }> = {
  horario: {
    title: "Cumprimento do horário de trabalho",
    items: ["Trabalha todos os dias previstos na escala", "Bate o ponto corretamente"],
    note: "Ainda não integrado aos registros de ponto: marque manualmente por enquanto.",
  },
  apresentacao: {
    title: "Apresentação pessoal",
    items: ["Touca/Boné", "Camisa", "Avental", "Crachá", "Calça", "Sapato"],
    reasons: ["Não tem", "Sujo"],
  },
  higiene: {
    title: "Higiene pessoal",
    items: [
      "Cabelo preso",
      "Cabelo aparado",
      "Barba aparada/baixa",
      "Maquiagem discreta",
      "Brinco pequeno",
      "Sem adereços (anel, cordão, pulseira)",
      "Perfume ou desodorante com cheiro suave",
    ],
  },
  produto: { title: "Produto — Bonito, Fresco e Saboroso", items: ["Acabamento", "Textura", "Cheiro", "Sabor"] },
  ambiente: { title: "Ambiente — Reposto, Organizado e Limpo", items: ["Reposição", "Organização", "Limpeza"] },
  servico: {
    title: "Serviço — Rápido, Gentil e Sugestivo",
    items: [
      "Proatividade",
      "Educação (cumprimentos, agradecimentos)",
      "Simpatia (sorriso, boa intenção)",
      "Boa vontade (disposição para atender e ajudar)",
      "Capricho/Zelo",
    ],
  },
};
export const GRUPOS_DO_INDIVIDUAL: Grupo[] = ["horario", "apresentacao", "higiene"];
export const EQUIPE: Record<Categoria, string> = { produto: "Produto", ambiente: "Ambiente", servico: "Serviço" };

const HORARIOS = "Cumprimento de Horários e Disciplina",
  APRESENTACAO = "Apresentação e Higiene Pessoal",
  ROTINAS = "Cumprimento de Atividades e Rotinas",
  RESPEITO = "Respeito, Comunicação e Relacionamento";
/** Vínculo com Ocorrências: cada grupo de critérios aponta para uma categoria delas (só consulta; nada vira advertência). */
export const CATEGORIA_DA_OCORRENCIA: Partial<Record<Grupo, string>> = {
  horario: HORARIOS,
  apresentacao: APRESENTACAO,
  higiene: APRESENTACAO,
  ambiente: ROTINAS,
  servico: RESPEITO,
};
export const TITULO_DO_VINCULO: Record<string, string> = {
  [HORARIOS]: "Avaliações — Cumprimento de Horários",
  [APRESENTACAO]: "Avaliações — Apresentação Pessoal e Higiene",
  [ROTINAS]: "Avaliações — Ambiente e Rotina",
  [RESPEITO]: "Avaliações — Serviço e Relacionamento",
};
export const VENDAS_POR_SETOR = "Aumento de vendas por setor";
export const INDICADORES = ["Aumento de vendas gerais", VENDAS_POR_SETOR, "Aumento do ticket médio"];

export const respostasEmBranco = (grupos: Grupo[]): Resposta[] =>
  grupos.flatMap((g) =>
    CRITERIOS[g].items.map((label, i) => ({
      key: g + ":" + i,
      group: g,
      groupTitle: CRITERIOS[g].title,
      label,
      state: "" as const,
      reason: "",
      note: "",
    })),
  );

export function contar(respostas: Pick<Resposta, "state">[]) {
  const quantas = (m: Marca) => respostas.filter((r) => r.state === m).length;
  const ok = quantas("ok"),
    bad = quantas("bad"),
    applicable = ok + bad;
  return {
    ok,
    bad,
    na: quantas("na"),
    pending: respostas.filter((r) => !r.state).length,
    applicable,
    pct: applicable ? Math.round((ok / applicable) * 1000) / 10 : null,
  };
}
const comVirgula = (n: number) => String(n).replace(".", ",") + "%";
export const textoDoPct = (pct: number | null | undefined) => (pct == null ? "—" : comVirgula(pct));
/** A variação da Avaliação Geral na lista: +12,6% vs referência. */
export const textoDaVariacao = (pct: number) => (pct > 0 ? "+" : "") + comVirgula(pct) + " vs referência";

/** Centavos do campo de dinheiro; vazio ou zero → null. */
export function centavos(texto: string): number | null {
  const d = texto.replace(/\D/g, "").slice(0, 15);
  return Number(d) > 0 ? Number(d) : null;
}
export type Geral = {
  company: string;
  sectorId: string;
  indicator: string;
  from: string;
  to: string;
  refCents: number;
  realCents: number;
  diffPct: number;
};
/** Confere a Avaliação Geral: tudo o que falta de uma vez, ou a comparação pronta. */
export function comparar(c: {
  empresa: string;
  setorId: string;
  indicador: string;
  de: string;
  ate: string;
  referencia: number | null;
  realizado: number | null;
}): { erro: string } | { geral: Geral } {
  const erros: string[] = [];
  if (!c.empresa) erros.push("Informe a empresa.");
  if (!c.indicador) erros.push("Selecione o indicador.");
  if (!c.de || !c.ate) erros.push("Informe o período de referência.");
  else if (c.ate < c.de) erros.push("O fim do período não pode ser anterior ao início.");
  if (c.indicador === VENDAS_POR_SETOR && !c.setorId) erros.push("Selecione o setor para este indicador.");
  if (c.referencia === null) erros.push("Informe o valor de referência.");
  if (c.realizado === null) erros.push("Informe o valor realizado.");
  if (erros.length || c.referencia === null || c.realizado === null) return { erro: erros.join(" ") };
  return {
    geral: {
      company: c.empresa,
      sectorId: c.setorId,
      indicator: c.indicador,
      from: c.de,
      to: c.ate,
      refCents: c.referencia,
      realCents: c.realizado,
      diffPct: Math.round(((c.realizado - c.referencia) / c.referencia) * 1000) / 10,
    },
  };
}
export function textoDaComparacao(g: Geral, dinheiro: (centavos: number) => string) {
  const diferenca = g.realCents - g.refCents;
  if (!diferenca) return "realizado igual à referência.";
  return (
    `realizado ${comVirgula(Math.abs(g.diffPct))} ${diferenca > 0 ? "acima" : "abaixo"} da referência ` +
    `(${diferenca > 0 ? "+" : "−"}${dinheiro(Math.abs(diferenca))}).`
  );
}
