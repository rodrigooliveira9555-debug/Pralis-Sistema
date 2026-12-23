// Ver como celular (Rodrigo, 15/12/2026; dist/celular.html): o sistema dentro de molduras de aparelho, lado a lado. Vira
// dist/react/base-celular.js (servidor/scripts/gerar-telas-dp.mjs), no lugar de dist/celular/celular.js (23/12/2026).
// - Cada moldura é um iframe da mesma origem com a largura real do aparelho: as regras de 320/390/1024 do CSS valem como no celular.
// - O tema (Claro/Escuro) muda só a classe dark-theme dentro de cada moldura: não grava o tema salvo do aparelho (cicluz-tema).
// - Nada é gravado por esta página. As molduras abrem o sistema com os dados deste navegador, como abrir a aba normal.

type Aparelho = { nome: string; largura: number; altura: number; ligado: boolean; ipad?: true };
type Moldura = { fig: HTMLElement; frame: HTMLIFrameElement };

const APARELHOS: Aparelho[] = [
  { nome: "Celular pequeno · 320", largura: 320, altura: 640, ligado: true },
  { nome: "iPhone · 390", largura: 390, altura: 844, ligado: true },
  { nome: "iPad · 768", largura: 768, altura: 1024, ligado: false, ipad: true },
  { nome: "iPad deitado · 1024", largura: 1024, altura: 768, ligado: true, ipad: true },
];

/** Só telas deste sistema: endereço de fora (com protocolo ou "//") volta para o index. */
function telaDoSistema(digitado: string): string {
  const v = digitado.trim() || "index.html";
  return /^[a-z][a-z0-9+.-]*:/i.test(v) || v.startsWith("//") ? "index.html" : v;
}

function ligar(palco: HTMLElement, endereco: HTMLInputElement, escala: HTMLSelectElement, grupo: HTMLElement) {
  let escuro = false;
  // No localhost, a tela começa por local.html (servidor de teste): abre a sessão de revisão só desta aba e vai para o index; fora dele, o
  // index com o login.
  if (/^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname) && endereco.value === "index.html")
    endereco.value = "local.html";

  const pintarTema = (frame: HTMLIFrameElement) => {
    try {
      frame.contentDocument?.body?.classList.toggle("dark-theme", escuro);
    } catch {
      /* outra origem: deixa como está */
    }
  };
  const destino = () => telaDoSistema(endereco.value);

  const criarMoldura = (a: Aparelho): Moldura => {
    const fig = document.createElement("figure");
    fig.className = "celular-aparelho";
    fig.hidden = !a.ligado;
    const moldura = document.createElement("div");
    moldura.className = "celular-moldura" + (a.ipad ? " ipad" : "");
    const frame = document.createElement("iframe");
    frame.width = String(a.largura);
    frame.height = String(a.altura);
    frame.title = a.nome;
    // O sistema aplica o tema salvo ao abrir; a moldura repõe o escolhido.
    frame.addEventListener("load", () => {
      pintarTema(frame);
      setTimeout(() => pintarTema(frame), 800);
    });
    moldura.append(frame);
    const legenda = document.createElement("figcaption");
    legenda.textContent = a.nome;
    fig.append(moldura, legenda);
    palco.append(fig);
    const b = document.createElement("button");
    b.type = "button";
    b.className = "celular-botao";
    b.textContent = String(a.largura);
    b.title = a.nome;
    b.setAttribute("aria-pressed", String(a.ligado));
    b.setAttribute("aria-label", a.nome);
    b.onclick = () => {
      fig.hidden = !fig.hidden;
      b.setAttribute("aria-pressed", String(!fig.hidden));
      if (!fig.hidden && !frame.src) frame.src = destino();
    };
    grupo.append(b);
    return { fig, frame };
  };
  const molduras = APARELHOS.map(criarMoldura);

  const carregar = () => {
    const url = destino();
    for (const { fig, frame } of molduras) {
      if (fig.hidden) frame.removeAttribute("src");
      else frame.src = url;
    }
  };
  document.getElementById("celular-recarregar")!.onclick = carregar;
  endereco.addEventListener("keydown", (e) => {
    if (e.key === "Enter") carregar();
  });
  const aplicarEscala = () => document.body.style.setProperty("--escala", escala.value);
  escala.addEventListener("change", aplicarEscala);
  aplicarEscala();
  const botoesDeTema = document.querySelectorAll<HTMLElement>("[data-tema]");
  botoesDeTema.forEach((b) => {
    b.onclick = () => {
      escuro = b.dataset["tema"] === "escuro";
      botoesDeTema.forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
      document.body.classList.toggle("celular-escuro", escuro);
      molduras.forEach((m) => pintarTema(m.frame));
    };
  });
  carregar();
}

ligar(
  document.getElementById("celular-palco")!,
  document.getElementById("celular-endereco") as HTMLInputElement,
  document.getElementById("celular-escala") as HTMLSelectElement,
  document.getElementById("celular-aparelhos")!,
);
