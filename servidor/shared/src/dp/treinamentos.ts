// Capacitação: treinamentos com vídeo e quiz, e quem fez (DP bloco 15.1, migration 0061). Fontes: conversa de 03/12 §54 (vídeos de
// integração, quiz de compreensão, histórico ligado ao colaborador e ao cargo), especificação §8.3 e §9 (aba "capacitação" da pasta) e
// planejamento GP-13 ("quiz com tentativas e registro de conclusão"). O vídeo é só o link (arquivo só com o bucket R2). A nota é
// calculada no servidor; nada aqui aprova, reprova ou pune (regra de aprovação ainda não definida: ver PROJECT_BRAIN 11).
import { z } from "zod";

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

const texto = (max: number) => z.string().trim().max(max);

export const perguntaSchema = z.object({
  id: z.string().trim().min(1).max(60),
  enunciado: texto(ENUNCIADO_MAX),
  alternativas: z.array(texto(ALTERNATIVA_MAX)).max(ALTERNATIVAS_MAX),
  correta: z.number().int().min(0)
});
export type Pergunta = z.infer<typeof perguntaSchema>;

export const treinamentoEnvioSchema = z.object({
  titulo: texto(TITULO_MAX),
  descricao: texto(DESCRICAO_MAX)
    .nullable()
    .transform((v) => (v ? v : null)),
  videoUrl: texto(VIDEO_MAX),
  cargos: z.array(z.string().trim().min(1).max(60)).max(CARGOS_MAX),
  perguntas: z.array(perguntaSchema).max(PERGUNTAS_MAX),
  ativo: z.boolean(),
  // null ao criar; ao alterar, a versão que a tela leu (outro aparelho mudou antes: 409).
  versao: z.number().int().min(1).nullable()
});
export type TreinamentoEnvio = z.infer<typeof treinamentoEnvioSchema>;

/** Link do vídeo: endereço https completo (YouTube, Drive, Vimeo…). */
export function videoValido(url: string): boolean {
  if (!/^https:\/\//i.test(url) || url.length > VIDEO_MAX) return false;
  try {
    return !!new URL(url).hostname.includes(".");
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
export function errosDoTreinamento(t: Omit<TreinamentoEnvio, "versao" | "ativo">): string[] {
  const erros: string[] = [];
  if (t.titulo.trim().length < TITULO_MIN) erros.push(`Informe o título (${TITULO_MIN} a ${TITULO_MAX} caracteres).`);
  if (!videoValido(t.videoUrl.trim())) erros.push("Informe o link do vídeo, começando com https://.");
  if (new Set(t.cargos).size !== t.cargos.length) erros.push("Cargo repetido.");
  if (!t.perguntas.length) erros.push("Inclua ao menos uma pergunta no quiz.");
  if (new Set(t.perguntas.map((p) => p.id)).size !== t.perguntas.length) erros.push("Pergunta repetida.");
  t.perguntas.forEach((p, i) => {
    const n = `${i + 1}ª pergunta`;
    if (p.enunciado.trim().length < 3) erros.push(`${n}: escreva a pergunta.`);
    const alts = p.alternativas.map((a) => a.trim());
    if (alts.length < ALTERNATIVAS_MIN || alts.some((a) => !a)) erros.push(`${n}: de ${ALTERNATIVAS_MIN} a ${ALTERNATIVAS_MAX} alternativas, todas preenchidas.`);
    else if (new Set(alts.map(chave)).size !== alts.length) erros.push(`${n}: alternativa repetida.`);
    if (!Number.isInteger(p.correta) || p.correta < 0 || p.correta >= alts.length) erros.push(`${n}: marque a alternativa certa.`);
  });
  return erros;
}

/** Mesma chave do índice único do banco (lower(trim(titulo))): dois ativos com o mesmo título não. */
export const tituloChave = (titulo: string) => titulo.trim().toLowerCase();

// ---------- Quem fez: a pessoa responde no aparelho do DP e o servidor corrige ----------

export const registroEnvioSchema = z.object({
  colaboradorId: z.string().trim().min(1).max(120),
  treinamentoId: z.string().trim().min(1).max(120),
  // A versão do treinamento que a tela mostrou: se o quiz mudou enquanto a pessoa respondia, 409.
  versao: z.number().int().min(1),
  data: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  respostas: z
    .array(z.object({ perguntaId: z.string().trim().min(1).max(60), escolhida: z.number().int().min(0) }))
    .max(PERGUNTAS_MAX)
});
export type RegistroEnvio = z.infer<typeof registroEnvioSchema>;

/** Cada pergunta como foi respondida (fica no registro: o histórico continua legível se o quiz mudar). */
export type ItemRespondido = { enunciado: string; alternativas: string[]; correta: number; escolhida: number };
export type Correcao = { acertos: number; total: number; nota: number; itens: ItemRespondido[] };

/** Nota de 0 a 100, arredondada. */
export const notaDe = (acertos: number, total: number) => (total ? Math.round((acertos * 100) / total) : 0);

/** Corrige o quiz. Toda pergunta precisa de resposta, dentro das alternativas dela; resposta a pergunta que não existe é recusada. */
export function corrigir(
  perguntas: readonly Pergunta[],
  respostas: readonly { perguntaId: string; escolhida: number }[]
): { erros: string[] } | Correcao {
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

/** GET /api/dp/treinamentos: o cadastro e quem fez (a mais recente primeiro). */
export type TreinamentosResposta = {
  treinamentos: TreinamentoLinha[];
  registros: RegistroLinha[];
  podeEditar: boolean;
  hoje: string;
};

/** GET /api/dp/colaboradores/:id/treinamentos: a seção Capacitação da pasta do colaborador. */
export type DoColaboradorResposta = { registros: RegistroLinha[] };

export const textoDaNota = (r: Pick<RegistroLinha, "acertos" | "total" | "nota">) => `${r.nota} (${r.acertos} de ${r.total})`;
