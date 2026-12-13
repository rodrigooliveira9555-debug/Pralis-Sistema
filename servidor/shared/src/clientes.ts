import { z } from "zod";
import {
  CARGOS_EMPRESA, CARGOS_REPRESENTANTE, CHAVES_OBJETO_CONTRATO, ESTADOS_CIVIS, FORMAS_PAGAMENTO_CONTRATO, LIMITES_CONTRATO, LOTE_TRANSFERENCIA_CLIENTES,
  MOTIVOS_REPRESENTACAO, RECORRENCIAS_CLIENTE, RECORRENCIAS_CONTRATO, REAJUSTES_CONTRATO, REGIMES_TRIBUTARIOS, RENOVACOES_CONTRATO, TIPOS_CADASTRO_CLIENTE,
  TIPOS_CAMPO_ADICIONAL, TIPOS_PESSOA_CLIENTE, UNIDADES_REPETICAO, POSICOES_MES, VINCULOS_REPRESENTANTE, DOCUMENTOS_REPRESENTACAO, type CampoPessoalCliente
} from "./clientes-regras.ts";

// VND - Clientes no servidor (P-71, 12/12/2026; plano docs/CLIENTES_NO_SERVIDOR_PLANO.md): o contrato (Zod) do registro e da API.
// As regras puras moram em clientes-regras.ts (sem Zod, lidas também pela tela em React) e saem daqui pelo export abaixo.
export * from "./clientes-regras.ts";

/* ---------- Esquema Zod do registro gravado ----------
   Trocar de tipo (PF/PJ) ou de modalidade (simples/completo) nunca apaga campos: o registro guarda os dos dois tipos.
   Só as chaves conhecidas entram (objetos estritos); as legadas estão listadas com o motivo. Os limites de texto são os
   da tela (maxLength) com folga; o que é regra (formato de CPF, CEP, UF, listas) fica nas funções abaixo, com as mensagens
   de sempre. Dinheiro em centavos inteiros ≥ 0 com teto; percentual com no máximo 2 casas (recusado, nunca arredondado). */

/** Teto de centavos: R$ 999.999.999,99 (muito abaixo de Number.MAX_SAFE_INTEGER). */
export const TETO_CENTAVOS = 99_999_999_999;
/** Teto do percentual guardado no contrato (o do salário mínimo vai até 10000%, como no JS). */
export const TETO_PERCENTUAL = 10_000;
const LIMITE_REGISTRO = 200_000;

const texto = (max: number) => z.string().max(max, `Texto com mais de ${max} caracteres`);
const id = texto(80);
export const centavosSchema = z
  .number()
  .int("Valor em centavos deve ser inteiro")
  .min(0, "Valor não pode ser negativo")
  .max(TETO_CENTAVOS, "Valor grande demais");
/** Número com no máximo duas casas decimais (12,34 vale; 12,345 é recusado, nunca arredondado). */
export const temDuasCasas = (v: number) => Number.isFinite(v) && Math.abs(Math.round(v * 100) - v * 100) < 1e-6;
export const percentualSchema = z
  .number()
  .min(0, "Percentual não pode ser negativo")
  .max(TETO_PERCENTUAL, "Percentual grande demais")
  .refine(temDuasCasas, "Percentual com no máximo 2 casas decimais");
const opc = <T extends z.ZodType>(s: T) => s.nullable().optional();

export const enderecoClienteSchema = z.strictObject({
  cep: texto(12).optional(),
  logradouro: texto(160).optional(),
  numero: texto(20).optional(),
  complemento: texto(80).optional(),
  bairro: texto(80).optional(),
  cidade: texto(80).optional(),
  uf: texto(2).optional()
});

// Quem representa legalmente o responsável (menor, interditado, espólio): dist/acessos/empresa.js REPRESENTANTE_VAZIO.
const representanteLegalSchema = z.strictObject({
  id: id.optional(),
  vinculo: texto(20).optional(),
  nome: texto(160).optional(),
  cpf: texto(14).optional(),
  rg: texto(20).optional(),
  rgOrgao: texto(20).optional(),
  genero: texto(20).optional(),
  nacionalidadePais: texto(80).optional(),
  nacionalidade: texto(80).optional(),
  estadoCivil: texto(20).optional(),
  profissao: texto(60).optional(),
  whatsapp: texto(30).optional(),
  email: texto(160).optional(),
  endereco: enderecoClienteSchema.optional(),
  documento: texto(40).optional(),
  processo: texto(40).optional(),
  validade: texto(10).optional()
});
export const representacaoSchema = z.strictObject({
  precisa: z.boolean(),
  motivo: texto(20).optional(),
  representantes: z.array(representanteLegalSchema).max(10, "No máximo 10 representantes legais").optional()
});

