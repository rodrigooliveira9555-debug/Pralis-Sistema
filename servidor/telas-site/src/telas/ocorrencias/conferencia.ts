import { lerData } from "../../site/formato.ts";
import type { EstadoOcorrencias } from "./controle.ts";
import * as D from "./dados.ts";
import * as F from "./falta.ts";
import * as M from "./matriz.ts";
import * as R from "./regras.ts";
import { doSite } from "./site.ts";

// A conferência do lançamento de DES - Ocorrências: a categoria escolhida (matriz.ts), o aviso da falta e o atestado (falta.ts) e os
// erros por etapa, na ordem e com as mensagens do submitForm antigo (R.errosPorEtapa).

export function conferirLancamento(e: EstadoOcorrencias) {
  const propria = e.editando ? D.ocorrenciaPorId(e.editando) || null : null,
    C = doSite().CicluzOccurrenceCatalog;
  const mx = M.valorDaMatriz(e.tipo, e.categoria, e.linha),
    linha = M.linhaPorId(mx.rowId),
    sub = M.subDe(mx.rowId),
    data = lerData(e.data);
  const dias = e.dias.trim() === "" ? null : Number(e.dias);
  const valorDoAviso = F.valorDoAviso(e.tipo, e.comunicado, e.avisoFalta);
  const duplicada =
    R.ehDisciplinar(e.tipo) && !R.ehCancelada(e.situacao)
      ? D.registros().find(
          (r) =>
            r.id !== propria?.id &&
            R.ehDisciplinar(r.type) &&
            !R.ehCancelada(r.status) &&
            r.collaboratorId === e.pessoa &&
            r.date === data &&
            !!r.matrixSubId &&
            r.matrixSubId === mx.matrixSubId,
        ) || null
      : null;
  const erros = R.errosPorEtapa({
    pessoa: e.pessoa,
    tipo: e.tipo,
    data,
    dias,
    situacao: e.situacao,
    comunicado: e.comunicado,
    motivo: e.motivo,
    propria,
    pedeCategoria: !!C && (R.ehDisciplinar(e.tipo) || !!C.catsOf(e.tipo).length),
    linhaEscolhida: mx.rowId,
    linhaInvalida: !!linha && (!linha.active || linha.type !== e.tipo) && !(propria && propria.categoryId === linha.id),
    exigeDp: !!sub?.needsDP,
    exigeJuridico: !!sub?.needsLegal,
    podeFormalizar: D.dados().podeFormalizar,
    errosDoAviso: F.errosDoAviso(e.tipo, e.comunicado, e.avisoFalta),
    errosDoAtestado: F.errosDoAtestado(e.tipo, data, e.atestado),
    duplicada,
  });
  return { e, propria, linha, mx, sub, data, dias, valorDoAviso, erros };
}
