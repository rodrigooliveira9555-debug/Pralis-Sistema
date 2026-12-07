import { z } from "zod";

// Checklist de admissão (DP bloco 05b, migration 0038; o 05c acrescenta os itens da demissão). Decisões do Marco (06/12/2026): a
// situação de cada item sai da fonte dele — exame, período de teste, Cadastro Completo e ativação no servidor; documentos, contrato e
// uniforme nas telas de sempre (ainda no aparelho) — e o servidor guarda só o que é manual: responsável, prazo, observação e, onde a
// fonte não tem como dizer, a situação marcada pelo DP. "Admissão regularizada" é um estado à parte: NÃO trava a ativação (a trava
// continua a do 05a).

export const PROCESSOS = ["admissao", "demissao"] as const;
export type Processo = (typeof PROCESSOS)[number];
export const SITUACOES_MANUAIS = ["entregue", "nao_aplicavel"] as const;
export type SituacaoManual = (typeof SITUACOES_MANUAIS)[number];

// fonte: onde a situação nasce. manual = só o DP marca. situacoes: o que o DP pode marcar à mão naquele item.
export type ItemDefinido = {
  id: string;
  nome: string;
  fonte: "servidor" | "aparelho" | "manual";
  situacoes: readonly SituacaoManual[];
};
export const ITENS: Record<Processo, readonly ItemDefinido[]> = {
  admissao: [
    { id: "cadastro", nome: "Cadastro Simples", fonte: "servidor", situacoes: [] },
    { id: "exame", nome: "Exame Admissional APTO", fonte: "servidor", situacoes: [] },
    { id: "periodo", nome: "Período de Teste aprovado", fonte: "servidor", situacoes: [] },
    { id: "completo", nome: "Cadastro Completo", fonte: "servidor", situacoes: [] },
    { id: "documentos", nome: "Documentos assinados", fonte: "aparelho", situacoes: [] },
    { id: "contrato", nome: "Contrato de Trabalho assinado", fonte: "aparelho", situacoes: [] },
    { id: "uniforme", nome: "Uniforme do cargo entregue", fonte: "aparelho", situacoes: ["nao_aplicavel"] },
    { id: "capacitacao", nome: "Capacitação inicial", fonte: "manual", situacoes: ["entregue", "nao_aplicavel"] },
    { id: "ativacao", nome: "Colaborador ativado", fonte: "servidor", situacoes: [] }
  ],
  // Demissão (bloco 05c, PDF §5.3 e conversa §39): o exame e a conclusão vêm do servidor; os uniformes com a pessoa, da tela de
  // Uniformes (ainda no aparelho); patrimônio/crachá, a conferência dos lançamentos e os dados da rescisão o DP marca.
  demissao: [
    { id: "exame", nome: "Exame Demissional", fonte: "servidor", situacoes: [] },
    { id: "uniforme", nome: "Uniformes devolvidos", fonte: "aparelho", situacoes: ["nao_aplicavel"] },
    { id: "patrimonio", nome: "Patrimônio e crachá devolvidos", fonte: "manual", situacoes: ["entregue", "nao_aplicavel"] },
    { id: "lancamentos", nome: "Lançamentos conferidos", fonte: "manual", situacoes: ["entregue", "nao_aplicavel"] },
    { id: "rescisao", nome: "Dados da rescisão ao contador", fonte: "manual", situacoes: ["entregue", "nao_aplicavel"] },
    { id: "conclusao", nome: "Desligamento concluído", fonte: "servidor", situacoes: [] }
  ]
};
export const itemDefinido = (processo: Processo, item: string) => ITENS[processo].find((i) => i.id === item) ?? null;

const dataIso = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Data inválida.");

export const gravacaoItemSchema = z
  .object({
    situacao: z.enum(SITUACOES_MANUAIS).nullable(),
    concluidoEm: dataIso.nullable(),
    responsavelId: z.string().trim().min(1).max(120).nullable(),
    prazo: dataIso.nullable(),
    observacao: z.string().trim().max(500),
    versao: z.number().int().min(1).nullable()
  })
  .superRefine((x, ctx) => {
    if (x.situacao === "entregue" && !x.concluidoEm) {
      ctx.addIssue({ code: "custom", path: ["concluidoEm"], message: "Informe a data em que foi feito." });
    }
    if (x.situacao !== "entregue" && x.concluidoEm) {
      ctx.addIssue({ code: "custom", path: ["concluidoEm"], message: "A data só vale para item feito." });
    }
    if (x.situacao === "nao_aplicavel" && !x.observacao) {
      ctx.addIssue({ code: "custom", path: ["observacao"], message: "Diga por que não se aplica." });
    }
  });
export type GravacaoItem = z.infer<typeof gravacaoItemSchema>;

// O que o item aceita, conferido na API junto com o esquema (o esquema não sabe qual item é).
export function erroDoItem(def: ItemDefinido, situacao: SituacaoManual | null): string | null {
  if (situacao && !def.situacoes.includes(situacao)) {
    return def.fonte === "manual"
      ? "Situação inválida para este item."
      : `${def.nome}: a situação vem da própria tela; aqui só responsável, prazo e observação.`;
  }
  return null;
}

export type ItemChecklist = {
  colaboradorId: string;
  processo: Processo;
  item: string;
  situacao: SituacaoManual | null;
  concluidoEm: string | null;
  responsavelId: string | null;
  prazo: string | null;
  observacao: string;
  versao: number;
  atualizadoEm: string;
};
export type Responsavel = { id: string; nome: string };
export type ChecklistResposta = { itens: ItemChecklist[]; responsaveis: Responsavel[] };
