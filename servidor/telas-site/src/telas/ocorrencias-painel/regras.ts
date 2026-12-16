import {
  ehNivelComPunicao,
  GRUPO_ROTULO,
  NIVEIS_COM_PUNICAO,
  NIVEL_ROTULO,
  sugestaoDaEscala,
  textoDoPasso,
  type Anterior,
  type Grupo,
  type Nivel,
  type NivelPunicao,
  type Passo,
  type Sugestao,
} from "@cicluz/shared/dp/ocorrencias-catalogo.ts";
import { ehDisciplinar, situacaoDoRotulo, tipoDoRotulo } from "@cicluz/shared/dp/ocorrencias-regras.ts";
import { situacaoDoAtestado, type EstadoAtestado } from "@cicluz/shared/dp/ocorrencias-aviso.ts";

// Regras do painel de DES - Ocorrências (pedido do Marco, 10/12/2026: telas do DP "mais ricas, profissionais e fáceis de usar"): o
// resumo do mês por nível, os atestados pendentes com o prazo, a reincidência pela escada e o histórico de uma pessoa. Só LEEM a lista
// que a tela já tem (src/telas/ocorrencias) e o catálogo (dist/occurrence-catalog.js); a escada e o atestado usam as regras do servidor
// (@cicluz/shared). Nada é gravado nem aplicado: a escada só sugere. Sem dado médico (CID, clínica, médico): o painel não os lê.

/** Ocorrência como a tela de Ocorrências guarda (window.CicluzOccurrences.list()). Só os campos que o painel usa. */
export type RegistroOcorrencia = {
  id: string;
  collaboratorId: string;
  collaboratorName?: string;
  collaboratorActive?: boolean;
  date: string;
  type: string;
  status: string;
  days?: number | null;
  matrixLabel?: string;
  categoryId?: string | null;
  matrixCatId?: string | null;
  matrixSubId?: string | null;
  atestado?: { prazo?: string | null; entregue?: string | null } | null;
  createdAt?: string;
};
/** Linha do catálogo (DES - Tipos de Ocorrência) como dist/dp/ocorrencias-catalogo-api.js guarda. */
export type LinhaCatalogo = {
  id: string;
  type: string;
  catId: string;
  subId: string;
  name: string;
  subcategory: string;
  grupo: Grupo | null;
  nivel: Nivel | null;
  active: boolean;
};
export type EstadoCatalogo = {
  linhas: LinhaCatalogo[];
  escala: Record<NivelPunicao, { passos: Passo[]; padrao: boolean }>;
  periodos: Record<NivelPunicao, number>;
  hoje: string;
  podeEditar: boolean;
  podeEditarEscala: boolean;
};

export const cancelada = (r: { status: string }) => /^Cancelad/.test(r.status || "");
const ativas = (lista: readonly RegistroOcorrencia[]) => lista.filter((r) => !cancelada(r));
export const plural = (n: number, um: string, varios: string) => n + " " + (n === 1 ? um : varios);

/** A linha do catálogo da ocorrência: pelo id e, sem ele, pelo tipo + categoria + subcategoria (como a tela de Ocorrências faz, escada.ts). */
export function linhaDaOcorrencia(linhas: readonly LinhaCatalogo[], r: RegistroOcorrencia): LinhaCatalogo | null {
  return (
    (r.categoryId ? linhas.find((c) => c.id === r.categoryId) : undefined) ??
    (r.matrixCatId
      ? linhas.find((c) => c.type === r.type && c.catId === r.matrixCatId && (c.subId || "") === (r.matrixSubId || ""))
      : undefined) ??
    null
  );
}

// ---------- Resumo do mês por nível ----------
export type ChaveNivel = Nivel | "sem";
export const ORDEM_NIVEIS: ChaveNivel[] = ["leve", "medio", "grave", "registro", "positiva", "sem"];
export const ROTULO_NIVEL: Record<ChaveNivel, string> = { ...NIVEL_ROTULO, sem: "Sem nível no catálogo" };
export type ResumoDoMes = { total: number; canceladas: number; porNivel: Record<ChaveNivel, number>; pessoas: number };

