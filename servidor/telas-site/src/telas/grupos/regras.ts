// Regras puras do motor dos cadastros (VND Grupos de Vendas, Tipos de Venda, Bandeiras, Operadoras, Computadores, DES, MER, RET),
// portadas IDÊNTICAS de dist/groups.js e dist/financeiro/operadoras-etapas.js (P-92 item 1, 12/12/2026). Nenhuma regra nova, nenhuma
// mudança de valor, arredondamento ou vigência: as taxas das bandeiras e os custos das máquinas são regra financeira. A prova está em
// regras.test.ts (o mesmo resultado que o código antigo, caso a caso, guardado em tests/dados/grupos-regras-pela-antiga.json).
//
// O documento gravado é cicluz-financial-hierarchy-v1 (lido também por caixa, compras, produção, folha-custos, vendas-pdv e pelo
// servidor em servidor/shared/src/documentos.ts): mesma chave, mesmo JSON, mesma ordem dos campos. Por isso as funções daqui MUDAM o
// documento no lugar (como a antiga), na mesma ordem de operações: a ordem das chaves de cada objeto depende disso.

/* =============================== Tipos =============================== */

/** Ícone gravado: 0 (padrão do menu), o número da lista, o id de um ícone da biblioteca ou de computador, ou "operator:<marca>". */
export type Icone = number | string;
/** Um grupo, subgrupo ou item plano (tipo de venda, bandeira, operadora). Campos que a tela não conhece ficam como vieram. */
export type No = {
  id: string;
  name: string;
  active?: boolean;
  icon?: Icone;
  children?: No[];
  directEntry?: boolean;
  identityMode?: string;
  sigla?: string;
  color?: string;
  document?: string;
  valueKind?: string;
  purpose?: string;
  papelProducao?: string;
  usaPatrimonio?: boolean;
  saleTypeId?: string;
  taxas?: Taxa[];
  fees?: Fees;
  maquinas?: Maquina[];
  custosMaquina?: Custo[];
  computerId?: string;
  horarioId?: string;
  patrimonioId?: string;
  nomeHistorico?: string;
  aCegas?: boolean;
  startTime?: string;
  endTime?: string;
  [campo: string]: unknown;
};
export type Fees = {
  overhead?: string;
  brands?: Record<string, Taxa[]>;
  brandStatus?: Record<string, string>;
  [campo: string]: unknown;
};
/** Uma taxa (vigência/condição) da bandeira, como a tela grava: os valores são o texto dos campos. */
export type Taxa = {
  start?: string;
  end?: string;
  mode?: string;
  from?: string;
  to?: string;
  mdr?: string;
  fixed?: string;
  advanceMode?: string;
  advance?: string;
  period?: string;
  days?: string;
  dayKind?: string;
  notes?: string;
  expenseId?: string;
  accountGroup?: string;
  operadoraIds?: string[];
  ativa?: boolean;
  [campo: string]: unknown;
};
export type Maquina = { id: string; apelido: string; modelo: string; serie: string; ativa: boolean };
export type Custo = {
  id: string;
  expenseId: string;
  tipo: string;
  descricao: string;
  cobrado: string;
  aplicaA: "todas" | string[];
  calculo: string;
  valor: number;
  periodicidade: string;
  faixa: string;
  faixaDe: number | null;
  faixaAte: number | null;
  faixaMedida: string;
  inicio: string;
  fim: string;
  obs: string;
};
/** O documento inteiro: uma lista por origem e as marcas (_computadoresPadrao, _papelProducao, _transferHistory). */
export type Hierarquia = Record<string, unknown>;
export type Origem =
  | "vendas"
  | "tipos-venda"
  | "bandeiras"
  | "operadoras"
  | "computadores"
  | "contas"
  | "despesas"
  | "mercadorias"
  | "retiradas";
export type Config = { title: string; color: string; code: string; flat?: boolean; singular?: string; plural?: string };
/** Só o que as rotinas usam do localStorage (getItem / setItem), para o teste poder trocar. */
export type Armazem = { getItem(k: string): string | null; setItem(k: string, v: string): void };

/* =============================== Configuração =============================== */

export const KEY = "cicluz-financial-hierarchy-v1";
// Configuração única de títulos, cores e hierarquia dos cadastros financeiros (window.groupConfig: lida por index.html e compras/ui.js).
export const GROUP_CONFIG: Record<Origem, Config> = {
  "tipos-venda": {
    title: "VND - Tipos de Venda",
    color: "#eab308",
    code: "",
    flat: true,
    singular: "tipo de venda",
    plural: "tipos de venda",
  },
  bandeiras: {
    title: "VND - Tipos de Bandeiras Cartões",
    color: "#eab308",
    code: "",
    flat: true,
    singular: "bandeira",
    plural: "bandeiras",
  },
  operadoras: {
    title: "VND - Tipos de Operadoras Cartões",
    color: "#eab308",
    code: "",
    flat: true,
    singular: "operadora",
    plural: "operadoras",
  },
  computadores: { title: "VND - Computadores", color: "#eab308", code: "VND" },
  contas: { title: "CNT - Grupos de Contas", color: "#f97316", code: "CNT" },
  vendas: { title: "VND - Grupos de Vendas", color: "#eab308", code: "VND" },
  retiradas: { title: "RET - Grupos de Retiradas", color: "#2563eb", code: "RET" },
  mercadorias: { title: "MER - Grupos de Mercadorias", color: "#22c55e", code: "MER" },
  despesas: { title: "DES - Grupos de Despesas", color: "#ef4444", code: "DES" },
};
export const ehOrigem = (k: string): k is Origem => Object.prototype.hasOwnProperty.call(GROUP_CONFIG, k);
export const configDe = (k: Origem): Config => GROUP_CONFIG[k];

/** A lista de uma origem (o documento guarda listas e marcas lado a lado). */
export const lista = (doc: Hierarquia, k: string) => doc[k] as No[];

/* =============================== Textos =============================== */

export const normalized = (s: string) =>
  s.normalize("NFD").replace(/[̀-ͯ⁠]/g, "").replace(/\s+/g, " ").trim().toUpperCase();
export const descendantCount = (node: { children?: unknown[] }): number =>
  ((node.children || []) as { children?: unknown[] }[]).reduce((total, child) => total + 1 + descendantCount(child), 0);
