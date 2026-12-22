import { z } from "zod";
import { chaveDoNome } from "./pgr.ts";
import { validDate } from "./uniformes-saldo.ts";
import { CONTESTACAO_MAX, DESTINOS, ESTADOS, MOTIVO_MAX, errosDoItem } from "./uniformes-devolucao.ts";
import { CA_REGEX, MSG_JUNTOS, MSG_NUMERO, errosDoCa } from "./uniformes-epi.ts";

// Uniformes no servidor (DP bloco 07a, migration 0041; SQL aprovado pelo Marco em 07/12/2026). Contrato da API /api/dp/uniformes.
// Decisões (Marco, 07/12/2026, pelo recomendado): lançamento e compra não se apagam (só Cancelar, com auditoria); editar marca
// "corrigido"; o que está no aparelho é transferido uma vez pelo administrador (o servidor só grava o que não existe). As regras de
// saldo são as de uniformes-saldo.ts, as mesmas da tela.

export * as Saldo from "./uniformes-saldo.ts";
export * as Cargo from "./uniformes-cargo.ts";
export * as Devolucao from "./uniformes-devolucao.ts";
export * as Epi from "./uniformes-epi.ts";

export const TIPOS = ["entregue", "vendido", "devolvido", "descartado"] as const;
export type Tipo = (typeof TIPOS)[number];
export const SITUACOES = ["ativo", "corrigido", "cancelado"] as const;
export type Situacao = (typeof SITUACOES)[number];
// Vínculo cargo × peça: de 0 a 3 (limite dito pelo Rodrigo, 19/11/2026); 0 = o cargo não usa a peça (não grava linha).
export const MAXIMO_POR_CARGO = 3;

const pecaId = z.string().regex(/^uni-\d{2,}$/, "Peça de uniforme desconhecida.");
const id = z.string().trim().min(1).max(64);
const data = z.string().refine((v) => validDate(v), "Informe uma data válida.");
// Até R$ 100 mil por peça: acima disso é erro de digitação.
const centavos = z.number().int().min(1, "Valor maior que zero.").max(10_000_000, "Valor alto demais.");
const quantidade = z.number().int().min(1, "Quantidade a partir de 1.").max(9999, "Quantidade alta demais.");
const versao = z.number().int().min(1).nullable();
const semRepetir = (itens: { pecaId: string }[]) => new Set(itens.map((i) => i.pecaId)).size === itens.length;
const whatsapp = z.string().regex(/^\d{10,11}$/, "WhatsApp com DDD e número.").nullable();

const itemMovimento = z.object({ pecaId, quantidade, valorUnitarioCentavos: centavos.nullable() });
// Devolução (07c): estado, destino, motivo e contestação de cada peça. O % e o valor sugerido são do servidor (nunca da tela).
const textoOpcional = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .nullable()
    .default(null)
    .transform((v) => v || null);
const itemLancamento = itemMovimento.extend({
  estado: z.enum(ESTADOS).nullable().default(null),
  destino: z.enum(DESTINOS).nullable().default(null),
  motivo: textoOpcional(MOTIVO_MAX),
  contestacao: textoOpcional(CONTESTACAO_MAX)
});
export const movimentoSchema = z
  .object({
    tipo: z.enum(TIPOS),
    data,
    colaboradorId: id,
    devolucaoDe: id.nullable(),
    itens: z.array(itemLancamento).min(1, "Selecione ao menos um uniforme.").max(100),
    // Bloco 07b: entrega acima do máximo do cargo, só com o motivo (e só um administrador grava).
    excecaoMotivo: z.string().trim().min(10, "Motivo da exceção com pelo menos 10 letras.").max(500, "Motivo da exceção com até 500 letras.").nullable().default(null),
    versao
  })
  .refine((v) => semRepetir(v.itens), "Peça repetida no lançamento.")
  .refine((v) => v.excecaoMotivo === null || v.tipo === "entregue", "Só a entrega tem exceção ao máximo do cargo.")
  .refine((v) => v.tipo !== "vendido" || v.itens.every((i) => i.valorUnitarioCentavos !== null), "Informe o valor unitário de cada peça vendida.")
  .refine((v) => v.tipo === "vendido" || v.itens.every((i) => i.valorUnitarioCentavos === null), "Só a venda tem valor unitário.")
  .refine((v) => v.devolucaoDe === null || v.tipo === "devolvido", "Só a devolução tem retirada de origem.")
  .refine(
    (v) => v.tipo === "devolvido" || v.itens.every((i) => !i.estado && !i.destino && !i.motivo && !i.contestacao),
    "Só a devolução tem estado da peça."
  )
  .superRefine((v, ctx) => {
    if (v.tipo !== "devolvido") return;
    for (const i of v.itens) for (const message of errosDoItem(i, i.pecaId)) ctx.addIssue({ code: "custom", message });
  });
