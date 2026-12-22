import {
  CARGOS_REPRESENTANTE,
  FORMAS_PAGAMENTO_CONTRATO,
  LIMITES_CONTRATO,
  REAJUSTES_CONTRATO,
  RECORRENCIAS_CLIENTE,
  RECORRENCIAS_CONTRATO,
  REGIMES_TRIBUTARIOS,
  RENOVACOES_CONTRATO,
  TIPOS_CAMPO_ADICIONAL,
  aniversarioRuim,
  faltaNoEndereco,
  resumoTermino,
  temEndereco,
  validarAtividadesContrato,
  validarContratoDocumento,
  validarContratoFinanceiro,
  validarRecorrenciaPersonalizada,
  validarResponsaveis,
  type ResponsavelRegra
} from "./clientes-regras.ts";
import type { ContratoCliente } from "./clientes.ts";
import { moeda, type ContextoDoContrato } from "./contrato-documento.ts";
import { cnpjValido, cpfValido } from "./cpf-cnpj.ts";
import { enderecoVazio, normalizarResponsavel, type Endereco, type Responsavel } from "./empresa.ts";
import { formatarNomeSistema } from "./nome-sistema.ts";

// MER e DES - Fornecedores (15/11 a 11/12/2026, Rodrigo; migração para React, 22/12/2026; migration 0102). Um cadastro só, com duas entradas
// no menu. Era a parte dos fornecedores de dist/compras/dominio.js e cadastros.js, com as mesmas regras e mensagens. Só informa: nada aqui
// gera lançamento, cobrança ou pagamento.
//
// Onde mora cada dado: o documento do Compras (cicluz-compras-v1 › fornecedores) continua com o que as outras telas leem (nome, categoria,
// situação, vínculos, contrato, CNPJ e o endereço da empresa); os dados pessoais (CPF, razão social, que no MEI traz o CPF, WhatsApp, e-mail,
// contatos, quem assina, endereço da pessoa física) ficam cifrados na tabela fornecedores_pessoais (CLAUDE.md 7.5; P-107).
type Obj = Record<string, unknown>;
type Par = readonly [string, string];
const obj = (v: unknown): Obj => (v && typeof v === "object" && !Array.isArray(v) ? (v as Obj) : {});
const txt = (v: unknown) => (v == null ? "" : String(v));
const cheio = (v: unknown) => txt(v).trim();
const digitos = (v: unknown) => txt(v).replace(/\D/g, "");
const semAcento = (s: unknown) => txt(s).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
const chaveTexto = (t: unknown) => semAcento(t).replace(/\s+/g, " ");
const nomeDe = (lista: readonly Par[], id: unknown) => (lista.find(([x]) => x === id) || [])[1] || "";
const textos = (v: unknown): string[] => (Array.isArray(v) ? v.filter((x): x is string => typeof x === "string" && x !== "") : []);
const dataBR = (iso: unknown) => {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(txt(iso));
  return m ? `${m[3]}/${m[2]}/${m[1]!.slice(2)}` : "";
};
export const novoId = (prefixo: string) => prefixo + "-" + Math.random().toString(36).slice(2, 10) + Date.now().toString(36);

export const PERMISSAO_DADOS_PESSOAIS_FORNECEDORES = "fornecedores_dados_pessoais" as const;

/* ---------- Tipos ---------- */
export type Categoria = "produto" | "servico";
export type Contato = { mesmo: boolean; nome: string; whatsapp: string; email: string };
export type Prestador = { id: string; nome: string; whatsapp: string; email: string; aniversario: string; funcoes: string[] };
/** Quem assina: o cadastro curto (cargo na empresa) e, com contrato, o completo (o mesmo de Dados da Empresa; cargo dele em cargoEmpresa). */
export type Representante = Omit<Responsavel, "id"> & { mesmo: boolean; cargoEmpresa: string };
export type Atividade = { id: string; texto: string; ref?: string | undefined };
export type Contrato = ContratoCliente;
export type Fornecedor = {
  id: string;
  nome: string;
  categorias: string[];
  situacao: "ativo" | "inativo";
  tipoPessoa: "fisica" | "juridica";
  ramo: string;
  razaoSocial: string;
  documento: string;
  regimeTributario: string;
  endereco: Endereco;
  contatoNome: string;
  whatsapp: string;
  email: string;
  vendedorAniversario: string;
  gruposDespesaIds: string[];
  prestadores: Prestador[];
  financeiro: Contato;
  representante: Representante;
  contrato: Contrato;
};
export type FuncaoPrestador = { id: string; nome: string; ativa: boolean };
export type CampoAdicional = { id: string; rotulo: string; tipo: string; obrigatorio?: boolean | undefined };
export type ModeloContrato = {
  id: string;
  nome: string;
  descricao: string;
  clausulas: { titulo: string; texto: string }[];
  incluidas: Atividade[];
  excluidas: Atividade[];
  valorCentavos: number | null;
  recorrencia: string;
  vigenciaMeses: number | null;
  renovacao: string;
  camposAdicionais: CampoAdicional[];
  ativo: boolean;
  versao: number;
};

/* ---------- Categoria, contato e etapas ---------- */
export const CATEGORIAS_FORNECEDOR = [
  ["produto", "Produto"],
  ["servico", "Serviço"]
] as const;
type ComCategorias = { categorias?: unknown };
/** Produto OU Serviço (escolha única). Nenhuma, ou as duas de um cadastro antigo: '' (aparece em "Completar cadastro"). */
export const categoriaDe = (f: ComCategorias): Categoria | "" => {
  const c = CATEGORIAS_FORNECEDOR.filter(([id]) => Array.isArray(f.categorias) && f.categorias.includes(id));
  return c.length === 1 ? c[0]![0] : "";
};
export const nomeCategoria = (f: ComCategorias) => nomeDe(CATEGORIAS_FORNECEDOR, categoriaDe(f));
const ordemCategoria = (c: string) => (c === "produto" ? 0 : c === "servico" ? 1 : 2);
export const quemVende = (categorias: readonly string[]) => (categorias.length === 1 && categorias[0] === "servico" ? "prestador" : "vendedor");

