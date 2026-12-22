/*
 * Caixa — Abertura: regras puras (27/11/2026, pedido do Washington). Sem DOM e sem armazenamento. Portadas IGUAIS de
 * dist/caixa/abertura-regras.js (migração para TypeScript, 22/12/2026); teste em servidor/tests/unidade/caixa-regras.test.ts (os mesmos
 * casos do antigo tests/caixa-abertura-regras.cjs).
 * O roteiro da abertura (texto de reforço do Washington): escolher o grupo de vendas e o subgrupo (1M, 1T, 2M…), o sistema recupera o resto
 * (o hardware do subgrupo com o horário do dia), o operador confere o valor inicial e, ao confirmar, nasce um registro de caixa com um
 * IDENTIFICADOR ÚNICO, no formato proposto pelo texto: CX-AAAAMMDD-<subgrupo>-NNN (ex.: CX-20261127-1M-001).
 * O hardware aparece só com o NOME da máquina (TNP-PC-CXPDV-1); o horário do dia da semana vem numa linha própria (Washington, 01/12/2026).
 * Na casca, o subgrupo de PDV (nome no formato "1M", "2T"…) aponta para a conta de posto "Caixa 1M" (contaId cx-1m) que recebe o malote;
 * esse elo é pelo código do nome do subgrupo, só enquanto não há backend (o vínculo por id fica para depois, PROJECT_BRAIN/11).
 */

export const HORA = /^([01]\d|2[0-3]):[0-5]\d$/;
export const TURNOS = { M: "Manhã", T: "Tarde" } as const;

export type Posto = {
  numero: number;
  letra: "M" | "T";
  turno: string;
  contaId: string;
};
export type Faixa = { abre: string; fecha: string; doFeriado?: true };
/** O quadro de Horários Empresa: dias (0 = domingo … 6 = sábado, e "feriado") × turnos m/t/f. */
export type QuadroDeHorarios =
  | {
      dias?: Record<
        string,
        | Partial<Record<string, { abre?: string; fecha?: string } | undefined>>
        | undefined
      >;
    }
  | null
  | undefined;
/** O cadastro de VND - Horário de Funcionamento ligado ao subgrupo. */
export type HorarioDoSubgrupo =
  | {
      ativo?: boolean;
      faixas?:
        | (
            | { dias?: string[]; abre?: string; fecha?: string }
            | null
            | undefined
          )[]
        | null;
    }
  | null
  | undefined;

/** O posto que um subgrupo de PDV representa: "1M" → { numero: 1, letra: 'M', turno: 'Manhã', contaId: 'cx-1m' }; outro nome → null. */
export function postoDoSubgrupo(nome: unknown): Posto | null {
  const m = /^\s*(\d{1,2})\s*([MT])\s*$/i.exec(
    String(nome == null ? "" : nome),
  );
  if (!m) return null;
  const numero = parseInt(m[1]!, 10);
  const letra = m[2]!.toUpperCase() as "M" | "T";
  return {
    numero,
    letra,
    turno: TURNOS[letra],
    contaId: "cx-" + numero + letra.toLowerCase(),
  };
}

/** Só letras e números, em maiúsculas, sem acento ("1m" → "1M"; "Vendas Externas" → "VENDASEXTERNAS"); vazio vira "SG". */
export function sufixoDoSubgrupo(nome: unknown) {
  const s = String(nome == null ? "" : nome)
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "");
  return s || "SG";
}

const dataCompacta = (data: Date | string | null | undefined) => {
  if (data instanceof Date)
    return (
      String(data.getFullYear()) +
      String(data.getMonth() + 1).padStart(2, "0") +
      String(data.getDate()).padStart(2, "0")
    );
  return String(data || "")
    .replace(/\D/g, "")
    .slice(0, 8);
};

/**
 * O identificador do caixa que vai ser aberto: CX-AAAAMMDD-<subgrupo>-NNN. NNN é o próximo número do dia para aquele subgrupo (maior
 * número já usado + 1, a partir de "existentes", a lista de códigos já gravados), com três algarismos.
 */
export function codigoDoCaixa({
  data,
  subgrupo,
  existentes = [],
}: {
  data: Date | string;
  subgrupo: unknown;
  existentes?: unknown[] | null;
}) {
  const prefixo =
    "CX-" + dataCompacta(data) + "-" + sufixoDoSubgrupo(subgrupo) + "-";
  const maior = (existentes || []).reduce<number>((m, c) => {
    const t = String(c || "");
    if (!t.startsWith(prefixo)) return m;
    const n = /^(\d+)$/.exec(t.slice(prefixo.length));
    return n ? Math.max(m, parseInt(n[1]!, 10)) : m;
  }, 0);
  return prefixo + String(maior + 1).padStart(3, "0");
}