export type MovimentoEnvio = z.infer<typeof movimentoSchema>;

const itemCompra = z.object({ pecaId, quantidade, valorUnitarioCentavos: centavos });
export const compraSchema = z
  .object({
    data,
    fornecedorId: id.nullable(),
    fornecedorNome: z.string().trim().max(120).nullable(),
    whatsapp,
    itens: z.array(itemCompra).min(1, "Selecione ao menos um uniforme.").max(100),
    versao
  })
  .refine((v) => semRepetir(v.itens), "Peça repetida na compra.");
export type CompraEnvio = z.infer<typeof compraSchema>;

export const cancelarSchema = z.object({ versao: z.number().int().min(1) });
// Termo de responsabilidade da entrega: a data em que o colaborador assinou (null desfaz a marcação feita por engano).
export const termoSchema = z.object({ data: data.nullable(), versao: z.number().int().min(1) });

// EPI (07d): nº e validade do CA andam juntos. Ausentes (tela antiga em cache) = mantém o que está gravado; null = apaga.
export const pecaSchema = z
  .object({
    estoqueInicial: z.number().int().min(0, "Estoque inicial a partir de 0.").max(999_999).nullable(),
    custoCentavos: centavos.nullable(),
    vendaCentavos: centavos.nullable(),
    caNumero: z.string().trim().regex(CA_REGEX, MSG_NUMERO).nullable().optional(),
    caValidade: data.nullable().optional(),
    // Estoque mínimo (11/12/2026): vazio (null) = sem mínimo. Ausente (tela antiga em cache) = mantém o gravado.
    estoqueMinimo: z.number().int().min(0, "Estoque mínimo a partir de 0.").max(999_999).nullable().optional(),
    versao
  })
  // Os dois ausentes (mantém) ou os dois presentes; presentes, a regra é a de errosDoCa (uniformes-epi.ts).
  .refine(
    ({ caNumero: n, caValidade: d }) =>
      (n === undefined) === (d === undefined) && (n === undefined || errosDoCa({ caNumero: n ?? null, caValidade: d ?? null }).length === 0),
    MSG_JUNTOS
  );
export type PecaEnvio = z.infer<typeof pecaSchema>;

const cargoChave = z.string().trim().min(1).max(200);
const cargoNome = z.string().trim().min(1).max(200);
const itemCargo = z.object({ pecaId, quantidade: z.number().int().min(1).max(MAXIMO_POR_CARGO, "A quantidade vai de 0 a 3.") });
export const cargosSchema = z.object({
  cargos: z
    .array(
      z
        .object({ cargoChave, cargoNome, itens: z.array(itemCargo).max(500), versao })
        .refine((v) => semRepetir(v.itens), "Peça repetida no cargo.")
    )
    .min(1)
    .max(500)
    .refine((l) => new Set(l.map((c) => c.cargoChave)).size === l.length, "Cargo repetido.")
});
export type CargosEnvio = z.infer<typeof cargosSchema>;

/**
 * O cargo cadastrado (não o de referência) fica no uniforme com a chave custom:["nome","cbo"], montada pelo site com o nome já formatado.
 * Devolve o nome do cadastro que ela representa, ou null: compara sem acento nem maiúscula, com o mesmo CBO.
 */
export function nomeDaChaveDeUniforme(chave: string, cadastrados: { nome: string; cbo: string }[]): string | null {
  if (!chave.startsWith("custom:")) return null;
  try {
    const partes: unknown = JSON.parse(chave.slice(7));
    if (!Array.isArray(partes) || typeof partes[0] !== "string") return null;
    const nome = chaveDoNome(partes[0]);
    const cbo = String(partes[1] ?? "");
    return cadastrados.find((c) => chaveDoNome(c.nome) === nome && c.cbo === cbo)?.nome ?? null;
  } catch {
    return null;
  }
}

