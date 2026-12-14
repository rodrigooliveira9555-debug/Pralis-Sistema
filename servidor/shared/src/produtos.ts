import { z } from "zod";
import type { ChavePermissao } from "./acessos.ts";

// Produtos no servidor (docs/PRODUTOS_NO_SERVIDOR_PLANO.md). Contrato da API e regras puras usadas pela API.
// Produtos no servidor (docs/PRODUTOS_NO_SERVIDOR_PLANO.md). Contrato da API e regras puras usadas pela API.
// As regras de casar grupo/local por nome moram em produto/importacao.ts (a mesma fonte da importação do app).

/* ---------- Permissões (decisão do Zé, 09/11/2026: as de Compras) ---------- */
export const PERMISSAO_VER_PRODUTOS: ChavePermissao[] = ["compras_visualizar"];
// Quem trabalha em Compras (solicita, cota, aprova ou recebe) mantém o cadastro, como na tela de hoje.
export const PERMISSAO_EDITAR_PRODUTOS: ChavePermissao[] = ["compras_solicitar", "compras_cotar", "compras_aprovar", "compras_receber"];
// Importar do app de produtos e revincular continuam só do administrador (como na tela de hoje).

/* ---------- Normalização e casamento por nome ----------
   Fonte única em produto/importacao.ts (sem zod): o servidor, a tela nova e a cópia gerada do site usam as mesmas funções. */
import { limparNome } from "./produto/importacao.ts";
export { UNIDADES_DE_ESTOQUE, unidadeDeEstoque } from "./produto/importacao.ts";
export { limparNome, separarGrupo, casarGrupo, casarLocal, type GrupoParaCasar, type LocalParaCasar } from "./produto/importacao.ts";

/* ---------- Contrato ---------- */
const TETO = 99_999_999_999;
// Decimal não negativo com no máximo `casas` casas, como número ou texto com ponto. Sai como TEXTO (numeric).
function decimal(casas: number, rotulo: string) {
  const formato = new RegExp(`^\\d+(\\.\\d{1,${casas}})?$`);
  return z
    .union([z.number(), z.string().trim()])
    .transform((v) => (typeof v === "number" ? (Number.isFinite(v) ? String(v) : "x") : v))
    .refine((v) => formato.test(v), `${rotulo}: use no máximo ${casas} casas decimais`)
    .refine((v) => Number(v) <= TETO, `${rotulo}: valor grande demais`);
}
const opcional = <T extends z.ZodType>(s: T) => s.nullable().optional();
const texto = (max: number) => z.string().trim().max(max);
const LIMITE_DADOS = 200_000; // foto em data URL de 320 px cabe com folga

const dadosSchema = z
  .record(z.string(), z.unknown())
  .refine((d) => JSON.stringify(d).length <= LIMITE_DADOS, "Cadastro grande demais (a foto pode estar grande demais)");

const camposProduto = {
  nome: texto(200).min(1, "Informe o nome"),
  descricao: texto(300).min(1, "Informe a descrição"),
  marca: opcional(texto(120)),
  codigoBarras: opcional(texto(60)),
  tipo: z.enum(["revenda", "transformacao"]),
  status: z.enum(["ativo", "inativo"]),
  liberadoCompra: z.boolean(),
  grupoId: opcional(texto(80)),
  subgrupoId: opcional(texto(80)),
  localId: opcional(texto(80)),
  custo: opcional(decimal(2, "Custo")),
  margem: opcional(decimal(6, "Margem")),
  precoVenda: opcional(decimal(2, "Preço de venda")),
  calculoAutomatico: z.boolean(),
  dados: dadosSchema.default({}),
  // Ponto de vínculo do responsável (P-72, resposta 9); o módulo Gestão de Pessoas ainda não existe.
  setorResponsavelId: opcional(texto(80)),
  cargoResponsavelId: opcional(texto(80)),
  // P-76 (seção 9, G2.01 a G2.03 e G2.08): o que o produto é (pode ser mais de um) e se é transferível. Sem o campo, fica como está
  // (no produto novo, a regra de marcacoesPadrao).
  vendido: z.boolean().optional(),
  insumo: z.boolean().optional(),
  materialUso: z.boolean().optional(),
  transferivel: z.boolean().optional(),
  // Locais de venda (passo 6, 0027): ids dos balcões e vitrines do Patrimônio, em ordem. Sem o campo, os que estão ficam.
  locaisVendaIds: z
    .array(texto(80).min(1))
    .max(10, "No máximo 10 locais de venda")
    .refine((ids) => new Set(ids).size === ids.length, "O mesmo local de venda está repetido")
    .optional()
};
export const produtoCriacaoSchema = z.object(camposProduto);
export const produtoEdicaoSchema = z.object({ ...camposProduto, versao: z.number().int().positive() });
export type ProdutoCriacao = z.infer<typeof produtoCriacaoSchema>;
export type ProdutoEdicao = z.infer<typeof produtoEdicaoSchema>;

