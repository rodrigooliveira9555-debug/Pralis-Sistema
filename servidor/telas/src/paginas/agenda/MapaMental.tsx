import { AgendaExibicao as E, AgendaMapa as L, AgendaRegras as R } from "@cicluz/shared";
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent,
  type ReactNode,
} from "react";
import { CampoTexto, Quadro } from "../../ds/Pecas";
import { temaSalvo } from "../../tema/tema";
import {
  atividadeNova,
  atividadeParaApi,
  CONCLUIDO,
  novoId,
  useAgendaAberta,
  type Item,
  type Lista,
  type Mudanca,
  type Resultado,
} from "./dados";
import { JanelaAcao, Selecao, TRACO } from "./pecas";

// Agenda › Mapa mental em React (parte A5; era dist/agenda/mapa-mental.js), no funcionamento do XMind: raiz → grupos (lista, data,
// responsável, prioridade, coluna ou etiqueta) → compromissos → atividades. É uma visão da Agenda: mexer no mapa muda o compromisso.
// Teclado: setas, Tab (subtópico), Enter (irmão), F2 (renomear), Espaço (concluir), Delete, Ctrl+/ (recolher), + − 0 (zoom).
// Arrastar leva para outro grupo; relações (linhas tracejadas) ligam compromissos. Exporta PNG, SVG e os tópicos (.md); por isso o
// desenho é todo SVG, com as cores escritas nele. A posição dos nós vem do shared (agenda/mapa-layout.ts).

const PREF = "cicluz-agenda-mapa"; // preferência do aparelho, a mesma do site
const FONTE = "Montserrat, Arial, sans-serif";
const CORES = ["#7c3aed", "#2563eb", "#16a34a", "#ea580c", "#db2777", "#0891b2", "#ca8a04"];
const COR_PRIORIDADE: Record<string, string> = {
  "muito-alta": "#dc2626",
  alta: "#ea580c",
  normal: "#7c3aed",
  baixa: "#0891b2",
  "muito-baixa": "#71717a",
};
const SINAL: Record<string, string> = { "muito-alta": "!!!", alta: "!!", baixa: "↓", "muito-baixa": "↓↓" };
const AGRUPAMENTOS = [
  ["lista", "Lista"],
  ["data", "Data"],
  ["responsavel", "Responsável"],
  ["prioridade", "Prioridade"],
  ["coluna", "Coluna do Kanban"],
  ["etiqueta", "Etiqueta"],
] as const;

type Extra = {
  listaId?: string;
  data?: string;
  prioridade?: string;
  colunaId?: string;
  pessoas?: Item["pessoas"];
  etiquetas?: string[];
};
/** `extra`: com o que nasce um compromisso criado neste grupo (null = aqui não se cria). `soltar`: o que muda ao arrastar para cá. */
type Grupo = {
  chave: string;
  titulo: string;
  cor: string;
  extra: Extra | null;
  soltar: Mudanca | null;
  lista?: Lista;
  sempre?: boolean;
  de: (i: Item) => boolean;
};
type Marca = { tipo: "prioridade" | "bandeira" | "nota"; texto: string; cor: string };
type No = {
  id: string;
  tipo: "raiz" | "grupo" | "item" | "sub";
  titulo: string;
  cor: string;
  corLista: string;
  grupo?: Grupo;
  item?: Item;
  sub?: Item["subtarefas"][number];
  meta: string;
  atrasado: boolean;
  marcas: Marca[];
  filhos: No[];
  linhas: string[];
  w: number;
  h: number;
};
type Prefs = { estrutura: string; agrupar: string; concluidos: boolean; recolhidos: string[] };
type Camera = { x: number; y: number; z: number };

const ESTILO = {
  raiz: { peso: 700, corpo: 17, linha: 22, padX: 20, padY: 13, max: 260, rx: 16, icone: 0, meta: 0 },
  grupo: { peso: 600, corpo: 14, linha: 18, padX: 14, padY: 9, max: 210, rx: 10, icone: 0, meta: 0 },
  item: { peso: 600, corpo: 13, linha: 17, padX: 12, padY: 8, max: 220, rx: 10, icone: 22, meta: 15 },
  sub: { peso: 500, corpo: 12, linha: 16, padX: 10, padY: 6, max: 200, rx: 8, icone: 20, meta: 0 },
};
const papel = document.createElement("canvas").getContext("2d");
const medidor = (peso: number, corpo: number) => (t: string) => {
  if (!papel) return t.length * corpo * 0.6;
  papel.font = `${peso} ${corpo}px ${FONTE}`;
  return papel.measureText(t).width;
};
function medir(n: No) {
  const e = ESTILO[n.tipo];
  const m = medidor(e.peso, e.corpo);
  n.linhas = L.quebrar(n.titulo, e.max, m, n.tipo === "raiz" ? 2 : 3);
  const largura = Math.max(...n.linhas.map(m), n.meta ? Math.min(e.max, medidor(500, 11)(n.meta)) : 0, 20);
  n.w = Math.ceil(largura + e.padX * 2 + e.icone + n.marcas.length * 22);
  n.h = Math.ceil(n.linhas.length * e.linha + e.padY * 2 + (n.meta ? e.meta : 0));
  n.filhos.forEach(medir);
}
const no = (x: Partial<No> & Pick<No, "id" | "tipo" | "titulo" | "cor">): No => ({
  corLista: x.cor,
  meta: "",
  atrasado: false,
  marcas: [],
  filhos: [],
  linhas: [],
  w: 0,
  h: 0,
  ...x,
});
function achar(n: No, id: string): No | null {
  if (n.id === id) return n;
  for (const f of n.filhos) {
    const r = achar(f, id);
    if (r) return r;
  }
  return null;
}
function paiDe(n: No, id: string): No | null {
  for (const f of n.filhos) {
    if (f.id === id) return n;
    const r = paiDe(f, id);
    if (r) return r;
  }
  return null;
}
function lerPrefs(): Prefs {
  const padrao: Prefs = { estrutura: "mapa", agrupar: "lista", concluidos: false, recolhidos: [] };
  try {
    return { ...padrao, ...(JSON.parse(localStorage.getItem(PREF) ?? "{}") as Partial<Prefs>) };
  } catch {
    return padrao;
  }
}
/** Cópia sem o id: no destino, o servidor dá outro. */
function semId<T extends { id?: unknown }>(x: T): Omit<T, "id"> {
  const copia = { ...x };
  delete copia.id;
  return copia;
}
const tema = () =>
  temaSalvo() === "sombra"
    ? {
        fundo: "#1c1b21",
        cartao: "#2a2930",
        texto: "#ececf1",
        suave: "#a1a1aa",
        linhaSub: "#4a4952",
        destaque: "#facc15",
      }
    : {
        fundo: "#fafafb",
        cartao: "#ffffff",
        texto: "#27272a",
        suave: "#71717a",
        linhaSub: "#d4d4d8",
        destaque: "#f59e0b",
      };

