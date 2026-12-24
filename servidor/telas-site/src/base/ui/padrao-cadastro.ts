// O padrão visual do cadastro: topo em cartão, nome dentro do quadro e botões da mesma largura. Era parte de dist/compras/ui.js; migração para TypeScript, 23/12/2026, mesmo código.
import { type Controle, botao, el } from "./basico.ts";

/**
 * Monta a Revisão de um cadastro em etapas (padrão único): um quadro por etapa, com os dados no quadro branco e o "Editar"
 * do bloco embaixo, FORA do quadro. etapas: nós das etapas; nomes: títulos; ir(k): leva à etapa k. Devolve os blocos (quadro + Editar).
 */
/**
 * Lista de dados da Revisão (peça única, Rodrigo 11/12/2026): cada dado é uma linha no padrão do campo preenchido do formulário: o ícone do
 * campo, o nome pequeno em cima e a informação embaixo, com a divisória das outras linhas. linhas: [[nome, valor], ...]. Devolve o <dl>.
 */
/**
 * Topo do cartão de etapas (Rodrigo, 11/12/2026; PILOTO no cadastro de cliente): no cabeçalho da janela, um círculo de Voltar à esquerda e um de
 * Mais atalhos (3 pontos) à direita. Não são caminhos novos: cada um aciona o botão de mesmo nome da barra de baixo. O cabeçalho é montado pela
 * casca da tela (people-header-pilot.js) depois que a janela abre, por isso espera ele aparecer.
 */