/** As etapas da validação, na ordem de validarFornecedorEtapas (a Revisão não valida nada). */
export const PASSOS = ["dados", "contato", "financeiro", "assina", "vinculos", "contrato", "revisao"] as const;
export type Passo = (typeof PASSOS)[number];
/** As etapas do cadastro: a pessoa física não tem a do vendedor à parte; sem "Terá contrato?", a do Contrato não existe. */
export function passosDoFornecedor(f: Pick<Fornecedor, "tipoPessoa" | "categorias"> & { contrato: { tem?: boolean | undefined } }): { id: Passo; nome: string }[] {
  const pf = f.tipoPessoa === "fisica";
  const contato = quemVende(f.categorias) === "prestador" ? "Dados do prestador de serviço" : "Dados do vendedor";
  const nomes: Record<Passo, string> = {
    dados: pf ? contato : "Dados da empresa",
    contato,
    financeiro: "Dados do responsável financeiro",
    assina: pf ? "Quem assina" : "Quem assina pela empresa",
    vinculos: "Vínculos",
    contrato: "Contrato",
    revisao: "Revisão dos dados"
  };
  return PASSOS.filter((p) => (p !== "contato" || !pf) && (p !== "contrato" || f.contrato.tem)).map((id) => ({ id, nome: nomes[id] }));
}

/* ---------- Aniversário (dia e mês, sem ano: "MM-DD") ---------- */
export const MESES_ABREVIADOS = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"] as const;
/** Dado antigo continua legível: "AAAA-MM-DD" vira dia e mês; "AAAA-MM" mostra só o mês. */
export function aniversarioPartes(v: unknown): { dia: string; mes: string } {
  const t = txt(v);
  const m = /^(?:\d{4}-)?(\d{2})-(\d{2})$/.exec(t);
  if (m && !/^\d{4}-\d{2}$/.test(t)) return { mes: m[1]!, dia: m[2]! };
  const so = /^\d{4}-(\d{2})$/.exec(t);
  return { mes: so ? so[1]! : "", dia: "" };
}
export function aniversarioTexto(v: unknown): string {
  const p = aniversarioPartes(v);
  const mes = MESES_ABREVIADOS[Number(p.mes) - 1];
  return p.dia && mes ? p.dia + "/" + mes : "";
}

/* ---------- Do documento para o cadastro ---------- */
const contatoDe = (v: unknown): Contato => {
  const c = obj(v);
  return { mesmo: Boolean(c["mesmo"]), nome: txt(c["nome"]), whatsapp: txt(c["whatsapp"]), email: txt(c["email"]) };
};
function representanteDe(v: unknown): Representante {
  const r = obj(v);
  const { id: _id, cargo: _cargo, ...completo } = normalizarResponsavel({ ...r, id: "assinante", cargo: r["cargoEmpresa"] });
  void _id;
  void _cargo;
  return { ...completo, mesmo: Boolean(r["mesmo"]), cargo: txt(r["cargo"]), cargoEmpresa: txt(r["cargoEmpresa"]) };
}
/** O registro como o cadastro usa, com todos os campos. Os dados antigos continuam legíveis (contato único da categoria Serviço vira o Prestador 1). */
export function fornecedorDe(bruto: unknown): Fornecedor {
  const f = obj(bruto);
  const documento = cheio(f["documento"]);
  const aniversario =
    typeof f["vendedorAniversario"] === "string"
      ? f["vendedorAniversario"]
      : /^\d{4}-\d{2}-\d{2}$/.test(txt(f["vendedorNascimento"]))
        ? txt(f["vendedorNascimento"]).slice(5)
        : "";
  const contato = { nome: txt(f["contatoNome"]), whatsapp: txt(f["whatsapp"]), email: txt(f["email"]), aniversario };
  const guardados = (Array.isArray(f["prestadores"]) ? f["prestadores"] : []).map((p, i): Prestador => {
    const x = obj(p);
    const base = { id: cheio(x["id"]) || novoId("pr"), funcoes: textos(x["funcoes"]) };
    // O 1º prestador espelha o contato do fornecedor: é dele que a lista e a cotação leem.
    if (i === 0) return { ...base, ...contato };
    return { ...base, nome: txt(x["nome"]), whatsapp: txt(x["whatsapp"]), email: txt(x["email"]), aniversario: txt(x["aniversario"]) };
  });
  return {
    id: txt(f["id"]),
    nome: txt(f["nome"]),
    categorias: textos(f["categorias"]),
    situacao: f["situacao"] === "inativo" ? "inativo" : "ativo",
    // Cadastro antigo sem o tipo: documento de 11 dígitos é CPF.
    tipoPessoa: f["tipoPessoa"] === "fisica" || digitos(documento).length === 11 ? "fisica" : "juridica",
    ramo: txt(f["ramo"]),
    razaoSocial: txt(f["razaoSocial"]),
    documento,
    regimeTributario: txt(f["regimeTributario"]),
    endereco: { ...enderecoVazio(), ...Object.fromEntries(Object.entries(obj(f["endereco"])).map(([k, v]) => [k, txt(v)])) },
    contatoNome: contato.nome,
    whatsapp: contato.whatsapp,
    email: contato.email,
    vendedorAniversario: aniversario,
    gruposDespesaIds: textos(f["gruposDespesaIds"]),
    prestadores: guardados,
    financeiro: contatoDe(f["financeiro"]),
    representante: representanteDe(f["representante"]),
    contrato: obj(f["contrato"]) as Contrato
  };
}
export const fornecedorVazio = (): Fornecedor => fornecedorDe({ situacao: "ativo", tipoPessoa: "juridica" });
/** Documento gravado que não é CNPJ nem CPF (cadastro de antes): o CNPJ abre vazio e o antigo continua guardado. */
export const documentoAntigo = (f: Pick<Fornecedor, "documento">) => (f.documento && ![11, 14].includes(digitos(f.documento).length) ? f.documento : "");

/** "O mesmo da etapa anterior": o financeiro copia o contato, e quem assina copia o financeiro, enquanto a chave estiver ligada. */
export function comCopias(f: Fornecedor): Fornecedor {
  const nome = f.tipoPessoa === "fisica" ? f.nome : f.contatoNome;
  const a = { nome, whatsapp: f.whatsapp, email: f.email };
  const financeiro = f.financeiro.mesmo ? { ...f.financeiro, ...a } : f.financeiro;
  const { nome: n, whatsapp, email } = financeiro;
  const representante = f.representante.mesmo ? { ...f.representante, nome: n, whatsapp, email } : f.representante;
  return { ...f, contatoNome: nome, financeiro, representante };
}

