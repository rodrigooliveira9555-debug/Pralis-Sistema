import * as P from "@cicluz/shared/dp/pgr.ts";

// Regras de tela do DES - PGR / Riscos (DP bloco 13), sem React: as linhas da tabela de riscos com os nomes (cargo, componente, EPI) e
// a situação de cada componente. As regras de negócio ficam em @cicluz/shared/dp/pgr.ts (as mesmas do servidor).

export type LinhaDeRisco = {
  risco: P.Risco;
  cargo: string;
  tipo: string;
  nivel: string;
  componente: string;
  epi: string;
};

/** Nome de cada cargo: o vigente da tela de cargos primeiro; o que saiu dela fica com o nome do servidor (ou a chave). */
export function nomesDosCargos(
  vigentes: { chave: string; nome: string }[],
  doServidor: { chave: string; nome: string }[],
) {
  const nomes = new Map(doServidor.map((c) => [c.chave, c.nome]));
  for (const c of vigentes) nomes.set(c.chave, c.nome);
  return nomes;
}

/** Linhas dos riscos: por cargo (A a Z) e, dentro dele, o mais grave primeiro. filtro = chave do cargo ("" = todos). */
export function linhasDosRiscos(d: P.PgrResposta, nomes: Map<string, string>, filtro: string): LinhaDeRisco[] {
  const comp = new Map(d.componentes.map((c) => [c.id, c.nome]));
  const epi = new Map(d.epis.map((e) => [e.id, e.nome]));
  const chaves = [...new Set(d.riscos.map((r) => r.cargoChave))].filter((c) => !filtro || c === filtro);
  const nome = (c: string) => nomes.get(c) ?? c;
  chaves.sort((a, b) => nome(a).localeCompare(nome(b), "pt-BR"));
  return chaves.flatMap((c) =>
    P.riscosDoCargo(d.riscos, c).map((r) => ({
      risco: r,
      cargo: nome(c),
      tipo: P.rotuloDoTipo(r.tipo),
      nivel: P.rotuloDoNivel(r.nivel),
      componente: r.componenteId ? (comp.get(r.componenteId) ?? "Componente fora do cadastro") : "",
      epi: r.epiPecas.map((p) => epi.get(p) ?? "Peça " + p).join(", "),
    })),
  );
}

/** Cor do selo do nível (as cores de .pill do site): baixo verde, médio amarelo, alto e muito alto vermelho. */
export const PILL_DO_NIVEL: Record<P.Nivel, string> = {
  baixo: "p-green",
  medio: "p-yellow",
  alto: "p-red",
  muito_alto: "p-red",
};

/** Situação do componente na lista: inativo vence restrito. */
export const situacaoDoComponente = (c: P.Componente): { texto: string; pill: string } =>
  !c.ativo
    ? { texto: "Inativo", pill: "" }
    : c.restrito
      ? { texto: "Restrito", pill: "p-red" }
      : { texto: "Permitido", pill: "p-green" };

/** Componentes que o risco químico pode escolher: os ativos e o que já está no risco. */
export const componentesParaEscolher = (lista: P.Componente[], atual: string | null) =>
  lista.filter((c) => c.ativo || c.id === atual).sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));

/** Texto dos riscos do cargo para a impressão da Ficha de Cargos ("Psicossocial: Metas (Alto); Físico: Calor (Baixo)"). */
export function textoDosRiscos(d: P.PgrResposta, cargoChave: string | undefined) {
  if (!cargoChave) return "";
  return linhasDosRiscos(d, nomesDosCargos([], d.cargos), cargoChave)
    .map((l) => `${l.tipo}: ${l.risco.perigo} (${l.nivel})`)
    .join("; ");
}
