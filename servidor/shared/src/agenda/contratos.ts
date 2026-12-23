import { z } from "zod";
import { AREAS_PERMISSAO } from "../acessos.ts";
import { compromissoIdSchema } from "../agenda.ts";
import type { Acesso, Nota, Pessoa } from "./regras.ts";

// Agenda no servidor: o que a tela manda e o que recebe (plano docs/AGENDA_NO_SERVIDOR_PLANO.md, seção 3).
// A regra (permissão, validação, repetição) está em ./regras.ts; aqui só a forma e os limites de tamanho.

const DATA = /^\d{4}-\d{2}-\d{2}$/;
const HORA = /^([01]\d|2[0-3]):[0-5]\d$/;
/** Endereço de tela do site (#/setor/item/tela…), o mesmo que o base/enderecos grava. */
export const VINCULO_TELA = /^#\/[A-Za-z0-9%/_.-]{1,300}$/;
/** Ação que uma tela sabe contar (P-53): "<tela>:<ação>", ex.: produtos:excluir. */
export const ACAO_TELA = /^[a-z]{1,30}:[a-z-]{1,30}$/;
const VINCULO_REF = /^[A-Za-z0-9:_.-]{1,200}$/;
/** Id de um nó do cadastro DES - Área / Setor / Local (cicluz-location-tree-v1). */
export const AREA_ID = /^[A-Za-z0-9_.:-]{1,100}$/;
/** '' ou 'AAAA-MM-DD' (a data inválida de calendário é recusada por regras.validar, com a mensagem da tela). */
const dataOuVazio = z.union([z.literal(""), z.string().regex(DATA, "Data inválida")]);
const horaOuVazio = z.union([z.literal(""), z.string().regex(HORA, "Hora inválida")]);
const texto = (max: number) => z.string().max(max, `Passa de ${max} letras`);

export const pessoaAgendaSchema = z.object({
  id: z.string().trim().min(1).max(200),
  responsavel: z.boolean().default(false),
  ver: z.boolean().default(false),
  editar: z.boolean().default(false),
  concluir: z.boolean().default(false),
  excluir: z.boolean().default(false)
});

/**
 * Ação de uma atividade (0014, P-58): a ação da tela do compromisso que conta (ex.: produtos:excluir), quantas vezes em
 * cada repetição e, quando a tela sabe, o grupo (Produtos: "grupo" ou "grupo|subgrupo" de MER - Grupos de Mercadorias;
 * '' = qualquer). Várias por atividade; a mesma ação pode vir duas vezes com grupos diferentes.
 */
export const acaoAtividadeSchema = z.object({
  id: z.string().regex(/^[A-Za-z0-9_-]{1,60}$/, "Ação inválida").optional(),
  acao: z.string().regex(ACAO_TELA, "Ação de tela inválida"),
  quantidade: z.number().int().min(1, "Quantidade de 1 a 365").max(365, "Quantidade de 1 a 365"),
  grupo: z.string().trim().max(200).default("")
});

/* ---------- Perfis comportamentais (0019, P-67) ---------- */
export const tracoPerfilSchema = z.enum(["criatividade", "comunicacao", "conexao", "influencia", "planejamento", "execucao"]);
export const idPerfilSchema = z.string().regex(/^[A-Za-z0-9_.:-]{1,100}$/, "Característica inválida");
/** A lista inteira das características (a tela manda tudo; a que some vira inativa — nada se apaga). */
export const caracteristicasPerfilSchema = z.object({
  caracteristicas: z.array(z.object({
    id: idPerfilSchema,
    traco: tracoPerfilSchema,
    nome: z.string().trim().min(1, "Escreva o nome da característica.").max(80, "Nome com até 80 letras."),
    descricao: z.string().trim().max(300, "Descrição com até 300 letras.").default(""),
    ativa: z.boolean().default(true)
  })).max(300)
});
export type CaracteristicasPerfil = z.infer<typeof caracteristicasPerfilSchema>;
/** O perfil de uma pessoa: nível de 0 a 5 em cada traço e as características que ela tem. */
export const perfilPessoaSchema = z.object({
  niveis: z.partialRecord(tracoPerfilSchema, z.number().int().min(0, "Nível de 0 a 5").max(5, "Nível de 0 a 5")).default({}),
  caracteristicaIds: z.array(idPerfilSchema).max(300).default([])
});
export type PerfilPessoaEnvio = z.infer<typeof perfilPessoaSchema>;
/** A própria pessoa responde o questionário (0022): cada frase de 1 a 5 e as características que combinam com ela. */
export const questionarioPerfilSchema = z.object({
  respostas: z.record(z.string().regex(/^[a-z]{3}-[0-9]$/), z.number().int().min(1, "Responda de 1 a 5").max(5, "Responda de 1 a 5")),
  caracteristicaIds: z.array(idPerfilSchema).max(300).default([])
});
export type QuestionarioPerfilEnvio = z.infer<typeof questionarioPerfilSchema>;
/** Sugestão de quem combina com a atividade: só a nota de cada candidato (o perfil das pessoas não sai daqui). */
export const sugestaoPerfilSchema = z.object({
  tracos: z.array(tracoPerfilSchema).max(6).default([]),
  caracteristicaIds: z.array(idPerfilSchema).max(30).default([]),
  candidatos: z.array(z.string().trim().min(1).max(200)).min(1).max(100)
});
export type CaracteristicaPerfilResposta = { id: string; traco: string; nome: string; descricao: string; ativa: boolean; ordem: number };
export type PerfilPessoaResposta = {
  usuarioId: string; nome: string; niveis: Record<string, number>; caracteristicaIds: string[]; atualizadoEm: string;
  /** Questionário (0022): de onde veio ('questionario' | 'gestor' | ''), quando a pessoa respondeu e as respostas (só para ela e para quem edita). */
  origem: string; respondidoEm: string; respostas: Record<string, number>;
};
export type PerfisResposta = {
  /** Pode mudar características e o perfil das pessoas (administrador ou quem gerencia pessoas). */
  podeEditar: boolean;
  caracteristicas: CaracteristicaPerfilResposta[];
  /** Quem pode editar vê todas as contas; os outros, só a própria. */
  pessoas: PerfilPessoaResposta[];
};
export type SugestaoPerfilResposta = Array<{ usuarioId: string; pontos: number; caracteristicas: number; deCaracteristicas: number }>;

