import {
  diaCurto,
  diaLongo,
  naOrdem,
  ORDEM,
  textoDosDias,
  type Horario,
  type Jornada,
} from "./horario-regras.ts";
import { chip, grupoDeChips, linhaChips, quadro } from "./pecas-da-janela.ts";
import { quadroJornada, type QuadroDaJornada } from "./quadro-jornada.ts";
import { ui } from "./site.ts";

// Dias com horário diferente: o horário geral vale para todos os dias de trabalho; só o dia que muda ganha um quadro, com as próprias horas (um
// quadro pode valer para mais de um dia). Só aparecem os dias de trabalho da escala, e um dia não fica em dois quadros.

type Diferente = {
  dias: Set<string>;
  quadro: HTMLElement;
  legenda: HTMLElement;
  chips: HTMLElement;
  jornada: QuadroDaJornada;
};
/** Os dias com horário próprio já gravados, juntando os que têm o mesmo. */
function gruposGravados(porDia: Horario["porDia"]) {
  const grupos = new Map<string, { x: Jornada; dias: string[] }>();
  for (const [d, x] of Object.entries(porDia ?? {})) {
    const chave = JSON.stringify(x);
    const g = grupos.get(chave) ?? { x, dias: [] };
    g.dias.push(d);
    grupos.set(chave, g);
  }
  return [...grupos.values()];
}

export function quadroDiasDiferentes(
  h: Horario | null,
  dias: () => ReadonlySet<string>,
  horarioGeral: () => Jornada,
  mudou: () => void,
) {
  const U = ui();
  const lista: Diferente[] = [];
  const q = quadro("Dias com horário diferente");
  const resumo = U.el("small", "profiles-note org-carga-calculada org-resumo-exc");
  const caixa = U.el("div", "compras-etapa");
  q.append(resumo, caixa);

  /** Dias de trabalho que ainda não têm horário diferente (o Adicionar sugere o último deles e fica apagado sem nenhum). */
  const livres = () => ORDEM.filter((d) => dias().has(d) && !lista.some((x) => x.dias.has(d)));
  const acoes = U.acoesDaLista({
    adicionar: "Adicionar dia diferente",
    excluir: "Excluir dia diferente",
    podeAdicionar: () => livres().length > 0,
    aoAdicionar: () => {
      const novo = adicionar(livres().slice(-1), horarioGeral());
      mudou();
      novo.quadro.scrollIntoView({ block: "nearest" });
    },
  });
  function adicionar(iniciais: string[], x: Jornada): Diferente {
    const f = quadro("", "org-excecao");
    const jornada = quadroJornada(x, {
      rotulo: " — horário diferente",
      horasProprias: true,
      gravado: Boolean(h),
    });
    const e: Diferente = {
      dias: new Set(iniciais),
      quadro: f,
      legenda: f.querySelector("legend")!,
      chips: grupoDeChips("", " compras-dias-grade"),
      jornada,
    };
    f.append(linhaChips("Dias *", e.chips), ...jornada.nos);
    U.iconarLinhas(f);
    lista.push(e);
    // Embaixo: Excluir (o dia volta ao horário de todos os dias) e, no último, Adicionar.
    caixa.append(
      f,
      acoes.item({
        aoExcluir: () => {
          lista.splice(lista.indexOf(e), 1);
          f.remove();
          mudou();
        },
      }),
    );
    return e;
  }
  for (const g of gruposGravados(h?.porDia)) adicionar(g.dias, g.x);

  const pintarDias = (e: Diferente, i: number) => {
    for (const d of e.dias) if (!dias().has(d)) e.dias.delete(d);
    e.legenda.textContent = "Horário diferente " + (i + 1) + (e.dias.size ? ": " + textoDosDias(e.dias) : "");
    e.chips.setAttribute("aria-label", "Dias do horário diferente " + (i + 1));
    e.chips.replaceChildren(
      ...naOrdem(dias()).map((d) => {
        const usado = lista.some((o) => o !== e && o.dias.has(d));
        const alternar = () => {
          if (!e.dias.delete(d)) e.dias.add(d);
          mudou();
        };
        return chip(diaCurto(d), e.dias.has(d), alternar, {
          travado: usado,
          dica: diaLongo(d) + (usado ? " já tem outro horário diferente" : ""),
          nome: diaLongo(d),
        });
      }),
    );
  };

  return {
    quadro: q,
    rodape: acoes.vazio,
    /** Cada dia diferente e as horas dele. */
    minutos: () =>
      lista.flatMap((e) =>
        [...e.dias].filter((d) => dias().has(d)).map((d) => ({ d, min: e.jornada.minutosDia() })),
      ),
    /** Os horários próprios, por dia; o que ficou igual ao geral não conta. */
    valor(geral: Jornada): Record<string, Jornada> {
      const porDia: Record<string, Jornada> = {};
      for (const e of lista) {
        const v = e.jornada.valor(e.jornada.minutosDia());
        if (JSON.stringify(v) === JSON.stringify(geral)) continue;
        for (const d of e.dias) if (dias().has(d)) porDia[d] = v;
      }
      return porDia;
    },
    pintar() {
      lista.forEach(pintarDias);
      acoes.pintar();
      const diferentes = new Set(lista.flatMap((e) => [...e.dias]));
      resumo.textContent = diferentes.size
        ? "O horário acima vale para " +
          textoDosDias(naOrdem(dias()).filter((d) => !diferentes.has(d))) +
          "; os dias abaixo têm horário e horas próprios, e o resto da carga se divide pelos outros dias."
        : "O horário acima vale para todos os dias de trabalho (" +
          textoDosDias(dias()) +
          '). Se algum deles for diferente (ex.: sábado só de manhã), use "Dia com horário diferente" só para ele.';
    },
    recalcular: () => lista.forEach((e) => e.jornada.pintar(e.jornada.minutosDia())),
    /** O que falta nos quadros; leva a pessoa até ele. */
    semDia(): string {
      const e = lista.find((x) => !x.dias.size);
      e?.quadro.scrollIntoView({ block: "nearest" });
      return e ? "Um horário diferente está sem dia marcado: marque o dia ou tire o quadro." : "";
    },
    semHoras(): string {
      const e = lista.find((x) => !x.jornada.minutosDia());
      e?.quadro.scrollIntoView({ block: "nearest" });
      return e ? "Informe as horas de trabalho do dia diferente." : "";
    },
    semInicio(): string {
      const e = lista.find((x) => x.jornada.faltaInicio());
      e?.jornada.focarInicio();
      return e ? "Informe o início do intervalo do dia diferente." : "";
    },
  };
}
