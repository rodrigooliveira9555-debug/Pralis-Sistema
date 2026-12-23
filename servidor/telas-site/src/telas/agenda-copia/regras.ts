import {
  agrupar,
  filtrar,
  LISTAS_AUTOMATICAS,
  progresso,
  quando,
  type ItemAgenda,
} from "@cicluz/shared/agenda/exibicao.ts";

// Agenda sem internet (22/12/2026): o que a consulta mostra da última cópia deste aparelho. As contas (filtro, ordem, grupos e datas) são
// as mesmas da Agenda, em servidor/shared/src/agenda/exibicao.ts.

export type ItemDaCopia = ItemAgenda & { id: string; listaId: string; titulo: string };
export type ListaDaCopia = { id: string; nome: string };
export type Linha = { id: string; titulo: string; texto: string; concluida: boolean };
export type Filtro = { id: string; nome: string };

/** As listas automáticas e, depois, as listas da pessoa ("lista:<id>"). */
export const filtros = (listas: ListaDaCopia[]): Filtro[] => [
  ...LISTAS_AUTOMATICAS.map(([id, nome]) => ({ id: id as string, nome: nome as string })),
  ...listas.map((l) => ({ id: "lista:" + l.id, nome: l.nome })),
];

/** "22/12/26 às 15:40": a hora em que a cópia foi lida do servidor. "" = sem cópia. */
export function horaDaCopia(iso: string): string {
  const d = new Date(iso);
  if (!iso || Number.isNaN(d.getTime())) return "";
  const n = (x: number) => String(x).padStart(2, "0");
  return `${n(d.getDate())}/${n(d.getMonth() + 1)}/${n(d.getFullYear() % 100)} às ${n(d.getHours())}:${n(d.getMinutes())}`;
}

export function grupos(
  itens: ItemDaCopia[],
  listas: ListaDaCopia[],
  filtro: string,
  agora: Date,
  usuarioId: string,
): { titulo: string; linhas: Linha[] }[] {
  const daLista = filtro.startsWith("lista:") ? filtro.slice(6) : "";
  const vistos = filtrar(itens, daLista ? { listaId: daLista, usuarioId } : { automatica: filtro, usuarioId }, agora);
  const nome = new Map(listas.map((l) => [l.id, l.nome]));
  return agrupar(vistos, daLista ? "lista" : filtro, agora)
    .filter((g) => g.itens.length)
    .map((g) => ({
      titulo: g.titulo || nome.get(daLista) || "Compromissos",
      linhas: g.itens.map((i) => {
        const p = progresso(i);
        return {
          id: i.id,
          titulo: i.titulo,
          concluida: Boolean(i.concluida),
          texto: [
            i.data ? quando(i, agora) : "",
            daLista ? "" : (nome.get(i.listaId) ?? ""),
            p.total ? `${p.feitas}/${p.total} atividades` : "",
            i.local ?? "",
            i.notas ?? "",
          ]
            .filter(Boolean)
            .join(" · "),
        };
      }),
    }));
}