export const itemCountLabel = (node: { children?: unknown[] }) => {
  const total = descendantCount(node);
  return total + (total === 1 ? " item" : " itens");
};
/** Até 3 caracteres visíveis (um acento ou emoji conta como um). */
export const compactText = (value: unknown) =>
  Array.from(
    new Intl.Segmenter("pt-BR", { granularity: "grapheme" }).segment(String(value || "").trim()),
    (x) => x.segment,
  )
    .slice(0, 3)
    .join("");
/** A cor gravada no item (#rrggbb) ou a da origem. */
export const itemColor = (item: { color?: unknown } | null | undefined, padrao: string) =>
  /^#[0-9a-f]{6}$/i.test(String(item?.color || "")) ? (item!.color as string) : padrao;
/**
 * O nome como a tela mostra e grava: o computador em maiúsculas, o tipo de venda com a letra do código e o que está entre parênteses em
 * maiúsculas, o resto pela regra de nomes do sistema (formatSystemName, de base/financeiro/componentes.ts).
 */
export function formatName(key: string, value: unknown, filho: unknown, formatar: (v: unknown) => string) {
  if (key === "computadores" && filho) return String(value || "").toLocaleUpperCase("pt-BR");
  if (key === "tipos-venda")
    return formatar(value)
      .replace(/^([a-z])(?= -)/i, (m) => m.toUpperCase())
      .replace(/\([^)]*\)/g, (m) => m.toUpperCase());
  return formatar(value);
}
/** Referência de Custo de Despesas, Mercadorias e Retiradas: "valor/grupo", cada um fixo ou variável; o rótulo leva o código da origem. */
export const groupValueKinds = (code: string): [string, string][] => [
  ["", "Nenhuma"],
  ["variavel/variavel", "R$ VARIÁVEL / " + code + " - VARIÁVEL"],
  ["fixo/variavel", "R$ FIXO / " + code + " - VARIÁVEL"],
  ["variavel/fixo", "R$ VARIÁVEL / " + code + " - FIXO"],
  ["fixo/fixo", "R$ FIXO / " + code + " - FIXO"],
];
export const DOCUMENTOS = ["", "DOC/F", "DOC/NF", "DOC/F/NF"];
export const FINALIDADES = ["", "VENDA", "TRANSFORMAÇÃO"];

/* =============================== Carga ao abrir o site =============================== */

const IMPORT_REVISION = "cicluz-financial-import-complete-v3-ret";
export const MARCAS = [
  IMPORT_REVISION,
  "cicluz-financial-legacy-import-v1",
  "cicluz-taxas-na-bandeira-v1",
  "cicluz-investimento-anexo-a-v1",
  "cicluz-bandeiras-import-v1",
  "cicluz-operadoras-import-v1",
];

/**
 * Lê o documento do aparelho e roda, na mesma ordem e cada uma com a sua marca, as importações de uma vez só da tela antiga. Grava pelo
 * armazém (localStorage.setItem, que o base/sessao/sincronizacao.ts percebe). semente: as listas de partida (semente.json); tiGroups: os grupos da
 * tela plana antiga (index.html); novoId: o id sorteado (crypto.randomUUID). Erros de gravação são engolidos como na antiga (a marca só
 * fica se a gravação deu certo).
 */
