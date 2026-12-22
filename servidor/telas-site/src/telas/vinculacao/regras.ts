import * as P from "@cicluz/shared/dp/pgr.ts";
import type { RiscosLoteEnvio } from "@cicluz/shared/dp/pgr-esquemas.ts";
import type { ExamesDoCargo } from "../exames/tipos.ts";
import type { PecaUniforme } from "../../site/globais.ts";

// Regras de DES - Vinculação Rápida, sem React: a tabela cargo × item de cada aba, montada dos dados que já existem (uniforme por
// cargo, riscos do PGR e exames por cargo), o que a pessoa mudou nela e o que vai para o servidor. Nada aqui é um cadastro novo.

export type Aba = "uniforme" | "epi" | "risco" | "exame";
export const ABAS: readonly (readonly [Aba, string])[] = [
  ["uniforme", "Cargo × Uniforme"],
  ["epi", "Cargo × EPI"],
  ["risco", "Cargo × Risco"],
  ["exame", "Cargo × Exame"],
];
export const ehAba = (v: unknown): v is Aba => ABAS.some(([k]) => k === v);

/** curto: o nome reduzido do cargo, que a busca também acha. */
export type Linha = { chave: string; nome: string; areas: string[]; curto?: string };
/** nome: o do cabeçalho em pé; completo: com o grupo, para o leitor de tela e a dica. */
export type Coluna = { id: string; nome: string; completo: string; grupo: string };
/** cargo → item → valor ("" ou ausente = sem vínculo). */
export type Valores = ReadonlyMap<string, ReadonlyMap<string, string>>;
export type Grade = {
  linhas: Linha[];
  colunas: Coluna[];
  valores: Valores;
  /** Célula que não muda por aqui, com o motivo. */
  travas: Valores;
  /** EPI que um risco do cargo pede no PGR, com o perigo. */
  pedidos: Valores;
};
export const VAZIO: Valores = new Map();
export const GRADE_VAZIA: Grade = { linhas: [], colunas: [], valores: VAZIO, travas: VAZIO, pedidos: VAZIO };

type Mapa = Map<string, Map<string, string>>;
const por = (m: Mapa, linha: string, coluna: string, valor: string) => {
  const l = m.get(linha) ?? new Map<string, string>();
  l.set(coluna, valor);
  m.set(linha, l);
};
const porNome = (a: { nome: string }, b: { nome: string }) => a.nome.localeCompare(b.nome, "pt-BR", { numeric: true });

// ---------- Uniforme e EPI ----------
export type ItemDoCargo = { uniformId: string; quantity: number };
export type Vinculos = Record<string, { jobName?: string; items: ItemDoCargo[]; versao?: number | null } | undefined>;
export const ehEpi = (p: PecaUniforme) => p.category === "EPI";

export function gradeDasPecas(
  aba: "uniforme" | "epi",
  linhas: Linha[],
  vinculos: Vinculos,
  pecas: PecaUniforme[],
  pedidos: Valores = VAZIO,
): Grade {
  const usadas = new Set(Object.values(vinculos).flatMap((v) => v?.items.map((i) => i.uniformId) ?? []));
  const daAba = pecas.filter((p) => ehEpi(p) === (aba === "epi") && (p.active !== false || usadas.has(p.id)));
  const grupos = [...new Set(daAba.map((p) => p.family))];
  const colunas = grupos.flatMap((g) =>
    daAba
      .filter((p) => p.family === g)
      .map((p) => {
        const curto = p.name.startsWith(g + " - ") ? p.name.slice(g.length + 3) : p.name;
        const fim = p.active === false ? " (inativo)" : "";
        return { id: p.id, nome: curto + fim, completo: p.name + fim, grupo: g };
      }),
  );
  const ids = new Set(colunas.map((c) => c.id));
  const valores: Mapa = new Map();
  for (const l of linhas)
    for (const i of vinculos[l.chave]?.items ?? [])
      if (ids.has(i.uniformId)) por(valores, l.chave, i.uniformId, String(i.quantity || 1));
  return { linhas, colunas, valores, travas: VAZIO, pedidos };
}

