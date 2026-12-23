import { describe, expect, it } from "vitest";
import { filtros, grupos, horaDaCopia, type ItemDaCopia } from "./regras.ts";

const agora = new Date(2026, 11, 22, 15, 0);
const item = (o: Partial<ItemDaCopia>): ItemDaCopia => ({ id: "a", listaId: "l1", titulo: "Item", ...o });
const listas = [{ id: "l1", nome: "Loja" }];

describe("Agenda sem internet: a última cópia", () => {
  it("mostra a hora da cópia em DD/MM/AA e nada quando não há cópia", () => {
    expect(horaDaCopia(new Date(2026, 11, 2, 9, 5).toISOString())).toBe("02/12/26 às 09:05");
    expect(horaDaCopia("")).toBe("");
    expect(horaDaCopia("x")).toBe("");
  });
  it("oferece as listas automáticas e as da pessoa", () => {
    const f = filtros(listas);
    expect(f[0]).toEqual({ id: "hoje", nome: "Para hoje" });
    expect(f.at(-1)).toEqual({ id: "lista:l1", nome: "Loja" });
  });
  it("separa o dia como a Agenda e mostra lista, hora e andamento", () => {
    const g = grupos(
      [
        item({
          id: "b",
          titulo: "Tarde",
          data: "2026-12-22",
          hora: "14:00",
          subtarefas: [{ id: "s", concluida: true }],
        }),
        item({ id: "c", titulo: "Velho", data: "2026-12-20" }),
        item({ id: "d", titulo: "Sem data" }),
      ],
      listas,
      "hoje",
      agora,
      "eu",
    );
    expect(g.map((x) => x.titulo)).toEqual(["Atrasados", "Tarde"]);
    expect(g[1]?.linhas[0]?.texto).toBe("Hoje · 14:00 · Loja · 1/1 atividades");
  });
  it("na lista da pessoa usa o nome dela e não repete o nome em cada linha", () => {
    const g = grupos([item({}), item({ id: "z", listaId: "outra" })], listas, "lista:l1", agora, "eu");
    expect(g).toEqual([{ titulo: "Loja", linhas: [{ id: "a", titulo: "Item", texto: "", concluida: false }] }]);
    expect(grupos([], listas, "todos", agora, "eu")).toEqual([]);
  });
});
