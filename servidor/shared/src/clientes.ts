import { z } from "zod";
import { cnpjValido, cpfValido } from "./convites.ts";

// VND - Clientes no servidor (P-71, 12/12/2026; plano docs/CLIENTES_NO_SERVIDOR_PLANO.md).
// Contrato (Zod) do registro de cliente e as regras portadas de dist/compras/dominio.js (clientes e contrato) e de
// dist/acessos/empresa.js (validarResponsaveis, lerResponsavel). As funções seguem o JS linha a linha, com as mudanças
// decididas na P-71:
//   (2) CPF e CNPJ repetidos na mesma empresa SÃO ACEITOS (saíram as checagens de dominio.js:903 e :916);
//   (9) nome + WhatsApp repetidos na PF simples só AVISAM (avisosCliente), não impedem salvar;
//   (15) a data de nascimento antiga nunca se perde quando o aniversário muda (mesclarCliente);
//   (16) endereço da PF continua opcional (completo se informado).
// A empresa contratada nunca é escolhida sozinha: faltasDoContrato continua pedindo-a, e nada aqui a preenche.
// O JS antigo continua com a regra antiga até a tela React entrar (dívida em PROJECT_BRAIN/09).
// Só informação cadastral: nada aqui gera cobrança, pagamento, lançamento ou sorteio.

/* ---------- Ajudantes (iguais aos do dominio.js) ---------- */
const digitos = (s: unknown) => String(s ?? "").replace(/\D/g, "");
const cheio = (v: unknown) => String(v ?? "").trim();
const semAcento = (s: unknown) =>
  String(s || "")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .trim();
const diasNoMes = (ano: number, mes: number) =>
  new Date(ano, mes + 1, 0).getDate();
const emailValido = (v: unknown) =>
  /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(v || "").trim());
const telefoneRuim = (v: unknown) => {
  const n = digitos(v);
  return Boolean(n) && (n.length < 8 || String(v).length > 30);
};
type Lista = readonly (readonly [string, string])[];
const naLista = (lista: Lista, v: unknown) =>
  !v || lista.some(([id]) => id === v);
const nomeEm = (lista: Lista, id: unknown) =>
  lista.find(([x]) => x === id)?.[1] ?? "";

/* ---------- Listas fixas ---------- */
export const TIPOS_PESSOA_CLIENTE = [
  ["fisica", "PF - Pessoa Física"],
  ["juridica", "PJ - Pessoa Jurídica"],
] as const;
export const TIPOS_CADASTRO_CLIENTE = [
  ["simples", "Simples"],
  ["completo", "Completo"],
] as const;
/** Regime tributário: só guarda a opção escolhida, não entra em cálculo nenhum. */
export const REGIMES_TRIBUTARIOS = [
  ["mei", "MEI"],
  ["simples", "Simples Nacional"],
  ["presumido", "Lucro Presumido"],
  ["real", "Lucro Real"],
  ["imune-isenta", "Imune / Isenta"],
  ["nao-informado", "Não informado"],
] as const;
/** O que o representante é na empresa (lista fixa, escolha única; campo opcional). */
export const CARGOS_REPRESENTANTE = [
  ["proprietario", "Proprietário"],
  ["socio-proprietario", "Sócio-proprietário"],
  ["diretor-geral", "Diretor geral"],
  ["diretor-comercial", "Diretor comercial"],
  ["gerente-geral", "Gerente geral"],
  ["gerente-comercial", "Gerente comercial"],
  ["supervisor-geral", "Supervisor geral"],
  ["supervisor-comercial", "Supervisor comercial"],
  ["representante-comercial", "Representante comercial"],
  ["administrador", "Administrador"],
  ["financeiro", "Financeiro"],
  ["procurador", "Procurador"],
  ["outro", "Outro"],
] as const;
// dist/acessos/empresa.js :26-40 (responsável legal / assinante e quem o representa).
export const CARGOS_EMPRESA = [
  ["proprietario", "Proprietário"],
  ["socio-proprietario", "Sócio-proprietário"],
  ["diretor-nao-socio", "Diretor não sócio"],
  ["procurador", "Procurador"],
] as const;
export const ESTADOS_CIVIS = [
  ["solteiro", "Solteiro(a)"],
  ["casado", "Casado(a)"],
  ["uniao-estavel", "União estável"],
  ["divorciado", "Divorciado(a)"],
  ["separado", "Separado(a)"],
  ["viuvo", "Viúvo(a)"],
] as const;
export const MOTIVOS_REPRESENTACAO = [
  ["menor-16", "Menor de 16 anos"],
  ["menor-16-18", "Entre 16 e 18 anos (não emancipado)"],
  ["interditado", "Interditado (curatela)"],
  ["espolio", "Espólio (sócio falecido)"],
] as const;
export const VINCULOS_REPRESENTANTE = [
  ["pai", "Pai"],
  ["mae", "Mãe"],
  ["tutor", "Tutor(a)"],
  ["curador", "Curador(a)"],
  ["inventariante", "Inventariante"],
] as const;
export const DOCUMENTOS_REPRESENTACAO = [
  ["certidao-nascimento", "Certidão de nascimento"],
  ["termo-tutela", "Termo de tutela"],
  ["termo-curatela", "Termo de curatela"],
  ["termo-inventariante", "Termo de inventariante"],
] as const;

/* ---------- Contrato (o mesmo do fornecedor; no cliente a sua empresa é a contratada) ---------- */
export const FORMAS_PAGAMENTO_CONTRATO = [
  ["dinheiro", "Dinheiro"],
  ["boleto", "Boleto"],
  ["pix", "PIX"],
  ["transferencia", "Transferência"],
] as const;
export const RECORRENCIAS_CONTRATO = [
  ["visita", "Por visita"],
  ["solicitacao", "Por solicitação"],
  ["hora", "Por hora"],
  ["dia", "Por dia"],
  ["mes", "Por mês"],
  ["ano", "Por ano"],
  ["personalizado", "Personalizado"],
] as const;
/** As do fornecedor mais "Compra Mensal" (antes de Personalizado). Só descreve; não gera cobrança. */
export const RECORRENCIAS_CLIENTE = [
  ...RECORRENCIAS_CONTRATO.slice(0, -1),
  ["compra-mensal", "Compra Mensal"],
  ["personalizado", "Personalizado"],
] as const;
/** Cliente mensal (18/11/2026): boleto, vencimento todo dia 10. Regra fixa, só informativa. */
export const CLIENTE_MENSAL = {
  formaPagamento: "boleto",
  vencimentoDia: 10,
} as const;
/** Só o índice escolhido fica guardado: o sistema NÃO calcula reajuste nem valor futuro. */
export const REAJUSTES_CONTRATO = [
  ["sem", "Sem reajuste"],
  ["salario-minimo", "Salário mínimo"],
  ["ipca", "IPCA"],
  ["igpm", "IGP-M"],
  ["inpc", "INPC"],
  ["percentual", "Percentual fixo"],
] as const;
export const UNIDADES_REPETICAO = [
  ["hora", "Hora"],
  ["dia", "Dia"],
  ["semana", "Semana"],
  ["mes", "Mês"],
  ["ano", "Ano"],
] as const;
export const POSICOES_MES = [
  ["1", "Primeira"],
  ["2", "Segunda"],
  ["3", "Terceira"],
  ["4", "Quarta"],
  ["ultima", "Última"],
] as const;
export const TIPOS_CAMPO_ADICIONAL = [
  ["texto", "Texto"],
  ["data", "Data"],
  ["numero", "Número"],
  ["moeda", "Valor em reais"],
] as const;
export const RENOVACOES_CONTRATO = [
  ["", "Não informada"],
  ["nenhuma", "Sem renovação"],
  ["automatica", "Renovação automática"],
  ["manual", "Renovação manual, a combinar"],
] as const;
export const LIMITES_CONTRATO = {
  atividades: 60,
  clausulas: 60,
  campos: 20,
  texto: 200,
  clausulaTitulo: 120,
  clausulaTexto: 4000,
  nomeModelo: 80,
} as const;
/** As listas do objeto do contrato (o que está sendo contratado), cada uma com ids do cadastro correspondente. */
export const CHAVES_OBJETO_CONTRATO = [
  "produtoIds",
  "produtoGrupoIds",
  "despesaIds",
  "patrimonioIds",
  "patrimonioGrupoIds",
] as const;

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

