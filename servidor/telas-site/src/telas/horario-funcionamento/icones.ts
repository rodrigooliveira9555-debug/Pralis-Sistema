import { site } from "../../site/globais.ts";
import type { Horario } from "./regras.ts";

// O identificador do horário: a sigla (até 3 caracteres) ou um ícone. Os ícones à escolha são o relógio, os da padaria
// (CicluzBakeryIcons) e os que o usuário importou na biblioteca (CicluzIconLibrary.custom). O cadastro guarda só o id do ícone.

export const RELOGIO = '<path d="M12 7v5l3 2M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z"/>';
export type Icone = { id: string; label: string; path: string };

export function icones(): Icone[] {
  const w = site();
  const lista: Icone[] = [{ id: "relogio", label: "Relógio", path: RELOGIO }];
  (w.CicluzBakeryIcons || []).forEach((i) => lista.push({ id: i.id, label: i.label, path: i.path }));
  ((w.CicluzIconLibrary && w.CicluzIconLibrary.custom) || []).forEach((i) => {
    if (i && i.id && i.path) lista.push({ id: String(i.id), label: i.label || "Ícone importado", path: i.path });
  });
  return lista;
}
export const iconePorId = (id: string) => icones().find((i) => i.id === id) || icones()[0]!;
export const desenhoIcone = (path: string) => '<svg viewBox="0 0 24 24" aria-hidden="true">' + path + "</svg>";
const escapar = (t: unknown) =>
  String(t).replace(
    /[&<>"']/g,
    (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c as "&"],
  );
/** HTML do identificador (a linha da lista e as listas de escolha de outras telas): a sigla em texto ou o desenho do ícone. */
export const htmlIdentidade = (h: Pick<Horario, "identidade">) =>
  h.identidade.modo === "icone"
    ? desenhoIcone(iconePorId(h.identidade.icone).path)
    : '<span class="sigla-text">' + escapar(h.identidade.sigla) + "</span>";
