// A tela de um submenu (#sector-view): o cabeçalho com o ícone do item tocado e a grade de cartões.
import { SECTION_TEXT } from "./cores.ts";
import { corDoCartao, desenhoDoCartao } from "./desenho-do-cartao.ts";
import { abrirDestino } from "./destinos.ts";
import { desenhoDoMenu, icons, marcaDaOrigem, subIcone } from "./icones.ts";
import { sections } from "./secoes.ts";
import { mostrarTela, porId, site, svg, type Cartao } from "./site.ts";
import type { BotaoFixar } from "./tipos.ts";

type Cor = string | undefined;
type Submenu = { pai: string; secao: string; cor: Cor; menu: number };

/**
 * 18/11/2026 (Rodrigo): o cabeçalho mostra o ícone do item do submenu que foi clicado (o lápis de Lançamentos, a prancheta de Cadastros
 * Geral…); sem ícone próprio no submenu, vale o da origem. Os cartões sem ícone próprio e a tela aberta por eles herdam daqui.
 */
function desenharIconeDoCabecalho(cabecalho: HTMLElement, { secao, menu }: Submenu) {
  let marca = cabecalho.querySelector<HTMLElement>(".sector-icon");
  if (!marca) {
    marca = document.createElement("span");
    marca.className = "sector-icon";
    cabecalho.prepend(marca);
  }
  marca.innerHTML = subIcone[secao]
    ? svg(subIcone[secao])
    : menu >= 0 && menu < 6
      ? marcaDaOrigem(menu)
      : svg(desenhoDoMenu(menu) || icons["team"]);
  return marca;
}

function criarCartao([titulo, detalhe, alvo]: Cartao, posicao: number, onde: Submenu, herdado: string) {
  const { pai, secao, cor, menu } = onde;
  const b = document.createElement("button");
  b.dataset["target"] = alvo;
  b.type = "button";
  b.className = "record section-card";
  b.innerHTML = '<b></b><small></small><span class="card-arrow">›</span>';
  b.querySelector("b")!.textContent = titulo;
  b.querySelector("small")!.textContent = detalhe;
  const icone = document.createElement("span");
  icone.className = "card-inherited-icon";
  icone.innerHTML = desenhoDoCartao({ menu, secao, posicao, titulo, alvo }, herdado);
  b.prepend(icone);
  b.style.setProperty("--card-color", corDoCartao(alvo, cor) ?? null);
  if (alvo === "ti-contas") b.classList.add("account-entry");
  b.onclick = () => {
    // O ícone que está à vista no cartão na hora do toque vai para o cabeçalho da tela aberta.
    const doPai = document.querySelector(".view.show>.panel>.head .sector-icon")?.innerHTML || icone.innerHTML;
    const vivo = b.querySelector(".card-inherited-icon") || icone;
    const desenho = (vivo.innerHTML.trim() ? vivo.innerHTML : "") || doPai;
    abrirDestino({ pai, secao, cor, titulo, alvo, icone: desenho });
    site().applyOriginIcon(vivo, desenho);
  };
  return b;
}

export function abrirSecaoDoMenu(pai: string, secao: string, tipo: string, cor: Cor) {
  site().setSectorBack(() => site().returnToNavigation());
  porId("sector-view").classList.remove("account-orange");
  const tela = mostrarTela("sector-view");
  site().setViewOriginColor(tela, cor);
  const { rotuloMenu } = site();
  const titulo = porId("sector-title");
  titulo.textContent = rotuloMenu(secao);
  porId("sector-path").textContent = rotuloMenu(pai + " / " + secao);
  porId("crumb").textContent = rotuloMenu(pai + " / " + secao);
  const painel = tela.querySelector<HTMLElement>(".panel")!;
  painel.style.setProperty("--panel-color", cor ?? null);
  painel.style.setProperty("--panel-text", SECTION_TEXT[cor ?? ""] || "#5520ad");
  titulo.style.setProperty("--panel-color", cor ?? null);

  const onde = { pai, secao, cor, menu: sections.findIndex((x) => x[0] === pai) };
  const marca = desenharIconeDoCabecalho(tela.querySelector<HTMLElement>(".head")!, onde);
  const conteudo = porId("sector-content");
  conteudo.replaceChildren();
  const cartoes = site().menuCardsOf(onde.menu, secao, tipo);
  if (!cartoes.length) {
    const p = document.createElement("p");
    p.textContent = "Área prevista na estrutura do sistema. As opções deste setor serão definidas nas próximas etapas.";
    conteudo.append(p);
    return;
  }
  const grade = document.createElement("div");
  grade.className = "record-grid";
  grade.append(...cartoes.map((c, n) => criarCartao(c, n, onde, marca.innerHTML)));
  conteudo.append(grade);
}

/** O botão Fixo / Solto na ponta direita da faixa (fora do .head, que transforma os botões dele em círculos). */
function ajustarFixar(tela: HTMLElement, padrao: boolean) {
  const painel = tela.querySelector<HTMLElement>(":scope > .panel");
  let fixar = painel?.querySelector<BotaoFixar>(":scope > .stepper-cartao-fixar");
  if (padrao) {
    const { CicluzStepper } = site();
    if (painel && !fixar && CicluzStepper?.botaoFixar) {
      fixar = CicluzStepper.botaoFixar(painel);
      painel.append(fixar);
    }
    fixar?.pintar();
    return;
  }
  fixar?.remove();
  tela.classList.remove("cabecalho-solto");
  if (tela.dataset["soltoEscondeu"]) {
    delete tela.dataset["soltoEscondeu"];
    tela.classList.remove("people-top-hidden");
  }
}

/**
 * Menus de seção no padrão de referência (Rodrigo, 13/12/2026: Cadastros Geral, VND - Clientes e Novo cliente são as referências definitivas).
 * Todo submenu de sections ganha .padrao-piloto e o Fixo / Solto. Embrulhada depois por telas/grupos e por enderecos/rotas.
 */
export function openSection(pai: string, secao: string, tipo: string, cor: Cor) {
  const tela = porId("sector-view");
  const janela = site() as Partial<ReturnType<typeof site>>;
  janela.CicluzComprasUI?.desfazerTopoDoCartao(tela);
  site().abrirSecaoDoMenu(pai, secao, tipo, cor);
  const padrao =
    tipo === "tree" &&
    (sections.some(([nome, submenus]) => nome === pai && submenus.includes(secao)) ||
      Boolean(janela.CicluzAcessos?.subsetor?.(secao)));
  tela.classList.toggle("padrao-piloto", padrao);
  ajustarFixar(tela, padrao);
}
