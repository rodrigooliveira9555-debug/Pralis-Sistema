import type { EstadoDoServidor, Envio, Ocorrencia, Resposta } from "./tipos.ts";

// As peças do site em JavaScript que DES - Ocorrências usa (como a tela antiga, dist/occurrences.js): a API (dist/dp/ocorrencias-api.js),
// o catálogo de Tipos (dist/occurrence-catalog.js), a matriz de categorias com o histórico, o áudio e a prévia do documento
// (dist/occurrence-matrix.js), o aviso de falta e o atestado (dist/dp/ocorrencias-aviso.js e -atestado.js), a leitura do documento
// (dist/occurrence-reader.js) e as ferramentas (câmera e impressão, dist/occurrence-tools.js). Elas desenham os próprios campos: a
// tela React os põe no lugar (Encaixe.tsx). Passá-las a React é a entrega seguinte.

export type LinhaDoCatalogo = {
  id: string;
  type: string;
  catId: string;
  subId: string;
  name: string;
  subcategory: string;
  active: boolean;
  nivel: string | null;
  config?: { needsDP?: boolean; needsLegal?: boolean };
};
export type Sub = { id: string; name: string; needsDP?: boolean; needsLegal?: boolean; row: LinhaDoCatalogo };
export type Matriz = {
  nodes: HTMLElement[];
  audioBox: HTMLElement;
  previewBtn: HTMLElement;
  fillRow(rowId: string, cid: string, sid: string): void;
  row(): LinhaDoCatalogo | null;
  refresh(): void;
  docText(): string;
  paintHistory(): void;
  value(): { matrixCatId: string; matrixSubId: string; matrixLabel: string; rowId: string };
  saveAudio(): Promise<{ error?: string; meta?: { id: string; seconds: number } } | null>;
  hasAudio(): boolean;
  clearAudio(): void;
  sub(): Sub | null;
};
/** Campos do aviso de falta ou do atestado (o mesmo jeito de usar nas duas peças). */
export type PecaDaFalta = {
  nodes: HTMLElement[];
  valor(): Record<string, unknown> | null;
  erros(): string[];
  pintar(): void;
  preencher(a: unknown): void;
  limpar(): void;
};
type Botao = (texto: string, fazer: () => void, classe?: string) => HTMLButtonElement;
type OpcoesDaPeca = {
  id(): string;
  tipo(): string;
  data(): string;
  pessoa(): string;
  comunicado?(): string;
  button: Botao;
  aoMudar(): void;
};
export type EstadoDoCatalogo = {
  escala: Record<
    string,
    { passos: { passo: number; medida: string; diasMin: number | null; diasMax: number | null }[] }
  >;
  periodos: Record<string, number>;
  hoje: string;
  imediatidadeDias: number;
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
  };
  CicluzMatrix?: {
    create(ctx: {
      collab(): string;
      date(): string;
      type(): string;
      days(): number;
      reason(): string;
      note(): string;
      records(): Ocorrencia[];
      editingId(): string | null;
      modelName(): string;
      onRow(row: LinhaDoCatalogo | null): void;
    }): Matriz;
    FLOW: [string, string][];
    playAudio(meta: unknown): Promise<string | null>;
  };
  CicluzOcorrenciasAvisoTela?: {
    criar(o: OpcoesDaPeca): PecaDaFalta;
    rotuloComunicado(r: Ocorrencia): string;
    linhasDetalhe(r: Ocorrencia): [string, string][];
    cabeMedida(r: Ocorrencia, lista: Ocorrencia[]): boolean;
  };
  CicluzOcorrenciasAtestadoTela?: {
    criar(o: OpcoesDaPeca): PecaDaFalta;
    rotulo(r: Ocorrencia): string;
    linhasDetalhe(r: Ocorrencia): [string, string][];
    podeLembrar(r: Ocorrencia): boolean;
    lembrete(r: Ocorrencia, button: Botao): HTMLElement[];
  };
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
  CicluzUniformUI?: { button: Botao };
};
export const doSite = () => window as unknown as DoSite;
