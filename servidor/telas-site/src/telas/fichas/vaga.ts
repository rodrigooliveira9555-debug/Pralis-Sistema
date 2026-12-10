import type { LugarDp, PostoDp } from "@cicluz/shared/dp/postos.ts";
import { CAMPOS_DE_LISTA, CAMPOS_DE_TEXTO, linhas, linhasDaFicha, listaDa, textoDa } from "./regras.ts";
import type { Cargo, DadosDasFichas, Ficha, FichaDaVaga, Vinculo } from "./tipos.ts";

// Ficha do cargo OU da vaga (decisão do Marco em 10/12/2026: "pode manter como selecionar os 2"; ESP §1 e §2.5). A vaga é um posto de
// DES - Área / Setor / Local (cargo + lugar + horário). A ficha da vaga guarda só os itens que ela define: o item próprio SUBSTITUI o
// do cargo (D3); o que ela não define vem do cargo. Lugar, horário, contratação e vagas previstas são do posto. Sem tela aqui.

export type Origem = "Vaga" | "Cargo" | "Posto";
export type LinhaComOrigem = [string, string, Origem];

/** D2: o que a vaga pode ter próprio (textos e listas). O resto é sempre do cargo (CBO, código, contratação, documentos, dinheiro,
 *  carreira, hierarquia, exigências). Uniformes e exames próprios da vaga vêm na entrega B (servidor). */
export const TEXTOS_DA_VAGA = ["autonomyLevel", "values"] as const;
export const LISTAS_DA_VAGA = [
  "primary",
  "secondary",
  "punctual",
  "eventual",
  "respect",
  "qObjectives",
  "qService",
  "qProduct",
  "qEnvironment",
  "qOther",
  "kpis",
  "conditions",
] as const;
const DA_VAGA = new Set<string>([...TEXTOS_DA_VAGA, ...LISTAS_DA_VAGA]);
export const ehDaVaga = (campo: string) => DA_VAGA.has(campo);

/** Os campos que a vaga pode ter próprios, na ordem da ficha, com o nome e se é lista. */
export const CAMPOS_DA_VAGA: { campo: string; nome: string; lista: boolean }[] = [
  ...CAMPOS_DE_TEXTO.filter(([k]) => DA_VAGA.has(k)).map(([campo, nome]) => ({ campo, nome, lista: false })),
  ...CAMPOS_DE_LISTA.filter(([k]) => DA_VAGA.has(k)).map(([campo, nome]) => ({ campo, nome, lista: true })),
];

/** Postos do cargo: o posto guarda o id do cadastro de Cargos (ref:N ou o id próprio), o mesmo Cargo.id. */
export const postosDoCargo = (postos: readonly PostoDp[], cargo: Pick<Cargo, "id"> | undefined) =>
  cargo ? postos.filter((p) => p.cargoId === cargo.id) : [];

/** Área › Setor › Local do lugar. */
export function caminhoDoLugar(lugares: readonly LugarDp[], id: string): string {
  const nomes: string[] = [];
  const vistos = new Set<string>();
  for (let l = lugares.find((x) => x.id === id); l && !vistos.has(l.id); l = lugares.find((x) => x.id === l!.paiId)) {
    vistos.add(l.id);
    nomes.unshift(l.nome);
  }
  return nomes.join(" › ") || "Lugar fora da Estrutura";
}

/** O lugar de topo (área) do posto: o quadro por área guarda "location:" + id da área. */
export function areaDoLugar(lugares: readonly LugarDp[], id: string): string {
  let atual = lugares.find((x) => x.id === id);
  const vistos = new Set<string>();
  while (atual?.paiId && !vistos.has(atual.id)) {
    vistos.add(atual.id);
    const pai = lugares.find((x) => x.id === atual!.paiId);
    if (!pai) break;
    atual = pai;
  }
  return atual?.id || id;
}

