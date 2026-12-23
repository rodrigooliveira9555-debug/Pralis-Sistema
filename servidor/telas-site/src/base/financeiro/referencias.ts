// DES - Referências de Pagamento (era dist/payment-refs.js; migração para TypeScript, 23/12/2026): a tabela oficial de valores por setor
// (período de teste, diárias, dobras, horas extras, vale-transporte). Nada vem preenchido e nada é calculado aqui: a regra de cálculo
// precisa ser confirmada com a empresa antes. Valor novo do mesmo setor e tipo vale a partir da data dele; os anteriores ficam como
// histórico. Os dados continuam no aparelho, na mesma chave e no mesmo formato. Publica showPaymentRefs e CicluzPaymentRefs.

const KEY = "cicluz-referencias-pagamento-v1";
const COR = "var(--section-accent,#ef4444)";
const TITULO = "DES - Referências de Pagamento";
const GRUPO = "Cadastros";
const TIPOS = [
  ["trial", "Período de teste", "por dia"],
  ["daily", "Diária", "por dia"],
  ["double", "Dobra", "por dobra"],
  ["overtime", "Hora extra", "por hora"],
  ["transport", "Vale-transporte", "por vale"],
] as const;
const nomeDoTipo = (k: string) => TIPOS.find((x) => x[0] === k)?.[1] ?? k;
const unidadeDoTipo = (k: string) => TIPOS.find((x) => x[0] === k)?.[2] ?? "";

export type Referencia = {
  id: string;
  sector: string;
  kind: string;
  valueCents: number;
  from: string;
  source: string;
  notes: string;
  createdAt: string;
  cancelledAt?: string;
};
type Guardado = { version: 1; refs: Referencia[] };

type No = HTMLElement;
/** O que esta tela usa de dist/uniforms.js (CicluzUniformUI). */
type PecasDoSite = {
  el<K extends keyof HTMLElementTagNameMap>(tag: K, classe?: string | null, texto?: string): HTMLElementTagNameMap[K];
  button(texto: string, acao: () => void): HTMLButtonElement;
  iconButton(nome: string, desenho: string | undefined, acao: () => void): HTMLButtonElement;
  ICON: Record<string, string>;
  fold(texto: unknown): string;
  newId(): string;
  dateBR(iso: string): string;
  today(): string;
  money(centavos: number): string;
  cents(texto: string): number | null;
  confirmDialog(titulo: string, texto: string, rotulo: string, acao: () => string | null, depois: () => void): void;
};
type CampoDeData = { label: No; iso(): string; set(iso: string): void };
type Site = {
  CicluzUniformUI?: PecasDoSite;
  CicluzDateBR?: { field(rotulo: string): CampoDeData };
  CicluzPeople?: { load(): void; get(): { people?: { sector?: string }[] } };
};
// Nomes globais do script do dist/index.html (const e function de página: lidos pelo nome, não por window).
declare const MENU_PESSOAS: number;
declare const menuCrumb: (menu: number, grupo: string, titulo: string) => string;
declare const menuBack: (menu: number, grupo: string) => () => void;
declare const addShortcuts: (telaId: string, voltar: () => void) => void;
declare const normalizeHeaderActions: (tela: No) => void;

/** O valor em vigor de um setor e tipo num dia (null quando a tabela oficial não foi informada). */
export function emVigor(refs: Referencia[], setor: string, tipo: string, dia: string, fold: (t: unknown) => string) {
  const l = refs
    .filter((r) => !r.cancelledAt && fold(r.sector) === fold(setor) && r.kind === tipo && r.from <= dia)
    .sort((a, b) => a.from.localeCompare(b.from) || a.createdAt.localeCompare(b.createdAt));
  return l[l.length - 1] || null;
}

