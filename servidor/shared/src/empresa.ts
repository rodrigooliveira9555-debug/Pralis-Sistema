import {
  CARGOS_EMPRESA,
  DOCUMENTOS_REPRESENTACAO,
  ESTADOS_CIVIS,
  MOTIVOS_REPRESENTACAO,
  REGIMES_TRIBUTARIOS,
  VINCULOS_REPRESENTANTE,
  lerResponsavel,
  validarResponsaveis,
} from "./clientes-regras.ts";
import { cnpjValido } from "./cpf-cnpj.ts";

// Configurações › Empresa › Dados da Empresa (pedido do Rodrigo, 17/11/2026; migração para React, 22/12/2026). Um cadastro só, o da
// própria empresa, com várias empresas: a primeira é a Matriz; as outras entram com o tipo de vínculo. Três etapas: Dados da empresa ·
// Quem assina pela empresa · Revisão. Eram as regras de dist/acessos/empresa.js, com as mesmas mensagens. As do assinante (responsável
// legal) já moravam em clientes-regras.ts (o mesmo bloco serve o cliente com contrato): ficam lá e são usadas daqui.
//
// Onde mora cada coisa (migration 0100): a empresa (vínculo, CNPJ, razão social, nome fantasia, regime, endereço) continua no documento do
// Compras (cicluz-compras-v1 › empresas), onde os contratos, a Produção e os locais leem. De cada assinante o documento guarda só id, cargo
// e nome; o resto (CPF, RG, WhatsApp, e-mail, nascimento, endereço, estado civil, profissão, representação) vai cifrado para a tabela
// empresa_responsaveis.

export {
  CARGOS_EMPRESA,
  DOCUMENTOS_REPRESENTACAO,
  ESTADOS_CIVIS,
  MOTIVOS_REPRESENTACAO,
  REGIMES_TRIBUTARIOS,
  VINCULOS_REPRESENTANTE,
};

/*
 * Vínculo com a Matriz (17/11/2026):
 *   Filial                  → mesmo CNPJ raiz da matriz (muda o final, /0002…); é a mesma pessoa jurídica.
 *   Empresa do mesmo grupo  → outro CNPJ, com os mesmos donos.
 *   Franquia                → outro dono, que usa a marca por contrato.
 *   Loja parceira           → empresa independente que trabalha junto.
 *   Associado               → empresa independente ligada por associação ou rede.
 */
export const VINCULOS = [
  ["matriz", "Matriz"],
  ["filial", "Filial"],
  ["grupo", "Empresa do mesmo grupo"],
  ["franquia", "Franquia"],
  ["parceira", "Loja parceira"],
  ["associado", "Associado"],
] as const;
export const ETAPAS = [
  "Dados da empresa",
  "Quem assina pela empresa",
  "Revisão dos dados",
] as const;
export const UFS = [
  "AC",
  "AL",
  "AP",
  "AM",
  "BA",
  "CE",
  "DF",
  "ES",
  "GO",
  "MA",
  "MT",
  "MS",
  "MG",
  "PA",
  "PB",
  "PR",
  "PE",
  "PI",
  "RJ",
  "RN",
  "RS",
  "RO",
  "RR",
  "SC",
  "SP",
  "SE",
  "TO",
] as const;
/** O motivo sugere o vínculo de quem representa. */
export const VINCULO_SUGERIDO: Readonly<Record<string, string>> = {
  interditado: "curador",
  espolio: "inventariante",
};

