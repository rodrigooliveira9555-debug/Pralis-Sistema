/* Era dist/stepper.js (23/12/2026). Publica window.CicluzStepper.
   Barra de etapas única do sistema. Layout "wizard" (cadastros em etapas) e layout "timeline" (fluxo de admissão: cada etapa mostra o estado e o texto; vira lista vertical no celular).
   WIZARD (26/11/2026, Washington): no padrão da Nova Transferência. Um quadro na cor da origem, fixo no topo, diz "Etapa N de M", o nome da etapa e uma barra de segmentos;
   embaixo de cada segmento da barra, um botão oval com o nome da etapa (Rodrigo, 28/11/2026, no modelo dos botões Notas / Moedas do quadro do valor da Transferência):
   tocar leva à etapa; a de agora fica cheia de branco; com uma etapa só (ex.: Cadastro Simples do patrimônio) não há botão; podeIr(i) apaga as que ainda não podem ser abertas. Quando não cabem, a fileira rola para o lado dentro do quadro.
   O contêiner leva o escopo transferencia-tela (as regras do quadro do valor moram em compras.css) e fica fixo no topo.
   Cada etapa: {label, state, status, text}. state: done, current, pending, progress, failed, attention, blocked, legacy. */
type Etapa = { label: string; state?: string; status?: string; text?: string };
type Opcoes = {
  steps: Etapa[];
  /** A etapa aberta (começa em 0). */
  current?: number;
  onSelect?: (i: number) => void;
  /** A etapa já pode ser aberta? Sem isto, todas podem. */
  podeIr?: (i: number) => boolean;
  /** O nome lido pelo leitor de tela. */
  label?: string;
  /** O formulário que, ao mudar, redesenha a barra. */
  vigiar?: HTMLElement | null;
  layout?: string;
};
type Barra = { el: HTMLElement; set(i: number): void; update(etapas: Etapa[], i?: number): void };
type BotaoFixar = HTMLButtonElement & { pintar: () => void };