// Topo no padrão do cadastro de cliente (Rodrigo, 11/12/2026): serve à janela de cadastro e à tela de lista; recebe qualquer elemento de dentro dela.
/** Verdadeiro quando o texto branco lê melhor que o cinza do cabeçalho sobre a cor #rrggbb (contraste WCAG). */
function corEscura(hex: string) {
  const m = /^#?([0-9a-f]{6})$/i.exec(String(hex).trim());
  if (!m) return false;
  const lin = (c: number) => {
    c /= 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  const n = parseInt(m[1]!, 16);
  const L = 0.2126 * lin(n >> 16) + 0.7152 * lin((n >> 8) & 255) + 0.0722 * lin(n & 255);
  return 1.05 / (L + 0.05) > (L + 0.05) / (0.118 + 0.05); // 0,118: luminância do cinza do nome no cabeçalho (rgb 96 96 102)
}
/** Tira o cabeçalho do padrão de uma janela compartilhada (#sector-view), para a próxima tela que a usar voltar ao cabeçalho dela. */
export function desfazerTopoDoCartao(janela: HTMLElement | null) {
  const cab = janela && janela.querySelector(":scope > .panel > .head");
  if (!cab) return;
  cab.classList.remove("cabecalho-cartao", "cabecalho-cartao-cor-escura");
  janela.classList.remove("padrao-piloto"); // a próxima tela da janela compartilhada liga o padrão de novo pelo topoDoCartao (ou o menu, pelo openSection)
}
export function topoDoCartao(form: HTMLElement) {
  let tentativas = 0;
  const montar = () => {
    const janela = form.closest("dialog, .view");
    const cab = janela && janela.querySelector(":scope > .panel > .head");
    if (!cab) {
      if (++tentativas < 60) requestAnimationFrame(montar);
      return;
    }
    // Padrão de referência (Rodrigo, 13/12/2026: Cadastros Geral, VND - Clientes e Novo cliente viram a referência definitiva): toda janela
    // que usa este topo entra no escopo .padrao-piloto de compras.css (letra, quadro, linhas, cartão de botões). Fonte única: nenhuma tela liga à mão.
    // A janela "linha por linha" também passou ao desenho do Novo cliente (Rodrigo, 24/12/2026: "tudo agora"): não há mais exceção.
    janela.classList.add("padrao-piloto");
    if (cab.classList.contains("cabecalho-cartao")) return;
    cab.classList.add("cabecalho-cartao");
    // Letra do cabeçalho pelo contraste com a cor da tela (WCAG): escura no amarelo, verde e vermelho; branca no roxo e no azul.
    if (corEscura(getComputedStyle(janela).getPropertyValue("--menu-accent")))
      cab.classList.add("cabecalho-cartao-cor-escura");
    // Sem botões no cabeçalho (Rodrigo, 12/12/2026): o ícone da origem e o nome ficam à esquerda, a 12 da borda. Voltar fica só na barra de baixo;
    // o encolher deu lugar ao Fixo / Solto do cartão das etapas.
  };
  montar();
}
/**
 * Enviar em duas folhas (cadastro piloto de VND - Clientes, Rodrigo 10/12/2026): o botão abre a folha que sobe de baixo com o TIPO DE ENVIO
 * (WhatsApp, e-mail ou SMS, cada um uma linha com a marca redonda); escolher um abre a segunda folha, por cima, com as outras informações
 * (os campos e as ações de quem chamou). Na segunda: X volta para a primeira e o check envia pelo canal escolhido e fecha as duas.
 */
/**
 * Padrão do cadastro (Rodrigo, 10/12/2026; piloto no cliente, levado aos outros cadastros em 11/12/2026): nome dentro do quadro: com o campo vazio e sem foco a linha fica como sempre (nome à esquerda); ao tocar ou
 * com informação, o nome encolhe para cima e a informação ocupa a linha toda. Põe a classe na raiz e devolve pintar() (chamar depois de
 * preencher por código).
 */
/**
 * Pílula com o círculo à esquerda e o texto (Foto, Adicionar item, 3 retornos…), sozinha: a largura é a do texto ARREDONDADA PARA CIMA em passos
 * de 18 (meio da altura de 36), com o mínimo de 90 = 2,5 × 36 (Rodrigo, 15/12/2026). O CSS não arredonda largura de conteúdo: aqui se mede o
 * círculo, o vão, o texto, a folga e a borda (sem mexer no estilo para medir) e a conta vai para a variável --pilula-largura, que o CSS usa como
 * mínimo. Roda junto da repintura dos campos (abrir a janela, digitar, redesenhar); os grupos de largura igual ficam de fora.
 */
function larguraDasPilulas(raiz: HTMLElement) {
  raiz
    .querySelectorAll<HTMLElement>(
      ".btn.acao-com-circulo:is(.acao-do-quadro, .compras-mensagem-botao):not(:is(.botoes-iguais, .compras-mensagem-acoes) > *)",
    )
    .forEach((b) => {
      const ic = b.querySelector(":scope > .footer-action-icon");
      const tx =
        b.querySelector(":scope > span") || [...b.childNodes].find((x) => x.nodeType === 3 && x.textContent!.trim());
      if (!ic || !tx || !b.offsetParent) return;
      const c = getComputedStyle(b);
      const n = (v: string) => parseFloat(v) || 0;
      const fim =
        tx.nodeType === 3
          ? (() => {
              const g = document.createRange();
              g.selectNodeContents(tx);
              return g.getBoundingClientRect().right;
            })()
          : (tx as Element).getBoundingClientRect().right;
      const natural = fim - b.getBoundingClientRect().left + n(c.paddingRight) + n(c.borderRightWidth); // o texto começa sempre no mesmo ponto (círculo + vão): da borda esquerda ao fim do texto, mais a folga e a borda
      const alvo = Math.max(90, Math.ceil((natural - 0.5) / 18) * 18) + "px";
      if (b.style.getPropertyValue("--pilula-largura") !== alvo) b.style.setProperty("--pilula-largura", alvo);
    });
}
/**
 * "Salvar e criar" (Rodrigo, 14/12/2026): Cancelar · Salvar na primeira linha e o Salvar e criar, com o +, sozinho embaixo. antes(): o que marcar
 * antes de enviar (ex.: abrir outra em branco depois de salvar). Uma peça só para todas as telas de lançamento e os modelos.
 */
export function botaoSalvarECriar(dlg: HTMLElement, form: HTMLFormElement, antes?: () => void) {
  setTimeout(() => {
    const acoes = dlg.querySelector(".compras-dialog-acoes");
    const salvarBtn = acoes && acoes.querySelector("button[type=submit]");
    if (!salvarBtn) return;
    const b = botao(
      "Salvar e criar",
      () => {
        if (antes) antes();
        form.requestSubmit();
      },
      "btn secondary acao-salvar-criar",
    );
    b.insertAdjacentHTML(
      "beforeend",
      '<svg class="footer-action-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>',
    );
    salvarBtn.after(b);
    form.dispatchEvent(new Event("focusout"));
  }, 0);
}
/**
 * Botões do rodapé e o Foto do mesmo tamanho (Rodrigo, 15/12/2026): Cancelar, Salvar, Salvar e criar (e Voltar · Avançar nas etapas), o Foto do
 * Anexar e o Ditar texto · Gravar áudio da mensagem ficam todos com a MESMA largura, a do maior nome (círculo de 36, 12, o texto, 12) 126 (3,5 x 36) quando cabe; se não couber,
 * 144 (4 x 36) e daí em passos de 18 (Rodrigo, 23/12/2026). A conta vai para --acao-largura do formulário, que o rodapé e o Foto usam; o texto fica no meio do espaço ao lado do círculo
 * (o nome solto vira <span> para poder centralizar).
 */
function larguraDosBotoes(raiz: HTMLElement) {
  const tela = raiz.closest("dialog, .view, #sector-view") || raiz;
  const bs = [
    ...tela.querySelectorAll<HTMLElement>(
      ":is(.compras-dialog-acoes, .compras-etapas-nav, .compras-mensagem-acoes) > .btn.acao-com-circulo, .btn.lancamento-foto",
    ),
  ].filter((b) => b.offsetParent);
  if (!bs.length) return;
  const textoDe = (b: HTMLElement) => {
    let n = b.querySelector(":scope > span.acao-texto, :scope > span:not([class])");
    if (!n) {
      const tx = [...b.childNodes].find((x) => x.nodeType === 3 && x.textContent!.trim());
      if (!tx) return 0;
      n = el("span", "acao-texto", tx.textContent!.trim());
      tx.replaceWith(n);
    }
    n.classList.add("acao-texto");
    const g = document.createRange();
    g.selectNodeContents(n);
    return g.getBoundingClientRect().width;
  };
  const maior = Math.max(
    ...bs.map((b) => {
      const c = getComputedStyle(b);
      return 36 + 12 + textoDe(b) + 12 + (parseFloat(c.borderLeftWidth) || 0) + (parseFloat(c.borderRightWidth) || 0);
    }),
  );
  // Largura (Rodrigo, 23/12/2026): 126 (3,5 x 36) quando o maior nome cabe; se não couber, 144 (4 x 36) e daí em passos de 18 (meio de 36).
  const alvo = (maior <= 126.5 ? 126 : maior <= 144.5 ? 144 : Math.ceil((maior - 0.5) / 18) * 18) + "px";
  // na própria raiz (o formulário), que fica abaixo da caixa do padrão que dá os 126 de partida
  raiz.dataset["botoesIguais"] = "";
  bs.forEach((b) => {
    if (b.parentElement!.style.getPropertyValue("--acao-largura"))
      b.parentElement!.style.removeProperty("--acao-largura");
  }); // a conta antiga (layout-review) não vale aqui
  if (raiz.style.getPropertyValue("--acao-largura") !== alvo) raiz.style.setProperty("--acao-largura", alvo);
}
export function rotuloNoCampo(raiz: HTMLElement) {
  raiz.classList.add("padrao-cadastro");
  // Linha com chave: o toque em qualquer parte dela liga / desliga — agora é o toque na linha de todo o sistema (acaoDaLinha).
  const pintar = () => {
    larguraDosBotoes(raiz);
    larguraDasPilulas(raiz);
    pintarCampos();
  };
  const pintarCampos = () =>
    raiz.querySelectorAll(".compras-fieldset > .compras-campo").forEach((l) => {
      // Linha com a barra de escolha: o nome fica sempre em cima e a barra embaixo (o <select> escondido dela não "abre" a linha).
      if (l.classList.contains("compras-campo-barra")) {
        l.classList.remove("campo-aberto");
        return;
      }
      // Linha de escolha com lista (conta, fornecedor): quem diz se está preenchida é o próprio resumo, não a busca da lista. Sem isto a linha ganhava e perdia
      // o 'campo-aberto' conforme o cursor entrava e saía da busca, e o bloco tremia a cada toque (Rodrigo, 14/12/2026).
      if (l.classList.contains("compras-escolha-linha")) {
        l.classList.remove("campo-aberto");
        return;
      }
      // Linha de ação (Anexar…) e linha de lista com Adicionar (Horários, Repetições…): nunca abre; o arquivo escondido, a chave de conferência e a roleta escondida
      // dos Horários do Agendar não são o valor da linha.
      if (l.matches(".lancamento-linha-acao, .lancamento-lista-linha")) {
        l.classList.remove("campo-aberto");
        return;
      }
      const x = l.querySelector<Controle>("input:not([type=checkbox], [type=radio], [type=hidden]), select, textarea");
      l.classList.toggle(
        "campo-aberto",
        Boolean(x) && (l.contains(document.activeElement) || String(x?.value || "").trim() !== ""),
      );
    });
  ["input", "change", "focusin", "focusout"].forEach((ev) => raiz.addEventListener(ev, () => setTimeout(pintar)));
  pintar();
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => pintar()); // a largura das pílulas depende da letra carregada
  return pintar;
}
