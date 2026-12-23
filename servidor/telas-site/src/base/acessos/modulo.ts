/*
 * Era dist/acessos/modulo.js (23/12/2026). Publica window.CicluzAcessos e o ícone "acessos" no catálogo do Compras.
 * Configurações (Permissões, Usuários, Senhas) — contas de acesso do S2, gravadas no servidor.
 * Modelo do Sistema Pralis, mais simples: o cargo de acesso libera; a exceção por pessoa libera ou
 * bloqueia; o resto é negado. As regras valem na API (servidor/api/src/acessos); a tela só mostra.
 * Cada tela se registra com CicluzAcessos.registrar(nome, abrir).
 */
import type { TelaDoSite } from "../../site/globais.ts";

type Abrir = (...args: unknown[]) => unknown;
type Chamada = { metodo?: string; corpo?: unknown };
/** Cartão de um setor: [tela, nome, descrição]. */
type Cartao = [string, string, string];
type Erro = { status?: number; message?: string; detalhes?: { mensagem?: string; message?: string }[] };
type Perfil = { papel: string; permissoes?: string[]; tem?: (chave: string) => boolean };
type Janela<C> = {
  titulo: string;
  subtitulo?: string;
  rotuloSalvar?: string;
  classe?: string;
  montar(form: HTMLFormElement): C;
  aoFechar?(): void;
};
type OpcoesDaTela = Record<"id" | "titulo" | "caminho" | "icone" | "cor" | "corTexto" | "classe", string>;
/** As peças de dist/compras/ui.js usadas aqui. */
type Ui = {
  ICONES: Record<string, string>;
  el<K extends keyof HTMLElementTagNameMap>(tag: K, cls?: string, texto?: string): HTMLElementTagNameMap[K];
  entrada(tipo: string, valor: string, extra: { autocomplete?: string; maxLength?: number }): HTMLInputElement;
  botao(texto: string, acao: () => void, cls?: string): HTMLButtonElement;
  vazio(titulo: string, texto: string): HTMLElement;
  criarTela(o: OpcoesDaTela & { voltar: () => void }): TelaDoSite;
  dialogo<C>(o: Janela<C> & { cor: string; corTexto: string; salvar(ctx: C): string }): HTMLDialogElement;
  abrirTelaNova(caminho: string): void;
};
type Site = {
  CicluzComprasUI: Ui;
  CicluzSync: { api<T>(caminho: string, opcoes?: Chamada): Promise<T> };
  CicluzAcessosPessoas: { abrir(): void };
  CicluzAcessosTelas: { abrir(): void };
};
// Do script do dist/index.html: sections é "const" (nome global, fora do window); openSection e setSectorBack podem ser trocadas por
// outras telas, por isso são lidas pelo nome na hora de usar.
declare const sections: [string, ...unknown[]][];
declare const openSection: (menu: string, setor: string, tipo: string, cor: string) => void;
declare const setSectorBack: (voltar: () => void) => void;

