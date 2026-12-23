// Fotos e documentos do Patrimônio guardados SÓ neste aparelho (decisão do Zé, 09/12/2026: continuam no aparelho até a ida para o R2).
// É o mesmo banco do site (telas-site/src/telas/documentos/arquivos.ts): IndexedDB "cicluz-documentos", área "arquivos", chave = id do arquivo, valor = Blob.
// As telas novas estão no mesmo endereço do site, então enxergam o mesmo banco. Ler, conferir e guardar (parte 5 da entrega 4).

let banco: Promise<IDBDatabase> | null = null;
function abrir(): Promise<IDBDatabase> {
  banco ??= new Promise((ok, falhou) => {
    if (typeof indexedDB === "undefined") return falhou(new Error("Este navegador não guarda arquivos."));
    const r = indexedDB.open("cicluz-documentos", 1);
    r.onupgradeneeded = () => r.result.createObjectStore("arquivos");
    r.onsuccess = () => ok(r.result);
    r.onerror = () => {
      banco = null;
      falhou(r.error ?? new Error("Não foi possível abrir os arquivos do aparelho."));
    };
  });
  return banco;
}

/** O arquivo guardado no aparelho, ou null se ele não está aqui. */
export async function lerArquivo(id: string): Promise<Blob | null> {
  try {
    const db = await abrir();
    return await new Promise((ok) => {
      const pedido = db.transaction("arquivos", "readonly").objectStore("arquivos").get(id);
      pedido.onsuccess = () => ok(pedido.result instanceof Blob ? pedido.result : null);
      pedido.onerror = () => ok(null);
    });
  } catch {
    return null;
  }
}

/** Guarda o arquivo neste aparelho com o id dado (o mesmo que CicluzDocuments.files.put, do site). */
export async function guardarArquivo(id: string, blob: Blob): Promise<void> {
  const db = await abrir();
  await new Promise<void>((ok, falhou) => {
    const t = db.transaction("arquivos", "readwrite");
    t.objectStore("arquivos").put(blob, id);
    t.oncomplete = () => ok();
    t.onerror = t.onabort = () => falhou(t.error ?? new Error("Não foi possível guardar o arquivo."));
  });
}

const ACEITOS = ["image/jpeg", "image/png", "image/webp", "application/pdf"];
const MAXIMO = 10 * 1024 * 1024;
/**
 * Formato, tamanho e uma leitura de verdade do arquivo antes de aceitá-lo (as mesmas mensagens de CicluzDocuments.files.inspect, do site).
 * Devolve a mensagem do problema ou null.
 */
export async function conferirArquivo(arq: File): Promise<string | null> {
  if (!ACEITOS.includes(arq.type)) return `${arq.name}: formato não aceito (use JPG, PNG, WEBP ou PDF)`;
  if (arq.size > MAXIMO) return `${arq.name}: acima de 10 MB`;
  if (!arq.size) return `${arq.name}: arquivo vazio`;
  try {
    if (arq.type === "application/pdf") {
      const cabeca = new TextDecoder().decode(await arq.slice(0, 5).arrayBuffer());
      if (cabeca !== "%PDF-") return `${arq.name}: o conteúdo não é um PDF válido`;
    } else {
      const u = URL.createObjectURL(arq);
      try {
        await new Promise<void>((ok, falhou) => {
          const i = new Image();
          i.onload = () => (i.naturalWidth ? ok() : falhou(new Error("imagem")));
          i.onerror = () => falhou(new Error("imagem"));
          i.src = u;
        });
      } finally {
        URL.revokeObjectURL(u);
      }
    }
  } catch {
    return `${arq.name}: não foi possível ler o arquivo`;
  }
  return null;
}

const enderecos = new Map<string, string>();
/** Endereço para mostrar o arquivo (imagem, PDF) nesta página; '' se ele não está no aparelho. */
export async function enderecoDoArquivo(id: string): Promise<string> {
  const pronto = enderecos.get(id);
  if (pronto) return pronto;
  const b = await lerArquivo(id);
  if (!b) return "";
  const u = URL.createObjectURL(b);
  enderecos.set(id, u);
  return u;
}

/** Baixa o arquivo com o nome dele. Devolve false se ele não está neste aparelho. */
export async function baixarArquivo(id: string, nome: string): Promise<boolean> {
  const b = await lerArquivo(id);
  if (!b) return false;
  const u = URL.createObjectURL(b);
  const a = document.createElement("a");
  a.href = u;
  a.download = nome || "arquivo";
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(u), 4000);
  return true;
}

/** O arquivo como data URL (para a impressão, que roda num quadro à parte). */
export async function arquivoComoDataUrl(id: string): Promise<string> {
  const b = await lerArquivo(id);
  if (!b) return "";
  return new Promise((ok) => {
    const r = new FileReader();
    r.onload = () => ok(String(r.result));
    r.onerror = () => ok("");
    r.readAsDataURL(b);
  });
}
