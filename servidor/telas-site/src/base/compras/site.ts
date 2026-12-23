// O que a base do Compras lê de outras peças do site por window (sessão, sincronização, formatador de nomes): lido sempre na hora do uso,
// porque os scripts carregam em ordens diferentes.
type Perfil = {
  usuarioId?: string;
  papel?: string;
  empresa?: { id?: string } | null;
};
export type ChamadaDaApi = (caminho: string, opcoes?: { metodo?: string; corpo?: unknown }) => Promise<unknown>;
type Janela = {
  CicluzSessao?: { perfil?: Perfil | null };
  CicluzSync?: { api?: ChamadaDaApi };
  CicluzAgendaDados?: { pessoas(): { id: string; nome: string }[] };
  formatSystemName?: (nome: string) => string;
  [nome: string]: unknown;
};
export const site = () => window as unknown as Janela;
export const perfil = () => site().CicluzSessao?.perfil ?? null;
/** Há uma conta de verdade aberta (não a revisão local) e a sincronização carregou. */
export const conectado = () => {
  const p = perfil();
  return Boolean(p && p.usuarioId && p.usuarioId !== "local" && site().CicluzSync?.api);
};
export const api: ChamadaDaApi = (caminho, opcoes) => site().CicluzSync!.api!(caminho, opcoes);
/** Avisa as telas do Compras que os dados mudaram; externo = a mudança não nasceu nesta tela (outra aba ou o servidor). */
export const avisarCompras = (externo = false) =>
  document.dispatchEvent(new CustomEvent("cicluz-compras-mudou", externo ? { detail: { externo: true } } : undefined));
export const novoId = (prefixo: string) =>
  prefixo +
  "-" +
  // Fora de endereço seguro (http em rede local) o navegador não tem randomUUID.
  ((crypto as { randomUUID?: () => string }).randomUUID?.() ??
    Date.now().toString(36) + Math.random().toString(36).slice(2));