/** O registro como é gravado: cópias feitas, nomes no padrão do sistema, e-mail minúsculo, só o que vale para o tipo e a categoria. */
export function paraGravar(entrada: Fornecedor): Fornecedor {
  const nomeP = (v: string) => formatarNomeSistema(v.trim());
  const mail = (v: string) => v.trim().toLocaleLowerCase("pt-BR");
  const f = comCopias(entrada);
  const pf = f.tipoPessoa === "fisica";
  const razaoSocial = pf ? "" : nomeP(f.razaoSocial);
  const nome = nomeP(f.nome) || razaoSocial;
  const contatoNome = pf ? nome : nomeP(f.contatoNome);
  const contato = { nome: contatoNome, whatsapp: f.whatsapp.trim(), email: mail(f.email) };
  const servico = categoriaDe(f) === "servico";
  const [primeiro, ...outros] = f.prestadores;
  return {
    ...f,
    nome,
    razaoSocial,
    documento: f.documento.trim(),
    regimeTributario: pf ? "" : f.regimeTributario,
    contatoNome,
    whatsapp: contato.whatsapp,
    email: contato.email,
    prestadores: servico
      ? [
          { id: primeiro?.id || novoId("pr"), funcoes: primeiro?.funcoes ?? [], ...contato, aniversario: f.vendedorAniversario },
          ...outros.map((p) => ({ ...p, nome: nomeP(p.nome), whatsapp: p.whatsapp.trim(), email: mail(p.email) }))
        ]
      : f.prestadores,
    financeiro: { mesmo: f.financeiro.mesmo, nome: nomeP(f.financeiro.nome), whatsapp: f.financeiro.whatsapp.trim(), email: mail(f.financeiro.email) },
    representante: { ...f.representante, nome: nomeP(f.representante.nome), whatsapp: f.representante.whatsapp.trim(), email: mail(f.representante.email) }
  };
}

/* ---------- Validação por etapa ---------- */
const emailValido = (v: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.trim());
const telefoneRuim = (v: string) => {
  const n = digitos(v);
  return Boolean(n) && (n.length < 8 || v.length > 30);
};
/** O que impede salvar, uma mensagem por passo de PASSOS ('' quando em ordem). Fornecedor antigo sem os dados continua abrindo e sendo usado. */
export function validarFornecedorEtapas(
  f: Fornecedor,
  { fornecedores = [], funcoes = null }: { fornecedores?: readonly { id: string; nome: string }[]; funcoes?: readonly FuncaoPrestador[] | null } = {}
): string[] {
  const pf = f.tipoPessoa === "fisica";
  const contatoPrincipal = () => {
    if (!digitos(f.whatsapp)) return pf ? "Informe o WhatsApp." : "Informe o WhatsApp do vendedor ou prestador.";
    if (telefoneRuim(f.whatsapp)) return "WhatsApp inválido.";
    if (f.email && !emailValido(f.email)) return pf ? "E-mail inválido." : "E-mail do vendedor ou prestador inválido.";
    return aniversarioRuim(f.vendedorAniversario);
  };
  const basico = () => {
    if (!f.categorias.length) return "Escolha a categoria do fornecedor: Produto ou Serviço.";
    if (f.categorias.length > 1) return "Escolha só uma categoria: Produto ou Serviço.";
    if (!nomeCategoria(f)) return "Categoria do fornecedor inválida.";
    if (!cheio(f.nome)) return pf ? "Informe o nome completo." : "Informe o nome fantasia ou a razão social.";
    if (fornecedores.some((x) => x.id !== f.id && semAcento(x.nome) === semAcento(f.nome))) return "Já existe um fornecedor com este nome.";
    if (pf ? !cpfValido(f.documento) : !cnpjValido(f.documento)) return pf ? "Informe um CPF válido (11 dígitos)." : "Informe um CNPJ válido (14 dígitos).";
    if (!pf && f.regimeTributario && !nomeDe(REGIMES_TRIBUTARIOS, f.regimeTributario)) return "Regime tributário inválido.";
    const e = f.endereco;
    if (e.cep && digitos(e.cep).length !== 8) return "O CEP deve ter 8 dígitos.";
    if (e.uf && !/^[A-Z]{2}$/.test(e.uf)) return "UF inválida.";
    const falta = faltaNoEndereco(e);
    if (pf) return falta.length ? "Pessoa física: informe o endereço completo (falta " + falta.join(", ") + ")." : contatoPrincipal() || outrosPrestadores();
    return temEndereco(e) && falta.length ? "Informe o endereço completo (falta " + falta.join(", ") + ")." : "";
  };
  const outrosPrestadores = () => {
    if (categoriaDe(f) !== "servico") return "";
    for (const [i, p] of f.prestadores.entries()) {
      const quem = "prestador " + (i + 1);
      if (i > 0 && !cheio(p.nome)) return "Informe o nome do " + quem + " (ou remova o quadro dele).";
      if (i > 0 && telefoneRuim(p.whatsapp)) return "WhatsApp do " + quem + " inválido.";
      if (i > 0 && p.email && !emailValido(p.email)) return "E-mail do " + quem + " inválido.";
      if (i > 0 && aniversarioRuim(p.aniversario)) return "Aniversário do " + quem + " inválido: escolha o dia e o mês.";
      if (funcoes && p.funcoes.some((id) => !funcoes.some((x) => x.id === id))) return "Função do " + quem + " inválida.";
    }
    return "";
  };
  const contato = (c: { whatsapp: string; email: string }, quem: string) =>
    telefoneRuim(c.whatsapp) ? "WhatsApp do " + quem + " inválido." : c.email && !emailValido(c.email) ? "E-mail do " + quem + " inválido." : "";
  const assina = () => {
    const r = f.representante;
    if (r.cargo && !nomeDe(CARGOS_REPRESENTANTE, r.cargo)) return "Cargo do representante inválido.";
    if (!f.contrato.tem) return contato(r, "representante");
    // Com contrato, quem assina é cadastrado por completo, com as regras de Dados da Empresa.
    return validarResponsaveis({ responsaveis: [{ ...r, id: "assinante", cargo: r.cargoEmpresa } as ResponsavelRegra] }).split("responsável 1").join("assinante");
  };
  return [
    basico(),
    pf ? "" : contatoPrincipal() || outrosPrestadores(),
    contato(f.financeiro, "financeiro"),
    assina(),
    "",
    f.contrato.tem ? validarContratoFinanceiro(f.contrato) || validarContratoDocumento(f.contrato) : "",
    ""
  ];
}
/** O que falta para os obrigatórios (só avisa na lista; quem já existia continua valendo). */
export function pendencias(f: Fornecedor): string[] {
  const pf = f.tipoPessoa === "fisica";
  return [
    nomeCategoria(f) ? "" : "categoria",
    (pf ? cpfValido(f.documento) : cnpjValido(f.documento)) ? "" : pf ? "CPF" : "CNPJ",
    digitos(f.whatsapp) ? "" : "WhatsApp"
  ].filter(Boolean);
}

