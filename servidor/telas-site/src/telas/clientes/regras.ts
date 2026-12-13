import {
  aniversarioCliente,
  CARGOS_REPRESENTANTE,
  CLIENTE_MENSAL,
  FORMAS_PAGAMENTO_CONTRATO,
  nomeCliente,
  REAJUSTES_CONTRATO,
  REGIMES_TRIBUTARIOS,
  TIPOS_PESSOA_CLIENTE,
  type ClienteRegra,
} from "@cicluz/shared/clientes-regras.ts";
// Só o tipo (sem o Zod no pacote do site).
import type { ClienteLinhaLista } from "@cicluz/shared/clientes.ts";

// VND - Clientes: as regras puras da tela (antes dentro de dist/compras/clientes.js). As regras de negócio (etapas, conferência, avisos,
// nome de exibição, listas) vêm de @cicluz/shared/clientes-regras.ts, a mesma fonte do servidor; aqui ficam só a montagem da lista, dos
// campos ocultos, da revisão e do registro lido do formulário, iguais às da tela antiga.

export type Cliente = ClienteRegra & {
  id?: string | undefined;
  situacao?: string;
  versao?: number;
  doServidor?: boolean;
  statusCadastro?: string;
  contrato?: Contrato;
  [chave: string]: unknown;
};
export type Contrato = Record<string, unknown> & {
  temDocumento?: boolean;
  clienteMensal?: boolean;
  valorCentavos?: number;
  formaPagamento?: string;
  inicio?: string;
  fim?: string;
  reajuste?: string;
  modeloNome?: string;
  rescisao?: string;
  atividadesIncluidas?: unknown[];
  atividadesExcluidas?: unknown[];
  objeto?: Record<string, string[] | undefined>;
};
type Lista = readonly (readonly [string, string])[];
export const nomeDe = (lista: Lista, id: unknown) => lista.find(([x]) => x === id)?.[1] ?? "";
export const rotuloModalidade = (c: Cliente) => nomeDe(TIPOS_PESSOA_CLIENTE, c.tipoPessoa);

/** Desenho (só o path) do ícone da pessoa física e da jurídica nas linhas da lista. */
export const ICONE_PF = '<path d="M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM4 21a8 8 0 0 1 16 0"/>';
export const ICONE_PJ = '<path d="M4 21V5h10v16M14 9h6v12M8 9h2M8 13h2M8 17h2"/>';

/**
 * Modelos de link de cadastro: o modelo vem do link, quem preenche não escolhe. O "Enviar" oferece só dois (18/11/2026, Rodrigo): PF (página
 * única) e PJ (em etapas); os outros dois continuam para um link antigo ainda abrir o formulário dele (dist/compras/convite-link.js).
 */
export const MODELOS_LINK = [
  { id: "pf-simples", titulo: "Pessoa Física — Simples", modelo: { tipoPessoa: "fisica", cadastro: "simples" } },
  { id: "pf-completo", titulo: "Pessoa Física — Completo", modelo: { tipoPessoa: "fisica", cadastro: "completo" } },
  { id: "pj-simples", titulo: "Pessoa Jurídica — Simples", modelo: { tipoPessoa: "juridica", cadastro: "simples" } },
  { id: "pj-completo", titulo: "Pessoa Jurídica — Completo", modelo: { tipoPessoa: "juridica", cadastro: "completo" } },
] as const;
export type Modelo = { tipoPessoa: string; cadastro: string };

/** Linha da lista do servidor no formato que a tela usa (nome da PJ no nome fantasia; nunca a razão social). */
export const daLista = (x: ClienteLinhaLista): Cliente => ({
  id: x.id,
  tipoPessoa: x.tipoPessoa,
  cadastro: x.cadastro,
  situacao: x.situacao,
  versao: x.versao,
  doServidor: true,
  ...(x.tipoPessoa === "juridica" ? { nomeFantasia: x.nome } : { nome: x.nome }),
  whatsapp: x.whatsappOculto ? "Oculto" : x.whatsapp || "",
  email: x.emailOculto ? "Oculto" : x.email || "",
  ...(x.recebido ? { statusCadastro: "recebido" } : {}),
});

