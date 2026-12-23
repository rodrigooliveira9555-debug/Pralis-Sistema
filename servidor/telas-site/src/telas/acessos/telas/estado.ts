import { TIPOS, TODAS, TOTAL_ACOES, type IdPerm, type Tipo } from "./dados.ts";
import { areasDES, H, type ConfigGuardada, type GrupoDoMenu } from "./leitura.ts";

// Acesso por Tela: o estado da tela (as colunas abertas e o que cada uma tem ligado) e as regras de onde cada configuração parte. O mesmo
// de dist/acessos/telas.js: a configuração de cada pessoa, cargo ou área é guardada no aparelho (cicluz-acessos-telas-v1) pelo
// base/acessos/hierarquia.ts, a cada mudança.

/** Para quem é a coluna. */
export type Alvo = {
  tipo: Tipo;
  id: string;
  nome: string;
  areaId?: string | undefined;
  cargoId?: string | undefined;
  areaNome?: string | undefined;
};
/** Uma coluna aberta: quem = linha com a lista aberta (o tipo dela) ou ''. */
export type Bloco = { id: number; alvo: Alvo | null; tipo: Tipo; quem: string; recolhida: boolean };
/** O que a coluna tem ligado. itens: o detalhe dos grupos de Cadastros Geral (por tela › nome do item › permissão). */
export type Registro = {
  telas: Record<string, Set<string>>;
  conhecidas: Set<string>;
  acoes: Set<string>;
  itens: Record<string, Record<string, Record<string, string>>>;
  chave: string;
  propria?: boolean;
};

export type Estado = {
  modo: "telas" | "acoes";
  foco: number;
  focar: string;
  hidratado: boolean;
  abertos: Set<string>;
  secAbertas: Set<string>;
  detAbertos: Set<string>;
  blocos: Bloco[];
  /** Fase de cada linha do cabeçalho: 0 aberta, 1 contraída (colunas estreitas com o nome), 2 oculta (só o ícone). */
  linhas: Record<Tipo, number>;
};

let seq = 0;
export const novoBloco = (tipo: Tipo): Bloco => ({ id: ++seq, alvo: null, tipo, quem: tipo, recolhida: false });
export const novoEstado = (): Estado => ({
  modo: "telas",
  foco: 0,
  focar: "",
  hidratado: false,
  abertos: new Set(),
  secAbertas: new Set(),
  detAbertos: new Set(),
  blocos: [],
  linhas: { pessoa: 0, cargo: 0, area: 0 },
});
/** Coluna estreita (só o nome na vertical): a linha do tipo contraída ou oculta, ou a coluna recolhida. */
export const ocultaCol = (estado: Estado, b: Bloco) => estado.linhas[b.tipo] >= 1 || b.recolhida;
/** As colunas que a matriz mostra: todas nas telas; nas ações especiais, só a que foi aberta. */
export const colunas = (estado: Estado) =>
  estado.modo === "acoes" ? estado.blocos.filter((b) => b.id === estado.foco) : estado.blocos;
export const ordenarBlocos = (estado: Estado) =>
  estado.blocos.sort((x, y) => TIPOS.indexOf(x.tipo) - TIPOS.indexOf(y.tipo));
export const idsDasAreasEscolhidas = (estado: Estado) =>
  new Set(estado.blocos.filter((b) => b.alvo && b.tipo === "area").map((b) => b.alvo!.id));
export const temAreaEscolhida = (estado: Estado) => estado.blocos.some((b) => b.alvo && b.tipo === "area");

export function copiarItens(it: Registro["itens"] | undefined): Registro["itens"] {
  const out: Registro["itens"] = {};
  Object.keys(it || {}).forEach((t) => {
    out[t] = {};
    Object.keys(it![t] || {}).forEach((n) => {
      out[t]![n] = { ...(it![t]![n] || {}) };
    });
  });
  return out;
}

