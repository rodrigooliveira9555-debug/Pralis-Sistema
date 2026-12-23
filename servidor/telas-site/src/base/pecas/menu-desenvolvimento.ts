/* Era dist/desenvolvimento-menu.js (23/12/2026). Publica window.CicluzDesenvolvimento.
   Desenvolvimento do Sistema (Washington, 03/12/2026, como "Desenvolvimento e Migração"; nome atual e lugar depois de Configurações: Rodrigo, 11/12/2026): menu no padrão do sistema (menu → grupo → cartões → tela).
   Três grupos (Rodrigo, 11/12/2026):
   - Equipe de Desenvolvedores: Quadro de Tarefas e Processo de Desenvolvimento (o protótipo visual, sem salvar nada);
   - Arquitetura de Software / Stack Tecnológica: o documento único, que juntou a antiga Documentação Técnica (Arquitetura Técnica e
     Quadro de Tarefas – Migração de Saldos) e os Padrões de Desenvolvimento;
   - Arquitetura de Design / Design System: o documento do padrão do cadastro de cliente e os cartões do Design System (acessos/modulo.js).
   Todas as telas deste menu são React desde 22/12/2026 (migração, frente 2): os documentos (entrega 24, /novo/arquitetura-software e
   /novo/padrao-cadastro-cliente) e o protótipo (entrega 25, /novo/quadro-tarefas e /novo/processo-desenvolvimento). Aqui ficam só os
   cartões; o Voltar de lá volta aos cartões do grupo. */

/** Os grupos de cartões por menu: "const" do script do dist/index.html (nome global, fora do window). */
declare const menuTree: Record<number, Record<string, unknown[]>>;

type Tela = { grupo: string; nome: string; desc: string; nova: string; icone: string };
type Site = {
  CicluzComprasUI: { abrirTelaNova(caminho: string): void };
  CicluzDesenvolvimento: {
    icone(id: string): string;
    /** Os cartões de um grupo: [nome, descrição, destino]. */
    cards(secao: string): string[][];
    abrir(id: string): void;
  };
};

export function ligarMenuDesenvolvimento() {
  const site = window as unknown as Site;
  const GRUPO_QUADRO = "Equipe de Desenvolvedores",
    GRUPO_SOFT = "Arquitetura de Software / Stack Tecnológica",
    GRUPO_DESIGN = "Arquitetura de Design / Design System";
  /* páginas de cartões dos três grupos (sem isto o sistema trata como "em definição") */
  try {
    menuTree[7] = { [GRUPO_QUADRO]: [], [GRUPO_SOFT]: [], [GRUPO_DESIGN]: [] };
  } catch {
    /* sem o menu do site não há onde pôr os grupos */
  }
  const TELAS: Record<string, Tela> = {
    quadro: {
      grupo: GRUPO_QUADRO,
      nome: "Quadro de Tarefas",
      desc: "Menus, grupos e telas em seis fases",
      nova: "/novo/quadro-tarefas",
      icone: '<path d="M9 6h11M9 12h11M9 18h11M3.5 6l1.5 1.5L7.5 5M3.5 12l1.5 1.5L7.5 11M3.5 18l1.5 1.5L7.5 17"/>',
    },
    processo: {
      grupo: GRUPO_QUADRO,
      nome: "Processo de Desenvolvimento",
      desc: "Dashboard: percentual de conclusão por fase e geral",
      nova: "/novo/processo-desenvolvimento",
      icone: '<path d="M12 14l4-4"/><path d="M3.5 18a9 9 0 1 1 17 0"/>',
    },
    arquiteturaSoftware: {
      grupo: GRUPO_SOFT,
      nome: "Padrão Técnico de Arquitetura de Software",
      desc: "Arquitetura, stack, regras de código, segurança, processo de trabalho e o plano de migração de saldos",
      nova: "/novo/arquitetura-software",
      icone: '<path d="M8 8l-4 4 4 4M16 8l4 4-4 4M14 5l-4 14"/>',
    },
    designsystem: {
      grupo: "Componentes de Tela",
      nome: "Padrão do Cadastro de Cliente",
      desc: "Padrão do cadastro de cliente: cores, letras, quadros, espaços, datas, escolhas e botões",
      nova: "/novo/padrao-cadastro-cliente",
      icone:
        '<path d="M12 3a9 9 0 1 0 0 18c1 0 1.5-.8 1.5-1.5 0-.4-.2-.8-.4-1.1-.3-.3-.4-.7-.4-1.1 0-.8.7-1.5 1.5-1.5H16a5 5 0 0 0 5-5c0-4.4-4-7.8-9-7.8z"/><circle cx="7.5" cy="10.5" r="1"/><circle cx="10.5" cy="7" r="1"/><circle cx="15" cy="7.5" r="1"/>',
    },
  };
  site.CicluzDesenvolvimento = {
    icone: (id) => (TELAS[id] ? TELAS[id]!.icone : ""),
    cards: (secao) =>
      Object.entries(TELAS)
        .filter(([, t]) => t.grupo === secao)
        .map(([id, t]) => [t.nome, t.desc, "desenvolvimento:" + id]),
    abrir: (id) => {
      const t = TELAS[id];
      if (t) site.CicluzComprasUI.abrirTelaNova(t.nova);
    },
  };
}
