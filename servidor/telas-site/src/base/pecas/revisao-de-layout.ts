// Os acertos de layout que valem em todas as telas (revisão do Rodrigo): ícone dos botões, par Cancelar · Salvar, exemplo nos campos,
// ordem dos botões do cabeçalho e a busca atrás da lupa. Era dist/layout-review.js (23/12/2026).
type Campo = HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement;

export function ligarRevisaoDeLayout() {
  const searches = new WeakSet<HTMLInputElement>(),
    widths = new WeakMap<HTMLElement, string>();
  let queued = false;
  const headerHosts = ".head .shortcut-actions,.location-dialog-tools";
  /* Ao lado de Cancelar o botão diz só "Salvar"; o rótulo completo fica na dica e no leitor de tela. Rótulos que distinguem dois salvamentos (rascunho, sem enviar, e Enviar) ficam inteiros. */
  function shorten(save: HTMLElement, parent: HTMLElement) {
    const node = [...save.childNodes].find((n) => n.nodeType === 3 && n.textContent!.trim()),
      text = node ? node.textContent!.trim() : "";
    if (
      text === "Salvar" ||
      !text.startsWith("Salvar ") ||
      [" e ", "rascunho", "sem enviar", "só esta"].some((k) => text.includes(k)) ||
      parent.querySelectorAll<HTMLElement>(".footer-save-accent").length !== 1
    )
      return;
    save.setAttribute("aria-label", text);
    save.title = text;
    node!.textContent = "Salvar";
  }
  /* Todo botão retangular (.btn) leva o ícone da sua função em um círculo à direita; a primeira palavra do rótulo decide o ícone. Rótulo sem palavra conhecida leva a seta de seguir. */
  const ICONS: Record<string, string> = {
    check: "m5 12 4 4L19 6",
    x: "m6 6 12 12M18 6 6 18",
    plus: "M12 5v14M5 12h14",
    left: "m15 5-7 7 7 7",
    right: "m9 5 7 7-7 7",
    trash: "M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13",
    eye: "M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z",
    search: "M10.5 17a6.5 6.5 0 1 0 0-13 6.5 6.5 0 0 0 0 13zM16 16l5 5",
    calendar: "M4 6h16v14H4zM4 10h16M8 3v4M16 3v4",
    pencil: "M4 20h4L19 9l-4-4L4 16zM13 7l4 4",
    printer: "M7 8V3h10v5M6 17H4V9h16v8h-2M7 14h10v7H7z",
    download: "M12 4v11M7 11l5 5 5-5M5 20h14",
    upload: "M12 16V5M7 9l5-5 5 5M5 20h14",
    refresh: "M20 11a8 8 0 1 0-2.3 5.7M20 4v7h-7",
    mic: "M12 3a3 3 0 0 0-3 3v6a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3zM5 11a7 7 0 0 0 14 0M12 18v3",
    send: "M4 12 20 4l-6 16-3-7z",
    link: "M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1",
    camera: "M4 8h3l2-3h6l2 3h3v11H4zM12 17a4 4 0 1 0 0-8 4 4 0 0 0 0 8z",
    copy: "M9 9h11v11H9zM5 15H4V4h11v1",
    clock: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 7v5l3 3",
  };
  const WORDS: Record<string, string> = {
    check:
      "salvar confirmar concluir aplicar aprovar marcar ok encerrar finalizar conferir receber aceitar permitir ativar entendi sim, sim recebi fechou só fazer selecionar tornar responder",
    x: "cancelar fechar limpar descartar parar reprovar desmarcar rejeitar recusar não inativar zerar",
    plus: "novo nova adicionar iniciar registrar cadastrar criar lançar incluir",
    left: "voltar anterior",
    right: "avançar próximo próxima continuar entrar seguir ir dar",
    trash: "excluir remover esvaziar apagar",
    eye: "ver visualizar abrir mostrar consultar detalhes analisar ler comparar ouvir",
    search: "buscar pesquisar filtrar procurar",
    calendar: "agendar hoje amanhã semanal mensal anual",
    clock: "adiar histórico extrato",
    pencil: "editar alterar ajustar renomear configurar preencher contrapropor corrigir",
    printer: "imprimir",
    download: "baixar exportar gerar png svg",
    upload: "importar",
    refresh: "atualizar recarregar recomeçar desfazer revincular",
    mic: "gravar",
    send: "enviar compartilhar",
    link: "vincular",
    copy: "copiar duplicar",
  };
  function iconFor(text: string) {
    if (text.startsWith("+")) return "plus";
    if (text.startsWith("←")) return "left";
    if (text.endsWith("›") || text.endsWith("→")) return "right";
    const word = text.toLowerCase().split(" ")[0]!;
    if (word === "fechar" && text.includes(" ")) return "check";
    const lower = text.toLowerCase();
    if (lower.includes("foto") || lower.includes("câmera")) return "camera";
    return Object.keys(WORDS).find((k) => WORDS[k]!.split(" ").includes(word)) || "right";
  }
  /* Exemplo dentro do campo vazio (pedido do Rodrigo, 17/11/2026), em todo o sistema e num lugar só: nome de pessoa mostra "Ex: Nome e sobrenome..." e e-mail mostra "Ex: nome@email.com..." (neutro, sem nome de provedor). Só entra em campo que ainda não tem exemplo próprio (WhatsApp, CPF, CEP, datas e DD/MM já têm o seu). Nome de empresa, produto, grupo, lista etc. não é nome de pessoa e fica sem exemplo. */
  const PERSON =
    /^nome (completo|e sobrenome|d[oa]s? (respons[aá]vel|contato|vendedora?|prestadora?|representante|financeiro|colaboradora?|funcion[aá]ri[oa]|cliente|signat[aá]rio|dependente|m[eé]dic[oa]|m[aã]e|pai|titular|candidat[oa]|entrevistador|gestor|benefici[aá]ri[oa]))/i;
  /* Exemplo de texto vem com "Ex: " antes e "..." depois, para ficar claro que é só um exemplo (ajuste do Rodrigo, 17/11/2026). Máscara de formato (telefone, CNPJ, CPF, CEP, valor, percentual) fica sem, porque mostra o formato, não um exemplo. */
  const ex = (t: string) => "Ex: " + t + "...";
  function exampleFor(label: Element, input: HTMLInputElement) {
    const own =
      label.querySelector<HTMLElement>(".compras-rotulo") ||
      [...label.childNodes].find((n) => n.nodeType === 3 && n.textContent!.trim()) ||
      label.querySelector("span");
    const text = (own ? own.textContent! : "").trim();
    if (input.type === "email" || /e-?mail/i.test(text))
      return /celular|telefone|whatsapp/i.test(text) ? "" : ex("nome@email.com");
    if (input.type === "tel") return "(00) 00000-0000";
    if (input.type !== "text" && input.type !== "") return "";
    if (PERSON.test(text)) return ex("Nome e sobrenome");
    const found = EXAMPLES.find(([re]) => re.test(text));
    return found ? found[1] : "";
  }
  /* Demais campos de texto: o exemplo vem do nome do campo; a primeira linha que casar vale. Campo que não está aqui (observação, descrição livre, nome de grupo, de lista, de produto…) fica sem exemplo, para não sugerir um formato que não existe. */
  const EXAMPLES: [RegExp, string][] = [
    [/cnpj/i, "00.000.000/0000-00"],
    [/cpf/i, "000.000.000-00"],
    [/\bcep\b/i, "00000-000"],
    [/whatsapp|telefone|celular/i, "(00) 00000-0000"],
    [/raz[aã]o social/i, ex("Empresa Exemplo Ltda")],
    [/nome fantasia/i, ex("Nome da empresa")],
    [/^(rua|logradouro|endere[cç]o)/i, ex("Rua das Flores")],
    [/^n[uú]mero( \*)?$/i, ex("123")],
    [/^complemento/i, ex("Casa, apartamento, loja, sítio")],
    [/^bairro/i, ex("Centro")],
    [/^(cidade|munic[ií]pio)/i, ex("Nome da cidade")],
    [/c[oó]digo de barras/i, "7890000000000"],
    [/^marca/i, ex("Nome da marca")],
    [/\bsite\b|\burl\b|\blink\b/i, ex("https://www.exemplo.com.br")],
    [/\(%\)|percentual|al[ií]quota|margem|desconto %/i, "0,00"],
    [/\(r\$\)|^valor|^pre[cç]o|^custo|sal[aá]rio/i, "R$ 0,00"],
    [/chave pix/i, "CPF, CNPJ, e-mail ou celular"],
    [/ag[eê]ncia/i, "0000"],
    [/^conta( \*)?$|conta corrente/i, "00000-0"],
  ];
  /* Exemplo que a tela já trazia escrito de outro jeito entra no mesmo padrão (ajuste do Rodrigo, 17/11/2026): "Ex.: X" vira "Ex: X...", telefone de exemplo vira "(00) 00000-0000", e-mail de exemplo vira "Ex: nome@email.com..." e nome de pessoa vira "Ex: Nome e sobrenome...". Texto que explica o campo (ex.: "Preenchido pela empresa selecionada") não é exemplo e fica como está. */
  function standardExample(label: Element, input: HTMLInputElement) {
    const p = input.placeholder.trim();
    if (p.startsWith("Ex: ") && p.endsWith("...")) return "";
    if (p.includes("@")) return ex("nome@email.com");
    if (/^\(\d{2}\)\s?\d{4,5}-\d{4}$/.test(p)) return "(00) 00000-0000";
    const m = /^ex\.?:\s*(.+?)[.…]*$/i.exec(p);
    if (m) return ex(m[1]!);
    const own =
      label.querySelector<HTMLElement>(".compras-rotulo") ||
      [...label.childNodes].find((n) => n.nodeType === 3 && n.textContent!.trim()) ||
      label.querySelector("span");
    if (/^nome/i.test(p) && PERSON.test((own ? own.textContent! : "").trim())) return ex("Nome e sobrenome");
    return "";
  }
  function sync() {
    document
      .querySelectorAll<HTMLElement>("button.standard-form-action,.view button,dialog button,.modal button,.btn")
      .forEach((button) => {
        if (button.closest<HTMLElement>(".head,.location-dialog-header,.people-bottom-header")) return;
        const text = button.textContent.trim();
        // Voltar e Avançar de qualquer rodapé (o Avançar é o único botão com o círculo à direita: Rodrigo, 24/12/2026)
        if (
          button.closest<HTMLElement>(".form-actions,.compras-etapas-nav,.compras-dialog-acoes,.compras-form-rodape")
        ) {
          if (/^Voltar(?:\s|$)/i.test(text) && !button.classList.contains("form-back-action"))
            button.classList.add("form-back-action");
          if (/^Avançar(?:\s|$)/i.test(text) && !button.classList.contains("form-next-action"))
            button.classList.add("form-next-action");
        }
        // Botão de dentro do quadro (Salvar / Cancelar do item) não é ação de rodapé.
        const doQuadro = button.classList.contains("acao-do-quadro");
        if (!doQuadro && /^Salvar(?:\s+.*)?$/.test(text) && !button.classList.contains("footer-save-accent"))
          button.classList.add("footer-save-accent");
        if (!doQuadro && text === "Cancelar" && !button.classList.contains("footer-cancel-accent"))
          button.classList.add("footer-cancel-accent");
        const has = button.querySelector<HTMLElement>(".footer-action-icon");
        const kind = has
          ? ""
          : button.classList.contains("footer-save-accent")
            ? "check"
            : button.classList.contains("footer-cancel-accent")
              ? "x"
              : text && button.classList.contains("btn") && !button.querySelector<HTMLElement>("svg,img,input")
                ? iconFor(text)
                : "";
        if (kind) {
          const node = [...button.childNodes].find((n) => n.nodeType === 3 && n.textContent!.trim());
          if (node) {
            const clean = node.textContent!.replace(/^\s*[+←]\s*/, "").replace(/\s*[›→]\s*$/, "");
            if (clean !== node.textContent) node.textContent = clean;
          }
          const icon = document.createElementNS("http://www.w3.org/2000/svg", "svg");
          icon.classList.add("footer-action-icon");
          icon.setAttribute("viewBox", "0 0 24 24");
          icon.setAttribute("aria-hidden", "true");
          const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
          path.setAttribute("d", ICONS[kind]!);
          icon.append(path);
          button.append(icon);
        }
        if (button.classList.contains("btn") && button.classList.contains("acao-com-circulo") !== !!(has || kind))
          button.classList.toggle("acao-com-circulo", !!(has || kind));
        /* a palavra num <span> para ficar no centro do espaço ao lado do círculo, também nos botões que aparecem depois (Voltar e Salvar das etapas) (Rodrigo, 22/12/2026) */
        if (
          (has || kind) &&
          button.closest<HTMLElement>(
            ".compras-form-rodape,.compras-dialog-acoes,.compras-etapas-nav,.compras-mensagem-acoes,.form-actions",
          ) &&
          !button.querySelector<HTMLElement>(":scope>span")
        ) {
          const t = [...button.childNodes].find((n) => n.nodeType === 3 && n.textContent!.trim());
          if (t) {
            const s = document.createElement("span");
            s.className = "acao-texto";
            s.textContent = t.textContent!.trim();
            t.replaceWith(s);
          }
        }
      });
    document.querySelectorAll<HTMLElement>(".footer-save-accent").forEach((save) => {
      const parent = save.parentElement!,
        cancel = [...parent.children].find((el) => el.classList.contains("footer-cancel-accent"));
      if (!cancel) return;
      if (!parent.classList.contains("footer-action-pair")) parent.classList.add("footer-action-pair");
      shorten(save, parent);
      if (save.compareDocumentPosition(cancel) & Node.DOCUMENT_POSITION_FOLLOWING) save.before(cancel);
    });
    /* Só os botões do rodapé do formulário (Cancelar/Salvar, Voltar/Avançar) ficam com a mesma largura: a do maior, arredondada para cima em passos de 18 (meio de 36, Rodrigo 15/12/2026). Botão no meio da tela tem a largura do próprio texto. Só mede de novo quando os rótulos do grupo mudam. Nas telas do padrão quem faz a conta é o U.larguraDosBotoes (rodapé e Foto juntos): aqui pula ([data-botoes-iguais]). */
    const groups = new Map<HTMLElement, HTMLElement[]>();
    document
      .querySelectorAll<HTMLElement>(".footer-save-accent,.footer-cancel-accent,.form-back-action,.form-next-action")
      .forEach((b) => {
        if (b.offsetParent) {
          const list = groups.get(b.parentElement!) || [];
          list.push(b);
          groups.set(b.parentElement!, list);
        }
      });
    groups.forEach((list, parent) => {
      if (list.length < 2 || parent.closest<HTMLElement>("[data-botoes-iguais]")) return;
      const signature = list.map((b) => b.textContent.trim()).join("|");
      if (widths.get(parent) === signature) return;
      widths.set(parent, signature);
      parent.style.removeProperty("--acao-largura");
      const width = Math.max(...list.map((b) => b.getBoundingClientRect().width));
      parent.style.setProperty(
        "--acao-largura",
        (width <= 126.5 ? 126 : width <= 144.5 ? 144 : Math.ceil((width - 0.5) / 18) * 18) + "px",
      );
    });
    document
      .querySelectorAll<HTMLElement>(
        ".view label,dialog label,.modal label,.account-field-group,.job-identity,.account-identity,.location-identity",
      )
      .forEach((block) => {
        const inputs = [...block.querySelectorAll<Campo>("input,select,textarea")].filter(
          (el) => !el.dataset["datePicker"] && !["hidden", "checkbox", "radio"].includes(el.type),
        );
        if (
          block.tagName === "LABEL" &&
          inputs.length === 1 &&
          inputs[0]!.tagName === "INPUT" &&
          !(inputs[0] as HTMLInputElement).readOnly
        ) {
          const campo = inputs[0] as HTMLInputElement;
          if (!campo.placeholder) {
            const hint = exampleFor(block, campo);
            if (hint) campo.placeholder = hint;
          } else if (campo.dataset["exemploVisto"] !== campo.placeholder) {
            const novo = standardExample(block, campo);
            if (novo) campo.placeholder = novo;
            campo.dataset["exemploVisto"] = campo.placeholder;
          }
        }
        const simple =
          !block.classList.contains("salary-row") &&
          inputs.length === 1 &&
          !block.querySelector<HTMLElement>(
            ".identity-pick,.location-sigla-field,.icon-library,.account-icon-options,.extra-library",
          );
        if (block.classList.contains("single-field-block") !== simple)
          block.classList.toggle("single-field-block", simple);
      });
    document.querySelectorAll(headerHosts).forEach((host) => {
      ([...host.children] as HTMLElement[])
        .filter((el) => el.tagName === "BUTTON")
        .forEach((button) => {
          const label = button.getAttribute("aria-label") || button.title || "";
          const rank = button.classList.contains("mobile-menu-open")
            ? -100
            : /^(Voltar|Avançar)/i.test(label)
              ? 0
              : /^Fechar/i.test(label)
                ? 1
                : button.classList.contains("unified-expand-toggle") ||
                    (/^(Expandir|Recolher)/i.test(label) && !/(busca|filtro)/i.test(label))
                  ? 2
                  : /^Atualizar/i.test(label)
                    ? 3
                    : button.classList.contains("header-save-circle")
                      ? 4
                      : button.classList.contains("sort-az")
                        ? 5
                        : button.classList.contains("header-search-circle")
                          ? 6
                          : 7;
          if (button.style.order !== String(rank)) button.style.order = String(rank);
        });
    });
    document
      .querySelectorAll<HTMLInputElement>(
        ".view input[type=search],dialog input[type=search],.modal input[type=search]",
      )
      .forEach((input) => {
        if (
          input.closest<HTMLElement>(
            ".fixed-header-tools,.jobs-toolbar,.financial-list-controls,.location-toolbar,.profiles-search,.people-bottom-search",
          ) ||
          searches.has(input)
        )
          return;
        searches.add(input);
        const wrap = document.createElement("div");
        wrap.className = "local-search-control";
        input.before(wrap);
        wrap.append(input);
        const button = document.createElement("button");
        button.type = "button";
        button.className = "shortcut-circle local-search-toggle";
        const hint = input.getAttribute("aria-label") || input.placeholder || "Buscar";
        button.innerHTML =
          '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 5 5"/></svg>';
        wrap.prepend(button);
        const toggle = (open: boolean) => {
          input.hidden = !open;
          button.setAttribute("aria-expanded", String(open));
          button.setAttribute("aria-label", (open ? "Recolher busca: " : "Abrir busca: ") + hint);
          button.title = open ? "Recolher busca" : "Buscar";
          if (open) input.focus();
        };
        button.onclick = () => toggle(input.hidden);
        input.addEventListener("keydown", (e) => {
          if (e.key === "Escape") {
            e.preventDefault();
            toggle(false);
            button.focus();
          }
        });
        toggle(false);
      });
  }
  // Uma rodada por quadro, logo antes do desenho (Rodrigo, 21/12/2026): por mudança, a abertura de uma folha rodava a varredura da página várias vezes.
  const schedule = () => {
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => {
      queued = false;
      sync();
    });
  };
  new MutationObserver(schedule).observe(document.body, {
    subtree: true,
    childList: true,
    attributes: true,
    attributeFilter: ["class", "open"],
  });
  sync();
}
