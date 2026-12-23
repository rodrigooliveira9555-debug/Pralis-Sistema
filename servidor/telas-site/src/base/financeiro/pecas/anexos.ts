// Anexar, nas telas antigas: uma linha que, ao tocar, abre um painel flutuante no MESMO padrão do calendário e da hora (fecha tocando fora
// ou com Esc), com as opções. São amostras do Design System e dos Modelos de Tela: tudo fica só na tela, nada é gravado.
//  - blocoAnexos: o desenho "linha por linha". Gravar áudio troca o painel pelo gravador do sistema (audio-nota.js).
//  - quadroAnexar: o padrão de referência (Rodrigo, 14/12/2026), com a câmera na primeira linha e o áudio gravando direto na opção.
// LEITURA POR IA: não existe (PROJECT_BRAIN/11, P-66 e P-94). A foto só mostra um aviso neutro: não lê, não inventa e não simula.
import { ICONE } from "./icones.ts";
import { botaoExcluir, quadro } from "./linhas.ts";
import { padrao } from "./padrao.ts";
import { el, enfeite, site, ui, type Gravador } from "./site.ts";

type Icone = keyof typeof ICONE;
type Anexo = { linha: HTMLElement; url?: string; gravacao?: boolean; foto?: boolean };
type Entrada = Omit<Anexo, "linha"> & { icone: Icone; nome: string; detalhe: string };
const DOCUMENTOS = ".pdf,.doc,.docx,.xls,.xlsx,.ods,.odt,.csv,.txt,application/pdf";
const AVISO_FOTO = "Foto anexada. O preenchimento automático liga quando a Leitura por IA for configurada.";
const ONDAS = '<span class="anexo-ondas" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></span>';

const tamanho = (b: number) =>
  b < 1024 * 1024 ? Math.max(1, Math.round(b / 1024)) + " KB" : (b / 1024 / 1024).toFixed(1).replace(".", ",") + " MB";
const tempo = (s: number) => Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0");

/** A lista dos anexos: guarda, desenha com a linha do padrão de quem usa e avisa a cada mudança. */
function listaDeAnexos(
  desenhar: (a: Entrada, tirar: () => void) => HTMLElement,
  por: (linha: HTMLElement) => void,
  aoMudar: (anexos: Anexo[]) => void,
  aoTirar?: (a: Anexo) => void,
) {
  const anexos: Anexo[] = [];
  function tirar(a: Anexo) {
    if (a.url) URL.revokeObjectURL(a.url);
    aoTirar?.(a);
    anexos.splice(anexos.indexOf(a), 1);
    a.linha.remove();
    aoMudar(anexos);
  }
  function adicionar(e: Entrada) {
    const a: Anexo = { ...e, linha: desenhar(e, () => tirar(a)) };
    anexos.push(a);
    por(a.linha);
    aoMudar(anexos);
  }
  /** Abre o seletor de arquivos (ou a câmera). foto: veio do botão da câmera do quadro. */
  function escolher(aceita: string, icone: Icone, camera = false, foto?: () => void) {
    const arq = el("input");
    arq.type = "file";
    arq.accept = aceita;
    arq.multiple = !camera;
    if (camera) arq.setAttribute("capture", "environment");
    arq.onchange = () => {
      const arquivos = [...(arq.files ?? [])];
      for (const f of arquivos)
        adicionar({
          url: URL.createObjectURL(f),
          foto: Boolean(foto),
          icone,
          nome: f.name,
          detalhe: tamanho(f.size),
        });
      if (arquivos.length) foto?.();
    };
    arq.click();
  }
  return { anexos, adicionar, escolher };
}

function painelDeOpcoes() {
  const painel = el(
    "div",
    "compras-escolha-painel compras-aniv-painel compras-data-painel transferencia-anexos-painel",
  );
  painel.setAttribute("aria-label", "Anexar");
  const vista = el("div", "transferencia-anexos-vista");
  painel.append(vista);
  return { painel, vista };
}