/** Hora fora do expediente (0018, P-58 (c)): '' = não definida (no compromisso) ou "a de cima" (na atividade e na subatividade). Nomes: REMUNERACOES_FORA (regras.ts). */
export const horaForaSchema = z.enum(["", "nao-remunerada", "comum", "extra-50", "extra-100"]);
/** Regra de interação (0020, P-58 item 6): só no expediente ou também fora, por quanto tempo (minutos; nulo = sem limite). */
export const interacaoForaSchema = z.enum(["", "so-expediente", "tambem-fora"]);
const camposInteracao = {
  interacaoFora: interacaoForaSchema.optional(),
  interacaoForaMinutos: z.number().int().min(1, "Tempo de 1 a 1440 minutos").max(1440, "Tempo de 1 a 1440 minutos").nullable().optional()
};

/**
 * Atividade do compromisso (P-58; na tela antiga, "subtarefa"). Os campos novos são opcionais: sem o campo (tela antiga,
 * mapa mental) fica o que estava. Sem executor escolhido, o executor é o gestor. `concluida` só muda pelo PUT da
 * atividade (com a prova, quando não há tela) — o formulário não conclui atividade.
 */
export const subtarefaSchema = z.object({
  id: compromissoIdSchema.optional(),
  titulo: texto(200),
  concluida: z.boolean().default(false),
  executorId: z.union([z.literal(""), z.string().trim().min(1).max(200)]).optional(),
  supervisorIds: z.array(z.string().trim().min(1).max(200)).max(50).optional(),
  /** Prazo: dias depois da data do compromisso (0 = no dia), a mesma distância em cada repetição. */
  prazoDias: z.number().int().min(0, "Prazo de 0 a 365 dias").max(365, "Prazo de 0 a 365 dias").nullable().optional(),
  prazoHora: horaOuVazio.optional(),
  /** Ações que contam (0014). Sem o campo, ficam as que estavam. Só com tela ligada ao compromisso. */
  acoes: z.array(acaoAtividadeSchema).max(20).optional(),
  /** Subatividades (P-58, 30/11/2026). Sem o campo, ficam as que estavam. */
  subatividades: z.array(z.lazy(() => subatividadeSchema)).max(50).optional(),
  /** Hora fora do expediente ('' = a do compromisso). Sem o campo, fica. */
  horaForaTipo: horaForaSchema.optional(),
  /**
   * Fornecedor ou prestador de serviço ligado à atividade (P-58 (d), Zé 30/11/2026: "só que possam ser vinculados a alguma
   * atividade"), pelo id do cadastro (MER - Fornecedores ou DES - Prestadores de Serviços), nunca pelo nome. Sem acesso
   * ao sistema. '' = nenhum. Sem o campo, fica.
   */
  terceiroTipo: z.enum(["", "fornecedor", "prestador"]).optional(),
  terceiroId: z.union([z.literal(""), z.string().regex(/^[A-Za-z0-9_.:-]{1,100}$/, "Cadastro inválido")]).optional(),
  /** Perfil que a atividade pede (0019, P-67): traços e características, pelo id. Sem o campo, fica. */
  perfilTracos: z.array(tracoPerfilSchema).max(6).optional(),
  perfilCaracteristicas: z.array(idPerfilSchema).max(30).optional(),
  /** Regra de interação (0020): '' = a do compromisso. Sem o campo, fica. */
  ...camposInteracao
});

/**
 * Subatividade: atividade dentro de uma atividade (P-58; Zé 30/11/2026). Executor ('' = o executor da atividade de cima),
 * prazo próprio (dias depois da data do compromisso + hora). Concluir é pelo PUT da subatividade (com a prova, sem tela).
 */