// Produto vindo do app de produtos (já no formato do S2, montado pela tela a partir do Backup XLSX).
export const produtoImportadoSchema = z.object({
  ...camposProduto,
  liberadoCompra: z.boolean().optional(),
  codigoInterno: texto(20).regex(/^\d+$/, "Código interno só com números"),
  appId: texto(80).min(1),
  appLojaId: opcional(texto(80)),
  origemGrupo: opcional(texto(200)),
  origemLocais: z.array(texto(120)).max(10).default([])
});
export const importacaoProdutosSchema = z.object({
  produtos: z.array(produtoImportadoSchema).min(1).max(500, "Mande no máximo 500 produtos por lote"),
  maiorCodigoApp: z.number().int().nonnegative().max(699_999)
});
export type ProdutoImportado = z.infer<typeof produtoImportadoSchema>;

// Transferência dos produtos que estavam no aparelho (cicluz-compras-v1 + arquivo de inativos) para a tabela,
// uma vez por empresa. Mesmo id e mesmo código; NUNCA sobrescreve o que já está no servidor.
export const produtoTransferidoSchema = z.object({
  ...camposProduto,
  id: texto(80).min(1),
  // Produto antigo do S2 sem código interno: o servidor dá o próximo código (mesma regra da criação).
  codigoInterno: opcional(texto(20)),
  appId: opcional(texto(80)),
  appLojaId: opcional(texto(80))
});
export const transferenciaProdutosSchema = z.object({
  produtos: z.array(produtoTransferidoSchema).max(500, "Mande no máximo 500 produtos por lote"),
  maiorCodigo: z.number().int().nonnegative().max(699_999),
  // Último pedido, sem produtos: o catálogo do servidor passa a valer. A tela só conclui se TODOS chegaram.
  concluir: z.boolean().default(false)
});
export type TransferenciaProdutos = z.infer<typeof transferenciaProdutosSchema>;
export type ImportacaoProdutos = z.infer<typeof importacaoProdutosSchema>;

export const ORDENS_PRODUTOS = ["recentes", "nome", "codigo"] as const;
export const listarProdutosSchema = z.object({
  busca: z.string().trim().max(120).optional(),
  status: z.enum(["ativo", "inativo", "todos"]).default("ativo"),
  tipo: z.enum(["revenda", "transformacao"]).optional(),
  grupoId: z.string().trim().max(80).optional(),
  vinculo: z.enum(["sem_vinculo", "sem_grupo", "sem_local"]).optional(),
  ordem: z.enum(ORDENS_PRODUTOS).default("recentes"),
  pagina: z.coerce.number().int().min(1).default(1),
  tamanho: z.coerce.number().int().min(1).max(100).default(12)
});
export type FiltroProdutos = z.infer<typeof listarProdutosSchema>;

