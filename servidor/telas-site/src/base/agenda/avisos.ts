import { cruzouLugar, momentoAlerta, quando } from "@cicluz/shared/agenda/exibicao.ts";
import { temPonto } from "@cicluz/shared/agenda/regras.ts";
import { A, adiar, lista, type Item } from "./dados.ts";
import { editar } from "./porta.ts";
import { FECHAR, publicar, site } from "./site.ts";

// Agenda — avisos com o site aberto (o aviso do Lembretes/Calendário; era dist/agenda/alertas.js). A cada 30 s confere os compromissos com
// alerta vencido e mostra um cartão (Concluir, Adiar 15 min / 1 h / amanhã, Abrir) e, se a pessoa permitir, a notificação do aparelho.
// Limite honesto: um site só avisa enquanto está aberto; com tudo fechado, só um aplicativo ou notificação pelo servidor avisaria.
// Aviso por lugar (ao entrar / ao sair): com a localização permitida, o aparelho acompanha a posição enquanto o site está aberto e avisa ao
// cruzar o raio (a posição não é gravada nem enviada a ninguém). Quem pede as permissões é a Agenda (/novo/agenda).
// Quais alertas já foram mostrados fica no aparelho (preferência local, não é dado da empresa).

const CHAVE = "cicluz-agenda-alertas-mostrados";
/** Alerta com mais de 12 h de atraso não aparece (evita enxurrada). */
const JANELA_MS = 12 * 60 * 60 * 1000;

let mostrados: Record<string, number> = {};
function guardar() {
  const limite = Date.now() - 7 * 86400000;
  mostrados = Object.fromEntries(Object.entries(mostrados).filter(([, em]) => em >= limite));
  try {
    localStorage.setItem(CHAVE, JSON.stringify(mostrados));
  } catch {
    /* segue na memória */
  }
}

/* ---------- Aviso por lugar ---------- */
const comLugar = () => A.visiveis().filter((i) => !i.concluida && i.localizacao?.aviso && temPonto(i.localizacao));
/** id → estava dentro do raio (só na memória). */
const dentro: Record<string, boolean | undefined> = {};
let vigia: number | null = null;
let localizacaoLiberada = false;

/** Nova posição do aparelho: confere quem entrou ou saiu do raio. */
function posicao(p: Parameters<typeof cruzouLugar>[1]) {
  comLugar().forEach((i) => {
    const r = cruzouLugar(i, p, dentro[i.id]);
    dentro[i.id] = r.dentro;
    if (!r.disparar) return;
    const lugar = i.local || "lugar marcado";
    mostrar(
      i,
      "lugar@" + i.id + "@" + Date.now(),
      (i.localizacao?.aviso === "entrar" ? "Você chegou: " : "Você saiu: ") + lugar,
    );
  });
}
function vigiar() {
  if (vigia !== null || !navigator.geolocation || !comLugar().length) return;
  vigia = navigator.geolocation.watchPosition(
    (pos) => {
      localizacaoLiberada = true;
      posicao({ lat: pos.coords.latitude, lng: pos.coords.longitude });
    },
    (e) => {
      if (e.code !== 1 || vigia === null) return;
      navigator.geolocation.clearWatch(vigia);
      vigia = null;
    },
    { enableHighAccuracy: false, maximumAge: 60000, timeout: 60000 },
  );
}

/* ---------- Cartão ---------- */
function painel() {
  const aberto = document.getElementById("agenda-alertas");
  if (aberto) return aberto;
  const p = site().CicluzComprasUI.el("div", "agenda-alertas");
  p.id = "agenda-alertas";
  p.setAttribute("role", "region");
  p.setAttribute("aria-label", "Alertas da Agenda");
  p.setAttribute("aria-live", "assertive");
  document.body.append(p);
  return p;
}

