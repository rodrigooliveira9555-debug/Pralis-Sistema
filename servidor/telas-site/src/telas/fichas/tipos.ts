// Formato guardado em cicluz-job-profiles-v1 (o mesmo do antigo dist/job-profiles.js): o quadro por área, as exigências e a ficha de
// cada cargo (cards, pela sourceId do cargo). Lido e gravado só neste navegador (o sincronizador do site leva ao servidor).

export type Grupo =
  "education" | "experience" | "certificates" | "technical" | "behavior" | "individual" | "group" | "collective";

export type Area = { id: string; name: string };

/** Cargo vinculado a uma área do quadro (role). required: ids das exigências marcadas. */
export type Vinculo = {
  id: string;
  areaId: string;
  areaName: string;
  sourceId: string;
  jobName: string;
  cbo: string;
  mission: string;
  autonomy: string;
  required: string[];
};

export type Exigencia = { id: string; areaId: string; group: Grupo; text: string };

/** Ficha do cargo (card). Os campos de texto e as listas seguem CAMPOS_DE_TEXTO e CAMPOS_DE_LISTA. */
export type Ficha = {
  active?: boolean;
  jobName?: string;
  source?: string;
  unitIds?: string[];
  jornadaIds?: string[];
  leaderDirect?: string;
  leaderDirectJobId?: string;
  contractType?: string;
  contract?: string;
  bylaws?: string;
  salaryRef?: string;
  copiedFrom?: string;
  updatedAt?: string;
  history?: { at: string; before: Ficha }[];
  [campo: string]: unknown;
};

/**
 * Ficha da vaga (posto pt-… de DES - Área / Setor / Local; decisão do Marco em 10/12/2026): só os itens que a vaga define; o resto vem
 * da ficha do cargo. Vale enquanto o posto tiver o mesmo cargo de quando foi feita (cargoId) e não estiver desativada.
 */
export type FichaDaVaga = {
  active?: boolean;
  /** Cargo do posto quando a ficha foi feita (o id do cadastro de Cargos, como o posto guarda). */
  cargoId: string;
  /** A ficha do cargo de onde herda (cards[sourceId]). */
  sourceId: string;
  /** Os itens próprios da vaga (textos e listas); o que não está aqui vem do cargo. */
  itens: Record<string, string | string[]>;
  /** Posto de onde foi replicada. */
  copiedFrom?: string;
  updatedAt?: string;
  history?: { at: string; before: Omit<FichaDaVaga, "history"> }[];
};

export type DadosDasFichas = {
  areas: Area[];
  roles: Vinculo[];
  requirements: Exigencia[];
  cards: Record<string, Ficha>;
  /** Fichas das vagas, pelo id do posto. */
  vacancyCards?: Record<string, FichaDaVaga>;
  seeded?: Record<string, string>;
};

/** Cargo do cadastro de Cargos (jobsCurrent do site) com a chave estável da ficha. */
export type Cargo = {
  id: string;
  key: string;
  j: { nome: string; cbo?: string; titulo?: string; nomeReduzido?: string };
  sourceId: string;
  name: string;
};

/** Nó da estrutura organizacional (CicluzOrg.flat()). */
export type Unidade = { id: string; name: string; level: number; parentId: string | null };

/** Modelo de horário / escala (CicluzJornada). */
export type Jornada = { id: string; name: string; active?: boolean };
