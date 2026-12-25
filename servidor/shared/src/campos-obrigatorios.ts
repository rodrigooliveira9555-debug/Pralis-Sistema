import { z } from "zod";

// Campo obrigatório configurável em cada cadastro (P-108, Rodrigo, 25/12/2026; tabelas da migration 0111).
//
// O que foi decidido: todo formulário de cadastro tem um "modo de configurar" na própria tela oficial. Em cada campo, o botão Obrigatório
// (Sim/Não); nos de documento, foto ou arquivo, também Anexo obrigatório (Sim/Não). Nome, CPF ou CNPJ e grupo são Obrigatório fixo,
// travados. A marcação vale igual para a empresa inteira. Campo ainda não configurado = vale o comportamento de hoje: nada muda sozinho.
//
// Este arquivo é a fonte única das duas pontas (servidor e telas):
//  - o CATÁLOGO: os formulários e os campos que existem hoje no código, com id estável (é o que fica gravado no banco; nunca renomear),
//    o rótulo, se é anexo, se é fixo e o obrigatório de hoje (padrão: rótulo com " *" na tela ou Zod/validação do servidor);
//  - os esquemas Zod da leitura (GET) e da gravação (PUT);
//  - a regra pura regraDoCampo.
//
// Como ler o padrão: o obrigatório vale quando o campo APARECE na tela (ex.: Validade na balança só existe com "Vai para balança?" = Sim;
// o endereço da pessoa jurídica só existe com "Preencher endereço" ligado). As condições de hoje que não cabem num Sim/Não ficam na nota
// do campo e continuam valendo na tela enquanto o campo não for configurado (regraDoCampo devolve configurado = false).
//
// Ficam FORA do catálogo os campos que sempre têm valor (interruptores, como Situação; escolhas que já nascem marcadas, como Tipo de
// fornecedor e Vai para balança?), os automáticos/só leitura e as listas que dependem de cadastro (preço por canal, os 27 campos fiscais
// manuais). Fora também, por ora, os blocos com regras próprias que pedem um estudo à parte: no fornecedor, a etapa Contrato e o cadastro
// completo de quem assina (com "Terá contrato?"); no produto, o Como se pede e as Promoções.

/** Id de formulário e de campo: o mesmo CHECK da tabela (minúsculas, números e hífen, até 60). */
export const ID_CAMPO_OBRIGATORIO = /^[a-z0-9-]{1,60}$/;

export type CampoDoCatalogo = {
  /** Id estável, gravado no banco. */
  id: string;
  rotulo: string;
  /** Campo de documento, foto ou arquivo: tem também o "Anexo obrigatório". */
  anexo: boolean;
  /** Obrigatório fixo (nome, CPF ou CNPJ, grupo): sempre obrigatório, ninguém muda. */
  fixo: boolean;
  /** O obrigatório de hoje, quando o campo aparece. */
  padrao: boolean;
  /** Só nos campos de anexo: se o arquivo é obrigatório hoje. */
  anexoPadrao?: boolean;
  /** O campo é o próprio arquivo (ex.: Foto do Produto): um botão só, o Anexo obrigatório, e o obrigatório segue ele (Rodrigo, 25/12/2026). */
  soAnexo?: boolean;
  /** Condição de hoje que não cabe no Sim/Não, ou dúvida em aberto. */
  nota?: string;
};
export type FormularioDoCatalogo = {
  id: string;
  nome: string;
  /** Onde a tela e as regras moram (para quem for ligar o modo de configurar). */
  origem: string;
  campos: readonly CampoDoCatalogo[];
};
export type Catalogo = Readonly<Record<string, FormularioDoCatalogo>>;

const campo = (
  id: string,
  rotulo: string,
  padrao: boolean,
  nota?: string,
): CampoDoCatalogo => ({
  id,
  rotulo,
  anexo: false,
  fixo: false,
  padrao,
  ...(nota ? { nota } : {}),
});
const fixo = (id: string, rotulo: string, nota?: string): CampoDoCatalogo => ({
  ...campo(id, rotulo, true, nota),
  fixo: true,
});
const anexo = (
  id: string,
  rotulo: string,
  padrao: boolean,
  anexoPadrao: boolean,
  nota?: string,
): CampoDoCatalogo => ({
  ...campo(id, rotulo, padrao, nota),
  anexo: true,
  anexoPadrao,
});

