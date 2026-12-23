import {
  DURACOES,
  duracaoTexto,
  ehHora,
  hhmm,
  horaMais,
  liquido,
  minutosDe,
  SEIS_HORAS,
  vao,
  type Jornada,
} from "./horario-regras.ts";
import { definirHora, linha, linhaChips, notaViva, ver } from "./pecas-da-janela.ts";
import { ui } from "./site.ts";

// Os campos de uma jornada na janela do Horário / Escala: duração do intervalo, entrada e início do intervalo; o fim do intervalo e a saída são
// contas. No horário de todos os dias as horas do dia vêm da carga; num dia diferente (horasProprias) a pessoa as escolhe.

export type QuadroDaJornada = ReturnType<typeof quadroJornada>;
type Opcoes = {
  /** Fim do nome dos campos (" — horário diferente"). */
  rotulo?: string;
  horasProprias?: boolean;
  /** Abriu de um horário já gravado: sem intervalo é sem intervalo. */
  gravado?: boolean;
};

function duracaoInicial(x: Jornada | null, gravado: boolean): number {
  if (!x) return 60;
  if (x.intervaloInicio) return Number(x.intervaloMin || 0);
  return gravado || x.entrada ? 0 : 60;
}

export function quadroJornada(
  x: Jornada | null,
  { rotulo = "", horasProprias = false, gravado = false }: Opcoes = {},
) {
  const U = ui();
  const inicial = String(duracaoInicial(x, gravado));
  let dur = inicial;
  const duracao = U.chips(
    DURACOES.some((d) => d[0] === inicial) ? DURACOES : [...DURACOES, [inicial, duracaoTexto(Number(inicial))]],
    inicial,
    (v) => {
      dur = v;
    },
  );
  duracao.setAttribute("aria-label", "Duração do intervalo" + rotulo);
  const entrada = U.campoHora({ rotulo: "Entrada" + rotulo, valor: x?.entrada ?? "" });
  const inicio = U.campoHora({ rotulo: "Início do intervalo" + rotulo, valor: x?.intervaloInicio ?? "" });
  const trabalho = x && ehHora(x.entrada) && ehHora(x.saida) ? liquido(x) : 0;
  const horas = horasProprias
    ? U.campoHora({
        rotulo: "Horas de trabalho no dia" + rotulo,
        valor: trabalho > 0 ? hhmm(trabalho) : "",
        horas: 24,
        maximo: "23:59",
      })
    : null;

  const limites = notaViva();
  const textoHoras = U.el("span", "compras-valor");
  const fim = U.el("span", "compras-valor");
  const saida = U.el("span", "compras-valor");
  const linhaInicio = linhaChips("Início do intervalo *", inicio.caixa, inicio.painel);
  const linhaFim = linha("Fim do intervalo", fim);

  /** O horário do dia com a saída calculada: entrada + minutos de trabalho + intervalo. */
  const valor = (min: number): Jornada => {
    const d = Number(dur);
    const e = entrada.input.value;
    const i = d ? inicio.input.value : "";
    return {
      entrada: e,
      saida: ehHora(e) && min > 0 && min + d < 1440 ? horaMais(e, Math.round(min) + d) : "",
      intervaloInicio: i,
      intervaloMin: i ? d : 0,
    };
  };
  /** O intervalo cabe entre estas horas (no máximo 6h antes e 6h depois dele); o que está fora vai para o limite mais perto. */
  function ajustarInicio(min: number): string {
    const e = entrada.input.value;
    if (!Number(dur) || !ehHora(e) || min <= 0) return "";
    const de = Math.max(1, min - SEIS_HORAS);
    const ate = Math.min(SEIS_HORAS, min - 1);
    if (de > ate)
      return (
        "Com " +
        duracaoTexto(min) +
        " de trabalho no dia não cabe: com um intervalo, o máximo é 6h antes e 6h depois dele (12h)."
      );
    const dentro = (m: number) => Math.min(ate, Math.max(de, m));
    const escrito = inicio.input.value;
    if (!escrito) definirHora(inicio, horaMais(e, dentro(240)));
    else if (ehHora(escrito)) {
      const antes = vao(e, escrito);
      if (dentro(antes) !== antes) definirHora(inicio, horaMais(e, dentro(antes)));
    }
    return (
      "O início do intervalo fica entre " +
      horaMais(e, de) +
      " e " +
      horaMais(e, ate) +
      ": no máximo 6h da entrada até o intervalo e 6h do fim do intervalo até a saída."
    );
  }

  return {
    nos: [
      linhaChips("Duração do intervalo", duracao),
      linhaChips("Entrada *", entrada.caixa, entrada.painel),
      U.notaNaLinha(linhaInicio, limites.no),
      horas
        ? linha("Horas de trabalho no dia *", horas.caixa, horas.painel)
        : linha("Horas de trabalho no dia", textoHoras),
      linhaFim,
      linha("Saída", saida),
    ],
    valor,
    /** Tem intervalo, mas falta dizer quando começa. */
    faltaInicio: () => Number(dur) > 0 && !inicio.input.value,
    focarInicio: () => inicio.input.focus(),
    focar: () => entrada.input.focus(),
    /** As horas escolhidas no dia diferente. */
    minutosDia: () => (horas ? minutosDe(horas.input.value) : 0),
    pintar(min: number) {
      // Mais de 6 horas de trabalho no dia: intervalo obrigatório (CLT, art. 71); "Sem intervalo" não pode ser escolhido.
      const obriga = min > SEIS_HORAS;
      if (obriga && !Number(dur)) {
        dur = "60";
        duracao.atualizar(dur);
      }
      const sem = duracao.querySelector("button");
      if (sem) {
        sem.disabled = obriga;
        sem.title = obriga ? "Acima de 6 horas de trabalho o intervalo é obrigatório" : "";
      }
      limites.escrever(ajustarInicio(min));
      const v = valor(min);
      const d = Number(dur);
      ver(linhaInicio, d > 0);
      ver(linhaFim, d > 0);
      textoHoras.textContent = min > 0 ? duracaoTexto(min) : "—";
      fim.textContent = ehHora(v.intervaloInicio) ? horaMais(v.intervaloInicio, d) : "—";
      saida.textContent = v.saida || "—";
    },
  };
}
