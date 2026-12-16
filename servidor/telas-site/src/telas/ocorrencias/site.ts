import type { EstadoDoServidor, Envio, Ocorrencia, Resposta } from "./tipos.ts";

// As peças do site em JavaScript que DES - Ocorrências ainda usa: a API (dist/dp/ocorrencias-api.js), o catálogo de Tipos
// (dist/occurrence-catalog.js), a lista de categorias do DP (dist/occurrence-matrix.js, que DES - Tipos de Ocorrência e as Avaliações
// também leem), o áudio (dist/audio-nota.js, peça comum), a leitura do documento (dist/occurrence-reader.js) e as ferramentas (câmera e
// impressão, dist/occurrence-tools.js). A categoria, o aviso da falta, o atestado e o WhatsApp são React desde 16/12/2026.

export type LinhaDoCatalogo = {
  id: string;
  type: string;
  catId: string;
  subId: string;
  name: string;
  subcategory: string;
  active: boolean;
  nivel: string | null;
  docCatId?: string;
  config?: { needsDP?: boolean; needsLegal?: boolean; guidance?: string; severity?: string };
};
/** A observação por áudio (dist/audio-nota.js): o nó pronto, guardado só neste aparelho. */
export type AudioNota = {
  no: HTMLElement;
  temNovo(): boolean;
  guardar(): Promise<{ error?: string; meta?: { id: string; seconds: number } } | null>;
  limpar(): void;
};
export type EstadoDoCatalogo = {
  escala: Record<
    string,
    { passos: { passo: number; medida: string; diasMin: number | null; diasMax: number | null }[] }
  >;
  periodos: Record<string, number>;
  hoje: string;
  imediatidadeDias: number;
  avisoFaltaMin?: number;
  atestadoPrazoH?: number;
};
export type Leitura = { text: string; method: string };
export type Achado = Partial<Record<"clinic" | "cid" | "doctor" | "crm" | "date" | "days", string | number>>;

type DoSite = {
  CicluzOcorrenciasApi?: {
    ler(): Promise<{ estado?: EstadoDoServidor; erro?: string; status?: number }>;
    gravar(id: string | null, f: Envio): Promise<Resposta>;
    cancelar(r: Ocorrencia): Promise<Resposta>;
    guardarAudio(id: string, meta: unknown): boolean;
    transferirDoAparelho(): Promise<{
      estado?: EstadoDoServidor;
      erro?: string;
      recebidos?: number;
      jaExistiam?: number;
      fora?: number;
    } | null>;
  };
  CicluzOccurrenceCatalog?: {
    carregar(): Promise<{ erro?: string } | undefined>;
    catsOf(tipo: string, todas?: boolean): LinhaDoCatalogo[];
    byId(id: string): LinhaDoCatalogo | null;
    catText(c: LinhaDoCatalogo): string;
    docInfo(c: LinhaDoCatalogo): { name: string; url?: string; note?: string } | null;
    estado(): EstadoDoCatalogo | null;
    grupoText(c: LinhaDoCatalogo): string;
    nivelText(c: LinhaDoCatalogo): string;
  };
  CicluzMatrix?: {
    catById(id: string): { id: string; name: string; subs: { id: string; name: string }[] } | null;
    FLOW: [string, string][];
  };
  CicluzAudioNota?: {
    criar(o: { rotulo: string; classe: string; aoSalvar: string }): AudioNota;
    ouvir(meta: unknown): Promise<string | null>;
  };
  CicluzGP?: { companyName?(): string };
  CicluzPeople?: { byId?(id: string): { name?: string; jobName?: string } | undefined };
  CicluzOccurrenceReader?: {
    read(f: File, progresso: (p: number) => void): Promise<Leitura>;
    extract(texto: string): Achado;
  };
  CicluzOccTools?: {
    camera(aoFoto: (f: File) => void, semCamera: () => void): void;
    docActions(titulo: string, linhas: [string, string][]): HTMLElement;
    ICON: Record<string, string>;
  };
  CicluzAvaliacoes?: {
    relatedToOccurrence?(r: Ocorrencia): { date: string; mode: string; pct: number | null; bad: string[] }[];
  };
};
export const doSite = () => window as unknown as DoSite;