const texto = (max: number) =>
  z.string().max(max, `Texto com mais de ${max} caracteres`);
const id = texto(80);
export const centavosSchema = z
  .number()
  .int("Valor em centavos deve ser inteiro")
  .min(0, "Valor não pode ser negativo")
  .max(TETO_CENTAVOS, "Valor grande demais");
/** Número com no máximo duas casas decimais (12,34 vale; 12,345 é recusado, nunca arredondado). */
export const temDuasCasas = (v: number) =>
  Number.isFinite(v) && Math.abs(Math.round(v * 100) - v * 100) < 1e-6;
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
  uf: texto(2).optional(),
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
  validade: texto(10).optional(),
});
export const representacaoSchema = z.strictObject({
  precisa: z.boolean(),
  motivo: texto(20).optional(),
  representantes: z
    .array(representanteLegalSchema)
    .max(10, "No máximo 10 representantes legais")
    .optional(),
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
  representacao: representacaoSchema.optional(),
};

// Responsável financeiro de cadastro anterior a 17/11/2026: "mesmo: false" guarda outra pessoa (legado, nunca apagado).
const financeiroAntigoSchema = z.strictObject({
  mesmo: z.boolean().optional(),
  nome: texto(160).optional(),
  whatsapp: texto(30).optional(),
  email: texto(160).optional(),
});

// Quem assina pela empresa (PJ completo). Curto: nome, WhatsApp, e-mail, aniversário e cargo; com contrato, o completo.
const representanteClienteSchema = z.strictObject({
  mesmo: z.boolean().optional(),
  nome: texto(160).optional(),
  whatsapp: texto(30).optional(),
  email: texto(160).optional(),
  aniversario: texto(10).optional(),
  cargo: z
    .union([z.literal(""), z.enum(CARGOS_REPRESENTANTE.map(([c]) => c))])
    .optional(),
  cargoEmpresa: z
    .union([z.literal(""), z.enum(CARGOS_EMPRESA.map(([c]) => c))])
    .optional(),
  cpf: texto(14).optional(),
  endereco: enderecoClienteSchema.optional(),
  ...dadosPessoaisCompletos,
});

const terminoSchema = z.strictObject({
  tipo: texto(20),
  data: texto(10).optional(),
  ocorrencias: z.number().int().min(0).max(9999).optional(),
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
      diaSemana: z.number().int().min(0).max(6).optional(),
    })
    .nullable()
    .optional(),
  termina: terminoSchema,
});
const atividadeSchema = z.strictObject({
  id,
  texto: texto(LIMITES_CONTRATO.texto),
  ref: texto(200).optional(),
});
const objetoSchema = z.strictObject(
  Object.fromEntries(
    CHAVES_OBJETO_CONTRATO.map((k) => [k, z.array(id).max(2000).optional()]),
  ) as Record<
    (typeof CHAVES_OBJETO_CONTRATO)[number],
    z.ZodOptional<z.ZodArray<typeof id>>
  >,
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
  salarioMinimo: opc(
    z.strictObject({
      ativo: z.boolean().optional(),
      percentual: opc(percentualSchema),
    }),
  ),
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
    .array(
      z.strictObject({
        titulo: texto(LIMITES_CONTRATO.clausulaTitulo).optional(),
        texto: texto(LIMITES_CONTRATO.clausulaTexto),
      }),
    )
    .max(LIMITES_CONTRATO.clausulas)
    .optional(),
  atividadesIncluidas: z
    .array(atividadeSchema)
    .max(LIMITES_CONTRATO.atividades)
    .optional(),
  atividadesExcluidas: z
    .array(atividadeSchema)
    .max(LIMITES_CONTRATO.atividades)
    .optional(),
  camposAdicionaisDef: z
    .array(
      z.strictObject({
        id,
        rotulo: texto(60),
        tipo: texto(10),
        obrigatorio: z.boolean().optional(),
      }),
    )
    .max(LIMITES_CONTRATO.campos)
    .optional(),
  camposAdicionais: z
    .record(
      id,
      z.union([
        texto(500),
        z.number().refine(Number.isFinite, "Número inválido"),
        z.null(),
      ]),
    )
    .refine(
      (v) => Object.keys(v).length <= LIMITES_CONTRATO.campos,
      `No máximo ${LIMITES_CONTRATO.campos} campos adicionais`,
    )
    .optional(),
  objeto: objetoSchema.optional(),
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
    historico: z
      .array(z.strictObject({ em: dataHora, de: texto(40), para: texto(40) }))
      .max(500)
      .optional(),
    criadoEm: dataHora.optional(),
    atualizadoEm: dataHora.optional(),
  })
  .refine(
    (c) => JSON.stringify(c).length <= LIMITE_REGISTRO,
    "Cadastro do cliente grande demais",
  );
export type ClienteRegistro = z.infer<typeof clienteRegistroSchema>;
export type ContratoCliente = z.infer<typeof contratoClienteSchema>;

