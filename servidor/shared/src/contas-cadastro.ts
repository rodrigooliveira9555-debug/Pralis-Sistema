import { z } from "zod";
import { formatarNomeSistema } from "./nome-sistema.ts";

// CNT - Grupos de Contas (Transferências · Contas / Locais › Cadastros Geral; migração para TypeScript, 22/12/2026). As regras do cadastro
// que morava dentro do dist/index.html (editAccount): nome formatado e único sem diferenciar maiúsculas, referência documental, situação e
// identificador (ícone ou até 3 caracteres). Os dados continuam nos documentos cicluz-ti-groups-v1 (os nomes, na ordem) e
// cicluz-ti-account-details-v1 (o resto, pelo nome); a tabela `contas` é refeita na mesma transação.

export const DOCUMENTOS_CONTA = ["DOC/F", "DOC/NF", "DOC/F/NF"] as const;
export type SituacaoConta = "ATIVA" | "INATIVA";
/** Até 3 caracteres (o que a pessoa enxerga como um caractere), como CicluzIdentity.compact do site. */
export const siglaDaConta = (v: string) =>
  Array.from(new Intl.Segmenter("pt-BR", { granularity: "grapheme" }).segment(v.trim()), (x) => x.segment)
    .slice(0, 3)
    .join("");
export const chaveDaConta = (nome: string) => nome.toLocaleLowerCase("pt-BR");

export const contaCadastroSchema = z.object({
  // null = conta nova; senão, o nome gravado da conta que está sendo editada.
  original: z.string().max(120).nullable(),
  nome: z
    .string()
    .trim()
    .min(1, "Informe o nome da conta.")
    .max(100, "O nome da conta vai até 100 caracteres.")
    .transform(formatarNomeSistema),
  documento: z.enum(DOCUMENTOS_CONTA).nullable(),
  situacao: z.enum(["ATIVA", "INATIVA"]),
  icone: z
    .string()
    .max(200)
    .refine((v) => /^(text:.+|[\w:.|-]+)$/su.test(v), "Ícone inválido.")
    .refine((v) => !v.startsWith("text:") || (v.slice(5).trim() !== "" && siglaDaConta(v.slice(5)) === v.slice(5)), "Escreva de 1 a 3 caracteres no identificador.")
});
export type ContaCadastroEntrada = z.infer<typeof contaCadastroSchema>;
export const ordemContasSchema = z.object({ nomes: z.array(z.string().max(120)).max(1000) });

export type ContaCadastro = { nome: string; documento: string | null; situacao: SituacaoConta; icone: string };
export type ContasCadastroResposta = {
  contas: ContaCadastro[];
  /** Os ícones importados na Biblioteca de Ícones (só o desenho, para mostrar e escolher). */
  biblioteca: { id: string; label: string; path: string }[];
  podeEditar: boolean;
};

type Detalhes = Record<string, Record<string, unknown>>;
export type DocumentosDeContas = { grupos: Record<string, unknown> & { contas: string[] }; detalhes: Detalhes };
export type ResultadoContas = { erro: string } | { docs: DocumentosDeContas };

/** Grava uma conta (nova ou editada) nos dois documentos. Trocar o nome mantém o lugar na ordem e leva os detalhes junto. */
export function salvarConta(docs: DocumentosDeContas, e: ContaCadastroEntrada): ResultadoContas {
  const lista = docs.grupos.contas;
  if (lista.some((x) => x !== e.original && chaveDaConta(x) === chaveDaConta(e.nome))) return { erro: "Esta conta já existe." };
  const i = e.original === null ? -1 : lista.indexOf(e.original);
  if (e.original !== null && i < 0) return { erro: "Conta não encontrada; atualize a tela." };
  const contas = i < 0 ? [...lista, e.nome] : lista.map((x, n) => (n === i ? e.nome : x));
  const detalhes = { ...docs.detalhes };
  const antes = (e.original !== null && detalhes[e.original]) || {};
  if (e.original !== null) delete detalhes[e.original];
  detalhes[e.nome] = { ...antes, document: e.documento ?? "", status: e.situacao, icon: e.icone, color: antes["color"] ?? "#f97316" };
  return { docs: { grupos: { ...docs.grupos, contas }, detalhes } };
}

/** Troca a ordem: tem de trazer exatamente as mesmas contas (nenhuma some nem entra por aqui). */
export function ordenarContas(docs: DocumentosDeContas, nomes: string[]): ResultadoContas {
  const lista = docs.grupos.contas;
  if (nomes.length !== lista.length || new Set(nomes).size !== nomes.length || nomes.some((n) => !lista.includes(n)))
    return { erro: "A lista de contas mudou; atualize a tela e ordene de novo." };
  return { docs: { ...docs, grupos: { ...docs.grupos, contas: nomes } } };
}
