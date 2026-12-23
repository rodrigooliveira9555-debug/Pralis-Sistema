// Os tipos do menu e dos módulos que ele chama. Sem "?" = chamado direto (sem o módulo, o clique dá erro, como sempre foi); com "?" = o menu
// aceita que falte.
export type Cartao = [titulo: string, detalhe: string, alvo: string];
type ComCartoes = { cards(secao?: string): Cartao[] };
type Abre = { abrir(tela: string): void };
type Mostra = (parte?: string) => void;

export type BotaoFixar = HTMLElement & { pintar(): void };

/** O que este arquivo publica e volta a ler, para pegar a versão que vale na hora. */
type DoMenu = {
  route(tela: string): void;
  rotuloMenu(texto: string): string;
  openSection(pai: string, secao: string, tipo: string, cor: string | undefined): unknown;
  abrirSecaoDoMenu(pai: string, secao: string, tipo: string, cor: string | undefined): void;
  menuCardsOf(indice: number, secao: string, tipo: string): Cartao[];
  showTiGroup(chave: string, titulo: string, icone: string): void;
  showConfig(tipo: string, origem: string): void;
  returnToNavigation(): void;
  setSectorBack(voltar: () => void): void;
  setTheme(escuro: boolean): void;
  setSectionTheme(cor: string | undefined): void;
  setViewOriginColor(tela: HTMLElement | null, cor: string | undefined): void;
  applyOriginIcon(origem: Element, desenho: string): void;
};

/** Os módulos que põem cartões no menu e abrem as telas deles. */
type DosModulos = {
  CicluzCompras: Abre & {
    cards(): Cartao[];
    cadastroCards(): Cartao[];
    estoqueCards(): Cartao[];
    icone(alvo: string): string;
  };
  CicluzComprasUI: {
    ICONES: { compras: string; estoque: string };
    COR: string;
    desfazerTopoDoCartao(tela: HTMLElement): void;
  };
  CicluzProducao: Abre & {
    cards(): Cartao[];
    relatorioCards(): Cartao[];
    cadastroCards(): Cartao[];
    icone(alvo: string): string;
  };
  CicluzCaixa: ComCartoes & Abre & { cardsDeVendas(): Cartao[]; icone(): string };
  CicluzVendasPdv: ComCartoes & Abre;
  CicluzCartaoApi: ComCartoes & Abre;
  CicluzComandasCreare: ComCartoes & Abre;
  CicluzExtratoTnp: ComCartoes & Abre;
  CicluzConplus: ComCartoes & { abrir(): void };
  CicluzAcessos: ComCartoes & Abre & { subsetor?(secao: string): unknown };
  CicluzDesenvolvimento?: ComCartoes & Abre & { icone(id: string): string };
  CicluzLancamentos: Abre & { irPara(caminho: string): void };
  CicluzTransferencias: { abrir(): void };
  CicluzDespesasColaboradores?: { abrir(): void };
  CicluzStepper?: { botaoFixar?(painel: HTMLElement): BotaoFixar };
  CicluzSessao?: { posto?: unknown };
  groupConfig: Record<string, { color?: string } | undefined>;
};

/** As telas que ainda abrem por função solta. */
type DasTelas = {
  showSalaryUpdate: Mostra;
  showPlanoCargos: Mostra;
  showJobProfiles: Mostra;
  showUniforms: Mostra;
  showUniformPurchases: Mostra;
  showUniformTypes: Mostra;
  showFolhaCustos: Mostra;
  showFolhaImportacao: Mostra;
  showFolhaConplus: Mostra;
  showQuadroLotacao: Mostra;
  showOccurrences: Mostra;
  showOccurrenceCatalog: Mostra;
  showDocuments: Mostra;
  showDocReceive: Mostra;
  showJornada: Mostra;
  showPaymentRefs: Mostra;
  showPrestadores: Mostra;
  showGpConfig: Mostra;
  showContracts: Mostra;
  showExams: Mostra;
  showExamsResult: Mostra;
  showExamTypes: Mostra;
  showExamsReport: Mostra;
  showQuickLink: Mostra;
  showTrial: Mostra;
  showAdmission: Mostra;
  showDismissal: Mostra;
  showCollaborators: Mostra;
  showJobs?: Mostra;
  showPgr?: Mostra;
  showMapaLoja?: Mostra;
  showPontoEletronico?: Mostra;
  showAvaliacaoSetor?: Mostra;
  showAvaliacoes?: Mostra;
  showCapacitacao?: Mostra;
};

export type MenuDoSite = DoMenu & DosModulos & DasTelas;
