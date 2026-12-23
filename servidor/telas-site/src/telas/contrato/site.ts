import type { NoDaArvore } from "../../../../telas/src/paginas/compras-empresa/fornecedor/arvores.ts";

// O que a etapa Contrato usa do site antigo (os globais do Compras, da Empresa e da Produção), lido só na hora de usar: o bundle carrega antes.
export type NoDoSite = {
  id: string;
  nome: string;
  ativo: boolean;
  folha?: boolean;
  selecionavel?: boolean;
  conta?: string;
  filhos: NoDoSite[];
};
type CampoData = {
  caixa: HTMLElement;
  painel: HTMLElement;
  input: HTMLInputElement;
  valor(): string;
  definir(iso: string): void;
};
type Obj = Record<string, unknown>;
type Janela = Window & {
  CicluzComprasUI?: {
    ICONES: Record<string, string>;
    corOrigem(origem: string, padrao: string): string;
    seloDoCadastro(selo: HTMLElement, nome: string, sigla: string): void;
    campoData(o: { rotulo: string; valor: string }): CampoData;
    mascaraPercentual(i: HTMLInputElement): HTMLInputElement;
    dialogo<C>(o: {
      titulo: string;
      cor: string;
      corTexto: string;
      largo?: boolean;
      padrao?: boolean;
      rotuloSalvar?: string;
      montar(form: HTMLFormElement): C;
      salvar?(): string | Promise<string>;
      aoFechar?(): void;
    }): HTMLElement & { close(): void };
    seletorArvore(o: {
      titulo: string;
      cores: Cores;
      sigla: string;
      rotuloBusca: string;
      vazio: string;
      iconeFolha?: string | undefined;
      nos(): NoDoSite[];
      marcados: Set<string>;
      bloqueados: Map<string, string>;
      aoConfirmar(ids: Set<string>): void;
    }): void;
  };
  CicluzComprasDados?: {
    dados: Obj;
    transacao(fn: (d: Obj) => void): boolean;
    agoraIso(): string;
  };
  CicluzEmpresa?: { todas?(): Obj[] };
  CicluzEmpresaServidor?: {
    preparar(): Promise<unknown>;
    atualizar(): Promise<unknown>;
    todas(): Obj[] | null;
    erro(): string;
    ocultos?(): boolean;
  };
  CicluzProducaoDados?: { patrimonio?: { dados: { bens?: Obj[] } } };
  CicluzSalarioMinimo?: {
    vigente(): { valorCentavos: number; inicio: string } | null;
    alerta(): string;
    ouvir(fn: () => void): () => void;
    atualizar(): Promise<unknown>;
  };
};
export const site = () => window as Janela;
export type Cores = { cor: string; corTexto: string };

/** A lista reta da peça comum na árvore que a janela do site desenha. */
export function arvoreDoSite(nos: readonly NoDaArvore[]): NoDoSite[] {
  const comFilhos = new Set(nos.map((n) => n.pai));
  const de = (pai: string | undefined): NoDoSite[] =>
    nos
      .filter((n) => n.pai === pai)
      .map((n) => {
        const folha = /^(prd|bem):/.test(n.id);
        return {
          id: n.id,
          nome: n.nome.replace(/ \(inativo\)$/, ""),
          ativo: !n.inativo,
          folha,
          ...(n.soTitulo ? { selecionavel: false } : {}),
          ...(folha
            ? { conta: n.id.startsWith("prd:") ? "Produto" : "Patrimônio" }
            : n.conta
              ? { conta: n.conta }
              : {}),
          filhos: comFilhos.has(n.id) ? de(n.id) : [],
        };
      });
  return de(undefined);
}
