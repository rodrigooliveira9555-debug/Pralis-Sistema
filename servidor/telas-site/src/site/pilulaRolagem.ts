// Pílula de rolagem (Rodrigo, 18/12/2026): a chave Sim/Não de pé, no canto de baixo à direita de toda tela que rola.
// - Aparece quando a página rola (passou de 60), com a bolinha na ponta da direção: rolou para cima, bolinha em cima (seta para cima);
//   para baixo, bolinha embaixo (seta para baixo). Parada, espera 2 s e apaga. Com o mouse em cima não apaga.
// - Cinza parada (como a chave desligada); com o mouse em cima ou em uso, na cor da tela (--menu-accent).
// - 1 toque: anda sozinha em 1X; 2º toque 2X; 3º 3X; 4º para. Segurar: anda só enquanto segura. Arrastar troca a direção.
//   Tocar ou segurar na OUTRA ponta troca o sentido na hora (a bolinha vai para lá e começa em 1X), sem precisar rolar antes.
//   Dois toques rápidos (até 300 ms): pula direto para a ponta (em cima: o começo, embaixo: o fim). Para 2X e 3X, toque mais devagar.
//   Chegou no fim, para sozinha.
// O desenho fica em dist/navigation-layout.css (.pilula-rolagem). Uma peça só para as telas em React e as antigas em JavaScript.

export type Direcao = -1 | 1;

/** Passos por quadro (≈ 60 por segundo) de cada velocidade: 1X, 2X, 3X (dobradas em 18/12/2026: antes 2, 4, 7; 1X e 2X mais rápidas a pedido do Rodrigo em 19/12/2026: antes 4, 8, 14). */
export const PASSOS = [0, 8, 14, 22] as const;
/** Quanto a página precisa ter rolado para a pílula aparecer. */
export const MOSTRAR_DEPOIS_DE = 60;
/** Tempo parada até apagar. */
export const APAGAR_EM_MS = 2000;
/** Tempo apertando para contar como "segurar" e não como toque. */
const SEGURAR_EM_MS = 300;
/** Dois toques dentro deste tempo pulam para a ponta. */
export const TOQUE_DUPLO_MS = 300;
/** Arrasto mínimo para trocar a direção. */
const ARRASTO_MINIMO = 8;
/** Altura mínima da área para ganhar a pílula (painéis pequenos, listas de escolha e campos ficam de fora). */
const ALTURA_MINIMA = 240;

/** Próxima velocidade a cada toque: 0 → 1X → 2X → 3X → para. */
export function proximaVelocidade(atual: number): number {
  return (atual + 1) % PASSOS.length;
}

/** Direção pelo ponto tocado: metade de cima sobe, metade de baixo desce (toque na outra ponta troca o sentido na hora). */
export function direcaoDoToque(y: number, topo: number, altura: number): Direcao {
  return y < topo + altura / 2 ? -1 : 1;
}

/** Direção pelo movimento da rolagem (2 de folga para não piscar com meio pixel). */
export function direcaoDaRolagem(antes: number, agora: number, atual: Direcao): Direcao {
  if (agora < antes - 2) return -1;
  if (agora > antes + 2) return 1;
  return atual;
}

const SETA = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>';

/** A área que rola de verdade (alta o bastante, com conteúdo maior que ela), ou null. */
function areaQueRola(alvo: EventTarget | null): HTMLElement | null {
  if (alvo === document) return (document.scrollingElement as HTMLElement | null) ?? null;
  if (!(alvo instanceof HTMLElement)) return null;
  if (alvo.closest(".pilula-rolagem, .compras-escolha-painel, [role=listbox], textarea")) return null;
  if (alvo.clientHeight < ALTURA_MINIMA || alvo.scrollHeight <= alvo.clientHeight + 4) return null;
  return alvo;
}

