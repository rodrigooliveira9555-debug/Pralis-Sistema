// PEÇAS DO PADRÃO DE REFERÊNCIA (Rodrigo, 14/12/2026: "as bordas, a altura das linhas, o campo de data, no mesmo padrão"): o formulário do
// Novo cliente. Quadro = fieldset .compras-fieldset com o título na legend; linha = .compras-campo com o nome DENTRO do campo; chave em
// pílula; escolha curta em barra; data na folha que sobe de baixo. Nenhuma medida mora aqui: vêm do escopo .padrao-piloto / .padrao-cadastro
// de compras.css. As linhas são sempre FILHAS DIRETAS do quadro (é o que as regras do padrão casam). Quem usa: os Modelos de Tela. As
// peças curtas de linhas.ts (linha, linhaDe, quadro, secao) também desenham este padrão desde 24/12/2026.
import { nomeDoSistema } from "../componentes.ts";
import { ICONE } from "./icones.ts";
import { botaoIcone, el, enfeite, ui, type Tocavel } from "./site.ts";

// Nomes globais do script do dist/index.html (o cadastro CNT - Grupos de Contas).
declare const accountDetails: Record<string, { icon?: unknown; color?: string }> | undefined;
declare const paintAccountIcon: ((no: HTMLElement, icone: unknown, cor: string) => void) | undefined;

const COR_CNT = "#f97316";
const SINAL = {
  mais: "M6.5 8.5v7M3 12h7",
  menos: "M3 12h7",
  mais_menos: "M6.5 4v7M3 7.5h7M3 16.5h7",
};
type Linhas = (HTMLElement | null | undefined | false)[];
const cheias = (linhas: Linhas) => linhas.filter(Boolean) as HTMLElement[];
export type Lacre = { com: boolean; numero: string };
type LinhaDeLacre = HTMLElement & { pintar(): void; campo: HTMLInputElement };
type LinhaAdicionar = Tocavel & {
  botao: HTMLButtonElement;
  contar(n: number, aberto: boolean, singular: string, plural: string): void;
};

/** Tocar em QUALQUER ponto da linha (data, hora, dias) abre o painel do campo. Se já estava aberto, o toque na linha só o fecha (o
 *  fechamento por toque fora acontece antes do clique). */
export function abreAoTocarNaLinha(l: Tocavel, input: HTMLElement, painel: HTMLElement) {
  let estavaAberto = false;
  l.addEventListener("pointerdown", (e) => {
    estavaAberto = !painel.hidden && !painel.contains(e.target as Node);
  });
  l._aoTocar = () => {
    if (estavaAberto) {
      estavaAberto = false;
      return;
    }
    input.focus();
    input.click();
  };
  l.classList.add("compras-aniv");
  return l;
}
function linha(rotulo: string, ...controles: HTMLElement[]): Tocavel {
  const l = el("div", "compras-campo");
  l.append(el("span", "compras-rotulo", rotulo), ...controles);
  ui().iconarLinhas(l);
  return l;
}
function quadro(titulo: string, ...linhas: Linhas) {
  const q = el("fieldset", "compras-fieldset compras-largo");
  q.append(el("legend", null, titulo), ...cheias(linhas));
  return q;
}
/** Data e hora: um toque em qualquer ponto da linha abre a folha (Rodrigo, 15/12/2026), não só o campo. */
function comFolha(rotulo: string, campo: ReturnType<ReturnType<typeof ui>["campoData"]>) {
  campo.no = linha(rotulo, campo.caixa, campo.painel);
  campo.no.classList.add("compras-aniv");
  abreAoTocarNaLinha(campo.no, campo.input, campo.painel);
  return campo;
}
const chave = (titulo: string, ligada: boolean, textos: string[], aoMudar?: (v: boolean) => void, dica = "") =>
  ui().quadroSituacao(titulo, ligada, { textos, dica, ...(aoMudar ? { aoMudar } : {}) });