export function resumoDoMes(
  lista: readonly RegistroOcorrencia[],
  linhas: readonly LinhaCatalogo[],
  mes: string,
): ResumoDoMes {
  const doMes = lista.filter((r) => r.date.slice(0, 7) === mes);
  const porNivel = Object.fromEntries(ORDEM_NIVEIS.map((n) => [n, 0])) as Record<ChaveNivel, number>;
  const pessoas = new Set<string>();
  for (const r of ativas(doMes)) {
    porNivel[linhaDaOcorrencia(linhas, r)?.nivel ?? "sem"]++;
    pessoas.add(r.collaboratorId);
  }
  return {
    total: doMes.length - doMes.filter(cancelada).length,
    canceladas: doMes.filter(cancelada).length,
    porNivel,
    pessoas: pessoas.size,
  };
}

// ---------- Atestados pendentes ----------
export type AtestadoPendente = { r: RegistroOcorrencia; estado: EstadoAtestado; prazo: string };
/** Ocorrências ativas com atestado prometido e ainda não entregue (no prazo ou vencido), do prazo mais próximo ao mais distante. */
export function atestadosPendentes(lista: readonly RegistroOcorrencia[], agora: string): AtestadoPendente[] {
  const fora: AtestadoPendente[] = [];
  for (const r of ativas(lista)) {
    const prazo = r.atestado?.prazo;
    if (!prazo) continue;
    const estado = situacaoDoAtestado(
      { atestadoPrazoEm: prazo, atestadoEntregueEm: r.atestado?.entregue ?? null },
      agora,
    );
    if (estado === "pendente" || estado === "vencido") fora.push({ r, estado, prazo });
  }
  return fora.sort((a, b) => a.prazo.localeCompare(b.prazo));
}

// ---------- Reincidência (escada) ----------
/** A lista da pessoa no formato da escada (o mesmo que o lançamento monta, src/telas/ocorrencias/escada.ts). */
export function anterioresDaPessoa(
  lista: readonly RegistroOcorrencia[],
  linhas: readonly LinhaCatalogo[],
  pessoaId: string,
): Anterior[] {
  return lista
    .filter((r) => r.collaboratorId === pessoaId)
    .map((r) => {
      const l = linhaDaOcorrencia(linhas, r);
      return {
        id: r.id,
        tipo: tipoDoRotulo(r.type) ?? "",
        data: r.date,
        situacao: situacaoDoRotulo(r.status) ?? "",
        categoriaId: l?.catId ?? r.matrixCatId ?? null,
        nivel: l?.nivel ?? null,
      };
    });
}

export type Reincidencia = {
  pessoaId: string;
  nome: string;
  categoriaId: string;
  categoria: string;
  grupo: string;
  nivel: NivelPunicao;
  periodoMeses: number;
  sugestao: Sugestao;
};

/** Quem tem medida disciplinar contada pela escada hoje (mesma categoria e nível, dentro do período dos Parâmetros do DP), com a
 *  próxima medida que a escada sugere. Duas ou mais contadas = reincidente. Da que mais contou para a que menos. */
export function reincidencias(lista: readonly RegistroOcorrencia[], cat: EstadoCatalogo): Reincidencia[] {
  const fora: Reincidencia[] = [];
  const pessoas = new Map<string, string>();
  for (const r of lista)
    if (!pessoas.has(r.collaboratorId))
      pessoas.set(
        r.collaboratorId,
        (r.collaboratorName || "Sem nome") + (r.collaboratorActive === false ? " (inativo)" : ""),
      );
  for (const [pessoaId, nome] of pessoas) {
    const anteriores = anterioresDaPessoa(lista, cat.linhas, pessoaId);
    const vistos = new Set<string>();
    for (const a of anteriores) {
      if (!ehDisciplinar(a.tipo) || a.situacao === "cancelado" || !ehNivelComPunicao(a.nivel) || !a.categoriaId)
        continue;
      const chave = a.categoriaId + "|" + a.nivel;
      if (vistos.has(chave)) continue;
      vistos.add(chave);
      const periodoMeses = cat.periodos[a.nivel];
      const sugestao = sugestaoDaEscala({
        nivel: a.nivel,
        categoriaId: a.categoriaId,
        data: cat.hoje,
        periodoMeses,
        escala: cat.escala[a.nivel].passos,
        anteriores,
      });
      if (!sugestao || !sugestao.contadas) continue;
      const linha = cat.linhas.find((c) => c.catId === a.categoriaId);
      fora.push({
        pessoaId,
        nome,
        categoriaId: a.categoriaId,
        categoria: linha?.name ?? "Categoria fora do catálogo",
        grupo: linha?.grupo ? GRUPO_ROTULO[linha.grupo] : "",
        nivel: a.nivel,
        periodoMeses,
        sugestao,
      });
    }
  }
  return fora.sort((a, b) => b.sugestao.contadas - a.sugestao.contadas || a.nome.localeCompare(b.nome, "pt-BR"));
}

