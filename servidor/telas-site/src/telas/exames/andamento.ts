import { hoje } from "../../site/formato.ts";
import type { LinhaDeExame } from "../../site/globais.ts";
import type { ExameGravado, Prestadores } from "./tipos.ts";

// O andamento do exame (antes em dist/exam-aso.js): sai dos registros, nada é gravado em dobro.

type Datado = Pick<ExameGravado, "scheduleStatus" | "result" | "date" | "preparedAt"> & {
  aso?: { checkedAt?: string | null };
};

/** [o texto, a classe da pill]. */
export function andamentoDoExame(x: Datado, dia = hoje()): [string, string] {
  if (x.scheduleStatus === "Cancelado") return ["Cancelado", ""];
  if (x.result === "NÃO APTO") return ["Concluído — inapto", "p-red"];
  if (x.result === "APTO") return ["Concluído — apto", "p-green"];
  if (x.aso && !x.aso.checkedAt) return ["ASO recebido — aguardando conferência", "p-yellow"];
  if (x.scheduleStatus === "Realizado") return ["Realizado — aguardando ASO", "p-red"];
  if (x.scheduleStatus === "Pendente" || !x.date) return ["Pendente de agendamento", "p-red"];
  if (x.date < dia) return ["Reagendamento necessário", "p-red"];
  if (x.preparedAt)
    return x.date === dia ? ["Aguardando realização", "p-yellow"] : ["Encaminhamento preparado", "p-yellow"];
  return ["Agendado", "p-yellow"];
}

const situacaoDoAso = (x: Datado) =>
  !x.aso ? "Sem ASO" : x.aso.checkedAt ? "ASO conferido" : "ASO aguardando conferência";

/** Os exames da pessoa para a ficha do colaborador, do mais novo ao mais antigo: só o andamento e a aptidão, nenhum dado clínico. */
export const examesParaFicha = (
  exames: ExameGravado[],
  pessoaId: string,
  prestadores: Prestadores | undefined,
): LinhaDeExame[] =>
  exames
    .filter((e) => e.personId === pessoaId)
    .sort((a, b) => String(b.date || b.createdAt).localeCompare(String(a.date || a.createdAt)))
    .map((e) => {
      const r = prestadores?.resolve(e.unit);
      return {
        id: e.id,
        type: e.type,
        date: e.date,
        provider: r?.provider.name || "",
        address: r ? r.address.label + " — " + r.address.street + ", " + r.address.city : "",
        status: andamentoDoExame(e)[0],
        result: e.result,
        aso: situacaoDoAso(e),
        file: e.aso?.file || null,
      };
    });
