// Escolha na linha, a lista com a marca redonda e o toque na linha. Era parte de dist/compras/ui.js; migração para TypeScript, 23/12/2026, mesmo código.
import { dobrar, el, svg } from "./basico.ts";
import { entrada } from "./campos.ts";
import {
  DESENHO_FECHAR,
  PAUSA_DO_CHECK,
  botaoDaFolha,
  cabecalhoFolha,
  emFolha,
  engolirToque,
  iconeDaLinha,
  mostrarFolha,
  tituloDaLinha,
} from "./folha.ts";

type Selo = { html?: string; sigla?: string; cor?: string };
export type ItemDaEscolha = Selo & {
  id: string;
  nome: string;
  detalhe?: string;
  filhos?: ItemDaEscolha[];
  selecionavel?: boolean;
};
type LinhaComAcao = HTMLElement & { _aoTocar?: () => void };
/*
 * ESCOLHA NA LINHA (Rodrigo, 28/11/2026 — o padrão da Origem / Destino da Nova Transferência para qualquer escolha: grupo, colaborador, cargo...).
 * itemDeEscolha: a linha da lista — seta (apagada quando o item não tem nível abaixo), marcação redonda com o "certo", ícone (desenho ou sigla), nome e,
 *   embaixo, pequeno, o detalhe. papel 'radio' (escolha de um) ou 'checkbox' (vários).
 * escolhaNaLinha: a linha do quadro (nome do campo e, à direita, o escolhido) que se ABRE PARA BAIXO, dentro do próprio quadro, com a lista; tocar num
 *   item escolhe e recolhe; tocar fora (ou Esc) também recolhe. itens: () => [{ id, nome, detalhe, html | sigla }]. linha.value = id escolhido.
 */
/** Barra fixa no alto da lista que se abriu: o botão redondo de expandir / recolher tudo (cinza; na cor ao passar o mouse) e a busca. Sem níveis na lista,
 *  o botão fica apagado. aoBuscar(termo sem acento, minúsculo); aoAlternar(aberto). */
export function barraDeLista({
  rotuloBusca = "Buscar",
  aoBuscar,
  aoAlternar,
  temNiveis = false,
  lista,
}: {
  rotuloBusca?: string;
  aoBuscar(termo: string): void;
  aoAlternar?(aberto: boolean): void;
  temNiveis?: boolean;
  lista?: HTMLElement;
}) {
  // A barra é a mesma da janela em árvore (.escolha-barra): presa no alto, com o botão redondo de expandir / recolher.
  const barra = el("div", "escolha-barra");
  let aberto = !temNiveis;
  const alternar = el("button", "compras-redondo escolha-expandir");
  alternar.type = "button";
  alternar.innerHTML = svg('<path d="m5 9 7-6 7 6M5 15l7 6 7-6"/>');
  const pintar = () => {
    const r = aberto ? "Recolher tudo" : "Expandir tudo";
    alternar.setAttribute("aria-label", r);
    alternar.setAttribute("aria-expanded", String(aberto));
    alternar.title = r + (temNiveis ? "" : " (os detalhes de cada item)");
  };
  alternar.onclick = () => {
    aberto = !aberto;
    pintar();
    if (!temNiveis && lista) lista.classList.toggle("sem-detalhe", !aberto);
    if (aoAlternar) aoAlternar(aberto);
  };
  // Campo de texto (não 'search'): a caixa fica à vista, sem virar a lupa que se abre.
  const busca = entrada("text", "", {
    placeholder: rotuloBusca,
    autocomplete: "off",
    maxLength: 80,
    enterKeyHint: "search",
  });
  busca.className = "compras-lista-busca";
  busca.setAttribute("aria-label", rotuloBusca);
  busca.addEventListener("input", () => aoBuscar(dobrar(busca.value.trim())));
  busca.addEventListener("keydown", (e) => {
    if (e.key === "Enter") e.preventDefault();
  });
  barra.append(busca, alternar);
  pintar();
  return Object.assign(barra, { busca, alternar });
}
export type BarraDeLista = ReturnType<typeof barraDeLista>;
/** Barra de baixo da lista na folha (Rodrigo, 19/12/2026), no desenho da barra do menu: ✕ e a lupa à esquerda, expandir e ✓ à direita.
 *  A lupa abre a busca (36, texto 14, contorno cinza) em cima dos botões, dentro da barra; tocar de novo recolhe e limpa a busca.
 *  A barra de cima (busca + expandir) some na folha. Quem usa passa a barra em cabecalhoFolha({ rodape }) e põe ela no fim da caixa. */