export function ligarReferencias() {
  const site = window as unknown as Site;
  const U = site.CicluzUniformUI;
  const DB = site.CicluzDateBR;
  if (!U || !DB) return;
  const { el, button, iconButton, ICON, fold, newId, dateBR, today, money, cents, confirmDialog } = U;

  let dados: Guardado = { version: 1, refs: [] };
  let erroAoLer = false;
  function ler() {
    try {
      const s = JSON.parse(localStorage.getItem(KEY) || "null") as Guardado | null;
      if (s) {
        if (s.version !== 1 || !Array.isArray(s.refs)) throw Error("format");
        dados = s;
      }
      erroAoLer = false;
    } catch {
      erroAoLer = true;
    }
  }
  function gravar(mudar: (d: Guardado) => void) {
    const antes = structuredClone(dados);
    try {
      if (erroAoLer) throw Error("read");
      mudar(dados);
      localStorage.setItem(KEY, JSON.stringify(dados));
      return true;
    } catch {
      dados = antes;
      return false;
    }
  }
  ler();
  function current(setor: string, tipo: string, dia = today()) {
    ler();
    return emVigor(dados.refs, setor, tipo, dia, fold);
  }
  /** Setores já usados na plataforma: o setor dos colaboradores e as áreas da Ficha de Cargos. */
  function knownSectors() {
    const achados = new Map<string, string>();
    try {
      site.CicluzPeople?.load();
      for (const p of site.CicluzPeople?.get().people || []) if (p.sector) achados.set(fold(p.sector), p.sector);
    } catch {
      /* sem a lista de pessoas, ficam as áreas */
    }
    try {
      const d = JSON.parse(localStorage.getItem("cicluz-job-profiles-v1") || "null") as {
        areas?: { name?: string }[];
      } | null;
      for (const a of d?.areas || []) if (a.name) achados.set(fold(a.name), a.name);
    } catch {
      /* sem as fichas, ficam os setores das pessoas */
    }
    return [...achados.values()].sort((a, b) => a.localeCompare(b, "pt-BR"));
  }

  const tela = el("section", "view");
  tela.id = "payment-refs-view";
  tela.style.setProperty("--menu-accent", COR);
  const painel = el("div", "panel form-demo uniforms-panel");
  painel.style.setProperty("--panel-color", COR);
  painel.style.setProperty("--panel-text", "var(--section-text,#9c1c1c)");
  const head = el("div", "head");
  const titulos = el("div");
  titulos.append(el("h2", null, TITULO), el("p", null, menuCrumb(MENU_PESSOAS, GRUPO, TITULO)));
  head.append(titulos);
  const corpo = el("div", "content uniforms-content");
  painel.append(head, corpo);
  tela.append(painel);
  document.querySelector("main")!.append(tela);
  addShortcuts(tela.id, () => menuBack(MENU_PESSOAS, GRUPO)());
  corpo.append(
    el(
      "div",
      "form-note",
      "Estrutura para a tabela oficial de valores por setor (período de teste, diárias, dobras, horas extras e vale-transporte). A plataforma não traz valores e ainda não calcula pagamentos: os valores são informados pelo DP a partir da tabela oficial, e a regra de cálculo será ligada depois de confirmada com a empresa. Grupo de despesa de referência: Folha de Pagamento → Diárias e Horas Extras (nenhuma despesa é lançada daqui).",
    ),
  );
  const alerta = el("p", "people-alert");
  alerta.hidden = true;
  corpo.append(alerta);
  const comRotulo = (nome: string, no: No, classe?: string) => {
    const l = el("label", classe, nome);
    no.setAttribute("aria-label", nome.replace(/\s*\*$/, ""));
    l.append(no);
    return l;
  };
  const form = el("form", "form-fields uniforms-form");
  form.noValidate = true;
  const setor = el("input");
  const setores = el("datalist");
  const tipo = el("select");
  const valor = el("input");
  const desde = DB.field("Início da vigência *");
  const fonte = el("input");
  const obs = el("input");
  setores.id = "payment-sector-options";
  setor.setAttribute("list", setores.id);
  setor.maxLength = 80;
  TIPOS.forEach(([k, n, u]) => tipo.add(new Option(n + " (" + u + ")", k)));
  valor.type = "text";
  valor.inputMode = "numeric";
  valor.dataset["money"] = "true";
  valor.placeholder = "R$ 0,00";
  fonte.maxLength = 120;
  fonte.placeholder = "Ex.: tabela oficial enviada pelo DP";
  obs.maxLength = 200;
  const erro = el("p", "uniforms-wide profiles-error");
  const situacao = el("p", "uniforms-wide profiles-note");
  erro.setAttribute("role", "alert");
  situacao.setAttribute("role", "status");
  const acoes = el("div", "uniforms-wide actions");
  const salvar = el("button", "btn", "Salvar referência");
  salvar.type = "submit";
  acoes.append(button("Cancelar", limpar), salvar);
  form.append(
    el("h3", "uniforms-wide uniforms-heading", "Nova referência"),
    comRotulo("Setor *", setor),
    setores,
    comRotulo("Tipo de pagamento *", tipo),
    comRotulo("Valor *", valor),
    desde.label,
    comRotulo("Fonte da informação *", fonte, "uniforms-wide"),
    comRotulo("Observação", obs, "uniforms-wide"),
    erro,
    situacao,
    acoes,
  );
  const lista = el("div");
  corpo.append(form, el("h3", "uniforms-heading", "Referências cadastradas"), lista);

  function limpar() {
    setor.value = "";
    tipo.value = TIPOS[0][0];
    valor.value = "";
    desde.set(today());
    fonte.value = "";
    obs.value = "";
    erro.textContent = "";
  }
  form.onsubmit = (e) => {
    e.preventDefault();
    erro.textContent = situacao.textContent = "";
    ler();
    const v = cents(valor.value);
    const d = desde.iso();
    const erros: string[] = [];
    if (!setor.value.trim()) erros.push("Informe o setor.");
    if (!(v !== null && Number.isInteger(v) && v > 0)) erros.push("Informe o valor da tabela oficial.");
    if (!d) erros.push("Informe o início da vigência (DD/MM/AAAA).");
    if (!fonte.value.trim()) erros.push("Informe a fonte da informação.");
    if (erros.length || v === null) {
      erro.textContent = erros.join(" ");
      return;
    }
    const nome = knownSectors().find((x) => fold(x) === fold(setor.value)) || setor.value.trim();
    const nova: Referencia = {
      id: newId(),
      sector: nome,
      kind: tipo.value,
      valueCents: v,
      from: d,
      source: fonte.value.trim(),
      notes: obs.value.trim(),
      createdAt: new Date().toISOString(),
    };
    if (!gravar((x) => x.refs.push(nova))) {
      erro.textContent = "Não foi possível salvar neste navegador.";
      return;
    }
    const texto = `${nomeDoTipo(nova.kind)} de ${nome}: ${money(v)} ${unidadeDoTipo(nova.kind)} a partir de ${dateBR(d)}.`;
    limpar();
    desenhar();
    situacao.textContent = "Referência salva. " + texto;
  };

  function cancelar(r: Referencia) {
    confirmDialog(
      "Cancelar esta referência?",
      nomeDoTipo(r.kind) +
        " de " +
        r.sector +
        " (" +
        money(r.valueCents) +
        ") deixa de valer. O registro fica no histórico.",
      "Cancelar referência",
      () =>
        gravar((x) => {
          x.refs.find((y) => y.id === r.id)!.cancelledAt = new Date().toISOString();
        })
          ? null
          : "Não foi possível salvar neste navegador.",
      desenhar,
    );
  }
  function desenhar() {
    ler();
    alerta.hidden = !erroAoLer;
    alerta.textContent =
      "Não foi possível ler as referências salvas neste navegador. Nada será gravado para não sobrescrever os dados.";
    setores.replaceChildren(...knownSectors().map((s) => new Option(s, s)));
    lista.replaceChildren();
    const refs = dados.refs
      .filter((r) => !r.cancelledAt)
      .sort(
        (a, b) =>
          a.sector.localeCompare(b.sector, "pt-BR") || a.kind.localeCompare(b.kind) || b.from.localeCompare(a.from),
      );
    if (!refs.length) {
      const vazio = "Nenhuma referência cadastrada. Aguardando a tabela oficial de valores por setor.";
      lista.append(el("p", "profiles-note", vazio));
      return;
    }
    const tabela = el("table", "uniforms-table");
    const cabecalho = el("tr");
    for (const h of ["Setor", "Tipo", "Valor", "Vigência", "Fonte", "Situação", ""])
      cabecalho.append(el("th", null, h));
    const thead = el("thead");
    thead.append(cabecalho);
    const tbody = el("tbody");
    for (const r of refs) {
      const [estado, cor] =
        current(r.sector, r.kind)?.id === r.id
          ? ["Vigente", "p-green"]
          : r.from > today()
            ? ["Programada", "p-yellow"]
            : ["Substituída", ""];
      const tr = el("tr");
      const celSituacao = el("td");
      celSituacao.append(el("span", "pill " + cor, estado));
      const celAcoes = el("td", "uniforms-row-actions");
      celAcoes.append(iconButton("Cancelar referência de " + r.sector, ICON["ban"], () => cancelar(r)));
      tr.append(
        el("td", null, r.sector),
        el("td", null, nomeDoTipo(r.kind)),
        el("td", "uniforms-num", money(r.valueCents) + " " + unidadeDoTipo(r.kind)),
        el("td", null, "desde " + dateBR(r.from)),
        el("td", null, r.source),
        celSituacao,
        celAcoes,
      );
      tbody.append(tr);
    }
    tabela.append(thead, tbody);
    const caixa = el("div", "uniforms-table-wrap");
    caixa.append(tabela);
    lista.append(caixa);
  }
  function mostrar() {
    document.querySelectorAll(".view").forEach((x) => x.classList.remove("show"));
    tela.classList.add("show");
    document.getElementById("crumb")!.textContent = menuCrumb(MENU_PESSOAS, GRUPO, TITULO);
    const titulo = document.getElementById("title");
    if (titulo) titulo.textContent = TITULO;
    limpar();
    desenhar();
    normalizeHeaderActions(tela);
  }
  Object.assign(window, {
    showPaymentRefs: mostrar,
    CicluzPaymentRefs: {
      KINDS: TIPOS.map(([k, n, u]) => ({ id: k, name: n, unit: u })),
      current,
      knownSectors,
    },
  });
}
