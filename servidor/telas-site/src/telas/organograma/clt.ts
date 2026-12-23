import {
  cargaCalculada,
  diaLongo,
  doDia,
  duracaoTexto,
  ehHora,
  ESCALA_FORA,
  horasTexto,
  liquido,
  minDe,
  ORDEM,
  textoDosDias,
  vao,
  type Domingo,
  type FeriadoDoHorario,
  type Horario,
} from "./horario-regras.ts";

// Avisos da CLT do Horário / Escala e as contas de horas do cargo (Rodrigo, 27 e 28/11/2026). São só avisos: não impedem salvar, e a
// convenção coletiva da categoria pode prever outra coisa. Nenhum valor em dinheiro aparece aqui.

/** Os avisos de um horário; o mesmo aviso em vários dias vira uma linha só ("Seg a Sex: …"). */
export function avisosCLT(v: Omit<Horario, "id" | "nome">): string[] {
  const r: string[] = [];
  const fora = ESCALA_FORA[v.escala];
  if (fora) r.push(fora);
  if (!ehHora(v.entrada) || !ehHora(v.saida)) return r;
  const doze = v.escala === "12x36";
  const porTexto = new Map<string, string[]>();
  const juntar = (d: string | null, t: string) => {
    const dias = porTexto.get(t) ?? [];
    if (d) dias.push(d);
    porTexto.set(t, dias);
  };
  for (const d of doze ? [null] : v.dias) {
    const x = d ? doDia(v, d) : v;
    if (!ehHora(x.entrada) || !ehHora(x.saida)) continue;
    const total = vao(x.entrada, x.saida);
    const l = liquido(x);
    if (!doze && l > 10 * 60)
      juntar(
        d,
        duracaoTexto(l) +
          " de trabalho no dia passa de 10h, o máximo da CLT mesmo com compensação de horas (art. 59).",
      );
    else if (!doze && l > 8 * 60)
      juntar(
        d,
        duracaoTexto(l) +
          " de trabalho no dia passa das 8h: precisa de acordo de compensação de horas (art. 59, §2º); sem acordo, o que passa é hora extra.",
      );
    if (!x.intervaloInicio && total > 4 * 60 && total <= 6 * 60)
      juntar(d, "jornada de 4h a 6h: a CLT pede 15 minutos de intervalo (art. 71).");
  }
  porTexto.forEach((dias, t) =>
    r.push(dias.length ? textoDosDias(dias) + ": " + t : t.charAt(0).toUpperCase() + t.slice(1)),
  );
  if (doze) return r;
  // Descanso entre um dia e outro: no mínimo 11 horas (CLT, art. 66).
  for (const d of v.dias) {
    const prox = ORDEM[(ORDEM.indexOf(d) + 1) % 7]!;
    if (!v.dias.includes(prox)) continue;
    const a = doDia(v, d);
    const b = doDia(v, prox);
    if (!ehHora(a.entrada) || !ehHora(a.saida) || !ehHora(b.entrada)) continue;
    const descanso = 1440 + minDe(b.entrada) - (minDe(a.entrada) + vao(a.entrada, a.saida));
    if (descanso < 11 * 60)
      r.push(
        "Entre " +
          diaLongo(d) +
          " e " +
          diaLongo(prox) +
          " o descanso é de " +
          duracaoTexto(descanso) +
          ": a CLT pede no mínimo 11h (art. 66).",
      );
  }
  const semana = cargaCalculada(v);
  if (semana > 44 * 60 + 5) r.push("São " + duracaoTexto(semana) + " por semana: passa do limite de 44h da CLT.");
  return r;
}

/* ---------- Domingo e feriado ---------- */
export const ordinal = (k: number) => k + "º";
/** O que acontece com o domingo, em palavras. O 5º domingo, nos meses que têm, é trabalhado normalmente (Rodrigo, 28/11/2026). */
export function textoDoDomingo(d: Domingo): string {
  const folga = [...d.folgaDomingos].sort().map(ordinal).join(" e ");
  const dia = d.diaCompensa ? diaLongo(d.diaCompensa).toLowerCase() : "";
  let t = "";
  if (d.compensado === true)
    t = dia
      ? "Na semana em que trabalha o domingo, folga na " +
        dia +
        "." +
        (folga
          ? " No " +
            folga +
            " domingo do mês folga o domingo e trabalha a " +
            dia +
            ": nessa semana não há compensação."
          : "")
      : "Escolha o dia de folga da semana que compensa o domingo.";
  else if (d.compensado === false)
    t = "Domingo sem compensação." + (folga ? " Folga o " + folga + " domingo do mês." : "");
  if (t && folga)
    t +=
      " O 5º domingo, nos meses que têm, é trabalhado normalmente" +
      (d.compensado && dia ? " (com a folga na " + dia + ")." : ".");
  return t;
}
/** Comércio: pelo menos 1 domingo de folga a cada 3 semanas (Lei 10.101/2000, art. 6º). O pior caso é o mês com 5 domingos. */
export function avisosDoDomingo(d: Domingo): string[] {
  const avisos: string[] = [];
  const ks = [...d.folgaDomingos].sort();
  if (ks.length) {
    const saltos = ks.slice(1).map((k, i) => k - ks[i]!);
    saltos.push(5 - ks[ks.length - 1]! + ks[0]!);
    const maior = Math.max(...saltos);
    if (maior > 3)
      avisos.push(
        "No comércio, a lei pede pelo menos 1 domingo de folga a cada 3 semanas (Lei 10.101/2000, art. 6º): assim ele pode ficar até " +
          maior +
          " semanas sem folgar no domingo. Confira a convenção coletiva.",
      );
  }
  if (d.compensado === false)
    avisos.push("Domingo trabalhado sem outra folga na semana no lugar dele é pago em dobro (Súmula 146 do TST).");
  return avisos;
}
export function avisosDoFeriado(f: FeriadoDoHorario): string[] {
  if (f.trabalha !== true) return [];
  const avisos = [
    "No comércio, trabalhar em feriado precisa de autorização na convenção coletiva e respeitar a lei do município (Lei 10.101/2000, art. 6º-A).",
  ];
  if (f.compensado === false)
    avisos.push("Feriado trabalhado sem folga em outro dia é pago em dobro (Lei 605/49, art. 9º).");
  return avisos;
}

