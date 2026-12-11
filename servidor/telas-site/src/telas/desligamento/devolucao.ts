import {
  ROTULO_SITUACAO,
  type ItemDevolucao,
  type SituacaoDevolucao,
  type TipoDevolucao,
} from "@cicluz/shared/dp/devolucoes-regras.ts";
import type { EnvioDevolucao } from "../../api/dp.ts";

// Lista de devolução do desligamento (0075, P-90): crachá, chave e EPI fora do Uniformes. O que a janela manda ao servidor, com as
// mesmas mensagens da API, e a cor de cada situação. Sem React (devolucao.test.ts).

export const PILL_SITUACAO: Record<SituacaoDevolucao, string> = {
  pendente: "p-yellow",
  devolvido: "p-green",
  nao_devolvido: "p-red",
};

export const textoDaSituacao = (i: Pick<ItemDevolucao, "situacao" | "devolvidoEm">, dataBR: (iso: string) => string) =>
  ROTULO_SITUACAO[i.situacao] + (i.situacao === "devolvido" && i.devolvidoEm ? " em " + dataBR(i.devolvidoEm) : "");

type Campos = {
  tipo: string;
  descricao: string;
  identificacao: string;
  situacao: string;
  devolvidoEm: string;
  observacao: string;
};

/** Lançamento novo: só tipo, descrição e identificação (a devolução se registra depois). */
export function envioDoLancamento(
  c: Pick<Campos, "tipo" | "descricao" | "identificacao">,
): { erro: string } | { corpo: EnvioDevolucao } {
  if (!c.tipo) return { erro: "Escolha o tipo do item." };
  const descricao = c.descricao.trim();
  if (!descricao) return { erro: "Diga qual é o item (ex.: Chave do depósito)." };
  return { corpo: { tipo: c.tipo as TipoDevolucao, descricao, identificacao: c.identificacao.trim() } };
}

/** Devolução de um item lançado: a situação, a data quando devolvido e o motivo quando não devolvido. */
export function envioDaDevolucao(
  c: Campos,
  versao: number,
):
  | { erro: string }
  | {
      corpo: EnvioDevolucao & {
        situacao: SituacaoDevolucao;
        devolvidoEm: string | null;
        observacao: string;
        versao: number;
      };
    } {
  const base = envioDoLancamento(c);
  if ("erro" in base) return base;
  const situacao = (c.situacao || "pendente") as SituacaoDevolucao;
  const observacao = c.observacao.trim();
  if (situacao === "devolvido" && !c.devolvidoEm) return { erro: "Informe a data da devolução (DD/MM/AAAA)." };
  if (situacao === "nao_devolvido" && !observacao) return { erro: "Diga na observação por que não foi devolvido." };
  return {
    corpo: {
      ...base.corpo,
      situacao,
      devolvidoEm: situacao === "devolvido" ? c.devolvidoEm : null,
      observacao,
      versao,
    },
  };
}