/** Linha de lacre (Rodrigo, 14/12/2026): a chave C/lacre · S/lacre e, com lacre, o número na PRÓPRIA linha. Vazio, mostra o exemplo na
 *  ponta; preenchido, o nome encolhe para cima ("… Nº") e o número fica embaixo. guarda: { com, numero } (a tela lê dali). */
function lacre(nome: string, guarda: Lacre, aoChavear: (com: boolean) => void): LinhaDeLacre {
  const l = chave(nome, guarda.com, ["C/lacre", "S/lacre"], (v) => {
    guarda.com = v;
    aoChavear(v);
  });
  l.classList.add("lancamento-lacre");
  const titulo = l.querySelector("span")!;
  const caixaDaChave = l.querySelector(".account-status-row")!;
  // O nome numa caixa própria: encolhido em cima do número, corta com reticências antes da chave em vez de passar por baixo dela.
  const nomeTxt = el("span", "lancamento-lacre-nome");
  nomeTxt.append(titulo.lastChild!);
  titulo.append(nomeTxt);
  const deLacre = /^Lacre\b/.test(nome);
  const campo = ui().entrada("text", guarda.numero, { placeholder: "Ex.: 001", maxLength: 100 });
  campo.classList.add("lancamento-lacre-numero");
  campo.setAttribute("aria-label", deLacre ? "Nº do lacre" : "Nº do lacre do " + nome.toLowerCase());
  const pintar = () => {
    nomeTxt.textContent = !guarda.com ? nome : deLacre ? nome + " Nº *" : nome + " · Lacre Nº *";
    l.classList.toggle("tem-valor", guarda.com && campo.value.trim() !== "");
    if (!guarda.com) campo.remove();
    else if (!campo.isConnected) caixaDaChave.before(campo);
  };
  campo.addEventListener("input", () => {
    guarda.numero = campo.value;
    pintar();
  });
  pintar();
  return Object.assign(l, { pintar, campo });
}

/** Linha de lista com "Adicionar" (Rodrigo, 15/12/2026): o nome e, na ponta da MESMA linha, o botão. Havendo itens, o nome vira a contagem
 *  ("3 retornos") e abre e recolhe a lista, como o Expandir / Recolher antes do Adicionar. */
function linhaAdicionar(
  rotulo: string,
  textoBotao: string,
  aoAdicionar: () => void,
  aoAlternar: () => void,
): LinhaAdicionar {
  const l: Tocavel = el("div", "compras-campo lancamento-anexar-linha lancamento-lista-linha");
  const nome = el("span", "compras-rotulo", rotulo);
  const b = el("button", "btn acao-com-circulo lancamento-foto lancamento-adicionar");
  b.type = "button";
  b.append(el("span", null, textoBotao));
  b.insertAdjacentHTML(
    "beforeend",
    '<svg class="footer-action-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>',
  );
  b.onclick = aoAdicionar;
  const seta = el("button", "lancamento-anexo-seta");
  seta.type = "button";
  seta.hidden = true;
  const setaTexto = el("span", null, "Expandir");
  seta.append(setaTexto);
  seta.insertAdjacentHTML("beforeend", ui().svg('<path d="m6 9 6 6 6-6"/>'));
  let tem = false;
  const alternar = () => {
    if (tem) aoAlternar();
  };
  seta.onclick = (e) => {
    e.stopPropagation();
    alternar();
  };
  const botoes = el("div", "lancamento-anexar-botoes");
  botoes.append(seta, b);
  l.append(nome, botoes);
  ui().iconarLinhas(l);
  l._aoTocar = () => (tem ? alternar() : b.click()); // com itens, expande / recolhe (como o nome); vazia, adiciona
  nome.addEventListener("click", alternar);
  nome.addEventListener("keydown", (e) => {
    if (e.key !== "Enter" && e.key !== " ") return;
    e.preventDefault();
    alternar();
  });
  const contar = (n: number, aberto: boolean, singular: string, plural: string) => {
    tem = n > 0;
    const expandida = tem && aberto;
    nome.textContent = tem ? n + " " + (n === 1 ? singular : plural) : rotulo;
    if (tem) {
      nome.setAttribute("role", "button");
      nome.tabIndex = 0;
      nome.setAttribute("aria-expanded", String(aberto));
    } else for (const a of ["role", "tabindex", "aria-expanded"]) nome.removeAttribute(a);
    l.classList.toggle("tem-itens", tem);
    l.classList.toggle("aberto", expandida);
    seta.hidden = !tem;
    seta.classList.toggle("aberto", expandida);
    setaTexto.textContent = seta.title = expandida ? "Recolher" : "Expandir";
    seta.setAttribute("aria-expanded", String(expandida));
    seta.setAttribute("aria-label", rotulo + ": " + seta.title.toLowerCase());
  };
  return Object.assign(l, { botao: b, contar });
}