function curva(l: L.Ligacao): string {
  const mx = (l.x1 + l.x2) / 2;
  const my = (l.y1 + l.y2) / 2;
  if (l.tipo === "curva") return `M${l.x1},${l.y1} C${mx},${l.y1} ${mx},${l.y2} ${l.x2},${l.y2}`;
  if (l.tipo === "cotovelo-v") return `M${l.x1},${l.y1} V${my} H${l.x2} V${l.y2}`;
  if (l.tipo === "cotovelo-h") return `M${l.x1},${l.y1} V${l.y2} H${l.x2}`;
  return `M${l.x1},${l.y1} L${l.x2},${l.y2}`;
}
const cssId = (id: string) => "mm-" + id.replace(/[^a-zA-Z0-9_-]/g, "_");

type Gesto =
  | { tipo: "pinca"; dist: number }
  | { tipo: "mover"; x0: number; y0: number; cx: number; cy: number }
  | { tipo: "no" | "relacao"; id: string; acao: string; x0: number; y0: number; arrastando: boolean };

export function MapaMental(p: {
  itens: Item[];
  titulo: string;
  /** Cria um compromisso com o que a visão aberta e o grupo dizem. */
  aoCriar: (titulo: string, extra: Extra) => Promise<Resultado>;
  aoAbrir: (i: Item) => void;
  aoAvisar: (t: string) => void;
  /** O mesmo caminho da lista: sem tela ligada, a atividade pede a prova. */
  aoConcluirAtividade: (i: Item, s: Item["subtarefas"][number]) => void;
}) {
  const a = useAgendaAberta();
  const [prefs, setPrefs] = useState(lerPrefs);
  const [selecionado, setSelecionado] = useState("raiz");
  const [foco, setFoco] = useState("");
  const [busca, setBusca] = useState("");
  const [relacaoDe, setRelacaoDe] = useState("");
  const [relacaoSel, setRelacaoSel] = useState("");
  const [camera, setCamera] = useState<Camera>({ x: 0, y: 0, z: 1 });
  const [arrasto, setArrasto] = useState<{ id: string; dx: number; dy: number; alvo: string } | null>(null);
  const [edicao, setEdicao] = useState<{
    x: number;
    y: number;
    w: number;
    valor: string;
    confirmar: (v: string) => Promise<Resultado>;
  } | null>(null);
  const [excluindo, setExcluindo] = useState<No | null>(null);
  const [nomeando, setNomeando] = useState<{ id: string; rotulo: string } | null>(null);
  const tela = useRef<HTMLDivElement | null>(null);
  const svg = useRef<SVGSVGElement | null>(null);
  const ponteiros = useRef(new Map<number, { x: number; y: number }>());
  const gesto = useRef<Gesto | null>(null);
  const ultimoToque = useRef({ id: "", t: 0 });

  function mudarPrefs(m: Partial<Prefs>) {
    const novas = { ...prefs, ...m };
    setPrefs(novas);
    try {
      localStorage.setItem(PREF, JSON.stringify(novas));
    } catch {
      /* segue na memória */
    }
  }
  const t = tema();
  const agora = new Date();
  const corRaiz =
    a.lista(p.itens[0]?.listaId ?? "") && p.itens.every((i) => i.listaId === p.itens[0]?.listaId)
      ? a.lista(p.itens[0]?.listaId ?? "")?.cor || "#7c3aed"
      : "#7c3aed";

  /* ---------- A árvore a partir da Agenda ---------- */
  const completa = no({ id: "raiz", tipo: "raiz", titulo: p.titulo, cor: corRaiz });
  const mostrados = p.itens.filter((i) => prefs.concluidos || !i.concluida || prefs.agrupar === "coluna");
  for (const g of gruposDe(mostrados)) {
    const doGrupo = mostrados.filter(g.de).sort(E.comparar);
    if (!doGrupo.length && !g.sempre) continue;
    const ng = no({ id: g.chave, tipo: "grupo", titulo: g.titulo, cor: g.cor, grupo: g });
    for (const i of doGrupo) {
      const pr = E.progresso(i);
      const marcas: Marca[] = [];
      if (SINAL[i.prioridade])
        marcas.push({ tipo: "prioridade", texto: SINAL[i.prioridade] ?? "", cor: COR_PRIORIDADE[i.prioridade] ?? "" });
      if (i.sinalizado) marcas.push({ tipo: "bandeira", texto: "Sinalizado", cor: "#ea580c" });
      if (i.notas) marcas.push({ tipo: "nota", texto: i.notas, cor: t.suave });
      const corLista = a.lista(i.listaId)?.cor || g.cor;
      const id = g.chave + ">" + i.id;
      ng.filhos.push(
        no({
          id,
          tipo: "item",
          titulo: i.titulo,
          item: i,
          grupo: g,
          cor: g.cor,
          corLista,
          marcas,
          atrasado: E.atrasado(i, agora),
          meta: [
            E.quando(i, agora),
            R.responsaveis(i).map(a.nomePessoa).join(", "),
            pr.total ? pr.feitas + "/" + pr.total : "",
          ]
            .filter(Boolean)
            .join(" · "),
          filhos: i.subtarefas.map((s) =>
            no({ id: id + ">" + s.id, tipo: "sub", titulo: s.titulo, item: i, sub: s, cor: g.cor, corLista }),
          ),
        }),
      );
    }
    completa.filhos.push(ng);
  }
  const arvore = (foco && achar(completa, foco)) || completa;
  medir(arvore);
  const escolhido = achar(arvore, selecionado) ?? arvore;
  const termo = busca.trim();
  const recolhidos = new Set(termo ? [] : prefs.recolhidos);
  const des = L.calcular(arvore, prefs.estrutura, { recolhidos });
  const casa = new Set(
    termo
      ? des.nos
          .filter((x) =>
            E.combinaBusca(
              { titulo: x.no.titulo, notas: x.no.tipo === "item" ? (x.no.item?.notas ?? "") : "" } as Item,
              termo,
            ),
          )
          .map((x) => x.id)
      : [],
  );

  function gruposDe(itens: Item[]): Grupo[] {
    const hoje = R.isoData(agora);
    const amanha = R.somarDias(hoje, 1);
    if (prefs.agrupar === "data") {
      const faixa = (i: Item) =>
        !i.data
          ? "sem"
          : i.data < hoje || E.atrasado(i, agora)
            ? "atrasados"
            : i.data === hoje
              ? "hoje"
              : i.data === amanha
                ? "amanha"
                : i.data <= R.somarDias(hoje, 7)
                  ? "semana"
                  : "depois";
      const g = (k: string, titulo: string, cor: string, data?: string): Grupo => ({
        chave: "d:" + k,
        titulo,
        cor,
        extra: data ? { data } : {},
        soltar: data === undefined ? null : { data },
        de: (i) => faixa(i) === k,
        sempre: data !== undefined,
      });
      return [
        g("atrasados", "Atrasados", "#dc2626"),
        g("hoje", "Hoje", "#2563eb", hoje),
        g("amanha", "Amanhã", "#0891b2", amanha),
        g("semana", "Próximos 7 dias", "#16a34a"),
        g("depois", "Mais adiante", "#7c3aed"),
        g("sem", "Sem data", "#71717a", ""),
      ];
    }
    if (prefs.agrupar === "responsavel")
      return [
        ...a.pessoas.map((x, n) => ({
          chave: "r:" + x.id,
          titulo: x.nome,
          cor: CORES[n % CORES.length] ?? "",
          extra: { pessoas: [R.pessoaResponsavel(x.id)] },
          soltar: null,
          de: (i: Item) => R.responsaveis(i).includes(x.id),
          sempre: x.id === a.usuarioId,
        })),
        {
          chave: "r:",
          titulo: "Sem responsável",
          cor: "#71717a",
          extra: {},
          soltar: null,
          de: (i) => !R.responsaveis(i).length,
        },
      ];
    if (prefs.agrupar === "prioridade")
      return [...R.PRIORIDADES].reverse().map(([k, nome]) => ({
        chave: "p:" + k,
        titulo: "Prioridade " + nome.toLowerCase(),
        cor: COR_PRIORIDADE[k] ?? "",
        extra: { prioridade: k },
        soltar: { prioridade: k as Item["prioridade"] },
        de: (i) => (i.prioridade || "normal") === k,
        sempre: k === "normal",
      }));
    if (prefs.agrupar === "coluna") {
      const primeira = a.colunas[0]?.id;
      const coluna = (i: Item) =>
        i.concluida ? CONCLUIDO : a.colunas.some((c) => c.id === i.colunaId) ? i.colunaId : primeira;
      return [
        ...a.colunas.map((c, n) => ({
          chave: "c:" + c.id,
          titulo: c.nome,
          cor: CORES[n % CORES.length] ?? "",
          extra: { colunaId: c.id },
          soltar: { colunaId: c.id },
          de: (i: Item) => coluna(i) === c.id,
          sempre: true,
        })),
        {
          chave: "c:" + CONCLUIDO,
          titulo: "Concluído",
          cor: "#dc2626",
          extra: null,
          soltar: { colunaId: CONCLUIDO },
          de: (i) => i.concluida,
          sempre: true,
        },
      ];
    }
    if (prefs.agrupar === "etiqueta") {
      const tags = [...new Set(itens.flatMap((i) => i.etiquetas))].sort((x, y) => x.localeCompare(y, "pt-BR"));
      return [
        ...tags.map((e, n) => ({
          chave: "e:" + e,
          titulo: "#" + e,
          cor: CORES[n % CORES.length] ?? "",
          extra: { etiquetas: [e] },
          soltar: null,
          de: (i: Item) => i.etiquetas.includes(e),
        })),
        {
          chave: "e:",
          titulo: "Sem etiqueta",
          cor: "#71717a",
          extra: {},
          soltar: null,
          de: (i) => !i.etiquetas.length,
        },
      ];
    }
    return a.listas.map((l) => ({
      chave: "l:" + l.id,
      titulo: l.nome,
      cor: l.cor || "#7c3aed",
      extra: { listaId: l.id },
      soltar: { grupoId: l.id },
      lista: l,
      de: (i: Item) => i.listaId === l.id,
      sempre: true,
    }));
  }

  /* ---------- Câmera ---------- */
  const caixaTela = () => tela.current?.getBoundingClientRect() ?? new DOMRect(0, 0, 800, 500);
  const caixa = useRef(des.caixa);
  caixa.current = des.caixa;
  const ajustar = useCallback(() => {
    const r = tela.current?.getBoundingClientRect();
    if (!r?.width) return;
    const c = caixa.current;
    const z = Math.max(0.3, Math.min(1.25, (r.width - 48) / c.w, (r.height - 48) / c.h));
    setCamera({ z, x: r.width / 2 - (c.x + c.w / 2) * z, y: r.height / 2 - (c.y + c.h / 2) * z });
  }, []);
  // Mantém ao editar; ajusta ao trocar a estrutura, o agrupamento, o foco ou o que está recolhido por inteiro.
  useLayoutEffect(ajustar, [ajustar, prefs.estrutura, prefs.agrupar, foco, p.titulo]);
  const zoomEm = useCallback((f: number, px?: number, py?: number) => {
    const r = tela.current?.getBoundingClientRect();
    const ox = px ?? (r?.width ?? 0) / 2;
    const oy = py ?? (r?.height ?? 0) / 2;
    setCamera((c) => {
      const z = Math.max(0.2, Math.min(3, c.z * f));
      return { z, x: ox - (ox - c.x) * (z / c.z), y: oy - (oy - c.y) * (z / c.z) };
    });
  }, []);
  // A roda precisa de ouvinte não passivo para não rolar a página.
  useEffect(() => {
    const el = tela.current;
    if (!el) return;
    const roda = (e: WheelEvent) => {
      e.preventDefault();
      const r = el.getBoundingClientRect();
      if (e.ctrlKey || e.metaKey) zoomEm(e.deltaY < 0 ? 1.1 : 1 / 1.1, e.clientX - r.left, e.clientY - r.top);
      else setCamera((c) => ({ ...c, x: c.x - e.deltaX, y: c.y - e.deltaY }));
    };
    el.addEventListener("wheel", roda, { passive: false });
    return () => el.removeEventListener("wheel", roda);
  }, [zoomEm]);
  function selecionar(id: string) {
    setSelecionado(id);
    setRelacaoSel("");
    tela.current?.focus({ preventScroll: true });
    const x = des.por.get(id);
    if (!x) return;
    const r = caixaTela();
    setCamera((c) => {
      const sx = x.x * c.z + c.x;
      const sy = x.y * c.z + c.y;
      const dx = sx < 16 ? 16 - sx : Math.min(0, r.width - 16 - (sx + x.w * c.z));
      const dy = sy < 16 ? 16 - sy : Math.min(0, r.height - 16 - (sy + x.h * c.z));
      return { ...c, x: c.x + dx, y: c.y + dy };
    });
  }

  /* ---------- Ações ---------- */
  const avisarErro = (r: Resultado) => {
    if (r.erro) p.aoAvisar(r.erro);
    return r;
  };
  const podeFilho = (n: No) =>
    !a.somenteLeitura &&
    (n.tipo === "raiz" || (n.tipo === "grupo" ? n.grupo?.extra !== null : Boolean(n.item?.acesso.editar)));
  const podeIrmao = (n: No) =>
    !a.somenteLeitura &&
    (n.tipo === "grupo"
      ? prefs.agrupar === "lista"
      : n.tipo === "item"
        ? n.grupo?.extra !== null
        : n.tipo === "sub" && Boolean(n.item?.acesso.editar));
  const podeRenomear = (n: No) =>
    !a.somenteLeitura && (n.item ? n.item.acesso.editar && !n.item.rotinaModeloId : Boolean(n.grupo?.lista?.podeGerir));
  const alternarRecolhido = (id: string) =>
    mudarPrefs({
      recolhidos: prefs.recolhidos.includes(id) ? prefs.recolhidos.filter((x) => x !== id) : [...prefs.recolhidos, id],
    });
  function abrirEdicao(n: No, valor: string, onde: "em-cima" | "abaixo", confirmar: (v: string) => Promise<Resultado>) {
    const x = des.por.get(n.id);
    if (!x) return;
    const y = x.y * camera.z + camera.y + (onde === "abaixo" ? x.h * camera.z + 6 : 0);
    setEdicao({
      x: Math.max(4, x.x * camera.z + camera.x),
      y: Math.max(4, y),
      w: Math.max(180, onde === "abaixo" ? 200 : x.w * camera.z),
      valor,
      confirmar,
    });
  }
  const subs = (i: Item) => i.subtarefas.map(atividadeParaApi);
  function renomear(n: No) {
    if (!podeRenomear(n)) return;
    abrirEdicao(n, n.tipo === "grupo" ? (n.grupo?.lista?.nome ?? "") : n.titulo, "em-cima", async (v) => {
      const lista = n.grupo?.lista;
      if (n.item && n.sub)
        return a.mudar(n.item, {
          subtarefas: n.item.subtarefas.map((s) => atividadeParaApi(s.id === n.sub?.id ? { ...s, titulo: v } : s)),
        });
      if (n.item) return a.mudar(n.item, { titulo: v });
      if (!lista) return {};
      const r = await a.gravar("/agenda/grupos/" + encodeURIComponent(lista.id), "PUT", {
        versao: lista.versao,
        nome: v,
        cor: lista.cor,
        icone: lista.icone,
        area: lista.area ?? "",
      });
      return r.erro !== undefined ? { erro: r.erro } : {};
    });
  }
  async function criarNoGrupo(g: Grupo | undefined, titulo: string): Promise<Resultado> {
    const r = await p.aoCriar(titulo, g?.extra ?? {});
    if (r.erro === undefined && g && r.id) setSelecionado(g.chave + ">" + r.id);
    return r;
  }
  /** Atividade nova: abaixo da `depoisDe`, ou no fim. */
  async function criarAtividade(i: Item, titulo: string, depoisDe?: string): Promise<Resultado> {
    const lista = subs(i);
    lista.splice(
      depoisDe ? lista.findIndex((s) => s.id === depoisDe) + 1 : lista.length,
      0,
      atividadeParaApi({ ...atividadeNova(), titulo }),
    );
    return a.mudar(i, { subtarefas: lista });
  }
  function novoFilho(n: No) {
    if (!podeFilho(n))
      return p.aoAvisar(
        n.tipo === "grupo" ? "Neste grupo não dá para criar (mude o agrupamento)." : "Você não pode editar aqui.",
      );
    abrirEdicao(n, "", "abaixo", (v) => {
      if (n.item) return criarAtividade(n.item, v, n.sub?.id);
      return criarNoGrupo(n.tipo === "raiz" ? n.filhos.find((x) => x.grupo?.extra)?.grupo : n.grupo, v);
    });
  }
  function novoIrmao(n: No) {
    if (!podeIrmao(n))
      return p.aoAvisar(
        n.tipo === "raiz"
          ? "A raiz não tem irmão: use Tab para criar um compromisso."
          : n.tipo === "grupo"
            ? "Para criar um grupo novo, agrupe por lista (vira uma lista nova)."
            : "Aqui não dá para criar.",
      );
    abrirEdicao(n, "", "abaixo", async (v) => {
      if (n.sub && n.item) return criarAtividade(n.item, v, n.sub.id);
      if (n.item) return criarNoGrupo(n.grupo, v);
      const id = novoId("lista");
      const r = await a.gravar("/agenda/grupos", "POST", {
        id,
        nome: v,
        cor: CORES[a.listas.length % CORES.length],
        icone: "lista",
        area: "",
      });
      if (r.erro !== undefined) return { erro: r.erro };
      setSelecionado("l:" + id);
      return {};
    });
  }
  function concluir(n: No) {
    if (n.item && n.sub) p.aoConcluirAtividade(n.item, n.sub);
    else if (n.item?.acesso.concluir)
      void a.concluir(n.item, !n.item.concluida).then((r) => p.aoAvisar(r.erro ?? r.texto ?? ""));
  }
  async function excluir(n: No): Promise<string> {
    if (!n.item) return "";
    const pai = paiDe(arvore, n.id)?.id ?? "raiz";
    const r = n.sub
      ? await a.mudar(n.item, { subtarefas: n.item.subtarefas.filter((s) => s.id !== n.sub?.id).map(atividadeParaApi) })
      : await a.excluir(n.item);
    if (r.erro) return r.erro;
    setSelecionado(pai);
    p.aoAvisar(n.sub ? "Atividade excluída." : "Compromisso excluído.");
    return "";
  }
  const podeExcluir = (n: No) => !a.somenteLeitura && Boolean(n.sub ? n.item?.acesso.editar : n.item?.acesso.excluir);

  function andar(tecla: string) {
    const n = escolhido;
    const pai = paiDe(arvore, n.id);
    const filhos = recolhidos.has(n.id) ? [] : n.filhos;
    const irmaos = pai?.filhos ?? [n];
    const k = irmaos.findIndex((x) => x.id === n.id);
    const esquerda = des.por.get(n.id)?.lado === -1;
    const vertical = prefs.estrutura === "organograma";
    const mapa: Record<string, No | null | undefined> = vertical
      ? { ArrowDown: filhos[0], ArrowUp: pai, ArrowRight: irmaos[k + 1], ArrowLeft: irmaos[k - 1] }
      : {
          ArrowRight: esquerda ? pai : filhos[0],
          ArrowLeft: esquerda ? filhos[0] : pai,
          ArrowDown: irmaos[k + 1],
          ArrowUp: irmaos[k - 1],
        };
    const alvo =
      mapa[tecla] ??
      (n.tipo === "raiz" && tecla === "ArrowLeft" ? n.filhos.find((f) => des.por.get(f.id)?.lado === -1) : null);
    if (alvo) selecionar(alvo.id);
  }
  function tecla(e: KeyboardEvent) {
    if (edicao || e.target !== e.currentTarget) return;
    const n = escolhido;
    const ctrl = e.ctrlKey || e.metaKey;
    const acao = e.key.startsWith("Arrow")
      ? () => andar(e.key)
      : {
          Tab: () => novoFilho(n),
          Enter: () => (ctrl ? n.item && p.aoAbrir(n.item) : novoIrmao(n)),
          F2: () => renomear(n),
          " ": () => concluir(n),
          Delete: () => podeExcluir(n) && setExcluindo(n),
          Backspace: () => podeExcluir(n) && setExcluindo(n),
          "+": () => zoomEm(1.2),
          "=": () => zoomEm(1.2),
          "-": () => zoomEm(1 / 1.2),
          "0": ajustar,
          Escape: () => {
            // Esc solta o teclado do mapa: daí o Tab volta a andar pela página.
            if (!relacaoDe && !relacaoSel) tela.current?.blur();
            setRelacaoDe("");
            setRelacaoSel("");
          },
          ...(ctrl ? { "/": () => n.filhos.length && alternarRecolhido(n.id) } : {}),
        }[e.key];
    if (!acao) return;
    e.preventDefault();
    acao();
  }

  /* ---------- Ponteiro: escolher, mover o mapa, dois dedos, arrastar o tópico ---------- */
  const noEm = (alvo: Element | null) => alvo?.closest<SVGElement>("[data-no]")?.dataset["no"] ?? "";
  function destinoValido(n: No, alvo: No | null): boolean {
    if (!alvo || alvo.id === n.id) return false;
    if (n.sub) return alvo.tipo === "item" && alvo.item?.id !== n.item?.id && Boolean(alvo.item?.acesso.editar);
    return alvo.tipo === "grupo" && alvo.grupo?.soltar != null && alvo.id !== n.grupo?.chave;
  }
  function desce(e: PointerEvent<HTMLDivElement>) {
    const alvo = e.target as Element;
    if (edicao || alvo.closest(".ag-mm-zoom, input")) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    ponteiros.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const [p1, p2] = [...ponteiros.current.values()];
    if (p1 && p2) {
      gesto.current = { tipo: "pinca", dist: Math.hypot(p1.x - p2.x, p1.y - p2.y) };
      setArrasto(null);
      return;
    }
    const id = noEm(alvo);
    const rel = alvo.closest<SVGElement>("[data-relacao]")?.dataset["relacao"] ?? "";
    const acao = alvo.closest<SVGElement>("[data-acao]")?.dataset["acao"] ?? "";
    gesto.current =
      id || rel
        ? { tipo: id ? "no" : "relacao", id: id || rel, acao, x0: e.clientX, y0: e.clientY, arrastando: false }
        : { tipo: "mover", x0: e.clientX, y0: e.clientY, cx: camera.x, cy: camera.y };
  }
  function move(e: PointerEvent<HTMLDivElement>) {
    const g = gesto.current;
    if (!g || !ponteiros.current.has(e.pointerId)) return;
    ponteiros.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (g.tipo === "pinca") {
      const [p1, p2] = [...ponteiros.current.values()];
      if (!p1 || !p2) return;
      const d = Math.hypot(p1.x - p2.x, p1.y - p2.y);
      const r = caixaTela();
      zoomEm(d / (g.dist || d), (p1.x + p2.x) / 2 - r.left, (p1.y + p2.y) / 2 - r.top);
      g.dist = d;
      return;
    }
    const dx = e.clientX - g.x0;
    const dy = e.clientY - g.y0;
    if (g.tipo === "mover") return setCamera((c) => ({ ...c, x: g.cx + dx, y: g.cy + dy }));
    if (g.tipo !== "no") return;
    const n = achar(arvore, g.id);
    if (!g.arrastando) {
      if (Math.hypot(dx, dy) <= 6) return;
      if (!n?.item?.acesso.editar || a.somenteLeitura) {
        gesto.current = { tipo: "mover", x0: e.clientX, y0: e.clientY, cx: camera.x, cy: camera.y };
        return;
      }
      g.arrastando = true;
    }
    const sob = document.elementsFromPoint(e.clientX, e.clientY).map(noEm);
    setArrasto({ id: g.id, dx: dx / camera.z, dy: dy / camera.z, alvo: sob.find((x) => x && x !== g.id) ?? "" });
  }
  async function sobe(e: PointerEvent<HTMLDivElement>) {
    ponteiros.current.delete(e.pointerId);
    const g = gesto.current;
    if (!g || g.tipo === "pinca") {
      if (!ponteiros.current.size) gesto.current = null;
      return;
    }
    gesto.current = null;
    if (g.tipo === "mover") return;
    if (g.tipo === "relacao") {
      setRelacaoSel(g.id);
      return;
    }
    const n = achar(arvore, g.id);
    if (!n) return;
    if (g.arrastando) {
      const alvo = achar(arvore, arrasto?.alvo ?? "");
      if (alvo && n.item && destinoValido(n, alvo)) {
        const r = await levar(n, alvo);
        p.aoAvisar(r.erro ?? (n.sub ? "Atividade levada" : "Levado") + " para " + alvo.titulo + ".");
      } else if (alvo)
        p.aoAvisar(
          n.sub
            ? "Solte a atividade em outro compromisso."
            : alvo.tipo === "grupo" && !alvo.grupo?.soltar
              ? "Arrastar não muda " +
                (prefs.agrupar === "responsavel"
                  ? "o responsável"
                  : prefs.agrupar === "etiqueta"
                    ? "a etiqueta"
                    : "esta data") +
                "; use o compromisso."
              : "Solte o compromisso em um grupo.",
        );
      setArrasto(null);
      return;
    }
    if (relacaoDe) {
      if (n.tipo !== "item" || !n.item) return p.aoAvisar("Toque em um compromisso.");
      setRelacaoDe("");
      const id = novoId("rel");
      const r = await a.gravar("/agenda/relacoes", "POST", { id, de: relacaoDe, para: n.item.id, rotulo: "" });
      if (r.erro !== undefined) return p.aoAvisar(r.erro);
      setRelacaoSel(id);
      return p.aoAvisar('Compromissos ligados. Toque em "Dar nome" para escrever o tipo da ligação.');
    }
    if (g.acao === "recolher") return alternarRecolhido(n.id);
    if (g.acao === "concluir" && escolhido.id === n.id) return concluir(n);
    // Dois toques no mesmo tópico: abre o compromisso (ou renomeia a lista).
    if (ultimoToque.current.id === n.id && Date.now() - ultimoToque.current.t < 350) {
      ultimoToque.current = { id: "", t: 0 };
      if (n.item) p.aoAbrir(n.item);
      else if (n.tipo === "grupo") renomear(n);
      return;
    }
    ultimoToque.current = { id: n.id, t: Date.now() };
    selecionar(n.id);
  }
  async function levar(n: No, alvo: No): Promise<Resultado> {
    if (!n.item) return {};
    if (n.sub && alvo.item) {
      // Duas gravações: primeiro entra no destino; se sair da origem falhar, tira de lá (nada se perde nem fica em dobro).
      const copia = semId(atividadeParaApi(n.sub));
      const r = await a.mudar(alvo.item, {
        // O executor e os supervisores são do compromisso de origem: no destino, o executor passa a ser o gestor de lá.
        subtarefas: [
          ...subs(alvo.item),
          {
            ...copia,
            executorId: "",
            supervisorIds: [],
            acoes: copia.acoes.map(semId),
            subatividades: copia.subatividades.map(semId),
          },
        ],
      });
      if (r.erro) return r;
      return a.mudar(n.item, { subtarefas: n.item.subtarefas.filter((s) => s.id !== n.sub?.id).map(atividadeParaApi) });
    }
    const soltar = alvo.grupo?.soltar;
    if (!soltar) return {};
    return soltar.colunaId !== undefined ? a.moverColuna(n.item, soltar.colunaId) : a.mudar(n.item, soltar);
  }

  /* ---------- Exportar ---------- */
  function baixar(blob: Blob, nome: string) {
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = nome;
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(link.href), 1000);
    p.aoAvisar("Arquivo " + nome + " gerado.");
  }
  function exportar(formato: "png" | "svg" | "md") {
    const nome = "agenda-mapa-mental-" + R.isoData(new Date());
    if (formato === "md") {
      const linhas: string[] = [];
      const andarMd = (n: No) => {
        const feito = "[" + ((n.sub ?? n.item)?.concluida ? "x" : " ") + "] ";
        linhas.push(
          n.tipo === "raiz"
            ? "# " + n.titulo
            : n.tipo === "grupo"
              ? "\n## " + n.titulo
              : (n.sub ? "  " : "") + "- " + feito + n.titulo + (n.meta ? " — " + n.meta : ""),
        );
        n.filhos.forEach(andarMd);
      };
      andarMd(arvore);
      return baixar(new Blob([linhas.join("\n") + "\n"], { type: "text/markdown;charset=utf-8" }), nome + ".md");
    }
    if (!svg.current) return;
    const c = des.caixa;
    const m = 32;
    const w = Math.round(c.w + 2 * m);
    const h = Math.round(c.h + 2 * m);
    const copia = svg.current.cloneNode(true) as SVGSVGElement;
    copia.setAttribute("xmlns", "http://www.w3.org/2000/svg");
    copia.setAttribute("viewBox", `${c.x - m} ${c.y - m} ${w} ${h}`);
    copia.setAttribute("width", String(w));
    copia.setAttribute("height", String(h));
    copia.querySelector("g")?.removeAttribute("transform");
    copia.querySelectorAll('[data-acao="recolher"], .ag-mm-anel').forEach((x) => x.remove());
    const fundo = document.createElementNS("http://www.w3.org/2000/svg", "rect");
    for (const [k, v] of Object.entries({ x: c.x - m, y: c.y - m, width: w, height: h, fill: t.fundo }))
      fundo.setAttribute(k, String(v));
    copia.prepend(fundo);
    const blob = new Blob(['<?xml version="1.0" encoding="UTF-8"?>\n' + new XMLSerializer().serializeToString(copia)], {
      type: "image/svg+xml;charset=utf-8",
    });
    if (formato === "svg") return baixar(blob, nome + ".svg");
    const img = new Image();
    const url = URL.createObjectURL(blob);
    const falhou = () => p.aoAvisar("Não foi possível gerar a imagem.");
    img.onload = () => {
      URL.revokeObjectURL(url);
      const escala = Math.min(2, 8000 / Math.max(w, h));
      const quadro = document.createElement("canvas");
      quadro.width = Math.round(w * escala);
      quadro.height = Math.round(h * escala);
      const ctx = quadro.getContext("2d");
      ctx?.scale(escala, escala);
      ctx?.drawImage(img, 0, 0);
      quadro.toBlob((b) => (b ? baixar(b, nome + ".png") : falhou()), "image/png");
    };
    img.onerror = falhou;
    img.src = url;
  }

  /* ---------- Desenho ---------- */
  const posicaoDoItem = new Map<string, L.Posicao<No>>();
  for (const x of des.nos)
    if (x.no.tipo === "item" && x.no.item && !posicaoDoItem.has(x.no.item.id)) posicaoDoItem.set(x.no.item.id, x);
  const relacao = a.relacoes.find((r) => r.id === relacaoSel);
  const nomeItem = (id: string) => a.item(id)?.titulo ?? "";
  const botao = (texto: string, f: () => void, pode = true, dica?: string) => (
    <button key={texto} type="button" className="ag-pilula" disabled={!pode} title={dica} onClick={f}>
      {texto}
    </button>
  );
  const n = escolhido;
  let acoes: ReactNode;
  if (relacaoDe)
    acoes = (
      <>
        <strong>{'Ligar "' + nomeItem(relacaoDe) + '": toque no outro compromisso.'}</strong>
        {botao("Cancelar", () => setRelacaoDe(""))}
      </>
    );
  else if (relacao)
    acoes = (
      <>
        <strong>
          {"Ligação: " +
            nomeItem(relacao.de) +
            " → " +
            nomeItem(relacao.para) +
            (relacao.rotulo ? " (" + relacao.rotulo + ")" : "")}
        </strong>
        {botao("Dar nome", () => setNomeando({ id: relacao.id, rotulo: relacao.rotulo }), !a.somenteLeitura)}
        {botao(
          "Excluir ligação",
          () =>
            void a.gravar("/agenda/relacoes/" + encodeURIComponent(relacao.id), "DELETE").then((r) => {
              setRelacaoSel("");
              p.aoAvisar(r.erro ?? "Ligação excluída.");
            }),
          !a.somenteLeitura,
        )}
      </>
    );
  else {
    const feito = (n.sub ?? n.item)?.concluida;
    acoes = (
      <>
        <strong>{n.titulo}</strong>
        {n.item ? botao("Abrir", () => n.item && p.aoAbrir(n.item)) : null}
        {n.item || n.grupo?.lista ? botao("Renomear", () => renomear(n), podeRenomear(n), "F2") : null}
        {botao("Subtópico", () => novoFilho(n), podeFilho(n), "Tab")}
        {botao("Tópico", () => novoIrmao(n), podeIrmao(n), "Enter")}
        {n.item
          ? botao(
              feito ? "Reabrir" : "Concluir",
              () => concluir(n),
              !a.somenteLeitura && (n.sub ? a.podeConcluirAtividade(n.item, n.sub) : n.item.acesso.concluir),
              "Espaço",
            )
          : null}
        {n.tipo === "item"
          ? botao("Relação", () => setRelacaoDe(n.item?.id ?? ""), !a.somenteLeitura && Boolean(n.item?.acesso.editar))
          : null}
        {(n.tipo === "grupo" || n.tipo === "item") && foco !== n.id
          ? botao("Focar", () => {
              setFoco(n.id);
              setSelecionado(n.id);
            })
          : null}
        {foco ? botao("Mapa inteiro", () => setFoco("")) : null}
        {n.filhos.length
          ? botao(
              prefs.recolhidos.includes(n.id) ? "Expandir" : "Recolher",
              () => alternarRecolhido(n.id),
              true,
              "Ctrl+/",
            )
          : null}
        {n.item ? botao("Excluir", () => setExcluindo(n), podeExcluir(n), "Delete") : null}
      </>
    );
  }
  const alvoValido = arrasto ? destinoValido(achar(arvore, arrasto.id) ?? arvore, achar(arvore, arrasto.alvo)) : false;

  return (
    <div className="ag-mm">
      <Quadro titulo="Mapa mental">
        <Selecao
          icone={TRACO.tela}
          rotulo="Estrutura"
          opcoes={L.ESTRUTURAS}
          valor={prefs.estrutura}
          aoMudar={(v) => mudarPrefs({ estrutura: v })}
        />
        <Selecao
          icone={TRACO.lista}
          rotulo="Agrupar por"
          opcoes={AGRUPAMENTOS}
          valor={prefs.agrupar}
          aoMudar={(v) => {
            mudarPrefs({ agrupar: v });
            setFoco("");
            setSelecionado("raiz");
          }}
        />
        <CampoTexto
          icone={TRACO.numero}
          rotulo="Procurar"
          exemplo="Procurar no mapa"
          maximo={80}
          valor={busca}
          aoMudar={setBusca}
        />
      </Quadro>
      <div className="ag-pilulas" role="group" aria-label="Mostrar e exportar">
        <button
          type="button"
          className="ag-pilula"
          aria-pressed={prefs.concluidos}
          onClick={() => mudarPrefs({ concluidos: !prefs.concluidos })}
        >
          Concluídos
        </button>
        {botao("Recolher tudo", () =>
          mudarPrefs({
            recolhidos: arvore.filhos
              .flatMap((g) => [g, ...g.filhos])
              .filter((x) => x.filhos.length)
              .map((x) => x.id),
          }),
        )}
        {botao("Expandir tudo", () => mudarPrefs({ recolhidos: [] }))}
        {botao("PNG", () => exportar("png"))}
        {botao("SVG", () => exportar("svg"))}
        {botao("Tópicos (.md)", () => exportar("md"))}
      </div>
      <div className="ag-pilulas ag-mm-acoes" role="toolbar" aria-label="Ações do tópico escolhido">
        {acoes}
      </div>
      <div
        ref={tela}
        className="ag-mm-tela"
        style={{ background: t.fundo }}
        tabIndex={0}
        role="tree"
        aria-label="Mapa mental da Agenda. Setas para andar, Tab cria subtópico, Enter cria tópico, F2 renomeia, Espaço conclui, Delete exclui, Esc sai do mapa."
        aria-activedescendant={cssId(escolhido.id)}
        onKeyDown={tecla}
        onPointerDown={desce}
        onPointerMove={move}
        onPointerUp={(e) => void sobe(e)}
        onPointerCancel={(e) => {
          ponteiros.current.delete(e.pointerId);
          gesto.current = null;
          setArrasto(null);
        }}
      >
        <svg ref={svg} className="ag-mm-svg" fontFamily={FONTE}>
          <g transform={`translate(${camera.x},${camera.y}) scale(${camera.z})`}>
            <defs>
              <marker
                id="ag-mm-seta"
                viewBox="0 0 10 10"
                refX="8"
                refY="5"
                markerWidth="7"
                markerHeight="7"
                orient="auto-start-reverse"
              >
                <path d="M0,0 L10,5 L0,10 z" fill="#7c3aed" />
              </marker>
            </defs>
            {des.ligacoes.map((l) => {
              const f = des.por.get(l.para)?.no;
              return (
                <path
                  key={l.para}
                  d={curva(l)}
                  fill="none"
                  stroke={f?.tipo === "sub" ? t.linhaSub : f?.cor}
                  strokeWidth={l.eixo ? 4 : f?.tipo === "grupo" ? 3 : f?.tipo === "item" ? 2 : 1.5}
                  strokeLinecap="round"
                  opacity={termo && !casa.has(l.para) ? 0.25 : 1}
                />
              );
            })}
            {a.relacoes.map((r) => {
              const de = posicaoDoItem.get(r.de);
              const para = posicaoDoItem.get(r.para);
              if (!de || !para) return null;
              const ax = de.x + de.w / 2;
              const bx = para.x + para.w / 2;
              const alto = Math.min(de.y, para.y) - 40 - Math.abs(ax - bx) * 0.15;
              const d = `M${ax},${de.y} C${ax},${alto} ${bx},${alto} ${bx},${para.y - 4}`;
              const my = alto + (Math.min(de.y, para.y) - alto) * 0.25;
              const w = medidor(600, 11)(r.rotulo) + 12;
              return (
                <g key={r.id} data-relacao={r.id}>
                  <path
                    d={d}
                    fill="none"
                    stroke={relacaoSel === r.id ? t.destaque : "#7c3aed"}
                    strokeWidth={2}
                    strokeDasharray="6 5"
                    markerEnd="url(#ag-mm-seta)"
                  />
                  <path d={d} fill="none" stroke="transparent" strokeWidth={14} />
                  {r.rotulo ? (
                    <>
                      <rect
                        x={(ax + bx) / 2 - w / 2}
                        y={my - 10}
                        width={w}
                        height={20}
                        rx={10}
                        fill={t.cartao}
                        stroke="#7c3aed"
                      />
                      <text
                        x={(ax + bx) / 2}
                        y={my + 4}
                        textAnchor="middle"
                        fontSize={11}
                        fontWeight={600}
                        fill={t.texto}
                      >
                        {r.rotulo}
                      </text>
                    </>
                  ) : null}
                </g>
              );
            })}
            {des.nos.map((x) => (
              <Topico
                key={x.id}
                p={x}
                t={t}
                estrutura={prefs.estrutura}
                escolhido={escolhido.id === x.id}
                achado={casa.has(x.id)}
                apagado={Boolean(termo) && !casa.has(x.id)}
                recolhido={recolhidos.has(x.id)}
                ligando={Boolean(relacaoDe) && x.no.tipo === "item" && x.no.item?.id === relacaoDe}
                alvo={alvoValido && arrasto?.alvo === x.id}
                dx={arrasto?.id === x.id ? arrasto.dx : 0}
                dy={arrasto?.id === x.id ? arrasto.dy : 0}
              />
            ))}
          </g>
        </svg>
        <div className="ag-mm-zoom">
          <button type="button" aria-label="Afastar" onClick={() => zoomEm(1 / 1.2)}>
            −
          </button>
          <button type="button" aria-label="Ajustar à tela" onClick={ajustar}>
            ⤢
          </button>
          <button type="button" aria-label="Aproximar" onClick={() => zoomEm(1.2)}>
            +
          </button>
        </div>
        {edicao ? (
          <Edicao
            {...edicao}
            aoTerminar={(v) => {
              setEdicao(null);
              tela.current?.focus({ preventScroll: true });
              if (v) void edicao.confirmar(v).then(avisarErro);
            }}
          />
        ) : null}
      </div>
      <p className="ds-nota" role="status">
        {posicaoDoItem.size +
          " compromisso(s) · " +
          des.nos.length +
          " tópico(s)" +
          (termo ? " · " + casa.size + " encontrado(s)" : "")}
      </p>
      {excluindo ? (
        <JanelaAcao
          titulo={excluindo.sub ? "Excluir atividade" : "Excluir compromisso"}
          fazer="Excluir"
          perigo
          aoFechar={() => setExcluindo(null)}
          aoFazer={() => excluir(excluindo)}
        >
          <p>{'Excluir "' + excluindo.titulo + '"? Não dá para desfazer.'}</p>
        </JanelaAcao>
      ) : null}
      {nomeando ? (
        <JanelaAcao
          titulo="Nome da ligação"
          fazer="Salvar ligação"
          aoFechar={() => setNomeando(null)}
          aoFazer={async () =>
            (
              await a.gravar("/agenda/relacoes/" + encodeURIComponent(nomeando.id), "PATCH", {
                rotulo: nomeando.rotulo.trim(),
              })
            ).erro ?? ""
          }
        >
          <Quadro titulo="Ligação">
            <CampoTexto
              icone={TRACO.link}
              rotulo="Nome"
              exemplo="Ex.: depende de, antes de"
              maximo={40}
              valor={nomeando.rotulo}
              aoMudar={(rotulo) => setNomeando({ ...nomeando, rotulo })}
            />
          </Quadro>
        </JanelaAcao>
      ) : null}
    </div>
  );
}