// Dados pessoais completos (os que qualificam a pessoa num contrato): os mesmos do responsável em Dados da Empresa.
const dadosPessoaisCompletos = {
  rg: texto(20).optional(),
  rgOrgao: texto(20).optional(),
  genero: texto(20).optional(),
  nacionalidadePais: texto(80).optional(),
  nacionalidade: texto(80).optional(),
  estadoCivil: texto(20).optional(),
  profissao: texto(60).optional(),
  // Data de nascimento completa (AAAA-MM-DD). Legado no cliente PF e campo do assinante com contrato.
  nascimento: texto(10).optional(),
  representacao: representacaoSchema.optional()
};

// Responsável financeiro de cadastro anterior a 17/11/2026: "mesmo: false" guarda outra pessoa (legado, nunca apagado).
const financeiroAntigoSchema = z.strictObject({
  mesmo: z.boolean().optional(),
  nome: texto(160).optional(),
  whatsapp: texto(30).optional(),
  email: texto(160).optional()
});

// Quem assina pela empresa (PJ completo). Curto: nome, WhatsApp, e-mail, aniversário e cargo; com contrato, o completo.
const representanteClienteSchema = z.strictObject({
  mesmo: z.boolean().optional(),
  nome: texto(160).optional(),
  whatsapp: texto(30).optional(),
  email: texto(160).optional(),
  aniversario: texto(10).optional(),
  cargo: z.union([z.literal(""), z.enum(CARGOS_REPRESENTANTE.map(([c]) => c))]).optional(),
  cargoEmpresa: z.union([z.literal(""), z.enum(CARGOS_EMPRESA.map(([c]) => c))]).optional(),
  cpf: texto(14).optional(),
  endereco: enderecoClienteSchema.optional(),
  ...dadosPessoaisCompletos
});

const terminoSchema = z.strictObject({
  tipo: texto(20),
  data: texto(10).optional(),
  ocorrencias: z.number().int().min(0).max(9999).optional()
});
const recorrenciaPersonalizadaSchema = z.strictObject({
  intervalo: z.number().int().min(0).max(999),
  unidade: texto(10),
  diasSemana: z.array(z.number().int().min(0).max(6)).max(7).optional(),
  mensal: z
    .strictObject({
      modo: texto(10),
      dia: z.number().int().min(0).max(31).optional(),
      posicao: texto(10).optional(),
      diaSemana: z.number().int().min(0).max(6).optional()
    })
    .nullable()
    .optional(),
  termina: terminoSchema
});
const atividadeSchema = z.strictObject({ id, texto: texto(LIMITES_CONTRATO.texto), ref: texto(200).optional() });
const objetoSchema = z.strictObject(
  Object.fromEntries(CHAVES_OBJETO_CONTRATO.map((k) => [k, z.array(id).max(2000).optional()])) as Record<
    (typeof CHAVES_OBJETO_CONTRATO)[number],
    z.ZodOptional<z.ZodArray<typeof id>>
  >
);

/** Contrato do cliente: lista fechada de chaves (as de dist/compras/contratos.js lerContrato e as que já foram gravadas). */
export const contratoClienteSchema = z.strictObject({
  // "tem": no cliente já existia com outro sentido e fica como estava; "Terá contrato?" é temDocumento.
  tem: z.boolean().optional(),
  temDocumento: z.boolean().optional(),
  // Vínculo por id com a empresa do documento (dist/acessos/empresa.js). Nunca preenchido pelo servidor.
  contratadaEmpresaId: id.optional(),
  // Chave do papel "fornecedor"; aceita só para não perder valor gravado por engano.
  contratanteEmpresaId: id.optional(),
  clienteMensal: z.boolean().optional(),
  formaPagamento: texto(20).optional(),
  recorrencia: texto(20).optional(),
  recorrenciaPersonalizada: opc(recorrenciaPersonalizadaSchema),
  terminoMensal: opc(terminoSchema),
  diaPagamento: texto(10).optional(),
  vencimentoDia: opc(z.number().int().min(0).max(31)),
  vencimentoData: texto(10).optional(),
  valorCentavos: opc(centavosSchema),
  salarioMinimo: opc(z.strictObject({ ativo: z.boolean().optional(), percentual: opc(percentualSchema) })),
  inicio: texto(10).optional(),
  fim: texto(10).optional(),
  reajuste: texto(20).optional(),
  reajustePercentual: opc(percentualSchema),
  observacoes: texto(2000).optional(),
  rescisao: texto(4000).optional(),
  renovacao: texto(20).optional(),
  modeloId: id.optional(),
  modeloNome: texto(LIMITES_CONTRATO.nomeModelo).optional(),
  modeloVersao: opc(z.number().int().min(0).max(1_000_000)),
  clausulas: z
    .array(z.strictObject({ titulo: texto(LIMITES_CONTRATO.clausulaTitulo).optional(), texto: texto(LIMITES_CONTRATO.clausulaTexto) }))
    .max(LIMITES_CONTRATO.clausulas)
    .optional(),
  atividadesIncluidas: z.array(atividadeSchema).max(LIMITES_CONTRATO.atividades).optional(),
  atividadesExcluidas: z.array(atividadeSchema).max(LIMITES_CONTRATO.atividades).optional(),
  camposAdicionaisDef: z
    .array(z.strictObject({ id, rotulo: texto(60), tipo: texto(10), obrigatorio: z.boolean().optional() }))
    .max(LIMITES_CONTRATO.campos)
    .optional(),
  camposAdicionais: z
    .record(id, z.union([texto(500), z.number().refine(Number.isFinite, "Número inválido"), z.null()]))
    .refine((v) => Object.keys(v).length <= LIMITES_CONTRATO.campos, `No máximo ${LIMITES_CONTRATO.campos} campos adicionais`)
    .optional(),
  objeto: objetoSchema.optional()
});