/* ---------- Fornecedor (MER e DES - Fornecedores) ---------- */
const FORNECEDOR: FormularioDoCatalogo = {
  id: "fornecedor",
  nome: "Fornecedores",
  origem:
    "telas/src/paginas/compras-empresa/fornecedor/FichaFornecedor.tsx; regras em shared/src/fornecedores.ts (validarFornecedorEtapas)",
  campos: [
    // Dados (da empresa ou do vendedor/prestador, na pessoa física)
    fixo(
      "categoria",
      "Categoria do fornecedor",
      "Produto ou Serviço. Marcada como fixa porque faz o papel de grupo neste cadastro (decide as etapas e os vínculos); confirmar com o Rodrigo.",
    ),
    fixo(
      "nome",
      "Nome",
      "Na pessoa física, Nome completo; na jurídica, Nome fantasia (sem ele, a razão social vira o nome de uso).",
    ),
    fixo(
      "documento",
      "CPF ou CNPJ",
      "CPF na pessoa física, CNPJ na jurídica, sempre válido.",
    ),
    campo("razao-social", "Razão social", false, "Só na pessoa jurídica."),
    campo(
      "regime-tributario",
      "Regime tributário",
      false,
      "Só na pessoa jurídica.",
    ),
    campo(
      "endereco-cep",
      "CEP",
      true,
      "Hoje: sempre na pessoa física; na jurídica, só com Preencher endereço ligado.",
    ),
    campo(
      "endereco-logradouro",
      "Rua / logradouro",
      true,
      "Hoje: sempre na pessoa física; na jurídica, só com Preencher endereço ligado.",
    ),
    campo(
      "endereco-numero",
      "Número",
      true,
      "Hoje: sempre na pessoa física; na jurídica, só com Preencher endereço ligado.",
    ),
    campo(
      "endereco-complemento",
      "Complemento",
      true,
      "Hoje: sempre na pessoa física; na jurídica, só com Preencher endereço ligado.",
    ),
    campo(
      "endereco-bairro",
      "Bairro",
      true,
      "Hoje: sempre na pessoa física; na jurídica, só com Preencher endereço ligado.",
    ),
    campo(
      "endereco-cidade",
      "Cidade",
      true,
      "Hoje: sempre na pessoa física; na jurídica, só com Preencher endereço ligado.",
    ),
    campo(
      "endereco-uf",
      "UF",
      true,
      "Hoje: sempre na pessoa física; na jurídica, só com Preencher endereço ligado.",
    ),
    // Vendedor ou prestador (é quem recebe a cotação)
    campo(
      "contato-nome",
      "Nome do vendedor ou prestador",
      false,
      "Só na pessoa jurídica (na física, o contato é a própria pessoa).",
    ),
    campo(
      "whatsapp",
      "WhatsApp do vendedor ou prestador",
      true,
      "É por ele que o fornecedor recebe a cotação.",
    ),
    campo("email", "E-mail do vendedor ou prestador", false),
    campo("aniversario", "Aniversário do vendedor ou prestador", false),
    campo(
      "prestador-funcoes",
      "Funções do prestador",
      false,
      "Só na categoria Serviço.",
    ),
    campo(
      "prestador-nome",
      "Nome do prestador (2º em diante)",
      true,
      "Só na categoria Serviço, em cada prestador acrescentado.",
    ),
    campo(
      "prestador-whatsapp",
      "WhatsApp do prestador (2º em diante)",
      false,
      "Só na categoria Serviço.",
    ),
    campo(
      "prestador-email",
      "E-mail do prestador (2º em diante)",
      false,
      "Só na categoria Serviço.",
    ),
    campo(
      "prestador-aniversario",
      "Aniversário do prestador (2º em diante)",
      false,
      "Só na categoria Serviço.",
    ),
    // Responsável financeiro
    campo("financeiro-nome", "Nome do financeiro", false),
    campo("financeiro-whatsapp", "WhatsApp do financeiro", false),
    campo("financeiro-email", "E-mail do financeiro", false),
    // Quem assina (sem contrato; com contrato, o cadastro completo de quem assina fica para depois)
    campo(
      "representante-nome",
      "Nome do representante",
      false,
      "Sem contrato.",
    ),
    campo(
      "representante-whatsapp",
      "WhatsApp do representante",
      false,
      "Sem contrato.",
    ),
    campo(
      "representante-email",
      "E-mail do representante",
      false,
      "Sem contrato.",
    ),
    campo("representante-cargo", "Cargo na empresa", false, "Sem contrato."),
    // Vínculos
    campo(
      "vinculo-produtos",
      "Produtos do fornecedor",
      false,
      "Só na categoria Produto.",
    ),
    campo(
      "vinculo-grupos-despesa",
      "Grupos de despesa",
      false,
      "Só na categoria Serviço.",
    ),
  ],
};

