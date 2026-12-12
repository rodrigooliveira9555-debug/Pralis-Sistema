import { dobrar } from "@cicluz/shared/agenda/regras.ts";

// Regras puras do VND - Horário de Funcionamento, as mesmas da tela antiga (dist/compras/horario-funcionamento.js, até 12/12/2026):
// os dias da semana, o texto das faixas, o cruzamento de faixas, a conversão da versão 1, a sigla tirada do nome e a validação do
// cadastro e do horário criado por código. Nenhuma regra nova: o que ainda não foi decidido (qual horário vence quando dois ativos
// valem no mesmo dia, P-49) continua sem regra.

/** Uma faixa: em que dias vale e a hora em que abre e fecha ("HH:MM"). nome é opcional (Normal, Sábado, Feriado). */
export type Faixa = { id: string; nome?: string; dias: string[]; abre: string; fecha: string };
export type Identidade = { modo: "sigla" | "icone" | string; sigla: string; icone: string };
/** Horário como está gravado (cicluz-horarios-funcionamento-v2). Campos que a tela não conhece ficam como vieram. */
export type Horario = {
  id: string;
  nome: string;
  identidade: Identidade;
  faixas: Faixa[];
  ativo: boolean;
  criadoEm?: string;
  [campo: string]: unknown;
};
export type DadosV2 = { version: 2; itens: Horario[]; [campo: string]: unknown };
/** Versão 1 (um nome com dias e horas, chave ...-v1). */
export type HorarioV1 = {
  id: string;
  nome: string;
  dias?: unknown;
  abre: string;
  fecha: string;
  ativo?: boolean;
  criadoEm?: string;
};

export const KEY = "cicluz-horarios-funcionamento-v2";
export const KEY_V1 = "cicluz-horarios-funcionamento-v1";

// Segunda a domingo, depois feriado. A chave é o dia da semana do JavaScript (0 = domingo) ou "feriado".
export const DIAS: [chave: string, curto: string, longo: string][] = [
  ["1", "Seg", "Segunda-feira"],
  ["2", "Ter", "Terça-feira"],
  ["3", "Qua", "Quarta-feira"],
  ["4", "Qui", "Quinta-feira"],
  ["5", "Sex", "Sexta-feira"],
  ["6", "Sáb", "Sábado"],
  ["0", "Dom", "Domingo"],
  ["feriado", "Fer", "Feriado"],
];
export const ORDEM = DIAS.map((d) => d[0]);
export const HORA = /^([01]\d|2[0-3]):[0-5]\d$/;
const nomeLongo = (d: string) => DIAS.find((x) => x[0] === d)![2];
const nomeCurto = (d: string) => DIAS.find((x) => x[0] === d)![1];

/* ---------- Identificador ---------- */

/** Até 3 letras visíveis (um acento ou emoji conta como uma), em maiúsculas: a conta dos grupos (CicluzIdentity.compact, quando há). */
export const compactar = (v: unknown, compact?: (texto: unknown) => string) =>
  (compact
    ? compact(v)
    : Array.from(String(v || "").trim())
        .slice(0, 3)
        .join("")
  ).toLocaleUpperCase("pt-BR");
export const siglaDoNome = (nome: unknown, compact?: (texto: unknown) => string) =>
  compactar(String(nome || "").replace(/\s+/g, ""), compact);

/* ---------- Textos ---------- */

/** "1,2,3,4,5" → "Seg a Sex"; dias seguidos viram faixa (3 ou mais), o resto vai separado por vírgula; feriado por último. */
export function textoDosDias(dias: string[]) {
  const set = new Set(dias);
  const semana = ORDEM.slice(0, 7).filter((d) => set.has(d));
  const partes: string[] = [];
  let i = 0;
  while (i < semana.length) {
    let j = i;
    while (j + 1 < semana.length && ORDEM.indexOf(semana[j + 1]!) === ORDEM.indexOf(semana[j]!) + 1) j++;
    if (j - i >= 2) partes.push(nomeCurto(semana[i]!) + " a " + nomeCurto(semana[j]!));
    else for (let k = i; k <= j; k++) partes.push(nomeCurto(semana[k]!));
    i = j + 1;
  }
  if (set.has("feriado")) partes.push("Feriado");
  return partes.join(", ") || "—";
}
type Horas = { abre: string; fecha: string };
export const textoDasHoras = (f: Horas) => f.abre + "–" + f.fecha + (f.fecha < f.abre ? " (dia seguinte)" : "");
export const textoDaFaixa = (f: Horas & { dias: string[] }) => textoDosDias(f.dias) + " " + textoDasHoras(f);
/** Mesmo nome sem diferença de maiúscula, acento e espaço nas pontas. */
export const mesmoNome = (a: string, b: string) => dobrar(a).trim() === dobrar(b).trim();
/** Espaços juntados e sem espaço nas pontas. */
export const limparNome = (t: unknown) =>
  String(t || "")
    .trim()
    .replace(/\s+/g, " ");

