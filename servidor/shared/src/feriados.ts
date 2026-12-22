/*
 * Configurações → Empresa → Feriados — regras puras (01/12/2026, pedido do Washington: o cadastro de feriados é GERAL, não é de colaborador).
 * Fonte única desde a migração para React (entrega 21, 21/12/2026): a tela nova e o servidor usam este arquivo; o site antigo (Caixa,
 * Cadastros e a separação das escalas) usa a cópia gerada dist/acessos/feriados-dominio.js (servidor/scripts/gerar-regras-feriados.mjs),
 * testada em tests/feriados-dominio.cjs.
 * Um feriado é { id, date: 'AAAA-MM-DD', name, createdAt, cancelledAt? }. Os feriados são digitados pela empresa (a plataforma não traz lista).
 * Cancelar não apaga: o registro fica com cancelledAt e deixa de valer. Não pode haver dois feriados ativos na mesma data.
 * Quem lê: DES - Escala Individual (marca o dia), Abertura de Caixa (usa a faixa "Feriado" de Horários Empresa neste dia).
 */
export type Feriado = { id: string; date: string; name: string; createdAt?: string; updatedAt?: string; cancelledAt?: string; origem?: string };
type Talvez = Partial<Feriado> | null | undefined;
const DATA = /^(\d{4})-(\d{2})-(\d{2})$/;

/** Data de calendário real (31/02 não vale). */
export function dataValida(iso: unknown): boolean {
  const m = DATA.exec(String(iso || ""));
  if (!m) return false;
  const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  return d.getFullYear() === Number(m[1]) && d.getMonth() === Number(m[2]) - 1 && d.getDate() === Number(m[3]);
}

export const ativos = <T extends Talvez>(lista: readonly T[] | null | undefined): NonNullable<T>[] =>
  (Array.isArray(lista) ? lista : []).filter((h): h is NonNullable<T> => Boolean(h && !h.cancelledAt));
/** Ativos, do mais antigo para o mais novo. */
export const ordenados = <T extends Talvez>(lista: readonly T[] | null | undefined) =>
  ativos(lista)
    .slice()
    .sort((a, b) => String(a.date).localeCompare(String(b.date)));
/** O feriado ativo de uma data 'AAAA-MM-DD' (ou null). */
export const noDia = <T extends Talvez>(lista: readonly T[] | null | undefined, iso: string) => ativos(lista).find((h) => h.date === iso) || null;
/** 'AAAA-MM-DD' de uma Date, no fuso do computador. */
export const isoDe = (data: Date) =>
  data.getFullYear() + "-" + String(data.getMonth() + 1).padStart(2, "0") + "-" + String(data.getDate()).padStart(2, "0");

/** Mensagem do primeiro problema, ou '' quando pode salvar. "ignorarId" é o feriado que está sendo editado. */
export function validar(h: Talvez, lista: readonly Talvez[] | null | undefined, ignorarId?: string): string {
  const nome = String((h && h.name) || "").trim();
  if (!dataValida(h && h.date)) return "Informe a data do feriado (DD/MM/AA).";
  if (nome.length < 2) return "Informe o nome do feriado.";
  if (nome.length > 60) return "O nome do feriado tem no máximo 60 letras.";
  const outro = ativos(lista).find((x) => x.date === h!.date && x.id !== ignorarId);
  if (outro) return "Já existe um feriado nesta data: " + outro.name + ".";
  return "";
}

/**
 * O plano para separar a lista do DES (escala) da lista da empresa (01/12/2026): "doDes" são os feriados guardados nas escalas; "daEmpresa", os que a empresa já tem.
 * copiar: o que ainda não está na empresa (por id) e não repete uma data que a empresa já tem ATIVA; cancelado vem junto, para a carga não ressuscitar. Nada é perdido: o que
 * não foi da carga CONTINUA no DES e também aparece na empresa. retirarIds: só os registros da carga de 2026 a 2030 (origem 'carga-…'), que eram da empresa e saem das escalas.
 */
export function planoDeSeparacao(doDes: readonly Talvez[] | null | undefined, daEmpresa: readonly Talvez[] | null | undefined) {
  const ids = new Set((Array.isArray(daEmpresa) ? daEmpresa : []).filter(Boolean).map((h) => h!.id));
  const datasAtivas = new Set(ativos(daEmpresa).map((h) => h.date));
  const copiar: Partial<Feriado>[] = [];
  (Array.isArray(doDes) ? doDes : [])
    .filter((h) => h && h.id && h.date)
    .forEach((h) => {
      if (ids.has(h!.id)) return;
      if (!h!.cancelledAt) {
        if (datasAtivas.has(h!.date)) return;
        datasAtivas.add(h!.date);
      }
      ids.add(h!.id);
      copiar.push({ ...h });
    });
  const retirarIds = (Array.isArray(doDes) ? doDes : []).filter((h) => h && h.id && String(h.origem || "").startsWith("carga-")).map((h) => h!.id!);
  return { copiar, retirarIds };
}

/* ---------- Tela nova (entrega 21) ---------- */
/** Os feriados ativos por ano, do mais antigo para o mais novo. */
export function porAno<T extends Talvez>(lista: readonly T[] | null | undefined): [string, NonNullable<T>[]][] {
  const m = new Map<string, NonNullable<T>[]>();
  ordenados(lista).forEach((x) => {
    const ano = String(x.date).slice(0, 4);
    m.set(ano, [...(m.get(ano) ?? []), x]);
  });
  return [...m.entries()];
}
export const contador = (n: number, ano?: string) => n + (n === 1 ? " feriado" : " feriados") + (ano ? " em " + ano : " cadastrados");
/** O que a tela lê do servidor. */
export type FeriadosResposta = { feriados: { id: string; date: string; name: string }[]; podeEditar: boolean };