/** "06:00 às 14:00" quando os dois horários são válidos; senão ''. Fechar antes de abrir quer dizer "dia seguinte". */
export function horarioDeReferencia(inicio: unknown, fim: unknown) {
  if (!HORA.test(String(inicio || "")) || !HORA.test(String(fim || "")))
    return "";
  return (
    String(inicio) +
    " às " +
    String(fim) +
    (String(fim) < String(inicio) ? " (dia seguinte)" : "")
  );
}

/**
 * O horário cadastrado para o dia e o turno: "doc" é o quadro de Horários Empresa (dias × turnos m/t/f; o dia é o da semana do JavaScript,
 * 0 = domingo), "data" é uma Date e "letra" é M ou T (a do subgrupo). Devolve { abre, fecha } ou null se o dia não tem as duas horas válidas
 * nesse turno. "feriado": sendo feriado vale SÓ a faixa "Feriado" do quadro, nos dois turnos (Washington, 01/12/2026, dúvida 6); se a linha
 * Feriado não tem o turno, devolve null: não cai no dia da semana.
 */
export function faixaDoDia(
  doc: QuadroDeHorarios,
  data: Date | string,
  letra: unknown,
  feriado?: unknown,
): Faixa | null {
  const l = String(letra == null ? "" : letra).toLowerCase();
  const t = l === "m" || l === "t" ? l : "";
  const dia = data instanceof Date ? String(data.getDay()) : String(data);
  const valida = (
    f: { abre?: string; fecha?: string } | undefined | "" | null,
  ): f is { abre: string; fecha: string } =>
    Boolean(
      f && HORA.test(String(f.abre || "")) && HORA.test(String(f.fecha || "")),
    );
  const doDia = (k: string) =>
    (t && doc && doc.dias && doc.dias[k] && doc.dias[k]![t]) || undefined;
  if (feriado) {
    const ff = doDia("feriado");
    return valida(ff)
      ? { abre: ff.abre, fecha: ff.fecha, doFeriado: true }
      : null;
  }
  const f = doDia(dia);
  return valida(f) ? { abre: f.abre, fecha: f.fecha } : null;
}

/**
 * O horário PRÓPRIO do subgrupo (P-66, Washington, 30/11/2026). "horario" é o cadastro de VND - Horário de Funcionamento ligado ao subgrupo
 * ({ ativo, faixas: [{ dias, abre, fecha }] }); "data" é uma Date. Devolve { abre, fecha } do dia da semana ou, sendo hoje feriado, SÓ a
 * faixa "feriado" do horário (sem ela, null: aí vale a linha Feriado de Horários Empresa) ou null. Com mais de uma faixa no dia (ex.: fecha
 * no almoço), abre na mais cedo e fecha na última. Horário desativado não vale.
 */
export function faixaDoHorario(
  horario: HorarioDoSubgrupo,
  data: Date | string,
  feriado?: unknown,
): Faixa | null {
  if (!horario || horario.ativo === false) return null;
  const dia = data instanceof Date ? String(data.getDay()) : String(data);
  const dosDias = (k: string) =>
    (horario.faixas || []).filter(
      (f): f is { dias: string[]; abre: string; fecha: string } =>
        Boolean(
          f &&
          Array.isArray(f.dias) &&
          f.dias.includes(k) &&
          HORA.test(String(f.abre || "")) &&
          HORA.test(String(f.fecha || "")),
        ),
    );
  const deFeriado = Boolean(feriado);
  const faixas = deFeriado ? dosDias("feriado") : dosDias(dia);
  if (!faixas.length) return null;
  faixas.sort((a, b) => (a.abre < b.abre ? -1 : a.abre > b.abre ? 1 : 0));
  const abre = faixas[0]!.abre;
  const fecha = faixas[faixas.length - 1]!.fecha;
  return deFeriado ? { abre, fecha, doFeriado: true } : { abre, fecha };
}

/** A linha de horário da Abertura: "Segunda-feira: 06:00 às 13:51"; sem faixa no dia, "Segunda-feira: sem horário cadastrado". */
export function textoDoHorarioDoDia(
  nomeDoDia: unknown,
  faixa: Faixa | null | undefined,
) {
  const dia = String(nomeDoDia || "Hoje").trim();
  const h = faixa ? horarioDeReferencia(faixa.abre, faixa.fecha) : "";
  return dia + ": " + (h || "sem horário cadastrado");
}

/**
 * O horário de um posto (caixa PDV) num dia: o do horário LIGADO ao subgrupo (faixaDoHorario) e, se ele não tem faixa nesse dia, o de
 * Horários Empresa para o turno (faixaDoDia). Com "feriado", vale só a faixa Feriado de um dos dois. É a MESMA regra da Abertura de Caixa e
 * da Vendas dos PDVs (Washington, 01/12/2026).
 */
export function faixaDoPosto({
  horario,
  doc,
  letra,
  data,
  feriado,
}: {
  horario: HorarioDoSubgrupo;
  doc: QuadroDeHorarios;
  letra: unknown;
  data: Date | string;
  feriado?: unknown;
}) {
  return (
    faixaDoHorario(horario, data, feriado) ||
    faixaDoDia(doc, data, letra, feriado)
  );
}
