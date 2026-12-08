import { z } from "zod";

// MER - Locais de Produção (migração para React, entrega 2, 08/12/2026; tabelas da 0053). Produção Inteligente, P-71 F2 (01/12/2026):
// - local de produção (a cozinha): onde fica (nó da árvore de locais), a unidade dona (empresa de Configurações › Empresa) e o modelo:
//   UNIFICADA atende as unidades marcadas; INDIVIDUAL, só a própria;
// - regra por vínculo: como a produção passa de uma unidade para outra (transferência interna ou compra e venda com nota fiscal). Só
//   configuração: nada aqui emite documento nem lança dinheiro;
// - equipe da produção: quantas pessoas de cada cargo (pelo NOME do cargo: o cadastro de cargos do S2 não tem id fixo).
// As mesmas regras de dist/producao/dominio.js (validarLocalProducao, regrasVinculo, unidadesAtendidas), agora também no servidor.

export const MODELOS_LOCAL = [
  ["unificada", "Unificada (atende várias unidades)"],
  ["individual", "Individual (só a própria unidade)"]
] as const;
export const TRATAMENTOS_VINCULO = [
  ["transferencia", "Transferência interna"],
  ["compra_venda", "Compra e venda (com nota fiscal)"]
] as const;
/** Os tipos de vínculo de Configurações › Empresa (dist/acessos/empresa.js, VINCULOS), na mesma ordem. */
export const VINCULOS_EMPRESA = [
  ["matriz", "Matriz"],
  ["filial", "Filial"],
  ["grupo", "Empresa do mesmo grupo"],
  ["franquia", "Franquia"],
  ["parceira", "Loja parceira"],
  ["associado", "Associado"]
] as const;
export type ModeloLocal = (typeof MODELOS_LOCAL)[number][0];
export type TratamentoVinculo = (typeof TRATAMENTOS_VINCULO)[number][0];
export type VinculoEmpresa = (typeof VINCULOS_EMPRESA)[number][0];

/** Padrão pelo exemplo da especificação: matriz e filial = transferência; franquia e parceira = compra e venda; o resto, a definir. */
export const REGRAS_VINCULO_PADRAO: Partial<Record<VinculoEmpresa, TratamentoVinculo>> = {
  matriz: "transferencia",
  filial: "transferencia",
  franquia: "compra_venda",
  parceira: "compra_venda"
};
/** Regras em uso: as gravadas por cima do padrão ("" = a definir, escolhido pela pessoa). */
export function regrasComPadrao(gravadas: Partial<Record<VinculoEmpresa, TratamentoVinculo | "">>): Record<VinculoEmpresa, TratamentoVinculo | ""> {
  return Object.fromEntries(VINCULOS_EMPRESA.map(([v]) => [v, v in gravadas ? (gravadas[v] ?? "") : (REGRAS_VINCULO_PADRAO[v] ?? "")])) as Record<VinculoEmpresa, TratamentoVinculo | "">;
}

/** Chave do nome para não repetir (sem acento, sem caixa, espaços juntos): "Cozinha  Central" = "cozinha central". */
export const chaveDoNomeLocal = (s: string) =>
  s.replace(/\s+/g, " ").trim().normalize("NFD").replace(/[̀-ͯ]/g, "").toLocaleLowerCase("pt-BR");

const idTexto = z.string().trim().min(1).max(80);
export const localProducaoSchema = z.object({
  nome: z.string().trim().min(2, "Informe o nome do local de produção (ex.: Cozinha Central).").max(60, "Nome com até 60 letras."),
  localId: z.string().trim().min(1, "Escolha onde fica (área ou setor da árvore de locais).").max(80),
  unidadeId: idTexto.nullable(),
  modelo: z.enum(["unificada", "individual"], { message: "Escolha o modelo: unificada ou individual." }),
  atende: z.array(idTexto).max(200),
  ativo: z.boolean()
});
export const localProducaoEdicaoSchema = localProducaoSchema.extend({ versao: z.number().int().min(1) });
export type LocalProducaoEntrada = z.infer<typeof localProducaoSchema>;

export const regrasVinculoSchema = z.object({
  regras: z.partialRecord(z.enum(["matriz", "filial", "grupo", "franquia", "parceira", "associado"]), z.enum(["transferencia", "compra_venda", ""]))
});
export const equipeProducaoSchema = z.object({
  equipe: z.record(
    z.string().trim().min(1).max(80),
    z.number({ message: "Informe um número inteiro de pessoas." }).int("Informe um número inteiro de pessoas.").min(0).max(200, "De 0 a 200 pessoas por cargo.")
  )
});
/** O nome do cargo como a equipe guarda (o cronograma casa assim): maiúsculas, sem espaços nas pontas. */
export const chaveDoCargo = (s: string) => s.trim().toLocaleUpperCase("pt-BR");

/** Unidades que o local atende: a própria (individual) ou as marcadas (unificada). */
export function unidadesAtendidas(l: { modelo: string; unidadeId: string | null; atende: readonly string[] }): string[] {
  return l.modelo === "individual" ? (l.unidadeId ? [l.unidadeId] : []) : [...new Set(l.atende)];
}

/**
 * O que o Zod não confere: nome repetido e as unidades (empresas de Configurações › Empresa). '' = em ordem. Sem empresas cadastradas,
 * o local fica sem unidade (como na tela de antes). Na individual, a lista "atende" não vale (fica vazia).
 */
export function conferirLocal(
  l: LocalProducaoEntrada,
  { id, existentes, empresas }: { id?: string | undefined; existentes: readonly { id: string; nome: string }[]; empresas: readonly string[] }
): string {
  if (existentes.some((x) => x.id !== id && chaveDoNomeLocal(x.nome) === chaveDoNomeLocal(l.nome))) return `Já existe um local de produção com o nome "${l.nome.trim()}".`;
  if (!empresas.length) return "";
  if (!l.unidadeId) return "Escolha a unidade (empresa) dona da cozinha.";
  if (!empresas.includes(l.unidadeId)) return "A unidade escolhida não existe mais em Configurações › Empresa.";
  if (l.modelo === "unificada") {
    if (!l.atende.length) return "Marque as unidades que esta cozinha atende.";
    if (l.atende.some((x) => !empresas.includes(x))) return "Uma unidade marcada não existe mais em Configurações › Empresa.";
  }
  return "";
}

export type LocalProducao = {
  id: string;
  nome: string;
  localId: string;
  unidadeId: string | null;
  modelo: ModeloLocal;
  atende: string[];
  ativo: boolean;
  versao: number;
  /** Quantos produtos usam a cozinha (MER - Produção do Produto): usada não se exclui, inativa. */
  usos: number;
};
export type LocaisProducaoResposta = {
  locais: LocalProducao[];
  regras: Record<VinculoEmpresa, TratamentoVinculo | "">;
  equipe: Record<string, number>;
  podeEditar: boolean;
};