export function barraDeBaixoDaLista(barra: BarraDeLista) {
  const pe = el("div", "compras-data-pe compras-lista-pe");
  const { busca, alternar } = barra;
  const lupa = botaoDaFolha("buscar", "Buscar", '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>', () =>
    mostrar(busca.hidden),
  );
  const expandir = botaoDaFolha("expandir", "", '<path d="m5 9 7-6 7 6M5 15l7 6 7-6"/>', () => {
    alternar.click();
    copiar();
  });
  const copiar = () => {
    const r = alternar.getAttribute("aria-label") || "";
    expandir.title = r;
    expandir.setAttribute("aria-label", r);
    expandir.setAttribute("aria-expanded", alternar.getAttribute("aria-expanded") || "false");
  };
  function foraDaBusca(e: Event) {
    if (!pe.contains(e.target as Node)) mostrar(false);
  } // tocar fora do bloco fecha (e limpa) a busca
  function mostrar(sim: boolean) {
    busca.hidden = !sim;
    lupa.setAttribute("aria-expanded", String(sim));
    pe.classList.toggle("com-busca", sim);
    document.removeEventListener("pointerdown", foraDaBusca, true);
    if (sim) document.addEventListener("pointerdown", foraDaBusca, true);
    if (sim) busca.focus();
    else if (busca.value) {
      busca.value = "";
      busca.dispatchEvent(new Event("input"));
    }
  }
  busca.hidden = true;
  lupa.setAttribute("aria-expanded", "false");
  copiar();
  const fechaBusca = botaoDaFolha("fecha-busca", "Fechar a busca", DESENHO_FECHAR, () => mostrar(false)); // o ✕ no canto direito da busca
  pe.append(lupa, expandir, busca, fechaBusca);
  barra.hidden = true;
  return Object.assign(pe, { recolher: () => mostrar(false) });
}
const MARCA_ESCOLHA = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7.5"/></svg>';
// Selo vazado (Rodrigo, 28/11/2026, no modelo do ícone do computador): o quadradinho na cor do cadastro e o desenho na cor do fundo da tela (o CSS usa --theme-surface: branco no claro, escuro no escuro).
const pintarSelo = (icone: HTMLElement, cor: string | undefined) => {
  if (cor) icone.style.setProperty("--menu-accent", cor);
};
export function itemDeEscolha({
  nome,
  detalhe = "",
  html = "",
  sigla = "",
  cor = "",
  marcado = false,
  papel = "radio",
  aoEscolher,
}: Selo & { nome: string; detalhe?: string; marcado?: boolean; papel?: string; aoEscolher?: () => void }) {
  const b = el("button", "compras-hier-linha transferencia-conta");
  b.type = "button";
  b.setAttribute("role", papel);
  b.setAttribute("aria-checked", String(Boolean(marcado)));
  const seta = el("span", "compras-hier-seta");
  seta.setAttribute("aria-hidden", "true");
  seta.innerHTML = svg('<path d="m9 6 6 6-6 6"/>');
  const marca = el("span", "transferencia-conta-marca");
  marca.innerHTML = MARCA_ESCOLHA;
  const icone = el("span", "compras-hier-icone");
  icone.setAttribute("aria-hidden", "true");
  if (html) icone.innerHTML = html;
  else icone.append(el("span", "sigla-text", sigla));
  pintarSelo(icone, cor);
  const texto = el("span", "compras-hier-texto");
  texto.append(el("b", null, nome));
  if (detalhe) texto.append(el("small", null, detalhe));
  b.append(seta, marca, ...(html || sigla ? [icone] : []), texto);
  if (aoEscolher) b.onclick = aoEscolher;
  return b;
}
/**
 * Escolha de UM item que abre na própria linha (o padrão do Cargo, Rodrigo 28/11/2026): a linha mostra o escolhido (selo, nome e detalhe) com a
 * seta; tocar abre embaixo, dentro do quadro, a barra com a busca e o botão redondo de expandir / recolher e a lista com a marca redonda.
 * itens(): [{ id, nome, detalhe, html | sigla, cor, filhos: [...mesma forma], selecionavel (false = só agrupa) }]. Com filhos, a lista é em
 * níveis: a setinha de cada grupo abre os subgrupos, o botão redondo abre / recolhe todos e a busca abre o caminho do que achou.
 * A linha é a do quadro do cadastro (.compras-campo; o antigo modelo 'transferencia' saiu em 24/12/2026). soControle: só o campo, para ir dentro de uma linha que a tela já
 * monta (a caixa some com display: contents e as peças viram filhos da linha). obrigatorio: reportValidity() abre a lista e avisa.
 * Devolve o nó com .value (o id, ou '') e o evento "change", como um select.
 * varios (Rodrigo, 28/11/2026 — operadoras de uma taxa): marca VÁRIOS itens (marca quadrada de marcar), a lista fica aberta ao marcar e .value é a
 * lista de ids; a linha mostra o escolhido, ou os selos e "N escolhidas".
 */