const dataHora = texto(40);

/** O registro do cliente como a tela grava (todas as modalidades no mesmo registro). */
export const clienteRegistroSchema = z
  .strictObject({
    id: id.min(1, "Cliente sem id"),
    tipoPessoa: z.enum(["fisica", "juridica"]),
    cadastro: z.enum(["simples", "completo"]),
    // Como no JS ao criar: { situacao: 'ativo', ...dados }.
    situacao: z.enum(["ativo", "inativo"]).default("ativo"),
    // Cadastro recebido pelo link de teste (fica inativo até alguém conferir).
    statusCadastro: z.literal("recebido").optional(),
    origem: z.literal("link-teste").optional(),
    // Pessoa física
    nome: texto(160).optional(),
    cpf: texto(14).optional(),
    // Dia e mês "MM-DD"; legado "AAAA-MM" (mês e ano) continua aceito.
    aniversario: texto(10).optional(),
    ...dadosPessoaisCompletos,
    // Pessoa jurídica (a PJ "simples" antiga usa só cnpj, razão social, fantasia, WhatsApp, e-mail e endereço)
    cnpj: texto(18).optional(),
    razaoSocial: texto(160).optional(),
    nomeFantasia: texto(160).optional(),
    regimeTributario: texto(20).optional(),
    contatoNome: texto(160).optional(),
    contatoAniversario: texto(10).optional(),
    financeiro: financeiroAntigoSchema.optional(),
    representante: representanteClienteSchema.optional(),
    // Dos dois tipos
    whatsapp: texto(30).optional(),
    email: texto(160).optional(),
    endereco: enderecoClienteSchema.optional(),
    contrato: contratoClienteSchema.optional(),
    historico: z.array(z.strictObject({ em: dataHora, de: texto(40), para: texto(40) })).max(500).optional(),
    criadoEm: dataHora.optional(),
    atualizadoEm: dataHora.optional()
  })
  .refine((c) => JSON.stringify(c).length <= LIMITE_REGISTRO, "Cadastro do cliente grande demais");
export type ClienteRegistro = z.infer<typeof clienteRegistroSchema>;
export type ContratoCliente = z.infer<typeof contratoClienteSchema>;


/** Edição: a versão que a tela leu (outra pessoa gravou antes → 409, a tela relê). */
export const clienteEdicaoSchema = z.strictObject({ versao: z.number().int().min(1), cliente: clienteRegistroSchema });
export type ClienteEdicao = z.infer<typeof clienteEdicaoSchema>;

/** Lote da cópia do aparelho (P-71, 6 e 11): os registros vão como estão no aparelho; o servidor confere um a um. */

export const transferenciaClientesSchema = z.strictObject({
  esperados: z.number().int().min(0).max(100_000),
  clientes: z.array(z.unknown()).max(LOTE_TRANSFERENCIA_CLIENTES)
});
export type TransferenciaClientes = z.infer<typeof transferenciaClientesSchema>;

export type ClienteLinhaLista = {
  id: string;
  tipoPessoa: "fisica" | "juridica";
  cadastro: "simples" | "completo";
  situacao: "ativo" | "inativo";
  nome: string;
  // null quando quem pede não tem clientes_dados_pessoais (ou não há e-mail).
  email: string | null;
  emailOculto: boolean;
  whatsapp: string | null;
  whatsappOculto: boolean;
  temContrato: boolean;
  recebido: boolean;
  versao: number;
};
export type ClientesLista = { clientes: ClienteLinhaLista[]; podeCadastrar: boolean; podeVerDadosPessoais: boolean };
export type ClienteResposta = {
  cliente: ClienteRegistro;
  versao: number;
  // Campos pessoais que existem mas não vieram (sem a permissão).
  ocultos: CampoPessoalCliente[];
  podeCadastrar: boolean;
  podeVerDadosPessoais: boolean;
  avisos: string[];
};
export type EstadoTransferenciaClientes = {
  situacao: "nao_iniciada" | "em_andamento" | "concluida";
  esperados: number;
  recebidos: number;
  quarentena: number;
};