/** O EPI que os riscos de cada cargo pedem no PGR. cargoDaLinha: a chave do cargo no PGR (o uniforme guarda por outra chave). */
export function epiPedidoPeloPgr(
  riscos: P.Risco[],
  linhas: Linha[],
  cargoDaLinha: ReadonlyMap<string, string>,
): Valores {
  const m = new Map<string, Map<string, string>>();
  for (const l of linhas) {
    const cargo = cargoDaLinha.get(l.chave) ?? l.chave;
    for (const r of P.riscosDoCargo(riscos, cargo))
      for (const peca of r.epiPecas) {
        const ja = m.get(l.chave)?.get(peca);
        por(m, l.chave, peca, ja ? ja + ", " + r.perigo : r.perigo);
      }
  }
  return m;
}

export type EnvioDoCargo = { key: string; jobName: string; items: ItemDoCargo[]; versao: number | null | undefined };
/** Só os cargos que mudaram, cada um com o kit inteiro: a peça que a tabela não mostra continua no cargo. */
export function envioDasPecas(
  linhas: Linha[],
  vinculos: Vinculos,
  mudancas: Valores[],
): { cargos: EnvioDoCargo[] } | { erro: string } {
  const cargos: EnvioDoCargo[] = [];
  for (const l of linhas) {
    const doCargo = mudancas.flatMap((m) => [...(m.get(l.chave) ?? [])]);
    if (!doCargo.length) continue;
    const atual = vinculos[l.chave];
    const kit = new Map((atual?.items ?? []).map((i) => [i.uniformId, i.quantity || 1]));
    for (const [peca, valor] of doCargo)
      if (Number(valor)) kit.set(peca, Number(valor));
      else kit.delete(peca);
    if ([...kit.values()].some((q) => q > 3))
      return { erro: l.nome + " tem uma quantidade antiga maior que 3. Corrija para 0 a 3 e salve de novo." };
    cargos.push({
      key: l.chave,
      jobName: atual?.jobName || l.nome,
      items: [...kit].map(([uniformId, quantity]) => ({ uniformId, quantity })),
      versao: atual?.versao,
    });
  }
  return { cargos };
}

// ---------- Risco ----------
/** O mesmo perigo em cargos diferentes: tipo, nome sem acento nem maiúscula e componente químico. */
export const colunaDoRisco = (r: Pick<P.Risco, "tipo" | "perigo" | "componenteId">) =>
  [r.tipo, r.componenteId ?? "", P.chaveDoNome(r.perigo)].join("|");

export function gradeDosRiscos(linhas: Linha[], d: P.PgrResposta): Grade {
  const componentes = new Map(d.componentes.map((c) => [c.id, c]));
  const porColuna = new Map<string, P.Risco[]>();
  for (const r of d.riscos) porColuna.set(colunaDoRisco(r), [...(porColuna.get(colunaDoRisco(r)) ?? []), r]);
  const colunas = P.TIPOS_DE_RISCO.flatMap(([tipo, grupo]) =>
    [...porColuna]
      .filter(([, l]) => l[0]!.tipo === tipo)
      .map(([id, l]) => {
        const comp = l[0]!.componenteId ? componentes.get(l[0]!.componenteId)?.nome : "";
        const nome = l[0]!.perigo + (comp ? " (" + comp + ")" : "");
        return { id, nome, completo: grupo + ": " + nome, grupo };
      })
      .sort(porNome),
  );
  const valores: Mapa = new Map();
  const travas: Mapa = new Map();
  for (const l of linhas)
    for (const c of colunas) {
      const doCargo = porColuna.get(c.id)!.filter((r) => r.cargoChave === l.chave);
      const comp = porColuna.get(c.id)![0]!.componenteId;
      if (doCargo.length) por(valores, l.chave, c.id, doCargo[0]!.nivel);
      if (doCargo.length > 1)
        por(
          travas,
          l.chave,
          c.id,
          "Este perigo está " + doCargo.length + " vezes no cargo: ajuste em DES - PGR / Riscos.",
        );
      else if (!doCargo.length && comp && componentes.get(comp)?.ativo === false)
        por(travas, l.chave, c.id, "O componente químico está inativo no PGR.");
    }
  return { linhas, colunas, valores, travas, pedidos: VAZIO };
}