/** Guarda a configuração da coluna (chave cicluz-acessos-telas-v1). */
export function guardar(r: Registro | null) {
  const h = H();
  if (!h || !r || !r.chave) return;
  const telas: Record<string, string[]> = {};
  Object.keys(r.telas).forEach((c) => {
    telas[c] = [...r.telas[c]!];
  });
  h.salvarConfig(r.chave, { telas, acoes: [...r.acoes], conhecidas: [...r.conhecidas], itens: copiarItens(r.itens) });
}
function lerConfigSalva(k: string): Registro | null {
  const h = H();
  const c: ConfigGuardada | undefined = h?.configs()[k];
  if (!c) return null;
  const r: Registro = {
    telas: {},
    conhecidas: new Set(c.conhecidas || []),
    acoes: new Set(c.acoes || []),
    itens: copiarItens(c.itens),
    chave: k,
    propria: !k.startsWith("area:"),
  };
  Object.keys(c.telas || {}).forEach((t) => {
    r.telas[t] = new Set(c.telas![t]);
  });
  return r;
}

/** As colunas que já têm configuração guardada voltam a aparecer ao abrir a tela. */
export function hidratarColunas(estado: Estado) {
  const h = H();
  if (!h) return;
  const areas = new Map(areasDES().map((a) => [a.id, a.nome]));
  const cargos = new Map(h.cargos().map((c) => [c.id, c.nome]));
  const gente = new Map(h.pessoas().map((p) => [p.id, p.name]));
  Object.keys(h.configs()).forEach((k) => {
    const tipo = k.slice(0, k.indexOf(":")) as Tipo;
    const resto = k.slice(k.indexOf(":") + 1);
    let alvo: Alvo | null = null;
    if (tipo === "area" && areas.has(resto)) alvo = { tipo, id: resto, nome: areas.get(resto)! };
    else if (tipo === "cargo") {
      const [areaId, cargoId] = resto.split("|") as [string, string];
      if (areas.has(areaId) && cargos.has(cargoId))
        alvo = { tipo, id: resto, nome: cargos.get(cargoId)!, areaId, cargoId, areaNome: areas.get(areaId)! };
    } else if (tipo === "pessoa" && gente.has(resto)) alvo = { tipo, id: resto, nome: gente.get(resto)! };
    const a = alvo;
    if (!a || estado.blocos.some((b) => b.alvo && b.alvo.tipo === a.tipo && b.alvo.id === a.id)) return;
    const b = novoBloco(tipo);
    b.quem = "";
    b.alvo = a;
    estado.blocos.push(b);
  });
  ordenarBlocos(estado);
}

export type Registros = Map<string, Registro>;

/** De onde a personalização parte: para o cargo, a da área escolhida mais próxima; para o colaborador, a do cargo dele ou a da área. */
function modeloDe(estado: Estado, registros: Registros, alvo: Alvo): Registro | null {
  const h = H();
  const colunaDaArea = (id: string) => estado.blocos.find((b) => b.alvo && b.tipo === "area" && b.alvo.id === id);
  const doCadeia = (areaId: string | undefined) => {
    const cadeia = h && h.dominio ? h.dominio.cadeiaDaArea(h.arvore(), areaId!) : [areaId!];
    for (const id of cadeia) {
      if (colunaDaArea(id)) return registros.get("area:" + id) || null;
    }
    return null;
  };
  if (alvo.tipo === "cargo") return doCadeia(alvo.areaId);
  if (alvo.tipo === "pessoa") {
    const col = estado.blocos.find((b) => b.alvo && b.tipo === "cargo" && b.alvo.cargoId === alvo.cargoId);
    return (col && registros.get("cargo:" + col.alvo!.id)) || doCadeia(alvo.areaId);
  }
  return null;
}

/**
 * O registro da coluna: o guardado; senão, a cópia do que valia (a do cargo ou a da área, configuração própria que daqui para a frente não
 * segue mais a de cima); a área nova começa com tudo ligado em todas as telas que existem AGORA (as que entram no menu depois aparecem
 * desligadas, com a etiqueta "Novo", até alguém ligar).
 */