export const subatividadeSchema = z.object({
  id: compromissoIdSchema.optional(),
  titulo: texto(200),
  concluida: z.boolean().default(false),
  executorId: z.union([z.literal(""), z.string().trim().min(1).max(200)]).optional(),
  prazoDias: z.number().int().min(0, "Prazo de 0 a 365 dias").max(365, "Prazo de 0 a 365 dias").nullable().optional(),
  prazoHora: horaOuVazio.optional(),
  /** Hora fora do expediente ('' = a da atividade). Sem o campo, fica. */
  horaForaTipo: horaForaSchema.optional(),
  /** Regra de interação (0020): '' = a da atividade. Sem o campo, fica. */
  ...camposInteracao
});

export const repeticaoSchema = z.object({
  tipo: z.enum(["nunca", "hora", "dia", "dias-uteis", "fins-de-semana", "semana", "quinzena", "mes", "trimestre", "semestre", "ano", "personalizada"]),
  intervalo: z.coerce.number().int().min(1).max(99).default(1),
  unidade: z.enum(["dia", "semana", "mes", "ano"]).default("semana"),
  diasSemana: z.array(z.number().int().min(0).max(6)).max(7).default([]),
  fim: z
    .object({
      tipo: z.enum(["nunca", "data", "vezes"]).default("nunca"),
      data: dataOuVazio.default(""),
      vezes: z.coerce.number().int().min(0).max(999).default(0)
    })
    .default({ tipo: "nunca", data: "", vezes: 0 })
});

export const localizacaoSchema = z.object({
  lat: z.number().min(-90).max(90).optional(),
  lng: z.number().min(-180).max(180).optional(),
  aviso: z.enum(["", "entrar", "sair"]).default(""),
  raio: z.coerce.number().int().min(50).max(50000).default(200)
});

export const PRIORIDADES_AGENDA = ["muito-baixa", "baixa", "normal", "alta", "muito-alta"] as const;
export const TIPOS_AVALIACAO_AGENDA = ["", "estrelas", "niveis", "nps", "feito"] as const;

/** O formulário inteiro do compromisso (criar e editar). */
const camposCompromisso = {
  grupoId: compromissoIdSchema,
  titulo: texto(300),
  notas: texto(20000).default(""),
  url: texto(2000).default(""),
  local: texto(500).default(""),
  localizacao: localizacaoSchema.nullable().default(null),
  data: dataOuVazio.default(""),
  hora: horaOuVazio.default(""),
  horaFim: horaOuVazio.default(""),
  repeticao: repeticaoSchema.nullable().default(null),
  alerta: z.number().int().min(0).max(40320).nullable().default(null),
  prioridade: z.enum(PRIORIDADES_AGENDA).default("normal"),
  sinalizado: z.boolean().default(false),
  etiquetas: z.array(texto(200)).max(50).default([]),
  subtarefas: z.array(subtarefaSchema).max(200).default([]),
  pessoas: z.array(pessoaAgendaSchema).max(100).default([]),
  avaliacaoTipo: z.enum(TIPOS_AVALIACAO_AGENDA).default(""),
  colunaId: z.union([z.literal(""), compromissoIdSchema]).default(""),
  // Tela ligada (ícone roxo de agendar, P-46): a tarefa abre essa tela. '' = sem tela.
  vinculoTela: z.union([z.literal(""), z.string().regex(VINCULO_TELA, "Endereço de tela inválido")]).default(""),
  vinculoTitulo: texto(120).default(""),
  // Área (0013, P-58): nó do DES - Área / Setor / Local, pelo id. '' = sem área. Sem o campo (tela antiga): fica a que estava.
  areaId: z.union([z.literal(""), z.string().regex(AREA_ID, "Área inválida")]).optional(),
  // Rotina da área (0016, P-58): o compromisso vira o modelo e cada pessoa da área recebe a sua cópia. Sem o campo, fica.
  rotinaArea: z.boolean().optional(),
  // Cargos da rotina (0021): só recebe quem tem um destes cargos ('' nenhum = todos da área). Sem o campo, fica.
  rotinaCargoIds: z.array(z.string().regex(/^[A-Za-z0-9_.:-]{1,100}$/, "Cargo inválido")).max(50).optional(),
  // Hora fora do expediente (0018). Sem o campo (tela antiga), fica a que estava.
  horaForaTipo: horaForaSchema.optional(),
  // Regra de interação (0020). Sem o campo, fica.
  ...camposInteracao
};

/** Criar: o id vem do aparelho (ag-<uuid>), para repetir o pedido sem duplicar. */
export const compromissoCriacaoSchema = z.object({ id: compromissoIdSchema, ...camposCompromisso });
/** Editar o formulário inteiro: com a versão que a tela tinha. */
export const compromissoEdicaoSchema = z.object({ versao: z.number().int().min(1), ...camposCompromisso });
/**
 * Mudança parcial (renomear, prioridade, sinalizar, mover de dia/hora/lista/coluna, ordem, subtarefas do mapa).
 * Passa pela MESMA função do formulário. `antesDe`: põe na ordem manual antes desse compromisso (null = no fim).
 */
