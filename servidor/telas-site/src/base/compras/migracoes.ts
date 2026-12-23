// Arrumações dos dados antigos do Compras, uma vez por documento (a marca fica em d.migracoes). Era parte de dist/compras/dominio.js;
// migração para TypeScript, 23/12/2026, mesma conta: nenhuma chave, marca ou formato mudou.
import { categoriaDe } from "@cicluz/shared/fornecedores.ts";

type Texto = string | null | undefined;
type Campos = Record<string, unknown>;
type Endereco = Campos | null | undefined;
export type FornecedorGuardado = Campos & {
  id: string;
  nome?: string;
  ramo?: Texto;
  categoria?: Texto;
  categoriaId?: Texto;
  categorias?: string[];
  nascimento?: Texto;
  vendedorNascimento?: Texto;
  vendedorAniversario?: unknown;
  contatoNome?: Texto;
  whatsapp?: Texto;
  email?: Texto;
  endereco?: Endereco;
  financeiro?: Campos | null;
  representante?: Campos | null;
  prestadores?: Campos[];
  contrato?: Campos | null;
};
/** O documento guardado, no pedaço que as arrumações leem. */
export type DocumentoParaMigrar = {
  migracoes?: Campos;
  fornecedores?: FornecedorGuardado[];
  categoriasFornecedor?: unknown;
  funcoesPrestador?: unknown;
  clientes?: Campos[];
  empresas?: unknown;
  empresa?: unknown;
};
const feita = (d: DocumentoParaMigrar, marca: string) => Boolean(d.migracoes && d.migracoes[marca]);
const marcar = (d: DocumentoParaMigrar, marca: string, valor: unknown = 1) => {
  d.migracoes = { ...(d.migracoes || {}), [marca]: valor };
};

/**
 * Marca ramoFornecedor (Rodrigo, 15/11/2026): o texto livre que o cadastro antigo chamava de "categoria" (Bebidas, Laticínios,
 * Mercearia…) é o ramo do fornecedor e passa para f.ramo. Também desfaz a lista de categorias que existiu só naquele dia: quem tinha
 * categoriaId recebe como ramo o nome que estava na lista. Nada é classificado como Produto ou Serviço aqui: f.categorias fica vazio até
 * alguém escolher. A lista antiga d.categoriasFornecedor, se existir, fica no dado sem uso.
 */
export function migrarRamoFornecedor(d: DocumentoParaMigrar) {
  if (feita(d, "ramoFornecedor")) return;
  const lista = (Array.isArray(d.categoriasFornecedor) ? d.categoriasFornecedor : []) as { id: string; nome: string }[];
  for (const f of d.fornecedores || []) {
    const daLista = f.categoriaId ? lista.find((c) => c.id === f.categoriaId) : null;
    f.ramo = String(f.ramo || f.categoria || (daLista && daLista.nome) || "").trim();
    delete f.categoria;
    delete f.categoriaId;
  }
  marcar(d, "ramoFornecedor");
}

/** Quantas vezes o id aparece na chave dada, em qualquer nível do dado. */
function contarVinculos(dado: unknown, chave: string, id: string): number {
  if (!dado || typeof dado !== "object") return 0;
  let n = 0;
  for (const [k, v] of Object.entries(dado)) n += k === chave && v === id ? 1 : contarVinculos(v, chave, id);
  return n;
}
/** Vínculos do fornecedor com produtos no documento do Compras: catálogo, histórico de compras, cotação e pedido. */
export const vinculosComProdutos = (d: object, fornecedorId: string) =>
  contarVinculos({ ...d, fornecedores: null }, "fornecedorId", fornecedorId);

/**
 * Marca categoriaProdutoFornecedor (Rodrigo, 15/11/2026): o fornecedor que já existia, está ligado a produtos e ainda não tem categoria
 * passa a ser Produto. Quem já tem categoria não é tocado; quem não tem vínculo com produto continua sem.
 */