export function carregarHierarquia(
  armazem: Armazem,
  {
    semente,
    tiGroups,
    novoId,
  }: { semente: Record<string, No[]>; tiGroups: Record<string, unknown>; novoId: () => string },
): Hierarquia {
  const clone = <T>(x: T): T => structuredClone(x);
  let fg: Hierarquia | null | undefined;
  try {
    fg = JSON.parse(armazem.getItem(KEY) || "null") as Hierarquia | null;
  } catch {
    /* fica sem documento */
  }
  if (!fg || typeof fg !== "object") fg = clone(semente) as Hierarquia;
  const doc = fg;
  const gravar = () => armazem.setItem(KEY, JSON.stringify(doc));
  // Reconcile the complete imported lists once, retaining edits, states and added records.
  if (!armazem.getItem(IMPORT_REVISION)) {
    for (const [key, seeds] of Object.entries(semente)) {
      if (!Array.isArray(doc[key])) doc[key] = [];
      for (const seed of seeds) {
        const group = lista(doc, key).find((g) => g.id === seed.id || normalized(g.name) === normalized(seed.name));
        if (!group) {
          lista(doc, key).push(clone(seed));
          continue;
        }
        if (!Array.isArray(group.children)) group.children = [];
        if (seed.directEntry) group.directEntry = true;
        for (const child of seed.children!)
          if (!group.children.some((c) => c.id === child.id || normalized(c.name) === normalized(child.name)))
            group.children.push(clone(child));
      }
    }
    try {
      gravar();
      armazem.setItem(IMPORT_REVISION, "1");
    } catch {
      /* como a antiga */
    }
  }
  // Preserve financial groups created in the earlier flat editor.
  if (!armazem.getItem("cicluz-financial-legacy-import-v1")) {
    for (const key of ["retiradas", "vendas", "mercadorias", "despesas"] as const) {
      const code = GROUP_CONFIG[key].code;
      const brutos = tiGroups[key];
      for (const raw of Array.isArray(brutos) ? (brutos as unknown[]) : []) {
        if (typeof raw !== "string") continue;
        const clean = raw.replace(new RegExp("^" + code + "\\s+", "i"), "").trim();
        if (!clean) continue;
        const split = clean.indexOf(" - "),
          groupName = split < 0 ? clean : clean.slice(0, split),
          childName = split < 0 ? "" : clean.slice(split + 3);
        let group = lista(doc, key).find((g) => normalized(g.name) === normalized(groupName));
        if (!group) {
          group = { id: novoId(), name: groupName, active: true, icon: 0, children: [] };
          lista(doc, key).push(group);
        }
        if (childName && !group.children!.some((c) => normalized(c.name) === normalized(childName)))
          group.children!.push({ id: novoId(), name: childName, active: true, icon: 0 });
      }
    }
    try {
      gravar();
      armazem.setItem("cicluz-financial-legacy-import-v1", "1");
    } catch {
      /* como a antiga */
    }
  }
  // VND - Computadores (24/11/2026): grupo › subgrupo. A lista plana da primeira versão vira subgrupos do grupo "Computadores"; os quatro
  // computadores de partida entram UMA vez por conjunto de dados (a marca mora no próprio documento).
  {
    const novoGrupo = (children: No[]): No => ({
      id: "computadores-grupo",
      name: "Computadores",
      active: true,
      icon: 0,
      children,
    });
    let mudou = false;
    if (!Array.isArray(doc["computadores"])) {
      doc["computadores"] = [novoGrupo([])];
      mudou = true;
    } else if (lista(doc, "computadores").some((item) => !Array.isArray(item.children))) {
      // eslint-disable-next-line @typescript-eslint/no-unused-vars -- tira os filhos do nó ao copiar
      doc["computadores"] = [novoGrupo(lista(doc, "computadores").map(({ children: _c, ...pc }) => pc as No))];
      mudou = true;
    }
    if (!doc["_computadoresPadrao"]) {
      const grupo =
        lista(doc, "computadores").find((g) => g.id === "computadores-grupo") || lista(doc, "computadores")[0];
      if (grupo) {
        ["TNP-PC-CXPDV-1", "TNP-PC-CXPDV-2", "TNP-PC-CXPDV-3", "TNP-PC-CXPDV-4"].forEach((nome, i) => {
          if (!(grupo.children || (grupo.children = [])).some((c) => normalized(c.name) === normalized(nome)))
            grupo.children.push({ id: "computadores-pc-" + (i + 1), name: nome, active: true, icon: 0 });
        });
        doc["_computadoresPadrao"] = true;
        mudou = true;
      }
    }
    if (mudou) {
      try {
        gravar();
      } catch {
        /* como a antiga */
      }
    }
  }
  for (const key of ["tipos-venda", "bandeiras", "operadoras"])
    if (!Array.isArray(doc[key])) {
      doc[key] = clone(semente[key]);
      try {
        gravar();
      } catch {
        /* como a antiga */
      }
    }
  // Taxas na BANDEIRA (Rodrigo, 28/11/2026): as vigências que estavam na operadora (fees.brands[id da bandeira]) passam para
  // bandeira.taxas, ligadas àquela operadora (operadoraIds) e com a situação dela (fees.brandStatus → ativa). Nada é apagado.
  if (!armazem.getItem("cicluz-taxas-na-bandeira-v1")) {
    let mudou = false;
    for (const op of (doc["operadoras"] as No[]) || [])
      for (const [bid, regras] of Object.entries(op.fees?.brands || {})) {
        const b = ((doc["bandeiras"] as No[]) || []).find((x) => x.id === bid);
        if (!b || !Array.isArray(regras) || !regras.length) continue;
        b.taxas = Array.isArray(b.taxas) ? b.taxas : [];
        for (const r of regras) {
          b.taxas.push({ ...r, operadoraIds: [op.id], ativa: op.fees?.brandStatus?.[bid] === "ativa" });
          mudou = true;
        }
      }
    let ok = true;
    if (mudou) {
      try {
        gravar();
      } catch {
        ok = false;
      }
    }
    if (ok)
      try {
        armazem.setItem("cicluz-taxas-na-bandeira-v1", "1");
      } catch {
        /* como a antiga */
      }
  }
  // Ficha do Produto (P-72, 02/12/2026): os grupos dos fabricados ganham o papel na produção e o nome novo (só se ainda têm o antigo).
  if (!doc["_papelProducao"]) {
    const papeis = [
      ["FAB. PRÓPRIA", "FAB. PRÓPRIA PROD FINAL", "final"],
      ["FAB. PRÓPRIA BASE", "FAB. PRÓPRIA PROD BASE", "base"],
    ] as const;
    for (const g of (doc["mercadorias"] as No[]) || []) {
      const p = papeis.find(
        ([antigo, novo]) =>
          normalized(String(g.name || "")) === normalized(antigo) ||
          normalized(String(g.name || "")) === normalized(novo),
      );
      if (!p || g.papelProducao) continue;
      g.papelProducao = p[2];
      if (normalized(String(g.name || "")) === normalized(p[0])) g.name = p[1];
    }
    doc["_papelProducao"] = true;
    try {
      gravar();
    } catch {
      /* como a antiga */
    }
  }
  // RET › INVESTIMENTO com os grupos do Anexo A do Formulário de Cadastro de Patrimônio (P-65, 29/11/2026).
  if (!armazem.getItem("cicluz-investimento-anexo-a-v1")) {
    const inv = ((doc["retiradas"] as No[]) || []).find((g) => g.id === "ret-g0");
    const seedInv = semente["retiradas"]!.find((g) => g.id === "ret-g0");
    if (inv && seedInv) {
      if (!Array.isArray(inv.children)) inv.children = [];
      const antes: Record<string, string> = {
        "ret-g0s0": "ELETRICO",
        "ret-g0s1": "HIDRÁULICO",
        "ret-g0s2": "EST. FISICA",
        "ret-g0s3": "MÁQ./EQUIP.",
        "ret-g0s4": "MOB./BALCÕES",
        "ret-g0s5": "UTEN./FERRA.",
      };
      for (const seed of seedInv.children!) {
        let c = inv.children.find((x) => x.id === seed.id);
        if (c && antes[c.id] && normalized(c.name) === normalized(antes[c.id]!)) c.name = seed.name;
        if (!c) c = inv.children.find((x) => normalized(x.name) === normalized(seed.name));
        if (!c) {
          inv.children.push(clone(seed));
          continue;
        }
        if (seed.usaPatrimonio === false && c.usaPatrimonio === undefined) c.usaPatrimonio = false;
      }
    }
    try {
      gravar();
      armazem.setItem("cicluz-investimento-anexo-a-v1", "1");
    } catch {
      /* como a antiga */
    }
  }
  if (!armazem.getItem("cicluz-bandeiras-import-v1")) {
    for (const seed of semente["bandeiras"]!)
      if (!lista(doc, "bandeiras").some((g) => g.id === seed.id || normalized(g.name) === normalized(seed.name)))
        lista(doc, "bandeiras").push(clone(seed));
    try {
      gravar();
      armazem.setItem("cicluz-bandeiras-import-v1", "1");
    } catch {
      /* como a antiga */
    }
  }
  if (!armazem.getItem("cicluz-operadoras-import-v1")) {
    for (const seed of semente["operadoras"]!)
      if (!lista(doc, "operadoras").some((g) => g.id === seed.id || normalized(g.name) === normalized(seed.name)))
        lista(doc, "operadoras").push(clone(seed));
    try {
      gravar();
      armazem.setItem("cicluz-operadoras-import-v1", "1");
    } catch {
      /* como a antiga */
    }
  }
  return doc;
}