/* ---------- Onde mora cada dado ---------- */
/** Só estas chaves ficam no documento; qualquer outra (dado pessoal ou chave antiga) vai para a tabela, cifrada. */
const ABERTAS = [
  "id", "nome", "categorias", "situacao", "tipoPessoa", "ramo", "regimeTributario", "gruposDespesaIds", "conviteId", "contatoMesmo", "contrato", "whatsappValido", "criadoEm", "atualizadoEm"
] as const;
const vazio = (v: unknown): boolean =>
  v === undefined || v === null || v === "" || v === false || (typeof v === "object" && Object.values(v as object).every(vazio));
const ehPF = (f: Obj) => f["tipoPessoa"] === "fisica" || (f["tipoPessoa"] !== "juridica" && digitos(f["documento"]).length === 11);
const prestadoresDe = (f: Obj) => (Array.isArray(f["prestadores"]) ? f["prestadores"].map(obj) : []);
/** Separa o registro: o que fica no documento e o que vai cifrado para a tabela. */
export function separar(bruto: unknown): { aberto: Obj; pessoais: Obj } {
  const f = obj(bruto);
  const pf = ehPF(f);
  const aberto: Obj = {};
  const pessoais: Obj = {};
  for (const [k, v] of Object.entries(f)) {
    if (k === "prestadores") {
      aberto[k] = prestadoresDe(f).map((p) => ({ id: p["id"], funcoes: textos(p["funcoes"]) }));
      pessoais[k] = prestadoresDe(f).map(({ funcoes: _f, ...p }) => (void _f, p));
    } else if (k === "documento" ? !pf && digitos(v).length === 14 : k === "endereco" ? !pf : (ABERTAS as readonly string[]).includes(k)) aberto[k] = v;
    else if (v !== undefined) pessoais[k] = v;
  }
  if ("whatsapp" in f) aberto["whatsappValido"] = digitos(f["whatsapp"]).length >= 10;
  return { aberto, pessoais };
}
/** Há dado pessoal neste registro do documento (ainda não copiado, ou regravado por um aparelho com a tela antiga aberta)? */
export function temDadoPessoal(bruto: unknown): boolean {
  const { prestadores, ...p } = separar(bruto).pessoais;
  return Object.values(p).some((v) => !vazio(v)) || (Array.isArray(prestadores) && prestadores.some((x) => Object.entries(obj(x)).some(([k, v]) => k !== "id" && !vazio(v))));
}
/** O registro inteiro: o documento com os dados pessoais da tabela por cima. */
export function juntar(aberto: unknown, pessoais: unknown): Obj {
  const a = obj(aberto);
  const { prestadores, ...p } = obj(pessoais);
  const deLa = new Map((Array.isArray(prestadores) ? prestadores : []).map((x) => [obj(x)["id"], obj(x)]));
  const lista = prestadoresDe(a).map((x) => ({ ...deLa.get(x["id"]), ...x }));
  // Um campo vazio na tabela não apaga o que está aberto no documento.
  const comValor = Object.fromEntries(Object.entries(p).filter(([k, v]) => !vazio(v) || a[k] === undefined));
  return { ...a, ...comValor, ...(a["prestadores"] === undefined ? {} : { prestadores: lista }) };
}
/** O que quem não foi liberado vê: o aberto, com os campos pessoais vazios. */
export const semPessoais = (completo: unknown) => fornecedorDe(separar(completo).aberto);
/**
 * Edição por quem não vê os dados pessoais: vale o que ela mudou no que está aberto; os pessoais guardados continuam como estavam. O tipo
 * de pessoa e, na pessoa física, o nome não mudam (poriam o CPF de um no nome de outro); prestador guardado não sai.
 */
export function manterPessoais(novo: Fornecedor, guardado: Fornecedor): Fornecedor {
  const pf = guardado.tipoPessoa === "fisica";
  const guardados = new Map(guardado.prestadores.map((p) => [p.id, p]));
  const enviados = novo.prestadores.map((p) => (guardados.has(p.id) ? { ...guardados.get(p.id)!, funcoes: p.funcoes } : p));
  const faltaram = guardado.prestadores.filter((p) => !novo.prestadores.some((x) => x.id === p.id));
  return {
    ...guardado,
    categorias: novo.categorias,
    situacao: novo.situacao,
    regimeTributario: novo.regimeTributario,
    gruposDespesaIds: novo.gruposDespesaIds,
    contrato: novo.contrato,
    ...(pf ? {} : { nome: novo.nome, documento: novo.documento, endereco: novo.endereco }),
    prestadores: [...faltaram, ...enviados]
  };
}

/* ---------- Lista ---------- */
export type LinhaFornecedor = {
  id: string;
  nome: string;
  categoria: Categoria | "";
  situacao: "ativo" | "inativo";
  tipoPessoa: "fisica" | "juridica";
  contatoNome: string;
  whatsapp: string;
  razaoSocial: string;
  documento: string;
  ramo: string;
  completar: boolean;
  avisoWhatsapp: "" | "Sem WhatsApp" | "WhatsApp sem DDD";
};
export type FornecedoresResposta = {
  fornecedores: LinhaFornecedor[];
  podeEditar: boolean;
  podeVerDadosPessoais: boolean;
  /** O servidor está sem a chave dos dados pessoais: nada aparece deles e nada pode ser gravado. */
  semChave: boolean;
  /** Ainda há dado pessoal aberto no documento (a cópia espera a chave ou alguém que possa gravar). */
  copiaPendente: boolean;
};
export function linhaDaLista(f: Fornecedor, ver: boolean): LinhaFornecedor {
  const d = digitos(f.whatsapp);
  const pf = f.tipoPessoa === "fisica";
  return {
    id: f.id,
    nome: f.nome || "Fornecedor sem nome",
    categoria: categoriaDe(f),
    situacao: f.situacao,
    tipoPessoa: f.tipoPessoa,
    contatoNome: ver ? f.contatoNome : "",
    whatsapp: ver ? f.whatsapp : "",
    razaoSocial: ver ? f.razaoSocial : "",
    documento: ver || !pf ? f.documento : "",
    ramo: f.ramo,
    completar: f.situacao === "ativo" && pendencias(f).length > 0,
    avisoWhatsapp: f.situacao !== "ativo" || d.length >= 10 ? "" : d ? "WhatsApp sem DDD" : "Sem WhatsApp"
  };
}
/** Produto, Serviço e sem categoria; dentro de cada uma, os ativos primeiro e por nome. */
export const ordenar = (l: readonly LinhaFornecedor[]): LinhaFornecedor[] =>
  [...l].sort((a, b) => ordemCategoria(a.categoria) - ordemCategoria(b.categoria) || a.situacao.localeCompare(b.situacao) || a.nome.localeCompare(b.nome, "pt-BR"));
