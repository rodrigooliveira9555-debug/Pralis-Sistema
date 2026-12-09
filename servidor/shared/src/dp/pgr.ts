import { z } from "zod";

// PGR, riscos e saneantes (DP bloco 13, 0060; SQL e decisões D1–D3 aprovados pelo Marco em 09/12/2026). Fonte única das regras: o
// servidor valida com estes esquemas e as telas (DES - PGR / Riscos, Ficha de Cargos, MER - Produtos, MER - Pedido de Compra) usam os
// mesmos rótulos. Fontes: conversa de 03/12 (L110, L173–176, L187–193, L1141) e planejamento técnico §4.9.
// - Riscos por cargo com tipo (inclui psicossocial, NR-1), nível, medidas e EPI (PLT §4.9.1). O nível não sai do nome do cargo
//   (CONV L1135): quem cadastra é o DP, conforme o PGR.
// - Componentes químicos; "restrito" = lista restrita do PGR (PLT §4.9.4), sempre com o motivo.
// - Produto de limpeza: componentes, nº Anvisa e FDS em texto (o arquivo espera o R2).
// - Compra de produto com componente restrito: só ALERTA (CONV L1141; o bloqueio é decisão aberta). Conter uma substância não dá
//   insalubridade automática (CONV L1144): nada aqui calcula adicional.

export const TIPOS_DE_RISCO = [
  ["fisico", "Físico"],
  ["quimico", "Químico"],
  ["biologico", "Biológico"],
  ["ergonomico", "Ergonômico"],
  ["acidente", "Acidente"],
  ["psicossocial", "Psicossocial"]
] as const;
export type TipoDeRisco = (typeof TIPOS_DE_RISCO)[number][0];

// Escala do nível (D1, Marco 09/12/2026). A NR-1 não fixa escala: a empresa define no PGR.
export const NIVEIS = [
  ["baixo", "Baixo"],
  ["medio", "Médio"],
  ["alto", "Alto"],
  ["muito_alto", "Muito alto"]
] as const;
export type Nivel = (typeof NIVEIS)[number][0];

const rotulo = <T extends string>(lista: readonly (readonly [T, string])[], chave: string) => lista.find((x) => x[0] === chave)?.[1] ?? chave;
export const rotuloDoTipo = (t: string) => rotulo(TIPOS_DE_RISCO, t);
export const rotuloDoNivel = (n: string) => rotulo(NIVEIS, n);
export const ordemDoNivel = (n: string) => NIVEIS.findIndex((x) => x[0] === n);

// Nome comparável: sem acento, minúsculo e com um espaço só ("Hipoclorito  de SÓDIO" = "hipoclorito de sodio").
export const chaveDoNome = (nome: string) =>
  String(nome || "")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();

// Nº CAS: 2 a 7 dígitos, 2 dígitos e o dígito verificador (ex.: 7681-52-9). Aceita colado sem os traços.
export const CAS_REGEX = /^[0-9]{2,7}-[0-9]{2}-[0-9]$/;
export function lerCas(valor: string): string | null {
  const bruto = String(valor || "").trim();
  if (!bruto) return null;
  if (CAS_REGEX.test(bruto)) return bruto;
  const d = bruto.replace(/\D/g, "");
  return d.length >= 5 && d.length <= 10 ? `${d.slice(0, -3)}-${d.slice(-3, -1)}-${d.slice(-1)}` : bruto;
}
// O dígito verificador do CAS: soma dos dígitos (da direita para a esquerda, sem o último) vezes a posição, módulo 10.
export function casValido(cas: string) {
  if (!CAS_REGEX.test(cas)) return false;
  const d = cas.replace(/-/g, "");
  const corpo = d.slice(0, -1).split("").reverse();
  const soma = corpo.reduce((s, x, i) => s + Number(x) * (i + 1), 0);
  return soma % 10 === Number(d.at(-1));
}

const textoOpcional = (max: number, msg: string) => z.string().trim().max(max, msg);

export const componenteSchema = z
  .object({
    nome: z.string().trim().min(2, "Nome do componente com menos de 2 letras.").max(120, "Nome do componente com mais de 120 letras."),
    cas: textoOpcional(20, "Nº CAS inválido.").transform((v) => lerCas(v)),
    restrito: z.boolean(),
    motivo: textoOpcional(500, "Motivo com mais de 500 letras."),
    ativo: z.boolean(),
    versao: z.number().int().min(1).nullable()
  })
  .refine((v) => v.cas === null || casValido(v.cas), { message: "Nº CAS inválido. Confira os números (ex.: 7681-52-9).", path: ["cas"] })
  .refine((v) => !v.restrito || v.motivo.length >= 3, { message: "Componente restrito pede o motivo.", path: ["motivo"] });
export type ComponenteEnvio = z.infer<typeof componenteSchema>;