/* =============================== window.CicluzGruposVendas =============================== */
// Horário dos caixas PDV (01/12/2026): leitura dos subgrupos de CAIXA PDV e a ligação ao horário, para compras/horarios-dos-caixas.js.

export function subgruposComHorarioAntigo(doc: Hierarquia) {
  const r: { grupoId: string; grupoNome: string; id: string; nome: string; startTime: string; endTime: string }[] = [];
  for (const g of (doc["vendas"] as No[]) || [])
    for (const s of g.children || [])
      if (s.startTime || s.endTime)
        r.push({
          grupoId: g.id,
          grupoNome: g.name,
          id: s.id,
          nome: s.name,
          startTime: s.startTime || "",
          endTime: s.endTime || "",
        });
  return r;
}
/** Tira o início e o fim antigos dos subgrupos (não grava: quem chama grava). */
export function limparHorarioAntigo(doc: Hierarquia, ids: string[]) {
  const alvo = new Set(ids);
  for (const g of (doc["vendas"] as No[]) || [])
    for (const s of g.children || [])
      if (alvo.has(s.id)) {
        delete s.startTime;
        delete s.endTime;
      }
}
export function subgruposDeCaixaPdv(doc: Hierarquia) {
  const g = ((doc["vendas"] as No[]) || []).find(
    (x) => x.active !== false && normalized(x.name) === normalized("CAIXA PDV"),
  );
  return g
    ? (g.children || [])
        .filter((s) => s.active !== false && /^[1-9][MT]$/i.test(String(s.name || "").trim()))
        .map((s) => ({ id: s.id, nome: String(s.name).trim().toUpperCase(), horarioId: s.horarioId || "" }))
    : [];
}
/** O subgrupo a ligar, se existe e ainda não tem horário (null: não liga; quem chama grava). */
export function subgrupoParaHorario(doc: Hierarquia, id: string): No | null {
  for (const x of (doc["vendas"] as No[]) || [])
    for (const s of x.children || [])
      if (s.id === id) {
        if (s.horarioId) return null;
        return s;
      }
  return null;
}

/* =============================== Lista =============================== */

/** Ativos primeiro; dentro de cada parte, pelo nome (A a Z, números em ordem) ou na ordem gravada (manual). */
export const ordered = <T extends { active?: boolean; name: string }>(pool: T[], manual: boolean) =>
  [...pool].sort(
    (a, b) =>
      Number(b.active !== false) - Number(a.active !== false) ||
      (manual ? 0 : a.name.localeCompare(b.name, "pt-BR", { numeric: true, sensitivity: "base" })),
  );

export type LinhaDaLista = { item: No; pai: No | null; rotulo: string };
export type GrupoDaLista = { grupo: No; rotulo: string; aberto: boolean; filhos: LinhaDaLista[] };
export type MontagemDaLista =
  | { modo: "complete"; linhas: LinhaDaLista[]; resumo: string; semResultado: boolean }
  | { modo: "grouped"; grupos: GrupoDaLista[]; resumo: string; semResultado: boolean };

/** O que a lista mostra (o render() da antiga): as linhas, o resumo do cabeçalho e se cabe o "Nenhum resultado encontrado.". */
export function montarLista(
  cfg: Config,
  groups: No[],
  { mode, query, manual, expanded }: { mode: string; query: string; manual: boolean; expanded: Set<string> },
): MontagemDaLista {
  const q = normalized(query);
  let shown = 0;
  let total = 0;
  for (const g of groups) total += g.children!.length + (g.directEntry || !g.children!.length ? 1 : 0);
  const resumoDe = () =>
    !groups.length
      ? cfg.flat
        ? "Nenhum registro cadastrado."
        : "Nenhum grupo cadastrado."
      : mode === "complete"
        ? shown + " de " + total + (cfg.flat ? " " + cfg.plural : " itens · " + groups.length + " grupos")
        : groups.length + " grupos · " + total + " itens na lista completa";
  if (mode === "complete") {
    const linhas: LinhaDaLista[] = [];
    for (const group of ordered(groups, manual)) {
      if (!group.children!.length || group.directEntry) {
        const label = (cfg.code + " " + group.name).trim();
        if (normalized(label).includes(q)) {
          linhas.push({ item: group, pai: null, rotulo: label });
          shown++;
        }
      }
      for (const item of ordered(group.children!, manual)) {
        const label = (cfg.code + " " + group.name).trim() + " - " + item.name;
        if (normalized(label).includes(q)) {
          linhas.push({ item, pai: group, rotulo: label });
          shown++;
        }
      }
    }
    return { modo: "complete", linhas, resumo: resumoDe(), semResultado: groups.length > 0 && !linhas.length };
  }
  const grupos: GrupoDaLista[] = [];
  for (const group of ordered(groups, manual)) {
    if (!normalized(group.name).includes(q) && !group.children!.some((c) => normalized(c.name).includes(q))) continue;
    const aberto = expanded.has(group.id) || Boolean(q);
    const filhos: LinhaDaLista[] = [];
    if (aberto)
      for (const child of ordered(group.children!, manual))
        if (!q || normalized(group.name).includes(q) || normalized(child.name).includes(q)) {
          filhos.push({ item: child, pai: group, rotulo: child.name });
          shown++;
        }
    grupos.push({ grupo: group, rotulo: cfg.code + " " + group.name, aberto, filhos });
  }
  return { modo: "grouped", grupos, resumo: resumoDe(), semResultado: groups.length > 0 && !grupos.length };
}

/** Arrastar e soltar (o pointerup da alça): põe o item no lugar do alvo, na ordem que a lista mostra. null: nada muda. */
export function reordenarPorAlvo(pool: No[], item: No, alvoId: string | undefined, manual: boolean): No[] | null {
  const from = pool.indexOf(item),
    to = pool.findIndex((x) => x.id === alvoId);
  if (alvoId === undefined || to < 0 || from === to || pool[to]!.active !== item.active) return null;
  const next = ordered(pool, manual);
  const a = next.indexOf(item),
    b = next.findIndex((x) => x.id === alvoId);
  next.splice(a, 1);
  next.splice(b, 0, item);
  return next;
}
/** Arrastar contínuo (enableContinuousReorder): a ordem em que as linhas ficaram na tela; quem não aparece vai para o fim. */
export function reordenarPorPosicoes(pool: No[], ids: string[]) {
  const positions = new Map(ids.map((id, i) => [id, i]));
  return [...pool].sort((a, b) => (positions.get(a.id) ?? 9999) - (positions.get(b.id) ?? 9999));
}