export const casaComBusca = (l: LinhaFornecedor, busca: string) =>
  semAcento([l.nome, l.razaoSocial, l.documento, l.whatsapp, l.contatoNome, l.ramo, nomeDe(CATEGORIAS_FORNECEDOR, l.categoria)].join(" ")).includes(semAcento(busca));

export type FornecedorResposta = {
  fornecedor: Fornecedor;
  versao: number;
  /** Há dados pessoais guardados que quem pediu não pode ver. */
  ocultos: boolean;
  podeEditar: boolean;
  produtosVinculados: string[];
  produtosSugeridos: string[];
  documentos: { nome: string; tipo: string; dados: string }[];
};
export type NoDeGrupo = { id: string; nome: string; ativo: boolean; subgrupos: { id: string; nome: string; ativo: boolean }[] };
/** O que o cadastro precisa das outras telas. */
export type ApoioFornecedor = {
  funcoes: FuncaoPrestador[];
  modelos: ModeloContrato[];
  mercadorias: NoDeGrupo[];
  despesas: NoDeGrupo[];
  patrimonios: NoDeGrupo[];
  produtos: { id: string; nome: string; ativo: boolean; grupoId: string; subgrupoId: string }[];
  bens: { id: string; nome: string; baixado: boolean; grupoId: string; subgrupoId: string }[];
  empresas: (ContextoDoContrato["empresas"][number] & { vinculo?: string })[];
  /** Quem abriu não pode ver os dados pessoais: os assinantes das empresas vêm só com o nome, e o contrato não pode sair. */
  assinantesOcultos: boolean;
  hierarquia: unknown;
  salario: { valorCentavos: number; inicio: string; alerta: string } | null;
};
/** Os grupos do cadastro financeiro ({ id, name, active, children }) no formato das escolhas. */
export function gruposDaHierarquia(hierarquia: unknown, chave: "mercadorias" | "despesas" | "retiradas"): NoDeGrupo[] {
  const no = (g: Obj) => ({ id: txt(g["id"]), nome: txt(g["name"]), ativo: g["active"] !== false });
  const lista = obj(hierarquia)[chave];
  return (Array.isArray(lista) ? lista : []).map(obj).map((g) => ({ ...no(g), subgrupos: (Array.isArray(g["children"]) ? g["children"] : []).map(obj).map(no) }));
}

/* ---------- Funções do prestador ---------- */
const FUNCOES_INICIAIS = [
  "Advogado", "Advogado trabalhista", "Advogado tributarista", "Departamento pessoal", "Contador", "Mecânico", "Mecânico de máquinas", "Mecânico de refrigeração",
  "Mecânico eletricista", "Eletricista", "Pintor", "Marceneiro", "Carpinteiro", "Serralheiro", "Encanador", "Pedreiro", "Técnico de informática", "Dedetizador"
];
/** As funções gravadas; antes da primeira gravação, a lista inicial, com o mesmo id em todo lugar. */
export function funcoesDe(doc: unknown): FuncaoPrestador[] {
  const lista = obj(doc)["funcoesPrestador"];
  if (Array.isArray(lista) && lista.length) return lista.map(obj).map((x) => ({ id: txt(x["id"]), nome: txt(x["nome"]), ativa: x["ativa"] !== false }));
  return FUNCOES_INICIAIS.map((nome) => ({ id: "fp-" + semAcento(nome).replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, ""), nome, ativa: true }));
}
export const funcaoIgual = <T extends { nome: string }>(lista: readonly T[], nome: string) => lista.find((x) => semAcento(x.nome) === semAcento(nome));
export function validarFuncao(nome: string, outras: readonly { nome: string }[]): string {
  const n = nome.trim();
  if (!n) return "Informe o nome da função.";
  if (n.length > 60) return "O nome da função deve ter no máximo 60 caracteres.";
  return funcaoIgual(outras, n) ? "Já existe uma função com este nome." : "";
}
export const usoDaFuncao = (doc: unknown, id: string) =>
  (Array.isArray(obj(doc)["fornecedores"]) ? (obj(doc)["fornecedores"] as unknown[]) : []).filter((f) => prestadoresDe(obj(f)).some((p) => textos(p["funcoes"]).includes(id))).length;

