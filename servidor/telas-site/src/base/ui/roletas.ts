// Roletas, campo de hora e o modo de escolher a data. Era parte de dist/compras/ui.js; migração para TypeScript, 23/12/2026, mesmo código.
import { el, svg } from "./basico.ts";
import { entrada } from "./campos.ts";
import { DESENHO_LIMPAR, alturaDaFolha, botaoDaFolha, flutuante } from "./folha.ts";

/**
 * Janelinha flutuante presa a um botão (a do Prazo de resposta do Enviar e a do "Acrescentar opção"): fica por cima
 * da tela (fixa), logo abaixo do botão, ou acima quando não cabe embaixo. Fecha no Esc (sem fechar a janela de
 * trás) e tocando fora. Devolve abrir(sim). O ouvinte de "tocar fora" só existe enquanto está aberta.
 */
/**
 * Roleta de colunas (hora e minuto; dia e mês do aniversário): cada coluna rola e encaixa, a escolhida é sempre a do MEIO, sob uma faixa parada
 * na cor do cabeçalho; dentro da faixa anda uma cópia dos itens, no ritmo da lista (nenhuma célula troca de cor enquanto rola, então não pisca).
 * defs: [{ titulo, valores: ['01', …], textos?: [...], nome(v), pegar(), por(v), aoTocar?() → true se já tratou }]; opções: aoMudar(), aoEnter().
 * Devolve { cabecalho, rodas, posicionar(), marcar() }.
 */
/**
 * Digitar dentro da folha de hora e de data (Rodrigo, 13/12/2026): no topo do painel, um campo com a mesma máscara do campo da linha
 * (HH:MM ou DD/MM/AA, os dois pontos e as barras entram sozinhos). O que se digita vai para o campo da linha (que já sabe ler) e a roleta
 * ou o calendário acompanham; Enter aceita e fecha quando o valor está completo. No computador o cursor já abre nele; no celular, um toque.
 * Devolve { no, sincronizar(forcar) (copia o campo da linha para cá), focar() }.
 */
