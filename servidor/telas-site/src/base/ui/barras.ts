// As barras de escolha: o desenho de cada opção, o encaixe (iguais, um maior na ponta ou roleta lateral), a barra deslizante e a barra de
// várias escolhas. Vieram do ramo do Design System (19 a 23/12/2026, em dist/compras/ui.js), passadas para TypeScript em 24/12/2026.
import { ICONES, el, svg } from "./basico.ts";
import { IC, novoIconeDoCampo } from "./icones-do-campo.ts";
import { SELOS_GENERO } from "./selos.ts";

/** O desenho de uma opção: um path, ou dois ("ícone / ícone" antes da palavra). */
export type DesenhoDaOpcao = string | readonly string[];
/** [valor, texto, desenho próprio (opcional)]. */
export type OpcaoDaBarra = [valor: string, texto: string, desenho?: DesenhoDaOpcao | undefined];

/* Ícones das pílulas que estavam sem ícone (Rodrigo, 23/12/2026: "todos eles vão ter ícone"): Repetir por, Jeito de repetir, Fim da repetição,
   Prazo de resposta, Contar em e Sim/Não/Não sabe. Os de valor com outro sentido em outra barra (mes, sem, data) vão pelo 3º item da opção. */
export const DESENHOS_OPCAO: Record<string, string> = {
  relogio: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  sol: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.5 1.5M17.5 17.5 19 19M5 19l1.5-1.5M17.5 6.5 19 5"/>',
  calendario: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',
  semana: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/><path d="M7 15.5h10"/>',
  mesGrade:
    '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/><path d="M8 14h.01M12 14h.01M16 14h.01M8 18h.01M12 18h.01M16 18h.01"/>',
  ano: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/><path d="m12 12.6 1 2 2.2.3-1.6 1.5.4 2.2-2-1-2 1 .4-2.2-1.6-1.5 2.2-.3z"/>',
  repetir:
    '<path d="m17 2 4 4-4 4"/><path d="M3 11v-1a4 4 0 0 1 4-4h14"/><path d="m7 22-4-4 4-4"/><path d="M21 13v1a4 4 0 0 1-4 4H3"/>',
  infinito:
    '<path d="M12 12c-2-2.7-4-4-6-4a4 4 0 1 0 0 8c2 0 4-1.3 6-4Zm0 0c2 2.7 4 4 6 4a4 4 0 0 0 0-8c-2 0-4 1.3-6 4Z"/>',
  calendarioCheck:
    '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/><path d="m9 15 2 2 4-4"/>',
  calendarioHora:
    '<path d="M21 10V7a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h6M3 10h18M8 3v4M16 3v4"/><circle cx="17" cy="17" r="4"/><path d="M17 15.5V17l1 1"/>',
  vezes: '<path d="M4 9h16M4 15h16M10 3 8 21M16 3l-2 18"/>',
  ampulheta:
    '<path d="M5 22h14M5 2h14M17 22v-4.2a2 2 0 0 0-.6-1.4L12 12l-4.4 4.4a2 2 0 0 0-.6 1.4V22M7 2v4.2a2 2 0 0 0 .6 1.4L12 12l4.4-4.4a2 2 0 0 0 .6-1.4V2"/>',
  sim: '<path d="m5 12 5 5L20 7"/>',
  nao: '<path d="M18 6 6 18M6 6l12 12"/>',
  naoSabe: '<circle cx="12" cy="12" r="9"/><path d="M9.1 9a3 3 0 0 1 5.8 1c0 2-3 3-3 3M12 17h.01"/>',
};
// Desenhos das opções das barras (Rodrigo, 21/12/2026), pelo valor: os canais de contato e o gênero (o mesmo símbolo do selo).
const DESENHOS_DA_BARRA: Record<string, DesenhoDaOpcao | undefined> = {
  hora: DESENHOS_OPCAO["relogio"],
  dia: DESENHOS_OPCAO["sol"],
  semana: DESENHOS_OPCAO["semana"],
  ano: DESENHOS_OPCAO["ano"],
  cada: DESENHOS_OPCAO["repetir"],
  hd: DESENHOS_OPCAO["relogio"],
  nunca: DESENHOS_OPCAO["infinito"],
  vezes: DESENHOS_OPCAO["vezes"],
  dias: DESENHOS_OPCAO["calendario"],
  horas: DESENHOS_OPCAO["relogio"],
  ambos: DESENHOS_OPCAO["calendarioHora"],
  whatsapp: ICONES["whatsapp"],
  email: IC.email,
  ligacao: IC.telefone,
  sms: ICONES["sms"],
  pago: '<path d="m5 12 5 5L20 7"/>',
  // a curva para cima com o +, para baixo com o − (Rodrigo, 21/12/2026)
  acrescimo: '<path d="m3 17 6-6 4 4 8-8"/><path d="M14 7h7v7"/><path d="M18 16v6M15 19h6"/>',
  desconto: '<path d="m3 7 6 6 4-4 8 8"/><path d="M21 10v7h-7"/><path d="M15 4h6"/>',
  // Escolhas do Rodrigo (21/12/2026): Hoje o alvo, Em aberto o cadeado aberto, Atrasado o triângulo de alerta; ontem e amanhã uma flecha, anteontem e depois de amanhã a flecha dobrada.
  hoje: '<circle cx="12" cy="12" r="1"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="9"/>',
  aberto:
    '<rect x="5" y="11" width="14" height="10" rx="2"/><circle cx="12" cy="16" r="1"/><path d="M8 11V7a4 4 0 0 1 8 0"/>',
  atrasado:
    '<path d="M12 9v4M12 17h.01"/><path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0Z"/>',
  ontem: '<path d="M5 12h14M5 12l6 6M5 12l6-6"/>',
  amanha: '<path d="M19 12H5M19 12l-6 6M19 12l-6-6"/>',
  // Todos os itens / Selecionar itens (Rodrigo, 21/12/2026, par 1): a lista com todos marcados e a lista com os itens soltos para escolher.
  todos:
    '<path d="m3.5 5.5 1.5 1.5 2.5-2.5M3.5 11.5l1.5 1.5 2.5-2.5M3.5 17.5l1.5 1.5 2.5-2.5M11 6h9M11 12h9M11 18h9"/>',
  alguns:
    '<rect x="3" y="4" width="6" height="6" rx="1"/><rect x="3" y="14" width="6" height="6" rx="1"/><path d="M13 5h8M13 9h5M13 15h8M13 19h5"/>',
  agora: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>', // Hoje - Agora (Rodrigo, 22/12/2026): o relógio
  anteontem: '<path d="M3 7h18M6 10 3 7l3-3M3 17h18M6 20l-3-3 3-3"/>',
  depois: '<path d="M21 7H3M18 10l3-3-3-3M21 17H3M18 20l3-3-3-3"/>',
  // pessoa física e jurídica: os desenhos dos cartões de cadastro
  fisica: '<path d="M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm-7 8a7 7 0 0 1 14 0"/>',
  juridica: '<path d="M4 21V5l8-2v18M12 9h8v12M8 8v.01M8 12v.01M8 16v.01M16 13v.01M16 17v.01"/>',
  ...SELOS_GENERO,
};

