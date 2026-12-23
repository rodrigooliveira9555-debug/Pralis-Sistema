import { salvarModelo, type HorarioNovo } from "../horarios/dados.ts";
import { avisosCLT } from "./clt.ts";
import { paraJornada } from "./conversao.ts";
import { todosHorarios, vinculados } from "./dados.ts";
import { quadroDiasDiferentes } from "./dias-diferentes.ts";
import { quadroDomingoFeriado } from "./domingo-feriado.ts";
import { redesenhar } from "./estado.ts";
import {
  CARGA_MAX,
  conferirJornada,
  DIAS,
  diaLongo,
  diasDaEscala,
  duracaoTexto,
  ehHora,
  ESCALA_FORA,
  ESCALAS,
  hhmm,
  liquido,
  minutosDe,
  naOrdem,
  nomeMontado,
  ORDEM,
  textoDosDias,
  type Horario,
} from "./horario-regras.ts";
import {
  chip,
  definirHora,
  grupoDeChips,
  linha,
  linhaChips,
  mudarRotulo,
  quadro,
  ver,
} from "./pecas-da-janela.ts";
import { quadroJornada } from "./quadro-jornada.ts";
import { cores, mesmoNome, NAO_SALVOU, siglaDoNome, ui } from "./site.ts";
import { textoDaCarga } from "./carga.ts";

// A janela do Horário / Escala, o cadastro real de todo o sistema (estrutura do Rodrigo, 27/11/2026). Na ordem: o nome, montado pelo sistema; a
// escala (5x2, 4x3 ou 12x36); os dias, na quantidade que a escala pede; a carga por semana (até 42h) ou por dia, a outra é calculada; domingo e
// feriado; a duração do intervalo, a entrada e o início do intervalo (as horas do dia, o fim do intervalo e a SAÍDA são contas); e os dias com
// horário diferente, cada um com as próprias horas: o que sobra da carga se divide pelos outros dias.

const TETO = CARGA_MAX * 60;
const novoId = () => "hr-" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

