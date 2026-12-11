// Capacitação: treinamentos com vídeo e quiz, e quem fez (DP bloco 15.1, migration 0061). Fontes: conversa de 03/12 §54 (vídeos de
// integração, quiz de compreensão, histórico ligado ao colaborador e ao cargo), especificação §8.3 e §9 (aba "capacitação" da pasta) e
// planejamento GP-13 ("quiz com tentativas e registro de conclusão"). O vídeo é só o link (arquivo só com o bucket R2). A nota é
// calculada no servidor; nada aqui aprova, reprova ou pune (regra de aprovação ainda não definida: ver PROJECT_BRAIN 11).
// Sem zod: a tela importa daqui (o esquema do servidor fica em treinamentos.ts).

export const TITULO_MIN = 3;
export const TITULO_MAX = 120;
export const DESCRICAO_MAX = 1000;
export const VIDEO_MAX = 500;
export const PERGUNTAS_MAX = 30;
export const ALTERNATIVAS_MIN = 2;
export const ALTERNATIVAS_MAX = 6;
export const ENUNCIADO_MAX = 300;
export const ALTERNATIVA_MAX = 200;
export const CARGOS_MAX = 100;

/** correta: o índice da alternativa certa; -1 na leitura de quem só vê (semGabarito). */
export type Pergunta = { id: string; enunciado: string; alternativas: string[]; correta: number };
export type TreinamentoEnvio = {
  titulo: string;
  descricao: string | null;
  videoUrl: string;
  cargos: string[];
  perguntas: Pergunta[];
  ativo: boolean;
  /** null ao criar; ao alterar, a versão que a tela leu (outro aparelho mudou antes: 409). */
  versao: number | null;
};
export type Resposta = { perguntaId: string; escolhida: number };
export type RegistroEnvio = {
  colaboradorId: string;
  treinamentoId: string;
  /** A versão do treinamento que a tela mostrou: se o quiz mudou enquanto a pessoa respondia, 409. */
  versao: number;
  data: string;
  respostas: Resposta[];
};