export const rotuloDaVaga = (p: PostoDp, lugares: readonly LugarDp[]) =>
  caminhoDoLugar(lugares, p.localId) + " · " + (p.horarioNome || "Sem horário / escala");

export type SituacaoDaVaga =
  | { tipo: "sem-ficha" }
  | { tipo: "propria"; ficha: FichaDaVaga }
  | { tipo: "desativada"; ficha: FichaDaVaga }
  /** Feita quando o posto era de outro cargo: não vale (fica guardada). */
  | { tipo: "outro-cargo"; ficha: FichaDaVaga };

export function situacaoDaVaga(dados: DadosDasFichas, posto: Pick<PostoDp, "id" | "cargoId">): SituacaoDaVaga {
  const ficha = dados.vacancyCards?.[posto.id];
  if (!ficha) return { tipo: "sem-ficha" };
  if (ficha.cargoId !== posto.cargoId) return { tipo: "outro-cargo", ficha };
  return ficha.active === false ? { tipo: "desativada", ficha } : { tipo: "propria", ficha };
}

/** Os itens próprios que valem agora (só a ficha própria e ativa do mesmo cargo). */
export const itensQueValem = (s: SituacaoDaVaga) => (s.tipo === "propria" ? s.ficha.itens : {});

/** A ficha que vale para a vaga: os itens próprios substituem os do cargo; o resto é do cargo. */
export const fichaEfetiva = (doCargo: Ficha, s: SituacaoDaVaga): Ficha => ({ ...doCargo, ...itensQueValem(s) });

const PELO_NOME = new Map<string, string>([...CAMPOS_DE_TEXTO, ...CAMPOS_DE_LISTA].map(([k, n]) => [n, k]));
/**
 * Linhas da ficha do cargo que não falam de uma vaga só (onde o cargo trabalha, os horários compatíveis e o tipo de contratação): na vaga,
 * valem as do posto (lugar, horário, contratação e pagamento), para não mostrar duas respostas para a mesma pergunta.
 */
const SO_DO_CARGO = new Set([
  "Área(s)",
  "Setor(es)",
  "Subsetores",
  "Horários / Escalas compatíveis",
  "Tipo de contratação",
]);

/** As linhas da ficha da vaga, cada uma com a origem: as do posto, e as da ficha efetiva (Vaga quando o item é próprio). */
export function linhasDaVaga(
  r: Vinculo,
  doCargo: Ficha,
  s: SituacaoDaVaga,
  cargo: Cargo | undefined,
  posto: PostoDp,
  lugares: readonly LugarDp[],
): LinhaComOrigem[] {
  const proprios = itensQueValem(s);
  const contratacao = [posto.contratacao, posto.pagamento].filter(Boolean).join(" · ");
  const doPosto: LinhaComOrigem[] = [
    ["Lugar da vaga", caminhoDoLugar(lugares, posto.localId), "Posto"],
    ["Horário / escala da vaga", posto.horarioNome || "Sem horário / escala", "Posto"],
    ["Contratação e pagamento da vaga", contratacao || "Não informados", "Posto"],
    ["Vagas previstas", String(posto.vagasPrevistas), "Posto"],
  ];
  const daFicha = linhasDaFicha(r, fichaEfetiva(doCargo, s), cargo, () => "", "")
    .filter(([n]) => !SO_DO_CARGO.has(n))
    .map(([n, v]): LinhaComOrigem => {
      const campo = PELO_NOME.get(n);
      return [n, v, campo && campo in proprios ? "Vaga" : "Cargo"];
    });
  return [...doPosto, ...daFicha];
}

/** O valor de um item como fica na janela (lista: uma por linha). */
export const valorNaJanela = (f: Ficha | Record<string, unknown>, campo: string, lista: boolean) =>
  lista ? listaDa(f as Ficha, campo).join("\n") : textoDa(f as Ficha, campo);

