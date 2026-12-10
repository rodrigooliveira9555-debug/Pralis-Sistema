import type { AjudaDaTela } from "./tipos.ts";

// Registro da ajuda das telas: junta sozinho todo arquivo de ./telas/ (import.meta.glob, resolvido no build do Vite e no Vitest).
// Tela nova com ajuda = um arquivo novo em ./telas/<id>.ts exportando AJUDA; não há lista para editar aqui. Nada de teste nessa
// pasta (entraria no pacote): o teste do registro fica aqui ao lado.

const arquivos = import.meta.glob<{ AJUDA: AjudaDaTela }>("./telas/*.ts", { eager: true });

/** Todas as ajudas, em ordem de nome (o teste confere id = nome do arquivo). */
export const AJUDAS: AjudaDaTela[] = Object.values(arquivos)
  .map((m) => m.AJUDA)
  .sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));

/** Nomes de arquivo de cada ajuda (para o teste conferir id = arquivo). */
export const ARQUIVOS_DAS_AJUDAS = Object.keys(arquivos).map((c) => c.replace(/^.*\/|\.ts$/g, ""));

/** Título comparável: sem acento, sem diferença de maiúsculas e de espaços. */
export const normalizar = (texto: string) =>
  texto
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();

/**
 * A ajuda da tela aberta: pela view e, quando a ajuda pede, pelo título do cabeçalho. A que pede o título vence a que não pede
 * (uma view dividida entre telas, como a das Uniformes, não cai na ajuda errada).
 */
export function ajudaPara(vistaId: string, titulo: string, lista: AjudaDaTela[] = AJUDAS): AjudaDaTela | null {
  const t = normalizar(titulo);
  let semTitulo: AjudaDaTela | null = null;
  for (const a of lista)
    for (const v of a.vistas) {
      if (v.id !== vistaId) continue;
      if (v.titulo === undefined) semTitulo ??= a;
      else if (normalizar(v.titulo) === t) return a;
    }
  return semTitulo;
}

export const ajudaPorId = (id: string, lista: AjudaDaTela[] = AJUDAS) => lista.find((a) => a.id === id) ?? null;
