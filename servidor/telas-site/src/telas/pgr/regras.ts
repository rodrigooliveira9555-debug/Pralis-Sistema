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

/** Cor do selo do nível (as cores de .pill do site): baixo verde, médio amarelo, alto vermelho e muito alto vermelho cheio (dp.css). */
export const PILL_DO_NIVEL: Record<P.Nivel, string> = {
  baixo: "p-green",
  medio: "p-yellow",
  alto: "p-red",
  muito_alto: "p-red pgr-muito-alto",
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

// ---------- Riscos agrupados (cargo › tipo), com filtro e busca ----------
export type FiltroRiscos = { cargo: string; tipo: string; busca: string };
export type GrupoDoTipo = { tipo: P.TipoDeRisco; rotulo: string; linhas: LinhaDeRisco[] };
export type GrupoDoCargo = { chave: string; cargo: string; total: number; tipos: GrupoDoTipo[] };

/** Um grupo por cargo (A a Z) e, dentro, um por tipo de risco (na ordem do PGR: físico… psicossocial), o mais grave primeiro.
 * A busca não liga para acento nem maiúscula e olha cargo, tipo, perigo, nível, componente, medidas e EPI. */
export function gruposDosRiscos(d: P.PgrResposta, nomes: Map<string, string>, f: FiltroRiscos): GrupoDoCargo[] {
  const termo = P.chaveDoNome(f.busca);
  const casa = (l: LinhaDeRisco) =>
    P.chaveDoNome([l.cargo, l.tipo, l.risco.perigo, l.nivel, l.componente, l.risco.medidas, l.epi].join(" ")).includes(
      termo,
    );
  const linhas = linhasDosRiscos(d, nomes, f.cargo).filter(
    (l) => (!f.tipo || l.risco.tipo === f.tipo) && (!termo || casa(l)),
  );
  const grupos: GrupoDoCargo[] = [];
  for (const l of linhas) {
    const ultimo = grupos.at(-1);
    if (ultimo?.chave === l.risco.cargoChave) ultimo.total++;
    else grupos.push({ chave: l.risco.cargoChave, cargo: l.cargo, total: 1, tipos: [] });
  }
  for (const g of grupos) {
    const doCargo = linhas.filter((l) => l.risco.cargoChave === g.chave);
    g.tipos = P.TIPOS_DE_RISCO.map(([tipo, rotulo]) => ({
      tipo,
      rotulo,
      linhas: doCargo.filter((l) => l.risco.tipo === tipo),
    })).filter((t) => t.linhas.length > 0);
  }
  return grupos;
}

// ---------- Resumo em números ----------
export type ResumoDoPgr = {
  cargos: number;
  cargosComRisco: number;
  semRisco: { chave: string; nome: string }[];
  riscos: number;
  porNivel: { nivel: P.Nivel; rotulo: string; total: number }[];
  componentes: number;
  restritos: number;
  produtosComAlerta: number;
};

/** Os números do topo: cargos vigentes com e sem risco, riscos por nível (o mais grave primeiro), componentes ativos e restritos e os
 * produtos de limpeza que a compra vai avisar (os que têm componente restrito ativo, como /api/produtos/alertas-restritos). */
export function resumoDoPgr(d: P.PgrResposta, vigentes: { chave: string; nome: string }[]): ResumoDoPgr {
  const comRisco = new Set(d.riscos.map((r) => r.cargoChave));
  const semRisco = vigentes.filter((c) => !comRisco.has(c.chave));
  const restritos = new Set(d.componentes.filter((c) => c.ativo && c.restrito).map((c) => c.id));
  return {
    cargos: vigentes.length,
    cargosComRisco: vigentes.length - semRisco.length,
    semRisco,
    riscos: d.riscos.length,
    porNivel: [...P.NIVEIS].reverse().map(([nivel, rotulo]) => ({
      nivel,
      rotulo,
      total: d.riscos.filter((r) => r.nivel === nivel).length,
    })),
    componentes: d.componentes.filter((c) => c.ativo).length,
    restritos: restritos.size,
    produtosComAlerta: new Set(d.usos.filter((u) => restritos.has(u.componenteId)).map((u) => u.produtoId)).size,
  };
}

/** "Padeiro, Caixa, Forneiro e mais 3": os primeiros nomes de uma lista longa. */
export function algunsNomes(nomes: string[], quantos = 4) {
  if (nomes.length <= quantos) return nomes.join(", ");
  return nomes.slice(0, quantos).join(", ") + " e mais " + (nomes.length - quantos);
}

// ---------- Componentes com os produtos onde aparecem ----------
export const FILTROS_DE_COMPONENTE = [
  ["", "Todos"],
  ["restritos", "Só os restritos"],
  ["permitidos", "Só os permitidos"],
  ["inativos", "Só os inativos"],
] as const;
export type FiltroComponentes = (typeof FILTROS_DE_COMPONENTE)[number][0];
export type LinhaDeComponente = {
  componente: P.Componente;
  situacao: { texto: string; pill: string };
  produtos: { id: string; nome: string }[];
};

/** Componentes (ativos primeiro, A a Z) com a situação e os produtos de limpeza onde aparecem, pelo filtro escolhido. */
export function linhasDosComponentes(d: P.PgrResposta, filtro: FiltroComponentes): LinhaDeComponente[] {
  const passa = (c: P.Componente) =>
    filtro === "restritos"
      ? c.ativo && c.restrito
      : filtro === "permitidos"
        ? c.ativo && !c.restrito
        : filtro === "inativos"
          ? !c.ativo
          : true;
  return d.componentes
    .filter(passa)
    .sort((a, b) => Number(b.ativo) - Number(a.ativo) || a.nome.localeCompare(b.nome, "pt-BR"))
    .map((c) => {
      const produtos = new Map<string, string>();
      for (const u of d.usos) if (u.componenteId === c.id) produtos.set(u.produtoId, u.produto);
      return {
        componente: c,
        situacao: situacaoDoComponente(c),
        produtos: [...produtos]
          .map(([id, nome]) => ({ id, nome }))
          .sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR")),
      };
    });
}

/** Texto dos riscos do cargo para a impressão da Ficha de Cargos ("Psicossocial: Metas (Alto); Físico: Calor (Baixo)"). */
export function textoDosRiscos(d: P.PgrResposta, cargoChave: string | undefined) {
  if (!cargoChave) return "";
  return linhasDosRiscos(d, nomesDosCargos([], d.cargos), cargoChave)
    .map((l) => `${l.tipo}: ${l.risco.perigo} (${l.nivel})`)
    .join("; ");
}
