// O que o VND - Horário de Funcionamento usa do script do dist/index.html e de base/financeiro/componentes.ts: "const"/"let"/"function"
// do escopo global (fora do window), lidos como nomes globais, como no JavaScript antigo.

declare const menuColor: string[] | undefined;
declare const menuBack: ((nivel: number, grupo: string) => () => void) | undefined;
declare const sections: [string, ...unknown[]][] | undefined;
declare const createFinancialActions:
  | ((o: { label: string; container: Element; onEdit(): void; onDelete(): void }) => {
      arrow: HTMLButtonElement;
      actions: HTMLElement;
    })
  | undefined;

/** A cor do menu de onde se veio (a de Entradas); sem ela, o amarelo das Vendas. */
export const corDoMenu = () => (typeof menuColor !== "undefined" && menuColor[0]) || "#eab308";
export const COR_TEXTO = "#785600";
/** O nome do menu de Entradas como o site mostra (sections[0]). */
export const nomeDeEntradas = () =>
  typeof sections !== "undefined" && sections[0] ? sections[0][0] : "Entradas · Vendas";
/** Volta aos cartões de Cadastros Geral. */
export const voltarAosCadastros = () => {
  if (typeof menuBack === "function") menuBack(0, "Cadastros Geral")();
};
/** A seta da linha com Editar e Excluir (createFinancialActions), a mesma dos cadastros de grupos. */
export const acoesDaLinha = () => (typeof createFinancialActions === "function" ? createFinancialActions : null);