export type Endereco = {
  cep: string;
  logradouro: string;
  numero: string;
  complemento: string;
  bairro: string;
  cidade: string;
  uf: string;
};
export type Representante = {
  id: string;
  vinculo: string;
  nome: string;
  cpf: string;
  rg: string;
  rgOrgao: string;
  genero: string;
  nacionalidadePais: string;
  nacionalidade: string;
  estadoCivil: string;
  profissao: string;
  whatsapp: string;
  email: string;
  endereco: Endereco;
  documento: string;
  processo: string;
  validade: string;
};
export type Representacao = {
  precisa: boolean;
  motivo: string;
  representantes: Representante[];
};
export type Responsavel = {
  id: string;
  cargo: string;
  nome: string;
  cpf: string;
  rg: string;
  rgOrgao: string;
  genero: string;
  nacionalidadePais: string;
  nacionalidade: string;
  estadoCivil: string;
  profissao: string;
  whatsapp: string;
  email: string;
  nascimento: string;
  endereco: Endereco;
  representacao: Representacao;
};
export type Situacao = "ativo" | "inativo";
/** Uma empresa como a tela trabalha (com os assinantes completos). */
export type EmpresaCadastro = {
  id: string;
  vinculo: string;
  situacao: Situacao;
  cnpj: string;
  razaoSocial: string;
  nomeFantasia: string;
  regimeTributario: string;
  endereco: Endereco;
  responsaveisDaMatriz: boolean;
  responsaveis: Responsavel[];
  atualizadoEm?: string;
};
/** O que a API devolve: cada assinante vem sem os dados pessoais quando quem pergunta não pode vê-los. */
export type EmpresasResposta = {
  empresas: EmpresaCadastro[];
  podeEditar: boolean;
  podeVerDadosPessoais: boolean;
  /** A cópia dos dados pessoais para o servidor ficou para depois (sem a chave): os dados continuam no documento, como antes. */
  copiaPendente: boolean;
  /** Há dados pessoais cifrados, mas o servidor está sem a chave: não dá para abrir nem gravar. */
  semChave: boolean;
};

const cheio = (v: unknown) => String(v ?? "").trim();
const digitos = (v: unknown) => String(v ?? "").replace(/\D/g, "");
const nomeEm = (lista: readonly (readonly [string, string])[], id: unknown) =>
  (lista.find(([x]) => x === id) || [])[1] || "";
export const nomeDoVinculo = (id: unknown) => nomeEm(VINCULOS, id);
export const nomeDoCargo = (id: unknown) => nomeEm(CARGOS_EMPRESA, id);
export const nomeDe = nomeEm;
export const tituloDoResponsavel = (cargo: unknown) =>
  "Assinante da empresa" +
  (nomeDoCargo(cargo) ? " — " + nomeDoCargo(cargo) : "");
export const nomeDaEmpresa = (x: {
  nomeFantasia?: string;
  razaoSocial?: string;
}) => x.nomeFantasia || x.razaoSocial || "Empresa sem nome";
/** "no contrato: representado por…" / "assistido por…" (entre 16 e 18 anos). */
export const formaDaRepresentacao = (motivo: unknown) =>
  motivo === "menor-16-18" ? "assistido por" : "representado por";

/** Idade em anos completos numa data 'AAAA-MM-DD', no dia hojeIso ('AAAA-MM-DD'); null quando a data não serve. */
export function idadeEm(iso: unknown, hojeIso: string): number | null {
  const p = String(iso || "")
    .split("-")
    .map(Number);
  const h = hojeIso.split("-").map(Number);
  if (p.length !== 3 || !p[0] || !p[1] || !p[2] || h.length !== 3) return null;
  let anos = h[0]! - p[0];
  if (h[1]! < p[1] || (h[1] === p[1] && h[2]! < p[2])) anos--;
  return anos;
}

export const enderecoVazio = (): Endereco => ({
  cep: "",
  logradouro: "",
  numero: "",
  complemento: "",
  bairro: "",
  cidade: "",
  uf: "",
});
const enderecoDe = (e: unknown): Endereco => {
  const x = (e && typeof e === "object" ? e : {}) as Record<string, unknown>;
  const v = enderecoVazio();
  return Object.fromEntries(
    Object.keys(v).map((k) => [
      k,
      typeof x[k] === "string" ? (x[k] as string) : "",
    ]),
  ) as Endereco;
};
const texto = (x: Record<string, unknown>, k: string) =>
  typeof x[k] === "string" ? (x[k] as string) : "";
export const representanteVazio = (id: string, motivo = ""): Representante => ({
  id,
  vinculo: VINCULO_SUGERIDO[motivo] || "",
  nome: "",
  cpf: "",
  rg: "",
  rgOrgao: "",
  genero: "",
  nacionalidadePais: "",
  nacionalidade: "",
  estadoCivil: "",
  profissao: "",
  whatsapp: "",
  email: "",
  endereco: enderecoVazio(),
  documento: "",
  processo: "",
  validade: "",
});
export const responsavelVazio = (id: string): Responsavel => ({
  id,
  cargo: "",
  nome: "",
  cpf: "",
  rg: "",
  rgOrgao: "",
  genero: "",
  nacionalidadePais: "",
  nacionalidade: "",
  estadoCivil: "",
  profissao: "",
  whatsapp: "",
  email: "",
  nascimento: "",
  endereco: enderecoVazio(),
  representacao: { precisa: false, motivo: "", representantes: [] },
});