/** Ações pela setinha (Rodrigo, 20/12/2026; supera a lixeira sempre à vista), nos retornos, nas cláusulas e nas listas (Horários,
 *  Repetições, vídeos): a setinha no canto (a 6 da borda) faz sair da lateral escondida os redondos de 36, primeiro Editar (quando há
 *  aoEditar) e depois Excluir, cinza; ao passar o mouse ou tocar, o Excluir fica vermelho e o Editar na cor do cabeçalho. O texto da linha
 *  não sai do lugar. A setinha de novo recolhe. nome: o que se edita ou exclui ("retorno 1 (-)"). */
function acoesPelaSeta(nome: string, { aoExcluir, aoEditar }: { aoExcluir: () => void; aoEditar?: () => void }) {
  const redondo = (classe: string, titulo: string, desenho: string, acao: () => void) => {
    const b = botaoIcone("shortcut-circle compras-redondo " + classe, titulo, desenho);
    b.onclick = (e) => {
      e.stopPropagation();
      acao();
    };
    return b;
  };
  const gaveta = el("span", "acoes-seta-gaveta");
  gaveta.inert = true;
  if (aoEditar) gaveta.append(redondo("acoes-seta-editar", "Editar " + nome, ICONE.editar, aoEditar));
  gaveta.append(redondo("lancamento-retorno-excluir", "Excluir " + nome, ICONE.lixeira, aoExcluir));
  const seta = el("button", "acoes-seta-botao");
  seta.type = "button";
  seta.innerHTML = ui().svg('<path d="m15 6-6 6 6 6"/>');
  const ponta = el("span", "acoes-seta-ponta");
  ponta.append(gaveta, seta);
  const marcar = (abre: boolean) => {
    ponta.classList.toggle("aberta", abre);
    gaveta.inert = !abre;
    seta.setAttribute("aria-expanded", String(abre));
    seta.title = (abre ? "Recolher" : "Mostrar") + (aoEditar ? " editar e excluir: " : " a lixeira: ") + nome;
    seta.setAttribute("aria-label", seta.title);
  };
  seta.onclick = (e) => {
    e.stopPropagation();
    marcar(!ponta.classList.contains("aberta"));
  };
  marcar(false);
  return ponta;
}

/** Transferências de retorno (Rodrigo, 16/12/2026): cada Adicionar cria mais um, com a chave C/lacre · S/lacre e a lixeira (pela setinha). O próximo nasce
 *  IGUAL ao anterior (o primeiro, sem lacre). Se o anterior está com lacre e sem o número, não adiciona: avisa e leva o cursor ao número.
 *  Tocar fora do bloco recolhe. lista: [{ com, numero }] (a tela lê dali). */
