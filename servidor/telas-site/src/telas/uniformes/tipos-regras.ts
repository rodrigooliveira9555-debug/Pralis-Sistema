import { grupoDaPeca } from "@cicluz/shared/dp/uniformes-cargo.ts";
import { dobrar } from "../../site/formato.ts";

// Regras de tela de DES - Tipos de Uniforme (pedido do Marco, 10/12/2026: "quadro cargo × peça mais legível"): o resumo do cadastro e
// a leitura do vínculo por cargo — cada cargo com as peças que usa, os tamanhos juntos e somados como no bonequinho
// (situacaoDoCargo do shared). Só leitura do vínculo que o quadro grava (references[cargo].items).

export type PecaDoTipo = { id: string; name: string; category: string; family: string; active?: boolean };
export type Cargo = { key: string; name: string; full: string };
export type Referencias = Record<
  string,
  { jobName?: string; items: { uniformId: string; quantity: number }[] } | undefined
>;

export type PecaDoKit = { grupo: string; quantidade: number; tamanhos: string[] };
export type KitDoCargo = { chave: string; nome: string; pecas: PecaDoKit[]; total: number };

export function kitsPorCargo(cargos: Cargo[], refs: Referencias, pecas: PecaDoTipo[]): KitDoCargo[] {
  return cargos.map((c) => {
    const lista: PecaDoKit[] = [];
    for (const i of refs[c.key]?.items ?? []) {
      if (!i.quantity) continue;
      const grupo = grupoDaPeca(pecas, i.uniformId);
      const nome = pecas.find((p) => p.id === i.uniformId)?.name ?? "";
      const tamanho = nome.slice(grupo.length).trim();
      const ja = lista.find((x) => x.grupo === grupo);
      if (ja) {
        ja.quantidade += i.quantity;
        if (tamanho && !ja.tamanhos.includes(tamanho)) ja.tamanhos.push(tamanho);
      } else lista.push({ grupo, quantidade: i.quantity, tamanhos: tamanho ? [tamanho] : [] });
    }
    return { chave: c.key, nome: c.name, pecas: lista, total: lista.reduce((n, p) => n + p.quantidade, 0) };
  });
}

/** "LOJA/ATENDIMENTO - CAMISA (P, M) ×3 · BONÉ ×1": o grupo da tela de tipos sai do nome quando todas as peças são do mesmo grupo. */
export function textoDoKit(k: KitDoCargo) {
  const prefixos = new Set(k.pecas.map((p) => (p.grupo.includes(" - ") ? p.grupo.split(" - ")[0] : "")));
  const curto = prefixos.size === 1 && [...prefixos][0];
  return k.pecas
    .map(
      (p) =>
        (curto ? p.grupo.slice(String(curto).length + 3) : p.grupo) +
        (p.tamanhos.length > 1 ? " (" + p.tamanhos.join(", ") + ")" : "") +
        " ×" +
        p.quantidade,
    )
    .join(" · ");
}

export type ResumoDosTipos = {
  tipos: number;
  ativos: number;
  grupos: number;
  /** Peças ativas que nenhum cargo usa. */
  semCargo: PecaDoTipo[];
  cargos: number;
  cargosSemUniforme: KitDoCargo[];
  vinculos: number;
};
export function resumoDosTipos(pecas: PecaDoTipo[], kits: KitDoCargo[], refs: Referencias): ResumoDosTipos {
  const usadas = new Set(
    Object.values(refs).flatMap((r) => (r?.items ?? []).filter((i) => i.quantity > 0).map((i) => i.uniformId)),
  );
  const ativos = pecas.filter((p) => p.active !== false);
  return {
    tipos: pecas.length,
    ativos: ativos.length,
    grupos: new Set(pecas.map((p) => p.family)).size,
    semCargo: ativos.filter((p) => !usadas.has(p.id)),
    cargos: kits.length,
    cargosSemUniforme: kits.filter((k) => !k.total),
    vinculos: kits.reduce((n, k) => n + (refsDoCargo(refs, k.chave) ?? 0), 0),
  };
}
const refsDoCargo = (refs: Referencias, chave: string) => refs[chave]?.items.filter((i) => i.quantity > 0).length;

export type FiltroDosKits = { busca: string; mostrar: "" | "com" | "sem" };
export function filtrarKits(kits: KitDoCargo[], f: FiltroDosKits) {
  const q = dobrar(f.busca.trim());
  return kits.filter(
    (k) =>
      (!q || dobrar(k.nome + " " + k.pecas.map((p) => p.grupo).join(" ")).includes(q)) &&
      (f.mostrar !== "com" || k.total > 0) &&
      (f.mostrar !== "sem" || k.total === 0),
  );
}
