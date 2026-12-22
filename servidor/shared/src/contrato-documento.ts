import {
  CARGOS_EMPRESA,
  CARGOS_REPRESENTANTE,
  ESTADOS_CIVIS,
  FORMAS_PAGAMENTO_CONTRATO,
  RECORRENCIAS_CONTRATO,
  REAJUSTES_CONTRATO,
  RENOVACOES_CONTRATO,
  papelContrato
} from "./clientes-regras.ts";
import { formatarNomeSistema } from "./nome-sistema.ts";

// O documento do contrato (Pastas Documentos › DES/MER - Contratos Fornecedores e VND - Contratos Clientes; migração para React, 22/12/2026).
// O contrato padrão em blocos (18/11/2026, Rodrigo) é montado na ordem dos blocos da etapa Contrato: contratante, contratado, objeto do
// contrato, valor e pagamento, vigência e vencimento, reajuste, o que está incluso, o que não está, condições de rescisão e, por fim, as
// camadas opcionais (cláusulas do tipo de contrato, informações adicionais, observações). Só entra o que está preenchido; os blocos são
// numerados na ordem em que aparecem. Nada jurídico é acrescentado pelo sistema. Eram partesDoContrato e secoesContrato de
// dist/compras/contratos.js, com os mesmos textos; a etapa Contrato dos cadastros é EtapaDoContrato.tsx.

type Txt = string | null | undefined;
type Obj = Record<string, unknown>;
export type Papel = "fornecedor" | "cliente";
type Par = readonly [string, string];

/** Uma seção do documento: linhas (rótulo, texto), uma lista numerada ou um texto corrido. */
export type Secao = [string, [string, string][] | { itens: string[] } | { texto: string }];
/** Uma parte do contrato (quem contrata ou é contratado), só com o que está cadastrado. */
export type Parte = { nome: string; fantasia: string; documento: string; pf: boolean; endereco: string; representante: string; cargo: string; qualificacao: string };

/** O que o servidor junta para montar o documento: as empresas (com os assinantes), os grupos do cadastro financeiro, os produtos e os bens. */
export type ContextoDoContrato = {
  empresas: readonly { id: string; razaoSocial?: Txt; nomeFantasia?: Txt; cnpj?: Txt; endereco?: Obj | null; responsaveis?: readonly Obj[] }[];
  /** O documento cicluz-financial-hierarchy-v1: { mercadorias, despesas, retiradas: [{ id, name, children: [{ id, name }] }] }. */
  hierarquia: unknown;
  produtos: ReadonlyMap<string, string>;
  bens: ReadonlyMap<string, string>;
  categoriasPatrimonio?: readonly Par[];
};

const cheio = (v: unknown) => String(v ?? "").trim();
const nomeDe = (lista: readonly Par[], id: unknown) => (lista.find(([x]) => x === id) || [])[1] || "";
const dataBR = (iso: unknown) => {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(iso ?? ""));
  return m ? `${m[3]}/${m[2]}/${m[1]!.slice(2)}` : "";
};
/** Igual ao D.moeda do site antigo (com espaço comum depois do R$). */
export const moeda = (reais: number) =>
  reais.toLocaleString("pt-BR", { style: "currency", currency: "BRL", minimumFractionDigits: 2, maximumFractionDigits: 2 }).replace(/\s/g, " ");
export const enderecoTexto = (e: unknown) => {
  const x = (e && typeof e === "object" ? e : {}) as Obj;
  return [x["logradouro"], x["numero"], x["complemento"], x["bairro"], x["cidade"], x["uf"], x["cep"]].filter(Boolean).join(", ");
};
export const tituloDoContrato = (f: { categorias?: unknown }, papel: Papel) =>
  papel !== "cliente" && Array.isArray(f.categorias) && f.categorias.includes("servico") ? "Contrato de prestação de serviços" : "Contrato de fornecimento";