export function migrarCategoriaProduto(d: DocumentoParaMigrar) {
  if (feita(d, "categoriaProdutoFornecedor")) return;
  for (const f of d.fornecedores || []) {
    if (Array.isArray(f.categorias) && f.categorias.length) continue;
    if (vinculosComProdutos(d, f.id)) f.categorias = ["produto"];
  }
  marcar(d, "categoriaProdutoFornecedor");
}

/**
 * Marca vendedorFornecedor: no cadastro em etapas o contato do fornecedor é o vendedor ou prestador. Só a data de nascimento, que era do
 * fornecedor pessoa física, passa para vendedorNascimento. Nada é apagado sem ir para o campo novo.
 */
export function migrarVendedorFornecedor(d: DocumentoParaMigrar) {
  if (feita(d, "vendedorFornecedor")) return;
  for (const f of d.fornecedores || []) {
    if (f.nascimento && !f.vendedorNascimento) f.vendedorNascimento = f.nascimento;
    delete f.nascimento;
  }
  marcar(d, "vendedorFornecedor");
}

/**
 * Aniversário do vendedor ou prestador. Quem só tem a data completa antiga (vendedorNascimento) mostra o mês e o dia dela; ela continua
 * gravada, sem uso. Campo novo vazio ('') é vazio de verdade (a pessoa apagou).
 */
export function aniversarioVendedor(f: Pick<FornecedorGuardado, "vendedorNascimento" | "vendedorAniversario"> | null) {
  if (!f) return "";
  if (typeof f.vendedorAniversario === "string") return f.vendedorAniversario;
  const nascimento = f.vendedorNascimento || "";
  return /^\d{4}-\d{2}-\d{2}$/.test(nascimento) ? nascimento.slice(5) : "";
}
/** Lista inicial de funções do prestador; depois dela, a lista cresce pelo "Acrescentar opção" do cadastro. */
export const FUNCOES_PRESTADOR_INICIAIS = [
  "Advogado",
  "Advogado trabalhista",
  "Advogado tributarista",
  "Departamento pessoal",
  "Contador",
  "Mecânico",
  "Mecânico de máquinas",
  "Mecânico de refrigeração",
  "Mecânico eletricista",
  "Eletricista",
  "Pintor",
  "Marceneiro",
  "Carpinteiro",
  "Serralheiro",
  "Encanador",
  "Pedreiro",
  "Técnico de informática",
  "Dedetizador",
];
/** Id da função inicial a partir do nome: igual em todo aparelho, para dois aparelhos não criarem a mesma função duas vezes. */
export const idFuncaoPrestador = (nome: string) =>
  "fp-" +
  nome
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
/**
 * Marca prestadoresFornecedor (Rodrigo, 15/11/2026): (1) cria o cadastro d.funcoesPrestador com a lista inicial, se vazio; (2) no
 * fornecedor de categoria Serviço, o contato único vira o Prestador 1. Os campos de contato do fornecedor continuam como estão e seguem
 * espelhando o primeiro prestador.
 */
export function migrarPrestadoresFornecedor(d: DocumentoParaMigrar) {
  if (feita(d, "prestadoresFornecedor")) return;
  if (!Array.isArray(d.funcoesPrestador) || !d.funcoesPrestador.length)
    d.funcoesPrestador = FUNCOES_PRESTADOR_INICIAIS.map((nome) => ({ id: idFuncaoPrestador(nome), nome, ativa: true }));
  for (const f of d.fornecedores || []) {
    if (categoriaDe(f) !== "servico" || (Array.isArray(f.prestadores) && f.prestadores.length)) continue;
    f.prestadores = [
      {
        id: "pr-" + f.id,
        nome: String(f.contatoNome || ""),
        whatsapp: String(f.whatsapp || ""),
        email: String(f.email || ""),
        aniversario: aniversarioVendedor(f),
        funcoes: [],
      },
    ];
  }
  marcar(d, "prestadoresFornecedor");
}

