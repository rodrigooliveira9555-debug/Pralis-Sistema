// O que as peças da Produção leem do site, por window (dist/cicluz-sync.js, cicluz-sessao.js e compras/ui.js).
type OpcoesDaApi = { metodo?: string; corpo?: unknown };
type Perfil = { usuarioId?: string; papel?: string; empresa?: { id?: string } | null };
export type UiDoSite = {
  ICONES: Record<string, string>;
  svg(desenho: string | undefined): string;
  abrirTelaNova(caminho: string): void;
  avisar?(texto: string): void;
};
type Site = {
  CicluzSessao?: { perfil?: Perfil | null };
  CicluzSync?: { api?: (caminho: string, opcoes?: OpcoesDaApi) => Promise<unknown> };
  CicluzComprasUI?: UiDoSite;
};
export const site = () => window as unknown as Site;

export const perfil = () => site().CicluzSessao?.perfil;
/** Entrou com uma conta do servidor (a revisão local, sem login, tem usuarioId "local"). */
export const conectado = () => {
  const p = perfil();
  return Boolean(p?.usuarioId && p.usuarioId !== "local" && site().CicluzSync?.api);
};
export const api = <T>(caminho: string, opcoes?: OpcoesDaApi) => site().CicluzSync!.api!(caminho, opcoes) as Promise<T>;
export const avisar = (texto: string) => {
  const ui = site().CicluzComprasUI;
  if (ui?.avisar) ui.avisar(texto);
  else console.warn(texto);
};
/** O erro da API (dist/cicluz-sync.js, ErroApi): status 0 = sem conexão. */
export const statusDoErro = (e: unknown) => (e as { status?: number } | null)?.status;
export const mensagemDoErro = (e: unknown) => (e as { message?: string } | null)?.message || "erro desconhecido";

export function lerGuardado(chave: string): unknown {
  try {
    return JSON.parse(localStorage.getItem(chave) || "null");
  } catch {
    return null;
  }
}
/** Uma fila por vez entre as abas (trava do navegador, quando existe). */
export async function comTrava(nome: string, fn: () => Promise<void>): Promise<void> {
  if (navigator.locks) await navigator.locks.request(nome, fn);
  else await fn();
}