/** O conteúdo de uma opção: quando o valor tem desenho (canais de contato, gênero, tipo de pessoa), o ícone vem antes do nome (Rodrigo, 21/12/2026). */
export function conteudoDaOpcao<N extends HTMLElement>(
  no: N,
  valor: string,
  texto: string,
  desenho: DesenhoDaOpcao | undefined = DESENHOS_DA_BARRA[valor],
) {
  no.dataset["texto"] = texto;
  // Dois desenhos (Rodrigo, 23/12/2026): "ícone / ícone" antes da palavra, como a barra das telas React (Referência de custo dos grupos).
  if (desenho) {
    no.classList.add("com-icone");
    no.innerHTML = ([] as string[])
      .concat(desenho)
      .map(svg)
      .join('<span class="barra-entre-icones" aria-hidden="true">/</span>');
    no.append(el("span", null, texto));
  } else no.textContent = texto;
  return no;
}
export function opcaoDaBarra(valor: string, texto: string, desenho?: DesenhoDaOpcao) {
  const b = conteudoDaOpcao(el("button", "compras-barra-opcao"), valor, texto, desenho);
  b.type = "button";
  b.dataset["valor"] = valor;
  b.title = texto;
  return b;
}
// A largura que o nome pede (o texto, o ícone de 14 com o espaço de 4 e o respiro de 8 de cada lado), medida sem depender do que está na tela.
let regua: CanvasRenderingContext2D | null | undefined;
const larguraNatural = (b: HTMLElement) => {
  if (regua === undefined) regua = document.createElement("canvas").getContext("2d");
  const cs = getComputedStyle(b);
  let texto = (b.dataset["texto"] || "").length * 8;
  if (regua) {
    regua.font = cs.fontWeight + " " + cs.fontSize + " " + cs.fontFamily;
    texto = regua.measureText(b.dataset["texto"] || "").width;
  }
  return Math.ceil(texto) + (b.classList.contains("com-icone") ? 18 : 0) + 16;
};
export type EncaixeDaBarra = "iguais" | "um-longo" | "rolando";
/**
 * O encaixe das opções na barra (Rodrigo, 21/12/2026): todas do mesmo tamanho quando cabem; se só uma não cabe, as outras ficam iguais e ela, um pouco
 * maior, vai para a ponta direita; se nem assim cabe, a barra vira a roleta lateral (o escolhido fixo no meio e os nomes rolando para os lados).
 * Devolve 'iguais', 'um-longo' ou 'rolando' (null enquanto a barra não aparece).
 */
