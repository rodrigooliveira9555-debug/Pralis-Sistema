// Contas da entrada que não dependem da tela: o que vai na fila, o que o aparelho tem e o que ele adota.
import * as S from "../sessao/sincronizacao.ts";

/** O que GET /api/sessao diz das chaves de negócio. */
export type Chaves = {
  sincronizadas: string[];
  /** O aparelho envia quando o servidor ainda não as tem. */
  adotadas: string[];
  /** Permissão por documento (B1): o que a pessoa só lê não volta ao servidor. */
  somenteLeitura: string[];
  /** O que ela não pode ver sai do aparelho (ex.: salários baixados antes de a regra existir). */
  bloqueadas: string[];
};

export type Sessao = {
  perfil: S.Perfil;
  chavesSincronizadas: string[];
  chavesAdotadas?: string[];
  chavesSomenteLeitura?: string[];
  chavesBloqueadas?: string[];
};

export const chavesDaSessao = (sessao: Sessao): Chaves => ({
  sincronizadas: sessao.chavesSincronizadas,
  adotadas: sessao.chavesAdotadas || [],
  somenteLeitura: sessao.chavesSomenteLeitura || [],
  bloqueadas: sessao.chavesBloqueadas || [],
});

/** Só o que a pessoa pode gravar: o servidor recusaria o lote inteiro e a fila travaria a entrada. Para o resto, vale a versão do servidor. */
export function basesGravaveis(pend: S.Pendentes, chaves: Chaves): Record<string, number> {
  const bases: Record<string, number> = {};
  for (const [chave, item] of Object.entries(pend.itens))
    if (chaves.sincronizadas.includes(chave) && !chaves.somenteLeitura.includes(chave)) bases[chave] = item.versaoBase;
  return bases;
}

/**
 * Envia a fila. Se o servidor recusar chaves por permissão (mudou no meio do caminho), tira só essas e reenvia o resto uma vez; 409 (o servidor
 * já guardou o que foi mandado no histórico) e 403 de permissão não travam a entrada nem a saída.
 */
export async function enviarFila(bases: Record<string, number>) {
  try {
    if (Object.keys(bases).length) await S.enviarLote(bases);
  } catch (e) {
    const erro = e as S.ErroApi;
    if (erro.codigo === "DOCUMENT_VERSION_CONFLICT") return;
    if (erro.codigo !== "DOCUMENT_FORBIDDEN") throw erro;
    const recusadas = Array.isArray(erro.detalhes?.chaves) ? (erro.detalhes.chaves as string[]) : Object.keys(bases);
    const resto = Object.fromEntries(Object.entries(bases).filter(([chave]) => !recusadas.includes(chave)));
    if (!Object.keys(resto).length) return;
    try {
      await S.enviarLote(resto);
    } catch (e2) {
      const { codigo } = e2 as S.ErroApi;
      if (codigo !== "DOCUMENT_VERSION_CONFLICT" && codigo !== "DOCUMENT_FORBIDDEN") throw e2;
    }
  }
}

export type Item = { chave: string; valor: string };

export const dadosDoAparelho = (chaves: string[]): Item[] =>
  chaves.flatMap((chave) => {
    const valor = localStorage.getItem(chave);
    return valor === null ? [] : [{ chave, valor }];
  });

/**
 * Troca os dados do aparelho pelos do servidor, sem passar pelo interceptador do porteiro. Devolve as chaves adotadas: as novas na lista que o
 * servidor ainda não tem, e que o aparelho desta mesma empresa mantém e envia logo depois de abrir, em vez de apagar o que foi cadastrado só
 * aqui. Se o aparelho ficar sem espaço no meio, volta tudo como estava e devolve null.
 */
export function trocarDadosDoAparelho(
  chaves: Chaves,
  doServidor: Map<string, S.Documento>,
  mesmaEmpresa: boolean,
): string[] | null {
  const antes = new Map(chaves.sincronizadas.map((chave) => [chave, localStorage.getItem(chave)]));
  const adotar = chaves.sincronizadas.filter(
    (chave) => mesmaEmpresa && chaves.adotadas.includes(chave) && !doServidor.has(chave) && antes.get(chave) !== null,
  );
  try {
    for (const chave of chaves.sincronizadas) {
      if (adotar.includes(chave)) continue;
      const doc = doServidor.get(chave);
      if (doc) S.setOriginal.call(localStorage, chave, doc.valor);
      else S.remover(localStorage, chave);
    }
  } catch {
    for (const [chave, valor] of antes) {
      try {
        if (valor === null) S.remover(localStorage, chave);
        else S.setOriginal.call(localStorage, chave, valor);
      } catch {
        /* melhor esforço */
      }
    }
    return null;
  }
  for (const chave of chaves.bloqueadas) {
    try {
      S.remover(localStorage, chave);
    } catch {
      /* melhor esforço */
    }
  }
  return adotar;
}

export const tamanhoLegivel = (bytes: number) =>
  bytes < 1024 * 1024
    ? Math.max(1, Math.round(bytes / 1024)) + " KB"
    : (bytes / 1024 / 1024).toFixed(1).replace(".", ",") + " MB";