/** Anexos no desenho "linha por linha": a linha "Anexar", o painel das opções e a lista. */
export function blocoAnexos(): { no: HTMLElement } {
  const U = ui();
  const resumo = el("span", "transferencia-linha-valor");
  const abre = el("button", "transferencia-linha transferencia-linha-acao");
  abre.type = "button";
  // A seta diz que a linha abre outra área; lá dentro estão os botões de cada função.
  const seta = enfeite("transferencia-seta", U.svg('<path d="m9 5 7 7-7 7"/>'));
  abre.append(el("span", "transferencia-linha-rotulo", "Anexar"), resumo, seta);
  const audio = site().CicluzAudioNota?.criar({
    rotulo: "",
    classe: "transferencia-audio",
    aoSalvar: "a transferência",
  });
  const { painel, vista: menu } = painelDeOpcoes();
  const gravador = el("div", "transferencia-anexos-vista");
  painel.append(gravador);
  const abrirPainel = U.flutuante(abre, painel);
  const mostrar = (qual: "menu" | "audio") => {
    menu.hidden = qual !== "menu";
    gravador.hidden = qual !== "audio";
    if (!painel.hidden) abrirPainel(true);
  };
  const resumir = (anexos: Anexo[]) => {
    resumo.textContent = anexos.length ? anexos.length + (anexos.length === 1 ? " anexo" : " anexos") : "Nenhum";
  };
  const lista = el("div", "transferencia-anexos");
  const { anexos, adicionar, escolher } = listaDeAnexos(
    (a, tirar) => {
      const l = el("div", "transferencia-linha transferencia-anexo");
      let ponta: HTMLElement;
      if (a.icone === "imagem" && a.url) {
        const m = el("img", "transferencia-anexo-img");
        m.src = a.url;
        m.alt = "";
        ponta = m;
      } else ponta = enfeite("transferencia-linha-icone", U.svg(ICONE[a.icone]));
      const nome = el("span", "transferencia-anexo-nome", a.nome);
      nome.append(el("small", null, a.detalhe));
      l.append(ponta, nome, botaoExcluir("Remover " + a.nome, tirar, "fechar"));
      return l;
    },
    (l) => lista.append(l),
    resumir,
    (a) => {
      if (a.gravacao) audio?.limpar();
    },
  );
  const opcao = (icone: Icone, titulo: string, acao: () => void, ficaAberto = false) => {
    const b = el("button", "transferencia-linha transferencia-folha-op");
    b.type = "button";
    b.append(
      el("span", "transferencia-linha-rotulo", titulo),
      enfeite("transferencia-circulo transferencia-circulo-grande", U.svg(ICONE[icone])),
    );
    b.onclick = () => {
      if (!ficaAberto) abrirPainel(false);
      acao();
    };
    return b;
  };
  menu.append(
    el("p", "transferencia-folha-titulo", "Anexar"),
    quadro(
      opcao("mic", "Gravar áudio", () => mostrar("audio"), true),
      opcao("camera", "Gravar vídeo", () => escolher("video/*", "video", true)),
      opcao("audio", "Anexar áudio", () => escolher("audio/*", "audio")),
      opcao("video", "Anexar vídeo", () => escolher("video/*", "video")),
      opcao("imagem", "Anexar imagem", () => escolher("image/*", "imagem")),
      opcao("documento", "Anexar documento", () => escolher(DOCUMENTOS, "documento")),
    ),
  );
  // A vista do gravador: voltar, o gravador do sistema e o botão que põe a gravação na lista.
  const voltar = el("button", "transferencia-folha-titulo transferencia-anexos-voltar", "‹ Anexar");
  voltar.type = "button";
  voltar.onclick = () => mostrar("menu");
  const titulo = el("p", "transferencia-folha-titulo", "Gravar áudio");
  if (audio) {
    const anexar = () => {
      if (audio.gravando()) return U.avisar("Pare a gravação antes de anexar.");
      if (!audio.temNovo()) return U.avisar("Grave um áudio antes de anexar.");
      const antiga = anexos.find((x) => x.gravacao);
      if (antiga) {
        antiga.linha.remove();
        anexos.splice(anexos.indexOf(antiga), 1);
      }
      adicionar({ gravacao: true, icone: "mic", nome: "Gravação de áudio", detalhe: "gravada agora" });
      abrirPainel(false);
      mostrar("menu");
    };
    gravador.append(voltar, titulo, audio.no, U.botao("Anexar gravação", anexar, "btn"));
  } else gravador.append(voltar, titulo, el("p", "profiles-note", "Gravação indisponível neste navegador."));
  mostrar("menu");
  abre.onclick = () => {
    if (painel.hidden) mostrar("menu");
    abrirPainel(painel.hidden);
  };
  resumir(anexos);
  const no = el("div", "transferencia-opcao");
  no.append(abre, painel, lista);
  return { no };
}

/** Quadro "Anexar" (Rodrigo, 14 e 15/12/2026), o PRIMEIRO do lançamento: "Anexar foto", com a câmera na ponta, e "Anexar outros", com o +
 *  que abre a folha das opções. */