export const OCULTO = "Oculto (só com autorização do administrador)";
/** Para a visualização: os campos que o servidor não mandou aparecem como "Oculto" (nada disso volta ao servidor). */
export function comOcultos(c: Cliente, ocultos: readonly string[] | undefined): Cliente {
  const x: Cliente = { ...c };
  (ocultos || []).forEach((k) => {
    if (k === "endereco") x.endereco = { logradouro: OCULTO };
    else if (k === "representante") x["representante"] = { nome: OCULTO };
    else if (k !== "representacao" && k !== "financeiro") x[k] = OCULTO;
  });
  return x;
}

/** Sem acento e em minúsculas (U.dobrar do site). */
export const dobrar = (s: unknown) =>
  String(s || "")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLocaleLowerCase("pt-BR");
/** A lista na tela: o que bate com a busca; os ativos primeiro e, em cada grupo, por nome. */
export function listaDaTela(todos: readonly Cliente[], busca: string): Cliente[] {
  const termo = dobrar(busca);
  return todos
    .filter((c) =>
      dobrar(
        [nomeCliente(c), c.nome, c.razaoSocial, c.nomeFantasia, c.cpf, c.cnpj, c.whatsapp, c.email].join(" "),
      ).includes(termo),
    )
    .sort(
      (a, b) =>
        (a.situacao === b.situacao ? 0 : a.situacao === "inativo" ? 1 : -1) ||
        nomeCliente(a).localeCompare(nomeCliente(b), "pt-BR"),
    );
}

/* ---------------------------------------------------------------- Revisão e visualização ---------------------------------------------------------------- */

/** O que a revisão pede ao site para escrever (datas, dinheiro, aniversário, as partes do contrato e as listas de Dados da Empresa). */
export type Formatos = {
  data(iso: string): string;
  moeda(reais: number): string;
  aniversario(v: unknown): string;
  contratada(c: Cliente): string;
  enderecoTexto(e: unknown): string;
  CARGOS_EMPRESA: Lista;
  ESTADOS_CIVIS: Lista;
};
export type Secao = [string, [string, string][]];
type Linha = [string, unknown];

/** Resumo do contrato em blocos do cliente (o cliente é o contratante; a sua empresa, a contratada). */
function linhasContrato(c: Cliente, f: Formatos): Linha[] {
  const k = c.contrato || {};
  if (!k.temDocumento) return [];
  const n = (lista: unknown[] | undefined) =>
    lista && lista.length ? lista.length + (lista.length === 1 ? " item" : " itens") : "";
  const o = k.objeto || {};
  const grupos: [unknown[] | undefined, string, string][] = [
    [[...(o["produtoGrupoIds"] || []), ...(o["produtoIds"] || [])], "produto ou grupo", "produtos ou grupos"],
    [o["despesaIds"], "despesa", "despesas"],
    [
      [...(o["patrimonioGrupoIds"] || []), ...(o["patrimonioIds"] || [])],
      "patrimônio ou grupo",
      "patrimônios ou grupos",
    ],
  ];
  const itensObjeto = grupos
    .filter(([l]) => l && l.length)
    .map(([l, um, varios]) => l!.length + " " + (l!.length === 1 ? um : varios))
    .join(", ");
  return [
    ["Tem contrato", "Sim"],
    ["Empresa contratada", f.contratada(c)],
    ["Objeto do contrato", itensObjeto],
    ["Valor", Number.isInteger(k.valorCentavos) ? f.moeda(k.valorCentavos! / 100) : ""],
    ["Forma de pagamento", nomeDe(FORMAS_PAGAMENTO_CONTRATO, k.formaPagamento)],
    ["Início da vigência", k.inicio ? f.data(k.inicio) : ""],
    ["Término da vigência", k.fim ? f.data(k.fim) : ""],
    ["Reajuste", nomeDe(REAJUSTES_CONTRATO, k.reajuste)],
    ["O que está incluso", n(k.atividadesIncluidas)],
    ["O que não está incluso", n(k.atividadesExcluidas)],
    ["Condições de rescisão", k.rescisao ? "Preenchidas" : ""],
    ["Tipo de contrato", k.modeloNome],
  ];
}
type Pessoa = Record<string, unknown> & {
  representacao?: { precisa?: boolean; representantes?: { nome?: string }[] };
};
const representantes = (p: Pessoa) =>
  p.representacao && p.representacao.precisa
    ? (p.representacao.representantes || [])
        .map((x) => x.nome)
        .filter(Boolean)
        .join("; ")
    : "";