/* ---------- Contrato: valor, recorrência e atividades ---------- */
/** O que o cadastro oferece hoje; PIX e transferência já gravados continuam valendo. */
export const FORMAS_PAGAMENTO_FORNECEDOR = [
  ["boleto", "Boleto"],
  ["dinheiro", "Dinheiro"]
] as const;
const POR_RECORRENCIA: Record<string, string> = {
  visita: "por visita", solicitacao: "por solicitação", hora: "por hora", dia: "por dia", mes: "por mês", ano: "por ano",
  personalizado: "conforme recorrência personalizada", "compra-mensal": "por compra mensal"
};
/** Frase sob o campo Valor, ex.: "R$ 150,00 por visita." Só texto: não calcula total nem cria pagamento. */
export function resumoValorRecorrencia(centavos: unknown, recorrencia: unknown): string {
  if (!Number.isInteger(centavos) || (centavos as number) < 0) return "";
  const como = POR_RECORRENCIA[txt(recorrencia)];
  return moeda((centavos as number) / 100) + (como ? " " + como : "") + ".";
}
const DIAS_LONGOS = ["domingo", "segunda-feira", "terça-feira", "quarta-feira", "quinta-feira", "sexta-feira", "sábado"];
/** Ex.: "Repete a cada 2 semanas, às segundas e sextas-feiras, sem data de término." */
export function resumoRecorrenciaPersonalizada(bruto: unknown): string {
  if (!bruto || validarRecorrenciaPersonalizada(bruto)) return "";
  const p = bruto as { intervalo: number; unidade: string; diasSemana: number[]; mensal: { modo: string; dia: number; posicao: string | number; diaSemana: number }; termina: Parameters<typeof resumoTermino>[0] };
  const n = p.intervalo;
  let t: string;
  if (p.unidade === "hora") t = n === 1 ? "toda hora" : `a cada ${n} horas`;
  else if (p.unidade === "dia") t = n === 1 ? "todos os dias" : `a cada ${n} dias`;
  else if (p.unidade === "ano") t = n === 1 ? "todo ano" : `a cada ${n} anos`;
  else if (p.unidade === "semana") {
    const dias = [...new Set(p.diasSemana)].sort((a, b) => a - b);
    const util = dias.every((x) => x >= 1 && x <= 5);
    const nomes = ["domingos", "segundas", "terças", "quartas", "quintas", "sextas", "sábados"];
    const lista = dias.map((x, i) => nomes[x]! + (util ? (i === dias.length - 1 ? "-feiras" : "") : x >= 1 && x <= 5 ? "-feiras" : ""));
    const junto = lista.length > 1 ? lista.slice(0, -1).join(", ") + " e " + lista[lista.length - 1]! : lista[0]!;
    t = (n === 1 ? "toda semana" : `a cada ${n} semanas`) + ", " + (util ? "às " : "aos ") + junto;
  } else if (p.mensal.modo === "dia") t = n === 1 ? `todo dia ${p.mensal.dia} de cada mês` : `a cada ${n} meses, no dia ${p.mensal.dia}`;
  else {
    const fem = p.mensal.diaSemana >= 1 && p.mensal.diaSemana <= 5;
    const ordem = { "1": "primeir", "2": "segund", "3": "terceir", "4": "quart", ultima: "últim" }[String(p.mensal.posicao)] + (fem ? "a" : "o");
    const dia = ordem + " " + DIAS_LONGOS[p.mensal.diaSemana]!;
    t = n === 1 ? (fem ? "toda " : "todo ") + dia + " do mês" : `a cada ${n} meses, ${fem ? "na" : "no"} ${dia}`;
  }
  return "Repete " + t + ", " + resumoTermino(p.termina) + ".";
}

/** Tenta pôr um texto numa lista de atividades. outra = a lista oposta; ignorarId = o item em edição; ref = grupo de despesa escolhido. */
export function novaAtividade(
  lista: readonly Atividade[],
  outra: readonly Atividade[],
  texto: string,
  { ref = "", ignorarId = "" }: { ref?: string; ignorarId?: string } = {}
): { item: Atividade } | { erro: string } {
  const t = texto.replace(/\s+/g, " ").trim();
  if (!t) return { erro: "Escreva a atividade." };
  if (t.length > LIMITES_CONTRATO.texto) return { erro: "A atividade passa de " + LIMITES_CONTRATO.texto + " caracteres." };
  const igual = (i: Atividade) => chaveTexto(i.texto) === chaveTexto(t) || Boolean(ref && i.ref === ref);
  if (lista.some((i) => i.id !== ignorarId && igual(i))) return { erro: "Esta atividade já está na lista." };
  if (outra.some(igual)) return { erro: "Esta atividade já está na outra lista (incluídas e não incluídas não se misturam)." };
  if (!ignorarId && lista.length >= LIMITES_CONTRATO.atividades) return { erro: "No máximo " + LIMITES_CONTRATO.atividades + " atividades por lista." };
  return { item: { id: ignorarId || novoId("at"), texto: t, ...(ref ? { ref } : {}) } };
}
export const RESCISAO_SUGERIDA =
  "Qualquer das partes pode encerrar este contrato, sem multa, mediante aviso por escrito à outra parte com antecedência mínima de ____ dias. O contrato também pode ser encerrado de imediato, por qualquer das partes, se a outra descumprir o que foi combinado e não corrigir a falha depois de avisada por escrito. Os valores devidos até a data do encerramento continuam devidos.";