/** G3.05 (P-72 resposta 11): o arredondamento do preço sugerido, por empresa, em centavos (1 = só nos centavos; 5 = R$ 0,05). */
export const parametrosProdutosSchema = z.object({ arredondamentoPreco: z.number().int().min(1, "De 1 a 100 centavos").max(100, "De 1 a 100 centavos") });
export type ParametrosProdutos = z.infer<typeof parametrosProdutosSchema>;

export type ProdutoResposta = {
  id: string;
  codigoInterno: string;
  codigoBarras: string | null;
  nome: string;
  descricao: string;
  marca: string | null;
  tipo: "revenda" | "transformacao";
  status: "ativo" | "inativo";
  liberadoCompra: boolean;
  grupoId: string | null;
  subgrupoId: string | null;
  localId: string | null;
  custo: string | null;
  margem: string | null;
  precoVenda: string | null;
  calculoAutomatico: boolean;
  dados: Record<string, unknown>;
  appId: string | null;
  versao: number;
  semGrupo: boolean;
  semLocal: boolean;
  // Passo 3 da Ficha do Produto (0025): origem e papel saem do GRUPO (regra abaixo); a situação da ficha só no fabricado.
  origem: OrigemProduto;
  papelProducao: PapelProducao | null;
  situacaoFicha: "pendente" | "basica" | "completa" | null;
  /** Ficha, B6: prazo para completar a ficha (AAAA-MM-DD), só no fabricado. */
  prazoFicha: string | null;
  setorResponsavelId: string | null;
  cargoResponsavelId: string | null;
  vendido: boolean;
  insumo: boolean;
  materialUso: boolean;
  transferivel: boolean;
  // Fora da regra (P-72, resposta 6): nada trava agora; a lista mostra o alerta até alguém editar e corrigir.
  nomeComNumero: boolean;
  barrasRepetido: boolean;
  locaisVendaIds: string[];
  atualizadoEm: string;
  // Só na resposta de criar e editar: quantos compromissos a promoção agendada deixou na Agenda e o que a Agenda recusou.
  agenda?: { total: number; falhas: string[] };
};

/**
 * P-76 (Zé, 07/12/2026: "pela origem e pelo uso"), a mesma regra da migration 0046: vendido = o fabricado final e o comprado com preço de
 * venda; insumo = o fabricado base. Embalagem ou material de uso só quem marcar. Vale para o produto novo que não diz o que é.
 */
export function marcacoesPadrao(p: { origem: string; papelProducao: string | null; precoVenda: unknown }): { vendido: boolean; insumo: boolean } {
  const fabricado = p.origem === "fabricado";
  return {
    vendido: fabricado ? p.papelProducao === "final" : (Number(p.precoVenda) || 0) > 0,
    insumo: fabricado && p.papelProducao === "base"
  };
}

/**
 * P-92 (chamada com o Rodrigo, 11/12/2026: "ele pode ser os dois"): entra em outra ficha como base o fabricado base e o fabricado final
 * marcado também como Transformação / base (insumo). Uma regra só para a tela e para o servidor.
 */
export function serveDeBase(p: { origem: string; papelProducao?: string | null; papel?: string | null; insumo?: boolean | null }): boolean {
  const papel = p.papelProducao ?? p.papel ?? null;
  return p.origem === "fabricado" && (papel === "base" || p.insumo === true);
}