const doisCampos = (a: unknown, b: unknown) => [a, b].filter(Boolean).join(" · ");

/** Linhas do responsável legal da pessoa jurídica: o cadastro curto ou, com contrato, o completo (os dados que o contrato pede). */
function linhasLegal(c: Cliente, f: Formatos): Linha[] {
  const r = (c["representante"] || {}) as Pessoa;
  const tem = Boolean(c.contrato && c.contrato.temDocumento);
  const base: Linha[] = [
    ["Terá contrato", tem ? "Sim" : "Não"],
    ["Nome", r["nome"]],
    ["WhatsApp", r["whatsapp"]],
    ["E-mail", r["email"]],
    ["Aniversário", f.aniversario(r["aniversario"])],
  ];
  if (!tem) return [...base, ["Cargo", nomeDe(CARGOS_REPRESENTANTE, r["cargo"])]];
  return [
    ...base,
    ["Cargo na empresa", nomeDe(f.CARGOS_EMPRESA, r["cargoEmpresa"])],
    ["CPF", r["cpf"]],
    ["RG", doisCampos(r["rg"], r["rgOrgao"])],
    ["Nacionalidade", r["nacionalidade"]],
    ["Estado civil", nomeDe(f.ESTADOS_CIVIS, r["estadoCivil"])],
    ["Profissão", r["profissao"]],
    ["Endereço", f.enderecoTexto(r["endereco"])],
    ["Representante legal dele", representantes(r)],
  ];
}