/* ---------- Produto (MER - Produtos) ---------- */
const PRODUTO: FormularioDoCatalogo = {
  id: "produto",
  nome: "Produtos",
  origem:
    "telas/src/paginas/produto/ProdutoForm.tsx; regras em telas/src/paginas/produto/modelo.ts (errosDe) e shared/src/produtos.ts",
  campos: [
    campo(
      "papel",
      "Para que é este produto?",
      true,
      "Hoje só trava no produto de fabricação própria.",
    ),
    { ...anexo("foto", "Foto", false, false), soAnexo: true },
    campo(
      "codigo-barras",
      "Código de barras",
      false,
      "Vazio: ao salvar, o código interno gerado entra aqui.",
    ),
    campo(
      "como-se-compra",
      "Como este produto é comprado?",
      false,
      "Hoje a compra pela metade não trava: o produto fica pendente em como se compra.",
    ),
    campo(
      "ingrediente",
      "Qual é o ingrediente? (nome comum)",
      false,
      "Só no comprado para transformação.",
    ),
    campo(
      "peso-unidade",
      "Quanto pesa cada unidade? (g)",
      false,
      "Só no comprado para transformação.",
    ),
    campo(
      "peso-drenado",
      "Peso drenado de cada embalagem",
      false,
      "Só no comprado para transformação.",
    ),
    campo(
      "densidade",
      "Densidade (g por ml)",
      false,
      "Só no comprado para transformação.",
    ),
    campo("marca", "Marca", false),
    fixo("nome", "Nome do produto"),
    campo(
      "gramatura",
      "Gramatura / Cada unidade pesa quanto?",
      false,
      "Só no produto que não é comprado.",
    ),
    campo(
      "medida",
      "Medida base / Em quê?",
      true,
      "Só no produto que não é comprado.",
    ),
    campo(
      "validade-balanca",
      "Validade na balança (dias)",
      true,
      "Só com Vai para balança? = Sim.",
    ),
    campo("venda-qtd", "Conteúdo da venda", false, "Só no comprado."),
    campo(
      "venda-unidade",
      "Em quê? (referência de venda)",
      true,
      "Só no comprado; hoje só trava quando há conteúdo da venda.",
    ),
    fixo(
      "grupo",
      "Grupo de mercadorias",
      "No produto de fabricação própria o grupo vem de Para que é este produto?; no cadastro antigo sem grupo, hoje não trava.",
    ),
    campo("setor-estoque", "Setor de estoque", false),
    campo("area", "Área", false),
    campo("lugares", "Lugares do produto", false),
    campo("estoque-min", "Estoque mín.", false),
    campo("estoque-max", "Estoque máx.", false),
    campo("locais-venda", "Locais de venda", false),
    campo("area-venda", "Área da loja (Relatório Gerentes)", false),
    campo("custo", "Custo", false),
    campo("margem", "Margem (%)", false),
    campo("venda-pontual", "V. Venda pontual", false),
    campo("ncm", "NCM", false, "Automático quando a regra do grupo encontra."),
    campo("cest", "Código CEST", false),
    campo("categoria-fiscal", "Categoria (fiscal)", false),
    campo(
      "registro-anvisa",
      "Nº de regularização na Anvisa",
      false,
      "Só no saneante; hoje aparece como pendente, sem travar.",
    ),
    campo(
      "fds-referencia",
      "FDS (Ficha com Dados de Segurança)",
      false,
      "Só no saneante; hoje é a referência em texto (o arquivo virá depois).",
    ),
    campo(
      "saneante-componentes",
      "Componentes do saneante",
      false,
      "Só no saneante; hoje aparece como pendente, sem travar.",
    ),
  ],
};