/** Os itens próprios a partir do que foi escrito na janela: só os marcados "Próprio desta vaga". */
export function itensDaJanela(escritos: Record<string, string>): Record<string, string | string[]> {
  const itens: Record<string, string | string[]> = {};
  for (const { campo, lista } of CAMPOS_DA_VAGA)
    if (campo in escritos) itens[campo] = lista ? linhas(escritos[campo]!) : escritos[campo]!.trim();
  return itens;
}

/** A versão anterior vai para o histórico (sem o próprio histórico), como a ficha do cargo. */
function comHistorico(antes: FichaDaVaga | undefined, nova: Omit<FichaDaVaga, "history">, agora: string): FichaDaVaga {
  const anterior = antes ? { ...antes } : null;
  if (anterior) delete anterior.history;
  return { ...nova, history: [...(antes?.history || []), ...(anterior ? [{ at: agora, before: anterior }] : [])] };
}

/**
 * Grava os itens próprios da vaga. No mesmo cargo, guarda a origem da réplica e os itens que esta janela não edita (os de outra tela);
 * a ficha feita para outro cargo vai para o histórico e a nova começa do zero.
 */
export function fichaDaVagaNova(
  antes: FichaDaVaga | undefined,
  posto: Pick<PostoDp, "cargoId">,
  sourceId: string,
  itens: Record<string, string | string[]>,
  agora: string,
): FichaDaVaga {
  const mesmo = antes && antes.cargoId === posto.cargoId ? antes : undefined;
  const deFora = Object.fromEntries(Object.entries(mesmo?.itens || {}).filter(([k]) => !ehDaVaga(k)));
  return comHistorico(
    antes,
    {
      active: true,
      cargoId: posto.cargoId,
      sourceId,
      itens: { ...deFora, ...itens },
      ...(mesmo?.copiedFrom ? { copiedFrom: mesmo.copiedFrom } : {}),
      updatedAt: agora,
    },
    agora,
  );
}

/** "Voltar a usar só a do cargo" desativa (a ficha fica guardada); reativar volta a valer. */
export function alternarVaga(antes: FichaDaVaga, agora: string): FichaDaVaga {
  return comHistorico(antes, { ...antes, active: antes.active === false, updatedAt: agora }, agora);
}

/** Replicar (ESP §2.5): os itens próprios da vaga de origem viram os das vagas escolhidas (a ficha anterior delas vai para o histórico). */
export function replicar(
  dados: DadosDasFichas,
  origem: { postoId: string; ficha: FichaDaVaga },
  destinos: readonly Pick<PostoDp, "id" | "cargoId">[],
  agora: string,
) {
  const cards = (dados.vacancyCards ||= {});
  for (const d of destinos) {
    if (d.id === origem.postoId) continue;
    cards[d.id] = comHistorico(
      cards[d.id],
      {
        active: true,
        cargoId: d.cargoId,
        sourceId: origem.ficha.sourceId,
        itens: structuredClone(origem.ficha.itens),
        copiedFrom: origem.postoId,
        updatedAt: agora,
      },
      agora,
    );
  }
}

/**
 * Sugestão das etapas (14b, D7) na vaga: entra no fim das primárias da vaga. Se a vaga ainda herda as primárias, elas viram próprias
 * (as do cargo mais a nova). Sem ficha (ou feita para outro cargo), a vaga ganha uma ficha só com as primárias.
 */
export function incluirNaPrimariaDaVaga(
  s: SituacaoDaVaga,
  doCargo: Ficha,
  posto: Pick<PostoDp, "cargoId">,
  sourceId: string,
  texto: string,
  agora: string,
): FichaDaVaga {
  const atual = s.tipo === "propria" ? s.ficha : undefined;
  const base =
    atual && "primary" in atual.itens ? listaDa(atual.itens as Ficha, "primary") : listaDa(doCargo, "primary");
  const itens = { ...(atual?.itens || {}), primary: [...base, texto] };
  const antes = s.tipo === "sem-ficha" ? undefined : s.ficha;
  return fichaDaVagaNova(antes, posto, sourceId, itens, agora);
}