/**
 * Marca contratoFinanceiro (Rodrigo, 16/11/2026): quem já tinha início, fim, valor ou observações do contrato passa a ter contrato.tem =
 * true, para os dados continuarem à vista no quadro "Tem contrato?".
 */
export function migrarContratoFinanceiro(d: DocumentoParaMigrar) {
  if (feita(d, "contratoFinanceiro")) return;
  for (const f of d.fornecedores || []) {
    const c = f.contrato;
    if (!c || typeof c !== "object" || typeof c["tem"] === "boolean") continue;
    c["tem"] = Boolean(c["inicio"] || c["fim"] || c["valorCentavos"] != null || String(c["observacoes"] || "").trim());
  }
  marcar(d, "contratoFinanceiro");
}

/**
 * Marca nomesPadrao (Rodrigo, 17/11/2026): os nomes e endereços JÁ GRAVADOS em fornecedores, clientes e empresas entram no padrão de nomes
 * do sistema, e os e-mails ficam em minúsculas. Cada valor trocado fica guardado em d.migracoes.nomesPadrao.antes como [onde, campo, valor
 * antigo], para poder ser desfeito. formatar: a regra central de nomes; sem ela, não faz nada e não marca. Produtos ficam de fora.
 */
export function migrarNomesPadrao(
  d: DocumentoParaMigrar,
  formatar: ((nome: string) => string) | undefined,
  agora?: string,
) {
  if (typeof formatar !== "function" || feita(d, "nomesPadrao")) return;
  const antes: [string, string, string][] = [];
  const troca = (obj: unknown, campo: string, onde: string, novoDe: (v: string) => string) => {
    const o = obj as Campos | null | undefined;
    const valor = o?.[campo];
    if (!o || typeof valor !== "string" || !valor.trim()) return;
    const novo = novoDe(valor.trim());
    if (novo !== valor) {
      antes.push([onde, campo, valor]);
      o[campo] = novo;
    }
  };
  const nome = (obj: unknown, campo: string, onde: string) => troca(obj, campo, onde, formatar);
  const mail = (obj: unknown, onde: string) => troca(obj, "email", onde, (v) => v.toLocaleLowerCase("pt-BR"));
  const endereco = (e: unknown, onde: string) =>
    ["logradouro", "complemento", "bairro", "cidade"].forEach((c) => nome(e, c, onde + ".endereco"));
  const contato = (c: unknown, onde: string) => {
    nome(c, "nome", onde);
    mail(c, onde);
  };
  for (const f of d.fornecedores || []) {
    const o = "fornecedor:" + f.id;
    ["nome", "razaoSocial", "contatoNome"].forEach((c) => nome(f, c, o));
    mail(f, o);
    endereco(f.endereco, o);
    contato(f.financeiro, o + ".financeiro");
    contato(f.representante, o + ".representante");
    (f.prestadores || []).forEach((p) => contato(p, o + ".prestador:" + p["id"]));
  }
  for (const c of d.clientes || []) {
    const o = "cliente:" + c["id"];
    ["nome", "razaoSocial", "nomeFantasia", "contatoNome"].forEach((k) => nome(c, k, o));
    mail(c, o);
    endereco(c["endereco"], o);
    contato(c["financeiro"], o + ".financeiro");
    contato(c["representante"], o + ".representante");
  }
  const empresas = (Array.isArray(d.empresas) ? d.empresas : d.empresa ? [d.empresa] : []) as Campos[];
  for (const e of empresas) {
    const o = "empresa:" + (e["id"] || "matriz");
    ["razaoSocial", "nomeFantasia"].forEach((k) => nome(e, k, o));
    endereco(e["endereco"], o);
    ((e["responsaveis"] || []) as Campos[]).forEach((r) => {
      const or = o + ".responsavel:" + r["id"];
      ["nome", "nacionalidade", "profissao"].forEach((k) => nome(r, k, or));
      mail(r, or);
      endereco(r["endereco"], or);
    });
  }
  marcar(d, "nomesPadrao", { em: agora || new Date().toISOString(), antes });
}
