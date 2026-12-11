import { z } from "zod";
import { produtoCriacaoComFichaSchema, produtoEdicaoComFichaSchema } from "./ficha.ts";
import { MAX_NIVEIS, type NivelCascata, type SaldoBrutoNivel, type UnidadeNivel } from "./estoque-cascata-regras.ts";

// Estoque em cascata (Bloco D; tabelas da 0073). Contrato da API e esquemas Zod. As regras puras moram em estoque-cascata-regras.ts.
export * from "./estoque-cascata-regras.ts";

const id = z.string().trim().min(1).max(80);
const numeroOuVazio = (rotulo: string) =>
  z.number().finite(`${rotulo}: número inválido`).nonnegative(`${rotulo} não pode ser negativo`).max(1_000_000, `${rotulo}: valor grande demais`).nullable();

/**
 * Um nível como a tela manda, na ordem da cascata (a posição na lista é a ordem). id vazio = nível novo. O último é o estoque do produto:
 * mínimo e máximo dele vêm do cadastro (estoqueMin/estoqueMax) e são ignorados aqui.
 */
export const nivelCascataEntradaSchema = z.object({
  id: id.nullable().default(null),
  nome: z.string().trim().min(1, "Dê um nome ao nível").max(40, "Nome do nível com até 40 letras"),
  minimo: numeroOuVazio("Mínimo").default(null),
  maximo: numeroOuVazio("Máximo").default(null),
  bemId: id.nullable().default(null),
  setorId: id.nullable().default(null),
  tempoAlimentacaoH: z.number().finite().positive("O tempo de alimentação é maior que zero").max(720, "O tempo de alimentação vai até 720 horas").nullable().default(null)
});
export type NivelCascataEntrada = z.infer<typeof nivelCascataEntradaSchema>;
/** Ausente = não mexe; [] = sem cascata (um nível só, o de sempre). */
export const estoqueNiveisSchema = z.array(nivelCascataEntradaSchema).max(MAX_NIVEIS, `A cascata vai até ${MAX_NIVEIS} níveis`);

/** POST /api/produtos e PUT /api/produtos/item/:id: o produto, o Como se pede (Bloco B) e os níveis da cascata (Bloco D). */
export const produtoCriacaoComCascataSchema = produtoCriacaoComFichaSchema.extend({ estoqueNiveis: estoqueNiveisSchema.optional() });
export const produtoEdicaoComCascataSchema = produtoEdicaoComFichaSchema.extend({ estoqueNiveis: estoqueNiveisSchema.optional() });
export type ProdutoCriacaoComCascata = z.infer<typeof produtoCriacaoComCascataSchema>;
export type ProdutoEdicaoComCascata = z.infer<typeof produtoEdicaoComCascataSchema>;

const quantidade = z.number().finite().positive("A quantidade deve ser maior que zero").max(1_000_000, "Quantidade grande demais");

/** Alguém transferiu de um nível para o seguinte. id: gerado pelo aparelho, para a mesma transferência não entrar duas vezes. */
export const transferenciaNivelSchema = z.object({ id, produtoId: id, deNivelId: id, paraNivelId: id, quantidade });
export type TransferenciaNivel = z.infer<typeof transferenciaNivelSchema>;

/** Contagem de um nível de cima (o último é o estoque do produto: conta-se no Compras). A diferença fica registrada. */
export const contagemNivelSchema = z.object({ produtoId: id, nivelId: id, contado: z.number().finite().nonnegative("A contagem não pode ser negativa").max(1_000_000) });
export type ContagemNivel = z.infer<typeof contagemNivelSchema>;

/** A Produção lançou a ordem pronta da base no estoque: entra no nível 1. A origem é a ordem (não entra duas vezes). */
export const entradaNivelSchema = z.object({ produtoId: id, quantidade, origemId: id });
export type EntradaNivel = z.infer<typeof entradaNivelSchema>;

/** GET /api/estoque-cascata: cada produto com cascata, os níveis (o último com o mínimo e o máximo do produto) e o que o banco soma. */
export type CascataDoProduto = {
  produtoId: string;
  nome: string;
  papel: "final" | "base" | null;
  unidade: UnidadeNivel;
  niveis: NivelCascata[];
  brutos: SaldoBrutoNivel[];
};
export type EstoqueCascataResposta = { produtos: CascataDoProduto[]; agora: string };