export function encaixeDaBarra(barra: HTMLElement, botoes: HTMLElement[]): EncaixeDaBarra | null {
  const W = barra.clientWidth;
  if (!W || !botoes.length) return null;
  const n = botoes.length;
  const larg = botoes.map(larguraNatural);
  const maior = Math.max(...larg);
  let longo = -1;
  let modo: EncaixeDaBarra = "iguais";
  if (maior * n > W) {
    const i = larg.indexOf(maior);
    const resto = Math.max(0, ...larg.filter((_, k) => k !== i));
    if (n > 2 && resto * (n - 1) + maior <= W) {
      modo = "um-longo";
      longo = i;
    } else modo = "rolando";
  }
  const ordem = [...botoes.filter((_, k) => k !== longo), ...(longo >= 0 ? [botoes[longo]!] : [])];
  const atual = [...barra.children].filter((x) => botoes.includes(x as HTMLElement));
  if (ordem.some((b, k) => atual[k] !== b)) barra.append(...ordem); // o maior na ponta; volta ao lugar quando todos cabem
  botoes.forEach((b, k) => b.classList.toggle("opcao-longa", k === longo));
  barra.classList.toggle("um-longo", modo === "um-longo");
  barra.classList.toggle("rolando", modo === "rolando");
  barra.style.setProperty("--opcao-padrao", Math.min(maior, Math.floor(W * 0.6)) + "px");
  return modo;
}
export type BarraDeslizante = {
  barra: HTMLElement;
  levar(suave: boolean): void;
  definir(v: string): void;
  /** posta: a barra já foi centrada desde que virou roleta (barraDeEscolha). */
  posta?: boolean;
};
// Barra deslizante (Rodrigo, 19/12/2026): o roxo fica parado no meio e só os nomes andam por baixo até encaixar; é o padrão de toda pílula de escolha da folha Repetir
// e das duas barras da linha "Repetição a cada" (Rodrigo, 20/12/2026). itens: [[valor, texto, desenho?]]; largura: a de cada nome, em px.
export function barraDeslizante(
  itens: readonly OpcaoDaBarra[],
  rotulo: string,
  inicial: string,
  aoTrocar: (v: string) => void,
  largura: number,
): BarraDeslizante {
  let escolhido = inicial;
  let arrasto: { x: number; esq: number; ultX: number; ultT: number; v: number; mexeu: boolean; id: number } | null =
    null;
  const barra = el("div", "compras-repetir-unidades");
  barra.style.setProperty("--item", largura + "px");
  barra.setAttribute("role", "radiogroup");
  barra.setAttribute("aria-label", rotulo);
  const pista = el("div", "compras-repetir-pista");
  // Roda sem fim (Rodrigo, 19/12/2026): três cópias lado a lado; depois do último nome volta o primeiro, e ao parar a roda volta para a cópia do meio sem que se note.
  const n = itens.length;
  const cheia = [0, 1, 2].flatMap((c) => itens.map(([v, texto, d]) => [v, texto, c, d] as const)); // d: o desenho próprio da opção (opcional)
  const opcoes = cheia.map(([v, texto, c, d]) => {
    const b = el("button", "compras-repetir-unidade");
    conteudoDaOpcao(b, v, texto, d);
    b.type = "button";
    b.setAttribute("role", "radio");
    b.dataset["valor"] = v;
    if (c !== 1) {
      b.tabIndex = -1;
      b.setAttribute("aria-hidden", "true");
    }
    return b;
  });
  pista.append(...opcoes);
  // A pílula roxa fica parada no meio (como a faixa das colunas); os nomes é que correm por baixo dela: uma cópia branca anda junto com a rolagem.
  const faixaDasUnidades = el("div", "compras-repetir-faixa");
  faixaDasUnidades.setAttribute("aria-hidden", "true");
  const copiaDasUnidades = el("div", "compras-repetir-faixa-itens");
  copiaDasUnidades.append(...cheia.map(([v, texto, , d]) => conteudoDaOpcao(el("span"), v, texto, d)));
  faixaDasUnidades.append(copiaDasUnidades);
  barra.append(pista, faixaDasUnidades);
  const marcarUnidade = () => {
    opcoes.forEach((b) => b.setAttribute("aria-checked", String(b.dataset["valor"] === escolhido)));
    barra.classList.toggle("sem-escolha", !itens.some(([v]) => v === escolhido));
  }; // sem escolha, a pílula do meio some
  const centroDe = (o: HTMLElement) => o.offsetLeft + o.offsetWidth / 2;
  const maisPerto = () => {
    const meio = pista.scrollLeft + pista.clientWidth / 2;
    return opcoes.reduce((m, o) => (Math.abs(centroDe(o) - meio) < Math.abs(centroDe(m) - meio) ? o : m), opcoes[0]!);
  };
  const levarUnidadeAoMeio = (suave: boolean) => {
    const meio = pista.scrollLeft + pista.clientWidth / 2;
    const donos = opcoes.filter((o) => o.dataset["valor"] === escolhido);
    const b = suave
      ? donos.reduce((m, o) => (Math.abs(centroDe(o) - meio) < Math.abs(centroDe(m) - meio) ? o : m), donos[0]!)
      : donos[1]; // sem animação: sempre a cópia do meio
    if (b)
      pista.scrollTo({
        left: b.offsetLeft - (pista.clientWidth - b.offsetWidth) / 2,
        behavior: suave ? "smooth" : "auto",
      });
  };
  // Parou nas pontas? Volta para a cópia do meio, o mesmo nome no mesmo lugar.
  let quadroReciclar: ReturnType<typeof setTimeout> | undefined;
  const reciclar = () => {
    const larg = opcoes[0] ? opcoes[0].offsetWidth : 0;
    if (!larg || arrasto) return;
    const i = opcoes.indexOf(maisPerto());
    if (i >= n && i < 2 * n) return;
    pista.style.scrollSnapType = "none";
    pista.scrollLeft += (i < n ? n : -n) * larg;
    requestAnimationFrame(() => {
      pista.style.scrollSnapType = "";
    });
  };
  let ignoraAte = 0;
  let quadroPista = 0;
  const trocarUnidade = (u: string, { rolar = false } = {}) => {
    if (u === escolhido) return;
    escolhido = u;
    marcarUnidade();
    if (rolar) {
      ignoraAte = Date.now() + 450;
      levarUnidadeAoMeio(true);
    }
    aoTrocar(u);
  };
  opcoes.forEach((b) => {
    b.onclick = () => {
      if (b.dataset["valor"] === escolhido) {
        ignoraAte = Date.now() + 450;
        levarUnidadeAoMeio(true);
      } else trocarUnidade(b.dataset["valor"]!, { rolar: true });
    };
  });
  pista.addEventListener("scroll", () => {
    copiaDasUnidades.style.transform = "translateX(" + -pista.scrollLeft + "px)";
    clearTimeout(quadroReciclar);
    quadroReciclar = setTimeout(reciclar, 160);
    if (Date.now() < ignoraAte) return;
    cancelAnimationFrame(quadroPista);
    quadroPista = requestAnimationFrame(() => trocarUnidade(maisPerto().dataset["valor"]!));
  });
  // Arrastar com o mouse com inércia, como nas colunas de cima para baixo (no toque, a rolagem do aparelho já faz isso): ao soltar encaixa na unidade mais perto.
  let inercia = 0;
  let semClique = false;
  const encaixarUnidade = () => {
    trocarUnidade(maisPerto().dataset["valor"]!);
    ignoraAte = Date.now() + 450;
    levarUnidadeAoMeio(true);
    setTimeout(() => {
      pista.style.scrollSnapType = "";
    }, 480);
  };
  pista.addEventListener("pointerdown", (e) => {
    if (e.pointerType === "touch" || e.button !== 0) return;
    cancelAnimationFrame(inercia);
    arrasto = {
      x: e.clientX,
      esq: pista.scrollLeft,
      ultX: e.clientX,
      ultT: performance.now(),
      v: 0,
      mexeu: false,
      id: e.pointerId,
    };
  });
  pista.addEventListener("pointermove", (e) => {
    if (!arrasto || e.pointerId !== arrasto.id) return;
    const dx = e.clientX - arrasto.x;
    if (!arrasto.mexeu) {
      if (Math.abs(dx) < 4) return;
      arrasto.mexeu = true;
      try {
        pista.setPointerCapture(e.pointerId);
      } catch {
        /* sem captura, o arrasto segue só dentro da barra */
      }
      pista.style.scrollSnapType = "none";
    }
    const t = performance.now();
    const dt = Math.max(1, t - arrasto.ultT);
    arrasto.v = 0.6 * arrasto.v + 0.4 * ((arrasto.ultX - e.clientX) / dt);
    arrasto.ultX = e.clientX;
    arrasto.ultT = t;
    pista.scrollLeft = arrasto.esq - dx;
  });
  const soltarPista = (e: PointerEvent) => {
    if (!arrasto || e.pointerId !== arrasto.id) return;
    const a = arrasto;
    arrasto = null;
    if (!a.mexeu) return;
    semClique = true;
    setTimeout(() => {
      semClique = false;
    }, 0);
    let v = performance.now() - a.ultT > 80 ? 0 : a.v;
    let antes = performance.now();
    const passoDaInercia = (agora: number) => {
      const dt = Math.min(48, agora - antes);
      antes = agora;
      const antesEsq = pista.scrollLeft;
      pista.scrollLeft = antesEsq + v * dt;
      v *= Math.exp(-dt / 325);
      if (Math.abs(v) < 0.03 || pista.scrollLeft === antesEsq) {
        inercia = 0;
        encaixarUnidade();
        return;
      }
      inercia = requestAnimationFrame(passoDaInercia);
    };
    inercia = requestAnimationFrame(passoDaInercia);
  };
  pista.addEventListener("pointerup", soltarPista);
  pista.addEventListener("pointercancel", soltarPista);
  pista.addEventListener(
    "click",
    (e) => {
      if (semClique) {
        e.stopPropagation();
        e.preventDefault();
      }
    },
    true,
  );
  pista.addEventListener("keydown", (e) => {
    const d = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
    if (!d) return;
    e.preventDefault();
    const k = itens.findIndex(([v]) => v === escolhido);
    trocarUnidade(itens[(k + d + n) % n]![0], { rolar: true });
  });
  return {
    barra,
    levar: levarUnidadeAoMeio,
    definir: (v: string) => {
      escolhido = v;
      marcarUnidade();
    },
  };
}
/**
 * Barra de várias escolhas (Rodrigo, 21/12/2026; supera os chips dos Canais de contato): a mesma barra cinza de ponta a ponta, com o ícone e o nome;
 * cada opção marca e desmarca sozinha e a marcada fica na cor forte. Devolve a linha com .value (a lista dos marcados) e o evento 'change'.
 */