export function editarHorario(h: Horario | null, aoSalvar?: (h: Horario) => void) {
  const U = ui();
  let escala = h ? (ESCALAS.some((e) => e[0] === h.escala) ? h.escala : "") : "5x2";
  let dias = new Set(h ? h.dias : ORDEM.slice(0, 5));
  let cargaModo = h?.cargaModo === "dia" ? "dia" : "semana";
  const doze = () => escala === "12x36";

  /* ---------- Escala, dias e carga ---------- */
  // O nome não se digita: é o texto montado, que quebra em mais de uma linha (um campo de uma linha só cortava o fim).
  const nome = U.el("output", "compras-valor org-nome-montado");
  nome.value = h?.nome ?? "";
  const foraDaLei = h ? ESCALA_FORA[h.escala] : undefined;
  const fora = foraDaLei
    ? U.el("small", "profiles-note org-carga-calculada org-aviso", foraDaLei)
    : null;
  const chipsEscala = U.chips(
    ESCALAS.map(([e]) => [e, e] as const),
    escala,
    (v) => {
      escala = v;
      const n = diasDaEscala(v);
      if (n && dias.size !== n) dias = new Set(ORDEM.slice(0, n));
      fora?.remove();
      pintar();
    },
  );
  chipsEscala.setAttribute("aria-label", "Escala");
  const chipsDias = grupoDeChips("Dias de trabalho", " compras-dias-grade");
  const folga = U.el("span", "compras-valor");
  const inicial = h ? Math.min(TETO, Math.round(Number(h.cargaSemanal || 0) * 60)) : TETO;
  const carga = U.campoHora({
    rotulo: "Carga horária por semana",
    valor: inicial ? hhmm(inicial) : "",
    horas: CARGA_MAX + 1,
    maximo: hhmm(TETO),
  });
  const cargaDia = U.campoHora({
    rotulo: "Carga horária por dia",
    valor: hhmm(h && ehHora(h.entrada) && ehHora(h.saida) ? liquido(h) : 480),
    horas: 24,
    maximo: "23:59",
  });
  const chipsModo = U.chips(
    [
      ["semana", "Por semana"],
      ["dia", "Por dia"],
    ],
    cargaModo,
    (v) => {
      if (v === cargaModo) return;
      // Ao trocar, a carga do outro jeito já vem preenchida com a conta de agora.
      if (v === "dia") definirHora(cargaDia, hhmm(Math.round(minutosPadrao()) || 480));
      else definirHora(carga, hhmm(Math.min(TETO, Math.round(semanaMin()))));
      cargaModo = v;
      pintar();
    },
  );
  chipsModo.setAttribute("aria-label", "Carga informada por semana ou por dia");
  const calculada = U.el("small", "profiles-note org-carga-calculada compras-nota-linha");
  calculada.setAttribute("role", "status");

  const linhaEscala = linhaChips("Escala *", chipsEscala);
  if (fora) U.notaNaLinha(linhaEscala, fora);
  const linhaDias = linhaChips("Dias de trabalho *", chipsDias);
  const linhaFolga = linha("Dias de folga", folga);
  const nota12 = U.nota(
    "12x36: trabalha 12 horas e folga 36, ou seja, um dia sim e um dia não. Os dias da semana mudam de uma semana para outra, por isso não se marcam aqui.",
  );
  const linhaSemana = U.notaNaLinha(linhaChips("Carga horária por semana *", carga.caixa, carga.painel));
  const linhaDia = U.notaNaLinha(linhaChips("Carga horária por dia *", cargaDia.caixa, cargaDia.painel));
  const quadroEscala = quadro("Escala");
  quadroEscala.append(
    U.notaNaLinha(
      linhaChips("Nome (montado)", nome),
      U.el(
        "small",
        "profiles-note org-carga-calculada",
        "O nome se monta sozinho: escala · entrada às saída (almoço) · dias de trabalho · carga da semana.",
      ),
    ),
    linhaEscala,
    linhaDias,
    linhaFolga,
    nota12,
    linhaChips("Carga informada", chipsModo),
    linhaSemana,
    linhaDia,
  );

  /* ---------- Horário, dias diferentes, domingo e feriado ---------- */
  const padrao = quadroJornada(h, { gravado: Boolean(h) });
  const quadroHorario = quadro("Horário");
  quadroHorario.append(...padrao.nos);
  const semana = { dias: () => dias, trabalhaNoDomingo: () => dias.has("0") && !doze() };
  const diferentes = quadroDiasDiferentes(
    h,
    semana.dias,
    () => padrao.valor(Math.round(minutosPadrao())),
    () => pintar(),
  );
  const domingoFeriado = quadroDomingoFeriado(h, semana, () => pintar());
  const avisos = U.el("div", "org-contas");
  avisos.setAttribute("role", "status");

  /** Os dias diferentes: quantos são, quanto somam e quantos dias ficam no horário geral. */
  const dosDiferentes = () => {
    const lista = diferentes.minutos();
    return { n: lista.length, soma: lista.reduce((t, x) => t + x.min, 0), resto: dias.size - lista.length };
  };
  /** Minutos de cada dia do horário geral: a carga menos as horas dos dias diferentes, dividida pelos outros dias (no 12x36, ÷ 3,5). */
  function minutosPadrao(): number {
    if (cargaModo === "dia") return minutosDe(cargaDia.input.value);
    const total = minutosDe(carga.input.value);
    if (doze()) return total / 3.5;
    const { soma, resto } = dosDiferentes();
    return resto > 0 ? (total - soma) / resto : 0;
  }
  /** Carga da semana em minutos: a informada ou a conta (por dia × dias do horário geral + horas dos dias diferentes; no 12x36, × 3,5). */
  function semanaMin(): number {
    if (cargaModo === "semana") return minutosDe(carga.input.value);
    const dia = minutosDe(cargaDia.input.value);
    if (doze()) return dia * 3.5;
    const { soma, resto } = dosDiferentes();
    return dia * Math.max(0, resto) + soma;
  }
  function atual() {
    const geral = padrao.valor(Math.round(minutosPadrao()));
    return {
      escala,
      dias: doze() ? [] : naOrdem(dias),
      ...geral,
      porDia: doze() ? {} : diferentes.valor(geral),
      ...domingoFeriado.valor(),
      cargaModo,
      cargaSemanal: Math.round((semanaMin() / 60) * 100) / 100,
    };
  }

  /* ---------- Desenho ---------- */
  const pintarDias = () => {
    const n = diasDaEscala(escala);
    chipsDias.replaceChildren(
      ...DIAS.map(([d, curto, longo]) => {
        const cheio = Boolean(n) && !dias.has(d) && dias.size >= Number(n);
        const alternar = () => {
          if (!dias.delete(d)) dias.add(d);
          pintar();
        };
        return chip(curto, dias.has(d), alternar, {
          travado: cheio,
          dica: cheio ? "Na escala " + escala + " são " + n + " dias: desmarque um dia para trocar" : longo,
          nome: longo,
        });
      }),
    );
    mudarRotulo(linhaDias, "Dias de trabalho * (" + dias.size + (n ? " de " + n : "") + ")");
    folga.textContent = textoDosDias(ORDEM.filter((d) => !dias.has(d)));
  };
  function pintar() {
    domingoFeriado.pintar();
    pintarDias();
    const porDia = cargaModo === "dia";
    ver(linhaSemana, !porDia);
    ver(linhaDia, porDia);
    (porDia ? linhaDia : linhaSemana).append(calculada);
    for (const x of [linhaDias, linhaFolga, diferentes.quadro, diferentes.rodape]) ver(x, !doze());
    ver(nota12, doze());
    diferentes.pintar();
    recalcular();
  }
  function recalcular() {
    const minutosDia = Math.round(minutosPadrao());
    padrao.pintar(minutosDia);
    diferentes.recalcular();
    const { texto, aviso } = textoDaCarga({
      porDia: cargaModo === "dia",
      doze: doze(),
      dias: dias.size,
      minutosDia,
      total: Math.round(semanaMin()),
      diferentes: dosDiferentes(),
    });
    calculada.textContent = "Até " + hhmm(TETO) + " por semana (horas e minutos). " + texto;
    calculada.classList.toggle("org-aviso", aviso);
    // O quadro pode ter acabado de ajustar o início do intervalo: o nome e os avisos usam o horário já ajustado.
    const v = atual();
    nome.value = nomeMontado(v);
    avisos.replaceChildren(...avisosCLT(v).map((x) => U.el("small", "profiles-note org-aviso", x)));
  }

  function montar(form: HTMLFormElement) {
    if (h?.revisar?.length) form.append(U.nota("Revisar (veio do cadastro antigo): " + h.revisar.join(" ")));
    const quantos = h ? vinculados(h.id) : 0;
    if (quantos)
      form.append(
        U.nota(
          "Vinculado a " +
            quantos +
            (quantos === 1 ? " colaborador" : " colaboradores") +
            ": o que mudar vale para todos a partir de agora; o histórico guarda o anterior. O intervalo individual de cada um não muda.",
        ),
      );
    form.append(
      quadroEscala,
      domingoFeriado.quadro,
      quadroHorario,
      diferentes.quadro,
      diferentes.rodape,
      avisos,
    );
    U.rotuloNoCampo(form); // padrão do cadastro (Design System): nome dentro do quadro e cabeçalho de ponta a ponta
    U.topoDoCartao(form);
    form.addEventListener("input", recalcular);
    form.addEventListener("change", recalcular);
    form.addEventListener("click", () => setTimeout(recalcular, 0));
    pintar();
    setTimeout(() => (cargaModo === "dia" ? cargaDia : carga).input.focus(), 0);
  }

  /* ---------- Salvar ---------- */
  function erroDaCarga(quantosDias: number): string {
    const total = Math.round(semanaMin());
    const porDia = cargaModo === "dia";
    if (porDia && !(minutosPadrao() > 0)) return "Informe a carga horária por dia.";
    if (!(total > 0)) return "Informe a carga horária por semana (até " + hhmm(TETO) + ").";
    if (total > TETO)
      return (
        (porDia ? "Com essa carga por dia, a semana dá " + duracaoTexto(total) + ": " : "") +
        "a carga horária por semana vai até " +
        CARGA_MAX +
        " horas."
      );
    const semDia = diferentes.semDia();
    if (semDia || doze()) return semDia;
    if (dosDiferentes().n >= quantosDias)
      return "Todos os dias estão com horário diferente: deixe ao menos um dia no horário geral.";
    const semHoras = diferentes.semHoras();
    if (semHoras) return semHoras;
    return Math.round(minutosPadrao()) <= 0
      ? "As horas dos dias diferentes já ocupam a carga da semana: diminua as horas deles ou aumente a carga."
      : "";
  }
  function erroDaEscala({ dias: ds, domingo, feriado }: ReturnType<typeof atual>): string {
    if (!escala) return "Escolha a escala (5x2, 4x3 ou 12x36).";
    const n = diasDaEscala(escala);
    if (n && ds.length !== n)
      return `Na escala ${escala} a pessoa trabalha ${n} dias: marque ${n} dias (marcados: ${ds.length}).`;
    if (domingo) {
      if (domingo.compensado === null) return "Trabalha no domingo: diga se o domingo é compensado.";
      if (domingo.compensado && !domingo.diaCompensa)
        return "Escolha o dia de folga da semana que compensa o domingo.";
      if (domingo.folgaDomingos.length !== domingo.folgaQtd)
        return (
          "Marque qual domingo do mês ele folga (" +
          domingo.folgaQtd +
          (domingo.folgaQtd === 1 ? " domingo" : " domingos") +
          ")."
        );
    }
    if (feriado.trabalha === null) return "Diga se trabalha nos feriados.";
    if (feriado.trabalha && feriado.compensado === null)
      return "Diga se o feriado trabalhado é compensado com folga em outro dia.";
    return erroDaCarga(ds.length);
  }
  function erroDasHoras(v: ReturnType<typeof atual>): string {
    if (padrao.faltaInicio()) {
      padrao.focarInicio();
      return "Informe o início do intervalo.";
    }
    const erro = conferirJornada(v, doze() ? "" : "Horário de todos os dias: ");
    if (erro) {
      padrao.focar();
      return erro;
    }
    const semInicio = diferentes.semInicio();
    if (semInicio) return semInicio;
    for (const [d, x] of Object.entries(v.porDia)) {
      const e = conferirJornada(x, diaLongo(d) + ": ");
      if (e) return e;
    }
    return "";
  }
  function salvar(): string | undefined {
    const v = atual();
    const erro = erroDaEscala(v) || erroDasHoras(v);
    if (erro) return erro;
    const texto = nome.value.trim();
    if (texto.length < 2) return "Preencha a escala, a carga e a entrada para montar o nome.";
    if (todosHorarios().some((x) => x.id !== h?.id && mesmoNome(x.nome, texto)))
      return 'Já existe um horário / escala igual ("' + texto + '"). Escolha esse na lista.';
    const item: Horario = {
      id: h?.id ?? novoId(),
      nome: texto,
      nomeModo: "montado",
      sigla: siglaDoNome(texto),
      ...v,
    };
    if (!salvarModelo(item as unknown as HorarioNovo, paraJornada(item))) return NAO_SALVOU;
    U.avisar("Horário / escala " + (h ? "atualizado." : "criado."));
    aoSalvar?.(item);
    redesenhar();
    return undefined;
  }

  U.dialogo({
    titulo: h ? "Editar horário / escala" : "Novo horário / escala",
    ...cores(),
    montar,
    salvar,
  });
}