export const CATALOGO_CAMPOS_OBRIGATORIOS: Catalogo = {
  fornecedor: FORNECEDOR,
  produto: PRODUTO,
};

/* ---------- Configuração ---------- */
/** O que a empresa marcou para um campo. anexoObrigatorio é null quando o campo não é de anexo. */
export type ConfiguracaoCampo = {
  campo: string;
  obrigatorio: boolean;
  anexoObrigatorio: boolean | null;
};

export type RegraDoCampo = {
  obrigatorio: boolean;
  /** null quando o campo não é de documento, foto ou arquivo. */
  anexoObrigatorio: boolean | null;
  fixo: boolean;
  /** false = ninguém configurou ainda: a tela segue o comportamento de hoje (o padrão e as condições da nota). */
  configurado: boolean;
};

/**
 * Se o campo é obrigatório e se o anexo é obrigatório. Fixo é sempre obrigatório (a configuração dele é ignorada); sem configuração,
 * vale o padrão do catálogo. Formulário ou campo fora do catálogo: null.
 */
export function regraDoCampo(
  catalogo: Catalogo,
  config: readonly ConfiguracaoCampo[],
  formulario: string,
  campoId: string,
): RegraDoCampo | null {
  const c = catalogo[formulario]?.campos.find((x) => x.id === campoId);
  if (!c) return null;
  const anexoPadrao = c.anexo ? Boolean(c.anexoPadrao) : null;
  if (c.fixo)
    return {
      obrigatorio: true,
      anexoObrigatorio: anexoPadrao,
      fixo: true,
      configurado: false,
    };
  const marcado = config.find((x) => x.campo === campoId);
  if (!marcado)
    return {
      obrigatorio: c.padrao,
      anexoObrigatorio: anexoPadrao,
      fixo: false,
      configurado: false,
    };
  const anexoMarcado = c.anexo
    ? (marcado.anexoObrigatorio ?? anexoPadrao)
    : null;
  return {
    obrigatorio: c.soAnexo ? Boolean(anexoMarcado) : marcado.obrigatorio,
    anexoObrigatorio: anexoMarcado,
    fixo: false,
    configurado: true,
  };
}

/**
 * O que impede gravar a configuração (lista vazia = em ordem): formulário ou campo fora do catálogo, mudança em campo fixo, Anexo
 * obrigatório num campo que não é de anexo ou faltando num que é. Mandar o campo fixo como ele já é (obrigatório, anexo no padrão) não
 * é mudança: passa e não é gravado.
 */
export function problemasDaConfiguracao(
  catalogo: Catalogo,
  formulario: string,
  campos: readonly ConfiguracaoCampo[],
): string[] {
  const f = catalogo[formulario];
  if (!f) return [`O formulário "${formulario}" não está no catálogo.`];
  const erros: string[] = [];
  for (const x of campos) {
    const c = f.campos.find((y) => y.id === x.campo);
    if (!c) {
      erros.push(`O campo "${x.campo}" não existe no formulário ${f.nome}.`);
      continue;
    }
    if (c.fixo) {
      const igual =
        x.obrigatorio &&
        x.anexoObrigatorio === (c.anexo ? Boolean(c.anexoPadrao) : null);
      if (!igual)
        erros.push(`${c.rotulo} é obrigatório fixo: não pode ser mudado.`);
      continue;
    }
    if (c.anexo && x.anexoObrigatorio === null)
      erros.push(`${c.rotulo}: diga se o anexo é obrigatório (Sim ou Não).`);
    else if (c.soAnexo && x.obrigatorio !== x.anexoObrigatorio)
      erros.push(
        `${c.rotulo} tem um botão só, o Anexo obrigatório: o Obrigatório segue ele.`,
      );
    if (!c.anexo && x.anexoObrigatorio !== null)
      erros.push(
        `${c.rotulo} não é campo de documento, foto ou arquivo: não tem Anexo obrigatório.`,
      );
  }
  return erros;
}