/* ---------- Faixas que se cruzam ---------- */

// Cada faixa vira um trecho na semana (segunda 00:00 = minuto 0); quem fecha depois da meia-noite entra no dia seguinte (domingo à
// noite entra na segunda). Feriado é uma linha do tempo à parte.
const minutos = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3));
const SEMANA = 7 * 1440;
type Trecho = { dia: string; linha: "S" | "F"; ini: number; fim: number };
function trechos(f: Horas & { dias: string[] }): Trecho[] {
  const ini = minutos(f.abre);
  let fim = minutos(f.fecha);
  if (fim <= ini) fim += 1440;
  return f.dias.map((d) =>
    d === "feriado"
      ? { dia: d, linha: "F", ini, fim }
      : { dia: d, linha: "S", ini: ORDEM.indexOf(d) * 1440 + ini, fim: ORDEM.indexOf(d) * 1440 + fim },
  );
}
const cruza = (x: Trecho, y: Trecho) =>
  [0, SEMANA, -SEMANA].some((k) => (x.linha === "S" || k === 0) && x.ini < y.fim + k && y.ini + k < x.fim);
/** O primeiro cruzamento de duas faixas no mesmo dia ({ a, b, dia }, a e b a partir de 0), ou null. */
export function cruzamento(faixas: (Horas & { dias: string[] })[]) {
  for (let a = 0; a < faixas.length; a++) {
    for (let b = a + 1; b < faixas.length; b++) {
      for (const x of trechos(faixas[a]!)) {
        const y = trechos(faixas[b]!).find((t) => t.linha === x.linha && cruza(x, t));
        if (y) return { a, b, dia: x.linha === "F" ? "Feriado" : nomeLongo(x.dia) };
      }
    }
  }
  return null;
}

/* ---------- Versão 1 → 2 ---------- */

/** Cada horário antigo vira um horário com uma faixa, mesmo id, mesmo nome, mesma situação. Nada é descartado. */
export function converterV1(
  v1: { itens: HorarioV1[] },
  o: { agora: string; novoId: (prefixo: string) => string; compact?: ((texto: unknown) => string) | undefined },
) {
  return {
    version: 2 as const,
    convertidoDaV1Em: o.agora,
    itens: v1.itens.map((h) => ({
      id: h.id,
      nome: h.nome,
      ativo: h.ativo !== false,
      criadoEm: h.criadoEm,
      identidade: { modo: "sigla", sigla: siglaDoNome(h.nome, o.compact), icone: "relogio" },
      faixas: [{ id: o.novoId("fx"), dias: Array.isArray(h.dias) ? h.dias.slice() : [], abre: h.abre, fecha: h.fecha }],
    })),
  };
}

/* ---------- Validação ---------- */

/** O que a janela de cadastro manda salvar: o nome digitado, o identificador e as faixas (na ordem da tela). */
export type Formulario = {
  nome: string;
  identidade: Identidade;
  faixas: { nome: string; dias: string[]; abre: string; fecha: string }[];
};
/** Onde a tela põe o cursor quando a mensagem aparece. */
export type Foco = { campo: "nome" } | { campo: "sigla" } | { campo: "abre" | "fecha"; faixa: number } | null;

/**
 * A mesma ordem de mensagens da janela antiga. outros: os horários gravados (o próprio, ao editar, é ignorado pelo id).
 * Devolve a mensagem e onde focar, ou null quando pode salvar (nome: o nome já limpo).
 */
