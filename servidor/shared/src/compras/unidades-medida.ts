import { z } from "zod";

// Unidades de Medida (Saídas · Mercadorias › Cadastros Geral; migração para React, entrega 11, 21/12/2026; tabela compras_unidades_medida
// da 0092). As siglas do "como se compra" (embalagem e medida de compra), da medida base e das conversões do produto: CX, KG, PCT...
// Antes moravam no documento do Compras (cicluz-compras-v1 › unidades, { id, sigla, nome, ativa }) e as regras em
// dist/compras/telas-produto-extras.js. O produto guarda a SIGLA (não o id): por isso a sigla em uso não se troca nem se exclui; a saída
// é inativar (some das escolhas novas e continua no produto que já a tem).

/** As unidades que o Compras criava na primeira vez (dist/compras/dados.js › UNIDADES_INICIAIS), com o mesmo id ("un-" + sigla). */
export const UNIDADES_INICIAIS: readonly (readonly [string, string])[] = [
  ["UN", "Unidade"],
  ["KG", "Quilo"],
  ["CX", "Caixa"],
  ["FD", "Fardo"],
  ["PC", "Peça"],
  ["SC", "Saco"],
  ["MI", "Milheiro"],
  ["LT", "Litro"],
  ["DZ", "Dúzia"],
  ["G", "Grama"],
  ["ML", "Mililitro"]
];

export const SIGLA_MAXIMO = 6;
export const NOME_UNIDADE_MAXIMO = 40;

/** A sigla como é guardada (a mesma máscara da tela antiga): maiúsculas, só A–Z, 0–9 e "/", até 6. */
export const siglaDaUnidade = (s: unknown) =>
  String(s ?? "")
    .toUpperCase()
    .replace(/[^A-Z0-9/]/g, "")
    .slice(0, SIGLA_MAXIMO);
/** O nome como é guardado: espaços a mais saem. */
export const nomeDaUnidade = (s: unknown) => String(s ?? "").replace(/\s+/g, " ").trim();
/** Id da unidade que nasce nas iniciais (igual ao do Compras, para o documento e a tabela falarem da mesma unidade). */
export const idInicialDaUnidade = (sigla: string) => "un-" + sigla.toLowerCase();

export const unidadeMedidaSchema = z.object({
  sigla: z
    .string()
    .transform(siglaDaUnidade)
    .pipe(z.string().min(1, "Informe a sigla da unidade.")),
  nome: z
    .string()
    .transform(nomeDaUnidade)
    .pipe(
      z
        .string()
        .min(1, "Informe o nome da unidade.")
        .max(NOME_UNIDADE_MAXIMO, `O nome da unidade tem no máximo ${NOME_UNIDADE_MAXIMO} letras.`)
    ),
  ativa: z.boolean()
});
export type UnidadeMedidaEntrada = z.infer<typeof unidadeMedidaSchema>;

/** A unidade como a tela recebe: usos = quantos produtos têm a sigla em algum campo de medida. */
export type UnidadeMedida = { id: string; sigla: string; nome: string; ativa: boolean; usos: number };
export type UnidadesMedidaResposta = { unidades: UnidadeMedida[]; podeEditar: boolean };

/** Ordem da lista (a da tela antiga): as ativas primeiro, cada grupo pela sigla. */
export function ordenarUnidades<T extends { sigla: string; ativa: boolean }>(lista: readonly T[]): T[] {
  return [...lista].sort((a, b) => (a.ativa === b.ativa ? a.sigla.localeCompare(b.sigla, "pt-BR") : a.ativa ? -1 : 1));
}

/** As siglas ativas, na ordem da lista: o que as escolhas de unidade (produto, peça do patrimônio) oferecem. */
export const siglasAtivas = (lista: readonly { sigla: string; ativa: boolean }[]) =>
  ordenarUnidades(lista.filter((u) => u.ativa)).map((u) => u.sigla);

type UnidadeDoDocumento = { id: string; sigla: string; nome: string; ativa: boolean };
/**
 * A lista que a tela antiga guardava (cicluz-compras-v1 › unidades), para a cópia única ao servidor. Mesmo id; a sigla passa pela mesma
 * máscara da tela; nome vazio vira a sigla e nome longo é cortado em 40 (o documento fica como estava: nada se perde). Sigla vazia ou
 * repetida fica de fora (a primeira vale). Também aceita a sigla solta (texto), como o cadastro do bem já lia.
 * Sem lista no documento: as iniciais do Compras, como ele fazia ao abrir (dados.js › UNIDADES_INICIAIS).
 */
export function unidadesVindasDoDocumento(doc: unknown): UnidadeDoDocumento[] {
  const bruto = (doc as { unidades?: unknown } | null)?.unidades;
  const lista: UnidadeDoDocumento[] = [];
  const siglas = new Set<string>();
  for (const item of Array.isArray(bruto) ? (bruto as unknown[]) : []) {
    const u = (typeof item === "string" ? { sigla: item } : (item ?? {})) as { id?: unknown; sigla?: unknown; nome?: unknown; ativa?: unknown };
    const sigla = siglaDaUnidade(u.sigla);
    if (!sigla || siglas.has(sigla)) continue;
    siglas.add(sigla);
    const id = typeof u.id === "string" && u.id.trim() ? u.id.trim().slice(0, 80) : idInicialDaUnidade(sigla);
    const nome = (nomeDaUnidade(u.nome) || sigla).slice(0, NOME_UNIDADE_MAXIMO);
    lista.push({ id, sigla, nome, ativa: u.ativa !== false });
  }
  if (lista.length) {
    // Dois itens com o mesmo id (documento mexido à mão): o segundo ganha um id próprio, para nenhum se perder.
    const ids = new Set<string>();
    for (const u of lista) {
      if (ids.has(u.id)) u.id = `${u.id}-${u.sigla.toLowerCase()}`;
      ids.add(u.id);
    }
    return lista;
  }
  return UNIDADES_INICIAIS.map(([sigla, nome]) => ({ id: idInicialDaUnidade(sigla), sigla, nome, ativa: true }));
}

const CAMPOS_DE_MEDIDA = ["embalagem", "medidaCompra", "unidadeIndividual", "unidade", "vendaUnidade"] as const;
/**
 * As siglas que um produto usa (os dados do cadastro do produto, no formato da tela): embalagem, medida de compra, medida base, unidade
 * de estoque, referência de venda, as conversões e os níveis do "como se compra". A tela antiga olhava os três primeiros e as conversões;
 * os outros entraram depois no produto e também guardam a sigla.
 */
export function siglasDoProduto(dados: unknown): Set<string> {
  const d = (dados ?? {}) as Record<string, unknown>;
  const siglas = new Set<string>();
  const pegar = (v: unknown) => {
    if (typeof v !== "string") return;
    const s = v.trim().toUpperCase();
    if (s) siglas.add(s);
  };
  for (const c of CAMPOS_DE_MEDIDA) pegar(d[c]);
  for (const lista of [d["conversoes"], d["compraNiveis"]]) {
    if (Array.isArray(lista)) for (const x of lista as { unidade?: unknown }[]) pegar(x?.unidade);
  }
  return siglas;
}

/** Quantos produtos usam cada sigla (cada produto conta uma vez por sigla). */
export function usosDasSiglas(produtos: Iterable<unknown>): Map<string, number> {
  const usos = new Map<string, number>();
  for (const p of produtos) for (const s of siglasDoProduto(p)) usos.set(s, (usos.get(s) ?? 0) + 1);
  return usos;
}