/** Seções [título, [[rótulo, valor]]] do que está cadastrado, só com o que foi preenchido (visualização e revisão). */
export function secoesCliente(c: Cliente, f: Formatos): Secao[] {
  const pj = c.tipoPessoa === "juridica";
  const completo = c.cadastro === "completo";
  const e = (c.endereco || {}) as Record<string, unknown>;
  const situacao: Linha = ["Situação", c.situacao === "inativo" ? "Inativo" : "Ativo"];
  const enderecoLinhas: Linha[] = [
    ["CEP", e["cep"]],
    ["Rua / logradouro", e["logradouro"]],
    ["Número", e["numero"]],
    ["Complemento", e["complemento"]],
    ["Bairro", e["bairro"]],
    ["Cidade", e["cidade"]],
    ["UF", e["uf"]],
  ];
  const aniversario = f.aniversario(aniversarioCliente(c));
  let secoes: [string, Linha[]][];
  if (!pj && !completo)
    secoes = [
      [
        "Dados do cliente",
        [
          ["Nome", c.nome],
          ["WhatsApp", c.whatsapp],
          ["E-mail", c.email],
          ["Data de aniversário", aniversario],
          situacao,
        ],
      ],
      ["Endereço", enderecoLinhas],
    ];
  else if (!pj)
    secoes = [
      [
        "Dados pessoais",
        [
          ["Nome completo", c.nome],
          ["CPF", c.cpf],
          ["WhatsApp", c.whatsapp],
          ["E-mail", c.email],
          ["Data de aniversário", aniversario],
          situacao,
        ],
      ],
      ["Endereço", enderecoLinhas],
      ["Informações complementares", [["Sorteio", "Em definição"]]],
    ];
  else if (!completo)
    secoes = [
      [
        "Dados da empresa",
        [
          ["CNPJ", c.cnpj],
          ["Razão Social", c.razaoSocial],
          ["Nome Fantasia", c.nomeFantasia],
          ["WhatsApp", c.whatsapp],
          ["E-mail", c.email],
        ],
      ],
      ["Endereço", enderecoLinhas],
    ];
  else {
    const fin = (c["financeiro"] || null) as Pessoa | null;
    const mensal = Boolean(c.contrato && c.contrato.clienteMensal);
    secoes = [
      [
        "Dados cadastrais",
        [
          ["CNPJ", c.cnpj],
          ["Razão Social", c.razaoSocial],
          ["Nome Fantasia", c.nomeFantasia],
          ["Regime tributário", nomeDe(REGIMES_TRIBUTARIOS, c["regimeTributario"])],
          situacao,
        ],
      ],
      ["Endereço", enderecoLinhas],
      [
        "Dados do responsável financeiro",
        [
          ["Nome", c["contatoNome"]],
          ["WhatsApp", c.whatsapp],
          ["E-mail (financeiro e/ou fiscal)", c.email],
          ["Aniversário", f.aniversario(c["contatoAniversario"])],
          ["Cargo na empresa", "Financeiro"],
        ],
      ],
      // Cadastro anterior a 17/11/2026 com um financeiro diferente do contato: continua à vista, para não sumir.
      ...(fin && fin["mesmo"] === false && (fin["nome"] || fin["whatsapp"] || fin["email"])
        ? [
            [
              "Financeiro (cadastro anterior)",
              [
                ["Nome", fin["nome"]],
                ["WhatsApp", fin["whatsapp"]],
                ["E-mail", fin["email"]],
              ],
            ] as [string, Linha[]],
          ]
        : []),
      [
        "Informações de cobrança",
        [
          ["Cliente mensal", mensal ? "Sim" : "Não"],
          ...(mensal
            ? ([
                ["Fechamento", "Do dia 1º ao último dia do mês"],
                ["Forma de pagamento", "Boleto"],
                ["Vencimento", "Todo dia " + CLIENTE_MENSAL.vencimentoDia],
              ] as Linha[])
            : []),
        ],
      ],
      ["Quem assina pela empresa", linhasLegal(c, f)],
      ["Contrato", linhasContrato(c, f)],
    ];
  }
  // Pessoa física com contrato: os dados completos (os que o contrato pede) e o resumo do contrato.
  if (!pj && c.contrato && c.contrato.temDocumento)
    secoes = [
      [
        "Dados pessoais",
        [
          ["Nome completo", c.nome],
          ["CPF", c.cpf],
          ["RG", doisCampos(c["rg"], c["rgOrgao"])],
          ["Nacionalidade", c["nacionalidade"]],
          ["Estado civil", nomeDe(f.ESTADOS_CIVIS, c["estadoCivil"])],
          ["Profissão", c["profissao"]],
          ["WhatsApp", c.whatsapp],
          ["E-mail", c.email],
          ["Data de aniversário", aniversario],
          situacao,
          ["Terá contrato", "Sim"],
          ["Representante legal", representantes(c as Pessoa)],
        ],
      ],
      ["Endereço", enderecoLinhas],
      ["Contrato", linhasContrato(c, f)],
    ];
  return secoes
    .map(([t, l]) => [t, l.filter(([, v]) => v).map(([r, v]) => [r, String(v)] as [string, string])] as Secao)
    .filter(([, l]) => l.length);
}

