// O que as contas leem do site por window, na hora do uso: a lista e os detalhes têm um dono só (window), que as outras telas também leem.
export type IconeDaBiblioteca = { id: string; label: string; path: string };
export type Grupos = { contas?: string[] } & Record<string, unknown>;
export type Detalhes = Record<string, { status?: string } | undefined>;

type DasContas = {
  tiGroups: Grupos;
  accountDetails: Detalhes;
  /** dist/bakery-icons.js */
  CicluzBakeryIcons: IconeDaBiblioteca[];
  CicluzIdentity: { compact(texto: string): string };
};
export const site = () => window as unknown as DasContas;