export function registro(
  estado: Estado,
  registros: Registros,
  menu: GrupoDoMenu[],
  alvo: Alvo | null,
): Registro | null {
  if (!alvo) return null;
  const k = alvo.tipo + ":" + alvo.id;
  let r = registros.get(k);
  if (!r) {
    const salva = lerConfigSalva(k);
    if (salva) {
      registros.set(k, salva);
      return salva;
    }
    r = { telas: {}, conhecidas: new Set(), acoes: new Set(), itens: {}, chave: k };
    const pai = alvo.tipo === "area" ? null : modeloDe(estado, registros, alvo);
    if (pai) {
      const novo = r;
      Object.keys(pai.telas).forEach((c) => {
        novo.telas[c] = new Set(pai.telas[c]);
      });
      pai.conhecidas.forEach((c) => novo.conhecidas.add(c));
      pai.acoes.forEach((a) => novo.acoes.add(a));
      novo.itens = copiarItens(pai.itens);
      novo.propria = true;
    } else {
      const novo = r;
      menu.forEach((g) =>
        g.secoes.forEach((s) =>
          s.telas.forEach((t) => {
            novo.telas[t.chave] = new Set<IdPerm>(TODAS);
            novo.conhecidas.add(t.chave);
          }),
        ),
      );
    }
    if (alvo.tipo !== "area") r.propria = true;
    registros.set(k, r);
    guardar(r);
  }
  return r;
}

/** Quantas pessoas seguem cada configuração, depois de aplicar a prevalência (pessoa > cargo > área). */
export function quemSegueAgora(estado: Estado, registros: Registros): Record<string, number> {
  const h = H();
  if (!h || !h.dominio) return {};
  const configs: Record<string, { telas: Record<string, string[]>; acoes: string[] }> = {};
  estado.blocos.forEach((b) => {
    if (!b.alvo) return;
    const k = b.alvo.tipo + ":" + b.alvo.id;
    const r = registros.get(k);
    if (!r) return;
    const telas: Record<string, string[]> = {};
    Object.keys(r.telas).forEach((c) => {
      telas[c] = [...r.telas[c]!];
    });
    configs[k] = { telas, acoes: [...r.acoes] };
  });
  return h.dominio.quemSegue(h.pessoas(), configs, h.arvore());
}

/** O resumo de baixo do nome da coluna (telas ligadas, própria, quem segue e as novas desligadas; nas ações, quantas estão liberadas). */
export function resumo(o: {
  modo: Estado["modo"];
  reg: Registro | null;
  quem: Alvo | null | undefined;
  menu: GrupoDoMenu[];
  seguem: Record<string, number>;
}): string {
  const { reg, quem } = o;
  if (o.modo === "acoes")
    return reg ? reg.acoes.size + " de " + TOTAL_ACOES + " ações liberadas" : "Escolha para quem é esta coluna.";
  if (!reg) return "Escolha para quem é esta coluna.";
  let com = 0;
  let novas = 0;
  o.menu.forEach((g) =>
    g.secoes.forEach((s) =>
      s.telas.forEach((t) => {
        if (TODAS.some((id) => (reg.telas[t.chave] || new Set()).has(id))) com++;
        if (!reg.conhecidas.has(t.chave)) novas++;
      }),
    ),
  );
  const n = quem ? o.seguem[quem.tipo + ":" + quem.id] || 0 : 0;
  const partes: string[] = [];
  if (quem && quem.tipo === "cargo" && quem.areaNome) partes.push("em " + quem.areaNome);
  partes.push(com + (com === 1 ? " tela" : " telas"));
  if (quem && quem.tipo !== "area") partes.push("própria");
  if (quem && quem.tipo !== "pessoa") partes.push(n + (n === 1 ? " pessoa segue" : " pessoas seguem"));
  if (novas) partes.push(novas + (novas === 1 ? " nova, desligada" : " novas, desligadas"));
  return partes.join(" · ");
}