export const compromissoMudancaSchema = z
  .object({
    versao: z.number().int().min(1),
    titulo: camposCompromisso.titulo.optional(),
    prioridade: z.enum(PRIORIDADES_AGENDA).optional(),
    sinalizado: z.boolean().optional(),
    grupoId: compromissoIdSchema.optional(),
    colunaId: z.union([z.literal(""), compromissoIdSchema]).optional(),
    data: dataOuVazio.optional(),
    hora: horaOuVazio.optional(),
    horaFim: horaOuVazio.optional(),
    subtarefas: z.array(subtarefaSchema).max(200).optional(),
    antesDe: compromissoIdSchema.nullable().optional()
  })
  .strict();

/** Concluir/reabrir pelo ESTADO desejado (o segundo toque pede o mesmo estado e recebe o mesmo resultado). */
export const conclusaoSchema = z.discriminatedUnion("concluida", [
  z.object({ concluida: z.literal(true), ocorrencia: z.string().regex(DATA, "Data inválida").optional() }),
  z.object({ concluida: z.literal(false) })
]);
/** Concluir/reabrir uma atividade. Sem tela ligada, concluir pede a prova: um arquivo já enviado a este compromisso. */
export const subtarefaEstadoSchema = z.object({ concluida: z.boolean(), provaArquivoId: z.string().uuid("Prova inválida").optional() });
export const exclusaoCompromissoSchema = z.object({ versao: z.coerce.number().int().min(1) });
export const limparConcluidosSchema = z.object({ grupoId: compromissoIdSchema.optional() });

export type CompromissoCriacao = z.infer<typeof compromissoCriacaoSchema>;
export type CompromissoEdicao = z.infer<typeof compromissoEdicaoSchema>;
export type CompromissoMudanca = z.infer<typeof compromissoMudancaSchema>;
export type Conclusao = z.infer<typeof conclusaoSchema>;

/* ---------- Respostas ---------- */

export type RepeticaoResposta = {
  tipo: string; intervalo: number; unidade: string; diasSemana: number[];
  fim: { tipo: string; data: string; vezes: number }; feitas: number; ancora: string;
};
export type SubtarefaResposta = {
  id: string; titulo: string; concluida: boolean; concluidaEm: string;
  /** Atividade (P-58): executor (sempre há um; sem escolha, o gestor), supervisores, prazo e a prova de quem concluiu. */
  executorId: string; supervisorIds: string[]; prazoDias: number | null; prazoHora: string; concluidaPor: string; provaArquivoId: string;
  /** Ações que contam (0014) e quantas já foram feitas na repetição pendente. */
  acoes: AcaoAtividadeResposta[];
  /** Subatividades (P-58): sem executor gravado, o executor é o da atividade. */
  subatividades: SubatividadeResposta[];
  /** Hora fora do expediente ('' = a do compromisso). */
  horaForaTipo: string;
  /** Fornecedor ou prestador ligado (P-58 (d)): o tipo e o id do cadastro ('' = nenhum). */
  terceiroTipo: string; terceiroId: string;
  /** Perfil que a atividade pede (0019, P-67). */
  perfilTracos: string[]; perfilCaracteristicas: string[];
  /** Regra de interação (0020): '' = a do compromisso. */
  interacaoFora: string; interacaoForaMinutos: number | null;
  /** Nota do gestor ao fornecedor/prestador desta atividade (0021); null = ainda não avaliado. */
  avaliacaoTerceiro: { terceiroTipo: string; terceiroId: string; porId: string; tipo: string; valor: number; comentario: string; em: string } | null;
};
export type SubatividadeResposta = {
  id: string; titulo: string; concluida: boolean; concluidaEm: string; executorId: string;
  prazoDias: number | null; prazoHora: string; concluidaPor: string; provaArquivoId: string;
  /** Hora fora do expediente ('' = a da atividade). */
  horaForaTipo: string;
  /** Regra de interação (0020): '' = a da atividade. */
  interacaoFora: string; interacaoForaMinutos: number | null;
};
export type AcaoAtividadeResposta = { id: string; acao: string; quantidade: number; grupo: string; feitas: number };
export type CompromissoResposta = {
  id: string;
  grupoId: string;
  /** Gestor (quem criou): o `criadoPor` da tela. */
  gestorId: string;
  titulo: string; notas: string; url: string; local: string;
  localizacao: { lat?: number; lng?: number; aviso: string; raio: number } | null;
  data: string; hora: string; horaFim: string;
  repeticao: RepeticaoResposta | null;
  alerta: number | null;
  /** Soneca DESTA pessoa ('' = sem soneca). */
  adiadoPara: string;
  prioridade: string; sinalizado: boolean; etiquetas: string[];
  subtarefas: SubtarefaResposta[];
  pessoas: Pessoa[];
  /** Só as notas que esta pessoa pode ver (gestor: todas; responsável: a própria autoavaliação). */
  avaliacao: { tipo: string; notas: Nota[] };
  colunaId: string; ordem: number;
  concluida: boolean; concluidaEm: string;
  origemId: string; ocorrencia: string;
  /** Tela que a tarefa abre ('' = nenhuma), o nome dela e a referência de quem criou pela tela ('' = criada à mão). */
  vinculoTela: string; vinculoTitulo: string; vinculoRef: string;
  /** Área do DES - Área / Setor / Local ('' = nenhuma), pelo id (P-58). */
  areaId: string;
  /** Rotina da área (0016): é o modelo; ou é a cópia de uma pessoa (o id do modelo); quantas cópias abertas o modelo tem. */
  rotinaArea: boolean; rotinaModeloId: string; rotinaPessoas: number;
  /** Cargos da rotina (0021): vazio = todos da área. */
  rotinaCargoIds: string[];
  /** Hora fora do expediente (0018): '' = não definida. */
  horaForaTipo: string;
  /** Regra de interação (0020): '' = segue a configuração da pessoa. */
  interacaoFora: string; interacaoForaMinutos: number | null;
  criadoEm: string; atualizadoEm: string;
  versao: number;
  /** Calculado no servidor: a tela não calcula permissão. */
  acesso: Acesso;
};
export type GrupoAgendaResposta = {
  id: string; nome: string; cor: string; icone: string; ordenacao: string; ordem: number;
  donoId: string; membro: boolean; podeGerir: boolean; versao: number;
  /** Área do Acesso por Tela ligada à lista ('' = membros escolhidos à mão). P-46 item 3. */
  area: AreaLista;
};
export type ColunaAgendaResposta = { id: string; nome: string; ordem: number };
export type RelacaoAgendaResposta = { id: string; de: string; para: string; rotulo: string };
export type AgendaResposta = {
  /** noServidor = a Agenda já foi levada do documento para as tabelas. Antes disso, tudo vem vazio. */
  estado: { noServidor: boolean; versao: number };
  usuarioId: string;
  /** Pode marcar "rotina da área" (0016): o administrador e quem gerencia pessoas. */
  podeMarcarRotina: boolean;
  grupos: GrupoAgendaResposta[];
  colunas: ColunaAgendaResposta[];
  compromissos: CompromissoResposta[];
  relacoes: RelacaoAgendaResposta[];
};