function retornos(titulo: string, lista: Lacre[], repintar?: () => void) {
  // Sempre o número da posição; só o último leva o texto (Rodrigo, 16/12/2026).
  const nomeDoRetorno = (k: number) => "Retorno " + (k + 1) + (k === lista.length - 1 ? " último" : "") + " (-)";
  const q = quadro(titulo);
  let abertos = false;
  const adicionar = () => {
    const ult = lista[lista.length - 1];
    abertos = true;
    if (ult?.com && !String(ult.numero || "").trim()) {
      desenhar(lista.length - 1);
      ui().avisar("Insira o lacre do " + nomeDoRetorno(lista.length - 1) + " antes de adicionar o próximo.");
      return;
    }
    const com = ult ? ult.com : false;
    lista.push({ com, numero: "" });
    desenhar(com ? lista.length - 1 : undefined);
  };
  const cabeca = linhaAdicionar("Retorno (-)", "Adicionar", adicionar, () => {
    abertos = !abertos;
    desenhar();
  });
  cabeca.botao.setAttribute("aria-label", "Adicionar retorno");
  q.append(cabeca);
  document.addEventListener("click", (e) => {
    const alvo = e.target as Node;
    if (!abertos || !q.isConnected || q.contains(alvo) || !alvo.isConnected) return;
    abertos = false;
    desenhar();
  });
  function desenhar(focar?: number, semRepintar = false) {
    const n = lista.length;
    if (!n) abertos = false;
    cabeca.contar(n, abertos, "Retorno (-)", "Retornos (-)");
    if (n) cabeca.querySelector(".compras-rotulo")!.textContent = (n === 1 ? "Retorno " : "Retornos ") + n + " (-)";
    q.querySelectorAll(".lancamento-retorno").forEach((x) => x.remove());
    let foco: HTMLElement | null = null;
    if (abertos)
      lista.forEach((r, k) => {
        const rotulo = nomeDoRetorno(k);
        const l = lacre(rotulo, r, (v) => {
          l.pintar();
          if (v) l.campo.focus();
        });
        l.classList.add("lancamento-retorno");
        if (r.com && focar === k) foco = l.campo;
        const acoes = acoesPelaSeta(rotulo.toLowerCase(), {
          aoExcluir: () => {
            lista.splice(k, 1);
            desenhar();
          },
        });
        l.querySelector(".account-status-row")!.after(acoes);
        q.append(l);
      });
    ui().iconarLinhas(q);
    if (!semRepintar) repintar?.();
    (foco as HTMLElement | null)?.focus();
  }
  desenhar(undefined, true); // a 1ª pintura não chama a repintura (a tela ainda está montando)
  return q;
}

/** Escolha curta em barra, de 24. comValor (Rodrigo, 14/12/2026): o nome numa linha e a barra embaixo, a 12 das laterais e do fundo. Só a
 *  marcação mostra o escolhido (15/12/2026), e tocar de novo na marcada deixa a barra sem escolha. O 3º item da opção (opcional) é o
 *  desenho próprio dela. Devolve a peça com .no e .value. */
function barra(
  rotulo: string,
  opcoes: readonly (readonly [valor: string, texto: string, desenho?: string])[],
  valor = "",
  aoMudar: ((valor: string) => void) | null = null,
  _semUso?: undefined,
  comValor = false,
) {
  const sel = ui().seletor(
    opcoes.map(([v, t]) => [v, t] as const),
    valor,
  );
  const desenhos = Object.fromEntries(opcoes.flatMap(([v, , d]) => (d ? [[v, d] as const] : [])));
  const no = ui().campoEmBarra(rotulo, sel, undefined, desenhos);
  no.querySelector(".compras-barra-escolha")!.classList.add("barra-24");
  if (comValor) no.classList.add("barra-com-valor");
  // Na captura: chega antes do clique da própria opção.
  no.addEventListener(
    "click",
    (e) => {
      const b = (e.target as Element).closest<HTMLButtonElement>(".compras-barra-opcao");
      if (!b || b.disabled || b.getAttribute("aria-checked") !== "true") return;
      e.stopPropagation();
      sel.selectedIndex = -1;
      sel.dispatchEvent(new Event("change"));
    },
    true,
  );
  if (aoMudar) sel.addEventListener("change", () => aoMudar(sel.value));
  return {
    no,
    get value() {
      return sel.value;
    },
    set value(v: string) {
      if (sel.value === String(v)) return;
      sel.value = String(v);
      sel.dispatchEvent(new Event("change"));
    },
  };
}