export function digitarNoPainel(
  input: HTMLInputElement,
  {
    rotulo,
    placeholder,
    maxLength,
    completo,
    aoEnter,
  }: { rotulo: string; placeholder: string; maxLength: number; completo(): boolean; aoEnter(): void },
) {
  const campo = entrada("text", "", { inputMode: "numeric", placeholder, maxLength, autocomplete: "off" });
  campo.setAttribute("aria-label", rotulo + ": digitar");
  campo.className = "compras-digitar-campo";
  campo.dataset["textoLivre"] = "1";
  const no = el("div", "compras-digitar");
  no.append(campo);
  campo.addEventListener("input", () => {
    input.value = campo.value;
    input.dispatchEvent(new Event("input", { bubbles: true }));
    campo.value = input.value;
  });
  campo.addEventListener("keydown", (e) => {
    if (e.key === "Enter") {
      e.preventDefault();
      if (completo()) aoEnter();
      else campo.setAttribute("aria-invalid", "true");
    }
  });
  campo.addEventListener("input", () => campo.removeAttribute("aria-invalid"));
  return {
    no,
    // forcar (Rodrigo, 19/12/2026): a roleta escreve na tarja mesmo com o cursor no campo (abrir a folha já põe o cursor nele).
    sincronizar: (forcar?: boolean) => {
      if (forcar || document.activeElement !== campo) campo.value = input.value;
    },
    focar: () => {
      campo.value = input.value;
      if (matchMedia("(hover: hover) and (pointer: fine)").matches)
        setTimeout(() => {
          campo.focus();
          campo.select();
        }, 60);
    },
  };
}
export type ColunaDaRoleta = {
  titulo: string;
  valores: string[];
  textos?: string[];
  nome(valor: string): string;
  pegar(): string;
  por(valor: string): void;
  aoTocar?(): boolean;
};
const GANHO = 1.3; // sensibilidade do arrasto com o mouse nas roletas
export function roletaDeColunas(defs: ColunaDaRoleta[], { aoMudar = () => {}, aoEnter = () => {} } = {}) {
  const colunas = defs.map((d) => {
    const texto = (v: string, i: number) => (d.textos ? d.textos[i] : v);
    const lista = el("div", "compras-grade-escolha compras-hora-lista");
    lista.tabIndex = 0;
    lista.setAttribute("role", "group");
    lista.setAttribute("aria-label", d.titulo + " (use as setas para cima e para baixo)");
    const celulas = d.valores.map((v, i) => {
      const b = el("button", "compras-grade-celula", texto(v, i));
      b.type = "button";
      b.tabIndex = -1;
      b.setAttribute("aria-label", d.nome(v));
      return b;
    });
    lista.append(...celulas);
    const itens = el("div", "compras-hora-faixa-itens");
    itens.append(...d.valores.map((v, i) => el("span", null, texto(v, i))));
    const janela = el("div", "compras-hora-janela");
    janela.append(itens);
    return { ...d, lista, celulas, janela, itens };
  });
  const cabecalho = el("div", "compras-hora-cabecalho");
  cabecalho.append(...colunas.map((c) => el("span", "compras-rotulo", c.titulo)));
  const faixa = el("div", "compras-hora-faixa");
  faixa.setAttribute("aria-hidden", "true");
  faixa.append(...colunas.map((c) => c.janela));
  const rodas = el("div", "compras-hora-rodas");
  rodas.append(...colunas.map((c) => c.lista), faixa);
  [cabecalho, rodas].forEach((no) => no.style.setProperty("--colunas", String(colunas.length))); // 2 (hora, aniversário) ou 3 (dia, mês e ano)
  // Rolagem feita por nós (abrir, tocar, setas) não pode escolher de novo: ignora os eventos de rolagem por um instante.
  let ignoraAte = 0;
  type Coluna = (typeof colunas)[number];
  const passo = (c: Coluna) => c.celulas[1]!.offsetTop - c.celulas[0]!.offsetTop || 42;
  const sincronizar = (c: Coluna) => {
    c.itens.style.transform = "translateY(" + -c.lista.scrollTop + "px)";
  };
  const levarAoMeio = (c: Coluna, i: number, suave: boolean) => {
    ignoraAte = Date.now() + (suave ? 450 : 150);
    c.lista.scrollTo({ top: i * passo(c), behavior: suave ? "smooth" : "auto" });
    if (!suave) sincronizar(c);
  };
  const indice = (c: Coluna) => Math.max(0, c.valores.indexOf(c.pegar()));
  const posicionar = () => colunas.forEach((c) => levarAoMeio(c, indice(c), false));
  const marcar = () =>
    colunas.forEach((c) => {
      c.lista.dataset["valor"] = c.pegar();
    });
  colunas.forEach((c) => {
    let quadro = 0;
    c.lista.addEventListener("scroll", () => {
      sincronizar(c);
      if (Date.now() < ignoraAte) return;
      cancelAnimationFrame(quadro);
      quadro = requestAnimationFrame(() => {
        const i = Math.max(0, Math.min(c.celulas.length - 1, Math.round(c.lista.scrollTop / passo(c))));
        if (c.valores[i] !== c.pegar()) {
          c.por(c.valores[i]!);
          aoMudar();
        }
      });
    });
    c.celulas.forEach((b, i) => {
      b.onclick = () => {
        c.por(c.valores[i]!);
        aoMudar();
        if (c.aoTocar && c.aoTocar()) return;
        levarAoMeio(c, i, true);
      };
    });
    c.lista.addEventListener("keydown", (e) => {
      if (e.key === "Enter") {
        e.preventDefault();
        aoEnter();
        return;
      }
      const d = e.key === "ArrowDown" ? 1 : e.key === "ArrowUp" ? -1 : 0;
      if (!d) return;
      e.preventDefault();
      const atual = c.valores.indexOf(c.pegar());
      const i = Math.max(0, Math.min(c.celulas.length - 1, atual < 0 ? (d > 0 ? 0 : c.celulas.length - 1) : atual + d));
      c.por(c.valores[i]!);
      aoMudar();
      levarAoMeio(c, i, true);
    });
    /* Arrastar com o mouse (ou a caneta) com inércia (Rodrigo, 19/12/2026): puxa a coluna mais sensível (ganho de 1,3), e ao soltar ela segue sozinha e vai
       perdendo velocidade até parar, encaixando no número mais perto. No toque o próprio aparelho já faz isso (a rolagem nativa), agora sem a parada
       obrigatória em cada número (scroll-snap-stop). */
    let arrasto: { y: number; topo: number; ultY: number; ultT: number; v: number; mexeu: boolean; id: number } | null =
      null;
    let inercia = 0;
    let semClique = false;
    const parar = () => {
      cancelAnimationFrame(inercia);
      inercia = 0;
    };
    const encaixar = () => {
      const i = Math.max(0, Math.min(c.celulas.length - 1, Math.round(c.lista.scrollTop / passo(c))));
      if (c.valores[i] !== c.pegar()) {
        c.por(c.valores[i]!);
        aoMudar();
      }
      levarAoMeio(c, i, true);
      setTimeout(() => {
        c.lista.style.scrollSnapType = "";
        c.lista.classList.remove("arrastando");
      }, 480);
    };
    c.lista.addEventListener("pointerdown", (e) => {
      if (e.pointerType === "touch" || e.button !== 0) return;
      parar();
      arrasto = {
        y: e.clientY,
        topo: c.lista.scrollTop,
        ultY: e.clientY,
        ultT: performance.now(),
        v: 0,
        mexeu: false,
        id: e.pointerId,
      };
    });
    c.lista.addEventListener("pointermove", (e) => {
      if (!arrasto || e.pointerId !== arrasto.id) return;
      const dy = e.clientY - arrasto.y;
      if (!arrasto.mexeu) {
        if (Math.abs(dy) < 4) return;
        arrasto.mexeu = true;
        try {
          c.lista.setPointerCapture(e.pointerId);
        } catch {
          /* sem captura, o arrasto segue só dentro da coluna */
        }
        c.lista.style.scrollSnapType = "none";
        c.lista.classList.add("arrastando");
      }
      const agora = performance.now();
      const dt = Math.max(1, agora - arrasto.ultT);
      arrasto.v = 0.6 * arrasto.v + 0.4 * (((arrasto.ultY - e.clientY) * GANHO) / dt);
      arrasto.ultY = e.clientY;
      arrasto.ultT = agora;
      c.lista.scrollTop = arrasto.topo - dy * GANHO;
    });
    const soltar = (e: PointerEvent) => {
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
        const topo = c.lista.scrollTop;
        c.lista.scrollTop = topo + v * dt;
        v *= Math.exp(-dt / 325);
        if (Math.abs(v) < 0.03 || c.lista.scrollTop === topo) {
          inercia = 0;
          encaixar();
          return;
        }
        inercia = requestAnimationFrame(passoDaInercia);
      };
      inercia = requestAnimationFrame(passoDaInercia);
    };
    c.lista.addEventListener("pointerup", soltar);
    c.lista.addEventListener("pointercancel", soltar);
    c.lista.addEventListener(
      "click",
      (e) => {
        if (semClique) {
          e.stopPropagation();
          e.preventDefault();
        }
      },
      true,
    );
    c.lista.addEventListener("wheel", parar, { passive: true });
  });
  return { cabecalho, rodas, posicionar, marcar };
}
/**
 * Campo de hora (24/11/2026, Washington): o MESMO desenho do campo de aniversário (dia e mês). Um campo com a máscara HH:MM para digitar e o botão
 * redondo do relógio; tocar no campo ou no botão abre um painel flutuante (flutuante) com DUAS COLUNAS em forma de ROLETA, as 24 horas e os 60 minutos, em células de
 * cantos arredondados. UMA faixa cheia na cor do menu, contínua, atravessa as duas colunas e fica PARADA no meio; os números rolam por baixo dela (uma cópia em branco anda
 * junto, sem trocar a cor de célula nenhuma, então não pisca); rolar ou arrastar qualquer coluna encaixa um número na faixa e o campo atualiza na hora
 * (a hora que estava vazia vira 00, como o minuto). Tocar numa hora a leva ao meio; tocar num minuto leva, escolhe e fecha; setas para cima e para baixo mudam o valor; Esc fecha.
 * Qualquer minuto se escolhe na coluna ou se digita no campo. Devolve { caixa, painel, input }: quem usa põe a caixa na tela e o painel ao lado dela.
 * input.value é "HH:MM" (ou vazio); hora incompleta ou fora de 00:00 a 23:59 deixa o campo inválido (setCustomValidity).
 */
