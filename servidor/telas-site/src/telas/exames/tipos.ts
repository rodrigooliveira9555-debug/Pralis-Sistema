// O exame como as telas do site guardam (telas/cadastro/conversao.ts, exameDoServidor) e o cadastro de prestadores (src/telas/prestadores).
// Os nomes em inglês vêm do site; não traduza, senão deixam de bater com o arquivo de origem.

export type GuiaDeExame = {
  id?: string;
  versao?: number;
  personId: string;
  personName: string;
  company: { name: string; cnpj: string; authorizer: string; authorizerPhone: string };
  snapshot: { birthDate: string; cpf: string; rg: string; sector: string; jobName: string; admissionDate: string };
  change: { sector: string; jobName: string; cbo: string };
  whatsapp: string;
  type: string;
  complementary: string;
  complementaryList: string[];
  unit: string;
  date: string;
  time: string;
  scheduleStatus: string;
  referrer: { name: string; date: string };
};
/** Arquivo guardado no IndexedDB de Documentações. */
export type ArquivoGuardado = { id: string; name: string; type: string; size: number };
/** O ASO recebido: o que consta no documento, quem lançou e quem conferiu (checkedAt null: aguardando conferência). */
export type Aso = {
  origin: string;
  file: ArquivoGuardado | null;
  issuedAt: string;
  receivedAt: string;
  doctor: string;
  crm: string;
  aptidao: string;
  nextPeriodicAt: string;
  recordedAt: string;
  recordedBy: string;
  checkedAt: string | null;
  checkedBy: string;
};
/** Exame gravado: a guia mais o resultado, o ASO e as datas. */
export type ExameGravado = GuiaDeExame & {
  id: string;
  result: string;
  createdAt?: string;
  preparedAt?: string;
  aso?: Aso;
  /** Quando vence o periódico (o servidor grava: data do ASO ou APTO + periodicidade do cargo). */
  dueAt?: string;
};

export type Endereco = {
  id: string;
  label: string;
  street: string;
  city: string;
  /** A chave das unidades antes do cadastro de prestadores (CENTRO, BENFICA), que os exames antigos guardam. */
  legacyKey?: string;
  active?: boolean;
};
export type Prestador = {
  id: string;
  name: string;
  service?: string;
  active?: boolean;
  phone?: string;
  mobile?: string;
  site?: string;
  hours?: string;
  notes?: string;
  addresses: Endereco[];
  createdAt?: string;
  updatedAt?: string;
  /** Como era antes de cada mudança. */
  history?: { at: string; before: object }[];
};
export type Prestadores = {
  list(o?: { service?: string; activeOnly?: boolean }): Prestador[];
  byId(id: string): Prestador | null;
  resolve(chave: string): { provider: Prestador; address: Endereco } | null;
};
/** Unidade de atendimento como a guia mostra. */
export type Unidade = {
  label: string;
  address: string;
  city: string;
  clinic: { name: string; phone: string; mobile: string; site: string; hours: string; payment: string };
};

/** Exames por cargo (GET /api/dp/exames-cargo). */
export type ExamesDoCargo = {
  cargoChave: string;
  periodicidadeMeses: number | null;
  complementares: string[];
  observacao: string;
  versao: number;
};
