// Listas: seção, cabeçalho de colunas, tabela e linha. Era parte de dist/compras/ui.js; migração para TypeScript, 23/12/2026, mesmo código.
import { type AoFazer, type Conteudo, ICONES, el, svg, vazio } from "./basico.ts";

declare const groupConfig: undefined | Record<string, { color?: string } | undefined>;
declare function createFinancialActions(o: {
  label: string;
  container: HTMLElement;
  onEdit(): void;
  onDelete?: (() => void) | undefined;
}): { arrow: HTMLElement; actions: HTMLElement };
/* ---------- Blocos de conteúdo ---------- */

export function secao(titulo: string, contador?: string | number | null, acoes?: Conteudo | Conteudo[]) {
  const s = el("section", "compras-secao");
  const cab = el("div", "compras-secao-cab");
  const h = el("h3", null, titulo);
  if (contador !== undefined) {
    const c = el("span", "compras-conta" + (contador ? " ativa" : ""), String(contador));
    h.append(c);
  }
  cab.append(h);
  if (acoes) cab.append(...(Array.isArray(acoes) ? acoes : [acoes]));
  s.append(cab);
  return s;
}
/** Arrastar com o mouse para rolar a lista para os lados (o toque e o trackpad já rolam sozinhos). */
export function arrastarParaRolar(caixa: HTMLElement) {
  let inicio: { x: number; rolagem: number } | null = null;
  let arrastou = false;
  caixa.addEventListener("pointerdown", (e) => {
    if (
      e.pointerType !== "mouse" ||
      e.button !== 0 ||
      caixa.scrollWidth <= caixa.clientWidth ||
      (e.target as Element).closest("button,input,select,a")
    )
      return;
    inicio = { x: e.clientX, rolagem: caixa.scrollLeft };
    arrastou = false;
  });
  caixa.addEventListener("pointermove", (e) => {
    if (!inicio) return;
    const dx = e.clientX - inicio.x;
    if (!arrastou && Math.abs(dx) < 6) return;
    arrastou = true;
    caixa.classList.add("arrastando");
    caixa.scrollLeft = inicio.rolagem - dx;
  });
  const soltar = () => {
    inicio = null;
    caixa.classList.remove("arrastando");
  };
  caixa.addEventListener("pointerup", soltar);
  caixa.addEventListener("pointerleave", soltar);
  // Depois de arrastar, o clique que sobra não abre a edição da linha.
  caixa.addEventListener(
    "click",
    (e) => {
      if (arrastou) {
        e.stopPropagation();
        e.preventDefault();
        arrastou = false;
      }
    },
    true,
  );
}
/**
 * Título da lista dentro de um botão retangular no padrão do sistema (texto à esquerda, círculo com "+" à direita, na
 * cor do menu de onde se veio): tocar abre o cadastro de um item novo. rotuloAcao vira a dica e o texto do leitor de
 * tela (ex.: "Cadastrar fornecedor"). O .footer-action-icon próprio faz o layout-review.js manter o "+".
 */
export function botaoTitulo(
  titulo: string,
  rotuloAcao: string,
  acao: AoFazer,
  desenho: string | undefined = '<path d="M12 5v14M5 12h14"/>',
) {
  const b = el("button", "btn compras-titulo-botao", titulo);
  b.type = "button";
  b.title = rotuloAcao;
  b.setAttribute("aria-label", rotuloAcao);
  // desenho: o que vai no círculo (o "+" por padrão; ex.: o aviãozinho de enviar).
  b.insertAdjacentHTML(
    "beforeend",
    '<svg class="footer-action-icon" viewBox="0 0 24 24" aria-hidden="true">' + desenho + "</svg>",
  );
  b.onclick = acao;
  return b;
}
/**
 * Ponta direita do cabeçalho branco de uma lista: a quantidade dentro de um círculo (só informação: contorno e fundo
 * claro na cor do menu, sem foco nem clique; vira pílula com 2 ou 3 dígitos). Ao lado dela pode entrar uma bolinha
 * (ex.: o "‹ ›" de ocultar/mostrar colunas). descricao: texto para o leitor de tela (ex.: "7 fornecedores ativos").
 */
/**
 * Explicação da lista DENTRO do quadro (Rodrigo, 26/11/2026): o texto que ficava solto acima da lista empurrava o quadro para baixo, e o
 * quadro tem de ficar paralelo ao cabeçalho (o mesmo espaço em cima e nas laterais). Agora o texto é a PRIMEIRA linha do quadro: círculo
 * com o ponto de exclamação, o texto e, na ponta direita, o botão redondo de fechar. Fechar tira a linha e põe um botão redondo com a
 * exclamação na linha do cabeçalho da lista, como o PRIMEIRO ícone do lado esquerdo, antes do botão Novo (Rodrigo, 26/11/2026);
 * tocar nele traz a linha de volta, em cima.
 * A escolha fica guardada neste aparelho por tela (chave: o nome que a tela passa), na preferência cicluz-info-oculta; sem
 * localStorage, a linha simplesmente começa aberta. Devolve a seção.
 */