/* =============================== Excluir com transferência =============================== */

/** Para onde as informações podem ir: os grupos ativos (excluir grupo) ou os subgrupos ativos de grupos ativos (excluir subgrupo). */
export function destinosDaTransferencia(groups: No[], item: No, pai: No | null) {
  const candidates: { label: string; node: No }[] = [];
  for (const group of groups) {
    if (!pai) {
      if (group !== item && group.active !== false) candidates.push({ label: group.name, node: group });
    } else
      for (const child of group.children || [])
        if (child !== item && child.active !== false && group.active !== false)
          candidates.push({ label: group.name + " / " + child.name, node: child });
  }
  return candidates;
}
/** Transfere (os subgrupos de um grupo vão para o destino), tira da lista e guarda o registro no histórico do documento. */
export function transferir(doc: Hierarquia, key: string, item: No, pai: No | null, destino: No, registro: unknown) {
  if (!pai) destino.children!.push(...item.children!);
  const pool = pai ? pai.children! : lista(doc, key);
  pool.splice(pool.indexOf(item), 1);
  ((doc["_transferHistory"] as unknown[]) || (doc["_transferHistory"] = [])).push(registro);
}

/* =============================== Cadastro: o que se grava =============================== */

export type CamposDoCadastro = {
  identityMode: string;
  sigla: string;
  color: string;
  fees?: Fees | null;
  taxas?: Taxa[] | null;
  maquinas?: Maquina[] | null;
  custosMaquina?: Custo[] | null;
  name: string;
  active: boolean;
  icon: Icone;
  document: string;
  valueKind?: string | null;
  vendas?: {
    computerId: string;
    horarioId: string;
    patrimonioId: string;
    nomeHistorico: string;
    aCegas: boolean;
  } | null;
  saleTypeId?: string | null;
  usaPatrimonio?: boolean | null;
  purpose?: string | null;
};
/** O objeto gravado, com os campos na mesma ordem da antiga (a ordem das chaves do JSON depende disto). */
export function valorDoCadastro(c: CamposDoCadastro): Record<string, unknown> {
  return {
    ...{ identityMode: c.identityMode, sigla: compactText(c.sigla), color: c.color },
    ...(c.fees ? { fees: c.fees } : {}),
    ...(Array.isArray(c.taxas) ? { taxas: c.taxas } : {}),
    ...(c.maquinas ? { maquinas: c.maquinas, custosMaquina: c.custosMaquina } : {}),
    name: c.name,
    active: c.active,
    icon: c.icon,
    document: c.document,
    ...(c.valueKind != null ? { valueKind: c.valueKind } : {}),
    ...(c.vendas ? c.vendas : {}),
    ...(c.saleTypeId != null ? { saleTypeId: c.saleTypeId } : {}),
    ...(c.usaPatrimonio != null ? { usaPatrimonio: c.usaPatrimonio } : {}),
    ...(c.purpose != null ? { purpose: c.purpose } : {}),
  };
}
/** O nome já existe no mesmo nível (sem diferença de acento, espaço ou maiúscula)? */
export const nomeRepetido = (pool: No[], item: No | null, next: string) =>
  pool.some((g) => g !== item && normalized(g.name) === normalized(next));
/**
 * Grava o cadastro no documento: o item editado recebe os campos (os novos entram no fim), os subgrupos escolhidos recebem a Referência de
 * Custo e as cópias das taxas entram no fim das bandeiras escolhidas. Item novo entra no fim do nível, com id novo (e children, se grupo).
 */
export function aplicarCadastro(
  pool: No[],
  item: No | null,
  pai: No | null,
  value: Record<string, unknown>,
  {
    applyIds,
    copias,
    novoId,
  }: { applyIds?: Set<string> | null; copias: { alvo: No; taxa: Taxa }[]; novoId: () => string },
) {
  if (item) {
    Object.assign(item, value);
    const vk = value["valueKind"];
    if (vk && applyIds?.size)
      for (const sub of item.children || []) if (applyIds.has(sub.id)) sub.valueKind = vk as string;
  } else pool.push({ id: novoId(), ...value, ...(!pai ? { children: [] } : {}) } as unknown as No);
  for (const { alvo, taxa } of copias) alvo.taxas = [...(alvo.taxas || []), taxa];
}

/* =============================== Taxas da bandeira (regra financeira: idêntica à antiga) =============================== */

export const MODALIDADES = [
  "Selecione",
  "Débito",
  "Crédito à vista",
  "Crédito parcelado lojista",
  "Crédito parcelado emissor",
  "Voucher / Benefícios",
  "Pix",
  "Dinheiro",
  "Outra",
];
export const ANTECIPACOES = ["Não configurada", "Sem antecipação", "Taxa separada", "Incluída na taxa administrativa"];
export const PERIODICIDADES = ["Selecione", "Ao dia", "Ao mês", "Por operação"];
export const CONTAGENS = ["Selecione", "Dias úteis", "Dias corridos"];
/** Os campos da taxa, na ordem em que a tela os lê e grava (a ordem das chaves do JSON). */
export const CAMPOS_DA_TAXA = [
  "start",
  "end",
  "mode",
  "from",
  "to",
  "mdr",
  "fixed",
  "advanceMode",
  "advance",
  "period",
  "days",
  "dayKind",
  "notes",
  "expenseId",
  "accountGroup",
  "operadoraIds",
] as const;
const PARCELADO = ["Crédito parcelado lojista", "Crédito parcelado emissor"];
const semValor = (v: unknown) => v === undefined || v === null || String(v).trim() === "" || v === "Selecione";