const mesmasPecas = (a: string[], b: string[]) => [...a].sort().join() === [...b].sort().join();
/** O que um cargo novo recebe do perigo: as medidas e o EPI, só quando são iguais em todos os cargos que já o têm. */
export function modeloDoRisco(d: P.PgrResposta, coluna: string) {
  const lista = d.riscos.filter((r) => colunaDoRisco(r) === coluna);
  const r = lista[0];
  if (!r) return null;
  const medidas = lista.every((x) => x.medidas === r.medidas);
  const epi = lista.every((x) => mesmasPecas(x.epiPecas, r.epiPecas));
  const cadastradas = new Set(d.epis.map((e) => e.id));
  return {
    tipo: r.tipo,
    perigo: r.perigo,
    componenteId: r.componenteId,
    medidas: medidas ? r.medidas : "",
    epiPecas: epi ? r.epiPecas.filter((p) => cadastradas.has(p)) : [],
    igual: medidas && epi,
  };
}

export function envioDosRiscos(d: P.PgrResposta, mudancas: Valores): RiscosLoteEnvio {
  const gravar: RiscosLoteEnvio["gravar"] = [];
  const excluir: RiscosLoteEnvio["excluir"] = [];
  for (const [cargoChave, itens] of mudancas)
    for (const [coluna, valor] of itens) {
      const atual = d.riscos.find((r) => r.cargoChave === cargoChave && colunaDoRisco(r) === coluna);
      if (!valor) {
        if (atual) excluir.push({ id: atual.id, versao: atual.versao });
        continue;
      }
      const nivel = valor as P.Nivel;
      if (atual) {
        const { id, versao, tipo, perigo, componenteId, medidas, epiPecas } = atual;
        gravar.push({ id, versao, cargoChave, tipo, perigo, componenteId, medidas, epiPecas, nivel });
        continue;
      }
      const modelo = modeloDoRisco(d, coluna);
      if (!modelo) continue;
      const { tipo, perigo, componenteId, medidas, epiPecas } = modelo;
      gravar.push({ id: null, versao: null, cargoChave, tipo, perigo, componenteId, medidas, epiPecas, nivel });
    }
  return { gravar, excluir };
}

/** Os riscos que vão sair do cargo ao salvar ("Piso molhado, de Padeiro"): a tela confirma antes. */
export function riscosQueSaem(g: Grade, mudancas: Valores): string[] {
  return g.linhas.flatMap((l) =>
    [...(mudancas.get(l.chave) ?? [])]
      .filter(([, valor]) => !valor)
      .map(([coluna]) => (g.colunas.find((c) => c.id === coluna)?.nome ?? "Risco") + ", de " + l.nome),
  );
}

// ---------- Exame ----------
export function gradeDosExames(linhas: Linha[], ativos: string[], cargos: ExamesDoCargo[]): Grade {
  const nomes = new Map(ativos.map((n) => [P.chaveDoNome(n), n]));
  const valem = new Set(nomes.keys());
  const doCargo = new Map(cargos.map((c) => [c.cargoChave, c]));
  // Exame desativado que ainda está num cargo aparece, para poder sair.
  for (const l of linhas)
    for (const n of doCargo.get(l.chave)?.complementares ?? [])
      if (!nomes.has(P.chaveDoNome(n))) nomes.set(P.chaveDoNome(n), n + " (desativado)");
  const grupo = "Exames complementares";
  const colunas = [...nomes].map(([id, nome]) => ({ id, nome, completo: nome, grupo })).sort(porNome);
  const valores: Mapa = new Map();
  for (const l of linhas)
    for (const n of doCargo.get(l.chave)?.complementares ?? []) por(valores, l.chave, P.chaveDoNome(n), "sim");
  const travas: Mapa = new Map();
  for (const l of linhas)
    for (const c of colunas)
      if (!valem.has(c.id) && !valores.get(l.chave)?.has(c.id))
        por(travas, l.chave, c.id, "Exame desativado: reative em DES - Tipos de Exame.");
  return { linhas, colunas, valores, travas, pedidos: VAZIO };
}