/* ---------- Tipos de entrada das regras (aceitam o registro e também o dado antigo, frouxo) ---------- */
type Txt = string | null | undefined;
export type EnderecoRegra = {
  cep?: Txt;
  logradouro?: Txt;
  numero?: Txt;
  complemento?: Txt;
  bairro?: Txt;
  cidade?: Txt;
  uf?: Txt;
};
export type ContratoRegra = { [chave: string]: unknown };
export type ClienteRegra = {
  id?: Txt;
  tipoPessoa?: Txt;
  cadastro?: Txt;
  nome?: Txt;
  cpf?: Txt;
  aniversario?: Txt;
  nascimento?: Txt;
  cnpj?: Txt;
  razaoSocial?: Txt;
  nomeFantasia?: Txt;
  regimeTributario?: Txt;
  contatoNome?: Txt;
  contatoAniversario?: Txt;
  whatsapp?: Txt;
  email?: Txt;
  endereco?: EnderecoRegra | null | undefined;
  financeiro?:
    | { mesmo?: boolean | undefined; nome?: Txt; whatsapp?: Txt; email?: Txt }
    | null
    | undefined;
  representante?: ResponsavelRegra | null | undefined;
  contrato?: ContratoRegra | null | undefined;
  historico?: unknown;
  criadoEm?: Txt;
  atualizadoEm?: Txt;
  [chave: string]: unknown;
};
export type RepresentanteLegalRegra = {
  id?: Txt;
  vinculo?: Txt;
  nome?: Txt;
  cpf?: Txt;
  rg?: Txt;
  rgOrgao?: Txt;
  nacionalidade?: Txt;
  profissao?: Txt;
  whatsapp?: Txt;
  email?: Txt;
  processo?: Txt;
  endereco?: EnderecoRegra | null | undefined;
  [chave: string]: unknown;
};
export type ResponsavelRegra = {
  id?: Txt;
  cargo?: Txt;
  cargoEmpresa?: Txt;
  nome?: Txt;
  cpf?: Txt;
  rg?: Txt;
  rgOrgao?: Txt;
  genero?: Txt;
  nacionalidadePais?: Txt;
  nacionalidade?: Txt;
  estadoCivil?: Txt;
  profissao?: Txt;
  whatsapp?: Txt;
  email?: Txt;
  nascimento?: Txt;
  endereco?: EnderecoRegra | null | undefined;
  representacao?:
    | {
        precisa?: boolean | undefined;
        motivo?: Txt;
        representantes?: RepresentanteLegalRegra[] | null | undefined;
      }
    | null
    | undefined;
  [chave: string]: unknown;
};
/** Conferência de CPF e CNPJ (por padrão as do servidor; os testes podem trocar, como no gabarito do JS). */
export type RegrasDocumento = {
  cpfValid: (v: string) => boolean;
  cnpjValid: (v: string) => boolean;
};
const REGRAS_PADRAO: RegrasDocumento = {
  cpfValid: cpfValido,
  cnpjValid: cnpjValido,
};

/* ---------- Endereço ---------- */
const CAMPOS_ENDERECO = [
  ["cep", "CEP"],
  ["logradouro", "rua"],
  ["numero", "número"],
  ["complemento", "complemento"],
  ["bairro", "bairro"],
  ["cidade", "cidade"],
  ["uf", "UF"],
] as const;
/** Endereço completo: CEP, rua, número, complemento, bairro, cidade e UF. Devolve o que falta; [] quando completo. */
export const faltaNoEndereco = (
  e: EnderecoRegra | null | undefined,
): string[] => {
  const x = e || {};
  return CAMPOS_ENDERECO.filter(([k]) => !String(x[k] || "").trim()).map(
    ([, n]) => n,
  );
};
/** Algum campo do endereço preenchido: o endereço passa a ser conferido por inteiro. */
export const temEndereco = (e: EnderecoRegra | null | undefined) =>
  CAMPOS_ENDERECO.some(([k]) => String((e || {})[k] || "").trim());

/* ---------- Aniversário ---------- */
/** Texto de erro do aniversário, ou ''. Aceita '', "MM-DD" (29/02 vale) e o formato antigo "AAAA-MM" já gravado. */
export function aniversarioRuim(v: Txt): string {
  if (!v) return "";
  if (/^\d{4}-(0[1-9]|1[0-2])$/.test(v))
    return +v.slice(0, 4) >= 1900
      ? ""
      : "Aniversário inválido: escolha o dia e o mês.";
  const m = /^(\d{2})-(\d{2})$/.exec(v);
  if (!m) return "Aniversário incompleto: escolha o dia e o mês.";
  const mes = +m[1]!;
  const dia = +m[2]!;
  if (mes < 1 || mes > 12) return "Aniversário inválido: escolha um mês.";
  if (dia < 1 || dia > diasNoMes(2000, mes - 1))
    return "Aniversário inválido: esse mês não tem dia " + dia + ".";
  return "";
}
/** Aniversário do cliente PF ("MM-DD"). Quem tem só a data de nascimento antiga mostra o dia e o mês dela. */
export function aniversarioCliente(c: ClienteRegra | null | undefined): string {
  if (!c) return "";
  if (typeof c.aniversario === "string" && c.aniversario) return c.aniversario;
  const n = String(c.nascimento || "");
  return n.length === 10 &&
    n[4] === "-" &&
    n[7] === "-" &&
    !aniversarioRuim(n.slice(5))
    ? n.slice(5)
    : "";
}

/* ---------- Nome e etapas ---------- */
/** Nome para listas e buscas: a pessoa, ou o nome fantasia (ou a razão social) da empresa. */
export function nomeCliente(c: ClienteRegra | null | undefined): string {
  if (!c) return "";
  return String(
    (c.tipoPessoa === "juridica" ? c.nomeFantasia || c.razaoSocial : c.nome) ||
      "",
  ).trim();
}
/** Etapas do cadastro (o simples tem os dados e a Revisão; no link de cadastro, semRevisao, uma página só). */
export function etapasCliente(
  tipoPessoa: Txt,
  cadastro: Txt,
  {
    semContrato = false,
    contratoPF = false,
    semRevisao = false,
  }: { semContrato?: boolean; contratoPF?: boolean; semRevisao?: boolean } = {},
): string[] {
  if (tipoPessoa !== "juridica" && contratoPF)
    return ["Dados do cliente", "Contrato", "Revisão dos dados"];
  if (cadastro !== "completo")
    return semRevisao
      ? []
      : [
          tipoPessoa === "juridica" ? "Dados da empresa" : "Dados pessoais",
          "Revisão dos dados",
        ];
  if (tipoPessoa === "juridica" && semContrato)
    return [
      "Dados da empresa",
      "Dados do responsável financeiro",
      "Quem assina pela empresa",
      "Revisão dos dados",
    ];
  return tipoPessoa === "juridica"
    ? [
        "Dados da empresa",
        "Dados do responsável financeiro",
        "Quem assina pela empresa",
        "Contrato",
        "Revisão dos dados",
      ]
    : [
        "Dados pessoais",
        "Endereço",
        "Informações complementares",
        "Revisão dos dados",
      ];
}