/* ---------- Origem do produto: comprado ou fabricado (Ficha do Produto, passo 3) ---------- */
export type OrigemProduto = "comprado" | "fabricado";
export type PapelProducao = "final" | "base";
// O grupo de mercadorias diz se o produto é fabricado e qual o papel: a marca `papelProducao` do grupo (no documento
// cicluz-financial-hierarchy-v1, posta pela migração dos grupos em groups.js), lida pelo ID do grupo. Ponte, só até a
// marca chegar ao documento: os nomes de antes e os de agora (P-72, resposta 4).
const NOMES_DOS_GRUPOS: Record<PapelProducao, readonly string[]> = {
  final: ["FAB. PROPRIA", "FAB. PROPRIA PROD FINAL"],
  base: ["FAB. PROPRIA BASE", "FAB. PROPRIA PROD BASE"]
};
type GrupoDaArvore = { id?: unknown; name?: unknown; papelProducao?: unknown };
/** Papel na produção de cada grupo de mercadorias (id → final | base), a partir do documento da árvore de grupos. */
export function papeisDosGrupos(hierarquia: unknown): Map<string, PapelProducao> {
  const grupos = (hierarquia as { mercadorias?: unknown } | null)?.mercadorias;
  const lista = (Array.isArray(grupos) ? grupos : []) as GrupoDaArvore[];
  const papeis = new Map<string, PapelProducao>();
  const marcados = lista.filter((g) => g.papelProducao === "final" || g.papelProducao === "base");
  for (const g of marcados) if (typeof g.id === "string") papeis.set(g.id, g.papelProducao as PapelProducao);
  if (marcados.length) return papeis;
  for (const g of lista) {
    const nome = limparNome(g.name);
    const papel = (Object.keys(NOMES_DOS_GRUPOS) as PapelProducao[]).find((p) => NOMES_DOS_GRUPOS[p].includes(nome));
    if (papel && typeof g.id === "string") papeis.set(g.id, papel);
  }
  return papeis;
}
/**
 * Origem, papel e situação da ficha de um produto pelo grupo dele. O fabricado nasce com a ficha PENDENTE (não gera ordem
 * de produção até a ficha ficar completa, RN02) e mantém a situação que já tinha enquanto continuar fabricado.
 */
export function origemPeloGrupo(
  grupoId: string | null | undefined,
  papeis: Map<string, PapelProducao>,
  situacaoAtual: "pendente" | "basica" | "completa" | null = null
): { origem: OrigemProduto; papelProducao: PapelProducao | null; situacaoFicha: "pendente" | "basica" | "completa" | null } {
  const papel = grupoId ? papeis.get(grupoId) : undefined;
  if (!papel) return { origem: "comprado", papelProducao: null, situacaoFicha: null };
  return { origem: "fabricado", papelProducao: papel, situacaoFicha: situacaoAtual ?? "pendente" };
}
/** RN03: o nome do produto não leva número (peso e unidade vêm na pergunta seguinte). */
export const nomeTemNumero = (nome: string) => /\d/.test(nome);

/**
 * RN03 ampliada (pedido do Zé, 08/12/2026): o nome também não leva unidade de medida, por extenso nem abreviada. Lista das variações,
 * sem acento e em minúsculas (a conferência tira acento, maiúscula e pontuação: "KG.", "Kg", "kgs", "quilos" e "Grs" caem todos).
 * Só a palavra inteira conta ("Leite" não é "l"; "Milho" não é "mi"). Fora da lista, de propósito:
 * - número por extenso ("Três Leites", "Mil Folhas" são nomes de produto);
 * - embalagem (caixa, pacote, fardo, galão: é outra pergunta, e aparece em nome de produto, como "Caixa conjugada");
 * - letra solta "m" e "u" ("M&M'S" viraria m + m + s).
 */