/* ---------- Contratação e forma de pagamento do cargo ---------- */
export type Contratacao = "clt" | "prestador";
export const CONTRATACOES: readonly (readonly [Contratacao, string])[] = [
  ["clt", "Colaborador (CLT)"],
  ["prestador", "Prestador de serviço"],
];
export const PAGAMENTOS: Record<Contratacao, readonly (readonly [string, string])[]> = {
  clt: [
    ["mensalista", "Mensalista"],
    ["horista", "Horista"],
    ["parcial", "Tempo parcial"],
    ["intermitente", "Intermitente"],
  ],
  prestador: [
    ["hora", "Por hora"],
    ["dia", "Por dia"],
    ["mes", "Por mês"],
    ["servico", "Por serviço"],
  ],
};
export const comoContratacao = (c: string | undefined): Contratacao => (c === "prestador" ? "prestador" : "clt");
export function nomePagamento(c: { contratacao?: string; pagamento?: string }): string {
  const contratacao = comoContratacao(c.contratacao);
  const p = PAGAMENTOS[contratacao].find((x) => x[0] === c.pagamento);
  return p ? p[1] + (contratacao === "prestador" ? " (prestador)" : " (CLT)") : "";
}
/**
 * As contas e os avisos do cargo com o horário marcado. Mensal = horas por semana × 5 (o × 5 já inclui o descanso semanal remunerado: 44h →
 * 220h). Avisos: CLT acima de 44h por semana (Constituição, art. 7º), tempo parcial acima de 30h (CLT, art. 58-A) e prestador com horário fixo
 * (CLT, art. 3º).
 */
export function contasDoCargo(contratacao: Contratacao, pagamento: string, horarios: Horario[]) {
  const linhas: string[] = [];
  const avisos: string[] = [];
  if (contratacao === "prestador") {
    for (const h of horarios)
      linhas.push(
        h.nome +
          ": " +
          duracaoTexto(liquido(h)) +
          " por dia · " +
          horasTexto(Number(h.cargaSemanal || 0)) +
          " por semana",
      );
    avisos.push(
      "Prestador de serviço não segue a CLT. Cuidado: horário fixo, subordinação e trabalho todo dia podem caracterizar vínculo de emprego (CLT, art. 3º).",
    );
    return { linhas, avisos };
  }
  if (pagamento === "intermitente") {
    linhas.push(
      "Intermitente: recebe pelas horas de cada convocação (CLT, art. 452-A). O horário / escala serve de referência.",
    );
    return { linhas, avisos };
  }
  for (const h of horarios) {
    const sem = Number(h.cargaSemanal || 0);
    if (pagamento === "horista")
      linhas.push(
        h.nome +
          ": " +
          duracaoTexto(liquido(h)) +
          " por dia · " +
          horasTexto(sem) +
          " por semana · recebe as horas trabalhadas + " +
          duracaoTexto(Math.round((sem * 60) / 6)) +
          " de descanso semanal (DSR) por domingo e feriado: a semana ÷ 6 dias úteis, a mesma conta do × 5 do mensalista (Lei 605/49)",
      );
    else
      linhas.push(
        h.nome +
          ": " +
          horasTexto(sem) +
          " por semana × 5 = " +
          horasTexto(sem * 5) +
          " por mês" +
          (h.escala === "12x36" ? " (no 12x36 o divisor pode variar conforme a convenção coletiva)" : ""),
      );
    if (pagamento === "parcial" && sem > 30)
      avisos.push(
        h.nome +
          ": tempo parcial vai até 30h por semana (CLT, art. 58-A); este horário tem " +
          horasTexto(sem) +
          ".",
      );
    if (pagamento !== "parcial" && sem > 44)
      avisos.push(h.nome + ": " + horasTexto(sem) + " por semana passa do limite de 44h da CLT.");
  }
  return { linhas, avisos };
}