/* ---------- Contrato: financeiro ---------- */
/** Período de referência de um mês (mes de 1 a 12): do dia 1 ao último dia, com fevereiro certo em ano bissexto. */
export function periodoMensal(ano: number, mes: number) {
  const ultimo = new Date(ano, mes, 0).getDate();
  const p = (n: number) => String(n).padStart(2, "0");
  return {
    inicio: ano + "-" + p(mes) + "-01",
    fim: ano + "-" + p(mes) + "-" + p(ultimo),
  };
}
type Termino = { tipo?: unknown; data?: unknown; ocorrencias?: unknown };
/** Término da recorrência (personalizada ou Compra Mensal): '' quando em ordem. */
export function validarTermino(t: Termino | null | undefined): string {
  if (!t || !["nunca", "data", "ocorrencias"].includes(String(t.tipo)))
    return "Escolha quando a recorrência termina.";
  if (t.tipo === "data" && !/^\d{4}-\d{2}-\d{2}$/.test(String(t.data || "")))
    return "Informe a data de término.";
  if (
    t.tipo === "ocorrencias" &&
    !(
      Number.isInteger(t.ocorrencias) &&
      (t.ocorrencias as number) >= 1 &&
      (t.ocorrencias as number) <= 9999
    )
  )
    return "Informe a quantidade de ocorrências (número inteiro a partir de 1).";
  return "";
}
/** Frase do término, ex.: "até 31/12/2027" (vazio quando incompleto). */
export function resumoTermino(t: Termino | null | undefined): string {
  if (!t || validarTermino(t)) return "";
  const data = String(t.data);
  return t.tipo === "nunca"
    ? "sem data de término"
    : t.tipo === "data"
      ? "até " +
        data.slice(8, 10) +
        "/" +
        data.slice(5, 7) +
        "/" +
        data.slice(0, 4)
      : "por " +
        String(t.ocorrencias) +
        (t.ocorrencias === 1 ? " ocorrência" : " ocorrências");
}
type RecorrenciaPersonalizada = {
  intervalo?: unknown;
  unidade?: unknown;
  diasSemana?: unknown;
  mensal?: unknown;
  termina?: Termino | null;
};
/** Recorrência personalizada: { intervalo, unidade, diasSemana[], mensal, termina }. Só descreve a repetição. */
export function validarRecorrenciaPersonalizada(p: unknown): string {
  if (!p || typeof p !== "object")
    return "Configure a recorrência personalizada.";
  const r = p as RecorrenciaPersonalizada;
  if (
    !Number.isInteger(r.intervalo) ||
    (r.intervalo as number) < 1 ||
    (r.intervalo as number) > 999
  )
    return "Repetir a cada: informe um número inteiro a partir de 1.";
  if (!UNIDADES_REPETICAO.some(([u]) => u === r.unidade))
    return "Escolha a unidade da repetição (hora, dia, semana, mês ou ano).";
  if (r.unidade === "semana") {
    const d = r.diasSemana;
    if (!Array.isArray(d) || !d.length)
      return "Escolha ao menos um dia da semana.";
    if (d.some((x) => !Number.isInteger(x) || x < 0 || x > 6))
      return "Dia da semana inválido.";
  }
  if (r.unidade === "mes") {
    const m = r.mensal as
      | {
          modo?: unknown;
          dia?: unknown;
          posicao?: unknown;
          diaSemana?: unknown;
        }
      | null
      | undefined;
    if (!m || (m.modo !== "dia" && m.modo !== "posicao"))
      return "Escolha como repetir no mês: dia do mês ou dia da semana.";
    if (
      m.modo === "dia" &&
      !(
        Number.isInteger(m.dia) &&
        (m.dia as number) >= 1 &&
        (m.dia as number) <= 31
      )
    )
      return "Escolha o dia do mês (1 a 31).";
    if (m.modo === "posicao") {
      if (!POSICOES_MES.some(([x]) => x === String(m.posicao)))
        return "Escolha a posição do dia no mês (primeira, segunda… última).";
      if (!(
        Number.isInteger(m.diaSemana) &&
        (m.diaSemana as number) >= 0 &&
        (m.diaSemana as number) <= 6
      ))
        return "Escolha o dia da semana.";
    }
  }
  return validarTermino(r.termina);
}
/**
 * Contrato (quadro "Tem contrato?"; vale para fornecedor e cliente): só é conferido quando tem.
 * Tudo opcional, menos o percentual quando o reajuste é "Percentual fixo". O valor e o índice são só informados: sem fórmula.
 */
export function validarContratoFinanceiro(c: unknown): string {
  if (c == null) return "";
  if (typeof c !== "object") return "Contrato inválido.";
  const k = c as ContratoRegra;
  if (!k["tem"]) return "";
  if (!naLista(FORMAS_PAGAMENTO_CONTRATO, k["formaPagamento"]))
    return "Forma de pagamento do contrato inválida.";
  if (!naLista(RECORRENCIAS_CLIENTE, k["recorrencia"]))
    return "Recorrência do contrato inválida.";
  if (k["recorrencia"] === "compra-mensal") {
    const m = validarTermino(k["terminoMensal"] as Termino | null | undefined);
    if (m) return m;
  }
  if (
    k["clienteMensal"] &&
    k["formaPagamento"] !== CLIENTE_MENSAL.formaPagamento
  )
    return "Cliente mensal paga por boleto.";
  if (k["recorrencia"] === "personalizado") {
    const m = validarRecorrenciaPersonalizada(k["recorrenciaPersonalizada"]);
    if (m) return m;
  }
  const diaPagamento = k["diaPagamento"];
  if (diaPagamento != null && diaPagamento !== "" && diaPagamento !== "sexta")
    return "Dia de pagamento inválido.";
  const sm = k["salarioMinimo"];
  if (sm != null) {
    if (typeof sm !== "object") return "Referência do salário mínimo inválida.";
    const s = sm as { ativo?: unknown; percentual?: unknown };
    if (
      s.ativo &&
      !(
        typeof s.percentual === "number" &&
        s.percentual > 0 &&
        s.percentual <= 10000
      )
    )
      return "Informe o percentual do salário mínimo (maior que 0).";
  }
  const venc = k["vencimentoDia"];
  if (
    venc != null &&
    (!Number.isInteger(venc) || (venc as number) < 1 || (venc as number) > 31)
  )
    return "O dia do vencimento deve ser de 1 a 31.";
  const dataRuim = (v: unknown) =>
    Boolean(v) && !/^\d{4}-\d{2}-\d{2}$/.test(String(v));
  if (dataRuim(k["vencimentoData"]))
    return "Confira a data de vencimento: use DD/MM/AA.";
  const valor = k["valorCentavos"];
  if (valor != null && (!Number.isInteger(valor) || (valor as number) < 0))
    return "Valor do contrato inválido.";
  if (dataRuim(k["inicio"]) || dataRuim(k["fim"]))
    return "Confira as datas do contrato: use DD/MM/AA.";
  if (k["inicio"] && k["fim"] && String(k["fim"]) < String(k["inicio"]))
    return "O término do contrato não pode ser antes do início.";
  if (!naLista(REAJUSTES_CONTRATO, k["reajuste"]))
    return "Reajuste do contrato inválido.";
  const rp = k["reajustePercentual"];
  if (
    k["reajuste"] === "percentual" &&
    !(typeof rp === "number" && rp > 0 && rp <= 100)
  )
    return "Informe o percentual do reajuste (maior que 0 e até 100).";
  if (String(k["observacoes"] || "").length > 2000)
    return "As observações do contrato devem ter no máximo 2000 caracteres.";
  return "";
}

/* ---------- Contrato: atividades e documento ---------- */
const chaveTexto = (t: unknown) =>
  semAcento(String(t == null ? "" : t)).replace(/\s+/g, " ");
