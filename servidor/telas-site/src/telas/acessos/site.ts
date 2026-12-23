import type { TelaDoSite } from "../../site/globais.ts";

// DP/Acessos (22/12/2026): o que as telas de Configurações › Usuários e Permissões usam do site, tipado aqui (fronteira própria destas
// telas, para não mexer no site/globais.ts das telas do DP). Tudo é lido na hora de abrir: base/acessos/modulo.ts, base/acessos/hierarquia.ts e
// dist/compras/ui.js carregam depois deste bundle.

/** O perfil da sessão, com tem(chave) (o administrador tem tudo), como CicluzAcessos.contexto() devolve. */
export type PerfilAcessos = {
  usuarioId: string;
  nome?: string;
  papel: string;
  permissoes?: string[];
  tem(chave: string): boolean;
};
export type CatalogoAcessos = {
  senhaMinima?: number;
  postos: { pdvs: number[]; turnos: { id: string; nome: string }[] };
};
export type ContextoAcessos = { perfil: PerfilAcessos; catalogo: CatalogoAcessos };
export type ErroDaApi = { status?: number; message?: string; detalhes?: { mensagem?: string; message?: string }[] };

/** base/acessos/modulo.ts (window.CicluzAcessos). */
export type CicluzAcessos = {
  COR: string;
  COR_TEXTO: string;
  criarTela(o: { id: string; titulo: string; tela: string }): TelaDoSite & { h2: HTMLElement; p: HTMLElement };
  /** Janela do site que grava pela API: enviar devolve o erro (fica aberta) ou a promessa; aoSalvar recebe o que ela resolveu. */
  dialogoApi<C>(o: {
    titulo: string;
    subtitulo?: string;
    rotuloSalvar?: string;
    classe?: string;
    montar(form: HTMLFormElement): C;
    enviar(ctx: C): string | Promise<unknown>;
    aoSalvar?(dados: unknown): void;
    aoFechar?(): void;
  }): HTMLDialogElement;
  mensagemErro(erro: unknown): string;
  contexto(): Promise<ContextoAcessos>;
  api<T = unknown>(caminho: string, opcoes?: { metodo?: string; corpo?: unknown }): Promise<T>;
  senhaMinima(ctx: ContextoAcessos | null): number;
  registrar(nome: string, abrir: (...args: unknown[]) => unknown): void;
};

/** O colaborador como base/acessos/hierarquia.ts devolve em pessoas(). */
export type PessoaDaHierarquia = {
  id: string;
  name: string;
  jobName?: string;
  jobKey?: string;
  areaIds?: string[];
  active?: boolean;
};
/** base/acessos/hierarquia.ts (window.CicluzHierarquia): Área › Cargo › Pessoa com os dados do aparelho. */
export type CicluzHierarquia = {
  pessoas(): PessoaDaHierarquia[];
  paraServidor?(): unknown;
};

/** As peças de dist/compras/ui.js que estas telas chamam (fora as de site/globais.ts). */
export type UiAcessos = {
  atalho(tela: TelaDoSite, rotulo: string, path: string, acao: () => void, o?: { criar?: boolean }): HTMLButtonElement;
  avisar(texto: string): void;
  iconeDoCampo(rotulo: string): string;
};

type JanelaAcessos = {
  CicluzAcessos?: CicluzAcessos;
  CicluzHierarquia?: CicluzHierarquia;
  CicluzComprasUI?: UiAcessos;
  /** Publicado por este bundle: a tela Pessoas com Acesso (o modulo.js chama ao tocar no cartão). */
  CicluzAcessosPessoas?: { abrir(): void };
  /** Publicado por este bundle: a tela Acesso por Tela. */
  CicluzAcessosTelas?: { abrir(): void };
};
export const janela = () => window as unknown as JanelaAcessos;
