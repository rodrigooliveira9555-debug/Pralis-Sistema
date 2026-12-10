import {
  ALTERNATIVAS_MIN,
  errosDoTreinamento,
  type Pergunta,
  type TreinamentoEnvio,
  type TreinamentoLinha,
} from "@cicluz/shared/dp/treinamentos-regras.ts";

// Regras só da tela de Capacitação (DES - Capacitação / Desenvolvimento): o rascunho da janela do treinamento, o texto dos cargos e o
// filtro de quem fez. A validação é a do shared (a mesma do servidor).

export const LETRAS = "ABCDEF";

/** Pergunta em edição: as alternativas ganham id para a lista não trocar os campos ao tirar uma do meio. */
export type PerguntaRascunho = {
  id: string;
  enunciado: string;
  alternativas: { id: string; texto: string }[];
  correta: number;
};
export type Rascunho = {
  titulo: string;
  descricao: string;
  videoUrl: string;
  cargos: string[];
  perguntas: PerguntaRascunho[];
  ativo: boolean;
};

let seq = 0;
export const novoId = (prefixo: string) => prefixo + "-" + Date.now().toString(36) + "-" + (++seq).toString(36);

export const perguntaVazia = (): PerguntaRascunho => ({
  id: novoId("p"),
  enunciado: "",
  alternativas: Array.from({ length: ALTERNATIVAS_MIN }, () => ({ id: novoId("a"), texto: "" })),
  correta: -1,
});

export function rascunhoDe(t: TreinamentoLinha | null): Rascunho {
  if (!t) return { titulo: "", descricao: "", videoUrl: "", cargos: [], perguntas: [perguntaVazia()], ativo: true };
  return {
    titulo: t.titulo,
    descricao: t.descricao ?? "",
    videoUrl: t.videoUrl,
    cargos: [...t.cargos],
    perguntas: t.perguntas.map((p) => ({
      id: p.id,
      enunciado: p.enunciado,
      alternativas: p.alternativas.map((texto) => ({ id: novoId("a"), texto })),
      correta: p.correta,
    })),
    ativo: t.ativo,
  };
}

/** O que vai ao servidor, ou os erros (os mesmos que o servidor daria). */
export function envioDe(r: Rascunho, versao: number | null): { corpo: TreinamentoEnvio } | { erros: string[] } {
  const perguntas: Pergunta[] = r.perguntas.map((p) => ({
    id: p.id,
    enunciado: p.enunciado.trim(),
    alternativas: p.alternativas.map((a) => a.texto.trim()),
    correta: p.correta,
  }));
  const corpo: TreinamentoEnvio = {
    titulo: r.titulo.trim(),
    descricao: r.descricao.trim() || null,
    videoUrl: r.videoUrl.trim(),
    cargos: r.cargos,
    perguntas,
    ativo: r.ativo,
    versao,
  };
  const erros = errosDoTreinamento(corpo);
  return erros.length ? { erros } : { corpo };
}

/** "Todos os cargos" ou os nomes, na ordem do cadastro; cargo que saiu do cadastro aparece como tal. */
export function textoDosCargos(chaves: readonly string[], nomes: ReadonlyMap<string, string>): string {
  if (!chaves.length) return "Todos os cargos";
  return chaves.map((c) => nomes.get(c) ?? "Cargo fora do cadastro").join(", ");
}

export const textoPerguntas = (n: number) => n + (n === 1 ? " pergunta" : " perguntas");
export const textoPessoas = (n: number) => (n ? n + (n === 1 ? " pessoa" : " pessoas") : "Ninguém ainda");

const dobrar = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLocaleLowerCase("pt-BR");

/** Filtro da lista "Quem fez": pelo nome da pessoa ou pelo título do treinamento. */
export const casaBusca = (r: { colaboradorNome: string; treinamentoTitulo: string }, busca: string) =>
  !busca.trim() || dobrar(r.colaboradorNome + " " + r.treinamentoTitulo).includes(dobrar(busca.trim()));
