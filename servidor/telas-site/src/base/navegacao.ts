// Base do site, navegação: o menu principal e os cartões de cada submenu, o tema, o abrir das telas, os campos que se arrumam sozinhos e as
// contas do cadastro antigo. Vira dist/react/base-navegacao.js (servidor/scripts/gerar-telas-dp.mjs); era a nossa parte do script de dentro do
// dist/index.html (23/12/2026). O cadastro de cargos e salários (DP) continua lá, logo depois deste arquivo, e usa os nomes publicados aqui.
//
// Os nomes são publicados em window porque o resto do site os lê soltos. Alguns são embrulhados depois por outros arquivos (openSection,
// showTiGroup e showConfig): quem chama uma função publicada, inclusive aqui dentro, passa por site() e pega a versão que vale na hora.
import { ligarArrumacao, ligarEnter } from "./campos/digitacao.ts";
import { formatCPF, formatPhone } from "./campos/formatos.ts";
import { contasAtivas, lerDetalhes, lerGrupos, semearContas } from "./contas/contas.ts";
import { accountFinanceIcons } from "./contas/icones.ts";
import { ligarFechamentoDasAcoes, paintAccountIcon } from "./contas/pintura.ts";
import { menuTree } from "./navegacao/arvore.ts";
import { menuCardsOf } from "./navegacao/cartoes.ts";
import { applyOriginIcon, setSectionTheme, setViewOriginColor } from "./navegacao/cores.ts";
import { ligarConfiguracao, showConfig } from "./navegacao/configuracao.ts";
import { showTiGroup, tiOrigem } from "./navegacao/grupos.ts";
import { desenhoDoMenu, dollar, icons, marcaDaOrigem, moneyMark, subIcone } from "./navegacao/icones.ts";
import { iconeLinha, iconeP, telaIcone } from "./navegacao/icones-cartoes.ts";
import { ligarRecolher, montarArvore } from "./navegacao/lateral.ts";
import { abrirSecaoDoMenu, openSection } from "./navegacao/secao-aberta.ts";
import { MENU_PESSOAS, menuBack, menuColor, menuCrumb, rotuloMenu, sections } from "./navegacao/secoes.ts";
import { setTheme, temaGuardado } from "./navegacao/tema.ts";
import { abrirJanela, ligarJanela, route } from "./navegacao/telas.ts";
import { addShortcuts, ligarVoltar, returnToNavigation, setSectorBack } from "./navegacao/voltar.ts";

Object.assign(window, {
  // O menu e os desenhos dele.
  sections,
  MENU_PESSOAS,
  menuTree,
  menuColor,
  menuCrumb,
  menuBack,
  rotuloMenu,
  icons,
  dollar,
  moneyMark,
  subIcone,
  telaIcone,
  iconeP,
  iconeLinha,
  tiOrigem,
  menuCardsOf,
  CicluzMenu: {
    sections,
    cores: menuColor,
    cards: menuCardsOf,
    temCartoes: (i: number, sec: string) => Boolean(menuTree[i]?.[sec]),
    subIcone,
    marcaOrigem: (i: number) =>
      i < 6
        ? marcaDaOrigem(i)
        : '<svg class="lucide" viewBox="0 0 24 24" aria-hidden="true">' + desenhoDoMenu(i) + "</svg>",
  },
  // Abrir telas e voltar.
  route,
  open: abrirJanela, // já era assim no script do index.html: a função do site fica no lugar do window.open do navegador
  abrirSecaoDoMenu,
  openSection,
  showTiGroup,
  showConfig,
  addShortcuts,
  returnToNavigation,
  setSectorBack,
  // Tema e cores.
  setTheme,
  setSectionTheme,
  setViewOriginColor,
  applyOriginIcon,
  // Campos e contas.
  formatCPF,
  formatPhone,
  contasAtivas,
  accountFinanceIcons,
  paintAccountIcon,
});

// A ordem é a de antes: cada passo usa o que o anterior pôs na página.
ligarRecolher();
ligarJanela();
montarArvore();
setTheme(temaGuardado());
ligarVoltar();
ligarConfiguracao();
ligarArrumacao();
ligarEnter();
const tiGroups = lerGrupos();
Object.assign(window, { tiGroups });
semearContas(tiGroups);
Object.assign(window, { accountDetails: lerDetalhes() });
ligarFechamentoDasAcoes();
