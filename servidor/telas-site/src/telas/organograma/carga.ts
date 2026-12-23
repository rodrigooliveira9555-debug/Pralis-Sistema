import { CARGA_MAX, duracaoTexto } from "./horario-regras.ts";

// A conta da carga em palavras, embaixo do campo da janela do Horário / Escala. Tudo em minutos.

export function textoDaCarga({
  porDia,
  doze,
  dias,
  minutosDia,
  total,
  diferentes,
}: {
  /** A carga informada é a do dia (a da semana é a conta) ou a da semana (a do dia é a conta). */
  porDia: boolean;
  doze: boolean;
  dias: number;
  minutosDia: number;
  total: number;
  /** Os dias com horário diferente: quantos, quanto somam e quantos dias ficam no horário geral. */
  diferentes: { n: number; soma: number; resto: number };
}): { texto: string; aviso: boolean } {
  const { n, soma, resto } = diferentes;
  const t = duracaoTexto;
  const nDias = resto + (resto === 1 ? " dia" : " dias");
  const ok = (texto: string) => ({ texto, aviso: false });
  if (porDia) {
    const conta = !minutosDia
      ? "Informe a carga por dia: a da semana e a saída saem dela."
      : doze
        ? "Carga por semana: " + t(minutosDia) + " × 3,5 plantões, em média = " + t(total) + "."
        : !dias
          ? "Marque os dias de trabalho."
          : "Carga por semana: " +
            t(minutosDia) +
            " × " +
            nDias +
            (n ? " + " + t(soma) + " dos dias diferentes" : "") +
            " = " +
            t(total) +
            ".";
    return total > CARGA_MAX * 60
      ? { texto: conta + " Passa do máximo de " + CARGA_MAX + "h por semana.", aviso: true }
      : ok(conta);
  }
  if (!total) return ok("Informe a carga por semana: as horas de cada dia e a saída saem dela.");
  if (doze)
    return ok(
      "Horas de trabalho no plantão: " +
        t(minutosDia) +
        " (" +
        t(total) +
        " ÷ 3,5 plantões por semana, em média).",
    );
  if (!dias) return ok("Marque os dias de trabalho.");
  if (resto <= 0) {
    const aviso = soma !== total;
    return {
      texto:
        "Todos os dias têm horário diferente: somam " +
        t(soma) +
        (aviso ? ", e a carga informada é " + t(total) + "." : "."),
      aviso,
    };
  }
  if (minutosDia <= 0)
    return {
      texto: "As horas dos dias diferentes (" + t(soma) + ") já ocupam a carga da semana (" + t(total) + ").",
      aviso: true,
    };
  return ok(
    "Horas de trabalho por dia: " +
      t(minutosDia) +
      " (" +
      t(total) +
      (n ? " − " + t(soma) + " dos dias diferentes" : "") +
      " ÷ " +
      nDias +
      ").",
  );
}