const INFO_OCULTA = "cicluz-info-oculta";
const EXCLAMACAO = '<circle cx="12" cy="12" r="9"/><path d="M12 7.5v5.5M12 16.5v.01"/>';
export function infoDaLista(sec: HTMLElement, texto: string, chave: string) {
  if (!sec || !texto) return sec;
  const lidas = () => {
    try {
      const v = JSON.parse(localStorage.getItem(INFO_OCULTA) || "[]");
      return Array.isArray(v) ? v : [];
    } catch {
      return [];
    }
  };
  const guardar = (oculta: boolean) => {
    try {
      const v = new Set(lidas());
      if (oculta) v.add(chave);
      else v.delete(chave);
      localStorage.setItem(INFO_OCULTA, JSON.stringify([...v]));
    } catch {
      /* só preferência */
    }
  };
  const linha = el("div", "compras-info-linha");
  linha.setAttribute("role", "note");
  const icone = el("span", "compras-info-icone");
  icone.setAttribute("aria-hidden", "true");
  icone.innerHTML = svg(EXCLAMACAO);
  const fechar = el("button", "shortcut-circle compras-redondo compras-info-fechar");
  fechar.type = "button";
  fechar.title = "Ocultar explicação";
  fechar.setAttribute("aria-label", "Ocultar explicação");
  fechar.innerHTML = svg('<path d="M6 6l12 12M18 6 6 18"/>');
  linha.append(icone, el("p", "compras-info-texto", texto), fechar);
  const abrir = el("button", "shortcut-circle compras-redondo compras-info-abrir");
  abrir.type = "button";
  abrir.title = "Mostrar explicação";
  abrir.setAttribute("aria-label", "Mostrar explicação");
  abrir.innerHTML = svg(EXCLAMACAO);
  const cab = sec.querySelector(":scope > .compras-secao-cab");
  // Lugar do botão: o início do lado esquerdo do cabeçalho (o h3, que agrupa o botão Novo), ou o próprio cabeçalho quando não há h3.
  const inicio = cab && (cab.querySelector(":scope > h3") || cab);
  // Só um dos dois existe na tela: a linha aberta ou o botão no cabeçalho (o outro sai da página).
  // Na seção em faixa (lista no padrão do cadastro), a linha abre dentro do cartão dos botões, acima deles (Rodrigo, 11/12/2026).
  const pintar = (oculta: boolean) => {
    if (oculta && inicio) {
      linha.remove();
      inicio.prepend(abrir);
    } else {
      abrir.remove();
      (sec.classList.contains("secao-faixa") && cab ? cab : sec).prepend(linha);
    }
  };
  fechar.onclick = () => {
    pintar(true);
    guardar(true);
    abrir.focus();
  };
  abrir.onclick = () => {
    pintar(false);
    guardar(false);
    fechar.focus();
  };
  pintar(lidas().includes(chave));
  return sec;
}
/**
 * Lista no padrão do Design System (a de VND - Clientes): o cartão claro sob o cabeçalho com os botões da lista (ou o título, quando não há
 * botão) e a quantidade no círculo da ponta; o que vem depois do cabeçalho da seção fica no quadro da lista. A tela chama U.topoDoCartao(view)
 * uma vez e põe esta seção primeiro no corpo (o cartão encosta no cabeçalho). botoes: U.botaoTitulo(...).
 */
/**
 * Seção com o cartão claro grudado no topo (secao-faixa). Fonte única (13/12/2026): além da classe, a área que rola reserva em cima a altura
 * do cartão (scroll-padding-top), para que um botão levado até a vista (pelo teclado, por um aviso ou por um teste) não fique escondido
 * embaixo do cartão, onde o toque não chega. A reserva acompanha a altura do cartão (que muda com o aviso aberto ou fechado).
 */