/** A taxa como está nos campos: a Tarifa com "R$" vira número em texto (moneyNumber), o resto fica como está; a chave Ativa por último. */
export function lerTaxa(
  valores: Record<(typeof CAMPOS_DA_TAXA)[number], unknown>,
  ativa: boolean,
  moneyNumber: (t: string) => number,
): Taxa {
  return {
    ...Object.fromEntries(
      CAMPOS_DA_TAXA.map((k) => {
        const v = valores[k];
        return [
          k,
          k === "operadoraIds" ? v : k === "fixed" && String(v).includes("R$") ? String(moneyNumber(v as string)) : v,
        ];
      }),
    ),
    ativa,
  } as Taxa;
}
/** O que falta para a taxa poder ficar Ativa (os nomes dos campos, na ordem da tela). */
export function faltaNaTaxa(v: Taxa) {
  const f: string[] = [];
  if (!(v.operadoraIds || []).length) f.push(GROUP_CONFIG.operadoras.title);
  for (const [k, n] of [
    ["start", "Início da vigência"],
    ["mode", "Modalidade"],
    ["mdr", "Taxa administrativa / MDR"],
    ["fixed", "Tarifa por transação"],
    ["advanceMode", "Antecipação"],
    ["days", "Prazo de recebimento"],
    ["dayKind", "Contagem do prazo"],
    ["expenseId", GROUP_CONFIG.despesas.title],
    ["accountGroup", GROUP_CONFIG.contas.title],
  ] as const)
    if (semValor(v[k]) || (k === "advanceMode" && v[k] === "Não configurada")) f.push(n);
  if (PARCELADO.includes(v.mode as string)) {
    if (semValor(v.from)) f.push("Parcelas de");
    if (semValor(v.to)) f.push("Parcelas até");
  }
  if (v.advanceMode === "Taxa separada") {
    if (semValor(v.advance)) f.push("Taxa de antecipação");
    if (semValor(v.period)) f.push("Periodicidade da antecipação");
  }
  return f;
}
/** Mesma modalidade, operadora em comum, parcelas e vigências cruzadas: conflito (vale também para a cópia na outra bandeira). */
export const sobrepoe = (x: Taxa, v: Taxa) =>
  x.mode === v.mode &&
  (x.operadoraIds || []).some((id) => (v.operadoraIds || []).includes(id)) &&
  Number(x.from || 1) <= Number(v.to || 1) &&
  Number(v.from || 1) <= Number(x.to || 1) &&
  (x.start as string) <= (v.end || "9999-12-31") &&
  (v.start as string) <= (x.end || "9999-12-31");
/** Confere as taxas da bandeira (readBrandFees): a lista pronta ou a mensagem do primeiro problema ("Taxa N: ..." com mais de uma). */
export function validarTaxas(lidas: Taxa[]): Taxa[] | string {
  const values: Taxa[] = [];
  for (const [i, v] of lidas.entries()) {
    let problem = "";
    if (!v.expenseId) problem = "Selecione o Grupo de Despesa para classificar o abatimento.";
    else if (!v.start) problem = "Informe o início da vigência.";
    else if (v.end && v.end < v.start) problem = "O fim deve ser igual ou posterior ao início.";
    else if (!v.mode || v.mode === "Selecione") problem = "Selecione a modalidade.";
    else if ((v.from && !v.to) || (!v.from && v.to) || (v.from && (+v.from < 1 || +(v.to as string) < +v.from)))
      problem = "Informe uma faixa válida de parcelas.";
    else if (v.advanceMode === "Taxa separada" && (!v.advance || !v.period || v.period === "Selecione"))
      problem = "Informe a taxa e a periodicidade da antecipação.";
    else if (v.advance && v.advanceMode !== "Taxa separada")
      problem = "Selecione Taxa separada para informar antecipação adicional.";
    if (!problem && values.some((x) => sobrepoe(x, v)))
      problem = "Há taxas com vigências e parcelas sobrepostas nesta modalidade para a mesma operadora.";
    if (!problem && v.ativa) {
      const f = faltaNaTaxa(v);
      if (f.length) problem = "Para ficar Ativa, falta: " + f.join(", ") + ".";
    }
    if (problem) return (lidas.length > 1 ? "Taxa " + (i + 1) + ": " : "") + problem;
    values.push(v);
  }
  return values;
}
/**
 * As cópias das taxas com "Vincular a outras bandeiras" = Sim (readBrandCopies): uma cópia independente por bandeira escolhida, ou a
 * mensagem do primeiro problema. alvos null: a taxa não vincula. nomeDe: o nome da bandeira como a tela mostra.
 */
export function copiasDasTaxas(
  entradas: { alvos: string[] | null; taxa: Taxa }[],
  bandeiras: No[],
  nomeDe: (b: No) => string,
): { alvo: No; taxa: Taxa }[] | string {
  const copias: { alvo: No; taxa: Taxa }[] = [];
  for (const [i, entrada] of entradas.entries()) {
    const alvos = entrada.alvos;
    if (alvos === null) continue;
    const pre = entradas.length > 1 ? "Taxa " + (i + 1) + ": " : "";
    const M = (t: string) => (pre ? pre + t : t[0]!.toUpperCase() + t.slice(1));
    if (!alvos.length)
      return M("escolha ao menos uma bandeira em Associações, ou desligue Vincular a outras bandeiras.");
    const v = entrada.taxa;
    for (const id of alvos) {
      const alvo = bandeiras.find((b) => b.id === id);
      if (!alvo) continue;
      const ja = [...(alvo.taxas || []), ...copias.filter((c) => c.alvo === alvo).map((c) => c.taxa)];
      if (ja.some((x) => sobrepoe(x, v)))
        return M(
          "a bandeira " +
            nomeDe(alvo) +
            " já tem uma taxa com vigência e parcelas sobrepostas nesta modalidade para a mesma operadora.",
        );
      copias.push({ alvo, taxa: structuredClone(v) });
    }
  }
  return copias;
}

/* =============================== Operadora: máquinas e custos (dist/financeiro/operadoras-etapas.js) =============================== */