export function campoEmBarraDeVarios(
  rotulo: string,
  opcoes: readonly (readonly [valor: string, texto: string])[],
  marcados: readonly string[] = [],
) {
  const l = el("div", "compras-campo compras-campo-barra") as HTMLDivElement & { value: string[] };
  const barra = el("div", "compras-barra-escolha barra-varios");
  barra.setAttribute("role", "group");
  barra.setAttribute("aria-label", rotulo);
  const escolhidos = new Set(marcados);
  const pintar = () =>
    botoes.forEach((b) => b.setAttribute("aria-pressed", String(escolhidos.has(b.dataset["valor"]!))));
  const botoes = opcoes.map(([valor, texto]) => {
    const b = opcaoDaBarra(valor, texto);
    b.onclick = () => {
      if (escolhidos.has(valor)) escolhidos.delete(valor);
      else escolhidos.add(valor);
      pintar();
      l.dispatchEvent(new Event("change", { bubbles: true }));
      if (barra.classList.contains("rolando"))
        barra.scrollTo({
          left: b.offsetLeft - (barra.clientWidth - b.offsetWidth) / 2,
          behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth",
        });
    };
    return b;
  });
  barra.append(...botoes);
  l.append(novoIconeDoCampo(rotulo), el("span", "compras-rotulo", rotulo), barra);
  pintar();
  if (window.ResizeObserver) new ResizeObserver(() => encaixeDaBarra(barra, botoes)).observe(barra); // iguais, um maior na ponta ou, sem caber, rolando para os lados (a tocada vai para o meio)
  Object.defineProperty(l, "value", {
    get: () => opcoes.map(([v]) => v).filter((v) => escolhidos.has(v)),
    set: (v: string[] | null | undefined) => {
      escolhidos.clear();
      (v || []).forEach((x) => escolhidos.add(x));
      pintar();
    },
  });
  return l;
}