/** Os campos que serão gravados: os que passaram em problemasDaConfiguracao, sem os fixos. */
export function camposParaGravar(
  catalogo: Catalogo,
  formulario: string,
  campos: readonly ConfiguracaoCampo[],
): ConfiguracaoCampo[] {
  const f = catalogo[formulario];
  if (!f) return [];
  return campos.filter((x) =>
    f.campos.some((c) => c.id === x.campo && !c.fixo),
  );
}

/* ---------- Esquemas (Zod) ---------- */
const idSchema = (rotulo: string) =>
  z
    .string()
    .regex(
      ID_CAMPO_OBRIGATORIO,
      `${rotulo}: use só letras minúsculas, números e hífen (até 60).`,
    );

export const formularioParamsSchema = z.object({
  formulario: idSchema("Formulário"),
});

export const configuracaoCampoSchema = z.object({
  campo: idSchema("Campo"),
  obrigatorio: z.boolean(),
  anexoObrigatorio: z.boolean().nullable(),
});

/** PUT: os campos que a pessoa marcou. Os que não vêm continuam como estão (gravação parcial; ninguém volta ao padrão sem querer). */
export const gravarCamposObrigatoriosSchema = z.object({
  campos: z
    .array(configuracaoCampoSchema)
    .min(1, "Mande ao menos um campo.")
    .max(200, "No máximo 200 campos por gravação.")
    .refine(
      (l) => new Set(l.map((x) => x.campo)).size === l.length,
      "O mesmo campo veio repetido.",
    ),
});
export type GravarCamposObrigatorios = z.infer<
  typeof gravarCamposObrigatoriosSchema
>;

const campoDoCatalogoSchema = z.object({
  id: z.string(),
  rotulo: z.string(),
  anexo: z.boolean(),
  fixo: z.boolean(),
  padrao: z.boolean(),
  anexoPadrao: z.boolean().optional(),
  soAnexo: z.boolean().optional(),
  nota: z.string().optional(),
});

/** GET (e a volta do PUT): o catálogo do formulário, o que a empresa marcou e a regra que vale em cada campo. */
export const camposObrigatoriosRespostaSchema = z.object({
  formulario: z.object({
    id: z.string(),
    nome: z.string(),
    campos: z.array(campoDoCatalogoSchema),
  }),
  configuracao: z.array(
    configuracaoCampoSchema.extend({
      atualizadoEm: z.string(),
      atualizadoPorNome: z.string().nullable(),
    }),
  ),
  regras: z.record(
    z.string(),
    z.object({
      obrigatorio: z.boolean(),
      anexoObrigatorio: z.boolean().nullable(),
      fixo: z.boolean(),
      configurado: z.boolean(),
    }),
  ),
  /** Quem pode abrir o modo de configurar (provisório: só o administrador; P-108, pendente com o Rodrigo). */
  podeConfigurar: z.boolean(),
});
export type CamposObrigatoriosResposta = z.infer<
  typeof camposObrigatoriosRespostaSchema
>;

/** As regras de todos os campos do formulário (para a resposta e para a tela). */
export function regrasDoFormulario(
  catalogo: Catalogo,
  config: readonly ConfiguracaoCampo[],
  formulario: string,
): Record<string, RegraDoCampo> {
  const f = catalogo[formulario];
  if (!f) return {};
  return Object.fromEntries(
    f.campos.map((c) => [
      c.id,
      regraDoCampo(catalogo, config, formulario, c.id)!,
    ]),
  );
}