export function validarCadastro(
  f: Formulario,
  outros: { id: string; nome: string }[],
  idEditando: string | null,
): { erro: string; foco: Foco } | null {
  const nome = limparNome(f.nome);
  if (nome.length < 2) return { erro: "Informe o nome do horário.", foco: { campo: "nome" } };
  if (outros.some((x) => x.id !== idEditando && mesmoNome(x.nome, nome)))
    return { erro: 'Já existe um horário com o nome "' + nome + '". Escolha outro nome.', foco: { campo: "nome" } };
  if (f.identidade.modo === "sigla" && !f.identidade.sigla)
    return { erro: "Informe a sigla do horário (até 3 caracteres) ou escolha um ícone.", foco: { campo: "sigla" } };
  if (!f.faixas.length) return { erro: "Inclua pelo menos uma faixa de dias e horas.", foco: null };
  for (let i = 0; i < f.faixas.length; i++) {
    const v = f.faixas[i]!;
    const qual = f.faixas.length > 1 ? "Faixa " + (i + 1) + ": " : "";
    if (!v.dias.length) return { erro: qual + "marque pelo menos um dia.", foco: null };
    if (!HORA.test(v.abre))
      return { erro: qual + "informe a hora em que abre (HH:MM).", foco: { campo: "abre", faixa: i } };
    if (!HORA.test(v.fecha))
      return { erro: qual + "informe a hora em que fecha (HH:MM).", foco: { campo: "fecha", faixa: i } };
    if (v.abre === v.fecha)
      return {
        erro: qual + "abrir e fechar na mesma hora não é um horário. Informe horas diferentes.",
        foco: { campo: "fecha", faixa: i },
      };
  }
  const choque = cruzamento(f.faixas);
  if (choque)
    return {
      erro:
        "A Faixa " +
        (choque.a + 1) +
        " (" +
        textoDasHoras(f.faixas[choque.a]!) +
        ") e a Faixa " +
        (choque.b + 1) +
        " (" +
        textoDasHoras(f.faixas[choque.b]!) +
        ") se cruzam " +
        (/feira$/.test(choque.dia) ? "na " : "no ") +
        choque.dia +
        ". Ajuste as horas ou os dias.",
      foco: null,
    };
  return null;
}

/** Horário pedido por código (a rotina dos caixas PDV, dist/compras/horarios-dos-caixas.js). */
export type PedidoDeHorario = {
  id?: string;
  nome?: unknown;
  sigla?: unknown;
  faixas?: unknown;
};
/**
 * As mesmas regras da janela para o horário criado por código: nome único, sigla, faixas válidas que não se cruzam. Devolve o horário
 * pronto para gravar (sem criadoEm) ou o erro. Quem chama já tratou o id que existe.
 */
export function montarHorarioPorCodigo(
  p: PedidoDeHorario,
  itens: { nome: string }[],
  o: { novoId: (prefixo?: string) => string; compact?: ((texto: unknown) => string) | undefined },
): { ok: true; item: Horario } | { ok: false; erro: string } {
  const n = limparNome(p.nome);
  if (n.length < 2) return { ok: false, erro: "Informe o nome do horário." };
  if (itens.some((x) => mesmoNome(x.nome, n)))
    return { ok: false, erro: 'Já existe um horário com o nome "' + n + '".' };
  const sg = compactar(p.sigla || siglaDoNome(n, o.compact), o.compact);
  if (!sg) return { ok: false, erro: "Informe a sigla do horário." };
  const fx: Faixa[] = [];
  for (const f of (Array.isArray(p.faixas) ? p.faixas : []) as Partial<Faixa>[]) {
    if (
      !f ||
      !Array.isArray(f.dias) ||
      !f.dias.length ||
      !HORA.test(String(f.abre)) ||
      !HORA.test(String(f.fecha)) ||
      f.abre === f.fecha
    )
      return { ok: false, erro: "Faixa inválida." };
    fx.push({
      id: o.novoId("fx"),
      ...(f.nome ? { nome: String(f.nome).trim().slice(0, 30) } : {}),
      dias: f.dias.slice(),
      abre: f.abre!,
      fecha: f.fecha!,
    });
  }
  if (!fx.length) return { ok: false, erro: "Inclua pelo menos uma faixa de dias e horas." };
  const choque = cruzamento(fx);
  if (choque) return { ok: false, erro: "As faixas se cruzam em " + choque.dia + "." };
  return {
    ok: true,
    item: {
      id: p.id || o.novoId(),
      nome: n,
      identidade: { modo: "sigla", sigla: sg, icone: "relogio" },
      faixas: fx,
      ativo: true,
    },
  };
}

/** A lista da tela: filtrada pela busca (nome, sigla e faixas, sem acento), ativos primeiro e por nome. */
export function listaDaTela(itens: Horario[], busca: string) {
  return itens
    .filter((h) =>
      dobrar(h.nome + " " + h.identidade.sigla + " " + h.faixas.map(textoDaFaixa).join(" ")).includes(dobrar(busca)),
    )
    .sort((a, b) => (a.ativo === b.ativo ? 0 : a.ativo ? -1 : 1) || a.nome.localeCompare(b.nome, "pt-BR"));
}