/* ---------- Listas (grupos), membros e colunas ---------- */

const nomeLista = z.string().trim().min(1, "Informe o nome da lista.").max(40, "O nome da lista passa de 40 letras.");
const corLista = z.string().regex(/^#[0-9a-fA-F]{6}$/, "Cor inválida");
const iconeLista = z.string().regex(/^[a-z0-9-]{1,30}$/, "Ícone inválido");
export const ORDENACOES_AGENDA = ["manual", "data", "criacao", "prioridade", "titulo"] as const;

/** Área do Acesso por Tela (P-46 item 3): lista ligada a uma área tem como membros as contas com permissão nela. */
export const AREAS_LISTA = AREAS_PERMISSAO.map(([area]) => area);
const areaLista = z.enum(["", ...AREAS_LISTA]);
export type AreaLista = z.infer<typeof areaLista>;
export const grupoCriacaoSchema = z.object({
  id: compromissoIdSchema, nome: nomeLista, cor: corLista, icone: iconeLista.default("lista"), area: areaLista.default("")
});
export const grupoEdicaoSchema = z.object({
  versao: z.number().int().min(1),
  nome: nomeLista.optional(),
  cor: corLista.optional(),
  icone: iconeLista.optional(),
  ordenacao: z.enum(ORDENACOES_AGENDA).optional(),
  area: areaLista.optional()
}).strict();
export const grupoMembrosSchema = z.object({ usuarioIds: z.array(z.string().trim().min(1).max(200)).max(500) });

const nomeColuna = z.string().trim().min(1, "Informe o nome da coluna.").max(30, "O nome da coluna passa de 30 letras.");
export const colunaCriacaoSchema = z.object({ id: compromissoIdSchema, nome: nomeColuna });
export const colunaEdicaoSchema = z.object({ nome: nomeColuna });

/* ---------- Ligações do mapa, avaliação e soneca ---------- */

const rotulo = z.string().trim().max(40, "O rótulo passa de 40 letras.").default("");
export const relacaoCriacaoSchema = z.object({ id: compromissoIdSchema, de: compromissoIdSchema, para: compromissoIdSchema, rotulo });
export const relacaoEdicaoSchema = z.object({ rotulo });
export const avaliacaoSchema = z.object({
  // Com atividadeId, é a nota do supervisor sobre a execução da atividade (0017); o avaliado é o executor dela.
  atividadeId: z.string().trim().max(100).optional(),
  avaliadoId: z.string().trim().max(200).default(""),
  valor: z.number().int(),
  comentario: z.string().trim().max(500, "O comentário passa de 500 letras.").default("")
});
/** Nota do gestor ao fornecedor/prestador de uma atividade feita (0021). */
export const avaliacaoTerceiroSchema = z.object({
  atividadeId: z.string().trim().min(1).max(100),
  valor: z.number().int(),
  comentario: z.string().trim().max(500, "O comentário passa de 500 letras.").default("")
});
export type AvaliacaoTerceiroEnvio = z.infer<typeof avaliacaoTerceiroSchema>;
export const adiamentoSchema = z.object({ ate: z.string().datetime({ offset: true }) });

export type GrupoCriacao = z.infer<typeof grupoCriacaoSchema>;
export type GrupoEdicao = z.infer<typeof grupoEdicaoSchema>;
export type RelacaoCriacao = z.infer<typeof relacaoCriacaoSchema>;
export type AvaliacaoEnvio = z.infer<typeof avaliacaoSchema>;
export type PessoaAgendaResposta = { id: string; nome: string };

/* ---------- Transferência do documento antigo para as tabelas ---------- */

export const LIMITE_CORPO_AGENDA = 15 * 1024 * 1024;
export const transferenciaAgendaSchema = z.object({
  /** A versão do documento que o administrador viu na prévia (mudou depois → refazer a prévia). null = não havia documento. */
  documentoVersao: z.number().int().min(1).nullable(),
  /** Conta que vira gestora dos compromissos sem criador (pergunta 7). */
  gestorSemCriador: z.string().trim().min(1).max(200)
  // Pessoas que não são conta (as de teste da lista provisória) não são ligadas a ninguém: ficam de fora (P-46, 24/11/2026).
});
export const copiaDoAparelhoSchema = z.object({ valor: z.string().min(2).max(LIMITE_CORPO_AGENDA) });
export type TransferenciaAgenda = z.infer<typeof transferenciaAgendaSchema>;
/** Uma linha "para conferir depois" da transferência (o que foi ajustado e guardado à parte). */
export type PendenciaTransferencia = { tipo: string; id?: string; titulo?: string; detalhe: string };
/** GET /api/agenda/transferencia: a prévia que o administrador vê antes de levar a Agenda (transferencia.service.ts › previa). */
export type PreviaTransferenciaAgenda = {
  jaTransferida: boolean;
  documento: { existe: boolean; versao: number | null };
  /** Listas, itens, concluidos, notas, relacoes, subtarefas… do documento antigo. */
  contagens: Record<string, number>;
  pendencias: PendenciaTransferencia[];
  /** As pessoas da lista provisória (não são contas): ficam de fora. */
  idsSemConta: Array<{ id: string; usos: number }>;
  itensSemCriador: number;
  /** As contas ativas, para escolher o gestor dos compromissos sem criador. */
  pessoas: Array<{ id: string; nome: string }>;
  orfaos: { mensagens: number; arquivos: number };
  perdidosEmConflito: Array<{ id: string; titulo: string; gravadoEm: string }>;
  somaFecha: boolean;
};

/* ---------- Rotina (0008, P-46): tarefa vinda de uma tela, configurações, desempenho, chat do grupo ---------- */

/**
 * Tarefa criada por uma tela (ex.: agendamento de pedido do Compras chegou na hora). `vinculoRef` é única por
 * empresa: pedir de novo devolve a mesma tarefa (dois aparelhos não duplicam). Vai para a lista "Tarefas das telas".
 */
/**
 * Telas que criam tarefa sozinhas: ocorrência do pedido de compra agendado, pedido de produção agendado,
 * lançar a produção de um pedido enviado e integração de colaborador novo (P-46 itens 1 e 2).
 */
export const VINCULO_REF_TELAS = /^(compras:oc|producao:pp|producao:lancar|pessoas:integracao):[A-Za-z0-9_.-]{1,180}$/;
/**
 * Regra automática por permissão (P-46 itens 1 e 2): a tarefa vai para TODAS as contas ativas com a permissão, e
 * quem dispara precisa ter a mesma permissão. Cada tipo de referência só aceita a sua permissão.
 */
export const REGRAS_POR_PERMISSAO = { "producao:lancar": "producao_lancar", "pessoas:integracao": "pessoas_editar" } as const;
export type PermissaoDeRegra = (typeof REGRAS_POR_PERMISSAO)[keyof typeof REGRAS_POR_PERMISSAO];
const tipoDeVinculo = (ref: string) => ref.split(":").slice(0, 2).join(":");
/** A permissão que a referência exige (regra automática) ou undefined (tarefa com responsáveis escolhidos). */
export const permissaoDaRegra = (ref: string): PermissaoDeRegra | undefined =>
  (REGRAS_POR_PERMISSAO as Record<string, PermissaoDeRegra>)[tipoDeVinculo(ref)];
export const tarefaDeTelaSchema = z.object({
  id: compromissoIdSchema,
  vinculoRef: z.string().regex(VINCULO_REF_TELAS, "Referência de tela desconhecida"),
  vinculoTela: z.string().regex(VINCULO_TELA, "Endereço de tela inválido"),
  vinculoTitulo: texto(120).min(1),
  titulo: texto(200).min(1),
  notas: texto(2000).default(""),
  data: dataOuVazio.default(""),
  hora: horaOuVazio.default(""),
  /** Contas que recebem a tarefa (responsáveis: veem e concluem). Ou isto, ou `paraQuemTem`. */
  responsaveis: z.array(z.string().trim().min(1).max(200)).min(1).max(50).optional(),
  /** Regra por permissão: o servidor resolve quem recebe (P-46 itens 1 e 2). */
  paraQuemTem: z.enum(["producao_lancar", "pessoas_editar"]).optional(),
  /** Subtarefas que já nascem com a tarefa (ex.: integração de colaborador novo). */
  subtarefas: z.array(texto(200).min(1)).max(10).default([])
}).superRefine((t, ctx) => {
  if (Boolean(t.responsaveis) === Boolean(t.paraQuemTem)) ctx.addIssue({ code: "custom", message: "Informe quem recebe a tarefa.", path: ["responsaveis"] });
  if (permissaoDaRegra(t.vinculoRef) !== t.paraQuemTem) ctx.addIssue({ code: "custom", message: "Esta tela não cria tarefa para esse grupo de pessoas.", path: ["paraQuemTem"] });
});
export const concluirPorVinculoSchema = z.object({ vinculoRef: z.string().regex(VINCULO_REF, "Referência inválida") });
/** Ação geral de toda tela do menu: "Salvar algo nesta tela" (Zé, 26/11/2026). Só conta para a tarefa ligada à tela. */
export const ACAO_GERAL = "tela:salvar";
/** A tela avisa: a ação foi feita n vezes (P-53). A ação geral vem com a tela em que aconteceu. */
export const acaoFeitaSchema = z
  .object({
    acao: z.string().regex(ACAO_TELA, "Ação de tela inválida"),
    quantidade: z.number().int().min(1).max(500).default(1),
    tela: z.string().regex(VINCULO_TELA, "Endereço de tela inválido").optional(),
    /** Grupo do que foi feito (Produtos: "grupo|subgrupo"), para a ação que pede um grupo. */
    grupo: z.string().trim().max(200).optional()
  })
  .strict()
  .refine((a) => a.acao !== ACAO_GERAL || Boolean(a.tela), { message: "A ação geral precisa da tela.", path: ["tela"] });
/** O administrador liga ou desliga o ícone de agendar numa tela (P-53). */
export const telaIconeSchema = z.object({ tela: z.string().regex(VINCULO_TELA, "Endereço de tela inválido"), mostrar: z.boolean() }).strict();
export type TarefaDeTela = z.infer<typeof tarefaDeTelaSchema>;

export const DIAS_EXPEDIENTE = [0, 1, 2, 3, 4, 5, 6] as const;
export const configPessoaSchema = z
  .object({
    expedienteDias: z.array(z.number().int().min(0).max(6)).max(7).default([]),
    expedienteInicio: horaOuVazio.default(""),
    expedienteFim: horaOuVazio.default(""),
    foraExpediente: z.enum(["permitir", "bloquear"]).default("permitir"),
    /** null = o padrão do sistema (INATIVIDADE_PADRAO_MINUTOS). P-46 item 4: vale para o sistema todo. */
    inatividadeMinutos: z.number().int().min(1, "Mínimo de 1 minuto").max(480, "Máximo de 480 minutos (8 horas)").nullable().default(null),
    /** false = nunca sai sozinho por tempo parado (o administrador escolhe quem; Zé, 25/11/2026). */
    saiPorTempoParado: z.boolean().default(true)
  })
  // Sem .strict(): a tela antiga (em cache depois de publicar) ainda manda "horaFora"; o campo é ignorado.
  .superRefine((c, ctx) => {
    if (Boolean(c.expedienteInicio) !== Boolean(c.expedienteFim)) ctx.addIssue({ code: "custom", message: "Informe o início e o fim do expediente, ou nenhum dos dois.", path: ["expedienteFim"] });
    else if (c.expedienteInicio && c.expedienteFim <= c.expedienteInicio) ctx.addIssue({ code: "custom", message: "O fim do expediente deve ser depois do início.", path: ["expedienteFim"] });
    if (c.expedienteInicio && !c.expedienteDias.length) ctx.addIssue({ code: "custom", message: "Marque os dias do expediente.", path: ["expedienteDias"] });
    // Bloquear sem expediente aqui é aceito: o expediente pode vir dos Horários/Escalas do colaborador ligado
    // (0009). Sem expediente nenhum, a Agenda simplesmente não fecha.
  });
/** Tempo parado padrão (P-46 item 4, Zé 24/11/2026): 15 minutos, no sistema todo. */
export const INATIVIDADE_PADRAO_MINUTOS = 15;
export type ConfigPessoa = z.infer<typeof configPessoaSchema>;
/** De onde vem o expediente: Horários/Escalas do colaborador ligado à conta, ou o das Configurações da Agenda. */
export type OrigemExpediente = "escala" | "agenda" | "nenhum";
export type ConfigPessoaResposta = ConfigPessoa & {
  usuarioId: string; nome: string; ativo: boolean; atualizadoEm: string;
  /** Conta ligada a um colaborador (P-46 item 5): o expediente vem dos Horários/Escalas dele. */
  colaboradorLigado: boolean; origemExpediente: OrigemExpediente; descricaoExpediente: string;
};
/** O que a própria pessoa recebe ao entrar: a regra dela e se agora está dentro do expediente. */
export type MinhaConfigResposta = ConfigPessoa & {
  dentroDoExpediente: boolean; bloqueadaAgora: boolean; descricaoExpediente: string; origemExpediente: OrigemExpediente;
  /** Tempo parado que vale para a pessoa (o dela ou o padrão); null = não sai sozinho (conta de posto do caixa). */
  inatividadeEfetivaMinutos: number | null;
};

/* ---------- Expediente vindo dos Horários/Escalas (0009, P-46 item 5) ---------- */

/** Janela que o aparelho manda: de 31 dias atrás até 62 dias à frente. */
export const EXPEDIENTE_DIAS_ANTES = 31;
export const EXPEDIENTE_DIAS_DEPOIS = 62;
const colaboradorId = z.string().regex(/^[A-Za-z0-9_.:-]{1,100}$/, "Colaborador inválido");
const diaExpediente = z
  .object({ dia: z.string().regex(DATA, "Data inválida"), trabalha: z.boolean(), inicio: horaOuVazio.default(""), fim: horaOuVazio.default("") })
  .strict()
  .superRefine((d, ctx) => {
    if (d.trabalha && (!d.inicio || !d.fim || d.inicio === d.fim)) ctx.addIssue({ code: "custom", message: "Dia de trabalho sem horário.", path: ["inicio"] });
    if (!d.trabalha && (d.inicio || d.fim)) ctx.addIssue({ code: "custom", message: "Folga não tem horário.", path: ["inicio"] });
  });
/**
 * O aparelho manda, para cada colaborador ligado a uma conta, o resultado dia a dia dos Horários/Escalas (só
 * trabalha/folga e o horário). Os dias de `de` a `ate` de cada colaborador enviado são substituídos.
 */
export const expedientesSchema = z
  .object({
    de: z.string().regex(DATA, "Data inválida"),
    ate: z.string().regex(DATA, "Data inválida"),
    colaboradores: z.array(z.object({ colaboradorId, dias: z.array(diaExpediente).max(120) }).strict()).max(500)
  })
  .strict()
  .refine((e) => e.ate >= e.de, { message: "O fim do período deve ser depois do início.", path: ["ate"] })
  .superRefine((e, ctx) => {
    for (const c of e.colaboradores) if (c.dias.some((d) => d.dia < e.de || d.dia > e.ate)) ctx.addIssue({ code: "custom", message: "Dia fora do período enviado.", path: ["colaboradores"] });
  });
export type ExpedientesEnvio = z.infer<typeof expedientesSchema>;

export const desempenhoQuerySchema = z.object({
  de: z.string().regex(DATA, "Data inválida"),
  ate: z.string().regex(DATA, "Data inválida")
}).refine((q) => q.ate >= q.de, { message: "O fim do período deve ser depois do início.", path: ["ate"] });
export type DesempenhoPessoa = {
  usuarioId: string; nome: string;
  /** Compromissos com data no período em que a pessoa é responsável. */
  recebidas: number; noPrazo: number; foraDoPrazo: number; naoFeitas: number; emAberto: number;
  /** Média, em horas, entre a criação e a conclusão (só as concluídas). null = nenhuma concluída. */
  tempoMedioRespostaHoras: number | null;
  /** Hora fora do expediente registrada no período (soma do maior registro de cada dia) e dias sem expediente com tarefa feita. */
  minutosForaExpediente: number; diasForaSemExpediente: number;
  /** Os mesmos minutos separados pela remuneração escolhida no compromisso/atividade (0018; '' = não definida). Só registro. */
  minutosPorRemuneracao: Record<string, number>;
};
export type DesempenhoResposta = { de: string; ate: string; pessoas: DesempenhoPessoa[] };

/* ---------- Mensagens (P-58, Zé 30/11/2026): chat por atividade, aba Mensagens e atividade criada pelo chat ---------- */

/** Atividade criada pelo chat ("Rodrigo, liga para a empresa", com executor e prazo). origem: o chat de onde veio ('' = do compromisso). */
export const atividadePeloChatSchema = z.object({
  origem: z.union([z.literal(""), compromissoIdSchema]).default(""),
  titulo: texto(200).trim().min(1, "Escreva a atividade."),
  executorId: z.string().trim().min(1, "Escolha o executor.").max(200),
  prazoDias: z.number().int().min(0, "Prazo de 0 a 365 dias").max(365, "Prazo de 0 a 365 dias").nullable().default(null),
  prazoHora: horaOuVazio.default("")
});
export type AtividadePeloChat = z.infer<typeof atividadePeloChatSchema>;

/** Uma conversa da aba Mensagens: grupo (lista), chat de um compromisso ou chat de uma atividade. */
export type ConversaResposta = {
  tipo: "grupo" | "compromisso" | "atividade";
  grupoId: string; compromissoId: string; atividadeId: string;
  titulo: string; subtitulo: string;
  ultima: { texto: string; autorNome: string; em: string } | null;
  naoLidas: number;
};