/** Qualificação de quem assina, como um contrato pede: nacionalidade, estado civil, profissão, RG, CPF e endereço. Só o que estiver cadastrado. */
export function qualificacaoDe(r: Obj | null | undefined): string {
  if (!r) return "";
  const end = enderecoTexto(r["endereco"]);
  return [
    r["nacionalidade"],
    nomeDe(ESTADOS_CIVIS, r["estadoCivil"]),
    r["profissao"],
    r["rg"] ? "RG " + String(r["rg"]) + (r["rgOrgao"] ? " (" + String(r["rgOrgao"]) + ")" : "") : "",
    r["cpf"] ? "CPF " + String(r["cpf"]) : "",
    end ? "endereço: " + end : ""
  ]
    .filter(Boolean)
    .join(", ");
}

/** A empresa do contrato (ou a primeira, que é a que a etapa escolhe) tem assinante com nome e sem CPF. Quem chama sabe se o CPF está oculto ou não abriu. */
export function assinanteSemCpf(empresas: ContextoDoContrato["empresas"], empresaId: Txt): boolean {
  const empresa = empresas.find((e) => e.id === empresaId) ?? empresas[0];
  return (empresa?.responsaveis ?? []).some((r) => Boolean(String(r["nome"] ?? "").trim()) && !r["cpf"]);
}
/**
 * As duas partes do contrato, só com o que está cadastrado: a sua empresa (Configurações › Empresa) e o fornecedor ou o cliente.
 * papel 'fornecedor': a empresa contrata o fornecedor. papel 'cliente': o cliente (pessoa jurídica ou física) contrata a empresa.
 */
export function partesDoContrato(f: Obj, papel: Papel, ctx: Pick<ContextoDoContrato, "empresas">): { contratante: Parte; contratado: Parte } {
  const c = (f["contrato"] || {}) as Obj;
  const cliente = papel === "cliente";
  const pf = !cliente && f["tipoPessoa"] === "fisica";
  const emp = ctx.empresas.find((x) => x.id === c[papelContrato(papel).empresa]) || null;
  const respEmp = emp ? (emp.responsaveis || []).find((r) => cheio(r["nome"])) || null : null;
  const empresa: Parte = {
    nome: emp ? emp.razaoSocial || emp.nomeFantasia || "" : "",
    fantasia: emp ? emp.nomeFantasia || "" : "",
    documento: emp ? emp.cnpj || "" : "",
    pf: false,
    endereco: emp ? enderecoTexto(emp.endereco) : "",
    representante: respEmp ? String(respEmp["nome"] || "") : "",
    cargo: respEmp ? nomeDe(CARGOS_EMPRESA, respEmp["cargo"]) : "",
    qualificacao: qualificacaoDe(respEmp)
  };
  const rep2 = (f["representante"] || {}) as Obj;
  const s = (k: string) => String(f[k] || "");
  const clientePF = cliente && f["tipoPessoa"] === "fisica";
  const outra: Parte = clientePF
    ? // Cliente pessoa física: ele mesmo assina; a qualificação traz o que o documento e o endereço (linhas próprias) não mostram.
      {
        nome: s("nome"),
        fantasia: "",
        documento: s("cpf"),
        pf: true,
        endereco: enderecoTexto(f["endereco"]),
        representante: s("nome"),
        cargo: "",
        qualificacao: qualificacaoDe({ nacionalidade: f["nacionalidade"], estadoCivil: f["estadoCivil"], profissao: f["profissao"], rg: f["rg"], rgOrgao: f["rgOrgao"] })
      }
    : cliente
      ? {
          nome: s("razaoSocial") || s("nomeFantasia"),
          fantasia: f["razaoSocial"] && f["nomeFantasia"] !== f["razaoSocial"] ? s("nomeFantasia") : "",
          documento: s("cnpj"),
          pf: false,
          endereco: enderecoTexto(f["endereco"]),
          // Com contrato, o responsável legal do cliente é cadastrado por completo (cargo da lista de Dados da Empresa e a qualificação).
          representante: String(rep2["nome"] || ""),
          cargo: (c["temDocumento"] ? nomeDe(CARGOS_EMPRESA, rep2["cargoEmpresa"]) : "") || nomeDe(CARGOS_REPRESENTANTE, rep2["cargo"]),
          qualificacao: c["temDocumento"] ? qualificacaoDe(rep2) : ""
        }
      : {
          nome: s("razaoSocial") || s("nome"),
          fantasia: pf ? "" : f["razaoSocial"] && f["nome"] !== f["razaoSocial"] ? s("nome") : "",
          documento: s("documento"),
          pf,
          endereco: enderecoTexto(f["endereco"]),
          // Com contrato, o responsável legal do fornecedor é cadastrado por completo (cargo da lista de Dados da Empresa e a qualificação).
          representante: pf ? s("nome") : String(rep2["nome"] || ""),
          cargo: pf ? "" : (c["tem"] ? nomeDe(CARGOS_EMPRESA, rep2["cargoEmpresa"]) : "") || nomeDe(CARGOS_REPRESENTANTE, rep2["cargo"]),
          qualificacao: c["tem"] ? qualificacaoDe(rep2) : ""
        };
  return cliente ? { contratante: outra, contratado: empresa } : { contratante: empresa, contratado: outra };
}

