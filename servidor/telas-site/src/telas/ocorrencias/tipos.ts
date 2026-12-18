// Tipos de DES - Ocorrências (antes dist/occurrences.js). A ocorrência é a que dist/dp/ocorrencias-api.js devolve do servidor, com os
// rótulos da tela ("ADVERTÊNCIA", "Aguardando análise do DP"), o mesmo formato que a ficha, as avaliações, a matriz e o painel leem
// por window.CicluzOccurrences.

export type DadosMedicos = { clinic: string; cid: string; doctor: string; crm: string };
export type AvisoGravado = {
  em: string;
  canal: string;
  entrada: string;
  excecao: boolean;
  justificativa: string;
  mensagemId: string;
};
export type AtestadoGravado = { ciencia: string; canal: string; prazo: string; entregue: string };
export type AudioGravado = { id: string; seconds: number };

export type Ocorrencia = {
  id: string;
  versao: number;
  date: string;
  days: number | null;
  collaboratorId: string;
  collaboratorName: string;
  collaboratorActive: boolean;
  type: string;
  status: string;
  communicated: string;
  reason: string;
  note: string;
  categoryId: string;
  matrixCatId: string;
  matrixSubId: string;
  matrixLabel: string;
  subcategoryName: string;
  documentName: string;
  decisions: { at: string; by: string; from: string; to: string }[];
  hasMedical: boolean;
  /** undefined = quem vê não tem "Dado de saúde"; null = não há. */
  medical?: DadosMedicos | null | undefined;
  aviso: AvisoGravado;
  atestado: AtestadoGravado;
  audio: AudioGravado | null;
  createdAt: string;
  updatedAt: string;
};

export type EstadoDoServidor = {
  records: Ocorrencia[];
  podeEditar: boolean;
  podeVerSaude: boolean;
  podeFormalizar: boolean;
};

/** Foto ou PDF anexado: só na memória desta página (não vai ao servidor até o armazenamento de arquivos). */
export type Anexo = { id: string; file: File; name: string; type: string; size: number; url: string };

/** O que a tela manda ao gravar (o formato de dist/dp/ocorrencias-api.js, envio()). */
export type Envio = {
  collaboratorId: string;
  type: string;
  date: string;
  days: number | null;
  rowId: string;
  matrixCatId: string;
  matrixSubId: string;
  category: string;
  subcategory: string;
  document: string;
  status: string;
  communicated: string;
  reason: string;
  note: string;
  medical: DadosMedicos | null | undefined;
  exigeDp: boolean;
  exigeJuridico: boolean;
  aviso: unknown;
  atestado: unknown;
  versao: number | null;
};

export type Resposta = { estado: EstadoDoServidor; id: string } | { erro: string; status?: number; codigo?: string };