export function ligarPilulaDeRolagem(): void {
  if (document.querySelector(".pilula-rolagem")) return;
  const pilula = document.createElement("div");
  pilula.className = "pilula-rolagem";
  pilula.setAttribute("role", "button");
  pilula.setAttribute(
    "aria-label",
    "Rolar a página: toque para andar (cada toque acelera), segure para andar enquanto segura",
  );
  const bola = document.createElement("span");
  bola.className = "pilula-rolagem-bola";
  bola.innerHTML = SETA;
  const selo = document.createElement("span");
  selo.className = "pilula-rolagem-selo";
  selo.setAttribute("aria-live", "polite");
  pilula.append(bola, selo);

  let area: HTMLElement | null = null;
  let ultimo = 0;
  let direcao: Direcao = 1;
  let velocidade = 0;
  let segurando = false;
  let sobre = false;
  let proprio = false;
  let quadro = 0;
  let apagar = 0;
  let segurar = 0;
  let y0 = 0;
  let arrastou = false;
  let ultimoToque = 0;
  let trocou = false; // o toque foi na outra ponta: troca o sentido e começa em 1X

  const ativa = () => velocidade > 0 || segurando;
  const pintar = () => {
    pilula.classList.toggle("cima", direcao < 0);
    pilula.classList.toggle("ativa", ativa());
    selo.textContent = velocidade ? velocidade + "X" : "";
    if (area)
      pilula.style.setProperty(
        "--pilula-cor",
        getComputedStyle(area).getPropertyValue("--menu-accent").trim() || "#7c3aed",
      );
  };
  const esconder = () => pilula.classList.remove("mostra");
  const apagarDepois = () => {
    window.clearTimeout(apagar);
    apagar = window.setTimeout(() => {
      if (!sobre && !ativa()) esconder();
    }, APAGAR_EM_MS);
  };
  const parar = () => {
    velocidade = 0;
    segurando = false;
    window.cancelAnimationFrame(quadro);
    quadro = 0;
    pintar();
    apagarDepois();
  };
  const passo = () => {
    const v = segurando ? PASSOS[Math.max(velocidade, 1)] : PASSOS[velocidade];
    if (!area || !v || !area.isConnected) {
      quadro = 0;
      if (area && !area.isConnected) parar();
      return;
    }
    const antes = area.scrollTop;
    proprio = true;
    area.scrollTop += direcao * v;
    if (area.scrollTop === antes && !segurando) {
      parar();
      return;
    }
    quadro = window.requestAnimationFrame(passo);
  };
  const andar = () => {
    if (!quadro) quadro = window.requestAnimationFrame(passo);
  };
  // Dentro de um <dialog> aberto a pílula precisa estar no próprio diálogo (a camada de cima cobre o resto da página).
  const colocar = (a: HTMLElement) => {
    const casa = a.closest("dialog[open]") ?? document.body;
    if (pilula.parentElement !== casa) casa.append(pilula);
  };

  document.addEventListener(
    "scroll",
    (e) => {
      const a = areaQueRola(e.target);
      if (!a) return;
      if (a !== area) {
        if (ativa()) parar();
        area = a;
        ultimo = a.scrollTop;
      }
      const agora = a.scrollTop;
      if (!proprio && !ativa()) direcao = direcaoDaRolagem(ultimo, agora, direcao);
      proprio = false;
      ultimo = agora;
      if (agora > MOSTRAR_DEPOIS_DE) {
        colocar(a);
        pilula.classList.add("mostra");
        if (!ativa()) apagarDepois();
      } else if (!ativa()) esconder();
      pintar();
    },
    { capture: true, passive: true },
  );

  pilula.addEventListener("pointerenter", () => {
    sobre = true;
    window.clearTimeout(apagar);
  });
  pilula.addEventListener("pointerleave", () => {
    sobre = false;
    apagarDepois();
  });
  pilula.addEventListener("pointerdown", (e) => {
    e.preventDefault();
    pilula.setPointerCapture(e.pointerId);
    y0 = e.clientY;
    arrastou = false;
    window.clearTimeout(apagar);
    const caixa = pilula.getBoundingClientRect();
    const tocada = direcaoDoToque(e.clientY, caixa.top, caixa.height);
    if (tocada !== direcao) {
      direcao = tocada;
      trocou = true;
      pintar();
    } else trocou = false;
    segurar = window.setTimeout(() => {
      segurando = true;
      pintar();
      andar();
    }, SEGURAR_EM_MS);
  });
  pilula.addEventListener("pointermove", (e) => {
    if (!pilula.hasPointerCapture(e.pointerId)) return;
    const d = e.clientY - y0;
    if (Math.abs(d) < ARRASTO_MINIMO) return;
    arrastou = true;
    const nova: Direcao = d < 0 ? -1 : 1;
    if (nova !== direcao) {
      direcao = nova;
      pintar();
    }
  });
  pilula.addEventListener("pointerup", () => {
    window.clearTimeout(segurar);
    if (segurando) {
      segurando = false;
      pintar();
      if (!velocidade) apagarDepois();
      return;
    }
    if (arrastou) return;
    const agora = Date.now();
    if (agora - ultimoToque <= TOQUE_DUPLO_MS && area) {
      // Toque duplo: direto para o começo ou para o fim, sem animação longa.
      ultimoToque = 0;
      parar();
      proprio = true;
      area.scrollTo({ top: direcao < 0 ? 0 : area.scrollHeight, behavior: "smooth" });
      return;
    }
    ultimoToque = agora;
    velocidade = trocou ? 1 : proximaVelocidade(velocidade);
    pintar();
    if (velocidade) andar();
    else parar();
  });
  pilula.addEventListener("pointercancel", () => {
    window.clearTimeout(segurar);
    segurando = false;
    pintar();
  });
  // Trocou de tela (a área saiu do lugar): para e some.
  window.addEventListener("hashchange", () => {
    parar();
    esconder();
  });
}