/* ---------- Tipos de contrato (modelos) ---------- */
export function modelosDe(doc: unknown): ModeloContrato[] {
  const lista = obj(doc)["modelosContrato"];
  const atividades = (v: unknown) => (Array.isArray(v) ? (v as Atividade[]) : []);
  return (Array.isArray(lista) ? lista : [])
    .map(obj)
    .map((m) => ({
      id: txt(m["id"]),
      nome: txt(m["nome"]),
      descricao: txt(m["descricao"]),
      clausulas: (Array.isArray(m["clausulas"]) ? m["clausulas"] : []).map(obj).map((c) => ({ titulo: txt(c["titulo"]), texto: txt(c["texto"]) })),
      incluidas: atividades(m["incluidas"]),
      excluidas: atividades(m["excluidas"]),
      valorCentavos: Number.isInteger(m["valorCentavos"]) ? (m["valorCentavos"] as number) : null,
      recorrencia: txt(m["recorrencia"]),
      vigenciaMeses: Number.isInteger(m["vigenciaMeses"]) ? (m["vigenciaMeses"] as number) : null,
      renovacao: txt(m["renovacao"]),
      camposAdicionais: Array.isArray(m["camposAdicionais"]) ? (m["camposAdicionais"] as CampoAdicional[]) : [],
      ativo: m["ativo"] !== false,
      versao: Number(m["versao"]) || 1
    }))
    .sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));
}
export const modeloVazio = (): ModeloContrato => modelosDe({ modelosContrato: [{ id: novoId("mc") }] })[0]!;
/** '' quando em ordem. outros = os modelos já cadastrados (o nome não repete). */
export function validarModelo(m: ModeloContrato, outros: readonly ModeloContrato[] = []): string {
  const nome = m.nome.trim();
  if (!nome) return "Informe o nome do tipo de contrato.";
  if (nome.length > LIMITES_CONTRATO.nomeModelo) return "O nome do tipo de contrato passa de " + LIMITES_CONTRATO.nomeModelo + " caracteres.";
  if (outros.some((x) => x.id !== m.id && chaveTexto(x.nome) === chaveTexto(nome))) return "Já existe um tipo de contrato com este nome.";
  if (m.descricao.length > 1000) return "A descrição passa de 1000 caracteres.";
  if (m.clausulas.length > LIMITES_CONTRATO.clausulas) return "No máximo " + LIMITES_CONTRATO.clausulas + " cláusulas.";
  for (const c of m.clausulas) {
    if (!c.texto.trim()) return "Há uma cláusula sem texto (escreva o texto ou remova a cláusula).";
    if (c.titulo.length > LIMITES_CONTRATO.clausulaTitulo) return "O título de uma cláusula passa de " + LIMITES_CONTRATO.clausulaTitulo + " caracteres.";
    if (c.texto.length > LIMITES_CONTRATO.clausulaTexto) return "O texto de uma cláusula passa de " + LIMITES_CONTRATO.clausulaTexto + " caracteres.";
  }
  const at = validarAtividadesContrato(m.incluidas, m.excluidas);
  if (at) return at;
  if (m.valorCentavos != null && (!Number.isInteger(m.valorCentavos) || m.valorCentavos < 0)) return "Valor do modelo inválido.";
  if (m.recorrencia && !nomeDe(RECORRENCIAS_CONTRATO, m.recorrencia)) return "Recorrência do modelo inválida.";
  if (m.vigenciaMeses != null && !(Number.isInteger(m.vigenciaMeses) && m.vigenciaMeses >= 1 && m.vigenciaMeses <= 600))
    return "A vigência do modelo deve ser um número inteiro de meses, de 1 a 600.";
  if (m.renovacao && !nomeDe(RENOVACOES_CONTRATO, m.renovacao)) return "Regra de renovação inválida.";
  if (m.camposAdicionais.length > LIMITES_CONTRATO.campos) return "No máximo " + LIMITES_CONTRATO.campos + " campos adicionais.";
  const vistos = new Set<string>();
  for (const c of m.camposAdicionais) {
    const r = c.rotulo.trim();
    if (!r) return "Há um campo adicional sem nome.";
    if (r.length > 60) return "O nome de um campo adicional passa de 60 caracteres.";
    if (!nomeDe(TIPOS_CAMPO_ADICIONAL, c.tipo)) return 'Tipo inválido no campo adicional "' + r + '".';
    if (vistos.has(chaveTexto(r))) return 'O campo adicional "' + r + '" está repetido.';
    vistos.add(chaveTexto(r));
  }
  return "";
}
/** O conteúdo do modelo como é gravado, e se mudou em relação ao de antes (a versão só sobe quando o conteúdo muda). */
export function modeloParaGravar(m: ModeloContrato, antes: ModeloContrato | null): ModeloContrato {
  const limpo = (x: ModeloContrato): ModeloContrato => ({
    ...x,
    nome: x.nome.replace(/\s+/g, " ").trim(),
    descricao: x.descricao.trim(),
    clausulas: x.clausulas.map((c) => ({ titulo: c.titulo.trim(), texto: c.texto.trim() })),
    camposAdicionais: x.camposAdicionais.map((c) => ({ id: c.id, rotulo: c.rotulo.trim(), tipo: c.tipo || "texto", obrigatorio: Boolean(c.obrigatorio) }))
  });
  const conteudo = ({ ativo: _a, versao: _v, ...x }: ModeloContrato) => (void _a, void _v, JSON.stringify(Object.entries(x).sort()));
  const novo = limpo(m);
  return { ...novo, versao: antes ? antes.versao + (conteudo(novo) === conteudo(limpo(antes)) ? 0 : 1) : 1 };
}
/** Soma meses a uma data ISO (dia 31 vira o último dia do mês quando preciso). */
export function somarMeses(iso: string, n: number): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!m) return "";
  const alvo = new Date(Date.UTC(+m[1]!, +m[2]! - 1 + n, 1));
  const ultimo = new Date(Date.UTC(alvo.getUTCFullYear(), alvo.getUTCMonth() + 1, 0)).getUTCDate();
  alvo.setUTCDate(Math.min(+m[3]!, ultimo));
  return alvo.toISOString().slice(0, 10);
}
/**
 * Aplica um modelo ao contrato SEM sobrescrever o que já foi preenchido. As cláusulas e os campos adicionais passam a ser uma cópia dos do
 * modelo (com a versão): mudar o modelo depois não muda contratos já feitos. notas diz o que foi preenchido e o que foi mantido.
 */
export function aplicarModelo(c: Contrato, m: ModeloContrato): { contrato: Contrato; notas: string[] } {
  const notas: string[] = [];
  const novo: Contrato = { ...c, modeloId: m.id, modeloNome: m.nome, modeloVersao: m.versao };
  novo.clausulas = m.clausulas.map((x) => ({ titulo: x.titulo.trim(), texto: x.texto.trim() }));
  novo.camposAdicionaisDef = m.camposAdicionais.map((x) => ({ id: x.id, rotulo: x.rotulo.trim(), tipo: x.tipo, obrigatorio: Boolean(x.obrigatorio) }));
  const valores = c.camposAdicionais ?? {};
  novo.camposAdicionais = Object.fromEntries(m.camposAdicionais.filter((x) => valores[x.id] != null).map((x) => [x.id, valores[x.id]!]));
  const inc = [...((c.atividadesIncluidas ?? []) as Atividade[])];
  const exc = [...((c.atividadesExcluidas ?? []) as Atividade[])];
  let novas = 0;
  let ignoradas = 0;
  const entrar = (de: Atividade[], para: Atividade[], outra: Atividade[]) => {
    for (const i of de) {
      const r = novaAtividade(para, outra, i.texto, { ref: i.ref || "" });
      if ("item" in r) para.push(r.item);
      if ("item" in r) novas++;
      else ignoradas++;
    }
  };
  entrar(m.incluidas, inc, exc);
  entrar(m.excluidas, exc, inc);
  novo.atividadesIncluidas = inc as Contrato["atividadesIncluidas"];
  novo.atividadesExcluidas = exc as Contrato["atividadesExcluidas"];
  const n = m.clausulas.length;
  notas.push(n + (n === 1 ? " cláusula carregada" : " cláusulas carregadas") + ' do modelo "' + m.nome + '" (versão ' + m.versao + ").");
  if (novas) notas.push(novas + (novas === 1 ? " atividade acrescentada." : " atividades acrescentadas."));
  if (ignoradas) notas.push(ignoradas + (ignoradas === 1 ? " atividade do modelo não entrou" : " atividades do modelo não entraram") + " (já existiam ou estavam na outra lista).");
  if (m.valorCentavos != null) {
    if (c.valorCentavos != null) notas.push("Valor mantido: já estava preenchido.");
    else {
      novo.valorCentavos = m.valorCentavos;
      notas.push("Valor preenchido pelo modelo.");
    }
  }
  if (m.recorrencia) {
    if (c.recorrencia) notas.push("Recorrência mantida: já estava preenchida.");
    else {
      novo.recorrencia = m.recorrencia;
      notas.push("Recorrência preenchida pelo modelo.");
    }
  }
  if (m.vigenciaMeses) {
    if (c.fim) notas.push("Término da vigência mantido: já estava preenchido.");
    else if (c.inicio) {
      novo.fim = somarMeses(c.inicio, m.vigenciaMeses);
      notas.push("Término da vigência calculado pelo modelo (" + m.vigenciaMeses + " meses a partir do início).");
    } else notas.push("Vigência do modelo: " + m.vigenciaMeses + " meses. Informe o início da vigência para calcular o término.");
  }
  if (m.renovacao) {
    if (c.renovacao) notas.push("Renovação mantida: já estava preenchida.");
    else {
      novo.renovacao = m.renovacao;
      notas.push("Renovação preenchida pelo modelo.");
    }
  }
  return { contrato: novo, notas };
}