type EnvioDeExames = {
  cargoChave: string;
  periodicidadeMeses: number | null;
  complementares: string[];
  observacao: string;
  versao: number | null;
};
/** Só os cargos que mudaram, com o periódico e a observação que já tinham. */
export function envioDosExames(
  g: Grade,
  cargos: ExamesDoCargo[],
  mudancas: Valores,
): { cargos: EnvioDeExames[] } | { erro: string } {
  const lista: EnvioDeExames[] = [];
  for (const l of g.linhas) {
    const itens = mudancas.get(l.chave);
    if (!itens?.size) continue;
    const atual = cargos.find((c) => c.cargoChave === l.chave);
    const complementares = (atual?.complementares ?? []).filter((n) => itens.get(P.chaveDoNome(n)) !== "");
    for (const [id, valor] of itens) if (valor) complementares.push(g.colunas.find((c) => c.id === id)!.nome);
    if (complementares.length > 30)
      return { erro: l.nome + " ficaria com mais de 30 exames. Tire algum e salve de novo." };
    lista.push({
      cargoChave: l.chave,
      periodicidadeMeses: atual?.periodicidadeMeses ?? null,
      complementares,
      observacao: atual?.observacao ?? "",
      versao: atual?.versao ?? null,
    });
  }
  return { cargos: lista };
}

// ---------- O que mudou na tabela ----------
export const valorDe = (v: Valores, linha: string, coluna: string) => v.get(linha)?.get(coluna) ?? "";
export const quantas = (v: Valores) => [...v.values()].reduce((n, l) => n + l.size, 0);

/** Guarda a célula mudada; voltou ao que estava gravado, deixa de ser mudança. Só a linha mexida troca de objeto. */
export function mudarCelula(g: Grade, mudancas: Valores, linha: string, coluna: string, valor: string): Valores {
  const novo = valor === "0" ? "" : valor;
  const l = new Map(mudancas.get(linha));
  if (novo === valorDe(g.valores, linha, coluna)) l.delete(coluna);
  else l.set(coluna, novo);
  const m = new Map(mudancas);
  if (l.size) m.set(linha, l);
  else m.delete(linha);
  return m;
}

/** O mesmo valor em vários cargos; a célula travada fica como está. */
export function aplicarNaColuna(g: Grade, mudancas: Valores, linhas: Linha[], coluna: string, valor: string): Valores {
  let m = mudancas;
  for (const l of linhas) if (!g.travas.get(l.chave)?.has(coluna)) m = mudarCelula(g, m, l.chave, coluna, valor);
  return m;
}

/** Depois de reler do servidor: fica só a mudança que ainda existe na tabela e ainda é diferente do gravado. */
export function manterMudancas(g: Grade, mudancas: Valores): Valores {
  const linhas = new Set(g.linhas.map((l) => l.chave));
  const colunas = new Set(g.colunas.map((c) => c.id));
  let m: Valores = VAZIO;
  for (const [linha, itens] of mudancas)
    for (const [coluna, valor] of itens)
      if (linhas.has(linha) && colunas.has(coluna) && !g.travas.get(linha)?.has(coluna))
        m = mudarCelula(g, m, linha, coluna, valor);
  return m;
}

export function filtrarLinhas(linhas: Linha[], busca: string, area: string) {
  const termo = P.chaveDoNome(busca);
  return linhas.filter(
    (l) =>
      (!area || l.areas.includes(area)) && (!termo || P.chaveDoNome(l.nome + " " + (l.curto ?? "")).includes(termo)),
  );
}

/** O total do cargo, ao lado do nome: peças somadas; riscos e exames contados. */
export function totalDaLinha(
  aba: Aba,
  gravado: ReadonlyMap<string, string> | undefined,
  mudou: ReadonlyMap<string, string> | undefined,
) {
  const todos = new Map([...(gravado ?? []), ...(mudou ?? [])]);
  const pecas = aba === "uniforme" || aba === "epi";
  return [...todos.values()].reduce((n, v) => n + (pecas ? Number(v) || 0 : v ? 1 : 0), 0);
}
export const NOME_DO_TOTAL: Record<Aba, readonly [string, string]> = {
  uniforme: ["peça", "peças"],
  epi: ["EPI", "EPIs"],
  risco: ["risco", "riscos"],
  exame: ["exame", "exames"],
};

/** O que se pode aplicar numa coluna inteira. */
export const OPCOES: Record<Aba, readonly (readonly [string, string])[]> = {
  uniforme: [
    ["1", "1 peça"],
    ["2", "2 peças"],
    ["3", "3 peças"],
    ["", "Não usa"],
  ],
  epi: [
    ["1", "1 peça"],
    ["2", "2 peças"],
    ["3", "3 peças"],
    ["", "Não usa"],
  ],
  risco: [...P.NIVEIS, ["", "Sem o risco"]],
  exame: [
    ["sim", "Sim"],
    ["", "Não"],
  ],
};