/** O campo que aparece no próprio mapa: Enter ou sair confirma, Esc cancela. */
function Edicao(p: { x: number; y: number; w: number; valor: string; aoTerminar: (v: string) => void }) {
  const [v, setV] = useState(p.valor);
  const feito = useRef(false);
  const terminar = (texto: string) => {
    if (feito.current) return;
    feito.current = true;
    p.aoTerminar(texto.trim());
  };
  return (
    <input
      autoFocus
      className="ag-mm-edicao"
      aria-label="Texto do tópico (Enter confirma, Esc cancela)"
      maxLength={200}
      value={v}
      style={{ left: p.x, top: p.y, minWidth: p.w }}
      onFocus={(e) => e.target.select()}
      onChange={(e) => setV(e.target.value)}
      onBlur={() => terminar(v)}
      onKeyDown={(e) => {
        e.stopPropagation();
        if (e.key !== "Enter" && e.key !== "Escape") return;
        e.preventDefault();
        terminar(e.key === "Enter" ? v : "");
      }}
    />
  );
}

function Topico(x: {
  p: L.Posicao<No>;
  t: ReturnType<typeof tema>;
  estrutura: string;
  escolhido: boolean;
  achado: boolean;
  apagado: boolean;
  recolhido: boolean;
  ligando: boolean;
  alvo: boolean;
  dx: number;
  dy: number;
}) {
  const { p, t } = x;
  const n = p.no;
  const e = ESTILO[n.tipo];
  const feito = Boolean((n.sub ?? n.item)?.concluida);
  const cheio = n.tipo === "raiz" || n.tipo === "grupo";
  const cy = e.padY + e.linha / 2;
  const tx = e.padX + e.icone;
  const tam = n.tipo === "item" ? 14 : 12;
  const anel =
    x.ligando || x.alvo || x.achado ? t.destaque : x.escolhido ? (n.tipo === "raiz" ? t.texto : "#7c3aed") : "";
  const degrau = x.estrutura === "arvore" || (x.estrutura === "linha" && n.tipo !== "raiz");
  const embaixo = x.estrutura === "organograma" || degrau;
  const rx = x.estrutura === "organograma" ? p.w / 2 : degrau ? 12 : p.lado === -1 ? -10 : p.w + 10;
  const ry = embaixo ? p.h + 10 : p.h / 2;
  const nome =
    { raiz: "Mapa: ", grupo: "Grupo ", item: "Compromisso ", sub: "Atividade " }[n.tipo] +
    n.titulo +
    (feito ? ", feito" : "") +
    (n.meta ? ", " + n.meta : "");
  return (
    <g
      id={cssId(n.id)}
      data-no={n.id}
      className="ag-mm-no"
      role="treeitem"
      aria-level={p.nivel + 1}
      aria-selected={x.escolhido}
      aria-expanded={n.filhos.length ? !x.recolhido : undefined}
      aria-label={nome}
      transform={`translate(${p.x + x.dx},${p.y + x.dy})`}
      opacity={x.apagado ? 0.3 : 1}
    >
      <rect
        width={p.w}
        height={p.h}
        rx={e.rx}
        fill={cheio ? n.cor : n.tipo === "item" ? t.cartao : t.fundo}
        stroke={cheio ? "none" : n.tipo === "item" ? n.corLista : t.linhaSub}
        strokeWidth={1.5}
      />
      {anel ? (
        <rect
          className="ag-mm-anel"
          x={-4}
          y={-4}
          width={p.w + 8}
          height={p.h + 8}
          rx={e.rx + 4}
          fill="none"
          stroke={anel}
          strokeWidth={2.5}
          strokeDasharray={x.ligando ? "5 4" : undefined}
        />
      ) : null}
      {e.icone ? (
        <g data-acao="concluir">
          <rect
            x={e.padX}
            y={cy - tam / 2}
            width={tam}
            height={tam}
            rx={n.tipo === "item" ? tam / 2 : 3}
            fill={feito ? n.corLista : "transparent"}
            stroke={n.corLista}
            strokeWidth={2}
          />
          {feito ? (
            <path
              d={`M${e.padX + 3.5},${cy} l${tam * 0.2},${tam * 0.22} l${tam * 0.38},-${tam * 0.42}`}
              stroke="#fff"
              strokeWidth={2}
              fill="none"
            />
          ) : null}
        </g>
      ) : null}
      {n.linhas.map((l, k) => (
        <text
          key={k}
          x={tx}
          y={e.padY + (k + 1) * e.linha - 4}
          fontWeight={e.peso}
          fontSize={e.corpo}
          fill={cheio ? "#ffffff" : feito ? t.suave : t.texto}
          textDecoration={feito ? "line-through" : undefined}
        >
          {l}
        </text>
      ))}
      {n.meta ? (
        <text
          x={tx}
          y={e.padY + n.linhas.length * e.linha + e.meta - 3}
          fontSize={11}
          fontWeight={500}
          fill={n.atrasado ? "#dc2626" : t.suave}
        >
          {n.meta.length > 46 ? n.meta.slice(0, 45) + "…" : n.meta}
        </text>
      ) : null}
      {n.marcas.map((m, k) => {
        const mx = p.w - e.padX - (n.marcas.length - k) * 22 + 4;
        if (m.tipo === "prioridade")
          return (
            <g key={m.tipo}>
              <circle cx={mx + 8} cy={cy} r={9} fill={m.cor} />
              <text x={mx + 8} y={cy + 3.5} textAnchor="middle" fontSize={9} fontWeight={800} fill="#fff">
                {m.texto}
              </text>
            </g>
          );
        return (
          <path
            key={m.tipo}
            d={
              m.tipo === "bandeira"
                ? `M${mx + 3},${cy + 8} V${cy - 8} H${mx + 14} l-3,4 3,4 H${mx + 3}`
                : `M${mx + 2},${cy - 7} h11 l3,3 v11 h-14 z M${mx + 5},${cy - 1} h8 M${mx + 5},${cy + 3} h6`
            }
            fill={m.tipo === "bandeira" ? m.cor : "none"}
            stroke={m.cor}
            strokeWidth={1.5}
          >
            <title>{m.texto}</title>
          </path>
        );
      })}
      {n.filhos.length ? (
        <g data-acao="recolher">
          <circle
            cx={rx}
            cy={ry}
            r={9}
            fill={t.cartao}
            stroke={n.tipo === "sub" ? t.linhaSub : n.cor}
            strokeWidth={1.5}
          />
          <text x={rx} y={ry + 4} textAnchor="middle" fontSize={10} fontWeight={700} fill={t.texto}>
            {x.recolhido ? n.filhos.length : "−"}
          </text>
        </g>
      ) : null}
    </g>
  );
}
