// Rotina do setor (DP 14.5; decisão D5 do Marco em 10/12/2026, P-79): as atividades primárias da ficha do cargo (DES - Ficha de
// Cargos) viram, na Agenda, a rotina de todo dia de quem tem o cargo em cada setor da ficha. É o modelo "rotina por área e cargo"
// que a Agenda já tem (0016/0021: uma cópia por pessoa, cada uma marca as atividades na sua), na lista do sistema "Rotina do setor",
// todo dia e sem hora. Nada de agenda nova nem migration. Aqui só as regras puras (sem zod: a tela importa este arquivo).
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

export type RotinaNoSetor = {
  localId: string;
  setor: string;
  compromissoId: string;
  atividades: string[];
  /** Pessoas que recebem a rotina agora (cópias abertas). */
  pessoas: number;
  atualizadoEm: string;
  /** O dia de hoje no fuso da empresa (AAAA-MM-DD): a data a que o progresso se refere. */
  hoje: string;
  /** Como cada pessoa está na rotina de hoje (uma linha por cópia aberta), do que pede atenção para o que já foi feito. */
  progresso: ProgressoDaPessoa[];
};

/**
 * Progresso do dia de cada pessoa (pedido do Marco, 11/12/2026: "progresso de cada pessoa na rotina do dia"). Sai da cópia da pessoa,
 * sem campo novo no banco: a cópia guarda a data da ocorrência em aberto e as atividades marcadas; quando a pessoa termina, a Agenda
 * grava o retrato daquela ocorrência e a cópia pula para o dia seguinte (compromissos.service.ts, concluir).
 * - feita: a ocorrência de hoje já foi concluída (a cópia está num dia depois de hoje);
 * - andamento / nao-comecou: a cópia está em hoje, com alguma ou nenhuma atividade marcada;
 * - atrasada: a cópia ainda está num dia antes de hoje (a pessoa não terminou aquele dia); "desde" diz qual.
 */
export type SituacaoDoDia = "atrasada" | "nao-comecou" | "andamento" | "feita";
export type ProgressoDaPessoa = {
  usuarioId: string;
  nome: string;
  situacao: SituacaoDoDia;
  /** Atividades marcadas na ocorrência em aberto (na feita, todas). */
  feitas: number;
  total: number;
  /** Data da ocorrência em aberto (AAAA-MM-DD); na feita, a de hoje. */
  dia: string;
  /** Quando concluiu a de hoje (ISO), se concluiu; senão "". */
  concluidaEm: string;
};

const ORDEM_DO_DIA: Record<SituacaoDoDia, number> = { atrasada: 0, "nao-comecou": 1, andamento: 2, feita: 3 };

/** O progresso de uma cópia no dia `hoje`. `concluidaHoje` = quando o retrato da ocorrência de hoje foi concluído, se existe. */
export function progressoDaCopia(
  copia: { data: string | null; atividades: readonly { concluida?: boolean }[] },
  hoje: string,
  concluidaHoje: string | null = null
): Pick<ProgressoDaPessoa, "situacao" | "feitas" | "total" | "dia" | "concluidaEm"> {
  const total = copia.atividades.length;
  const marcadas = copia.atividades.filter((a) => a.concluida).length;
  const dia = copia.data ?? hoje;
  if (dia > hoje) return { situacao: "feita", feitas: total, total, dia: hoje, concluidaEm: concluidaHoje ?? "" };
  if (dia < hoje) return { situacao: "atrasada", feitas: marcadas, total, dia, concluidaEm: "" };
  return { situacao: marcadas ? "andamento" : "nao-comecou", feitas: marcadas, total, dia, concluidaEm: "" };
}

/** Atrasada primeiro, depois quem não começou, quem está fazendo e quem terminou; no empate, pelo nome. */
export const ordenarProgresso = (l: readonly ProgressoDaPessoa[]) =>
  [...l].sort((a, b) => ORDEM_DO_DIA[a.situacao] - ORDEM_DO_DIA[b.situacao] || a.nome.localeCompare(b.nome, "pt-BR"));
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
const PREFIXO_CARGO = "dp-rotina-setor:";
export const prefixoDoCargo = (cargoId: string) => PREFIXO_CARGO + marca(cargoId) + ":";
/** A rotina é a do cargo da ficha (e não a de uma vaga nem uma rotina feita à mão na Agenda)? */
export const ehRotinaDoCargo = (vinculoRef: string | null | undefined) => !!vinculoRef?.startsWith(PREFIXO_CARGO);
export const vinculoDaRotina = (cargoId: string, localId: string) => prefixoDoCargo(cargoId) + marca(localId);
export const tituloDaRotina = (cargo: string, setor: string) => ("Rotina de " + cargo.trim() + " · " + setor.trim()).slice(0, TITULO_MAX);

// Rotina da vaga (ficha da vaga, 0071; P-81 D4, Marco 10/12/2026): as atividades primárias da ficha da vaga viram a rotina de todo
// dia de quem está no posto, que sai da rotina do cargo naquele setor (rotina-area.service.ts, membrosDoModelo). Um modelo por vaga.
export const prefixoDaVaga = (postoId: string) => "dp-rotina-vaga:" + marca(postoId) + ":";
export const vinculoDaRotinaDaVaga = (postoId: string, localId: string) => prefixoDaVaga(postoId) + marca(localId);
export const tituloDaRotinaDaVaga = (cargo: string, vaga: string) => ("Rotina de " + cargo.trim() + " · " + vaga.trim()).slice(0, TITULO_MAX);
export const NOTAS_VAGA =
  "Atividades primárias da ficha da vaga (DES - Ficha de Cargos). Para mudar, altere a ficha da vaga e use “Atualizar na Agenda”: " +
  "o que for mudado aqui na Agenda volta ao que a ficha diz.";
export type RotinaDaVagaResposta = { podeEditar: boolean; rotina: RotinaNoSetor | null };

/**
 * Os setores que ganham rotina: a ficha costuma marcar a área e os setores dentro dela (a ficha Caixa de referência marca a loja, o
 * caixa e os locais do caixa). A rotina de um lugar já vale para quem está nele e nos de baixo (api/src/agenda/rotina-area.regras.ts, membrosDaArea),
 * então o setor que tem um pai também marcado fica de fora: as mesmas pessoas recebem, cada uma uma vez só. Lugar fora da árvore
 * (pai desconhecido) conta como de topo.
 */
export function setoresDeTopo(ids: readonly string[], paiDe: (id: string) => string | null | undefined): string[] {
  const marcados = new Set(ids);
  const temPaiMarcado = (id: string) => {
    const vistos = new Set<string>();
    for (let p = paiDe(id); p && p !== id && !vistos.has(p); p = paiDe(p)) {
      if (marcados.has(p)) return true;
      vistos.add(p);
    }
    return false;
  };
  return ids.filter((id) => !temPaiMarcado(id));
}

export type Situacao = "fora" | "em-dia" | "desatualizada";
/** A rotina de um setor na Agenda comparada com a ficha de agora. */
export function situacao(rotina: Pick<RotinaNoSetor, "atividades"> | undefined, atuais: readonly Atividade[]): Situacao {
  if (!rotina) return "fora";
  const iguais = rotina.atividades.length === atuais.length && rotina.atividades.every((t, i) => t === atuais[i]!.titulo);
  return iguais ? "em-dia" : "desatualizada";
}