/** Link do vídeo: endereço https completo (YouTube, Drive, Vimeo…). */
export function videoValido(url: string): boolean {
  // Minúsculo, como o CHECK do banco (`~ '^https://'`): "HTTPS://" volta como erro de campo, não como falha do servidor.
  if (!/^https:\/\//.test(url) || url.length > VIDEO_MAX) return false;
  try {
    return new URL(url).hostname.includes(".");
  } catch {
    return false;
  }
}

const chave = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();

/** O que o servidor recusa (o banco também recusa título, vídeo e descrição), na ordem em que a tela mostra. */
export function errosDoTreinamento(t: Pick<TreinamentoEnvio, "titulo" | "videoUrl" | "cargos" | "perguntas">): string[] {
  const erros: string[] = [];
  if (t.titulo.trim().length < TITULO_MIN) erros.push(`Informe o título (${TITULO_MIN} a ${TITULO_MAX} caracteres).`);
  if (!videoValido(t.videoUrl.trim())) erros.push("Informe o link do vídeo, começando com https://.");
  if (new Set(t.cargos).size !== t.cargos.length) erros.push("Cargo repetido.");
  if (!t.perguntas.length) erros.push("Inclua ao menos uma pergunta no quiz.");
  if (t.perguntas.length > PERGUNTAS_MAX) erros.push(`No máximo ${PERGUNTAS_MAX} perguntas.`);
  if (new Set(t.perguntas.map((p) => p.id)).size !== t.perguntas.length) erros.push("Pergunta repetida.");
  t.perguntas.forEach((p, i) => {
    const n = `${i + 1}ª pergunta`;
    if (p.enunciado.trim().length < 3) erros.push(`${n}: escreva a pergunta.`);
    const alts = p.alternativas.map((a) => a.trim());
    if (alts.length < ALTERNATIVAS_MIN || alts.length > ALTERNATIVAS_MAX || alts.some((a) => !a)) {
      erros.push(`${n}: de ${ALTERNATIVAS_MIN} a ${ALTERNATIVAS_MAX} alternativas, todas preenchidas.`);
    } else if (new Set(alts.map(chave)).size !== alts.length) erros.push(`${n}: alternativa repetida.`);
    if (!Number.isInteger(p.correta) || p.correta < 0 || p.correta >= alts.length) erros.push(`${n}: marque a alternativa certa.`);
  });
  return erros;
}

// ---------- Quem fez: a pessoa responde no aparelho do DP e o servidor corrige ----------

/** Cada pergunta como foi respondida (fica no registro: o histórico continua legível se o quiz mudar). */
export type ItemRespondido = { enunciado: string; alternativas: string[]; correta: number; escolhida: number };
export type Correcao = { acertos: number; total: number; nota: number; itens: ItemRespondido[] };

/** Quem pode ter treinamento lançado: ativo ou candidato (inativo e cancelado, não). */
export const podeLancarPara = (situacao: string) => situacao === "ativo" || situacao === "candidato";

/** Nota de 0 a 100, arredondada. */
export const notaDe = (acertos: number, total: number) => (total ? Math.round((acertos * 100) / total) : 0);

/** Corrige o quiz. Toda pergunta precisa de resposta, dentro das alternativas dela; resposta a pergunta que não existe é recusada. */
export function corrigir(perguntas: readonly Pergunta[], respostas: readonly Resposta[]): { erros: string[] } | Correcao {
  const por = new Map<string, number>();
  for (const r of respostas) {
    if (por.has(r.perguntaId)) return { erros: ["Pergunta respondida duas vezes."] };
    por.set(r.perguntaId, r.escolhida);
  }
  if ([...por.keys()].some((id) => !perguntas.some((p) => p.id === id))) {
    return { erros: ["O quiz mudou enquanto a pessoa respondia. Abra de novo."] };
  }
  const faltam = perguntas.map((p, i) => (por.has(p.id) ? 0 : i + 1)).filter(Boolean);
  if (faltam.length) return { erros: [`Responda todas as perguntas (falta${faltam.length > 1 ? "m" : ""}: ${faltam.join(", ")}).`] };
  const itens = perguntas.map((p) => ({
    enunciado: p.enunciado,
    alternativas: [...p.alternativas],
    correta: p.correta,
    escolhida: por.get(p.id)!
  }));
  if (itens.some((x) => x.escolhida >= x.alternativas.length)) return { erros: ["Resposta fora das alternativas."] };
  const acertos = itens.filter((x) => x.escolhida === x.correta).length;
  return { acertos, total: itens.length, nota: notaDe(acertos, itens.length), itens };
}

// ---------- Respostas da API ----------

export type TreinamentoLinha = {
  id: string;
  titulo: string;
  descricao: string | null;
  videoUrl: string;
  cargos: string[];
  perguntas: Pergunta[];
  ativo: boolean;
  versao: number;
  atualizadoEm: string;
  /** Quantas pessoas diferentes já fizeram. */
  pessoas: number;
};

export type RegistroLinha = {
  id: string;
  colaboradorId: string;
  colaboradorNome: string;
  treinamentoId: string;
  treinamentoTitulo: string;
  data: string;
  acertos: number;
  total: number;
  nota: number;
  itens: ItemRespondido[];
  registradoPorNome: string;
  registradoEm: string;
};

/** Quantos lançamentos a lista de quem fez traz (os mais recentes); o resumo (`ultimas`) conta todos. */
export const LIMITE_REGISTROS = 1000;

/** A última nota de uma pessoa num treinamento, de todos os lançamentos (o resumo calculado no servidor, 11/12/2026). */
export type UltimaNota = { treinamentoId: string; colaboradorId: string; nota: number; data: string };

/** GET /api/dp/treinamentos: o cadastro, quem fez (a mais recente primeiro, até LIMITE_REGISTROS) e o resumo de todos. */
export type TreinamentosResposta = {
  treinamentos: TreinamentoLinha[];
  registros: RegistroLinha[];
  /** A última nota de cada pessoa em cada treinamento, sem limite: quem fez, quem falta e a nota média saem daqui. */
  ultimas: UltimaNota[];
  /** Quantos lançamentos existem ao todo (a lista `registros` traz até LIMITE_REGISTROS). */
  totalRegistros: number;
  podeEditar: boolean;
  hoje: string;
};

/**
 * As últimas notas a partir da lista de quem fez (mais recente primeiro). Só para a tela que fala com uma API anterior a `ultimas`
 * (o site sobe na Vercel antes da API no Coolify): aí o resumo fica limitado aos lançamentos que vieram.
 */
export function ultimasDosRegistros(registros: readonly Pick<RegistroLinha, "treinamentoId" | "colaboradorId" | "nota" | "data">[]): UltimaNota[] {
  const vistas = new Set<string>();
  const saida: UltimaNota[] = [];
  for (const r of registros) {
    const k = r.treinamentoId + "|" + r.colaboradorId;
    if (vistas.has(k)) continue;
    vistas.add(k);
    saida.push({ treinamentoId: r.treinamentoId, colaboradorId: r.colaboradorId, nota: r.nota, data: r.data });
  }
  return saida;
}

/** GET /api/dp/colaboradores/:id/treinamentos: a seção Capacitação da pasta do colaborador. */
export type DoColaboradorResposta = { registros: RegistroLinha[] };

/** O treinamento sem a alternativa certa (correta = -1) para quem só vê (GET /api/dp/treinamentos). */
export const semGabarito = (t: TreinamentoLinha): TreinamentoLinha => ({ ...t, perguntas: t.perguntas.map((p) => ({ ...p, correta: -1 })) });

export const textoDaNota = (r: Pick<RegistroLinha, "acertos" | "total" | "nota">) => `${r.nota} (${r.acertos} de ${r.total})`;
