import { tipoDoRotulo } from "@cicluz/shared/dp/ocorrencias-regras.ts";
import { lerData } from "../../site/formato.ts";
import type { EstadoOcorrencias } from "./controle.ts";
import * as D from "./dados.ts";
import * as R from "./regras.ts";
import { doSite, type Matriz, type PecaDaFalta } from "./site.ts";

// A conferência do lançamento de DES - Ocorrências: junta o que a loja guarda com o que as peças do site escolheram (linha da matriz,
// aviso da falta, atestado) e devolve os erros por etapa, na ordem e com as mensagens do submitForm antigo (R.errosPorEtapa).

export type PecasDoLancamento = { matriz: Matriz | null; aviso: PecaDaFalta | null; atestado: PecaDaFalta | null };

export function conferirLancamento(e: EstadoOcorrencias, P: PecasDoLancamento) {
  const { matriz, aviso, atestado } = P;
  const propria = e.editando ? D.ocorrenciaPorId(e.editando) || null : null,
    C = doSite().CicluzOccurrenceCatalog,
    tipo = tipoDoRotulo(e.tipo);
  const linha = matriz?.row() || null,
    mx = matriz?.value() || { matrixCatId: "", matrixSubId: "", matrixLabel: "", rowId: "" },
    sub = matriz?.sub() || null,
    data = lerData(e.data);
  const dias = e.dias.trim() === "" ? null : Number(e.dias);
  const valorDoAviso = aviso?.valor() || null;
  const errosDoAviso = [...(aviso?.erros() || [])];
  if (valorDoAviso && tipo)
    errosDoAviso.push(
      ...((
        window as unknown as {
          CicluzOcorrenciasAviso?: { errosDoAviso(v: Record<string, unknown>): string[] };
        }
      ).CicluzOcorrenciasAviso?.errosDoAviso({
        tipo,
        comunicado: e.comunicado === "SIM",
        avisoEm: valorDoAviso["em"] || null,
        avisoCanal: valorDoAviso["canal"] || null,
        entradaPrevista: valorDoAviso["entrada"] || null,
        excecaoGrave: valorDoAviso["excecao"],
        excecaoJustificativa: valorDoAviso["justificativa"] || null,
      }) || []),
    );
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
    pedeCategoria: !!matriz && (R.ehDisciplinar(e.tipo) || !!C?.catsOf(e.tipo).length),
    linhaEscolhida: mx.rowId,
    linhaInvalida: !!linha && (!linha.active || linha.type !== e.tipo) && !(propria && propria.categoryId === linha.id),
    exigeDp: !!sub?.needsDP,
    exigeJuridico: !!sub?.needsLegal,
    podeFormalizar: D.dados().podeFormalizar,
    errosDoAviso,
    errosDoAtestado: atestado?.erros() || [],
    duplicada,
  });
  return { e, propria, linha, mx, sub, data, dias, valorDoAviso, erros };
}
