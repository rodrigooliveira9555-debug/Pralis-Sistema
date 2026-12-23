import { avisosDoDomingo, avisosDoFeriado, ordinal, textoDoDomingo } from "./clt.ts";
import {
  diaCurto,
  diaLongo,
  ORDEM,
  type Domingo,
  type FeriadoDoHorario,
  type Horario,
} from "./horario-regras.ts";
import { chip, grupoDeChips, linhaChips, mudarRotulo, notaViva, quadro, ver } from "./pecas-da-janela.ts";
import { ui } from "./site.ts";

// Domingo e feriado no Horário / Escala (Rodrigo, 28/11/2026). DOMINGO, só quando é dia de trabalho e fora do 12x36: é compensado? em que dia de
// folga da semana? quantos domingos de folga no mês (1 ou 2) e quais? No domingo de folga ele trabalha o dia que compensaria. FERIADO: trabalha?
// se trabalha, é compensado com folga em outro dia?

export function quadroDomingoFeriado(
  h: Horario | null,
  semana: { trabalhaNoDomingo(): boolean; dias(): ReadonlySet<string> },
  mudou: () => void,
) {
  const U = ui();
  const antes = h?.domingo;
  let compensado = antes?.compensado ?? null;
  let diaCompensa = antes?.diaCompensa ?? "";
  let folgaQtd = antes?.folgaQtd || 1;
  let folgas = [...(antes?.folgaDomingos ?? [])];
  const feriado: FeriadoDoHorario = {
    trabalha: h?.feriado?.trabalha ?? null,
    compensado: h?.feriado?.compensado ?? null,
  };

  const chips = {
    compensado: grupoDeChips("Domingo compensado"),
    dia: grupoDeChips("Dia que compensa o domingo"),
    quantos: grupoDeChips("Domingos de folga no mês"),
    quais: grupoDeChips("Qual domingo do mês folga"),
    feriado: grupoDeChips("Trabalha nos feriados"),
    feriadoCompensado: grupoDeChips("Feriado compensado"),
  };
  const linhas = {
    compensado: linhaChips("Domingo compensado? *", chips.compensado),
    dia: linhaChips("Dia que compensa *", chips.dia),
    quantos: linhaChips("Domingos de folga no mês *", chips.quantos),
    quais: linhaChips("Qual domingo folga *", chips.quais),
    feriado: linhaChips("Trabalha nos feriados? *", chips.feriado),
    feriadoCompensado: linhaChips("Feriado compensado? *", chips.feriadoCompensado),
  };
  const explicacao = notaViva();
  const avisoDomingo = notaViva(" org-aviso");
  const avisoFeriado = notaViva(" org-aviso");
  const q = quadro("Domingo e feriado");
  q.append(
    linhas.compensado,
    linhas.dia,
    linhas.quantos,
    U.notaNaLinha(linhas.quais, explicacao.no, avisoDomingo.no),
    linhas.feriado,
    U.notaNaLinha(linhas.feriadoCompensado, avisoFeriado.no),
  );

  const doDomingo = (): Domingo => ({
    compensado,
    diaCompensa: compensado ? diaCompensa : "",
    folgaQtd,
    folgaDomingos: [...folgas].sort(),
  });
  const simNao = (valor: boolean | null, por: (v: boolean) => void) =>
    [true, false].map((v) =>
      chip(v ? "Sim" : "Não", valor === v, () => {
        por(v);
        mudou();
      }),
    );
  function pintarDomingo() {
    // O dia que compensa é um dos dias de folga da semana (é o dia que ele passa a trabalhar na semana do domingo de folga).
    const livres = ORDEM.filter((d) => d !== "0" && !semana.dias().has(d));
    if (!livres.includes(diaCompensa)) diaCompensa = "";
    chips.compensado.replaceChildren(
      ...simNao(compensado, (v) => {
        compensado = v;
      }),
    );
    chips.dia.replaceChildren(
      ...(livres.length
        ? livres.map((d) =>
            chip(
              diaCurto(d),
              diaCompensa === d,
              () => {
                diaCompensa = d;
                mudou();
              },
              { dica: diaLongo(d), nome: diaLongo(d) },
            ),
          )
        : [U.el("span", "compras-valor", "Nenhum dia de folga na semana")]),
    );
    chips.quantos.replaceChildren(
      ...[1, 2].map((n) =>
        chip(n + " por mês", folgaQtd === n, () => {
          folgaQtd = n;
          folgas = [...folgas].sort().slice(0, n);
          mudou();
        }),
      ),
    );
    chips.quais.replaceChildren(
      ...[1, 2, 3, 4].map((k) => {
        const marcado = folgas.includes(k);
        const cheio = !marcado && folgas.length >= folgaQtd;
        return chip(
          ordinal(k),
          marcado,
          () => {
            folgas = marcado ? folgas.filter((x) => x !== k) : [...folgas, k];
            mudou();
          },
          {
            travado: cheio,
            dica: cheio
              ? "Já estão marcados " + folgaQtd + ": desmarque um para trocar"
              : ordinal(k) + " domingo do mês",
          },
        );
      }),
    );
    mudarRotulo(linhas.quais, "Qual domingo folga * (" + folgas.length + " de " + folgaQtd + ")");
    explicacao.escrever(textoDoDomingo(doDomingo()));
    avisoDomingo.escrever(avisosDoDomingo(doDomingo()).join(" "));
  }

  return {
    quadro: q,
    /** O que vai gravado de domingo e feriado. */
    valor: (): { domingo: Domingo | null; feriado: FeriadoDoHorario } => ({
      domingo: semana.trabalhaNoDomingo() ? doDomingo() : null,
      feriado: { trabalha: feriado.trabalha, compensado: feriado.trabalha ? feriado.compensado : null },
    }),
    pintar() {
      const domingo = semana.trabalhaNoDomingo();
      for (const l of [linhas.compensado, linhas.quantos, linhas.quais]) ver(l, domingo);
      ver(linhas.dia, domingo && compensado === true);
      if (domingo) pintarDomingo();
      chips.feriado.replaceChildren(
        ...simNao(feriado.trabalha, (v) => {
          feriado.trabalha = v;
        }),
      );
      ver(linhas.feriadoCompensado, feriado.trabalha === true);
      chips.feriadoCompensado.replaceChildren(
        ...simNao(feriado.compensado, (v) => {
          feriado.compensado = v;
        }),
      );
      avisoFeriado.escrever(avisosDoFeriado(feriado).join(" "));
    },
  };
}