export const UNIDADES_PROIBIDAS_NO_NOME: readonly string[] = [
  // quilo
  "k", "kg", "kgs", "kgr", "kilo", "kilos", "quilo", "quilos", "kilograma", "kilogramas", "quilograma", "quilogramas",
  // grama e miligrama
  "g", "gr", "grs", "grm", "grms", "gm", "gms", "grama", "gramas", "mg", "mgs", "miligrama", "miligramas",
  // tonelada
  "ton", "tons", "tonelada", "toneladas",
  // litro, mililitro, centilitro, decilitro
  "l", "lt", "lts", "ltr", "ltrs", "litro", "litros", "ml", "mls", "mililitro", "mililitros", "cl", "centilitro", "centilitros",
  "dl", "decilitro", "decilitros", "cc",
  // unidade
  "un", "und", "unds", "unid", "unids", "unidade", "unidades",
  // dúzia e milheiro
  "dz", "dzs", "duzia", "duzias", "mi", "milheiro", "milheiros",
  // comprimento
  "mt", "mts", "metro", "metros", "cm", "cms", "centimetro", "centimetros", "mm", "milimetro", "milimetros",
  // medidas importadas
  "oz", "onca", "oncas", "lb", "lbs", "libra", "libras"
];
const PROIBIDAS = new Set(UNIDADES_PROIBIDAS_NO_NOME);
const semAcentoMinusculo = (t: string) => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
/** As unidades de medida que aparecem no nome (palavras inteiras). */
export function unidadesNoNome(nome: string): string[] {
  return semAcentoMinusculo(nome).split(/[^a-z]+/).filter((p) => PROIBIDAS.has(p));
}
/** O nome está fora da RN03: tem número ou unidade de medida. */
export const nomeForaDaRegra = (nome: string) => nomeTemNumero(nome) || unidadesNoNome(nome).length > 0;
export const AVISO_NOME_SEM_MEDIDA = "Sem número e sem unidade de medida no nome: peso e unidade vêm na pergunta seguinte.";
/**
 * Enquanto a pessoa digita: o número sai na hora; a unidade de medida sai quando a palavra termina (veio espaço ou pontuação depois).
 * `final` (ao sair do campo e ao salvar) tira também a última palavra. Espaços repetidos viram um.
 */
export function limparNomeDoProduto(texto: string, final = false): { nome: string; tirou: boolean } {
  const semNumero = texto.replace(/\d+/g, "");
  // Palavras e o que vem entre elas; a última palavra só conta se o texto terminar depois dela (ou se for o final).
  const partes = semNumero.split(/([^A-Za-zÀ-ÿ]+)/);
  let tirouMedida = false;
  const saida = partes.map((parte, i) => {
    if (i % 2 === 1 || !parte) return parte;
    const ultima = i === partes.length - 1;
    if ((final || !ultima) && PROIBIDAS.has(semAcentoMinusculo(parte))) {
      tirouMedida = true;
      return "";
    }
    return parte;
  });
  let nome = saida.join("").replace(/\s{2,}/g, " ");
  if (final) nome = nome.trim();
  else nome = nome.replace(/^\s+/, "");
  return { nome, tirou: tirouMedida || semNumero !== texto };
}
export type PaginaProdutos = {
  itens: ProdutoResposta[];
  total: number;
  pagina: number;
  paginas: number;
  contagens: { ativos: number; inativos: number; semVinculo: number; semGrupo: number; semLocal: number };
};

/* ---------- Reimportação: o que é do S2 não volta ao valor do app ---------- */
// No `dados`, estes campos são do S2 (não existem no app) e sobrevivem à reimportação.
// O que só o S2 escreve em `dados` (o app de produtos não tem): a reimportação do app mantém. Preço por canal, lugares e histórico de
// nomes entraram em 04/12/2026 (antes a reimportação os apagava). O resto (o que o app manda) segue o app, inclusive o que ele apagou.
export const DADOS_DO_S2 = ["conversoes", "pesavel", "teclaBalanca", "validadeBalanca", "areaEstoque", "areaVenda", "vinculoManual", "precosCanal", "lugarIds", "historicoNomes"] as const;
/** No fabricado, o que o cadastro do S2 decide dentro de `dados` (foto e estoque mínimo e máximo): a importação do app não troca. */
export const DADOS_DA_FICHA = ["fotoUrl", "estoqueMin", "estoqueMax"] as const;
export type VinculoManual = { grupo?: boolean; local?: boolean };
export function vinculoManualDe(dados: unknown): VinculoManual {
  const v = (dados as { vinculoManual?: unknown } | null)?.vinculoManual;
  return v && typeof v === "object" ? (v as VinculoManual) : {};
}