export function secaoComFaixa(sec: HTMLElement) {
  sec.classList.add("secao-faixa");
  if (sec.dataset["reservaFaixa"] || !window.ResizeObserver) return sec;
  sec.dataset["reservaFaixa"] = "1";
  const medir = () => {
    const cab = sec.querySelector<HTMLElement>(":scope > .compras-secao-cab");
    if (!cab || !sec.isConnected) return;
    let rola = sec.parentElement;
    while (rola && !/(auto|scroll)/.test(getComputedStyle(rola).overflowY)) rola = rola.parentElement;
    if (!rola) return;
    const topo = (parseFloat(getComputedStyle(cab).top) || 0) + (parseFloat(getComputedStyle(rola).paddingTop) || 0);
    rola.style.scrollPaddingTop = Math.max(0, Math.round(topo + cab.offsetHeight + 12)) + "px";
  };
  const obs = new ResizeObserver(medir);
  const ligar = () => {
    const cab = sec.querySelector(":scope > .compras-secao-cab");
    if (cab) obs.observe(cab);
    obs.observe(sec);
  };
  // A seção costuma ser montada antes de entrar na tela: espera até 5 s por ela.
  const esperar = (n: number) => {
    if (sec.isConnected) ligar();
    else if (n < 50) setTimeout(() => esperar(n + 1), 100);
  };
  esperar(0);
  return sec;
}
export function pontaDaLista(quantidade: string | number, descricao: string) {
  const g = el("span", "compras-secao-ponta");
  const c = el("span", "compras-contagem", String(quantidade));
  c.setAttribute("role", "img");
  c.setAttribute("aria-label", descricao);
  c.title = descricao;
  g.append(c);
  return g;
}
/**
 * Cabeçalho das colunas de uma lista em grade (mesma classe de grade das linhas). Coluna com ocultavel: true ganha,
 * ao lado do título, a mesma setinha do fim das linhas; ali ela encolhe a coluna (fica só a setinha, para reabrir)
 * ou expande. lista: o elemento da lista, que recebe a classe oculta-<chave>; preferencia: chave do localStorage
 * onde a escolha fica guardada por aparelho (lista das colunas ocultas; não é dado do cadastro).
 * O cabeçalho devolvido traz em .botaoGeral a bolinha "‹ ›" que oculta ou mostra todas as colunas de uma vez (para a
 * ponta direita do cabeçalho da lista); ela acompanha as setinhas: todas abertas, todas ocultas ou misto.
 */