export const padrao = {
  quadro,
  linha,
  chave,
  barra,
  lacre,
  retornos,
  linhaAdicionar,
  acoesPelaSeta,
  /** Troca as linhas do quadro, guardando o título. */
  repor(q: HTMLElement, ...linhas: Linhas) {
    q.replaceChildren(q.querySelector(":scope > legend")!, ...cheias(linhas));
    ui().iconarLinhas(q);
  },
  campo: (rotulo: string, controle: HTMLElement, dica?: string) => ui().campo(rotulo, controle, dica),
  /** Selo do menu (Rodrigo, 16/12/2026): o sinal e o $ brancos no quadrado da cor da origem, no lugar do ícone da linha. Na chave
   *  (account-status), o ícone mora dentro do bloco do nome. */
  seloDoMenu(l: HTMLElement, sinal: keyof typeof SINAL, cor: string) {
    const cifrao = '"/><path d="M17 3.5v17M20.2 7.2H16a2.6 2.6 0 0 0 0 5.2h2a2.6 2.6 0 0 1 0 5.2H13.4"/>';
    const selo = enfeite("compras-campo-icone lancamento-selo-menu", ui().svg('<path d="' + SINAL[sinal] + cifrao));
    selo.style.setProperty("--selo-cor", cor);
    const nome = l.classList.contains("account-status") ? l.firstElementChild : null;
    if (nome) {
      nome.querySelector(":scope > .compras-campo-icone")?.remove();
      nome.prepend(selo);
      return l;
    }
    const velho = l.querySelector(":scope > .compras-campo-icone");
    if (velho) velho.replaceWith(selo);
    else l.insertBefore(selo, l.querySelector(":scope > .compras-rotulo") || l.firstChild);
    return l;
  },
  /** As contas do cadastro CNT - Grupos de Contas com o ícone de cada uma (o mesmo da lista do cadastro). */
  itensDeContas: (nomes: string[]) =>
    nomes.map((nome) => {
      const d = (typeof accountDetails !== "undefined" && accountDetails[nome]) || {};
      let html = "";
      if (typeof paintAccountIcon === "function") {
        const s = el("span");
        paintAccountIcon(s, d.icon, COR_CNT);
        html = s.innerHTML;
      }
      const cor = d.color || COR_CNT;
      return {
        id: nome,
        nome: nomeDoSistema(nome),
        detalhe: "Conta ativa",
        ...(html ? { html } : { sigla: "CNT" }),
        cor,
      };
    }),
  /** Linha só de leitura: o nome e, na ponta, o texto (.valor). */
  leitura(rotulo: string, texto: string) {
    const valor = el("span", "lancamento-linha-valor", texto);
    return Object.assign(linha(rotulo, valor), { valor });
  },
  data: (rotulo: string, valor = "") => comFolha(rotulo, ui().campoData({ rotulo, valor })),
  hora: (rotulo: string, valor = "") => comFolha(rotulo, ui().campoHora({ rotulo, valor })),
  /** Linha com uma ação na ponta: o nome, um texto curto (resumo) e o botão redondo de 36; tocar na linha aciona o botão. */
  linhaDeAcao(rotulo: string, desenho: string, nomeDaAcao: string, acao?: () => void) {
    const botao = botaoIcone("shortcut-circle compras-redondo", nomeDaAcao, desenho, acao);
    const resumo = el("span", "lancamento-linha-valor");
    const ponta = el("div", "lancamento-linha-ponta");
    ponta.append(resumo, botao);
    const no = linha(rotulo, ponta);
    no.classList.add("lancamento-linha-acao");
    no._aoTocar = () => {
      if (!botao.disabled) botao.click();
    };
    return { no, botao, resumo, ponta };
  },
};
