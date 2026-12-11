import {
  situacaoDaExperiencia,
  type SituacaoExperiencia,
} from "@cicluz/shared/dp/experiencia-regras.ts";
import type { Pessoa } from "../../site/globais.ts";
import { dataBR } from "../../site/formato.ts";

// Contrato de experiência no DES - Período de Teste (0073, P-85): os prazos registrados em DES - Contrato de Trabalho e o aviso de
// vencimento (parâmetro do DP aviso_experiencia_dias). Regras de prazo de servidor/shared (experiencia-regras.ts); aqui só a lista.

export type LinhaExperiencia = { p: Pessoa; s: SituacaoExperiencia };

/** Quem tem contrato de experiência: em curso primeiro (o que vence antes no topo), depois quem aguarda início, depois os encerrados. */
export function experiencias(pessoas: Pessoa[], hoje: string, avisoDias: number): LinhaExperiencia[] {
  const ordem = { primeira: 0, prorrogacao: 0, aguardando: 1, encerrada: 2 } as const;
  return pessoas
    .filter((p) => !p.demo && p.experience && p.status !== "INATIVO")
    .map((p) => {
      const e = p.experience!;
      return {
        p,
        s: situacaoDaExperiencia(
          { inicio: e.start, primeiraEtapaDias: e.stage1Days, prorrogacaoDias: e.stage2Days },
          hoje,
          avisoDias,
        ),
      };
    })
    .sort(
      (a, b) =>
        ordem[a.s.etapa] - ordem[b.s.etapa] ||
        (a.s.etapa === "encerrada"
          ? b.s.fim.localeCompare(a.s.fim)
          : (a.s.venceEm ?? a.p.experience!.start).localeCompare(b.s.venceEm ?? b.p.experience!.start)) ||
        a.p.name.localeCompare(b.p.name),
    );
}

export const ETAPA: Record<SituacaoExperiencia["etapa"], string> = {
  aguardando: "Aguardando início",
  primeira: "1ª etapa",
  prorrogacao: "Prorrogação",
  encerrada: "Encerrada",
};

/** A pílula do prazo: vence hoje e dentro do aviso em vermelho (como a antiga lista de DES - Contrato de Trabalho), no prazo em verde. */
export function pillDoPrazo(s: SituacaoExperiencia): { texto: string; classe: string } {
  if (s.faltam === null) return { texto: s.etapa === "encerrada" ? "Encerrada" : "Aguardando", classe: "" };
  if (s.faltam === 0) return { texto: "Vence hoje", classe: "p-red" };
  if (s.aviso) return { texto: s.faltam === 1 ? "Vence amanhã" : `Vence em ${s.faltam} dias`, classe: "p-red" };
  return { texto: `No prazo · ${s.faltam} dias`, classe: "p-green" };
}

/** O texto do aviso: na 1ª etapa o DP decide se prorroga; na prorrogação, a experiência termina. O sistema não decide nada. */
export function textoDoAviso(s: SituacaoExperiencia): string {
  const quando = s.faltam === 0 ? "hoje" : "em " + dataBR(s.venceEm ?? "");
  if (s.etapa === "primeira") {
    return s.fimProrrogacao
      ? `A 1ª etapa vence ${quando}. A prorrogação está prevista até ${dataBR(s.fimProrrogacao)}: confirme com o gestor.`
      : `A 1ª etapa vence ${quando}, sem prorrogação prevista: a experiência termina nesse dia.`;
  }
  return `A prorrogação vence ${quando}: a experiência termina nesse dia.`;
}