/* ---------- O objeto do contrato: o nome de cada item, lido do cadastro de origem na hora (o vínculo é por id) ---------- */
type Grupo = { id: string; nome: string; subgrupos: { id: string; nome: string }[] };
function gruposDe(hierarquia: unknown, chave: "mercadorias" | "despesas" | "retiradas"): Grupo[] {
  const lista = (hierarquia as Obj | null)?.[chave];
  if (!Array.isArray(lista)) return [];
  return (lista as Obj[]).map((g) => ({
    id: String(g["id"] ?? ""),
    nome: String(g["name"] ?? ""),
    subgrupos: (Array.isArray(g["children"]) ? (g["children"] as Obj[]) : []).map((x) => ({ id: String(x["id"] ?? ""), nome: String(x["name"] ?? "") }))
  }));
}
const nomeDoGrupoEm = (grupos: Grupo[], id: string) => {
  const [gid, sid] = String(id).split("|");
  const g = grupos.find((x) => x.id === gid);
  if (!g) return "";
  if (!sid) return g.nome;
  const s2 = g.subgrupos.find((x) => x.id === sid);
  return s2 ? g.nome + " › " + s2.nome : "";
};
const listaDe = (o: Obj, k: string): string[] => (Array.isArray(o[k]) ? (o[k] as unknown[]).map(String) : []);
/** Os nomes do objeto do contrato: [produtos, despesas, patrimônios], na ordem gravada. */
export function nomesDoObjeto(objeto: unknown, ctx: ContextoDoContrato): { produtos: string[]; despesas: string[]; patrimonios: string[] } {
  const o = (objeto && typeof objeto === "object" ? objeto : {}) as Obj;
  const mer = gruposDe(ctx.hierarquia, "mercadorias");
  const des = gruposDe(ctx.hierarquia, "despesas");
  const ret = gruposDe(ctx.hierarquia, "retiradas");
  return {
    produtos: [
      ...listaDe(o, "produtoGrupoIds").map((id) => "Grupo: " + formatarNomeSistema(nomeDoGrupoEm(mer, id) || "removido")),
      ...listaDe(o, "produtoIds").map((id) => ctx.produtos.get(id) || "Produto removido")
    ],
    despesas: listaDe(o, "despesaIds").map((id) => nomeDoGrupoEm(des, id) || "Grupo de despesa removido"),
    patrimonios: [
      ...listaDe(o, "patrimonioGrupoIds").map(
        (id) => "Grupo: " + (formatarNomeSistema(nomeDoGrupoEm(ret, id)) || nomeDe(ctx.categoriasPatrimonio || [], id) || "removido")
      ),
      ...listaDe(o, "patrimonioIds").map((id) => ctx.bens.get(id) || "Patrimônio removido")
    ]
  };
}

