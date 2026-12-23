import { novoId } from "../../site/documento.ts";
import type { ArquivoGuardado } from "../exames/tipos.ts";

// O conteúdo dos arquivos, só no IndexedDB deste navegador ("cicluz-documentos"). As outras telas (ASO, ocorrências, áudio, modelo do
// contrato) guardam no mesmo lugar por window.CicluzDocuments.files.

export const ACEITOS = ["image/jpeg", "image/png", "image/webp", "application/pdf"];
const MAXIMO = 10 * 1024 * 1024;
const GAVETA = "arquivos";

let banco: Promise<IDBDatabase> | null = null;
const abrir = () =>
  (banco ??= new Promise((ok, falha) => {
    if (!window.indexedDB) return falha(new Error("indexeddb"));
    const r = indexedDB.open("cicluz-documentos", 1);
    r.onupgradeneeded = () => r.result.createObjectStore(GAVETA);
    r.onsuccess = () => ok(r.result);
    r.onerror = () => {
      banco = null;
      falha(r.error);
    };
  }));
export async function porArquivos(itens: { id: string; blob: Blob }[]) {
  const db = await abrir();
  return new Promise<void>((ok, falha) => {
    const t = db.transaction(GAVETA, "readwrite");
    for (const i of itens) t.objectStore(GAVETA).put(i.blob, i.id);
    t.oncomplete = () => ok();
    t.onerror = t.onabort = () => falha(t.error);
  });
}
export async function pegarArquivo(id: string) {
  const db = await abrir();
  return new Promise<Blob | null>((ok, falha) => {
    const r = db.transaction(GAVETA).objectStore(GAVETA).get(id);
    r.onsuccess = () => ok((r.result as Blob | undefined) ?? null);
    r.onerror = () => falha(r.error);
  });
}

const imagemAbre = async (arquivo: File) => {
  const url = URL.createObjectURL(arquivo);
  try {
    await new Promise<void>((ok, falha) => {
      const i = new Image();
      i.onload = () => (i.naturalWidth ? ok() : falha());
      i.onerror = () => falha();
      i.src = url;
    });
  } finally {
    URL.revokeObjectURL(url);
  }
};
/** Formato, tamanho e uma leitura de verdade do arquivo, antes de aceitar. Devolve o problema, ou null. */
export async function inspecionar(arquivo: File): Promise<string | null> {
  if (!ACEITOS.includes(arquivo.type)) return arquivo.name + ": formato não aceito (use JPG, PNG, WEBP ou PDF)";
  if (arquivo.size > MAXIMO) return arquivo.name + ": acima de 10 MB";
  if (!arquivo.size) return arquivo.name + ": arquivo vazio";
  try {
    if (arquivo.type === "application/pdf") {
      const comeco = new TextDecoder().decode(await arquivo.slice(0, 5).arrayBuffer());
      if (comeco !== "%PDF-") return arquivo.name + ": o conteúdo não é um PDF válido";
    } else await imagemAbre(arquivo);
  } catch {
    return arquivo.name + ": não foi possível ler o arquivo";
  }
  return null;
}
/** Guarda os arquivos (já inspecionados) e devolve a ficha de cada um. Falha se o navegador não deixar guardar. */
export async function guardarArquivos(arquivos: File[]): Promise<ArquivoGuardado[]> {
  const fichas = arquivos.map((f) => ({ id: novoId(), name: f.name, type: f.type, size: f.size }));
  await porArquivos(fichas.map((f, i) => ({ id: f.id, blob: arquivos[i]! })));
  return fichas;
}
/** Inspeciona e guarda um arquivo só. */
export async function receberArquivo(arquivo: File): Promise<{ erro: string } | { ficha: ArquivoGuardado }> {
  const problema = await inspecionar(arquivo);
  if (problema) return { erro: problema };
  try {
    return { ficha: (await guardarArquivos([arquivo]))[0]! };
  } catch {
    return { erro: "Não foi possível guardar o arquivo neste navegador." };
  }
}

/** Baixa com o nome do documento (o servidor manda o nome gravado, que venceria o do link). */
export async function baixarComNome(endereco: string, nome: string) {
  try {
    const r = await fetch(endereco);
    if (!r.ok) throw new Error(String(r.status));
    const url = URL.createObjectURL(await r.blob());
    const a = document.createElement("a");
    a.href = url;
    a.download = nome;
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  } catch {
    location.href = endereco;
  }
}
