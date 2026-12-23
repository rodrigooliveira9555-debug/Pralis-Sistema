import type { Produto } from "../../base/compras/tipos.ts";
import { hoje } from "../../site/formato.ts";
import * as D from "../horarios/dados.ts";
import * as E from "../horarios/escala.ts";
import type { Horario, HorarioDoCadastro } from "./horario-regras.ts";
import {
  arvoreDeLugares,
  compras,
  nosDosLugares,
  patrimonio,
  pessoasDoSite,
  produtosDoServidor,
  temLugares,
  type Bem,
  type Colaborador,
  type Lugar,
  type Posto,
} from "./site.ts";

// O organograma NÃO tem cadastro próprio (Rodrigo, 29/11/2026, PROJECT_BRAIN/11, P-62): tudo o que ele mostra é escolha do que já existe, por id.

/* ---------- Horário / Escala: o cadastro real (cicluz-horarios-v1, em telas/horarios/dados.ts) ---------- */
export const todosHorarios = (): HorarioDoCadastro[] =>
  D.emMemoria()
    .jornadas.filter((j) => j.modelo)
    .map((j) => ({ ...(j.modelo as Horario), id: j.id, ativo: j.active !== false }));
export const horarioPorId = (id: string | undefined) => (id ? todosHorarios().find((h) => h.id === id) : undefined);
export const vinculados = (id: string) => E.quantosVinculados(D.emMemoria(), "jornada", id, hoje());
export const horarioAtualDe = (pessoaId: string) =>
  E.vinculoNoDia(D.emMemoria(), pessoaId, "jornada", hoje())?.modelId ?? "";

/* ---------- Tudo o que o organograma lê numa passada ---------- */
export type Leitura = {
  /** Lugares ativos, na ordem do cadastro. */
  todos: Lugar[];
  porId: Map<string, Lugar>;
  produtos: Map<string, Produto[]>;
  bens: Map<string, Bem[]>;
  pessoas: Colaborador[];
};
const porLugar = <T>(pares: [string, T][]) => {
  const m = new Map<string, T[]>();
  for (const [id, x] of pares) {
    const lista = m.get(id);
    if (lista) lista.push(x);
    else m.set(id, [x]);
  }
  return m;
};
/** Um cadastro que não carregou não derruba os outros: fica vazio. */
const ou = <T>(ler: () => T[]): T[] => {
  try {
    return ler();
  } catch {
    return [];
  }
};
export const produtosAtivos = () => ou(() => compras().dados.produtos.filter((p) => p.status !== "inativo"));
export const lugaresDoProduto = (p: Produto) => ou(() => compras().lugaresDoProduto(p));
/** Os lugares de cada produto, para uma lista inteira: a árvore é lida uma vez só (sem isso, seria relida a cada produto). */
export function comLugares(produtos: Produto[]) {
  const nos = ou(nosDosLugares);
  return produtos.map((p) => ({ p, lugares: ou(() => compras().lugaresDoProduto(p, nos)) }));
}
export const bensAtivos = () => ou(() => patrimonio().dados.bens.filter((b) => b.ativo !== false));
export function lerTudo(): Leitura {
  const todos = temLugares()
    ? arvoreDeLugares()
        .lugares()
        .filter((l) => !l.inativo)
    : [];
  return {
    todos,
    porId: new Map(todos.map((l) => [l.id, l])),
    produtos: porLugar(
      comLugares(produtosAtivos()).flatMap(({ p, lugares }) => lugares.map((id): [string, Produto] => [id, p])),
    ),
    bens: porLugar(bensAtivos().flatMap((b): [string, Bem][] => (b.localId ? [[b.localId, b]] : []))),
    pessoas: ou(() =>
      pessoasDoSite()
        .selectable()
        .filter((p) => p.active),
    ),
  };
}
/** O lugar aparece no desenho: nem ele nem os de cima foram tirados. */
export function visivel(l: Lugar, porId: Leitura["porId"]): boolean {
  for (let x: Lugar | undefined = l; x; x = x.paiId ? porId.get(x.paiId) : undefined) if (x.fora) return false;
  return true;
}
/** Vagas previstas do posto (DP bloco 03b): posto gravado antes conta 1. */
export const vagasDoPosto = ({ vagas }: Posto) =>
  typeof vagas === "number" && Number.isInteger(vagas) && vagas >= 0 && vagas <= 99 ? vagas : 1;
/** Quem está no posto: o posto aberto da pessoa no servidor (DP bloco 04a, um posto por vez). */
export const pessoasDoPosto = (posto: Posto, pessoas: Colaborador[]) =>
  pessoas.filter((p) => p.postoId && String(p.postoId) === String(posto.id));

/** Grava os lugares de um produto. O catálogo fica no servidor: grava lá, com a versão aberta (como o cadastro do produto). */
export async function gravarLugaresDoProduto(p: Produto, lugarIds: string[]) {
  if (!compras().emModoServidor())
    throw new Error(
      "Os produtos ainda estão sendo levados para o servidor. Peça ao administrador para abrir o S2 e tente de novo.",
    );
  const servidor = produtosDoServidor();
  if (!servidor?.conectado()) throw new Error("Sem conexão com o servidor: o cadastro de produtos só grava conectado.");
  await servidor.editar({ ...p, lugarIds });
}