type Atividade = { id?: unknown; texto?: unknown; ref?: unknown };
/** Confere uma lista de atividades. contexto serve só para a mensagem. '' quando em ordem. */
export function validarListaAtividades(
  lista: unknown,
  contexto: string,
): string {
  if (lista == null) return "";
  if (!Array.isArray(lista))
    return "Atividades " + contexto + ": formato inválido.";
  if (lista.length > LIMITES_CONTRATO.atividades)
    return (
      "No máximo " +
      LIMITES_CONTRATO.atividades +
      " atividades " +
      contexto +
      "."
    );
  const vistos = new Set<string>();
  for (const i of lista as (Atividade | null)[]) {
    const t = String(i?.texto == null ? "" : i.texto).trim();
    if (!t) return "Há uma atividade " + contexto + " sem texto.";
    if (t.length > LIMITES_CONTRATO.texto)
      return (
        "Uma atividade " +
        contexto +
        " passa de " +
        LIMITES_CONTRATO.texto +
        " caracteres."
      );
    const k = chaveTexto(t);
    if (vistos.has(k))
      return 'A atividade "' + t + '" está repetida ' + contexto + ".";
    vistos.add(k);
  }
  return "";
}
/** Incluídas e não incluídas juntas: cada uma em ordem e nenhuma atividade nas duas. */
export function validarAtividadesContrato(
  incluidas: unknown,
  excluidas: unknown,
): string {
  const a = validarListaAtividades(incluidas, "incluídas no contrato");
  if (a) return a;
  const b = validarListaAtividades(excluidas, "não incluídas no contrato");
  if (b) return b;
  const inc = ((incluidas as Atividade[] | null) || []) as Atividade[];
  const chaves = new Set(inc.map((i) => chaveTexto(i.texto)));
  const refs = new Set(inc.map((i) => i.ref).filter(Boolean));
  for (const e of ((excluidas as Atividade[] | null) || []) as Atividade[]) {
    if (chaves.has(chaveTexto(e.texto)) || (e.ref && refs.has(e.ref)))
      return (
        'A atividade "' +
        String(e.texto).trim() +
        '" não pode estar nas incluídas e nas não incluídas ao mesmo tempo.'
      );
  }
  return "";
}
/** Atividades, objeto e campos adicionais do contrato (modelo + valores digitados): '' quando em ordem. */
export function validarContratoDocumento(c: unknown): string {
  if (!c || typeof c !== "object") return "";
  const k = c as ContratoRegra;
  const at = validarAtividadesContrato(
    k["atividadesIncluidas"],
    k["atividadesExcluidas"],
  );
  if (at) return at;
  const objeto = k["objeto"];
  if (objeto != null) {
    if (typeof objeto !== "object" || Array.isArray(objeto))
      return "Objeto do contrato inválido.";
    for (const chave of CHAVES_OBJETO_CONTRATO) {
      const v = (objeto as Record<string, unknown>)[chave];
      if (
        v != null &&
        (!Array.isArray(v) ||
          v.some((x) => !x || typeof x !== "string") ||
          new Set(v).size !== v.length)
      )
        return "Objeto do contrato inválido.";
    }
  }
  const defs = (
    Array.isArray(k["camposAdicionaisDef"]) ? k["camposAdicionaisDef"] : []
  ) as { id?: unknown; rotulo?: unknown; tipo?: unknown }[];
  const brutos = k["camposAdicionais"];
  const vals = (brutos && typeof brutos === "object" ? brutos : {}) as Record<
    string,
    unknown
  >;
  for (const d of defs) {
    const v = vals[String(d.id)];
    if (v == null || v === "") continue;
    const rotulo = String(d.rotulo);
    if (d.tipo === "data" && !/^\d{4}-\d{2}-\d{2}$/.test(String(v)))
      return 'Confira a data do campo "' + rotulo + '": use DD/MM/AA.';
    if (
      d.tipo === "numero" &&
      !Number.isFinite(Number(String(v).replace(",", ".")))
    )
      return 'O campo "' + rotulo + '" deve ser um número.';
    if (d.tipo === "moeda" && !(Number.isInteger(v) && (v as number) >= 0))
      return 'O campo "' + rotulo + '" deve ser um valor em reais.';
    if (d.tipo === "texto" && String(v).length > 500)
      return 'O campo "' + rotulo + '" passa de 500 caracteres.';
  }
  return "";
}
/**
 * O mesmo contrato em blocos serve ao fornecedor e ao cliente; só muda quem é quem. No fornecedor a sua empresa é a
 * contratante; no cliente, a contratada. Cada papel guarda "Tem contrato?" e a empresa em chaves próprias.
 */
export const papelContrato = (papel: "cliente" | "fornecedor") =>
  papel === "cliente"
    ? ({ tem: "temDocumento", empresa: "contratadaEmpresaId" } as const)
    : ({ tem: "tem", empresa: "contratanteEmpresaId" } as const);
type RegistroComContrato = ClienteRegra & { documento?: Txt };
/** O que falta para o contrato poder ser impresso ou enviado como documento definitivo. [] = completo. */
export function faltasDoContrato(
  f: RegistroComContrato | null | undefined,
  papel: "cliente" | "fornecedor" = "fornecedor",
): string[] {
  const c = (f?.contrato || {}) as ContratoRegra;
  const faltas: string[] = [];
  const cliente = papel === "cliente";
  const P = papelContrato(papel);
  if (!c[P.tem]) return ['Marque "Tem contrato?" na etapa Contrato.'];
  if (cliente && f && f.tipoPessoa === "fisica") {
    if (!String(f.nome || "").trim()) faltas.push("nome do cliente");
    if (!digitos(f.cpf)) faltas.push("CPF do cliente");
  } else if (cliente) {
    if (!String((f && (f.razaoSocial || f.nomeFantasia)) || "").trim())
      faltas.push("razão social do cliente");
    if (!digitos(f?.cnpj)) faltas.push("CNPJ do cliente");
  } else {
    if (!String((f && (f.razaoSocial || f.nome)) || "").trim())
      faltas.push("nome ou razão social do fornecedor");
    if (!digitos(f?.documento)) faltas.push("CNPJ ou CPF do fornecedor");
  }
  if (!c[P.empresa])
    faltas.push(cliente ? "empresa contratada" : "empresa contratante");
  if (!((c["atividadesIncluidas"] as unknown[] | undefined) || []).length)
    faltas.push("ao menos uma atividade incluída no contrato");
  if (!c["inicio"]) faltas.push("início da vigência");
  const vals = (c["camposAdicionais"] || {}) as Record<string, unknown>;
  for (const d of (c["camposAdicionaisDef"] || []) as {
    id?: unknown;
    rotulo?: unknown;
    obrigatorio?: unknown;
  }[])
    if (
      d.obrigatorio &&
      (vals[String(d.id)] == null || vals[String(d.id)] === "")
    )
      faltas.push('campo "' + String(d.rotulo) + '"');
  return faltas;
}

/* ---------- Salário mínimo de referência (só informa: contrato gravado não é recalculado sozinho) ---------- */
/** Percentual do salário mínimo → valor em centavos (arredondado ao centavo, Math.round como no JS), ou null. */
export function valorDoPercentualDoMinimo(
  salarioCentavos: number,
  percentual: number,
): number | null {
  if (
    !(Number.isInteger(salarioCentavos) && salarioCentavos > 0) ||
    !(typeof percentual === "number" && percentual > 0)
  )
    return null;
  return Math.round((salarioCentavos * percentual) / 100);
}
/** Valor em centavos → percentual do salário mínimo (duas casas), ou null. */
export function percentualDoValorSobreMinimo(
  valorCentavos: number,
  salarioCentavos: number,
): number | null {
  if (
    !(Number.isInteger(salarioCentavos) && salarioCentavos > 0) ||
    !(Number.isInteger(valorCentavos) && valorCentavos > 0)
  )
    return null;
  return Math.round((valorCentavos / salarioCentavos) * 10000) / 100;
}