/** O documento, seção por seção, numerado na ordem em que as seções aparecem (só as preenchidas). */
export function secoesContrato(f: Obj, papel: Papel, ctx: ContextoDoContrato): Secao[] {
  const c = (f["contrato"] || {}) as Obj;
  const p = partesDoContrato(f, papel, ctx);
  const pessoa = (x: Parte, rotuloNome: string, rotuloDoc: string): [string, string][] => [
    [rotuloNome, x.nome],
    ["Nome fantasia", x.fantasia],
    [rotuloDoc, x.documento],
    ["Endereço", x.endereco],
    ["Representante legal", [x.representante, x.cargo].filter(Boolean).join(" — ")],
    ["Qualificação do representante", x.qualificacao]
  ];
  const rec = c["recorrencia"] === "personalizado" ? "Personalizado" : c["recorrencia"] === "compra-mensal" ? "Compra Mensal" : nomeDe(RECORRENCIAS_CONTRATO, c["recorrencia"]);
  const vencimento =
    c["diaPagamento"] === "sexta"
      ? "Toda sexta-feira"
      : c["vencimentoData"]
        ? dataBR(c["vencimentoData"])
        : Number.isInteger(c["vencimentoDia"])
          ? "Todo dia " + String(c["vencimentoDia"])
          : "";
  const pct = c["reajustePercentual"];
  const reajuste =
    nomeDe(REAJUSTES_CONTRATO, c["reajuste"]) +
    (c["reajuste"] === "percentual" && typeof pct === "number" && !Number.isNaN(pct) ? " de " + String(pct).replace(".", ",") + "%" : "");
  const vals = (c["camposAdicionais"] || {}) as Obj;
  const defs = Array.isArray(c["camposAdicionaisDef"]) ? (c["camposAdicionaisDef"] as Obj[]) : [];
  const extras: [string, string][] = defs.map((d) => {
    const v = vals[String(d["id"])];
    return [String(d["rotulo"] ?? ""), d["tipo"] === "data" ? dataBR(v) : d["tipo"] === "moeda" && Number.isInteger(v) ? moeda((v as number) / 100) : v == null ? "" : String(v)];
  });
  const obj = nomesDoObjeto(c["objeto"], ctx);
  const textos = (k: string, f2: (x: Obj) => string) => (Array.isArray(c[k]) ? (c[k] as Obj[]).map(f2) : []);
  const secoes: Secao[] = [
    ["Contratante", pessoa(p.contratante, p.contratante.pf ? "Nome completo" : "Razão social", p.contratante.pf ? "CPF" : "CNPJ")],
    ["Contratado", pessoa(p.contratado, p.contratado.pf ? "Nome completo" : "Razão social", p.contratado.pf ? "CPF" : "CNPJ")],
    [
      "Objeto do contrato",
      [
        ["Produtos", obj.produtos.join("; ")],
        ["Despesas", obj.despesas.join("; ")],
        ["Patrimônios", obj.patrimonios.join("; ")]
      ]
    ],
    [
      "Valor e pagamento",
      [
        ["Valor", Number.isInteger(c["valorCentavos"]) ? moeda((c["valorCentavos"] as number) / 100) : ""],
        ["Recorrência", rec],
        ["Forma de pagamento", nomeDe(FORMAS_PAGAMENTO_CONTRATO, c["formaPagamento"])]
      ]
    ],
    [
      "Vigência e vencimento",
      [
        ["Início da vigência", dataBR(c["inicio"])],
        ["Término da vigência", dataBR(c["fim"])],
        ["Renovação", nomeDe(RENOVACOES_CONTRATO, c["renovacao"])],
        ["Vencimento", vencimento]
      ]
    ],
    ["Reajuste", [["Reajuste", reajuste]]],
    ["O que está incluso no contrato", { itens: textos("atividadesIncluidas", (i) => String(i["texto"] ?? "")) }],
    ["O que não está incluso no contrato", { itens: textos("atividadesExcluidas", (i) => String(i["texto"] ?? "")) }],
    ["Condições de rescisão", { texto: cheio(c["rescisao"]) }],
    [
      "Cláusulas" + (c["modeloNome"] ? " — " + String(c["modeloNome"]) + (c["modeloVersao"] ? " (versão " + String(c["modeloVersao"]) + ")" : "") : ""),
      { itens: textos("clausulas", (x) => (x["titulo"] ? String(x["titulo"]) + ": " : "") + String(x["texto"] ?? "")) }
    ],
    ["Informações adicionais", extras],
    ["Observações", { texto: cheio(c["observacoes"]) }]
  ];
  return secoes
    .map(([t, l]): Secao => [t, Array.isArray(l) ? l.filter(([, v]) => v !== "" && v != null) : l])
    .filter(([, l]) => (Array.isArray(l) ? l.length > 0 : "itens" in l ? l.itens.length > 0 : Boolean(l.texto)))
    .map(([t, l], k): Secao => [k + 1 + ". " + t, l]);
}