let sequencia = 0;
/** Id novo no formato do site antigo ("resp-…", "rep-…", "emp-…"). */
export const novoId = (prefixo: string) =>
  `${prefixo}-${Date.now().toString(36)}-${(++sequencia).toString(36)}${Math.random().toString(36).slice(2, 6)}`;

/** Gênero gravado de jeitos antigos ("nao-binario", "nao-informado") abre como "outros" (29/11/2026). */
const generoDe = (g: string) =>
  g === "nao-binario" || g === "nao-informado" ? "outros" : g;

function representanteDe(p: unknown, motivo: string): Representante {
  const x = (p && typeof p === "object" ? p : {}) as Record<string, unknown>;
  const base = representanteVazio(texto(x, "id") || novoId("rep"), motivo);
  const campos = Object.keys(base).filter(
    (k) => k !== "endereco" && k !== "id",
  ) as (keyof Representante)[];
  const r = { ...base } as Record<string, unknown>;
  for (const k of campos) if (typeof x[k] === "string") r[k] = x[k];
  r["genero"] = generoDe(String(r["genero"]));
  r["endereco"] = enderecoDe(x["endereco"]);
  return r as Representante;
}
/** Um assinante gravado, completo (o dado antigo, frouxo, ganha os campos que faltam; nada se perde do que veio). */
export function normalizarResponsavel(r: unknown): Responsavel {
  const x = (r && typeof r === "object" ? r : {}) as Record<string, unknown>;
  const base = responsavelVazio(texto(x, "id") || novoId("resp"));
  const out = { ...base } as Record<string, unknown>;
  for (const k of Object.keys(base) as (keyof Responsavel)[]) {
    if (k === "endereco" || k === "representacao" || k === "id") continue;
    if (typeof x[k] === "string") out[k] = x[k];
  }
  out["cargo"] = nomeDoCargo(out["cargo"]) ? out["cargo"] : "";
  out["genero"] = generoDe(String(out["genero"]));
  out["endereco"] = enderecoDe(x["endereco"]);
  const rp = (
    x["representacao"] && typeof x["representacao"] === "object"
      ? x["representacao"]
      : {}
  ) as Record<string, unknown>;
  const motivo = nomeEm(MOTIVOS_REPRESENTACAO, rp["motivo"])
    ? String(rp["motivo"])
    : "";
  out["representacao"] = {
    precisa: Boolean(rp["precisa"]),
    motivo,
    representantes: (Array.isArray(rp["representantes"])
      ? rp["representantes"]
      : []
    ).map((p) => representanteDe(p, motivo)),
  };
  return out as Responsavel;
}
/** Responsáveis gravados; o primeiro formato (um responsável só, em "responsavel") vira o primeiro da lista. */
export function responsaveisDe(v: {
  responsaveis?: unknown;
  responsavel?: unknown;
}): Responsavel[] {
  const lista = Array.isArray(v.responsaveis)
    ? v.responsaveis
    : v.responsavel
      ? [v.responsavel]
      : [];
  return lista.map(normalizarResponsavel);
}

/** As empresas do documento do Compras; a ficha única de antes (dados.empresa) é lida como a Matriz. */
export function empresasDoDocumento(
  doc: Record<string, unknown> | null | undefined,
): Record<string, unknown>[] {
  const d = doc || {};
  if (Array.isArray(d["empresas"]))
    return (d["empresas"] as unknown[]).filter(
      (x): x is Record<string, unknown> => !!x && typeof x === "object",
    );
  const unica = d["empresa"] as Record<string, unknown> | undefined;
  return unica && typeof unica === "object" && cheio(unica["cnpj"])
    ? [{ id: "emp-matriz", vinculo: "matriz", ...unica }]
    : [];
}
/** Uma empresa do documento no formato da tela (os assinantes como vieram: o servidor completa com os dados da tabela). */
export function empresaDe(x: Record<string, unknown>): EmpresaCadastro {
  return {
    id: texto(x, "id"),
    vinculo: texto(x, "vinculo"),
    situacao: x["situacao"] === "inativo" ? "inativo" : "ativo",
    cnpj: texto(x, "cnpj"),
    razaoSocial: texto(x, "razaoSocial"),
    nomeFantasia: texto(x, "nomeFantasia"),
    regimeTributario: texto(x, "regimeTributario"),
    endereco: enderecoDe(x["endereco"]),
    responsaveisDaMatriz:
      x["vinculo"] !== "matriz" && Boolean(x["responsaveisDaMatriz"]),
    responsaveis: responsaveisDe(
      x as { responsaveis?: unknown; responsavel?: unknown },
    ),
    ...(typeof x["atualizadoEm"] === "string"
      ? { atualizadoEm: x["atualizadoEm"] as string }
      : {}),
  };
}
/** A Matriz primeiro; as outras na ordem do cadastro. */
export const ordenadas = <T extends { vinculo: string }>(
  lista: readonly T[],
): T[] => [
  ...lista.filter((x) => x.vinculo === "matriz"),
  ...lista.filter((x) => x.vinculo !== "matriz"),
];