/* ---------- Responsável legal / assinante (dist/acessos/empresa.js :105-153) ---------- */
const nomeDoCargo = (cargo: unknown) => nomeEm(CARGOS_EMPRESA, cargo);
const limparEndereco = (e: EnderecoRegra | null | undefined) =>
  Object.fromEntries(
    Object.entries(e || {}).map(([k, v]) => [k, cheio(v)]),
  ) as EnderecoRegra;
/** Um responsável como é gravado: textos aparados, e-mail em minúsculas, representação só quando precisa. */
export function lerResponsavel(r: ResponsavelRegra) {
  const rep = r.representacao;
  return {
    nascimento: r.nascimento || "",
    representacao:
      rep && rep.precisa
        ? {
            precisa: true,
            motivo: rep.motivo || "",
            representantes: (rep.representantes || [])
              .map((p) => ({
                ...p,
                nome: cheio(p.nome),
                cpf: cheio(p.cpf),
                rg: cheio(p.rg),
                rgOrgao: cheio(p.rgOrgao),
                nacionalidade: cheio(p.nacionalidade),
                profissao: cheio(p.profissao),
                whatsapp: cheio(p.whatsapp),
                email: cheio(p.email).toLocaleLowerCase("pt-BR"),
                processo: cheio(p.processo),
                endereco: limparEndereco(p.endereco),
              }))
              .filter((p) => p.nome || p.cpf || p.vinculo),
          }
        : {
            precisa: false,
            motivo: "",
            representantes: [] as RepresentanteLegalRegra[],
          },
    id: r.id,
    cargo: r.cargo || "",
    nome: cheio(r.nome),
    cpf: cheio(r.cpf),
    rg: cheio(r.rg),
    rgOrgao: cheio(r.rgOrgao),
    genero: r.genero || "",
    nacionalidadePais: r.nacionalidadePais || "",
    nacionalidade: cheio(r.nacionalidade),
    estadoCivil: r.estadoCivil || "",
    profissao: cheio(r.profissao),
    whatsapp: cheio(r.whatsapp),
    email: cheio(r.email).toLocaleLowerCase("pt-BR"),
    endereco: limparEndereco(r.endereco),
  };
}
/** Responsáveis: opcionais; o que vier preenchido precisa estar no formato. '' quando em ordem. */
export function validarResponsaveis(
  x: {
    responsaveisDaMatriz?: unknown;
    responsaveis?: ResponsavelRegra[] | null | undefined;
  },
  regras: Pick<RegrasDocumento, "cpfValid"> = REGRAS_PADRAO,
): string {
  if (x.responsaveisDaMatriz) return "";
  const lista = x.responsaveis || [];
  for (let i = 0; i < lista.length; i++) {
    const r = lista[i]!;
    const quem = "responsável " + (i + 1);
    const fone = digitos(r.whatsapp);
    if (fone && (fone.length < 10 || fone.length > 11))
      return "WhatsApp do " + quem + " inválido: informe o DDD e o número.";
    const mail = cheio(r.email);
    if (
      mail &&
      (mail.includes(" ") ||
        mail.split("@").length !== 2 ||
        !mail.split("@")[0] ||
        !mail.split("@")[1]!.includes("."))
    )
      return "E-mail do " + quem + " inválido.";
    if (r.cargo && !nomeDoCargo(r.cargo))
      return "Cargo do " + quem + " inválido.";
    const rep0 = r.representacao;
    if (rep0 && rep0.precisa) {
      if (!nomeEm(MOTIVOS_REPRESENTACAO, rep0.motivo))
        return "Escolha o motivo da representação legal do " + quem + ".";
      const reps = rep0.representantes || [];
      if (!reps.some((p) => cheio(p.nome)))
        return "Informe o nome do representante legal do " + quem + ".";
      for (const p of reps) {
        if (p.vinculo && !nomeEm(VINCULOS_REPRESENTANTE, p.vinculo))
          return "Vínculo do representante do " + quem + " inválido.";
        if (cheio(p.cpf) && !regras.cpfValid(String(p.cpf)))
          return "CPF do representante do " + quem + " inválido.";
        const foneP = digitos(p.whatsapp);
        if (foneP && (foneP.length < 10 || foneP.length > 11))
          return (
            "WhatsApp do representante do " +
            quem +
            " inválido: informe o DDD e o número."
          );
        const cepP = digitos(p.endereco?.cep);
        if (cepP && cepP.length !== 8)
          return "CEP do representante do " + quem + " deve ter 8 dígitos.";
        if (cheio(p.nome)) {
          const faltaP = faltaNoEndereco(p.endereco);
          if (faltaP.length)
            return (
              "Endereço do representante do " +
              quem +
              ": falta " +
              faltaP.join(", ") +
              "."
            );
        }
      }
    }
    if (cheio(r.cpf) && !regras.cpfValid(String(r.cpf)))
      return "CPF do " + quem + " inválido.";
    if (r.estadoCivil && !ESTADOS_CIVIS.some(([e]) => e === r.estadoCivil))
      return "Estado civil do " + quem + " inválido.";
    const cepR = digitos(r.endereco?.cep);
    if (cepR && cepR.length !== 8)
      return "CEP do " + quem + " deve ter 8 dígitos.";
    if (cheio(r.nome)) {
      const faltaR = faltaNoEndereco(r.endereco);
      if (faltaR.length)
        return "Endereço do " + quem + ": falta " + faltaR.join(", ") + ".";
    }
  }
  return "";
}

/* ---------- Cliente: validação por etapa ---------- */
/**
 * O que impede salvar, uma mensagem por etapa ('' quando em ordem). Simples: um item só. Completo: um por etapa.
 * Obrigatórios — PF simples: nome, WhatsApp, e-mail e aniversário (sem CPF nem endereço); PF completo: os mesmos mais
 * CPF válido; PJ: CNPJ válido, razão social e WhatsApp. O resto é opcional, mas o que vier preenchido precisa estar no
 * formato. P-71: CPF/CNPJ repetidos e nome + WhatsApp repetidos NÃO impedem (ver avisosCliente).
 */
