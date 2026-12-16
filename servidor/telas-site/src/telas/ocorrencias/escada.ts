import {
  avisos,
  ehNivelComPunicao,
  NIVEL_ROTULO,
  sugestaoDaEscala,
  textoDoPasso,
  type Nivel,
  type Passo,
  type Sugestao,
} from "@cicluz/shared/dp/ocorrencias-catalogo.ts";
import { situacaoDoRotulo, tipoDoRotulo } from "@cicluz/shared/dp/ocorrencias-regras.ts";
import { dataBR, hoje } from "../../site/formato.ts";
import { conta } from "./regras.ts";
import type { EstadoDoCatalogo, LinhaDoCatalogo } from "./site.ts";
import type { Ocorrencia } from "./tipos.ts";

// Escada por reincidência e avisos do lançamento (bloco 08c), as mesmas regras do servidor (@cicluz/shared/dp/ocorrencias-catalogo.ts):
// a escada só SUGERE a próxima medida (mesma categoria e nível, dentro do período dos Parâmetros do DP) e os avisos (abono, INSS,
// exame de retorno, imediatidade) só avisam. Nada é aplicado nem bloqueado.

type Catalogo = {
  byId(id: string): LinhaDoCatalogo | null;
  catsOf(tipo: string, todas?: boolean): LinhaDoCatalogo[];
};
/** A linha do catálogo da ocorrência: pelo id e, se ele não estiver no servidor, pelo tipo + categoria + subcategoria (como a matriz). */
const linhaDa = (C: Catalogo | undefined, r: Ocorrencia) =>
  C?.byId(r.categoryId) ||
  (r.matrixCatId && C
    ? C.catsOf(r.type, true).find((x) => x.catId === r.matrixCatId && (x.subId || "") === (r.matrixSubId || ""))
    : null) ||
  null;

export type Atual = {
  id: string;
  pessoa: string;
  tipo: string;
  data: string;
  dias: number | null;
  situacao: string;
  comunicado: string;
};
export type Escada = { sugestao: Sugestao | null; textoDaSugestao: string; semNivel: boolean; avisos: string[] };

export function escadaDoLancamento(
  atual: Atual,
  linha: LinhaDoCatalogo | null,
  registros: readonly Ocorrencia[],
  C: Catalogo | undefined,
  est: EstadoDoCatalogo | null,
  disciplinar: boolean,
): Escada {
  const vazio: Escada = { sugestao: null, textoDaSugestao: "", semNivel: false, avisos: [] };
  if (!est || !atual.pessoa || !atual.data || !atual.tipo) return vazio;
  const lista = registros
    .filter((r) => r.collaboratorId === atual.pessoa)
    .map((r) => {
      const l = linhaDa(C, r);
      return {
        id: r.id,
        tipo: tipoDoRotulo(r.type) || "",
        data: r.date,
        dias: r.days || null,
        situacao: situacaoDoRotulo(r.status) || "",
        comunicado: r.communicated === "SIM",
        categoriaId: l?.catId || r.matrixCatId || null,
        nivel: l?.nivel || null,
      };
    });
  const eu = {
    id: atual.id,
    tipo: tipoDoRotulo(atual.tipo) || "",
    data: atual.data,
    dias: atual.dias,
    situacao: situacaoDoRotulo(atual.situacao) || "",
    comunicado: atual.comunicado === "SIM",
  };
  const r: Escada = { ...vazio, avisos: avisos(lista, eu, est.hoje || hoje(), est.imediatidadeDias) };
  if (!disciplinar || !linha) return r;
  if (!ehNivelComPunicao(linha.nivel)) return { ...r, semNivel: true };
  const meses = est.periodos[linha.nivel] ?? 0;
  const sugestao = sugestaoDaEscala({
    nivel: linha.nivel,
    categoriaId: linha.catId,
    data: atual.data,
    periodoMeses: meses,
    escala: (est.escala[linha.nivel]?.passos || []) as Passo[],
    anteriores: lista,
    ignorarId: atual.id || null,
  });
  if (!sugestao) return r;
  return {
    ...r,
    sugestao,
    textoDaSugestao:
      "Sugestão da escada (" +
      NIVEL_ROTULO[linha.nivel as Nivel] +
      "): " +
      textoDoPasso(sugestao.passo) +
      ". " +
      (sugestao.contadas
        ? conta(sugestao.contadas, "medida anterior", "medidas anteriores") + " nesta categoria e nível"
        : "Nenhuma medida anterior nesta categoria e nível") +
      " desde " +
      dataBR(sugestao.desde) +
      " (" +
      meses +
      " meses, Parâmetros de DES - Tipos de Ocorrência). Só sugere: a decisão é do DP e do jurídico; nada é aplicado automaticamente.",
  };
}

/** Atalhos de dias da suspensão: a faixa do passo sugerido pela escada (o valor continua editável). */
export function diasDaSugestao(s: Sugestao | null): number[] {
  const p = s?.passo;
  const l: number[] = [];
  if (p && p.diasMin !== null && p.diasMax !== null) for (let n = p.diasMin; n <= p.diasMax; n++) l.push(n);
  return l;
}