/** Empresa e endereço obrigatórios, com o complemento (29/11/2026). '' quando em ordem. */
export function validarDadosDaEmpresa(
  x: Pick<
    EmpresaCadastro,
    | "vinculo"
    | "cnpj"
    | "razaoSocial"
    | "nomeFantasia"
    | "regimeTributario"
    | "endereco"
  >,
): string {
  const e = x.endereco || enderecoVazio();
  if (!nomeDoVinculo(x.vinculo)) return "Selecione o tipo de vínculo.";
  if (!cnpjValido(x.cnpj)) return "Informe um CNPJ válido (14 dígitos).";
  if (!cheio(x.razaoSocial)) return "Informe a razão social.";
  if (!cheio(x.nomeFantasia)) return "Informe o nome fantasia.";
  if (!REGIMES_TRIBUTARIOS.some(([id]) => id === x.regimeTributario))
    return "Selecione o regime tributário.";
  if (digitos(e.cep).length !== 8) return "Informe o CEP (8 dígitos).";
  if (!cheio(e.logradouro)) return "Informe a rua ou o logradouro.";
  if (!cheio(e.numero)) return "Informe o número do endereço.";
  if (!cheio(e.complemento)) return "Informe o complemento.";
  if (!cheio(e.bairro)) return "Informe o bairro.";
  if (!cheio(e.cidade)) return "Informe a cidade.";
  if (!e.uf) return "Selecione a UF.";
  return "";
}
/** Uma mensagem por etapa ('' quando em ordem): [empresa e endereço, responsáveis, revisão]. */
export const validarEmpresaEtapas = (x: EmpresaCadastro): string[] => [
  validarDadosDaEmpresa(x),
  validarResponsaveis(x),
  "",
];
export const validarEmpresa = (x: EmpresaCadastro) =>
  validarEmpresaEtapas(x).find(Boolean) || "";
/**
 * As mesmas etapas para quem NÃO vê os dados pessoais: de cada assinante, só o cargo e o nome. O que falta nos dados que a pessoa não
 * enxerga não a impede de gravar o resto (quem tem a liberação completa depois).
 */
export const validarEmpresaSemPessoais = (x: EmpresaCadastro): string[] => {
  const usa = x.vinculo === "matriz" || !x.responsaveisDaMatriz;
  const k = usa
    ? x.responsaveis.findIndex((r) => !cheio(r.nome) || !nomeDoCargo(r.cargo))
    : -1;
  return [
    validarDadosDaEmpresa(x),
    k < 0
      ? ""
      : cheio(x.responsaveis[k]!.nome)
        ? `Selecione o cargo do responsável ${k + 1}.`
        : `Informe o nome do responsável ${k + 1}.`,
    "",
  ];
};
/** Duas empresas com o mesmo CNPJ não entram. */
export const cnpjRepetido = (
  lista: readonly { id: string; cnpj: string }[],
  x: { id: string; cnpj: string },
) => lista.some((y) => y.id !== x.id && digitos(y.cnpj) === digitos(x.cnpj));

/** Bloco em branco não é gravado; com "os mesmos da Matriz", nenhum assinante é guardado nesta empresa. */
export function assinantesParaGravar(x: EmpresaCadastro): Responsavel[] {
  if (x.vinculo !== "matriz" && x.responsaveisDaMatriz) return [];
  return x.responsaveis
    .map((r) => ({ ...normalizarResponsavel(lerResponsavel(r)), id: r.id }))
    .filter((r) => r.nome || r.whatsapp || r.email || r.cargo || r.cpf || r.rg);
}

/** Os contratos que usam a empresa (contados pelo servidor): fornecedores no documento e clientes na tabela. */
export type UsoEmContratos = { fornecedores: number; clientes: number };
/**
 * O que impede excluir a empresa, ou '' (18/11/2026): a Matriz só sai depois das outras (as outras se apoiam nela); empresa usada em
 * contrato de fornecedor ou de cliente não sai (o vínculo é por id).
 */