/** De qual etapa vem cada bloco da revisão (o "Editar" do bloco leva até ela). */
export function etapaDoBloco(tipo: string, cadastro: string, contratoPF: boolean): Record<string, number> {
  const mapa: Record<string, number> = {
    "Dados cadastrais": 0,
    "Dados pessoais": 0,
    "Dados do cliente": 0,
    "Dados da empresa": 0,
    "Financeiro (cadastro anterior)": 1,
    Endereço: tipo === "juridica" || cadastro === "simples" ? 0 : 1,
    "Informações complementares": 2,
    "Dados do responsável financeiro": 1,
    "Informações de cobrança": 1,
    "Quem assina pela empresa": 2,
    Contrato: 3,
  };
  if (contratoPF) Object.assign(mapa, { Endereço: 0, Contrato: 1 });
  return mapa;
}

/* ---------------------------------------------------------------- Registro lido do formulário ---------------------------------------------------------------- */

/** Dados completos de quem assina (ou do cliente PF com contrato) que o bloco de Dados da Empresa guarda, além do nome e do contato. */
export const CHAVES_COMPLETO = [
  "cpf",
  "rg",
  "rgOrgao",
  "genero",
  "nacionalidadePais",
  "nacionalidade",
  "estadoCivil",
  "profissao",
  "endereco",
  "nascimento",
  "representacao",
] as const;
type Contato = { nome: string; whatsapp: string; email: string };

/**
 * Quem assina pela empresa. Sem contrato agora, o que já estava gravado do cadastro completo fica guardado como está; com contrato, o nome,
 * o contato, o cargo na empresa e os dados completos vêm do bloco completo. O aniversário é o da etapa anterior quando é "o mesmo".
 */
export function lerRepresentante(o: {
  guardado: Record<string, unknown>;
  basico: Contato & { mesmo: boolean };
  completo: (Record<string, unknown> & { cargo?: unknown }) | null;
  cargo: string;
  aniversario: string;
}) {
  const rv = o.guardado;
  const guardado = Object.fromEntries(
    ["cargoEmpresa", ...CHAVES_COMPLETO].filter((k) => rv[k] !== undefined).map((k) => [k, rv[k]]),
  );
  const comp = o.completo;
  return {
    ...guardado,
    ...o.basico,
    ...(comp
      ? {
          nome: comp["nome"],
          whatsapp: comp["whatsapp"],
          email: comp["email"],
          cargoEmpresa: comp.cargo,
          ...Object.fromEntries(CHAVES_COMPLETO.map((k) => [k, comp[k]])),
        }
      : {}),
    cargo: o.cargo,
    aniversario: o.aniversario,
  };
}

/** O contrato da PJ em etapas: cliente mensal manda na forma de pagamento e no vencimento (boleto, dia 10); deixou de ser mensal, o dia sai. */
export function lerContrato(guardado: Contrato, daEtapa: Record<string, unknown>, mensal: boolean): Contrato {
  return {
    ...guardado,
    ...daEtapa,
    tem: true,
    clienteMensal: mensal,
    ...(mensal
      ? {
          formaPagamento: CLIENTE_MENSAL.formaPagamento,
          vencimentoDia: CLIENTE_MENSAL.vencimentoDia,
          vencimentoData: "",
        }
      : guardado.clienteMensal
        ? { vencimentoDia: null }
        : {}),
  };
}

/** Os campos do formulário (texto como foi digitado; ler() tira os espaços das pontas). */
export type Campos = Record<
  | "nome"
  | "cpf"
  | "whatsapp"
  | "email"
  | "cnpj"
  | "razaoSocial"
  | "nomeFantasia"
  | "regimeTributario"
  | "cep"
  | "logradouro"
  | "numero"
  | "complemento"
  | "bairro"
  | "cidade"
  | "uf"
  | "contatoNome",
  string
>;

/** Data de nascimento antiga só continua quando o aniversário não mudou (P-71, 15: o servidor nunca a apaga). */
const nascimentoQueFica = (original: Cliente, aniversario: string) => {
  const n = original.nascimento;
  return n && String(n).slice(5) === aniversario ? n : undefined;
};