export const ETAPAS = ["Dados da operadora", "Cadastro das máquinas", "Custo das máquinas"];
export const TIPOS_DE_CUSTO = [
  "Aluguel da máquina",
  "Mensalidade ou assinatura",
  "Taxa de adesão ou ativação",
  "Instalação ou envio",
  "Manutenção ou suporte",
  "Taxa por inatividade (máquina sem uso)",
  "Seguro ou proteção",
  "Multa de cancelamento ou devolução",
  "Bobinas e insumos",
  "Outro custo",
];
export const PERIODOS: [string, string][] = [
  ["mes", "Por mês"],
  ["ano", "Por ano"],
  ["dia", "Por dia"],
  ["unica", "Uma única vez"],
  ["transacao", "Por transação"],
];
export const COBRADO: [string, string][] = [
  ["maquina", "Por máquina"],
  ["operadora", "Operadora toda"],
];
export const CALCULO: [string, string][] = [
  ["reais", "Valor fixo (R$)"],
  ["percentual", "% do faturamento"],
];
export const FAIXAS: [string, string][] = [
  ["sem", "Sem faixa (vale sempre)"],
  ["maquina", "Faturamento da máquina"],
  ["operadora", "Faturamento total da operadora"],
];
export const MEDIDA: [string, string][] = [
  ["mes", "no mês"],
  ["ano", "no ano"],
];
/** Os botões de adicionar custo: [tipo, rótulo curto]. */
export const CUSTOS_RAPIDOS: [string, string][] = [
  ["Aluguel da máquina", "Aluguel"],
  ["Mensalidade ou assinatura", "Mensalidade"],
  ["Taxa de adesão ou ativação", "Adesão"],
  ["Instalação ou envio", "Instalação"],
  ["Outro custo", "Outro custo"],
];
export const rot = (lista: [string, string][], v: string) => (lista.find((x) => x[0] === v) || ["", v])[1];
export const tira = (t: unknown) =>
  String(t || "")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLocaleLowerCase("pt-BR")
    .trim();
export const moeda = (n: number) => Number(n).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
export const dataBR = (iso: string) => (iso ? iso.split("-").reverse().join("/") : "");
/** "R$ 1.234,56" → 1234.56; vazio → null; texto que não é número → NaN. */
export const numero = (txt: unknown) => {
  const s = String(txt == null ? "" : txt).trim();
  if (!s) return null;
  const n = Number(s.replace(/R\$|\s|\./g, "").replace(",", "."));
  return Number.isFinite(n) ? n : NaN;
};
/** "0,5%" → 0.5; vazio → null; texto que não é número → NaN. */
export const percentual = (txt: unknown) => {
  const s = String(txt == null ? "" : txt)
    .replace("%", "")
    .trim();
  if (!s) return null;
  const n = Number(s.replace(",", "."));
  return Number.isFinite(n) ? n : NaN;
};

