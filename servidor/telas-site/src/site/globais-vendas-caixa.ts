// Caixa/Vendas: a fronteira com o JavaScript antigo das telas de Caixa, Vendas e Open Finance (migração para TypeScript de 22/12/2026).
// Fica num arquivo próprio, fora de globais.ts, para não conflitar com as outras frentes da migração; o resto da fronteira continua lá.

/** CNT - API Open Finance TNP / HORA / LI (src/telas/extrato-tnp): o menu de Transferências › API lê os cartões e abre pelo cartão. */
export type ExtratoTnpDoSite = { cards(): string[][]; abrir(cartao: string): void };

type JanelaVendasCaixa = Window & {
  CicluzExtratoTnp?: ExtratoTnpDoSite;
};
export const siteVendasCaixa = () => window as JanelaVendasCaixa;

// openSection e sections: o menu de cartões do script do dist/index.html (escopo global, fora do window).
declare const openSection: ((pai: string, secao: string, tipo: string, cor: string) => void) | undefined;
declare const sections: [string, ...unknown[]][] | undefined;
/** Volta ao menu de cartões de uma seção de Transferências (sections[1]); sem o script do site, nada. */
export function abrirSecaoDeTransferencias(secao: string, cor: string) {
  if (typeof openSection === "function" && typeof sections !== "undefined" && sections[1])
    openSection(sections[1][0], secao, "tree", cor);
}

/* ---------- Caixa (src/telas/caixa): o que o motor e a ponte leem do site ---------- */

/** Um subgrupo da hierarquia financeira (VND - Grupos de Vendas / VND - Computadores), só os campos que o Caixa lê. */
export type NoDoCaixa = {
  id: string;
  name: string;
  active?: boolean;
  computerId?: string;
  patrimonioId?: string;
  horarioId?: string;
  aCegas?: boolean;
  children?: NoDoCaixa[];
};
/** Uma operadora de cartão (VND - Tipos de Operadoras Cartões) com as máquinas cadastradas. */
export type OperadoraDoCaixa = {
  id: string;
  name: string;
  active?: boolean;
  maquinas?: { id: string; apelido?: string; modelo?: string; serie?: string; ativa?: boolean }[];
};
export type HierarquiaDoCaixa = { computadores?: NoDoCaixa[]; vendas?: NoDoCaixa[]; operadoras?: OperadoraDoCaixa[] };

type JanelaDoCaixa = Window & {
  CicluzSessao?: { posto?: { pdv?: unknown; turno?: unknown } | null; perfil?: { papel?: string } };
  CicluzFeriados?: { feriadoEm?(iso: string): unknown };
  CicluzFeriadosDominio?: { isoDe(d: Date): string };
  CicluzHorarioFuncionamento?: { itens(): { id: string; nome: string; ativo?: boolean; faixas?: unknown[] }[] };
  CicluzProducaoServico?: { nomeDaMaquina(patrimonioId: string): string };
  CicluzComprasDados?: { dados?: { horariosEmpresa?: unknown } };
  CicluzFieldRules?: { moneyMask?(texto: string): string };
  CicluzHorariosEmpresaDominio?: { nomeDoDia?(dia: string): string };
  CicluzHierarquia?: { pessoas(): unknown[]; cargos(): { id: unknown; nome: string; nomeReduzido?: string }[] };
  CicluzJobCards?: { liderDoCargo?(cargoId: string): unknown };
  CicluzComprasUI?: {
    svg?(desenho: string): string;
    campoHora?(o: { valor: string; rotulo: string }): {
      caixa: HTMLElement;
      painel: HTMLElement;
      input: HTMLInputElement;
    };
    /** Escolha em lista numa linha (compras/ui.js): o valor em .value; avisa com "change". */
    escolhaNaLinha?(o: Record<string, unknown>): HTMLElement & { value: string };
    avisar?(texto: string): void;
    /** O nome dentro do campo do padrão do Novo cliente (compras/ui.js): liga na raiz e devolve pintar(). */
    rotuloNoCampo?(raiz: HTMLElement): () => void;
    campoData?(o: { valor: string; rotulo: string }): {
      caixa: HTMLElement;
      painel: HTMLElement;
      input: HTMLInputElement;
      valor(): string;
    };
    dialogo?(o: {
      titulo: string;
      subtitulo?: string;
      rotuloSalvar?: string;
      largo?: boolean;
      padrao?: boolean;
      classe?: string;
      montar(form: HTMLFormElement): object;
      salvar?(): string | null | undefined | void;
      aoFechar?(): void;
    }): HTMLElement;
  };
  CicluzCaixa?: Record<string, unknown>;
};
export const siteDoCaixa = () => window as JanelaDoCaixa;

// financialGroups: as hierarquias financeiras carregadas pelo motor dos cadastros (src/telas/grupos), e telaIcone, menuBack: do script do
// dist/index.html (escopo global, fora do window). Lidos na hora de usar.
declare const financialGroups: HierarquiaDoCaixa | undefined;
declare const telaIcone: Record<string, string> | undefined;
declare const menuBack: ((nivel: number, grupo: string) => () => void) | undefined;
declare const setViewOriginColor: ((view: HTMLElement, cor: string) => void) | undefined;
declare const addShortcuts: ((viewId: string, voltar: () => void) => void) | undefined;
declare const normalizeHeaderActions: ((view: HTMLElement) => void) | undefined;
/** As funções do site que montam o cabeçalho de uma tela (cor da origem, atalhos e botões). */
export const molduraDoSite = () => ({
  setViewOriginColor: typeof setViewOriginColor === "function" ? setViewOriginColor : undefined,
  addShortcuts: typeof addShortcuts === "function" ? addShortcuts : undefined,
  normalizeHeaderActions: typeof normalizeHeaderActions === "function" ? normalizeHeaderActions : undefined,
});
/** As hierarquias financeiras deste aparelho (só leitura): as do motor dos cadastros; sem ele, as gravadas no aparelho. */
export function hierarquiaDoCaixa(): HierarquiaDoCaixa {
  try {
    if (typeof financialGroups !== "undefined" && financialGroups) return financialGroups;
  } catch {
    /* fora do escopo */
  }
  try {
    return JSON.parse(localStorage.getItem("cicluz-financial-hierarchy-v1") || "null") || {};
  } catch {
    return {};
  }
}
/** O desenho do ícone de uma tela do menu (telaIcone do dist/index.html); sem o script do site, vazio. */
export const desenhoDoIcone = (nome: string) =>
  typeof telaIcone !== "undefined" && telaIcone ? telaIcone[nome] || "" : "";
/** Volta ao menu de cartões (menuBack do dist/index.html). */
export function voltarAoMenu(nivel: number, grupo: string) {
  if (typeof menuBack === "function") menuBack(nivel, grupo)();
}