export function campoHora({
  valor = "",
  rotulo = "Hora",
  horas = 24,
  maximo = "",
  aoFechar = null,
}: { valor?: string; rotulo?: string; horas?: number; maximo?: string; aoFechar?: (() => void) | null } = {}) {
  // horas/maximo: o mesmo campo serve para DURAÇÃO (ex.: carga da semana de 00:00 a 44:00, horas = 45, maximo = '44:00'); aí não há "Agora".
  const duracao = horas !== 24 || Boolean(maximo);
  const valida = (t: string) => /^\d\d:[0-5]\d$/.test(t) && Number(t.slice(0, 2)) < horas && (!maximo || t <= maximo);
  const pad = (n: number) => String(n).padStart(2, "0");
  let hora = "";
  let minuto = "";
  if (valida(valor)) {
    hora = valor.slice(0, 2);
    minuto = valor.slice(3);
  }
  const input = entrada("text", hora ? hora + ":" + minuto : "", {
    inputMode: "numeric",
    placeholder: "HH:MM",
    maxLength: 5,
    autocomplete: "off",
  });
  input.setAttribute("aria-label", rotulo);
  input.dataset["textoLivre"] = "1";
  const botao = el("button", "shortcut-circle compras-redondo");
  botao.type = "button";
  botao.title = "Escolher a hora";
  botao.setAttribute("aria-label", rotulo + ": escolher a hora");
  botao.innerHTML =
    '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>';
  const caixa = el("div", "compras-aniv-campo compras-hora-campo");
  caixa.append(input, botao);
  const painel = el("div", "compras-escolha-painel compras-aniv-painel compras-hora-painel");
  painel.setAttribute("role", "dialog");
  painel.setAttribute("aria-label", rotulo + ": hora e minuto");
  const valores = (n: number) => Array.from({ length: n }, (_, k) => pad(k));
  const roleta = roletaDeColunas(
    [
      {
        titulo: "Hora",
        valores: valores(horas),
        nome: (v) => "Hora " + v,
        pegar: () => hora,
        por: (v) => {
          hora = v;
          if (!minuto) minuto = "00";
        },
      },
      {
        titulo: "Minuto",
        valores: valores(60),
        nome: (v) => "Minuto " + v,
        pegar: () => minuto,
        por: (v) => {
          minuto = v;
          if (!hora) hora = "00";
        },
        aoTocar: () => {
          if (hora) {
            fechar();
            return true;
          }
          return false;
        },
      },
    ],
    { aoMudar: () => marcar(), aoEnter: () => fechar() },
  );
  const digitar = digitarNoPainel(input, {
    rotulo,
    placeholder: "HH:MM",
    maxLength: 5,
    completo: () => valida(input.value),
    aoEnter: () => fechar(),
  });
  painel.append(digitar.no, roleta.cabecalho, roleta.rodas);
  // Barra de baixo no padrão da folha da data (Rodrigo, 19/12/2026): ✕ e Limpar à esquerda, Agora e ✓ à direita, redondos de 36.
  const pe = el("div", "compras-data-pe");
  const abrirPainel = flutuante(caixa, painel, {
    rodape: pe,
    cabecalhoCentro: digitar.no,
    aoAbrir: () => digitar.focar(),
    aoFechar,
  });
  const validar = () =>
    input.setCustomValidity(
      !input.value || valida(input.value)
        ? ""
        : "Informe no formato HH:MM, de 00:00 a " + (maximo || pad(horas - 1) + ":59") + ".",
    );
  function marcar(escreve = true) {
    // Na duração com máximo (ex.: 44:00), a roleta não passa do máximo.
    if (escreve && maximo && hora && minuto && hora + ":" + minuto > maximo) {
      hora = maximo.slice(0, 2);
      minuto = maximo.slice(3);
    }
    if (escreve) input.value = hora && minuto ? hora + ":" + minuto : "";
    validar();
    roleta.marcar();
    digitar.sincronizar(escreve);
  }
  const posicionar = () => roleta.posicionar();
  const abrir = (sim: boolean) => {
    abrirPainel(sim);
    if (sim) posicionar();
  };
  function fechar() {
    abrir(false);
    input.focus();
    input.dispatchEvent(new Event("change", { bubbles: true }));
  }
  // Limpar esvazia o campo e Agora põe a hora e o minuto de agora (os mesmos desenhos da folha da data: a borracha; o relógio no lugar do calendário).
  pe.append(
    botaoDaFolha("limpar", "Limpar", DESENHO_LIMPAR, () => {
      hora = "";
      minuto = "";
      marcar();
      posicionar();
      fechar();
    }),
  );
  if (!duracao)
    pe.append(
      botaoDaFolha("agora", "Agora", '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>', () => {
        const n = new Date();
        hora = pad(n.getHours());
        minuto = pad(n.getMinutes());
        marcar();
        posicionar();
        fechar();
      }),
    );
  painel.append(pe);
  input.addEventListener("input", () => {
    const d = input.value.replace(/\D/g, "").slice(0, 4);
    input.value = d.length > 2 ? d.slice(0, 2) + ":" + d.slice(2) : d;
    hora = d.length >= 2 ? d.slice(0, 2) : "";
    minuto = d.length === 4 ? d.slice(2) : "";
    marcar(false);
    if (!painel.hidden) posicionar();
  });
  input.addEventListener("click", () => abrir(true));
  input.addEventListener("keydown", (e) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      abrir(true);
    }
  });
  botao.addEventListener("click", () => abrir(painel.hidden));
  marcar();
  return { caixa, painel, input };
}
/**
 * Dois modelos de escolher data na folha (Rodrigo, 10/12/2026): tocar na grade (ícone do calendário com o "certo") ou arrastar a roleta (ícone
 * da faixa com as setas). A última escolha vale para as outras datas que abrirem na folha e fica guardada NESTE aparelho (Rodrigo, 10/12/2026:
 * preferência de uso, não dado da empresa), em localStorage['cicluz-preferencia-modo-data-v1'] = 'grade' | 'roleta'. Não entra na
 * sincronização; sem a chave (ou com valor estranho) vale a grade.
 */