/* ---------- As pastas (Pastas Documentos de cada origem) ---------- */
export const CHAVES_PASTAS = ["des-fornecedores", "mer-fornecedores", "vnd-clientes"] as const;
export type PastaDeContratos = (typeof CHAVES_PASTAS)[number];
export const PASTAS: Record<PastaDeContratos, { titulo: string; papel: Papel; categoria: string; cadastro: string }> = {
  "des-fornecedores": { titulo: "DES - Contratos Fornecedores", papel: "fornecedor", categoria: "servico", cadastro: "DES - Fornecedores" },
  "mer-fornecedores": { titulo: "MER - Contratos Fornecedores", papel: "fornecedor", categoria: "produto", cadastro: "MER - Fornecedores" },
  "vnd-clientes": { titulo: "VND - Contratos Clientes", papel: "cliente", categoria: "", cadastro: "VND - Clientes" }
};
export const AVISO_OCULTO =
  "Os dados pessoais deste cliente estão ocultos para você. O contrato só é aberto por quem tem acesso aos dados pessoais dos clientes, liberado pelo administrador.";
export const avisoDeFaltas = (faltas: readonly string[]) => "O documento só é gerado com o contrato completo. Falta: " + faltas.join("; ") + ".";

/** DES = fornecedores de serviço, MER = de produto; sem categoria aparece nas duas, para nenhum contrato ficar escondido. */
export function fornecedoresDaPasta(fornecedores: unknown, pasta: PastaDeContratos): Obj[] {
  return (Array.isArray(fornecedores) ? (fornecedores as Obj[]) : []).filter((x) => {
    if (!x || !(x["contrato"] as Obj | null | undefined)?.["tem"]) return false;
    const cats = Array.isArray(x["categorias"]) ? x["categorias"] : [];
    return !cats.length || cats.includes(PASTAS[pasta].categoria);
  });
}

/** Uma linha da pasta: sem dado pessoal além do nome. */
export type LinhaDaPasta = { id: string; nome: string; detalhe: string; estado: "Completo" | "Incompleto" | "Dados ocultos"; aviso: string };
export type PastaResposta = { contratos: LinhaDaPasta[] };
export function linhaDaPasta(f: Obj, papel: Papel, ocultos: boolean, faltas: readonly string[]): LinhaDaPasta {
  const c = (f["contrato"] || {}) as Obj;
  const vigencia = c["inicio"] ? "de " + dataBR(c["inicio"]) + (c["fim"] ? " a " + dataBR(c["fim"]) : "") : "sem data de início";
  return {
    id: String(f["id"] ?? ""),
    nome: String(f["nomeFantasia"] || f["nome"] || f["razaoSocial"] || "Sem nome"),
    detalhe: [tituloDoContrato(f, papel), vigencia, f["situacao"] && f["situacao"] !== "ativo" ? papel + " inativo" : ""].filter(Boolean).join(" · "),
    estado: ocultos ? "Dados ocultos" : faltas.length ? "Incompleto" : "Completo",
    aviso: ocultos ? AVISO_OCULTO : faltas.length ? avisoDeFaltas(faltas) : ""
  };
}

/** O documento pronto para ver e imprimir. A assinatura é feita no papel: aqui só os nomes. */
export type Assinatura = { parte: string; nome: string; quem: string };
export type DocumentoResposta = { titulo: string; secoes: Secao[]; assinaturas: Assinatura[] };
export function montarDocumento(f: Obj, papel: Papel, ctx: ContextoDoContrato): DocumentoResposta {
  const p = partesDoContrato(f, papel, ctx);
  const assina = (parte: string, x: Parte): Assinatura => ({ parte, nome: x.nome, quem: [x.representante, x.cargo].filter(Boolean).join(" — ") });
  return { titulo: tituloDoContrato(f, papel), secoes: secoesContrato(f, papel, ctx), assinaturas: [assina("Contratante", p.contratante), assina("Contratado", p.contratado)] };
}