// Kit próprio da vaga (ficha da vaga, 0071; P-81 D3/D5): substitui o do cargo para quem está no posto. Pelo menos uma peça; para
// voltar ao kit do cargo, apaga-se o da vaga (DELETE com a versão).
export const vagaSchema = z.object({
  itens: z
    .array(itemCargo)
    .min(1, "Escolha pelo menos uma peça, ou use o kit do cargo.")
    .max(500)
    .refine(semRepetir, "Peça repetida na vaga."),
  versao
});
export type VagaEnvio = z.infer<typeof vagaSchema>;
export const exclusaoVagaSchema = z.object({ versao: z.coerce.number().int().min(1) });

// Transferência do aparelho (uma vez, administrador). O que vier com id já gravado é ignorado; pessoa que não existe fica pelo nome.
const importado = { situacao: z.enum(SITUACOES) };
export const importacaoSchema = z.object({
  movimentos: z
    .array(
      z.object({
        id,
        tipo: z.enum(TIPOS),
        data,
        colaboradorId: id.nullable(),
        colaboradorNome: z.string().trim().min(1).max(200),
        cargoNome: z.string().trim().max(200).nullable(),
        devolucaoDe: id.nullable(),
        itens: z.array(itemMovimento).min(1).max(100),
        ...importado
      })
    )
    .max(20_000),
  compras: z
    .array(
      z.object({
        id,
        data,
        fornecedorId: id.nullable(),
        fornecedorNome: z.string().trim().max(120).nullable(),
        whatsapp,
        itens: z.array(itemCompra).min(1).max(100),
        ...importado
      })
    )
    .max(5000),
  pecas: z.array(z.object({ pecaId, estoqueInicial: z.number().int().min(0).max(999_999).nullable(), vendaCentavos: centavos.nullable() })).max(2000),
  cargos: z.array(z.object({ cargoChave, cargoNome, itens: z.array(itemCargo).max(500) })).max(500)
});
export type ImportacaoEnvio = z.infer<typeof importacaoSchema>;

export type PecaEstoque = {
  pecaId: string;
  estoqueInicial: number | null;
  custoCentavos: number | null;
  vendaCentavos: number | null;
  caNumero: string | null;
  caValidade: string | null;
  estoqueMinimo: number | null;
  versao: number;
};
export type CargoUniformes = { cargoChave: string; cargoNome: string; itens: { pecaId: string; quantidade: number }[]; versao: number };
/** Kit próprio de uma vaga: cargoChave = o cargo do posto quando foi gravado (posto que mudou de cargo não usa). */
export type PostoUniformes = { postoId: string; cargoChave: string; itens: { pecaId: string; quantidade: number }[]; versao: number };
export type ItemResposta = {
  pecaId: string;
  quantidade: number;
  valorUnitarioCentavos: number | null;
  // Devolução (07c); null nas outras e nas devoluções antigas.
  estado: string | null;
  destino: string | null;
  motivo: string | null;
  percentualSugerido: number | null;
  valorSugeridoCentavos: number | null;
  contestacao: string | null;
};
export type MovimentoUniforme = {
  id: string;
  tipo: Tipo;
  data: string;
  colaboradorId: string | null;
  colaboradorNome: string;
  cargoNome: string | null;
  devolucaoDe: string | null;
  situacao: Situacao;
  excecaoMotivo: string | null;
  termoAssinadoEm: string | null;
  versao: number;
  criadoEm: string;
  atualizadoEm: string;
  itens: ItemResposta[];
};
export type CompraUniforme = {
  id: string;
  data: string;
  fornecedorId: string | null;
  fornecedorNome: string | null;
  whatsapp: string | null;
  situacao: Situacao;
  versao: number;
  criadoEm: string;
  atualizadoEm: string;
  itens: { pecaId: string; quantidade: number; valorUnitarioCentavos: number }[];
};
export type UniformesResposta = {
  hoje: string;
  podeEditar: boolean;
  podeAutorizarExcecao: boolean;
  pecas: PecaEstoque[];
  cargos: CargoUniformes[];
  postos: PostoUniformes[];
  movimentos: MovimentoUniforme[];
  compras: CompraUniforme[];
};
// Resposta de toda gravação: o estado inteiro de novo (a tela recalcula saldos com ele) e o id gravado, quando houver.
export type GravacaoResposta = UniformesResposta & { id?: string };
export type ImportacaoResposta = UniformesResposta & {
  recebidos: { movimentos: number; compras: number; pecas: number; cargos: number };
  jaExistiam: number;
  semColaborador: number;
};