/** Medidas disciplinares ativas cujo cadastro não tem nível Leve, Médio ou Grave: a escada não as conta. */
export const disciplinaresSemNivel = (lista: readonly RegistroOcorrencia[], linhas: readonly LinhaCatalogo[]) =>
  ativas(lista).filter(
    (r) => ehDisciplinar(tipoDoRotulo(r.type) ?? "") && !ehNivelComPunicao(linhaDaOcorrencia(linhas, r)?.nivel ?? null),
  ).length;

export const textoDaSugestao = (s: Sugestao) => textoDoPasso(s.passo);
/** A próxima medida sugerida é suspensão ou justa causa (o âmbar fica só para estas). */
export const pesada = (s: Sugestao) => s.passo.medida !== "comunicado" && s.passo.medida !== "advertencia";
export const NIVEIS_DA_ESCADA = NIVEIS_COM_PUNICAO;

// ---------- Histórico da pessoa ----------
export type PessoaComOcorrencia = { id: string; nome: string; total: number };
export function pessoasComOcorrencia(lista: readonly RegistroOcorrencia[]): PessoaComOcorrencia[] {
  const m = new Map<string, PessoaComOcorrencia>();
  for (const r of lista) {
    const p = m.get(r.collaboratorId) ?? {
      id: r.collaboratorId,
      nome: (r.collaboratorName || "Sem nome") + (r.collaboratorActive === false ? " (inativo)" : ""),
      total: 0,
    };
    p.total++;
    m.set(r.collaboratorId, p);
  }
  return [...m.values()].sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));
}

export type HistoricoDaPessoa = {
  lista: RegistroOcorrencia[];
  ativas: number;
  disciplinares: number;
  canceladas: number;
  dias: number;
};
export function historicoDaPessoa(lista: readonly RegistroOcorrencia[], pessoaId: string): HistoricoDaPessoa {
  const dela = lista
    .filter((r) => r.collaboratorId === pessoaId)
    .sort((a, b) => b.date.localeCompare(a.date) || String(b.createdAt).localeCompare(String(a.createdAt)));
  const vivas = ativas(dela);
  return {
    lista: dela,
    ativas: vivas.length,
    disciplinares: vivas.filter((r) => ehDisciplinar(tipoDoRotulo(r.type) ?? "")).length,
    canceladas: dela.length - vivas.length,
    dias: vivas.reduce((s, r) => s + (r.days || 0), 0),
  };
}

/** Cor do selo da situação, a mesma da lista de Ocorrências (src/telas/ocorrencias/regras.ts e o fluxo disciplinar). */
const CORES: Record<string, string> = {
  Pendente: "p-yellow",
  "Em análise": "p-yellow",
  Justificada: "p-green",
  "Não justificada": "p-red",
  Concluída: "p-green",
  Cancelada: "p-red",
  Rascunho: "",
  Concluído: "p-green",
  Cancelado: "p-red",
};
export const corDaSituacao = (status: string) => CORES[status] ?? "p-yellow";

// ---------- Datas ----------
const MESES = [
  "janeiro",
  "fevereiro",
  "março",
  "abril",
  "maio",
  "junho",
  "julho",
  "agosto",
  "setembro",
  "outubro",
  "novembro",
  "dezembro",
];
export const rotuloMes = (ym: string) => MESES[Number(ym.slice(5, 7)) - 1] + " de " + ym.slice(0, 4);
export function andarMes(ym: string, n: number) {
  const d = new Date(Date.UTC(Number(ym.slice(0, 4)), Number(ym.slice(5, 7)) - 1 + n, 1));
  return d.getUTCFullYear() + "-" + String(d.getUTCMonth() + 1).padStart(2, "0");
}
const dois = (n: number) => String(n).padStart(2, "0");
/** Agora na hora local da loja, no formato do servidor (como dist/dp/ocorrencias-atestado.js). */
export function agoraLocal(d = new Date()) {
  return (
    d.getFullYear() +
    "-" +
    dois(d.getMonth() + 1) +
    "-" +
    dois(d.getDate()) +
    "T" +
    dois(d.getHours()) +
    ":" +
    dois(d.getMinutes())
  );
}