export function validarClienteEtapas(
  c: ClienteRegra,
  regras: RegrasDocumento = REGRAS_PADRAO,
): string[] {
  const pj = c.tipoPessoa === "juridica";
  const completo = c.cadastro === "completo";
  const enderecoRuim = () => {
    const e = c.endereco || {};
    if (e.cep && digitos(e.cep).length !== 8)
      return "O CEP deve ter 8 dígitos.";
    if (e.uf && !/^[A-Z]{2}$/.test(e.uf)) return "UF inválida.";
    if (temEndereco(e)) {
      const falta = faltaNoEndereco(e);
      if (falta.length)
        return "Informe o endereço completo (falta " + falta.join(", ") + ").";
    }
    return "";
  };
  const contatoRuim = (
    x: { whatsapp?: Txt; email?: Txt } | null | undefined,
    quem: string,
  ) => {
    const v = x || {};
    if (telefoneRuim(v.whatsapp)) return "WhatsApp do " + quem + " inválido.";
    if (v.email && !emailValido(v.email))
      return "E-mail do " + quem + " inválido.";
    return "";
  };
  const whatsEmail = (emailObrigatorio: boolean) => {
    if (!digitos(c.whatsapp)) return "Informe o WhatsApp.";
    if (telefoneRuim(c.whatsapp)) return "WhatsApp inválido.";
    if (emailObrigatorio && !String(c.email || "").trim())
      return "Informe o e-mail.";
    if (c.email && !emailValido(c.email)) return "E-mail inválido.";
    return "";
  };
  const pessoa = () => {
    if (!String(c.nome || "").trim()) return "Informe o nome completo.";
    // P-71 (2): CPF repetido é aceito; só o formato é conferido.
    if (completo && !regras.cpfValid(String(c.cpf ?? "")))
      return "Informe um CPF válido (11 dígitos).";
    const r = whatsEmail(true);
    if (r) return r;
    const aniv = aniversarioCliente(c);
    if (!aniv) return "Informe a data de aniversário.";
    if (aniversarioRuim(aniv) || aniv.length !== 5)
      return "Data de aniversário inválida: escolha o dia e o mês.";
    return "";
  };
  const empresa = () => {
    // P-71 (2): CNPJ repetido é aceito; só o formato é conferido.
    if (!regras.cnpjValid(String(c.cnpj ?? "")))
      return "Informe um CNPJ válido (14 dígitos).";
    if (!String(c.razaoSocial || "").trim()) return "Informe a razão social.";
    if (
      c.regimeTributario &&
      !REGIMES_TRIBUTARIOS.some(([r]) => r === c.regimeTributario)
    )
      return "Regime tributário inválido.";
    return enderecoRuim();
  };
  const empresaCompleta = () => {
    const e = c.endereco || {};
    if (!cheio(c.nomeFantasia)) return "Informe o nome fantasia.";
    if (!c.regimeTributario) return "Selecione o regime tributário.";
    if (!cheio(e.cep)) return "Informe o CEP.";
    if (!cheio(e.logradouro)) return "Informe a rua ou o logradouro.";
    if (!cheio(e.numero)) return "Informe o número do endereço.";
    if (!cheio(e.complemento)) return "Informe o complemento.";
    if (!cheio(e.bairro)) return "Informe o bairro.";
    if (!cheio(e.cidade)) return "Informe a cidade.";
    if (!e.uf) return "Selecione a UF.";
    return "";
  };
  const financeiroAntigo = () =>
    c.financeiro && c.financeiro.mesmo === false
      ? contatoRuim(c.financeiro, "financeiro")
      : "";
  const ct = c.contrato && typeof c.contrato === "object" ? c.contrato : null;
  const kPF = !pj && ct && ct["temDocumento"] ? ct : null;
  if (kPF)
    return [
      pessoa() || enderecoRuim(),
      validarContratoFinanceiro({ ...kPF, tem: true }) ||
        validarContratoDocumento(kPF),
      "",
    ];
  if (!completo)
    return [pj ? empresa() || whatsEmail(false) : pessoa() || enderecoRuim()];
  if (!pj) return [pessoa(), enderecoRuim(), "", ""];
  const anivResp = c.contatoAniversario;
  return [
    empresa() || empresaCompleta(),
    (!String(c.contatoNome || "").trim()
      ? "Informe o nome do responsável."
      : "") ||
      whatsEmail(true) ||
      (!anivResp
        ? "Informe o aniversário do responsável."
        : aniversarioRuim(anivResp) || String(anivResp).length !== 5
          ? "Aniversário do responsável inválido: escolha o dia e o mês."
          : "") ||
      financeiroAntigo(),
    (() => {
      const cargo = c.representante?.cargo;
      return cargo && !CARGOS_REPRESENTANTE.some(([x]) => x === cargo)
        ? "Cargo do representante inválido."
        : contatoRuim(c.representante, "representante");
    })(),
    ...(ct && ct["temDocumento"]
      ? [
          validarContratoFinanceiro({ ...ct, tem: true }) ||
            validarContratoDocumento(ct),
        ]
      : []),
    "",
  ];
}
/** Primeiro impedimento do cadastro (só as regras do dominio.js), ou ''. */
export const validarCliente = (c: ClienteRegra, regras?: RegrasDocumento) =>
  validarClienteEtapas(c, regras).find(Boolean) || "";

/**
 * A conferência completa que a tela faz ao salvar (dist/compras/clientes.js :419-425): as etapas do cliente e, com contrato,
 * o bloco completo de quem assina (PJ) ou do próprio cliente (PF) com as regras de Dados da Empresa.
 */
export function conferirClienteEtapas(
  c: ClienteRegra,
  regras: RegrasDocumento = REGRAS_PADRAO,
): string[] {
  const faltas = validarClienteEtapas(c, regras);
  const comContrato = Boolean(
    c.contrato && typeof c.contrato === "object" && c.contrato["temDocumento"],
  );
  if (!comContrato) return faltas;
  if (c.tipoPessoa === "juridica" && c.cadastro === "completo" && !faltas[2]) {
    const rv = c.representante || {};
    const rc: ResponsavelRegra = {
      ...rv,
      cargo: nomeDoCargo(rv.cargoEmpresa) ? rv.cargoEmpresa : "",
    };
    faltas[2] = validarResponsaveis(
      { responsaveis: [lerResponsavel(rc)] },
      regras,
    )
      .split("responsável 1")
      .join("assinante");
  }
  if (c.tipoPessoa !== "juridica" && !faltas[0]) {
    const pf: ResponsavelRegra = {
      nome: c.nome,
      cpf: c.cpf,
      rg: c["rg"] as Txt,
      rgOrgao: c["rgOrgao"] as Txt,
      genero: c["genero"] as Txt,
      nacionalidadePais: c["nacionalidadePais"] as Txt,
      nacionalidade: c["nacionalidade"] as Txt,
      estadoCivil: c["estadoCivil"] as Txt,
      profissao: c["profissao"] as Txt,
      whatsapp: c.whatsapp,
      email: c.email,
      endereco: c.endereco,
      nascimento: c.nascimento,
      representacao: c["representacao"] as ResponsavelRegra["representacao"],
    };
    faltas[0] = validarResponsaveis(
      { responsaveis: [lerResponsavel(pf)] },
      regras,
    )
      .split("do responsável 1")
      .join("do cliente");
  }
  return faltas;
}
export const conferirCliente = (c: ClienteRegra, regras?: RegrasDocumento) =>
  conferirClienteEtapas(c, regras).find(Boolean) || "";

/** Outro cliente, como a regra de aviso precisa dele (o servidor pode montar só com estes campos). */
export type ClienteParaAviso = {
  id?: Txt;
  tipoPessoa?: Txt;
  nome?: Txt;
  whatsapp?: Txt;
};
export const AVISO_NOME_WHATSAPP =
  "Já existe um cliente com este nome e WhatsApp.";
/**
 * Avisos que NÃO impedem salvar (P-71, 9): na PF simples, outro cliente PF com o mesmo nome (sem acento, sem
 * maiúsculas) e o mesmo WhatsApp (só dígitos). O próprio registro não conta. Era impedimento no JS (dominio.js:907).
 */
export function avisosCliente(
  c: ClienteRegra,
  { clientes = [] }: { clientes?: readonly ClienteParaAviso[] } = {},
): string[] {
  if (c.tipoPessoa === "juridica" || c.cadastro === "completo") return [];
  const nome = semAcento(c.nome);
  const fone = digitos(c.whatsapp);
  if (!nome || !fone) return [];
  const repetido = clientes.some(
    (x) =>
      x.id !== c.id &&
      x.tipoPessoa !== "juridica" &&
      semAcento(x.nome) === nome &&
      digitos(x.whatsapp) === fone,
  );
  return repetido ? [AVISO_NOME_WHATSAPP] : [];
}