const CHAVE_MODO_DATA = "cicluz-preferencia-modo-data-v1";
type ModoData = "grade" | "roleta";
export let modoData: ModoData = ((): ModoData => {
  try {
    return localStorage.getItem(CHAVE_MODO_DATA) === "roleta" ? "roleta" : "grade";
  } catch {
    return "grade";
  }
})();
const guardarModoData = () => {
  try {
    localStorage.setItem(CHAVE_MODO_DATA, modoData);
  } catch {
    /* aparelho sem espaço ou bloqueado: vale só nesta sessão */
  }
};
const ICONE_MODO = {
  grade:
    '<rect x="3" y="5" width="18" height="16" rx="2.5"/><path d="M3 10h18M8 3v4M16 3v4"/><path d="m10 15 1.5 1.5 3-3"/>',
  roleta: '<rect x="4" y="9.5" width="16" height="5" rx="2.5"/><path d="m9 6 3-3 3 3M9 18l3 3 3-3"/>', // a pílula com uma setinha para cima e uma para baixo (Rodrigo, 19/12/2026)
};
export function botoesModoData(aoTrocar: (modo: string) => void) {
  const grupo = el("div", "compras-folha-modos");
  grupo.setAttribute("role", "group");
  grupo.setAttribute("aria-label", "Modelo de escolher a data");
  const botoes = (
    [
      ["grade", "Tocar na grade"],
      ["roleta", "Arrastar a roleta"],
    ] as const
  ).map(([m, rotulo]) => {
    const b = el("button", "compras-folha-modo");
    b.type = "button";
    b.title = rotulo;
    b.setAttribute("aria-label", rotulo);
    b.innerHTML = svg(ICONE_MODO[m]);
    b.onclick = () => {
      modoData = modoData === m ? (m === "grade" ? "roleta" : "grade") : m;
      guardarModoData();
      pintar();
      aoTrocar(modoData);
      const cx = b.closest<HTMLElement>(".compras-folha-caixa");
      if (cx) requestAnimationFrame(() => alturaDaFolha(cx));
    };
    b.dataset["modo"] = m;
    return b;
  });
  const pintar = () => botoes.forEach((b) => b.setAttribute("aria-pressed", String(b.dataset["modo"] === modoData)));
  grupo.append(...botoes);
  pintar();
  return Object.assign(grupo, { pintar });
}
/**
 * Roleta de UM número inteiro (26/11/2026, Rodrigo: dias do tempo de aceite): o mesmo painel do campo de hora, com uma coluna só.
 * Tocar no campo abre a lista; ela rola e encaixa, o número do MEIO (na faixa cheia) é o escolhido; também vale digitar, as setas e tocar num número.
 * Devolve { input, painel, valor(), definir(n) }: o input dispara "input" e "change" quando o número muda; o chamador põe o painel na tela.
 */
