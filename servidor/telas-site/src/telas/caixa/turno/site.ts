import { siteDoCaixa } from "../../../site/globais-vendas-caixa.ts";

// Caixa — Turno: o que só esta tela lê do site.

declare const createFinancialActions:
  | ((o: { label: string; container: Element; onEdit(): void; onDelete(): void }) => {
      arrow: HTMLButtonElement;
      actions: HTMLElement;
    })
  | undefined;
/** A setinha com Editar e Excluir dos cadastros (base/financeiro/componentes.ts). */
export const acoesDaLinha = () => (typeof createFinancialActions === "function" ? createFinancialActions : undefined);

type Confirmar = (titulo: string, texto: string, rotulo: string, acao: () => string | undefined) => void;
/** A pergunta padrão do site (CicluzComprasUI.confirmar): a ação devolve o erro ou nada. */
export const confirmar: Confirmar = (...a) =>
  (siteDoCaixa().CicluzComprasUI as { confirmar?: Confirmar } | undefined)?.confirmar?.(...a);
export const plural = (n: number, um: string, varios: string) => n + " " + (n === 1 ? um : varios);