/**
 * Cadastro lido do formulário: só o tipo e a modalidade em uso (o resto do registro fica como está). Igual ao ler() da tela antiga.
 * contratoPF: a pessoa física com contrato (o bloco completo lido); pj: o que a PJ em etapas leu do financeiro, de quem assina e do contrato.
 */
export function lerCliente(o: {
  tipo: "fisica" | "juridica";
  cadastro: "simples" | "completo";
  externo: boolean;
  situacaoAtiva: boolean;
  preencherEndereco: boolean;
  original: Cliente | null;
  campos: Campos;
  aniversarioPF: string;
  contatoAniversario: string;
  contratoPF: {
    lido: Record<string, unknown> & { endereco?: unknown; nascimento?: string };
    contrato: Record<string, unknown>;
  } | null;
  pj: { financeiro: Record<string, unknown>; representante: Record<string, unknown>; contrato: Contrato } | null;
}): Cliente {
  const v = o.original || {};
  const t = (k: keyof Campos) => o.campos[k].trim();
  const base: Cliente = {
    tipoPessoa: o.tipo,
    cadastro: o.cadastro,
    ...(o.externo ? {} : { situacao: o.situacaoAtiva ? "ativo" : "inativo" }),
  };
  const endereco =
    o.cadastro === "simples" && !o.preencherEndereco
      ? o.original && o.original.endereco
        ? o.original.endereco
        : undefined
      : {
          cep: t("cep"),
          logradouro: t("logradouro"),
          numero: t("numero"),
          complemento: t("complemento"),
          bairro: t("bairro"),
          cidade: t("cidade"),
          uf: o.campos.uf,
        };
  const ct = (v.contrato || {}) as Contrato;
  if (o.contratoPF) {
    const p = o.contratoPF.lido;
    return {
      ...base,
      nome: p["nome"] as string,
      cpf: p["cpf"] as string,
      whatsapp: p["whatsapp"] as string,
      email: p["email"] as string,
      endereco: p.endereco as Cliente["endereco"],
      rg: p["rg"],
      rgOrgao: p["rgOrgao"],
      genero: p["genero"],
      nacionalidadePais: p["nacionalidadePais"],
      nacionalidade: p["nacionalidade"],
      estadoCivil: p["estadoCivil"],
      profissao: p["profissao"],
      representacao: p["representacao"],
      aniversario: o.aniversarioPF,
      nascimento: p.nascimento || nascimentoQueFica(v, o.aniversarioPF),
      contrato: { ...ct, ...o.contratoPF.contrato },
    };
  }
  // Pessoa física que tinha contrato e deixou de ter: só a resposta muda; o contrato preenchido fica guardado.
  if (o.tipo === "fisica" && ct.temDocumento && !o.externo) base.contrato = { ...ct, temDocumento: false };
  if (o.tipo === "fisica")
    return {
      ...base,
      nome: t("nome"),
      whatsapp: t("whatsapp"),
      email: t("email"),
      aniversario: o.aniversarioPF,
      nascimento: nascimentoQueFica(v, o.aniversarioPF),
      endereco: endereco as Cliente["endereco"],
      ...(o.cadastro === "completo" ? { cpf: t("cpf") } : {}),
    };
  if (o.cadastro === "simples")
    return {
      ...base,
      cnpj: t("cnpj"),
      razaoSocial: t("razaoSocial"),
      nomeFantasia: t("nomeFantasia"),
      whatsapp: t("whatsapp"),
      email: t("email"),
      endereco: endereco as Cliente["endereco"],
    };
  return {
    ...base,
    cnpj: t("cnpj"),
    razaoSocial: t("razaoSocial"),
    nomeFantasia: t("nomeFantasia"),
    regimeTributario: o.campos.regimeTributario,
    endereco: endereco as Cliente["endereco"],
    whatsapp: t("whatsapp"),
    email: t("email"),
    contatoNome: t("contatoNome"),
    contatoAniversario: o.contatoAniversario,
    financeiro: o.pj!.financeiro,
    representante: o.pj!.representante,
    contrato: o.pj!.contrato,
  };
}