export type Erro = { erro: string; foco: { i: number; campo: string } };
/** A máquina como está nos campos. */
export type MaquinaNaTela = { id: string; apelido: string; modelo: string; serie: string; ativa: boolean };
/** Confere e devolve as máquinas prontas, ou o erro com o campo a focar. */
export function lerMaquinas(linhas: MaquinaNaTela[]): Maquina[] | Erro {
  const vistos = new Set<string>();
  const saida: Maquina[] = [];
  for (const [i, e] of linhas.entries()) {
    const apelido = e.apelido.trim().replace(/\s+/g, " ");
    const serie = e.serie.trim();
    if (!apelido)
      return {
        erro: "Informe o apelido de cada máquina (ou remova a linha em branco).",
        foco: { i, campo: "apelido" },
      };
    if (vistos.has("a:" + tira(apelido)))
      return {
        erro: 'Há duas máquinas com o apelido "' + apelido + '". Use apelidos diferentes.',
        foco: { i, campo: "apelido" },
      };
    vistos.add("a:" + tira(apelido));
    if (serie) {
      if (vistos.has("s:" + tira(serie)))
        return { erro: 'O número de série "' + serie + '" aparece em duas máquinas.', foco: { i, campo: "serie" } };
      vistos.add("s:" + tira(serie));
    }
    saida.push({ id: e.id, apelido, modelo: e.modelo.trim(), serie, ativa: e.ativa });
  }
  return saida;
}
/** O custo como está nos campos (aplicaA é o estado do custo: "todas" ou os ids das máquinas). */
export type CustoNaTela = {
  id: string;
  aplicaA: "todas" | string[];
  tipo: string;
  grupoDes: string;
  descricao: string;
  cobrado: string;
  calculo: string;
  valorReais: string;
  valorPerc: string;
  periodo: string;
  faixa: string;
  faixaDe: string;
  faixaAte: string;
  medida: string;
  inicio: string;
  fim: string;
  obs: string;
};
/** Confere e devolve os custos prontos, ou o erro com o campo a focar. */
export function lerCustos(cartoes: CustoNaTela[]): Custo[] | Erro {
  const saida: Custo[] = [];
  for (const [i, e] of cartoes.entries()) {
    const tipo = e.tipo;
    const perc = e.calculo === "percentual";
    const descricao = e.descricao.trim();
    if (tipo === "Outro custo" && !descricao)
      return { erro: 'Diga qual é o custo em "Outro custo".', foco: { i, campo: "descricao" } };
    const nome = tipo === "Outro custo" ? descricao : tipo;
    if (!e.grupoDes)
      return {
        erro: nome + ": selecione o Grupo de Despesa para classificar o custo.",
        foco: { i, campo: "grupoDes" },
      };
    const valor = perc ? percentual(e.valorPerc) : numero(e.valorReais);
    if (valor == null || Number.isNaN(valor) || valor < 0)
      return {
        erro: nome + ": informe o valor (zero significa isento).",
        foco: { i, campo: perc ? "valorPerc" : "valorReais" },
      };
    if (perc && valor > 100)
      return { erro: nome + ": o percentual não pode passar de 100%.", foco: { i, campo: "valorPerc" } };
    if (!e.inicio) return { erro: nome + ": informe o início da vigência.", foco: { i, campo: "inicio" } };
    if (e.fim && e.fim < e.inicio)
      return { erro: nome + ": o fim da vigência deve ser igual ou posterior ao início.", foco: { i, campo: "fim" } };
    let de: number | null = null;
    let ate: number | null = null;
    if (e.faixa !== "sem") {
      de = numero(e.faixaDe);
      ate = numero(e.faixaAte);
      if ((de != null && Number.isNaN(de)) || (ate != null && Number.isNaN(ate)))
        return { erro: nome + ": faixa de faturamento inválida.", foco: { i, campo: "faixaDe" } };
      if (de == null && ate == null)
        return {
          erro: nome + ': informe o faturamento "a partir de" e/ou "até" da faixa, ou escolha "Sem faixa".',
          foco: { i, campo: "faixaDe" },
        };
      if (de != null && ate != null && ate < de)
        return {
          erro: nome + ': o faturamento "até" deve ser maior ou igual ao "a partir de".',
          foco: { i, campo: "faixaAte" },
        };
    }
    saida.push({
      id: e.id,
      expenseId: e.grupoDes,
      tipo,
      descricao: tipo === "Outro custo" ? descricao : "",
      cobrado: e.cobrado,
      aplicaA: e.cobrado === "maquina" ? (e.aplicaA === "todas" ? "todas" : e.aplicaA.slice()) : "todas",
      calculo: e.calculo,
      valor,
      periodicidade: e.periodo,
      faixa: e.faixa,
      faixaDe: de,
      faixaAte: ate,
      faixaMedida: e.faixa === "sem" ? "mes" : e.medida,
      inicio: e.inicio,
      fim: e.fim,
      obs: e.obs.trim(),
    });
  }
  // Dois custos do mesmo tipo, com vigência e faixa sobrepostas para as mesmas máquinas, são ambíguos (mesma ideia das taxas das bandeiras).
  const cruza = (
    a1: number | string | null,
    a2: number | string | null,
    b1: number | string | null,
    b2: number | string | null,
  ) =>
    (a1 == null ? -Infinity : a1) <= (b2 == null ? Infinity : b2) &&
    (b1 == null ? -Infinity : b1) <= (a2 == null ? Infinity : a2);
  const mesmasMaquinas = (x: Custo, y: Custo) =>
    x.cobrado !== y.cobrado
      ? false
      : x.cobrado === "operadora" ||
        x.aplicaA === "todas" ||
        y.aplicaA === "todas" ||
        (x.aplicaA as string[]).some((id) => (y.aplicaA as string[]).includes(id));
  for (let i = 0; i < saida.length; i++)
    for (let j = i + 1; j < saida.length; j++) {
      const x = saida[i]!;
      const y = saida[j]!;
      const mesmoCusto =
        x.tipo === y.tipo &&
        (x.tipo !== "Outro custo" || tira(x.descricao) === tira(y.descricao)) &&
        x.periodicidade === y.periodicidade;
      if (!mesmoCusto || !mesmasMaquinas(x, y) || x.faixa !== y.faixa) continue;
      if (
        cruza(x.inicio, x.fim || "9999-12-31", y.inicio, y.fim || "9999-12-31") &&
        (x.faixa === "sem" || (x.faixaMedida === y.faixaMedida && cruza(x.faixaDe, x.faixaAte, y.faixaDe, y.faixaAte)))
      )
        return {
          erro:
            (x.tipo === "Outro custo" ? x.descricao : x.tipo) +
            ": há dois custos iguais com vigência" +
            (x.faixa === "sem" ? "" : " e faixa de faturamento") +
            " sobrepostas. Ajuste as datas ou as faixas.",
          foco: { i: j, campo: "valorReais" },
        };
    }
  return saida;
}
/** As máquinas que pagam o custo, depois de a lista de máquinas mudar (some a que saiu; sem nenhuma, volta a "todas"). */
export function ajustarAplicaA(aplicaA: "todas" | string[], ids: string[]): "todas" | string[] {
  if (aplicaA === "todas") return aplicaA;
  const vivos = new Set(ids);
  const r = aplicaA.filter((id) => vivos.has(id));
  return r.length ? r : "todas";
}
/** O resumo do custo, embaixo do título (o atualizar() da antiga). */
export function resumoDoCusto(c: Omit<CustoNaTela, "id" | "grupoDes" | "obs">) {
  const perc = c.calculo === "percentual";
  const comFaixa = c.faixa !== "sem";
  const v = perc ? percentual(c.valorPerc) : numero(c.valorReais);
  const nomeCusto = c.tipo === "Outro custo" ? c.descricao.trim() || "Outro custo" : c.tipo;
  const partes = [
    nomeCusto +
      " · " +
      (v == null || Number.isNaN(v)
        ? "valor a informar"
        : perc
          ? String(v).replace(".", ",") + "% do faturamento"
          : moeda(v)) +
      " " +
      rot(PERIODOS, c.periodo).toLocaleLowerCase("pt-BR"),
  ];
  partes.push(
    c.cobrado === "maquina"
      ? c.aplicaA === "todas"
        ? "por máquina (todas)"
        : "por máquina (" + c.aplicaA.length + " escolhida" + (c.aplicaA.length === 1 ? "" : "s") + ")"
      : "operadora toda",
  );
  if (comFaixa) {
    const de = numero(c.faixaDe);
    const ate = numero(c.faixaAte);
    partes.push(
      "faturamento " +
        (c.faixa === "maquina" ? "da máquina" : "total") +
        " " +
        (de != null && ate != null
          ? "de " + moeda(de) + " a " + moeda(ate)
          : de != null
            ? "a partir de " + moeda(de)
            : ate != null
              ? "até " + moeda(ate)
              : "a definir") +
        " " +
        rot(MEDIDA, c.medida),
    );
  }
  if (c.inicio) partes.push("desde " + dataBR(c.inicio) + (c.fim ? " até " + dataBR(c.fim) : ""));
  return partes.join(" · ");
}

/**
 * window.CicluzGruposVendas com a mesma interface da antiga. doc: o documento em memória; persistir: grava e avisa se não deu (o
 * persistGroups da antiga, usado por definirHorario); gravarCalado: grava sem avisar (o de limparHorarioAntigo).
 */
export function ponteGruposVendas(doc: () => Hierarquia, persistir: () => boolean, gravarCalado: () => boolean) {
  return {
    /* Início e fim antigos do subgrupo (01/12/2026): nada mais os lê; compras/horarios-dos-caixas.js os move para uma chave de cópia. */
    subgruposComHorarioAntigo: () => subgruposComHorarioAntigo(doc()),
    limparHorarioAntigo(ids: string[]) {
      limparHorarioAntigo(doc(), ids);
      return gravarCalado();
    },
    subgruposDeCaixaPdv: () => subgruposDeCaixaPdv(doc()),
    /** Só preenche subgrupo SEM horário. */
    definirHorario(id: string, horarioId: string) {
      const s = subgrupoParaHorario(doc(), id);
      if (!s) return false;
      s.horarioId = horarioId;
      return persistir();
    },
  };
}
