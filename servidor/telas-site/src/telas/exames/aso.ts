import { site, type CicluzPeople } from "../../site/globais.ts";
import * as R from "./regras.ts";
import { avisoAptoPreso } from "./resultado.ts";
import type { Aso, ExameGravado } from "./tipos.ts";

// Recebimento e conferência do ASO (antes em dist/exam-aso.js). Tudo é lançado à mão: não há bot, leitura da imagem nem integração. A
// aptidão é a que consta no ASO do médico e só vale depois da conferência do DP. O exame e o ASO gravam no servidor; o arquivo fica no
// IndexedDB de Documentações.

export type AsoDigitado = Pick<
  Aso,
  "origin" | "issuedAt" | "receivedAt" | "doctor" | "crm" | "aptidao" | "nextPeriodicAt"
> & { arquivo: File | undefined; conferido: boolean };

/** Tudo o que impede salvar, numa frase só; "" quando está certo. */
export const errosDoAso = (a: AsoDigitado, temArquivo: boolean) =>
  [
    !a.arquivo && !temArquivo && "Anexe a foto ou o arquivo do ASO.",
    !a.issuedAt && "Informe a data de emissão.",
    !a.receivedAt && "Informe a data de recebimento.",
    a.issuedAt && a.receivedAt && a.receivedAt < a.issuedAt && "O recebimento não pode ser anterior à emissão.",
    a.origin === "Físico" &&
      (!a.doctor || !a.crm) &&
      "No recebimento físico, informe o médico emissor e o CRM conforme o documento.",
    !a.aptidao && "Informe o resultado de aptidão que consta no ASO.",
  ]
    .filter(Boolean)
    .join(" ");

const comoChegou = (a: Pick<Aso, "origin">) =>
  "ASO " + (a.origin === "WhatsApp" ? "recebido por WhatsApp" : "recebido fisicamente");

/** A anotação do histórico da pessoa quando o ASO é conferido. */
function anotacaoDoConferido(P: CicluzPeople, x: ExameGravado, aso: Aso) {
  const p = P.byId(x.personId);
  const depois =
    x.type !== "ADMISSIONAL"
      ? ""
      : aso.aptidao !== "APTO"
        ? " Fluxo de admissão não avança automaticamente."
        : p && P.isFlow2(p)
          ? " Período de Teste liberado."
          : " Cadastro Completo liberado.";
  return `${comoChegou(aso)} e conferido — exame ${R.tipoBonito(x.type).toLowerCase()}: ${aso.aptidao} (conforme o ASO).${depois}`;
}

export function criarAso(P: CicluzPeople, exames: () => ExameGravado[]) {
  /** O exame como está agora, para abrir a janela. Quem grava usa o que a janela abriu: se outro aparelho mudou o exame nesse meio
   * tempo, a versão antiga faz o servidor recusar, em vez de gravar por cima do que ninguém viu. */
  const deAgora = (x: ExameGravado) => exames().find((e) => e.id === x.id) || x;
  async function gravar(x: ExameGravado, aso: Aso) {
    const r = await P.salvarExame({
      ...x,
      aso,
      scheduleStatus: "Realizado",
      ...(aso.checkedAt ? { result: aso.aptidao } : {}),
    });
    if (r.erro) return r.erro;
    P.anotar(
      x.personId,
      aso.checkedAt ? anotacaoDoConferido(P, x, aso) : comoChegou(aso) + " — aguardando conferência do DP.",
    );
    return null;
  }
  const carimbo = () => ({ em: new Date().toISOString(), por: site().CicluzGP?.userName() || "" });

  return {
    deAgora,
    /** Receber (ou atualizar o recebimento): devolve o erro, ou null depois de gravar. */
    async receberAso(x: ExameGravado, digitado: AsoDigitado): Promise<string | null> {
      const { arquivo, conferido, ...campos } = digitado;
      const erros = [
        errosDoAso(digitado, !!x.aso?.file),
        conferido && campos.aptidao ? avisoAptoPreso(P, x, campos.aptidao) : "",
      ];
      if (erros.some(Boolean)) return erros.filter(Boolean).join(" ");
      let file = x.aso?.file ?? null;
      if (arquivo) {
        const r = await site().CicluzGP!.storeFile(arquivo);
        if (r.error || !r.meta) return r.error || "Não foi possível guardar o arquivo neste navegador.";
        file = r.meta;
      }
      const { em, por } = carimbo();
      return gravar(x, {
        ...campos,
        file,
        recordedAt: em,
        recordedBy: por,
        checkedAt: conferido ? em : null,
        checkedBy: conferido ? por : "",
      });
    },
    /** Conferir o ASO já recebido: daqui em diante o resultado dele vale. */
    conferirAso(x: ExameGravado, marcado: boolean): string | null | Promise<string | null> {
      if (!x.aso) return null;
      if (!marcado) return "Marque a conferência para concluir.";
      const preso = avisoAptoPreso(P, x, x.aso.aptidao);
      if (preso) return preso;
      const { em, por } = carimbo();
      return gravar(x, { ...x.aso, checkedAt: em, checkedBy: por });
    },
    /** A guia saiu (impressa, baixada ou enviada): o andamento passa a "Encaminhamento preparado". */
    marcarPreparada(id: string) {
      const x = exames().find((e) => e.id === id);
      if (x && !x.preparedAt) void P.salvarExame({ ...x, preparedAt: new Date().toISOString() });
    },
  };
}
