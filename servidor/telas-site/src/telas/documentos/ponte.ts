import type { ArquivoGuardado } from "../exames/tipos.ts";
import { inspecionar, pegarArquivo, porArquivos } from "./arquivos.ts";
import { CATEGORIAS, MODELOS } from "./categorias.ts";
import { estadoDe, ler, pessoaisDe, registrosDe, vincularGerado } from "./dados.ts";
import { ESTADO } from "./regras.ts";
import { verArquivos } from "./Visor.tsx";

/**
 * window.CicluzDocuments: o que as outras telas leem de Documentos (a Ficha, a Admissão, o Contrato de Trabalho, os Tipos de Ocorrência) e
 * a guarda de arquivos deste navegador (o ASO, o áudio das ocorrências, gp-common.js). Os nomes em inglês são os que elas chamam.
 */
export const criarPonte = (show: (o?: { cat?: string; personId?: string }) => void) => ({
  CATS: CATEGORIAS,
  MODELS: MODELOS,
  records(pessoaId: string, categoria: string) {
    ler();
    return registrosDe(pessoaId, categoria);
  },
  recordById(pessoaId: string, registroId: string) {
    ler();
    return registrosDe(pessoaId, "contrato").find((r) => r.id === registroId) ?? null;
  },
  catState(pessoaId: string, categoria: string) {
    ler();
    return estadoDe(pessoaId, categoria);
  },
  /** A situação da categoria por extenso (Pendente, Concluído…). */
  catLabel(pessoaId: string, categoria: string) {
    ler();
    return ESTADO[estadoDe(pessoaId, categoria)].texto;
  },
  personal(pessoaId: string) {
    ler();
    return pessoaisDe(pessoaId);
  },
  /** Cria em Contrato de Trabalho o registro da versão gerada; devolve o id dele, ou null se não gravou. */
  linkGenerated: vincularGerado,
  files: {
    inspect: inspecionar,
    put: (id: string, blob: Blob) => porArquivos([{ id, blob }]),
    get: pegarArquivo,
    view: (titulo: string, arquivo: unknown, sensivel: boolean) =>
      verArquivos(titulo, [arquivo as ArquivoGuardado], sensivel),
  },
  show,
});