export function cabecalhoColunas(
  grade: string,
  colunas: { chave: string; rotulo?: string; ocultavel?: boolean }[],
  // Sem preferência, a chave gravada sempre foi a palavra "undefined": continua a mesma, para o aparelho não perder as colunas escondidas.
  { lista, preferencia = "undefined" }: { lista?: HTMLElement; preferencia?: string } = {},
) {
  const r: HTMLElement & { botaoGeral?: HTMLElement } = el(
    "div",
    "compras-linha em-colunas compras-linha-cabecalho " + grade,
  );
  r.append(el("span", "compras-linha-icones"));
  let ocultas: string[] = [];
  try {
    const v = JSON.parse(localStorage.getItem(preferencia) || "[]");
    if (Array.isArray(v)) ocultas = v;
  } catch {
    /* sem preferência salva */
  }
  const ocultaveis = lista ? colunas.filter((c) => c.ocultavel).map((c) => c.chave) : [];
  // Preferência antiga com coluna que não é mais ocultável (ex.: o nome) é ignorada.
  ocultas = ocultas.filter((c) => ocultaveis.includes(c));
  const pintores: (() => void)[] = [];
  const guardar = () => {
    try {
      localStorage.setItem(preferencia, JSON.stringify(ocultas));
    } catch {
      /* vale só nesta visita */
    }
  };
  const geral = el("button", "shortcut-circle compras-redondo compras-colunas-geral");
  geral.type = "button";
  geral.innerHTML = svg('<path d="m9 5-6 7 6 7M15 5l6 7-6 7"/>');
  const pintarGeral = () => {
    const fechadas = ocultaveis.filter((c) => ocultas.includes(c)).length;
    const algumaAberta = fechadas < ocultaveis.length;
    // Com alguma coluna aberta (todas ou misto), o toque oculta todas; com todas ocultas, mostra todas.
    geral.setAttribute("aria-expanded", String(algumaAberta));
    geral.dataset["estado"] = fechadas === 0 ? "abertas" : algumaAberta ? "misto" : "ocultas";
    const dica = algumaAberta ? "Ocultar todas as colunas" : "Mostrar todas as colunas";
    geral.title = dica;
    geral.setAttribute("aria-label", dica);
  };
  geral.onclick = () => {
    const algumaAberta = ocultaveis.some((c) => !ocultas.includes(c));
    ocultas = algumaAberta ? [...new Set([...ocultas, ...ocultaveis])] : ocultas.filter((c) => !ocultaveis.includes(c));
    guardar();
    pintores.forEach((p) => p());
    pintarGeral();
    if (lista) lista.scrollLeft = 0;
  };
  colunas.forEach(({ chave, rotulo, ocultavel }) => {
    const c = el("span", "compras-celula c-" + chave);
    if (rotulo) c.append(el("span", "compras-coluna-titulo", rotulo));
    if (ocultavel && lista) {
      // Mesmo desenho da seta das linhas (createFinancialActions), mas com classe própria: a seta das linhas fecha
      // todas as .account-action-toggle da lista ao abrir uma, e isso trocaria o estado das colunas.
      const b = el("button", "compras-coluna-seta");
      b.type = "button";
      b.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m9 5 7 7-7 7"/></svg>';
      const pintar = () => {
        const oculta = ocultas.includes(chave);
        lista.classList.toggle("oculta-" + chave, oculta);
        b.setAttribute("aria-expanded", String(!oculta));
        const dica = (oculta ? "Mostrar" : "Ocultar") + " coluna " + rotulo;
        b.title = dica;
        b.setAttribute("aria-label", dica);
      };
      b.onclick = (e) => {
        e.stopPropagation();
        ocultas = ocultas.includes(chave) ? ocultas.filter((x) => x !== chave) : [...ocultas, chave];
        guardar();
        pintar();
        pintarGeral();
      };
      pintores.push(pintar);
      pintar();
      c.append(b);
    }
    r.append(c);
  });
  pintarGeral();
  if (ocultaveis.length) r.botaoGeral = geral;
  return r;
}
/** Tabela simples com rolagem horizontal própria. colunas: [[rotulo, (linha)=>Node|string, cls]] */
export function tabela<L>(
  colunas: [rotulo: string, valor: (linha: L) => Conteudo | number | null | undefined, cls?: string][],
  linhas: L[],
  {
    aoClicar,
    vazioTexto = "Nada para mostrar.",
    classeLinha,
  }: { aoClicar?(linha: L): void; vazioTexto?: string; classeLinha?(linha: L): string } = {},
) {
  const box = el("div", "compras-tabela-box");
  if (!linhas.length) {
    box.append(vazio(vazioTexto));
    return box;
  }
  const t = el("table", "compras-tabela");
  const thead = el("thead");
  const tr = el("tr");
  colunas.forEach(([rotulo, , cls]) => {
    const th = el("th", cls || null, rotulo);
    th.scope = "col";
    tr.append(th);
  });
  thead.append(tr);
  const tbody = el("tbody");
  linhas.forEach((linha) => {
    const r = el("tr", classeLinha ? classeLinha(linha) : null);
    colunas.forEach(([, valor, cls]) => {
      const td = el("td", cls || null);
      const v = valor(linha);
      if (v instanceof Node) td.append(v);
      else td.textContent = v == null ? "" : String(v);
      r.append(td);
    });
    if (aoClicar) {
      r.tabIndex = 0;
      r.classList.add("clicavel");
      r.onclick = (e) => {
        if (!(e.target as Element).closest("button,input,select,a")) aoClicar(linha);
      };
      r.onkeydown = (e) => {
        if (e.key === "Enter") aoClicar(linha);
      };
    }
    tbody.append(r);
  });
  t.append(thead, tbody);
  box.append(t);
  return box;
}
/**
 * Linha de lista no padrão das listas do S2 (moldura única, divisor fino).
 * acoes: { rotulo, lista, aoEditar, aoExcluir } põe à direita a setinha dos cadastros de grupos
 * (createFinancialActions, de financial-components.js): tocar na seta revela Editar e Excluir; tocar
 * na linha edita. Com acoes a linha não é um <button>, para não haver botão dentro de botão.
 * icones: [{ icone | html, cor, rotulo }] no lugar de icone, quando a linha tem um ou mais ícones com cor própria
 * (ex.: fornecedor de Produto em verde e de Serviço em vermelho); o rótulo vira a dica e o texto do leitor de tela.
 * colunas + grade: no lugar de titulo/detalhe/direita, a linha vira uma grade de colunas fixas, igual em todas as
 * linhas (as larguras ficam no CSS, na classe passada em grade). colunas = [{ chave, conteudo }], conteudo texto,
 * nó ou lista de nós; célula sem conteúdo fica vazia. Na tela estreita as células empilham sob o nome.
 * estado: texto pequeno à direita, antes da seta (ex.: "Ativo"), como nos cadastros de grupos.
 */