/*
 * Toque na linha (Rodrigo, 16/12/2026): tocar em QUALQUER ponto de uma linha de campo (o ícone, o nome, o vazio) faz a ação dela. É o único lugar
 * que decide isso, para todas as telas; as peças só dizem qual é a sua ação. Critério, na ordem:
 *   1. a peça disse (linha._aoTocar): abrir a lista, abrir o calendário / a roleta, a ação da ponta (Foto, Adicionar / Expandir);
 *   2. linha de chave: liga / desliga;
 *   3. linha com um campo de digitar: o cursor vai para o campo;
 *   4. linha com UM botão (ou o marcado com data-principal): aciona o botão.
 * A barra de opções e o Tipo de cadastro não têm ação de linha: as opções já estão à vista e o toque vale nelas. Linha com <select> é da folha de
 * escolha (abre no mousedown, mais abaixo). Tocar num controle (botão, campo, chave, check, lista aberta) é sempre do próprio controle.
 */
const FORA_DA_LINHA =
  "button, a, input, select, textarea, label, [role=button], [role=switch], [role=checkbox], [role=radio], [role=option], [contenteditable=true], .compras-folha, .compras-escolha-painel, .compras-escolha-lista, .compras-barra, .lancamento-previa";
const visivel = (x: Element | null | undefined): boolean =>
  Boolean(x && x.getClientRects().length && !x.closest("[hidden]"));
