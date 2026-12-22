import {
  calculadoraInicial,
  diaNegocio,
  finalizarCalculadora,
  transferenciaSchema,
  TRANSF_MAX_DIAS_ACEITE,
  type EstadoCalculadora,
  type TransferenciaEntrada,
} from "@cicluz/shared";

// Nova Transferência (CNT - Transferências), migrada de dist/transferencias/transferencias.js para React (22/12/2026). As conferências
// do Salvar são as do esboço, na mesma ordem, e agora o corpo vai para o servidor (/api/transferencias, P-48).

export type Retorno = { com: boolean; numero: string };
export type FormTransferencia = {
  valor: EstadoCalculadora;
  data: string;
  origem: string;
  destino: string;
  multiplo: boolean;
  destinos: string[];
  lacre: Retorno;
  retornos: Retorno[];
  aceite: { sim: boolean; modo: "" | "dias" | "horas" | "ambos"; dias: string; horas: string };
  temObs: boolean;
  obs: string;
};

export const formInicial = (): FormTransferencia => ({
  valor: calculadoraInicial(),
  data: diaNegocio(new Date()),
  origem: "",
  destino: "",
  multiplo: false,
  destinos: [],
  lacre: { com: false, numero: "" },
  retornos: [],
  aceite: { sim: false, modo: "dias", dias: "1", horas: "" },
  temObs: false,
  obs: "",
});

/** Trocar a origem tira a mesma conta do destino (e das várias). */
export function trocarOrigem(f: FormTransferencia, origem: string): FormTransferencia {
  return {
    ...f,
    origem,
    destino: f.destino === origem ? "" : f.destino,
    destinos: f.destinos.filter((d) => d !== origem),
  };
}

/**
 * O próximo retorno nasce IGUAL ao anterior (com ou sem lacre; o primeiro, sem). Se o anterior está com lacre e sem o número, não
 * adiciona: devolve o aviso.
 */
export function adicionarRetorno(lista: Retorno[]): { lista: Retorno[]; aviso: string } {
  const ult = lista[lista.length - 1];
  if (ult && ult.com && !ult.numero.trim())
    return { lista, aviso: "Insira o lacre do Retorno " + lista.length + " último (-) antes de adicionar o próximo." };
  return { lista: [...lista, { com: ult ? ult.com : false, numero: "" }], aviso: "" };
}

const hora24 = /^([01]\d|2[0-3]):[0-5]\d$/;

/** As conferências do Salvar, na ordem do esboço. Devolve o erro, ou o corpo que vai para a API. */
export function montarTransferencia(f: FormTransferencia): { erro: string } | { corpo: TransferenciaEntrada } {
  if (!f.data) return { erro: "Informe a data da transferência." };
  if (!f.origem || (f.multiplo ? !f.destinos.length : !f.destino)) return { erro: "Escolha a origem e o destino." };
  const v = finalizarCalculadora(f.valor);
  if ("erro" in v) return { erro: v.erro };
  if (!(v.total > 0)) return { erro: "Informe o valor da transferência." };
  const a = f.aceite;
  if (a.sim) {
    if (!a.modo) return { erro: "Escolha em que contar o tempo de aceite: dias, horas ou dias e horas." };
    const dias = parseInt(a.dias, 10) || 0;
    if (a.modo !== "horas" && (dias < 1 || dias > TRANSF_MAX_DIAS_ACEITE))
      return { erro: "Informe os dias do tempo de aceite (de 1 a " + TRANSF_MAX_DIAS_ACEITE + ")." };
    if (a.modo !== "dias" && !hora24.test(a.horas)) return { erro: "Informe as horas do tempo de aceite (hh:mm)." };
  }
  if (f.lacre.com && !f.lacre.numero.trim()) return { erro: "Informe o número do lacre da transferência." };
  if (f.retornos.some((r) => r.com && !r.numero.trim()))
    return { erro: "Informe o número do lacre de cada transferência de retorno com lacre." };
  const lacres = [
    ...(f.lacre.com ? [f.lacre.numero] : []),
    ...f.retornos.filter((r) => r.com).map((r) => r.numero),
  ].map((x) => x.trim().toLowerCase());
  if (new Set(lacres).size !== lacres.length) return { erro: "Os lacres precisam ser diferentes entre si." };
  const corpo: TransferenciaEntrada = {
    data: f.data,
    valorCentavos: v.total,
    notasCentavos: v.notas,
    moedasCentavos: v.moedas,
    origem: f.origem,
    destinos: f.multiplo ? f.destinos : [f.destino],
    lacreDestino: { comLacre: f.lacre.com, lacreNumero: f.lacre.com ? f.lacre.numero.trim() : null },
    retornos: f.retornos.map((r) => ({ comLacre: r.com, lacreNumero: r.com ? r.numero.trim() : null })),
    aceite: a.sim
      ? {
          modo: a.modo as "dias" | "horas" | "ambos",
          dias: a.modo === "horas" ? null : parseInt(a.dias, 10),
          horas: a.modo === "dias" ? null : a.horas,
        }
      : null,
    observacao: f.temObs ? f.obs.trim() : "",
  };
  // A mesma regra que o servidor confere (Zod do shared): o que passa aqui passa lá.
  const r = transferenciaSchema.safeParse(corpo);
  if (!r.success) return { erro: r.error.issues[0]?.message ?? "Confira os campos." };
  return { corpo };
}
