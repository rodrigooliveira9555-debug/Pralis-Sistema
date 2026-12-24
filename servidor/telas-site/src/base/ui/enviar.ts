// Enviar por WhatsApp, e-mail ou SMS: mensagem, áudio e prazo de resposta. Era parte de dist/compras/ui.js; migração para TypeScript, 23/12/2026, mesmo código.
import { campoData } from "./campo-data.ts";
import { site } from "../compras/site.ts";
import { type AoFazer, type Conteudo, ICONES, el, svg } from "./basico.ts";
import { campo, campoEmBarra, seletor } from "./campos.ts";
import { DESENHOS_OPCAO } from "./barras.ts";
import { type OpcoesDaFolha, cabecalhoFolha, flutuante, focarNaFolha } from "./folha.ts";
import { iconarLinhas, novoIconeDoCampo } from "./icones-do-campo.ts";
import { botaoTitulo } from "./listas.ts";
import { rotuloNoCampo } from "./padrao-cadastro.ts";
import { campoHora } from "./roletas.ts";

export type Audio = { blob: Blob; segundos: number };
/**
 * Botão retangular "Enviar" (aviãozinho) do cabeçalho de uma lista e o painel que ele abre — padrão único (18/11/2026,
 * Rodrigo), usado por Fornecedores, Clientes e Patrimônios: uma coluna branca estreita com a seta de fechar e as bolinhas
 * dos canais (WhatsApp, e-mail, SMS) e, ao lado, os campos do envio. O painel fica por cima da tela, preso ao botão.
 * dica: texto do botão para o leitor de tela; campos: nós antes do "Tipo de envio"; depois: nós depois dele;
 * aoCanal(id): chamado quando a pessoa toca num canal.
 */
const CANAIS_ENVIO: [canal: string, nome: string][] = [
  ["whatsapp", "WhatsApp"],
  ["email", "E-mail"],
  ["sms", "SMS"],
];
/* Prazo de resposta do Enviar (o mesmo em Fornecedores, Clientes e Patrimônios). O prazo padrão é preferência deste aparelho
   (não é dado de cadastro): vem com o último prazo em dias úteis escolhido (3 enquanto ninguém trocar); "data e hora" vale só
   para aquele envio. A chave é a que Fornecedores já usava, para a preferência gravada continuar valendo. */
const PRAZOS_RESPOSTA: [string, string][] = [
  ["1", "1 dia útil"],
  ["3", "3 dias úteis"],
  ["5", "5 dias úteis"],
  ["7", "7 dias úteis"],
  ["data", "Escolher data e hora"],
];
const CHAVE_PRAZO_RESPOSTA = "cicluz-fornecedores-prazo-convite";
/** Mensagem do Enviar: vem escrita e pode ser ajustada antes de enviar. Devolve { campo, texto() } (texto vazio volta ao padrão). */
const MENSAGEM_ENVIO =
  "Olá! Segue o link para preenchimento do seu cadastro. Por favor, confira as informações antes de enviar.";
/**
 * Mensagem do Enviar com três jeitos (Rodrigo, 13/12/2026): digitar no quadro; "Ditar texto" (a fala vira texto no quadro, pelo
 * reconhecimento de voz do próprio navegador, que manda a voz ao Google ou à Apple); "Gravar áudio" (vai junto, pela tela de compartilhar
 * do aparelho: compartilharComAudio). Devolve { campos: [linha, botões], texto(), audio() → { blob, segundos } | null }.
 */