function acaoDaLinha(l: LinhaComAcao): ((e: MouseEvent) => void) | null {
  if (typeof l._aoTocar === "function") return l._aoTocar;
  if (l.matches(".compras-campo-barra, .compras-tipo-pessoa, .lancamento-linha-nota") || l.querySelector("select"))
    return null;
  const chave = l.querySelector<HTMLButtonElement>(".account-status-switch");
  if (chave) return chave.disabled ? null : () => chave.click();
  const campo = [
    ...l.querySelectorAll<HTMLInputElement>(
      "input:not([type=hidden], [type=file], [type=checkbox], [type=radio]), textarea",
    ),
  ].find(visivel);
  if (campo) return campo.disabled ? null : () => campo.focus();
  const principal = l.querySelector<HTMLButtonElement>("[data-principal]");
  const botoes = [...l.querySelectorAll("button")].filter(
    (b) => visivel(b) && !b.disabled && !b.classList.contains("lancamento-conferir"),
  );
  const alvo =
    principal && visivel(principal) && !principal.disabled ? principal : botoes.length === 1 ? botoes[0] : null;
  return alvo ? () => alvo.click() : null;
}
document.addEventListener("click", (e) => {
  if (e.defaultPrevented || e.button !== 0 || !(e.target instanceof Element) || e.target.closest(FORA_DA_LINHA)) return;
  const l = e.target.closest<HTMLElement>(".compras-campo, .account-status");
  const acao = l && acaoDaLinha(l);
  if (acao) acao(e);
});
type OpcoesDaEscolha = {
  rotulo: string;
  itens(): ItemDaEscolha[];
  valor?: string | string[];
  textoVazio?: string;
  vazio?: string;
  rotuloBusca?: string;
  obrigatorio?: boolean;
  soControle?: boolean;
  varios?: boolean;
};
/** A linha: .value é o id escolhido (ou, em vários, a lista de ids), com "change" como num select. */
export type EscolhaNaLinha = LinhaComAcao & {
  value: string | string[];
  checkValidity(): boolean;
  reportValidity(): boolean;
};
export function escolhaNaLinha({
  rotulo,
  itens,
  valor = "",
  textoVazio = "Selecione",
  vazio = "Nada cadastrado.",
  rotuloBusca = "Buscar",
  obrigatorio = false,
  soControle = false,
  varios = false,
}: OpcoesDaEscolha): EscolhaNaLinha {
  // Uma escolha: o id (ou ''); vários: a lista de ids.
  let atual: string | string[] = varios ? [...(Array.isArray(valor) ? valor : [])] : valor || "";
  const marcados = () => atual as string[];
  const marcado = (id: string) => (varios ? atual.includes(id) : id === atual);
  const linha = (soControle
    ? el("div", "compras-escolha-controle")
    : el("div", "compras-campo compras-escolha-linha")) as HTMLElement as EscolhaNaLinha;
  const abre = el("button", "compras-escolha-abre");
  abre.type = "button";
  abre.setAttribute("aria-expanded", "false");
  abre.setAttribute("aria-label", rotulo.replace(/ *\*$/, ""));
  const resumo = el("span", "compras-escolha-resumo");
  abre.append(resumo);
  abre.insertAdjacentHTML("beforeend", svg('<path d="m5 9 7 7 7-7"/>'));
  const lista = el("div", "compras-hier transferencia-contas compras-escolha-lista");
  lista.hidden = true;
  lista.setAttribute("role", varios ? "group" : "radiogroup");
  lista.setAttribute("aria-label", rotulo.replace(/ *\*$/, ""));
  let termo = "";
  const abertos = new Set<string>();
  // Ao abrir, os marcados vêm primeiro e o resto segue a ordem do cadastro (Rodrigo, 18/12/2026). A ordem é tirada na hora de abrir:
  // marcar ou desmarcar com a lista aberta não muda o lugar das linhas.
  let primeiros = new Set<string>();
  const temPrimeiro = (i: ItemDaEscolha): boolean => primeiros.has(i.id) || (i.filhos || []).some(temPrimeiro);
  const todos = () => {
    const m: [ItemDaEscolha, ItemDaEscolha | null][] = [];
    const ir = (l: ItemDaEscolha[], pai: ItemDaEscolha | null) =>
      l.forEach((i) => {
        m.push([i, pai]);
        ir(i.filhos || [], i);
      });
    ir(itens(), null);
    return m;
  };
  const temNiveis = itens().some((i) => (i.filhos || []).length);
  const caixaItens = el("div", "compras-escolha-itens");
  const barra = barraDeLista({
    rotuloBusca,
    aoBuscar: (tx) => {
      termo = tx;
      desenhar();
    },
    lista,
    temNiveis,
    aoAlternar: (aberto) => {
      abertos.clear();
      if (aberto)
        todos().forEach(([i]) => {
          if ((i.filhos || []).length) abertos.add(i.id);
        });
      desenhar();
    },
  });
  const aviso = el("small", "profiles-error compras-escolha-aviso");
  aviso.hidden = true;
  aviso.setAttribute("role", "alert");
  lista.append(barra, caixaItens);
  if (!soControle) linha.append(el("span", "compras-rotulo", rotulo));
  linha.append(abre, lista, aviso);
  // Um toque em qualquer ponto da linha (o nome, o ícone) abre a lista, como no próprio botão (Rodrigo, 15/12/2026).
  if (!soControle)
    linha._aoTocar = () => {
      if (!abre.disabled) abre.click();
    }; // o toque na linha (acaoDaLinha) abre a lista
  const seloDe = (it: ItemDaEscolha) => {
    const ic = el("span", "compras-hier-icone");
    ic.setAttribute("aria-hidden", "true");
    if (it.html) ic.innerHTML = it.html;
    else ic.append(el("span", "sigla-text", it.sigla || ""));
    pintarSelo(ic, it.cor);
    return ic;
  };
  const pintar = () => {
    if (varios) {
      const esc = todos()
        .map(([i]) => i)
        .filter((i) => atual.includes(i.id));
      if (esc.length > 1) {
        resumo.classList.remove("vazio");
        const tx = el("span", "compras-hier-texto");
        tx.append(el("b", null, esc.length + " escolhidas"), el("small", null, esc.map((i) => i.nome).join(", ")));
        resumo.replaceChildren(
          ...esc
            .slice(0, 4)
            .filter((i) => i.html || i.sigla)
            .map(seloDe),
          tx,
        );
        return;
      }
    }
    const alvo = varios ? marcados()[0] || "" : (atual as string);
    const par = todos().find(([i]) => i.id === alvo);
    const it = par && par[0];
    if (!it) {
      resumo.replaceChildren(alvo ? "Escolha não encontrada no cadastro" : textoVazio);
      resumo.classList.add("vazio");
      return;
    }
    resumo.classList.remove("vazio");
    const ic = seloDe(it);
    const tx = el("span", "compras-hier-texto");
    tx.append(el("b", null, it.nome));
    if (it.detalhe) tx.append(el("small", null, it.detalhe));
    resumo.replaceChildren(...(it.html || it.sigla ? [ic] : []), tx);
  };
  const fora = (e: Event) => {
    if (!linha.contains(e.target as Node)) abrir(false);
  };
  // No cadastro piloto (Rodrigo, 10/12/2026), a lista abre na FOLHA que sobe de baixo, como a UF: cabeçalho com X, nome e check; a busca parada
  // e só as opções rolam. A folha fica dentro da linha (o toque nela não conta como "fora").
  let folha: HTMLElement | null = null;
  let peDaFolha: ReturnType<typeof barraDeBaixoDaLista> | null = null;
  const naFolha = () => {
    if (!emFolha(linha)) return null;
    if (!folha) {
      const titulo = tituloDaLinha(linha, rotulo);
      const sair = () => {
        abrir(false);
        abre.focus();
      };
      const caixa = el("div", "compras-folha-caixa");
      caixa.setAttribute("role", "dialog");
      caixa.setAttribute("aria-label", titulo);
      peDaFolha = barraDeBaixoDaLista(barra);
      caixa.append(
        cabecalhoFolha(titulo, { aoFechar: sair, aoConfirmar: sair, icone: iconeDaLinha(linha), rodape: peDaFolha }),
        lista,
        peDaFolha,
      );
      folha = el("div", "compras-folha");
      folha.hidden = true;
      folha.append(caixa);
      folha.addEventListener("pointerdown", (e) => {
        if (e.target === folha) {
          e.preventDefault();
          e.stopPropagation();
          sair();
          engolirToque();
        } // o fundo só fecha
      });
      linha.append(folha);
    }
    return folha;
  };
  function abrir(sim: boolean) {
    const f = naFolha();
    if (f)
      mostrarFolha(f, sim, () => {
        lista.hidden = true;
      });
    if (sim) {
      termo = "";
      barra.busca.value = "";
      if (peDaFolha) peDaFolha.recolher();
      primeiros = new Set(varios ? marcados() : atual ? [atual as string] : []);
      // Abre o caminho até o escolhido (o grupo do subgrupo marcado).
      const pais = new Map(todos().map(([i, p]) => [i.id, p]));
      let p = varios ? null : pais.get(atual as string);
      while (p) {
        abertos.add(p.id);
        p = pais.get(p.id);
      }
      desenhar();
    }
    lista.hidden = !sim && !(folha && folha.classList.contains("saindo"));
    if (sim) {
      const rolo = folha && !folha.hidden ? caixaItens : lista;
      const m = lista.querySelector<HTMLElement>("[aria-checked=true]");
      if (m) rolo.scrollTop = Math.max(0, m.offsetTop - rolo.offsetTop - rolo.clientHeight / 2);
    }
    abre.setAttribute("aria-expanded", String(sim));
    (soControle ? linha.parentElement || linha : linha).classList.toggle("aberto", sim);
    document.removeEventListener("pointerdown", fora, true);
    if (sim) document.addEventListener("pointerdown", fora, true);
  }
  const alternar = (id: string) => {
    if (abertos.has(id)) abertos.delete(id);
    else abertos.add(id);
    desenhar();
  };
  function desenhar() {
    const casa = (i: ItemDaEscolha): boolean =>
      !termo || dobrar(i.nome + " " + (i.detalhe || "")).includes(termo) || (i.filhos || []).some(casa);
    const linhas = (i: ItemDaEscolha, nivel: number): HTMLElement[] => {
      const temF = (i.filhos || []).length > 0;
      const aberto = temF && (Boolean(termo) || abertos.has(i.id));
      const pode = i.selecionavel !== false;
      const b = itemDeEscolha({
        ...i,
        marcado: marcado(i.id),
        papel: varios ? "checkbox" : "radio",
        aoEscolher: () => {
          if (!pode) {
            alternar(i.id);
            return;
          }
          if (varios) {
            linha.value = marcado(i.id) ? marcados().filter((x) => x !== i.id) : [...marcados(), i.id];
            desenhar();
            return;
          }
          if (marcado(i.id)) {
            linha.value = "";
            desenhar();
            return;
          }
          /* tocar de novo no escolhido desmarca e a lista fica aberta (Rodrigo, 14/12/2026) */ linha.value = i.id;
          if (folha && !folha.hidden) {
            desenhar();
            setTimeout(() => {
              abrir(false);
              abre.focus();
            }, PAUSA_DO_CHECK);
            return;
          }
          abrir(false);
          abre.focus();
        },
      });
      b.style.setProperty("--nivel", String(nivel));
      if (nivel > 0) b.classList.add("subnivel");
      if (temF) {
        b.classList.add("tem-filhos");
        const seta = b.querySelector<HTMLElement>(".compras-hier-seta")!;
        seta.classList.toggle("aberto", aberto);
        // preventDefault: a lista é redesenhada no toque e, no Safari/iPad, o mesmo toque ia para o rótulo em volta (abre/fecha a lista).
        seta.title = (aberto ? "Recolher " : "Expandir ") + i.nome;
        seta.onclick = (e) => {
          e.preventDefault();
          e.stopPropagation();
          alternar(i.id);
        };
        // Tocar na linha do grupo abre e fecha os subgrupos (Rodrigo, 19/12/2026); escolher o grupo é pela bolinha.
        const escolher = b.onclick;
        b.onclick = (e) => {
          const alvo = e.target as Element | null;
          if (pode && alvo && alvo.closest && alvo.closest(".transferencia-conta-marca")) {
            if (escolher) escolher.call(b, e);
          } else {
            e.preventDefault();
            alternar(i.id);
          }
        };
      }
      if (!pode) {
        b.classList.add("so-agrupa");
        b.setAttribute("aria-expanded", String(aberto));
      }
      return [
        b,
        ...(aberto
          ? (i.filhos || [])
              .filter(casa)
              .sort((a, b) => Number(temPrimeiro(b)) - Number(temPrimeiro(a)))
              .flatMap((f) => linhas(f, nivel + 1))
          : []),
      ];
    };
    const l = itens()
      .filter(casa)
      .sort((a, b) => Number(temPrimeiro(b)) - Number(temPrimeiro(a)));
    caixaItens.replaceChildren(...l.flatMap((i) => linhas(i, 0)));
    if (!l.length) caixaItens.append(el("p", "profiles-note compras-hier-vazio", termo ? "Nada encontrado." : vazio));
  }
  abre.onclick = () => abrir(lista.hidden);
  linha.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && !lista.hidden) {
      e.preventDefault();
      e.stopPropagation();
      abrir(false);
      abre.focus();
    }
  });
  Object.defineProperty(linha, "value", {
    get: () => (varios ? [...atual] : atual),
    set: (v) => {
      const novo = varios ? [...(Array.isArray(v) ? v : [])] : v || "";
      if (varios ? JSON.stringify(novo) === JSON.stringify(atual) : novo === atual) return;
      atual = novo;
      aviso.hidden = true;
      abre.removeAttribute("aria-invalid");
      pintar();
      linha.dispatchEvent(new Event("change", { bubbles: true }));
    },
  });
  linha.focus = () => abre.focus();
  linha.checkValidity = () => !obrigatorio || (varios ? atual.length > 0 : Boolean(atual));
  linha.reportValidity = () => {
    if (linha.checkValidity()) return true;
    aviso.textContent = "Escolha uma opção da lista.";
    aviso.hidden = false;
    abre.setAttribute("aria-invalid", "true");
    abrir(true);
    abre.focus();
    return false;
  };
  pintar();
  return linha;
}