/* ---------- Ficha do fornecedor (imprimir e enviar): só o que está no cadastro; não é contrato nem documento assinado ---------- */
export type SecaoDaFicha = [string, [string, string][]];
function linhasContrato(c: Contrato): [string, string][] {
  const pct = c.salarioMinimo?.ativo ? c.salarioMinimo.percentual : null;
  const rec =
    c.recorrencia === "personalizado"
      ? "Personalizado — " + (resumoRecorrenciaPersonalizada(c.recorrenciaPersonalizada) || "a configurar")
      : nomeDe(RECORRENCIAS_CLIENTE, c.recorrencia);
  return [
    ["Tipo de contrato", c.modeloNome ? c.modeloNome + (c.modeloVersao ? " (versão " + c.modeloVersao + ")" : "") : ""],
    ["Forma de pagamento", nomeDe(FORMAS_PAGAMENTO_CONTRATO, c.formaPagamento)],
    c.formaPagamento === "dinheiro" ? ["Dia de pagamento", "Toda sexta-feira"] : ["Vencimento", dataBR(c.vencimentoData) || (c.vencimentoDia ? "Todo dia " + c.vencimentoDia : "")],
    ["Recorrência", rec],
    ["Valor", resumoValorRecorrencia(c.valorCentavos, c.recorrencia).replace(/\.$/, "")],
    ["Referência do salário mínimo", typeof pct === "number" ? String(pct).replace(".", ",") + "% do salário mínimo" : ""],
    ["Vigência", [dataBR(c.inicio), dataBR(c.fim)].filter(Boolean).join(" a ")],
    ["Reajuste", c.reajuste ? nomeDe(REAJUSTES_CONTRATO, c.reajuste) + (c.reajuste === "percentual" && c.reajustePercentual ? " de " + String(c.reajustePercentual).replace(".", ",") + "%" : "") : ""]
  ];
}
export function secoesFicha(f: Fornecedor): SecaoDaFicha[] {
  const pf = f.tipoPessoa === "fisica";
  const e = f.endereco;
  const contato = (x: { nome: string; whatsapp: string; email: string }): [string, string][] => [["Nome", x.nome], ["WhatsApp", x.whatsapp], ["E-mail", x.email]];
  const secoes: SecaoDaFicha[] = [
    [
      "Identificação",
      [
        ["Categoria", nomeCategoria(f)],
        ["Tipo de fornecedor", pf ? "PF - Pessoa Física" : "PJ - Pessoa Jurídica"],
        [pf ? "Nome completo" : "Nome fantasia", f.nome],
        ["Razão social", pf ? "" : f.razaoSocial],
        ["Regime tributário", pf ? "" : nomeDe(REGIMES_TRIBUTARIOS, f.regimeTributario)],
        [pf ? "CPF" : "CNPJ", f.documento],
        ["Situação", f.situacao === "ativo" ? "Ativo" : "Inativo"]
      ]
    ],
    ["Endereço", [["CEP", e.cep], ["Rua / logradouro", e.logradouro], ["Número", e.numero], ["Complemento", e.complemento], ["Bairro", e.bairro], ["Cidade", e.cidade], ["UF", e.uf]]],
    ["Contato (vendedor ou prestador)", [...contato({ nome: f.contatoNome, whatsapp: f.whatsapp, email: f.email }), ["Aniversário", aniversarioTexto(f.vendedorAniversario)]]],
    ["Financeiro", contato(f.financeiro)],
    ["Representante", [...contato(f.representante), ["Cargo", nomeDe(CARGOS_REPRESENTANTE, f.representante.cargo)]]],
    ["Contrato", f.contrato.tem ? linhasContrato(f.contrato) : []]
  ];
  return secoes.map(([t, l]): SecaoDaFicha => [t, l.filter(([, v]) => v)]).filter(([, l]) => l.length);
}
export const textoFicha = (f: Fornecedor) =>
  ["FICHA DE CADASTRO DO FORNECEDOR", "(gerada pelo sistema a partir do cadastro; não é contrato nem documento assinado)", ""]
    .concat(...secoesFicha(f).map(([t, l]) => [t.toUpperCase(), ...l.map(([k, v]) => k + ": " + v), ""]))
    .join("\n")
    .trim();

/* ---------- Excluir ---------- */
/** Quantas vezes o id aparece na chave dada, em qualquer nível. */
export function contarVinculos(dado: unknown, chave: string, id: string): number {
  if (!dado || typeof dado !== "object") return 0;
  let n = 0;
  for (const [k, v] of Object.entries(dado)) n += k === chave && v === id ? 1 : contarVinculos(v, chave, id);
  return n;
}
/** Vínculos do fornecedor no documento do Compras: catálogo, histórico, cotação e pedido. */
export const vinculosNoCompras = (doc: unknown, id: string) => contarVinculos({ ...obj(doc), fornecedores: null }, "fornecedorId", id);
export type ExclusaoResposta = { situacao: "excluido" | "em-uso"; onde: string };