export function ligarEtapas() {
  const CHECK = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5 12 4 4L19 7"/></svg>';
  const el = <K extends keyof HTMLElementTagNameMap>(tag: K, cls?: string, text?: string) => {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text !== undefined) n.textContent = text;
    return n;
  };
  // vigiar (29/11/2026, Rodrigo): o formulário; ao digitar ou escolher, a barra se repinta, e a etapa cujas anteriores ficaram completas libera o toque.
  function createWizard({ steps, current = -1, onSelect, podeIr, label = "Etapas", vigiar }: Opcoes): Barra {
    const wrap = el("div", "stepper-wrap stepper-wrap--etapa transferencia-tela transferencia-contexto");
    const rotulo = el("span", "transferencia-valor-rotulo"),
      titulo = el("span", "stepper-etapa-titulo"),
      barra = el("ol", "stepper-etapa-barra");
    const cab = el("div", "transferencia-valor-cab");
    cab.setAttribute("role", "group");
    cab.setAttribute("aria-label", label);
    cab.append(rotulo, titulo, barra);
    wrap.append(cab);
    let all = steps,
      now = current;
    function paint() {
      rotulo.textContent = "Etapa " + (now + 1) + " de " + all.length;
      titulo.textContent = (all[now] && all[now]!.label) || "";
      barra.replaceChildren(
        ...all.map((s, i) => {
          const li = el("li", i <= now ? "feito" : ""),
            seg = el("span", "stepper-etapa-seg");
          seg.setAttribute("aria-hidden", "true");
          const b = el("button", "compras-chip stepper-etapa-chip" + (i === now ? " ativo" : ""), s.label);
          b.type = "button";
          b.disabled = Boolean(podeIr && !podeIr(i));
          if (i === now) b.setAttribute("aria-current", "step");
          b.setAttribute(
            "aria-label",
            "Etapa " + (i + 1) + ": " + s.label + (i < now ? " (feita)" : i === now ? " (atual)" : ""),
          );
          b.onclick = () => {
            if (i !== now && onSelect) onSelect(i);
          };
          li.append(seg);
          if (all.length > 1) li.append(b);
          return li;
        }),
      );
      // Sem caber, a fileira rola até a etapa de agora (depois de desenhada, quando já tem largura).
      requestAnimationFrame(() => {
        const atual = barra.children[now] as HTMLElement | undefined;
        if (atual && barra.scrollWidth > barra.clientWidth)
          barra.scrollLeft = Math.max(
            0,
            atual.offsetLeft - barra.offsetLeft - barra.clientWidth / 2 + atual.offsetWidth / 2,
          );
      });
    }
    paint();
    if (vigiar) {
      let pendente = false;
      const repintar = () => {
        if (pendente) return;
        pendente = true;
        requestAnimationFrame(() => {
          pendente = false;
          if (wrap.isConnected) paint();
        });
      };
      vigiar.addEventListener("input", repintar);
      vigiar.addEventListener("change", repintar);
    }
    return {
      el: wrap,
      set(i: number) {
        now = i;
        paint();
      },
      update(next: Etapa[], i?: number) {
        all = next;
        if (i !== undefined) now = i;
        paint();
      },
    };
  }
  // SUPERADO pelo anel (13/12/2026); fica só para o cadastro de fornecedor (cadastros.js) até ele ir para React — sai junto com ele.
  // Cartão de etapas (modelo 2 das barrinhas, Rodrigo 11/12/2026): etapa N de M e o nome em cima, o anel da porcentagem à direita,
  // uma barrinha por etapa lado a lado (cinza a fazer, cor da tela feita ou atual) e a próxima embaixo. Cada barrinha é um botão.
  function createCartao({ steps, current = 0, onSelect, podeIr, label = "Etapas", vigiar }: Opcoes): Barra {
    const wrap = el("div", "stepper-wrap stepper-wrap--etapa stepper-cartao-wrap");
    const cartao = el("div", "stepper-cartao");
    cartao.setAttribute("role", "group");
    cartao.setAttribute("aria-label", label);
    const etapa = el("small", "stepper-cartao-peq"),
      titulo = el("strong", "stepper-cartao-titulo"),
      proxima = el("small", "stepper-cartao-peq");
    const texto = el("div", "stepper-cartao-texto");
    texto.append(etapa, titulo);
    const anel = el("div", "stepper-cartao-anel"),
      pct = el("span");
    anel.append(pct);
    anel.setAttribute("role", "img");
    const meio = el("div", "stepper-cartao-meio");
    meio.append(texto, anel);
    const passos = el("ol", "stepper-cartao-passos");
    cartao.append(meio, passos, proxima);
    wrap.append(cartao);
    let all = steps,
      now = current;
    function paint() {
      const n = all.length,
        p = Math.round(((now + 1) / Math.max(n, 1)) * 100);
      etapa.textContent = "Etapa " + (now + 1) + " de " + n;
      titulo.textContent = (all[now] && all[now]!.label) || "";
      proxima.textContent = now < n - 1 ? "Próxima: " + all[now + 1]!.label : "Última etapa";
      pct.textContent = p + "%";
      anel.style.setProperty("--andamento", p + "%");
      anel.setAttribute("aria-label", p + "% do cadastro");
      passos.hidden = n < 2;
      passos.replaceChildren(
        ...all.map((s, i) => {
          const li = el("li");
          const b = el("button", "stepper-cartao-barra" + (i < now ? " feita" : i === now ? " atual" : ""));
          b.type = "button";
          b.title = s.label;
          b.disabled = Boolean(podeIr && !podeIr(i) && i !== now);
          if (i === now) b.setAttribute("aria-current", "step");
          b.setAttribute(
            "aria-label",
            "Etapa " + (i + 1) + ": " + s.label + (i < now ? " (feita)" : i === now ? " (atual)" : ""),
          );
          b.onclick = () => {
            if (i !== now && onSelect) onSelect(i);
          };
          li.append(b);
          return li;
        }),
      );
    }
    paint();
    if (vigiar) {
      let pendente = false;
      const repintar = () => {
        if (pendente) return;
        pendente = true;
        requestAnimationFrame(() => {
          pendente = false;
          if (wrap.isConnected) paint();
        });
      };
      vigiar.addEventListener("input", repintar);
      vigiar.addEventListener("change", repintar);
    }
    return {
      el: wrap,
      set(i: number) {
        now = i;
        paint();
      },
      update(next: Etapa[], i?: number) {
        all = next;
        if (i !== undefined) now = i;
        paint();
      },
    };
  }
  // Cartão de etapas com anel (modelo B, Rodrigo 11/12/2026: "esse aqui vai ser o padrão"; desde 13/12/2026 é a referência definitiva de todo
  // cadastro em etapas, layout "anel"): um cartão branco sobe por cima da faixa da cor do cabeçalho.
  // Em cima, o selo "Etapa N de M"; no meio, "Agora", o nome da etapa e a próxima, com o anel da porcentagem à direita; embaixo, uma bolinha
  // numerada por etapa (a feita cheia na cor da tela, a atual contornada, a que falta em cinza) e, à direita, a última etapa ("Revisão no fim").
  // Cada bolinha é um botão que leva à etapa (podeIr apaga as que ainda não podem ser abertas).
  const RELOGIO =
    '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/></svg>';
  function createAnel({ steps, current = 0, onSelect, podeIr, label = "Etapas", vigiar }: Opcoes): Barra {
    const wrap = el("div", "stepper-wrap stepper-wrap--etapa stepper-cartao-wrap stepper-anel-wrap");
    const cartao = el("div", "stepper-cartao stepper-anel");
    cartao.setAttribute("role", "group");
    cartao.setAttribute("aria-label", label);
    const selo = el("span", "stepper-cartao-selo"),
      seloTexto = el("span");
    selo.innerHTML = RELOGIO;
    selo.append(seloTexto);
    const agora = el("small", "stepper-cartao-peq", "Agora"),
      titulo = el("strong", "stepper-cartao-titulo"),
      proxima = el("small", "stepper-cartao-peq");
    const texto = el("div", "stepper-cartao-texto");
    texto.append(agora, titulo, proxima);
    const anel = el("div", "stepper-cartao-anel"),
      pct = el("span");
    anel.append(pct);
    anel.setAttribute("role", "img");
    const meio = el("div", "stepper-cartao-meio");
    meio.append(texto, anel);
    const passos = el("ol", "stepper-cartao-passos"),
      fim = el("span", "stepper-cartao-fim");
    const rodape = el("div", "stepper-cartao-rodape");
    rodape.append(passos, fim);
    // Fixo / Solto (Rodrigo, 12/12/2026), na outra ponta do selo da etapa: Fixo prende os cabeçalhos principal e secundário e só os blocos andam;
    // Solto deixa tudo rolar junto. A escolha vale para todos os cadastros em etapas e fica guardada neste aparelho (preferência de tela, não é dado).
    const fixar = botaoFixar(wrap);
    cartao.append(selo, fixar, meio, rodape);
    wrap.append(cartao);
    fixar.pintar();
    requestAnimationFrame(fixar.pintar);
    let all = steps,
      now = current;
    function paint() {
      const n = all.length,
        p = Math.round(((now + 1) / Math.max(n, 1)) * 100);
      seloTexto.textContent = "Etapa " + (now + 1) + " de " + n;
      titulo.textContent = (all[now] && all[now]!.label) || "";
      proxima.textContent = now < n - 1 ? "Próxima: " + all[now + 1]!.label : "Última etapa";
      pct.textContent = p + "%";
      anel.style.setProperty("--andamento", p + "%");
      anel.setAttribute("aria-label", p + "% do cadastro");
      rodape.hidden = n < 2;
      fim.textContent = n > 1 && now < n - 1 ? all[n - 1]!.label + " no fim" : "";
      passos.replaceChildren(
        ...all.map((s, i) => {
          const li = el("li");
          const b = el(
            "button",
            "stepper-cartao-num" + (i < now ? " feita" : i === now ? " atual" : ""),
            String(i + 1),
          );
          b.type = "button";
          b.title = s.label;
          b.disabled = Boolean(podeIr && !podeIr(i) && i !== now);
          if (i === now) b.setAttribute("aria-current", "step");
          b.setAttribute(
            "aria-label",
            "Etapa " + (i + 1) + ": " + s.label + (i < now ? " (feita)" : i === now ? " (atual)" : ""),
          );
          b.onclick = () => {
            if (i !== now && onSelect) onSelect(i);
          };
          li.append(b);
          return li;
        }),
      );
    }
    paint();
    if (vigiar) {
      let pendente = false;
      const repintar = () => {
        if (pendente) return;
        pendente = true;
        requestAnimationFrame(() => {
          pendente = false;
          if (wrap.isConnected) paint();
        });
      };
      vigiar.addEventListener("input", repintar);
      vigiar.addEventListener("change", repintar);
    }
    return {
      el: wrap,
      set(i: number) {
        now = i;
        paint();
      },
      update(next: Etapa[], i?: number) {
        all = next;
        if (i !== undefined) now = i;
        paint();
      },
    };
  }
  function createTimeline({ steps, current = -1, layout = "timeline", label = "Etapas" }: Opcoes): Barra {
    const wrap = el("div", "stepper-wrap"),
      ol = el("ol", "stepper stepper--" + layout);
    ol.setAttribute("aria-label", label);
    wrap.append(ol);
    let all = steps,
      now = current;
    function paint() {
      ol.replaceChildren();
      all.forEach((s, i) => {
        const state = s.state || (i < now ? "done" : i === now ? "current" : "pending"),
          isNow = i === now,
          prevDone = i > 0 && (all[i - 1]!.state || (i - 1 < now ? "done" : "")) === "done";
        const li = el("li", "stepper-item is-" + state + (isNow ? " is-current" : "") + (prevDone ? " is-linked" : ""));
        if (isNow) li.setAttribute("aria-current", "step");
        const node = el("div", "stepper-node");
        const mark = el("span", "stepper-mark");
        if (state === "done") mark.innerHTML = CHECK;
        else mark.textContent = String(i + 1);
        node.append(mark, el("span", "stepper-label", s.label));
        if (s.status) node.append(el("span", "stepper-state", s.status));
        if (s.text) node.append(el("small", "stepper-text", s.text));
        li.append(node);
        ol.append(li);
      });
    }
    paint();
    return {
      el: wrap,
      set(i: number) {
        now = i;
        paint();
      },
      update(next: Etapa[], i?: number) {
        all = next;
        if (i !== undefined) now = i;
        paint();
      },
    };
  }
  const PINO =
    '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 3.5h6M10 3.5v6l-3 4h10l-3-4v-6M12 13.5V20.5"/></svg>';
  const PINO_SOLTO =
    '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 3.5h6M10 3.5v6l-3 4h10l-3-4v-6M12 13.5V20.5M4 4l16 16"/></svg>';
  // O mesmo botão serve às listas no padrão (Rodrigo, 13/12/2026): CicluzStepper.botaoFixar(peça dentro da tela). Uma escolha só para todas as telas.
  function botaoFixar(dentro: Element): BotaoFixar {
    const fixar = el("button", "stepper-cartao-fixar") as BotaoFixar,
      fixarTexto = el("span");
    fixar.type = "button";
    const pintar = () => {
      const fixo = cabecalhoFixo();
      fixar.innerHTML = fixo ? PINO : PINO_SOLTO;
      fixarTexto.textContent = fixo ? "Fixo" : "Solto";
      fixar.append(fixarTexto);
      fixar.setAttribute("aria-pressed", String(fixo));
      fixar.title = fixo
        ? "Cabeçalho fixo: só os blocos andam. Tocar para soltar"
        : "Cabeçalho solto: tudo anda junto. Tocar para fixar";
      const j = dentro.closest<HTMLElement>("dialog, .view, #sector-view");
      if (j) aplicarFixo(j, fixo);
    };
    fixar.onclick = () => {
      guardarFixo(!cabecalhoFixo());
      pintar();
    };
    fixar.pintar = pintar;
    return fixar;
  }
  const CHAVE_FIXO = "cicluz-cabecalho-etapas-v1";
  let memoriaFixo = true;
  function cabecalhoFixo() {
    try {
      const v = localStorage.getItem(CHAVE_FIXO);
      if (v) return v !== "solto";
    } catch {
      /* sem armazenamento: vale a escolha desta visita */
    }
    return memoriaFixo;
  }
  function guardarFixo(fixo: boolean) {
    memoriaFixo = fixo;
    try {
      localStorage.setItem(CHAVE_FIXO, fixo ? "fixo" : "solto");
    } catch {
      /* vale só nesta visita */
    }
  }
  // Solto: o cartão deixa de ficar preso (CSS .cabecalho-solto) e o cabeçalho principal some ao rolar para baixo e volta no topo.
  function aplicarFixo(janela: HTMLElement, fixo: boolean) {
    janela.classList.toggle("cabecalho-solto", !fixo);
    if (fixo && janela.dataset["soltoEscondeu"]) {
      delete janela.dataset["soltoEscondeu"];
      janela.classList.remove("people-top-hidden");
    }
  }
  document.addEventListener(
    "scroll",
    (e) => {
      const area = e.target;
      if (
        !(area instanceof Element) ||
        !(
          area.querySelector<HTMLElement>(".stepper-anel-wrap, .stepper-cartao-fixar") ||
          area.parentElement?.querySelector<HTMLElement>(":scope > .stepper-cartao-fixar")
        )
      )
        return;
      const j = area.closest<HTMLElement>("dialog, .view, #sector-view");
      if (!j || !j.classList.contains("cabecalho-solto")) return;
      if (area.scrollTop > 8 && !j.classList.contains("people-top-hidden")) {
        j.dataset["soltoEscondeu"] = "1";
        j.classList.add("people-top-hidden");
      } else if (area.scrollTop <= 8 && j.dataset["soltoEscondeu"]) {
        delete j.dataset["soltoEscondeu"];
        j.classList.remove("people-top-hidden");
      }
    },
    true,
  );
  function create(opcoes: Opcoes): Barra {
    return opcoes.layout === "timeline"
      ? createTimeline(opcoes)
      : opcoes.layout === "cartao"
        ? createCartao(opcoes)
        : opcoes.layout === "anel"
          ? createAnel(opcoes)
          : createWizard(opcoes);
  }
  const api = { create, botaoFixar };
  (window as unknown as { CicluzStepper: typeof api }).CicluzStepper = api;
}