export function ligarModuloDeAcessos() {
  const site = window as unknown as Site;
  const U = site.CicluzComprasUI;
  const S = site.CicluzSync;
  const COR = "#7c3aed";
  const COR_TEXTO = "#5520ad";
  const ICONE =
    '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20v-1a6.5 6.5 0 0 1 9.4-5.8"/><rect x="13" y="13" width="8" height="7" rx="1.5"/><path d="M15 13v-2a2 2 0 0 1 4 0v2"/>';
  const telas: Record<string, Abrir> = {};
  // criarTela do Compras procura o ícone pelo nome no catálogo dele.
  U.ICONES["acessos"] = ICONE;

  const CARDS: Record<string, Cartao[]> = {
    Empresa: [
      ["empresa", "Dados da Empresa", "CNPJ, razão social, regime tributário, endereço e responsáveis"],
      ["horarios", "Horários Empresa", "Manhã, tarde e funcionamento, de segunda a domingo e feriado"],
      ["feriados", "Feriados", "Datas de feriado da empresa, para a escala e a abertura do caixa"],
      ["empresa-estrutura", "Estrutura de Dados da Empresa", "Em definição"],
    ],
    // Diversos (19/11/2026, pedido do Rodrigo): cadastros gerais que não são da empresa nem de acesso. O Salário Mínimo Vigente saiu de Empresa e veio para cá.
    Diversos: [
      ["salario-minimo", "Salário Mínimo Vigente", "Valor e início da vigência; base dos contratos"],
      // Perfis Comportamentais (30/11/2026, P-67): fora da Agenda, como o Rodrigo pediu; a Agenda só usa.
      ["perfis", "Perfis Comportamentais", "Os seis traços, as características e o perfil de cada pessoa"],
      // Leitura por IA (30/11/2026, Washington, P-66): provedor, modelo, chave e custo, já preparados e travados até a decisão.
      [
        "ia-leitura",
        "Leitura por IA",
        "Provedor, modelo, chave e custo da leitura dos relatórios por foto (ainda desligada)",
      ],
    ],
    Usuários: [
      ["usuarios", "Pessoas com Acesso", "Criar contas, postos do caixa e cargos"],
      ["dados", "Dados no Servidor", "Situação de cada assunto gravado"],
    ],
    Permissões: [["telas", "Acesso por Tela", "O menu inteiro, com sete permissões por tela (esboço)"]],
    Senhas: [
      ["senhas", "Minha Senha", "Trocar a sua senha"],
      ["senha-outra", "Senha de Outra Pessoa", "Quando alguém esqueceu a senha"],
    ],
    // Design System (18/11/2026; o setor se chama só "Design System", pedido do Rodrigo): um cartão por tópico do padrão visual (acessos/design-system.js). A ordem é a de leitura.
    // Design System em dois menus (Rodrigo, 17/12/2026): Modelos de Tela (as telas inteiras de referência) e Componentes de Tela (as peças).
    "Arquitetura de Design / Design System": [
      ["ds-grupo-modelos", "Modelos de Tela", "As telas inteiras de referência: lançamento financeiro e preenchimento"],
      [
        "ds-grupo-componentes",
        "Componentes de Tela",
        "As peças das telas: letras, cores, espaços, ícones, botões, campos e o resto",
      ],
    ],
    "Modelos de Tela": [
      [
        "ds-modelo-financeiro",
        "Modelo de Lançamento",
        "O cartão do valor com a calculadora no topo e todos os tipos de campo de um lançamento",
      ],
      [
        "ds-modelo-preenchimento",
        "Modelo de Preenchimento",
        "O cartão de etapas com o anel e os campos de cadastro, etapa por etapa",
      ],
      ["ds-modelo-avaliacoes", "Modelo de Avaliações", "Ainda sem conteúdo: falta definir o que o modelo mostra"],
    ],
    "Componentes de Tela": [
      [
        "ds-padrao",
        "Formulário linha por linha (padrão da Transferência)",
        "O padrão Apple: grupo com título, linhas de 52 px, data, hora, dias, anexo e a máscara ao passar o mouse",
      ],
      ["ds-letras", "Letras", "A fonte do sistema, os pesos e o jeito de escrever"],
      ["ds-tamanhos", "Tamanho das Letras", "O tamanho de cada tipo de texto, do título à nota"],
      ["ds-cores", "Cores", "A cor de cada origem do menu e as cores fixas"],
      ["ds-espacamento", "Espaçamento", "As distâncias entre quadros, campos e linhas"],
      ["ds-icones", "Ícones", "O tamanho do ícone em cada lugar, o desenho e a sigla"],
      ["ds-cabecalho", "Cabeçalho e Barra de Baixo", "O cabeçalho de cima e a barra de baixo, com medidas e botões"],
      ["ds-botoes", "Botões", "A biblioteca de botões: todos os tipos, medidas e onde usar"],
      ["ds-campos", "Campos de Preenchimento", "Rótulo, obrigatório, situação e o aviso de campo vazio"],
      ["ds-mascaras", "Máscaras", "O formato que cada campo assume enquanto se digita"],
      ["ds-quadros", "Quadros e Molduras", "Tudo dentro de quadro, com o título do grupo acima"],
      ["ds-listas", "Listas", "O formato das telas de lista e o que cada toque faz"],
      ["ds-menu", "Menu e Cartões", "O menu principal, o submenu e os cartões de cada setor"],
      ["ds-janelas", "Janelas e Painéis", "A janela de cadastro, a de confirmação e o painel flutuante"],
      ["ds-mensagens", "Mensagens e Avisos", "Como o sistema avisa, confirma e mostra erro"],
      ["ds-conferencia", "Conferência Final", "O que conferir antes de dizer que uma tela está pronta"],
      // Catálogo visual de todos os elementos HTML (27/11/2026, Washington; 11/12/2026: o Design System saiu de Configurações para Desenvolvimento do Sistema e o catálogo virou um cartão dele).
      ["ds-referencia", "Catálogo de Elementos HTML", "Todos os elementos HTML, com estados, em claro e escuro"],
    ],
  };
  const SETOR_DA_TELA: Record<string, string> = {};
  Object.entries(CARDS).forEach(([setor, cards]) =>
    cards.forEach(([id]) => {
      SETOR_DA_TELA[id] = setor;
    }),
  );

  // O Design System mora em Desenvolvimento do Sistema (menu 7); os outros setores, em Configurações (menu 6).
  // Os dois menus de dentro do Design System voltam para ele (Rodrigo, 17/12/2026).
  const SETOR_PAI: Record<string, string> = {
    "Modelos de Tela": "Arquitetura de Design / Design System",
    "Componentes de Tela": "Arquitetura de Design / Design System",
  };
  const DO_DESENVOLVIMENTO = (setor: string) => setor === "Arquitetura de Design / Design System" || !!SETOR_PAI[setor];
  const menuDoSetor = (setor: string) => sections[DO_DESENVOLVIMENTO(setor) ? 7 : 6]![0];
  function abrirSetor(setor: string) {
    openSection(menuDoSetor(setor), setor, "tree", COR);
    const pai = SETOR_PAI[setor];
    if (pai) setSectorBack(() => abrirSetor(pai));
  }
  const voltarPara = (setor: string) => () => abrirSetor(setor);

  /** Tela no padrão do S2, na cor de Configurações. */
  function criarTela({ id, titulo, tela }: { id: string; titulo: string; tela: string }) {
    const setor = SETOR_DA_TELA[tela]!;
    return U.criarTela({
      id,
      titulo,
      caminho: menuDoSetor(setor) + " / " + setor + " / " + titulo,
      icone: "acessos",
      voltar: voltarPara(setor),
      cor: COR,
      corTexto: COR_TEXTO,
      classe: "acessos-view",
    });
  }

  /** Mensagem de erro da API em português simples (com o detalhe do campo, quando houver). */
  function mensagemErro(erro: Erro | null | undefined) {
    if (!erro) return "Algo deu errado.";
    if (erro.status === 0 || erro.status === 503)
      return "Sem conexão com o servidor. As contas só existem no servidor: tente de novo quando a conexão voltar.";
    if (erro.status === 401) return "Sua sessão terminou. Entre de novo.";
    if (erro.detalhes && erro.detalhes.length)
      return (
        erro.detalhes
          .map((d) => d.mensagem || d.message)
          .filter(Boolean)
          .join(" ") || erro.message
      );
    return erro.message || "Algo deu errado.";
  }

  const api = <T>(caminho: string, opcoes?: Chamada) => S.api<T>(caminho, opcoes);

  /**
   * Rótulo de um grupo de botões (chips). Não usa <label>: com botão dentro, tocar no rótulo ou na
   * dica acionaria o primeiro botão (ex.: trocar o papel sem querer).
   */
  let seqGrupo = 0;
  function grupo(rotulo: string, no: Node, dica?: string) {
    const g = U.el("div", "compras-campo acessos-grupo");
    g.setAttribute("role", "group");
    const r = U.el("span", "compras-rotulo", rotulo);
    r.id = "acessos-grupo-" + ++seqGrupo;
    g.setAttribute("aria-labelledby", r.id);
    g.append(r, no);
    if (dica) g.append(U.el("small", "profiles-note", dica));
    return g;
  }

  /** Senha mínima que vale no servidor (8 fora de produção, 10 em produção), vinda do catálogo. */
  const senhaMinima = (ctx: { catalogo?: { senhaMinima?: number } } | null | undefined) =>
    (ctx && ctx.catalogo && ctx.catalogo.senhaMinima) || 8;

  /** Campo de senha com "Mostrar" (conferir o que foi digitado antes de entregar a senha a alguém). */
  function campoSenha(rotulo: string, autocomplete: string, dica?: string) {
    const input = U.entrada("password", "", { autocomplete, maxLength: 128 });
    const ver = U.botao(
      "Mostrar",
      () => {
        const mostrar = input.type === "password";
        input.type = mostrar ? "text" : "password";
        ver.textContent = mostrar ? "Ocultar" : "Mostrar";
        ver.setAttribute("aria-pressed", String(mostrar));
      },
      "acessos-ver-senha",
    );
    ver.setAttribute("aria-pressed", "false");
    ver.setAttribute("aria-label", "Mostrar " + rotulo.toLocaleLowerCase("pt-BR"));
    const linha = U.el("span", "acessos-senha-linha");
    linha.append(input, ver);
    const no = U.el("div", "compras-campo");
    const r = U.el("label", "compras-rotulo", rotulo);
    r.htmlFor = input.id = "acessos-senha-" + ++seqGrupo;
    no.append(r, linha);
    if (dica) no.append(U.el("small", "profiles-note", dica));
    return { input, no };
  }

  /**
   * Diálogo do S2 que grava pela API: o ✓ fica esperando a resposta e o diálogo só fecha quando o
   * servidor confirma. enviar(ctx) devolve uma Promise; um texto devolvido antes (validação) mantém aberto.
   */
  function dialogoApi<C>({
    enviar,
    aoSalvar,
    ...opcoes
  }: Janela<C> & { enviar(ctx: C): string | Promise<unknown>; aoSalvar?(dados: unknown): void }) {
    let d: HTMLDialogElement | null = null;
    let ocupado = false;
    // "Salvando…" em aviso neutro (role=status); o vermelho com role=alert fica só para erro.
    const status = U.el("p", "acessos-salvando");
    status.setAttribute("role", "status");
    d = U.dialogo({
      ...opcoes,
      cor: COR,
      corTexto: COR_TEXTO,
      classe: "acessos-dialog" + (opcoes.classe ? " " + opcoes.classe : ""),
      salvar: (ctx) => {
        // Texto de um espaço: mantém o diálogo aberto sem escrever nada no lugar do erro.
        if (ocupado) return " ";
        const r = enviar(ctx);
        if (typeof r === "string") return r;
        ocupado = true;
        status.textContent = "Salvando…";
        d!.setAttribute("aria-busy", "true");
        Promise.resolve(r).then(
          (dados) => {
            ocupado = false;
            d!.close();
            if (aoSalvar) aoSalvar(dados);
          },
          (falha) => {
            ocupado = false;
            status.textContent = "";
            d!.removeAttribute("aria-busy");
            const erro = d!.querySelector<HTMLElement>(".profiles-error");
            if (erro) erro.textContent = mensagemErro(falha)!;
          },
        );
        return " ";
      },
    });
    const erro = d.querySelector<HTMLElement>(".profiles-error");
    if (erro) erro.before(status);
    return d;
  }

  // Sessão e catálogo: lidos de novo a cada tela aberta (um cargo pode ter mudado em outra aba).
  async function contexto() {
    const [sessao, catalogo] = await Promise.all([api<{ perfil: Perfil }>("/sessao"), api("/acessos/catalogo")]);
    const perfil = sessao.perfil;
    perfil.tem = (chave: string) => perfil.papel === "administrador" || (perfil.permissoes || []).includes(chave);
    return { perfil, catalogo };
  }

  /** Bloco de "sem acesso" ou "sem conexão" no corpo da tela. */
  function aviso(body: HTMLElement, titulo: string, texto: string, acao?: Node) {
    const v = U.vazio(titulo, texto);
    if (acao) v.append(acao);
    body.replaceChildren(v);
  }

  /** Iniciais para o círculo da pessoa (mesmo cálculo do menu lateral). */
  const iniciais = (nome: unknown) =>
    String(nome || "?")
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((p) => p[0]!.toUpperCase())
      .join("");

  function registrar(nome: string, abrir: Abrir) {
    telas[nome] = abrir;
  }
  function abrir(nome: string, ...args: unknown[]): unknown {
    const t = telas[nome];
    if (t) return t(...args);
    console.warn("Configurações: tela não encontrada", nome);
    return undefined;
  }

  telas["ds-grupo-modelos"] = () => abrirSetor("Modelos de Tela");
  telas["ds-grupo-componentes"] = () => abrirSetor("Componentes de Tela");

  // Dados no Servidor: tela nova em React (/novo/dados-servidor, migração entrega 17, 21/12/2026); era acessos/dados.js.
  telas["dados"] = () => U.abrirTelaNova("/novo/dados-servidor");
  // Minha Senha e Senha de Outra Pessoa: telas novas em React (migração entrega 18, 21/12/2026); era acessos/senhas.js.
  telas["senhas"] = () => U.abrirTelaNova("/novo/minha-senha");
  telas["senha-outra"] = () => U.abrirTelaNova("/novo/senha-outra-pessoa");
  // Perfis Comportamentais (migração entrega 19, 21/12/2026): a tela é React; o questionário abre direto com ?questionario=1.
  telas["perfis"] = () => U.abrirTelaNova("/novo/perfis-comportamentais");
  // Horários Empresa (migração entrega 20, 21/12/2026): a tela é React; o quadro continua no documento do Compras.
  telas["horarios"] = () => U.abrirTelaNova("/novo/horarios-empresa");
  // Feriados (migração entrega 21, 21/12/2026): a tela é React; as migrações do aparelho ficaram em acessos/feriados-aparelho.js.
  telas["feriados"] = () => U.abrirTelaNova("/novo/feriados");
  // Leitura por IA (migração entrega 22, 21/12/2026): a tela é React, ainda travada (P-66).
  telas["ia-leitura"] = () => U.abrirTelaNova("/novo/leitura-ia");
  // Catálogo de Elementos HTML (migração entrega 23, 21/12/2026): a tela é React.
  telas["ds-referencia"] = () => U.abrirTelaNova("/novo/catalogo-elementos");
  // DP/Acessos (início): Pessoas com Acesso em React (servidor/telas-site/src/telas/acessos/pessoas, 22/12/2026); era acessos/usuarios.js.
  telas["usuarios"] = () => site.CicluzAcessosPessoas.abrir();
  // Acesso por Tela em React (servidor/telas-site/src/telas/acessos/telas, 22/12/2026); era acessos/telas.js e acessos/telas-dados.js.
  telas["telas"] = () => site.CicluzAcessosTelas.abrir();
  // DP/Acessos (fim)
  // Compras/Empresa (migração para React, 22/12/2026): Salário Mínimo Vigente é React (/novo/salario-minimo); era acessos/salario-minimo.js.
  telas["salario-minimo"] = () => U.abrirTelaNova("/novo/salario-minimo");
  // Dados da Empresa e Estrutura de Dados da Empresa: telas React (/novo/dados-empresa e /novo/estrutura-empresa); eram acessos/empresa.js.
  telas["empresa"] = () => U.abrirTelaNova("/novo/dados-empresa");
  telas["empresa-estrutura"] = () => U.abrirTelaNova("/novo/estrutura-empresa");
  // fim Compras/Empresa
  const publico = {
    COR,
    COR_TEXTO,
    ICONE,
    cards: (setor: string) => (CARDS[setor] || []).map(([id, t, d]) => [t, d, "acessos:" + id]),
    subsetor: (setor: string) => !!SETOR_PAI[setor], // os menus de dentro do Design System também ganham o padrão das listas
    criarTela,
    dialogoApi,
    mensagemErro,
    contexto,
    aviso,
    iniciais,
    api,
    abrir,
    registrar,
    grupo,
    campoSenha,
    senhaMinima,
  };
  (window as unknown as { CicluzAcessos: typeof publico }).CicluzAcessos = publico;
}