export function impedimentoDeExcluir(
  x: { id: string; vinculo: string },
  lista: readonly { id: string }[],
  uso: UsoEmContratos,
): string {
  if (x.vinculo === "matriz" && lista.some((y) => y.id !== x.id))
    return "A Matriz só pode ser excluída depois das outras empresas. Exclua antes as outras, ou edite os dados da Matriz.";
  const nF = uso.fornecedores;
  const nC = uso.clientes;
  if (nF || nC)
    return (
      "Esta empresa está em " +
      [
        nF &&
          nF +
            (nF === 1 ? " contrato de fornecedor" : " contratos de fornecedor"),
        nC &&
          nC + (nC === 1 ? " contrato de cliente" : " contratos de cliente"),
      ]
        .filter(Boolean)
        .join(" e ") +
      ". Troque a empresa nesses contratos antes de excluir, ou deixe-a inativa."
    );
  return "";
}
/** Quantos contratos de fornecedor (documento do Compras) têm a empresa como contratante. */
export function contratosDeFornecedor(
  doc: Record<string, unknown> | null | undefined,
  empresaId: string,
): number {
  const lista = Array.isArray(doc?.["fornecedores"])
    ? (doc["fornecedores"] as {
        contrato?: { tem?: unknown; contratanteEmpresaId?: unknown };
      }[])
    : [];
  return lista.filter(
    (f) =>
      f &&
      f.contrato &&
      f.contrato.contratanteEmpresaId === empresaId &&
      f.contrato.tem,
  ).length;
}

/** "3 empresas cadastradas" e o resumo de cada linha da lista. */
export const contador = (n: number) =>
  n + (n === 1 ? " empresa cadastrada" : " empresas cadastradas");
export function detalheDaLinha(x: EmpresaCadastro): string {
  const quantos = x.responsaveisDaMatriz
    ? "assinantes da Matriz"
    : x.responsaveis.length +
      (x.responsaveis.length === 1 ? " assinante" : " assinantes");
  return [
    nomeDoVinculo(x.vinculo) || "Sem vínculo",
    x.cnpj,
    x.razaoSocial,
    quantos,
  ]
    .filter(Boolean)
    .join(" · ");
}

/* ---------- O que sai do documento e vai cifrado para a tabela ---------- */
/** Os campos pessoais do assinante (tudo menos id, cargo e nome). */
export type DadosPessoaisAssinante = Omit<Responsavel, "id" | "cargo" | "nome">;
/** Separa o assinante: o que fica aberto no documento ({ id, cargo, nome }) e o que vai cifrado. */
export function separar(r: Responsavel): {
  aberto: { id: string; cargo: string; nome: string };
  pessoais: DadosPessoaisAssinante;
} {
  const { id, cargo, nome, ...pessoais } = r;
  return { aberto: { id, cargo, nome }, pessoais };
}
export const juntar = (
  aberto: { id: string; cargo: string; nome: string },
  pessoais: Partial<DadosPessoaisAssinante> | null,
): Responsavel => normalizarResponsavel({ ...(pessoais || {}), ...aberto });
/** O assinante do documento ainda tem algum dado pessoal (falta copiar para a tabela). */
export function temDadoPessoal(r: unknown): boolean {
  const x = (r && typeof r === "object" ? r : {}) as Record<string, unknown>;
  const pessoais = Object.keys(responsavelVazio("x")).filter(
    (k) => !["id", "cargo", "nome", "endereco", "representacao"].includes(k),
  );
  if (pessoais.some((k) => cheio(x[k]))) return true;
  const e = (
    x["endereco"] && typeof x["endereco"] === "object" ? x["endereco"] : {}
  ) as Record<string, unknown>;
  if (Object.values(e).some((v) => cheio(v))) return true;
  const rp = x["representacao"] as
    { precisa?: unknown; representantes?: unknown[] } | undefined;
  return Boolean(
    rp &&
    (rp.precisa ||
      (Array.isArray(rp.representantes) && rp.representantes.length)),
  );
}
/** O assinante sem os dados pessoais (para quem não pode vê-los). */
export const semDadosPessoais = (r: Responsavel): Responsavel => ({
  ...responsavelVazio(r.id),
  cargo: r.cargo,
  nome: r.nome,
});