export function quadroAnexar(): { no: HTMLElement } {
  const U = ui();
  const status = el("p", "profiles-note lancamento-foto-aviso");
  status.setAttribute("role", "status");
  const { adicionar, escolher } = listaDeAnexos(
    (a, tirar) => {
      // Linha do quadro: o ícone do tipo, o nome com o tamanho embaixo e, na ponta, a miniatura (imagem) e o remover redondo.
      const l = el("div", "compras-campo lancamento-anexo");
      const nome = el("span", "compras-rotulo", a.nome);
      nome.append(el("small", null, a.detalhe));
      const ponta = el("div", "lancamento-linha-ponta");
      if (a.icone === "imagem" && a.url) {
        const m = el("img", "lancamento-anexo-img");
        m.src = a.url;
        m.alt = "";
        ponta.append(m);
      }
      ponta.append(U.botaoRemover("Remover " + a.nome, tirar));
      l.append(enfeite("compras-campo-icone", U.svg(ICONE[a.icone])), nome, ponta);
      return l;
    },
    (l) => status.before(l),
    (anexos) => {
      if (!anexos.some((a) => a.foto)) status.textContent = "";
    },
  );

  const outros = padrao.linhaDeAcao("Anexar outros", ICONE.mais, "Anexar outros: abrir as opções");
  const { painel, vista } = painelDeOpcoes();
  const abrirPainel = U.flutuante(outros.botao, painel);
  outros.botao.onclick = () => abrirPainel(painel.hidden);
  outros.no.append(painel); // a folha mora na linha que a abre (como a da data): solta no quadro ela não ia para o pé da tela

  // "Áudio" (Rodrigo, 15/12/2026): tocar começa a gravar e o ícone vira as ondas da voz; tocar de novo para e põe na lista. A folha fica
  // aberta durante a gravação.
  let gravador: Gravador | null = null;
  let relogio = 0;
  async function gravar(b: HTMLElement) {
    const nome = b.querySelector(".acao-texto")!;
    const pintar = (gravando: boolean) => {
      b.classList.toggle("gravando", gravando);
      b.setAttribute("aria-pressed", String(gravando));
    };
    if (gravador?.gravando()) {
      clearInterval(relogio);
      const r = await gravador.parar();
      pintar(false);
      nome.textContent = "Áudio";
      if (!r) return;
      const url = URL.createObjectURL(r.blob);
      adicionar({ gravacao: true, url, icone: "mic", nome: "Gravação de áudio", detalhe: tempo(r.segundos) });
      abrirPainel(false);
      return;
    }
    gravador ??= site().CicluzAudioNota?.gravador?.() ?? null;
    const g = gravador;
    if (!g?.suporta) return U.avisar("Gravação de áudio indisponível neste navegador.");
    try {
      await g.iniciar();
    } catch {
      return U.avisar("Não foi possível acessar o microfone. Verifique a permissão do navegador.");
    }
    pintar(true);
    const contar = () => (nome.textContent = "Gravando " + tempo(g.segundos()));
    contar();
    relogio = window.setInterval(contar, 500);
  }
  const opcao = (icone: Icone, titulo: string, acao: (b: HTMLElement) => void) => {
    const b = el("button", "anexo-opcao");
    b.type = "button";
    const audio = icone === "mic";
    b.append(enfeite("anexo-icone", U.svg(ICONE[icone]) + (audio ? ONDAS : "")), el("span", "acao-texto", titulo));
    if (audio) {
      b.classList.add("anexo-opcao-audio");
      b.setAttribute("aria-pressed", "false");
    }
    b.onclick = () => {
      if (!audio) abrirPainel(false);
      acao(b);
    };
    return b;
  };
  const soDesenho = (nome: string) => () => U.avisar(nome + ": ainda é só o desenho, nada é anexado.");
  const itens = el("div", "lancamento-acoes anexo-opcoes");
  itens.append(
    opcao("foto", "Foto", () => escolher("image/*", "imagem", true)),
    opcao("imagem", "Imagem", () => escolher("image/*", "imagem")),
    opcao("video", "Vídeo", () => escolher("video/*", "video")),
    opcao("mic", "Áudio", (b) => void gravar(b)),
    opcao("documento", "Documento", () => escolher(DOCUMENTOS, "documento")),
    opcao("texto", "Texto", soDesenho("Texto")),
    opcao("local", "Localização", soDesenho("Localização")),
  );
  vista.append(itens);

  const foto = el("button", "shortcut-circle compras-redondo lancamento-foto");
  foto.type = "button";
  foto.title = "Abrir a câmera ou escolher uma imagem";
  foto.dataset["principal"] = ""; // a câmera é a ação da linha
  foto.setAttribute("aria-label", "Anexar foto: foto");
  foto.innerHTML = U.svg(ICONE.foto);
  foto.onclick = () => escolher("image/*", "imagem", true, () => (status.textContent = AVISO_FOTO));
  const botoes = el("div", "lancamento-anexar-botoes");
  botoes.append(foto);
  const linhaFoto = el("div", "compras-campo lancamento-anexar-linha");
  linhaFoto.append(
    enfeite("compras-campo-icone", U.svg(ICONE.clipe)),
    el("span", "compras-rotulo", "Anexar foto"),
    botoes,
  );
  const no = padrao.quadro("Anexar", linhaFoto, outros.no, status);
  no.classList.add("lancamento-anexar");
  return { no };
}
