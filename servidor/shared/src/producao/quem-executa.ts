// Bloco E da Ficha do Produto (PDF "Estrutura e Processos", 09/12/2026; plano em docs/ficha-produto/estrutura-e-processos.md, item E2):
// quem pode executar uma etapa = os cargos ligados ao produto ou ao setor (posto no lugar, organograma) cujo nível é MAIOR OU IGUAL ao
// nível mínimo da etapa. A etapa nova guarda só o nível mínimo, sem cargo fixo. Regra pura: quem lê os cargos e o nível de cada um
// (cadastro de cargos, item E1) e quem usa o resultado (cronograma e custo de mão de obra, E2/E3) ficam fora daqui.
//
// Escala: a de hoje, do menor para o maior (P-71 (4): "mantém os 5"). O PDF fala em 3 (iniciante, intermediário, avançado), que são
// parte dos 5 na mesma ordem: passar de 5 para 3 é a pergunta 7, aberta. A regra compara pela posição na escala, então vale nos dois casos.
// Fonte única: a etapa da Ficha Técnica (NIVEIS_ETAPA) e o cargo (coluna cargos.nivel, 0079) usam esta escala.
//
// Decisões técnicas (não são regra de negócio nova; o Zé confere na PR):
// - etapa sem nível mínimo: qualquer cargo ligado executa (é o "maior ou igual" sem limite de baixo);
// - etapa com mínimo e cargo sem nível no cadastro: não executa, e volta em `semNivel` para a tela pedir o nível no cadastro;
// - cargo inativo fica de fora; o vínculo é pelo id (o mesmo cargo ligado pelo produto e pelo setor conta uma vez).

export const NIVEIS_PROFISSIONAIS = ["ajudante", "iniciante", "intermediario", "avancado", "especialista"] as const;
export type NivelProfissional = (typeof NIVEIS_PROFISSIONAIS)[number];
/** Nomes na tela (a etapa da ficha técnica e o cadastro do cargo). */
export const NOMES_NIVEL_PROFISSIONAL: Record<NivelProfissional, string> = {
  ajudante: "Ajudante",
  iniciante: "Profissional iniciante",
  intermediario: "Profissional intermediário",
  avancado: "Profissional avançado",
  especialista: "Especialista"
};

export type CargoParaEtapa = {
  /** Id do cargo como pessoas e postos guardam ("ref:N" ou o id próprio do cargo cadastrado). */
  id: string;
  nome: string;
  nivel: NivelProfissional | null;
  inativo?: boolean;
};

export type QuemExecuta = {
  /** Podem executar, do menor nível para o maior (os sem nível por último, quando a etapa não tem mínimo). */
  aptos: CargoParaEtapa[];
  /** Ligados ao produto/setor, mas com nível abaixo do mínimo da etapa. */
  abaixoDoNivel: CargoParaEtapa[];
  /** Ligados, mas sem nível no cadastro do cargo: não dá para dizer se atendem ao mínimo. */
  semNivel: CargoParaEtapa[];
};

const posicao = (nivel: NivelProfissional | null) => (nivel === null ? -1 : NIVEIS_PROFISSIONAIS.indexOf(nivel));

/** O nível guardado (texto do aparelho ou do banco) como nível da escala; o que não está nela vira null. */
export function nivelProfissional(valor: unknown): NivelProfissional | null {
  if (typeof valor !== "string") return null;
  const v = valor.trim().toLowerCase();
  return (NIVEIS_PROFISSIONAIS as readonly string[]).includes(v) ? (v as NivelProfissional) : null;
}

/** O cargo com este nível atende ao mínimo? Sem mínimo, sempre; com mínimo e sem nível no cargo, não. */
export function atendeAoNivel(nivelDoCargo: NivelProfissional | null, nivelMinimo: NivelProfissional | null): boolean {
  if (nivelMinimo === null) return true;
  const n = posicao(nivelProfissional(nivelDoCargo));
  return n >= 0 && n >= posicao(nivelMinimo);
}

const ordem = (a: CargoParaEtapa, b: CargoParaEtapa) => {
  const pa = posicao(a.nivel);
  const pb = posicao(b.nivel);
  if (pa !== pb) return pa < 0 ? 1 : pb < 0 ? -1 : pa - pb;
  return a.nome.localeCompare(b.nome, "pt-BR") || a.id.localeCompare(b.id);
};

/** Quem pode executar a etapa, dados os cargos ligados ao produto/setor e o nível mínimo dela. Não muda a lista recebida. */
export function quemPodeExecutar(cargos: readonly CargoParaEtapa[], nivelMinimo: NivelProfissional | null): QuemExecuta {
  const vistos = new Set<string>();
  const ativos: CargoParaEtapa[] = [];
  for (const c of cargos) {
    if (c.inativo || vistos.has(c.id)) continue;
    vistos.add(c.id);
    ativos.push({ ...c, nivel: nivelProfissional(c.nivel) });
  }
  const r: QuemExecuta = { aptos: [], abaixoDoNivel: [], semNivel: [] };
  for (const c of ativos) {
    if (atendeAoNivel(c.nivel, nivelMinimo)) r.aptos.push(c);
    else if (c.nivel === null) r.semNivel.push(c);
    else r.abaixoDoNivel.push(c);
  }
  r.aptos.sort(ordem);
  r.abaixoDoNivel.sort(ordem);
  r.semNivel.sort(ordem);
  return r;
}