/**
 * Gravação por cima do registro guardado (dist/compras/clientes.js :484-486): os campos do tipo e da modalidade em uso
 * substituem os guardados; os outros ficam. Trocar de tipo ou modalidade acrescenta um item ao histórico.
 * P-71 (15): campo ausente na gravação nova não apaga o guardado — a data de nascimento antiga nunca se perde quando o
 * aniversário muda (no JS, `nascimento: undefined` a apagava).
 */
export function mesclarCliente(
  anterior: ClienteRegra,
  novo: ClienteRegra,
  agora: string,
): ClienteRegra {
  const definidos = Object.fromEntries(
    Object.entries(novo).filter(([, v]) => v !== undefined),
  ) as ClienteRegra;
  const mudouTipo =
    (novo.cadastro !== undefined && anterior.cadastro !== novo.cadastro) ||
    (novo.tipoPessoa !== undefined && anterior.tipoPessoa !== novo.tipoPessoa);
  const historico = Array.isArray(anterior.historico)
    ? (anterior.historico as unknown[])
    : [];
  return {
    ...anterior,
    ...definidos,
    ...(mudouTipo
      ? {
          historico: [
            ...historico,
            {
              em: agora,
              de: (anterior.tipoPessoa || "") + "/" + (anterior.cadastro || ""),
              para:
                (novo.tipoPessoa ?? anterior.tipoPessoa ?? "") +
                "/" +
                (novo.cadastro ?? anterior.cadastro ?? ""),
            },
          ],
        }
      : {}),
    atualizadoEm: agora,
  };
}

/* ---------- Dados pessoais (Rodrigo, 13/12/2026) ---------- */
// "Quem tem acesso a cadastra, e depois o acesso à informação só com o administrador autorizando." Sem a permissão
// clientes_dados_pessoais, a API devolve o cliente SEM estes campos e com a lista `ocultos` (nunca máscara parcial: os últimos
// dígitos com o nome já identificam a pessoa, e uma máscara que volta na gravação viraria valor salvo).
// Na pessoa física: CPF, WhatsApp, e-mail, aniversário, os dados pessoais completos, o endereço e o financeiro antigo.
// Na pessoa jurídica: razão social (a de MEI é o nome e o CPF da pessoa), WhatsApp, e-mail, o responsável financeiro e quem assina.
// Ficam abertos: tipo, modalidade, situação, nome da PF, CNPJ, nome fantasia, regime, endereço da PJ e o contrato.
export const CAMPOS_PESSOAIS_CLIENTE = [
  "cpf",
  "whatsapp",
  "email",
  "aniversario",
  "rg",
  "rgOrgao",
  "genero",
  "nacionalidadePais",
  "nacionalidade",
  "estadoCivil",
  "profissao",
  "nascimento",
  "representacao",
  "financeiro",
  "razaoSocial",
  "contatoNome",
  "contatoAniversario",
  "representante",
] as const;
export type CampoPessoalCliente =
  (typeof CAMPOS_PESSOAIS_CLIENTE)[number] | "endereco";

/** Os campos pessoais deste cliente (o endereço só conta na pessoa física; o da PJ é aberto). */
export const camposPessoaisDe = (c: {
  tipoPessoa?: Txt;
}): readonly CampoPessoalCliente[] =>
  c.tipoPessoa === "juridica"
    ? CAMPOS_PESSOAIS_CLIENTE
    : [...CAMPOS_PESSOAIS_CLIENTE, "endereco"];

const temValor = (v: unknown) => v !== undefined && v !== null && v !== "";

/** Tira os dados pessoais e diz quais existiam (para a tela mostrar "oculto" só onde há dado). */
export function ocultarDadosPessoais<
  T extends { tipoPessoa?: Txt; [chave: string]: unknown },
>(c: T): { cliente: T; ocultos: CampoPessoalCliente[] } {
  const cliente = { ...c } as Record<string, unknown>;
  const ocultos: CampoPessoalCliente[] = [];
  for (const campo of camposPessoaisDe(c)) {
    if (temValor(cliente[campo])) ocultos.push(campo);
    delete cliente[campo];
  }
  return { cliente: cliente as T, ocultos };
}

/** Campos pessoais que vieram numa gravação (mesmo vazios: apagar também é mexer no dado). */
export const camposPessoaisEnviados = (c: {
  tipoPessoa?: Txt;
  [chave: string]: unknown;
}): CampoPessoalCliente[] =>
  camposPessoaisDe(c).filter((campo) => c[campo] !== undefined);

/**
 * Quem cadastra sem a permissão grava o cliente sem os dados pessoais (não os vê): o servidor devolve ao registro os que já
 * estavam guardados. Os do tipo de pessoa antigo também voltam (trocar de tipo não apaga nada, como em mesclarCliente).
 */
export function devolverDadosPessoais<T extends { [chave: string]: unknown }>(
  novo: T,
  guardado: { [chave: string]: unknown },
): T {
  const saida = { ...novo } as Record<string, unknown>;
  for (const campo of [...CAMPOS_PESSOAIS_CLIENTE, "endereco"]) {
    if (saida[campo] === undefined && guardado[campo] !== undefined)
      saida[campo] = guardado[campo];
  }
  return saida as T;
}

/** Nome da lista sem dado pessoal: a pessoa física pelo nome; a jurídica pelo nome fantasia ou, sem ele, pelo CNPJ. */
export const nomeDeExibicao = (c: ClienteRegra): string =>
  (c.tipoPessoa === "juridica"
    ? cheio(c.nomeFantasia) || cheio(c.cnpj) || "Empresa sem nome fantasia"
    : cheio(c.nome) || "Cliente sem nome"
  ).slice(0, 160);

/* ---------- Contrato da API (/api/clientes) ---------- */
export const PERMISSAO_VER_CLIENTES = [
  "clientes_visualizar",
  "clientes_cadastrar",
] as const;
export const PERMISSAO_CADASTRAR_CLIENTES = "clientes_cadastrar" as const;
export const PERMISSAO_DADOS_PESSOAIS_CLIENTES =
  "clientes_dados_pessoais" as const;

/** Edição: a versão que a tela leu (outra pessoa gravou antes → 409, a tela relê). */
export const clienteEdicaoSchema = z.strictObject({
  versao: z.number().int().min(1),
  cliente: clienteRegistroSchema,
});
export type ClienteEdicao = z.infer<typeof clienteEdicaoSchema>;

/** Lote da cópia do aparelho (P-71, 6 e 11): os registros vão como estão no aparelho; o servidor confere um a um. */
export const LOTE_TRANSFERENCIA_CLIENTES = 100;
export const transferenciaClientesSchema = z.strictObject({
  esperados: z.number().int().min(0).max(100_000),
  clientes: z.array(z.unknown()).max(LOTE_TRANSFERENCIA_CLIENTES),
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
  temContrato: boolean;
  recebido: boolean;
  versao: number;
};
export type ClientesLista = {
  clientes: ClienteLinhaLista[];
  podeCadastrar: boolean;
  podeVerDadosPessoais: boolean;
};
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