/** Cor de uma origem do menu (mercadorias, despesas, retiradas…): a mesma fonte dos cartões do menu (groupConfig, de groups.js). */
export const corOrigem = (chave: string, padrao: string) => {
  try {
    return (typeof groupConfig !== "undefined" && groupConfig[chave]?.color) || padrao;
  } catch {
    return padrao;
  }
};
/**
 * Um toque faz uma coisa; dois toques seguidos, outra (18/11/2026, Rodrigo: na lista, um toque mostra os dados e dois toques abrem
 * o cadastro para editar). O toque único espera um instante pelo segundo, para não abrir uma janela e logo outra por cima.
 * Serve para mouse e para o dedo (não depende do evento de duplo clique do navegador).
 */
export function umOuDoisToques(um: () => void, dois: () => void, espera = 300) {
  let t: ReturnType<typeof setTimeout> | null = null;
  return () => {
    if (t) {
      clearTimeout(t);
      t = null;
      dois();
      return;
    }
    t = setTimeout(() => {
      t = null;
      um();
    }, espera);
  };
}
type Celula = Conteudo | null | undefined | false;
export function linhaLista({
  icone,
  icones,
  titulo,
  detalhe,
  colunas,
  grade,
  estado,
  direita,
  aoClicar,
  acoes,
}: {
  icone?: string;
  icones?: { html?: string; icone?: string; cor?: string; rotulo?: string }[];
  titulo?: string;
  detalhe?: string;
  colunas?: { chave: string; conteudo?: Celula | Celula[] }[];
  grade?: string;
  estado?: string;
  direita?: Conteudo | Conteudo[];
  aoClicar?: () => void;
  acoes?: { rotulo: string; lista: HTMLElement; aoEditar(): void; aoExcluir?: () => void };
}) {
  const r: HTMLElement = el(aoClicar && !acoes ? "button" : "div", "compras-linha");
  if (aoClicar && !acoes) {
    (r as HTMLButtonElement).type = "button";
    r.onclick = aoClicar;
  }
  if (icone) {
    const i = el("span", "compras-linha-icone");
    i.innerHTML = svg(ICONES[icone] || icone);
    r.append(i);
  }
  if (icones && icones.length) {
    const grupo = el("span", "compras-linha-icones");
    icones.forEach((x) => {
      const i = el("span", "compras-linha-icone");
      // html: desenho pronto (ex.: o símbolo da origem, moneyMark); senão, um ícone do Compras pelo nome.
      i.innerHTML = x.html || svg(ICONES[x.icone!] || x.icone);
      if (x.cor) i.style.setProperty("--menu-accent", x.cor);
      if (x.rotulo) {
        i.title = x.rotulo;
        i.setAttribute("role", "img");
        i.setAttribute("aria-label", x.rotulo);
      }
      grupo.append(i);
    });
    r.append(grupo);
  }
  if (colunas) {
    r.classList.add("em-colunas", String(grade));
    colunas.forEach(({ chave, conteudo }) => {
      const c = el("span", "compras-celula c-" + chave);
      const itens = (Array.isArray(conteudo) ? conteudo : [conteudo]).filter(
        (x): x is Conteudo => x !== "" && x != null,
      );
      // Nome em texto vai numa caixinha própria (c-nome-texto, até 2 linhas): a célula centraliza o nome na altura da linha, como o ícone e a situação.
      if (chave === "nome" && itens.length && itens.every((x) => typeof x === "string"))
        c.append(el("span", "c-nome-texto", itens.join(" ")));
      else c.append(...itens);
      r.append(c);
    });
  } else {
    const meio = el("span", "compras-linha-texto");
    meio.append(el("b", null, titulo));
    if (detalhe) meio.append(el("small", null, detalhe));
    r.append(meio);
    if (direita) {
      const d = el("span", "compras-linha-direita");
      d.append(...(Array.isArray(direita) ? direita : [direita]));
      r.append(d);
    }
  }
  if (estado) r.append(el("span", "account-list-state", estado));
  if (acoes) {
    // account-list-row: é a classe que o fechamento "tocar fora" do componente procura.
    r.classList.add("com-acoes", "account-list-row");
    r.tabIndex = 0;
    const { arrow, actions } = createFinancialActions({
      label: acoes.rotulo,
      container: acoes.lista,
      onEdit: acoes.aoEditar,
      onDelete: acoes.aoExcluir,
    });
    r.append(arrow, actions);
    r.onclick = (e) => {
      if ((e.target as Element).closest("button")) return;
      if (!actions.hidden) {
        actions.hidden = true;
        arrow.setAttribute("aria-expanded", "false");
        return;
      }
      acoes.aoEditar();
    };
    r.onkeydown = (e) => {
      if (e.target === r && e.key === "Enter") {
        e.preventDefault();
        acoes.aoEditar();
      }
    };
  }
  return r;
}