export function roletaNumero({
  rotulo = "Número",
  titulo = rotulo,
  min = 1,
  max = 365,
  valor = "",
}: { rotulo?: string; titulo?: string; min?: number; max?: number; valor?: string | number } = {}) {
  const total = max - min + 1;
  let atual: number | null = Number(valor) >= min && Number(valor) <= max ? Number(valor) : null;
  const input = entrada("text", atual === null ? "" : String(atual), {
    inputMode: "numeric",
    maxLength: String(max).length,
    autocomplete: "off",
  });
  input.setAttribute("aria-label", rotulo);
  const painel = el("div", "compras-escolha-painel compras-aniv-painel compras-hora-painel compras-roleta-uma");
  painel.setAttribute("role", "dialog");
  painel.setAttribute("aria-label", rotulo + ": escolher");
  const lista = el("div", "compras-grade-escolha compras-hora-lista");
  lista.tabIndex = 0;
  lista.setAttribute("role", "group");
  lista.setAttribute("aria-label", titulo + " (use as setas para cima e para baixo)");
  const celulas = Array.from({ length: total }, (_, i) => {
    const b = el("button", "compras-grade-celula", String(min + i));
    b.type = "button";
    b.tabIndex = -1;
    b.setAttribute("aria-label", rotulo + " " + (min + i));
    return b;
  });
  lista.append(...celulas);
  const itens = el("div", "compras-hora-faixa-itens");
  itens.append(...Array.from({ length: total }, (_, i) => el("span", null, String(min + i))));
  const janela = el("div", "compras-hora-janela");
  janela.append(itens);
  const faixa = el("div", "compras-hora-faixa");
  faixa.setAttribute("aria-hidden", "true");
  faixa.append(janela);
  const rodas = el("div", "compras-hora-rodas");
  rodas.append(lista, faixa);
  const cabecalho = el("div", "compras-hora-cabecalho");
  cabecalho.append(el("span", "compras-rotulo", titulo));
  painel.append(cabecalho, rodas);
  const abrirPainel = flutuante(input, painel);
  let ignoraAte = 0;
  const passo = () => celulas[1]!.offsetTop - celulas[0]!.offsetTop || 42;
  const sincronizar = () => {
    itens.style.transform = "translateY(" + -lista.scrollTop + "px)";
  };
  // Com o painel fechado não há o que rolar (a lista está escondida); distâncias longas vão direto, sem animação, para a rolagem não "escolher" números pelo caminho.
  const levarAoMeio = (i: number, suave: boolean) => {
    if (painel.hidden) return;
    const longe = Math.abs(i * passo() - lista.scrollTop) > passo() * 12;
    const anima = suave && !longe;
    ignoraAte = Date.now() + (anima ? 450 : 150);
    lista.scrollTo({ top: i * passo(), behavior: anima ? "smooth" : "auto" });
    if (!anima) sincronizar();
  };
  const posicionar = () => levarAoMeio(atual === null ? 0 : atual - min, false);
  const avisar = () => {
    input.dispatchEvent(new Event("input"));
    input.dispatchEvent(new Event("change", { bubbles: true }));
  };
  function definir(n: number | string, { escreve = true, rolar = true } = {}) {
    const v = Math.min(max, Math.max(min, Math.round(Number(n))));
    if (!Number.isFinite(v)) return;
    atual = v;
    if (escreve) input.value = String(v);
    if (rolar) levarAoMeio(v - min, true);
  }
  const abrir = (sim: boolean) => {
    abrirPainel(sim);
    if (sim) {
      if (atual === null) definir(min, { rolar: false });
      posicionar();
    }
  };
  function fechar() {
    abrir(false);
    input.focus();
  }
  const pe = el("div", "compras-data-pe");
  const ok = el("button", "compras-chip", "Fechar");
  ok.type = "button";
  ok.onclick = fechar;
  pe.append(ok);
  painel.append(pe);
  let quadro = 0;
  lista.addEventListener("scroll", () => {
    sincronizar();
    if (painel.hidden || Date.now() < ignoraAte) return;
    cancelAnimationFrame(quadro);
    quadro = requestAnimationFrame(() => {
      const i = Math.max(0, Math.min(total - 1, Math.round(lista.scrollTop / passo())));
      if (min + i !== atual) {
        atual = min + i;
        input.value = String(atual);
        avisar();
      }
    });
  });
  celulas.forEach((b, i) => {
    b.onclick = () => {
      definir(min + i, { rolar: false });
      avisar();
      fechar();
    };
  });
  lista.addEventListener("keydown", (e) => {
    if (e.key === "Enter") {
      e.preventDefault();
      fechar();
      return;
    }
    const d = e.key === "ArrowDown" ? 1 : e.key === "ArrowUp" ? -1 : 0;
    if (!d) return;
    e.preventDefault();
    definir((atual === null ? min - d : atual) + d);
    avisar();
  });
  input.addEventListener("input", (e) => {
    if (!e.isTrusted) return;
    input.value = input.value.replace(/\D/g, "").slice(0, String(max).length);
    atual = input.value && Number(input.value) >= min && Number(input.value) <= max ? Number(input.value) : null;
    if (!painel.hidden && atual !== null) posicionar();
  });
  input.addEventListener("click", () => abrir(true));
  input.addEventListener("keydown", (e) => {
    if (e.key === "ArrowDown" && painel.hidden) {
      e.preventDefault();
      abrir(true);
    }
  });
  return {
    input,
    painel,
    valor: () => atual,
    definir: (n: number | string) => {
      definir(n);
      avisar();
    },
  };
}