export const riscoSchema = z
  .object({
    cargoChave: z.string().trim().min(1).max(120),
    tipo: z.enum(TIPOS_DE_RISCO.map((t) => t[0]) as [TipoDeRisco, ...TipoDeRisco[]]),
    perigo: z.string().trim().min(2, "Descreva o perigo (2 letras ou mais).").max(200, "Perigo com mais de 200 letras."),
    nivel: z.enum(NIVEIS.map((n) => n[0]) as [Nivel, ...Nivel[]]),
    componenteId: z.uuid().nullable(),
    medidas: textoOpcional(1000, "Medidas com mais de 1000 letras."),
    epiPecas: z
      .array(z.string().regex(/^uni-[0-9]{2,}$/, "Peça de EPI inválida."))
      .max(20, "No máximo 20 EPIs por risco.")
      .refine((l) => new Set(l).size === l.length, "EPI repetido."),
    versao: z.number().int().min(1).nullable()
  })
  .refine((v) => v.componenteId === null || v.tipo === "quimico", { message: "Só o risco químico leva componente.", path: ["componenteId"] });
export type RiscoEnvio = z.infer<typeof riscoSchema>;

export const exclusaoSchema = z.object({ versao: z.coerce.number().int().min(1) });

export const saneanteSchema = z.object({
  saneante: z.boolean(),
  registroAnvisa: textoOpcional(40, "Nº de regularização com mais de 40 letras."),
  fdsReferencia: textoOpcional(500, "Referência da FDS com mais de 500 letras."),
  componentes: z
    .array(z.uuid())
    .max(60, "No máximo 60 componentes.")
    .refine((l) => new Set(l).size === l.length, "Componente repetido."),
  versao: z.number().int().min(1).nullable()
});
export type SaneanteEnvio = z.infer<typeof saneanteSchema>;

export type Componente = {
  id: string;
  nome: string;
  cas: string | null;
  restrito: boolean;
  motivo: string;
  ativo: boolean;
  versao: number;
};
export type Risco = {
  id: string;
  cargoChave: string;
  tipo: TipoDeRisco;
  perigo: string;
  nivel: Nivel;
  componenteId: string | null;
  medidas: string;
  epiPecas: string[];
  versao: number;
};
export type PgrResposta = {
  podeEditar: boolean;
  cargos: { chave: string; nome: string }[];
  epis: { id: string; nome: string }[];
  componentes: Componente[];
  riscos: Risco[];
};

// Peças de categoria EPI do cadastro DES - Tipos de Uniforme (documento cicluz-uniformes-tipos-v1: [{ id, name, category }]), por nome.
// Sem o documento ou ilegível, nenhuma: o catálogo base de peças não tem EPI.
export function episDoCadastro(bruto: string | null): { id: string; nome: string }[] {
  if (!bruto) return [];
  try {
    const lista: unknown = JSON.parse(bruto);
    if (!Array.isArray(lista)) return [];
    return lista
      .filter((x): x is { id: string; name: string; category: unknown } => !!x && typeof x.id === "string" && typeof x.name === "string")
      .filter((x) => x.category === "EPI")
      .map((x) => ({ id: x.id, nome: x.name }))
      .sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));
  } catch {
    return [];
  }
}

// Riscos de um cargo: o mais grave primeiro, depois por tipo (na ordem da lista) e pelo perigo.
export function riscosDoCargo(riscos: readonly Risco[], cargoChave: string): Risco[] {
  const tipo = (t: string) => TIPOS_DE_RISCO.findIndex((x) => x[0] === t);
  return riscos
    .filter((r) => r.cargoChave === cargoChave)
    .sort((a, b) => ordemDoNivel(b.nivel) - ordemDoNivel(a.nivel) || tipo(a.tipo) - tipo(b.tipo) || a.perigo.localeCompare(b.perigo, "pt-BR"));
}

// ---------- Saneante ----------
export type Saneante = { registroAnvisa: string; fdsReferencia: string; componentes: string[]; versao: number };
export type SaneanteResposta = {
  produtoId: string;
  saneante: Saneante | null;
  // Componentes ativos e os já usados no produto (mesmo se desativados depois), para escolher e mostrar.
  componentes: Componente[];
};

// O que falta no cadastro do saneante (PLT §4.9.5: Anvisa e FDS). Só aviso: nada bloqueia.
export function pendenciasDoSaneante(s: Pick<Saneante, "registroAnvisa" | "fdsReferencia" | "componentes">): string[] {
  const falta: string[] = [];
  if (!s.registroAnvisa.trim()) falta.push("o nº de regularização na Anvisa");
  if (!s.fdsReferencia.trim()) falta.push("a FDS");
  if (!s.componentes.length) falta.push("os componentes");
  return falta;
}

// ---------- Alerta de compra ----------
export type AlertaRestrito = { produtoId: string; componentes: { nome: string; motivo: string }[] };
export type AlertasRestritosResposta = { produtos: AlertaRestrito[] };

// Componentes restritos ATIVOS na composição (o desativado sai da lista restrita e para de avisar).
export function restritosDaComposicao(ids: readonly string[], catalogo: readonly Componente[]) {
  const porId = new Map(catalogo.map((c) => [c.id, c]));
  return ids
    .map((id) => porId.get(id))
    .filter((c): c is Componente => !!c && c.ativo && c.restrito)
    .map((c) => ({ nome: c.nome, motivo: c.motivo }))
    .sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));
}

// Texto do alerta na compra (uma linha por produto). Nunca bloqueia: a revisão é de profissional habilitado (CONV L1141).
export const textoDoAlerta = (produto: string, a: Pick<AlertaRestrito, "componentes">) =>
  `${produto} contém componente restrito no PGR: ${a.componentes.map((c) => `${c.nome} (${c.motivo})`).join("; ")}.`;