/** O ditado do navegador (a biblioteca de tipos não traz). */
type Reconhecedor = new () => {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult(e: { resultIndex: number; results: Iterable<{ isFinal: boolean; 0: { transcript: string } }> }): void;
  onerror(e: { error: string }): void;
  onend(): void;
  start(): void;
  stop(): void;
};
/** O gravador do site (audio-nota.js). */
type Gravador = {
  suporta: boolean;
  gravando(): boolean;
  iniciar(): Promise<unknown>;
  parar(): Promise<Audio | null>;
  segundos(): number;
};
export function mensagemEnvio(padrao = MENSAGEM_ENVIO) {
  const caixa = el("textarea");
  caixa.rows = 4;
  caixa.maxLength = 400;
  caixa.value = padrao;
  caixa.setAttribute("aria-label", "Mensagem");
  caixa.dataset["textoLivre"] = "1"; // texto como foi escrito: sem trocar para maiúscula a primeira letra de cada palavra
  const linha = campo("Mensagem", caixa);
  const aviso = el("small", "profiles-note compras-mensagem-aviso");
  aviso.setAttribute("role", "status");
  const acoes = el("div", "compras-mensagem-acoes");
  const pilula = (rotulo: string, desenho: string, acao: AoFazer) => {
    const b = el("button", "btn acao-com-circulo compras-mensagem-botao");
    b.type = "button";
    const nome = el("span", "acao-texto", rotulo);
    b.append(nome);
    b.insertAdjacentHTML(
      "beforeend",
      '<svg class="footer-action-icon" viewBox="0 0 24 24" aria-hidden="true">' + desenho + "</svg>",
    );
    b.onclick = (e) => {
      e.preventDefault();
      acao();
    };
    return Object.assign(b, {
      nome: (x: string) => {
        nome.textContent = x;
      },
    });
  };
  const MIC = '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/>';
  const ONDA = '<path d="M3 10v4M7.5 6v12M12 3v18M16.5 7v10M21 10v4"/>'; // as barrinhas altas e baixas do som: Gravar áudio (Rodrigo, 20/12/2026; o Ditar texto ficou com o microfone)
  const PARAR = '<rect x="7" y="7" width="10" height="10" rx="2"/>';
  // Ditar: cada trecho reconhecido entra no fim do texto.
  const w = window as unknown as { SpeechRecognition?: Reconhecedor; webkitSpeechRecognition?: Reconhecedor };
  const Reconhecer = w.SpeechRecognition || w.webkitSpeechRecognition;
  let ditado: InstanceType<Reconhecedor> | null = null;
  const bDitar = pilula("Ditar texto", MIC, () => {
    if (ditado) {
      ditado.stop();
      return;
    }
    if (!Reconhecer) {
      aviso.textContent = "Este navegador não transforma voz em texto. Use o Chrome ou o Safari, ou digite.";
      return;
    }
    const r = new Reconhecer();
    r.lang = "pt-BR";
    r.continuous = true;
    r.interimResults = false;
    r.onresult = (e) => {
      for (const trecho of [...e.results].slice(e.resultIndex))
        if (trecho.isFinal) {
          caixa.value = (caixa.value.trimEnd() + " " + trecho[0].transcript.trim()).trim().slice(0, caixa.maxLength);
          caixa.dispatchEvent(new Event("input", { bubbles: true }));
        }
    };
    r.onerror = (e) => {
      aviso.textContent =
        e.error === "not-allowed"
          ? "Sem permissão para o microfone. Libere no navegador ou digite."
          : "O ditado parou. Toque de novo para continuar.";
    };
    r.onend = () => {
      ditado = null;
      bDitar.nome("Ditar texto");
      bDitar.classList.remove("gravando");
    };
    try {
      r.start();
      ditado = r;
      bDitar.nome("Parar ditado");
      bDitar.classList.add("gravando");
      aviso.textContent = "Fale: o texto entra no fim da mensagem.";
    } catch {
      aviso.textContent = "Não foi possível começar o ditado.";
    }
  });
  // Gravar: o áudio fica só na tela até o envio (não é guardado).
  const G = (site()["CicluzAudioNota"] as { gravador?(): Gravador } | undefined)?.gravador?.() || null;
  let audio: Audio | null = null;
  let relogio: ReturnType<typeof setInterval> | undefined;
  let tocador: HTMLAudioElement | null = null;
  const tempo = (n: number) => Math.floor(n / 60) + ":" + String(n % 60).padStart(2, "0");
  const pronto = el("div", "compras-mensagem-audio");
  pronto.hidden = true;
  const bOuvir = el("button", "compras-mensagem-audio-botao");
  bOuvir.type = "button";
  bOuvir.setAttribute("aria-label", "Ouvir o áudio");
  const PLAY = '<path d="M8 5v14l11-7z"/>';
  bOuvir.innerHTML = svg(PLAY);
  const nomeAudio = el("span", "compras-mensagem-audio-nome");
  const bTirar = el("button", "compras-mensagem-audio-botao");
  bTirar.type = "button";
  bTirar.setAttribute("aria-label", "Tirar o áudio");
  bTirar.innerHTML = svg('<path d="M6 6l12 12M18 6 6 18"/>');
  pronto.append(bOuvir, nomeAudio, bTirar);
  const pararTocar = () => {
    if (tocador) {
      tocador.pause();
      URL.revokeObjectURL(tocador.src);
      tocador = null;
    }
    bOuvir.innerHTML = svg(PLAY);
    bOuvir.setAttribute("aria-label", "Ouvir o áudio");
  };
  bOuvir.onclick = (e) => {
    e.preventDefault();
    if (!audio) return;
    if (tocador) {
      pararTocar();
      return;
    }
    tocador = new window.Audio(URL.createObjectURL(audio.blob));
    tocador.onended = pararTocar;
    tocador.play().catch(pararTocar);
    bOuvir.innerHTML = svg(PARAR);
    bOuvir.setAttribute("aria-label", "Parar");
  };
  bTirar.onclick = (e) => {
    e.preventDefault();
    pararTocar();
    audio = null;
    pronto.hidden = true;
    aviso.textContent = "Áudio tirado.";
  };
  const bGravar = pilula("Gravar áudio", ONDA, async () => {
    if (G && G.gravando()) {
      clearInterval(relogio);
      const r = await G.parar();
      bGravar.nome("Gravar áudio");
      bGravar.classList.remove("gravando");
      if (!r) return;
      pararTocar();
      audio = r;
      nomeAudio.textContent = "Áudio " + tempo(r.segundos);
      pronto.hidden = false;
      aviso.textContent =
        "O áudio vai junto: no celular, ao enviar, abre a tela de compartilhar para você escolher o contato.";
      return;
    }
    if (!G || !G.suporta) {
      aviso.textContent = "Gravação de áudio indisponível neste navegador.";
      return;
    }
    try {
      await G.iniciar();
    } catch {
      aviso.textContent = "Não foi possível acessar o microfone. Verifique a permissão do navegador.";
      return;
    }
    bGravar.classList.add("gravando");
    bGravar.nome("Parar " + tempo(0));
    aviso.textContent = "Gravando… toque de novo para parar.";
    relogio = setInterval(() => bGravar.nome("Parar " + tempo(G.segundos())), 500);
  });
  acoes.append(bDitar, bGravar);
  // Logo abaixo da linha da mensagem, dentro do mesmo quadro (a linha da mensagem tem montagem própria e não recebe mais peças).
  const extras = el("div", "compras-mensagem-extras");
  extras.append(acoes, pronto, aviso);
  return { campos: [linha, extras], texto: () => caixa.value.trim() || padrao, audio: () => audio };
}
/**
 * Envio com áudio (Rodrigo, 13/12/2026: "compartilhar do celular"): o link do WhatsApp, do e-mail e do SMS só leva texto, então o áudio vai
 * pela tela de compartilhar do aparelho, com o texto junto (o contato é escolhido lá). Devolve 'compartilhado' | 'cancelado' |
 * 'precisa-toque' (o aparelho pediu um toque novo: quem chamou mostra o botão "Compartilhar com o áudio") | 'baixado' (computador, que não
 * compartilha arquivo: o áudio é baixado para anexar à mão). abrirCanal(): no computador, abre o canal com o texto ANTES de baixar (baixar
 * gasta a liberação do toque e o navegador barraria a janela do canal).
 */
