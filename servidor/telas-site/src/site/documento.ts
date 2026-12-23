/**
 * Um documento do aparelho (localStorage; só vai ao servidor se a chave estiver em CHAVES_SINCRONIZADAS): lê, confere o formato e grava. Leitura que falha trava a gravação, para não
 * escrever por cima do que não se entendeu; gravação que falha volta ao que estava.
 */
export function documentoDoAparelho<T extends object>(chave: string, vazio: T, valido: (d: T) => boolean) {
  let dados = vazio;
  let erro = false;
  const ler = () => {
    try {
      const s = JSON.parse(localStorage.getItem(chave) || "null") as T | null;
      if (s) {
        if (!valido(s)) throw new Error("formato");
        dados = s;
      }
      erro = false;
    } catch {
      erro = true;
    }
    return dados;
  };
  return {
    ler,
    dados: () => dados,
    leituraFalhou: () => erro,
    /** Lê de novo, aplica a mudança (que devolve o documento novo) e grava. false: não gravou. */
    gravar(mudar: (d: T) => T): boolean {
      ler();
      if (erro) return false;
      const antes = dados;
      try {
        dados = mudar(antes);
        localStorage.setItem(chave, JSON.stringify(dados));
        return true;
      } catch {
        dados = antes;
        return false;
      }
    },
  };
}
export const novoId = () =>
  crypto.randomUUID?.() || Date.now().toString(36) + "-" + Math.random().toString(36).slice(2);
