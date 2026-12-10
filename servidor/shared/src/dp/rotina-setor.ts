import { z } from "zod";

// Rotina do setor (DP 14.5; decisão D5 do Marco em 10/12/2026, P-79): as atividades primárias da ficha do cargo (DES - Ficha de
// Cargos) viram, na Agenda, a rotina de todo dia de quem tem o cargo em cada setor da ficha. É o modelo "rotina por área e cargo"
// que a Agenda já tem (0016/0021: uma cópia por pessoa, cada uma marca as atividades na sua), na lista do sistema "Rotina do setor",
// todo dia e sem hora. Nada de agenda nova nem migration.
// As etapas do setor (14a) entram pelas atividades primárias: a ficha só recebe a sugestão que o DP incluiu (14b), porque nem todo
// cargo do setor faz todas as etapas (conversa de 03/12; telas-site/src/telas/fichas/etapas-sugeridas.ts).

export const LISTA_NOME = "Rotina do setor";
/** Teto de atividades de um compromisso da Agenda (subtarefaSchema). */
export const MAX_ATIVIDADES = 200;
export const MAX_SETORES = 50;
const TITULO_MAX = 200;
export const NOTAS =
  "Atividades primárias da ficha do cargo (DES - Ficha de Cargos). Para mudar, altere a ficha e use “Atualizar na Agenda”: " +
  "o que for mudado aqui na Agenda volta ao que a ficha diz.";

const ID_CADASTRO = /^[A-Za-z0-9_.:-]{1,100}$/;
/** Id do cargo como a Agenda guarda em rotinaCargoIds: ref:N (referência) ou o id do cadastro de Cargos. */
export const cargoIdSchema = z.string().regex(ID_CADASTRO, "Cargo inválido.");

export const envioSchema = z.object({
  cargoNome: z.string().trim().min(1, "Informe o cargo.").max(120),
  /** Setores da ficha (unitIds). Vazio = tirar a rotina deste cargo da Agenda. */
  setores: z
    .array(z.string().regex(ID_CADASTRO, "Setor inválido."))
    .max(MAX_SETORES, `No máximo ${MAX_SETORES} setores.`)
    .refine((l) => new Set(l).size === l.length, "Setor repetido."),
  /** As atividades primárias da ficha, como estão no aparelho. */
  atividades: z.array(z.string().max(2000)).max(MAX_ATIVIDADES * 2)
});
export type Envio = z.infer<typeof envioSchema>;

export type RotinaNoSetor = {
  localId: string;
  setor: string;
  compromissoId: string;
  atividades: string[];
  /** Pessoas que recebem a rotina agora (cópias abertas). */
  pessoas: number;
  atualizadoEm: string;
};
export type RotinaDoCargoResposta = { podeEditar: boolean; rotinas: RotinaNoSetor[] };

export type Atividade = { id: string; titulo: string };

const dobrar = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLocaleLowerCase("pt-BR");

/** cyrb53: hash de 53 bits, igual no navegador e no servidor (sem crypto), para ids que não mudam entre gravações. */
function cyrb53(s: string, semente = 0) {
  let h1 = 0xdeadbeef ^ semente;
  let h2 = 0x41c6ce57 ^ semente;
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i);
    h1 = Math.imul(h1 ^ c, 2654435761);
    h2 = Math.imul(h2 ^ c, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(16).padStart(14, "0");
}
const marca = (s: string) => cyrb53(s, 0) + cyrb53(s, 1);

/**
 * As atividades da rotina: a lista primária sem espaços sobrando, sem vazias e sem repetir (sem acento nem caixa), na ordem da
 * ficha. O id vem do texto: a mesma atividade guarda o que cada pessoa já marcou quando a rotina é atualizada (a Agenda casa a
 * cópia com o modelo pelo id da atividade). Texto acima de 200 caracteres é cortado com reticências.
 */
export function atividadesDaRotina(primarias: readonly string[]): Atividade[] {
  const vistas = new Set<string>();
  const saida: Atividade[] = [];
  for (const bruta of primarias) {
    const texto = String(bruta ?? "").replace(/\s+/g, " ").trim();
    if (!texto) continue;
    const chave = dobrar(texto);
    if (vistas.has(chave)) continue;
    vistas.add(chave);
    saida.push({ id: "ativ-" + marca(chave), titulo: texto.length > TITULO_MAX ? texto.slice(0, TITULO_MAX - 1) + "…" : texto });
  }
  return saida;
}

/** O vínculo do modelo com a ficha: um por cargo e setor. O prefixo do cargo acha todos os setores dele. */
export const prefixoDoCargo = (cargoId: string) => "dp-rotina-setor:" + marca(cargoId) + ":";
export const vinculoDaRotina = (cargoId: string, localId: string) => prefixoDoCargo(cargoId) + marca(localId);
export const idDaRotina = (cargoId: string, localId: string) => "rotsetor-" + marca(cargoId) + marca(localId);
export const tituloDaRotina = (cargo: string, setor: string) => ("Rotina de " + cargo.trim() + " · " + setor.trim()).slice(0, TITULO_MAX);

export type Situacao = "fora" | "em-dia" | "desatualizada";
/** A rotina de um setor na Agenda comparada com a ficha de agora. */
export function situacao(rotina: Pick<RotinaNoSetor, "atividades"> | undefined, atuais: readonly Atividade[]): Situacao {
  if (!rotina) return "fora";
  const iguais = rotina.atividades.length === atuais.length && rotina.atividades.every((t, i) => t === atuais[i]!.titulo);
  return iguais ? "em-dia" : "desatualizada";
}