export async function compartilharComAudio(texto: string, audio: Audio, abrirCanal = () => {}) {
  const tipo = audio.blob.type || "audio/webm";
  const arq = new File(
    [audio.blob],
    "mensagem-de-audio." + (/mp4|m4a|aac/.test(tipo) ? "m4a" : /ogg/.test(tipo) ? "ogg" : "webm"),
    { type: tipo },
  );
  if (navigator.canShare && navigator.share && navigator.canShare({ files: [arq] })) {
    try {
      await navigator.share({ files: [arq], text: texto });
      return "compartilhado";
    } catch (e) {
      return (e as Error | null)?.name === "AbortError" ? "cancelado" : "precisa-toque";
    }
  }
  abrirCanal();
  const a = el("a");
  a.href = URL.createObjectURL(arq);
  a.download = arq.name;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  return "baixado";
}
/** Campos do prazo. Devolve { campos, ler(), frase() }: ler() dá { tipo, dias } ou { tipo, data, hora }; frase() é o prazo por extenso, para a mensagem. */
export function prazoResposta() {
  let padrao = "3";
  try {
    const v = localStorage.getItem(CHAVE_PRAZO_RESPOSTA);
    if (v && PRAZOS_RESPOSTA.some(([id]) => id === v && id !== "data")) padrao = v;
  } catch {
    /* sem preferência salva */
  }
  const prazo = seletor(PRAZOS_RESPOSTA, padrao);
  // Data e hora com as peças do sistema (campoData e campoHora: DD/MM/AA e HH:MM, com o calendário e a roleta), como nos cadastros (Rodrigo, 10/12/2026).
  const linhaDe = (rotulo: string, d: { caixa: HTMLElement; painel: HTMLElement }, classe: string) => {
    const no = el("div", "compras-campo " + classe);
    no.append(novoIconeDoCampo(rotulo), el("span", "compras-rotulo", rotulo), d.caixa, d.painel);
    return no;
  };
  const data = campoData({ rotulo: "Responder até (data)" });
  const hora = campoHora({ rotulo: "Hora" });
  const dataCampo = linhaDe("Responder até (data)", data, "compras-aniv");
  const horaCampo = linhaDe("Hora", hora, "compras-hora-linha");
  const pintar = () => {
    const livre = prazo.value === "data";
    dataCampo.style.display = livre ? "" : "none";
    horaCampo.style.display = livre ? "" : "none";
  };
  prazo.onchange = () => {
    pintar();
    if (prazo.value !== "data") {
      try {
        localStorage.setItem(CHAVE_PRAZO_RESPOSTA, prazo.value);
      } catch {
        /* vale só nesta visita */
      }
    }
  };
  pintar();
  const ler = () =>
    prazo.value === "data"
      ? { tipo: "data", data: data.valor(), hora: hora.input.value }
      : { tipo: "dias-uteis", dias: Number(prazo.value) };
  const frase = () => {
    if (prazo.value !== "data") return "Prazo para resposta: " + prazo.selectedOptions[0]!.textContent + ".";
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(data.valor() || "");
    const dia = m ? m[3] + "/" + m[2] + "/" + m[1] : "";
    return dia ? "Prazo para resposta: até " + dia + (hora.input.value ? " às " + hora.input.value : "") + "." : "";
  };
  // Prazo em barra (Rodrigo, 13/12/2026): os nomes curtos cabem até no celular; o "dias úteis" vai no nome da linha.
  return {
    campos: [
      campoEmBarra(
        "Prazo de resposta (dias úteis)",
        prazo,
        {
          1: "1 dia",
          3: "3 dias",
          5: "5 dias",
          7: "7 dias",
          data: "Data e hora",
        },
        {
          1: DESENHOS_OPCAO["ampulheta"],
          3: DESENHOS_OPCAO["ampulheta"],
          5: DESENHOS_OPCAO["ampulheta"],
          7: DESENHOS_OPCAO["ampulheta"],
          data: DESENHOS_OPCAO["calendarioHora"],
        },
      ),
      dataCampo,
      horaCampo,
    ],
    ler,
    frase,
  };
}
type OpcoesDoEnviar = {
  dica: string;
  campos?: Conteudo[];
  depois?: Conteudo[];
  aoCanal(canal: string): unknown;
  emFolhas?: boolean;
};
function enviarEmFolhas({ dica, campos = [], depois = [], aoCanal }: OpcoesDoEnviar) {
  const caixa = el("span", "compras-enviar");
  let canal = "";
  const nomeDoCanal = (id: string) => (CANAIS_ENVIO.find((c) => c[0] === id) || [])[1] || "";
  const montarFolha = (titulo: string, opcoes: OpcoesDaFolha, corpo: HTMLElement, aoSair: () => void) => {
    const f = el("div", "compras-folha compras-enviar-folha");
    f.hidden = true;
    const cx = el("div", "compras-folha-caixa");
    cx.setAttribute("role", "dialog");
    cx.setAttribute("aria-modal", "true");
    cx.setAttribute("aria-label", titulo);
    const cab = cabecalhoFolha(titulo, opcoes);
    cx.append(cab, corpo);
    f.append(cx);
    f.addEventListener("pointerdown", (e) => {
      if (e.target === f) {
        e.preventDefault();
        aoSair();
      }
    });
    f.addEventListener("keydown", (e) => {
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        aoSair();
      }
    });
    return Object.assign(f, { titulo: cab.querySelector<HTMLElement>(".compras-folha-titulo")! });
  };
  const itens = el("div", "compras-enviar-canais-folha");
  itens.setAttribute("role", "group");
  itens.setAttribute("aria-label", "Tipo de envio");
  // As outras informações no padrão das linhas do cadastro (ícone, nome dentro do quadro, data e hora nas folhas), sem a faixa colorida à esquerda.
  const detalhes = el("div", "compras-form compras-enviar-detalhes");
  const quadro = el("fieldset", "compras-fieldset compras-sem-faixa");
  quadro.append(el("legend", null, "Informações do envio"), ...campos);
  detalhes.append(quadro, ...depois);
  iconarLinhas(quadro);
  rotuloNoCampo(detalhes);
  const fecharTudo = () => {
    canais.hidden = true;
    outras.hidden = true;
    b.focus();
  };
  // Tipo de envio em botões (Rodrigo, 13/12/2026): no largo, o botão do Novo Cliente (círculo cinza à esquerda e o nome); no estreito, só o
  // círculo com o nome embaixo. Tocar já escolhe e abre a segunda folha (sem o check).
  const pintarCanais = () =>
    itens.replaceChildren(
      ...CANAIS_ENVIO.map(([id, nome]) => {
        const x = el("button", "btn acao-com-circulo compras-enviar-canal", nome);
        x.type = "button";
        x.setAttribute("aria-pressed", String(canal === id));
        x.insertAdjacentHTML(
          "beforeend",
          '<svg class="footer-action-icon" viewBox="0 0 24 24" aria-hidden="true">' + ICONES[id] + "</svg>",
        );
        x.onclick = () => {
          canal = id;
          pintarCanais();
          abrirOutras();
        };
        return x;
      }),
    );
  const abrirOutras = () => {
    if (!canal) return;
    outras.titulo.textContent = "Enviar por " + nomeDoCanal(canal);
    outras.querySelector(".compras-folha-caixa")!.setAttribute("aria-label", "Enviar por " + nomeDoCanal(canal));
    outras.hidden = false;
    focarNaFolha(
      [...detalhes.querySelectorAll<HTMLInputElement>("[aria-checked=true], select, input, textarea")].find(
        (x) => x.getClientRects().length && !x.disabled,
      ) || outras.querySelector<HTMLElement>(".compras-folha-botao"),
    ); /* o primeiro visível: o seletor da barra fica escondido */
  };
  const canais = montarFolha(dica, { aoFechar: fecharTudo }, itens, fecharTudo);
  const voltar = () => {
    outras.hidden = true;
    (itens.querySelector<HTMLElement>("[aria-pressed=true]") || (itens.firstChild as HTMLElement)).focus();
  };
  const outras = montarFolha(
    "Enviar",
    {
      aoFechar: voltar,
      aoConfirmar: () => {
        aoCanal(canal);
        fecharTudo();
      },
    },
    detalhes,
    voltar,
  );
  const b = botaoTitulo(
    "Enviar",
    dica,
    () => {
      canal = "";
      pintarCanais();
      outras.hidden = true;
      canais.hidden = false;
      focarNaFolha(itens.firstChild as HTMLElement);
    },
    ICONES["send"],
  );
  caixa.append(b, canais, outras);
  return caixa;
}
export function botaoEnviar({ dica, campos = [], depois = [], aoCanal, emFolhas = false }: OpcoesDoEnviar) {
  if (emFolhas) return enviarEmFolhas({ dica, campos, depois, aoCanal });
  const caixa = el("span", "compras-enviar");
  const painel = el("div", "compras-enviar-painel");
  painel.setAttribute("role", "dialog");
  painel.setAttribute("aria-label", dica);
  const b = botaoTitulo("Enviar", dica, () => abrir(painel.hidden), ICONES["send"]);
  const bolinha = (rotulo: string, desenho: string | undefined, acao: AoFazer, classe = "") => {
    const x = el("button", "shortcut-circle compras-redondo " + classe);
    x.type = "button";
    x.title = rotulo;
    x.setAttribute("aria-label", rotulo);
    x.innerHTML = svg(desenho);
    x.onclick = acao;
    return x;
  };
  const canais = el("div", "compras-enviar-canais");
  canais.setAttribute("role", "group");
  canais.setAttribute("aria-label", "Tipo de envio");
  const fechar = bolinha(
    "Fechar",
    ICONES["voltar"],
    () => {
      abrir(false);
      b.focus();
    },
    "compras-enviar-fechar",
  );
  canais.append(
    fechar,
    ...CANAIS_ENVIO.map(([id, nomeCanal]) => bolinha("Enviar por " + nomeCanal, ICONES[id], () => aoCanal(id))),
  );
  const lado = el("div", "compras-enviar-prazo");
  const tipo = el("div", "compras-campo");
  tipo.append(
    el("span", "compras-rotulo", "Tipo de envio"),
    el("small", "profiles-note", "Toque em WhatsApp, e-mail ou SMS, nos ícones ao lado."),
  );
  lado.append(...campos, tipo, ...depois);
  painel.append(canais, lado);
  const abrir = flutuante(b, painel, { foco: fechar });
  caixa.append(b, painel);
  return caixa;
}