function mostrar(item: Item, chave: string, texto?: string) {
  const { el, botao, svg, avisar } = site().CicluzComprasUI;
  const cartao = el("div", "agenda-alerta");
  cartao.dataset["chave"] = chave;
  const lst = lista(item.listaId);
  if (lst) cartao.style.setProperty("--lista-cor", lst.cor);
  const fechar = () => cartao.remove();
  // Soneca só para quem adiou (o servidor guarda por pessoa).
  const adiarPor = async (min: number) => {
    fechar();
    avisar((await adiar(item.id, min)).erro || "Vou avisar de novo.");
  };
  const amanha = () => {
    const d = new Date();
    d.setDate(d.getDate() + 1);
    d.setHours(9, 0, 0, 0);
    void adiarPor(Math.max(1, Math.round((d.getTime() - Date.now()) / 60000)));
  };
  const frase = texto || quando(item, new Date());
  cartao.append(
    el("small", null, "Agenda · " + (lst ? lst.nome : "")),
    el("b", null, item.titulo),
    el("span", null, frase || "Sem data"),
  );
  // Fechar: o redondo do canto, como o "×" das janelas. Adiar: três escolhas rápidas (chips). Concluir e Abrir: botões.
  const x = botao("", fechar, "agenda-icone-botao agenda-alerta-fechar");
  x.innerHTML = svg(FECHAR);
  x.title = "Fechar";
  x.setAttribute("aria-label", "Fechar");
  const adiamento = el("div", "compras-chips agenda-alerta-adiar");
  adiamento.setAttribute("role", "group");
  adiamento.setAttribute("aria-label", "Adiar");
  adiamento.append(
    botao("Adiar 15 min", () => void adiarPor(15), "compras-chip"),
    botao("Adiar 1 h", () => void adiarPor(60), "compras-chip"),
    botao("Amanhã", amanha, "compras-chip"),
  );
  const abrir = () => {
    fechar();
    void editar(item.id);
  };
  // Estado desejado "concluída", da ocorrência deste cartão: cartão velho nunca reabre nem conclui a próxima (M4).
  const concluir = async () => {
    fechar();
    const r = await A.concluir(item.id, true, item.data);
    if (r.erro) avisar(r.erro);
  };
  const acoes = el("div", "agenda-alerta-acoes");
  acoes.append(
    botao("Abrir", abrir, "btn secondary"),
    botao("Concluir", () => void concluir(), "btn"),
  );
  cartao.append(x, adiamento, acoes);
  painel().append(cartao);
  if (typeof Notification === "undefined" || Notification.permission !== "granted") return;
  try {
    const n = new Notification(item.titulo, { body: frase + (lst ? " · " + lst.nome : ""), tag: chave });
    n.onclick = () => {
      window.focus();
      n.close();
      void editar(item.id);
    };
  } catch {
    /* alguns navegadores só notificam pelo service worker */
  }
}

/** Confere os alertas vencidos. agora: injetável nos testes. */
function conferir(agora = new Date()) {
  let novos = 0;
  A.visiveis().forEach((i) => {
    const m = momentoAlerta(i);
    if (!m || m > agora || agora.getTime() - m.getTime() > JANELA_MS) return;
    const chave = i.id + "@" + m.toISOString();
    if (mostrados[chave]) return;
    mostrados[chave] = Date.now();
    novos++;
    mostrar(i, chave);
  });
  if (novos) guardar();
  return novos;
}

export function ligarAvisos() {
  try {
    mostrados = JSON.parse(localStorage.getItem(CHAVE) || "{}") || {};
  } catch {
    mostrados = {};
  }
  // Só acompanha a posição se a localização já foi liberada antes (não pede permissão sem a pessoa tocar).
  navigator.permissions
    ?.query({ name: "geolocation" })
    .then((s) => {
      const mudou = () => {
        localizacaoLiberada = s.state === "granted";
        if (localizacaoLiberada) vigiar();
      };
      mudou();
      s.onchange = mudou;
    })
    .catch(() => undefined);
  document.addEventListener("cicluz-agenda-mudou", () => {
    if (localizacaoLiberada) vigiar();
  });
  setInterval(() => conferir(), 30000);
  setTimeout(() => conferir(), 2000);
  publicar("CicluzAgendaAlertas", { conferir });
}
