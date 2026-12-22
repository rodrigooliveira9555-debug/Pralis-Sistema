import { hoje } from "../../site/formato.ts";
import { cadastroDoVinculo, retratoDe } from "./escala.ts";
import type { Dados, DiaLancado, Feriado, InfoDoDia, Modelo, Opcional, Tipo } from "./tipos.ts";

// Horários e Escalas neste aparelho (localStorage), com o mesmo comportamento do antigo dist/schedules.js e o mesmo JSON:
// - na memória é um objeto só; ao gravar, os modelos vão para cicluz-horarios-v1 (o cicluz-sync.js percebe pelo setItem e manda ao
//   servidor) e o resto para cicluz-jornadas-v1. Cada documento só é gravado se mudou; se a segunda gravação falhar, a primeira volta;
// - os modelos que estavam em cicluz-jornadas-v1 ficam lá congelados, como cópia; ao carregar, o que só este aparelho tem entra no
//   documento dos modelos pelo id (o do documento vence). Modelo nunca é apagado (só desativado): juntar é seguro;
// - leitura que falha trava a gravação: nada é escrito por cima.

export const KEY = "cicluz-jornadas-v1";
export const MODELOS = "cicluz-horarios-v1";
const PARTES = ["jornadas", "shifts", "scales"] as const;
type Partes = Pick<Dados, (typeof PARTES)[number]>;

const partesVazias = (): Partes => ({ jornadas: [], shifts: [], scales: [] });
let dados: Dados = {
  version: 1,
  shifts: [],
  scales: [],
  jornadas: [],
  links: [],
  exceptions: [],
  sets: [],
  holidays: [],
  days: {},
  dayLog: [],
};
let erroLeitura = false;
let congelados: Partes = partesVazias();

export const emMemoria = () => dados;
export const leituraFalhou = () => erroLeitura;
const agora = () => new Date().toISOString();
const novoId = () => crypto.randomUUID?.() || Date.now().toString(36) + "-" + Math.random().toString(36).slice(2);

const lerDocumento = (chave: string) => JSON.parse(localStorage.getItem(chave) || "null");
const listas = (doc: Record<string, unknown>, nomes: readonly string[]) => nomes.every((k) => Array.isArray(doc[k]));

export function ler() {
  try {
    const s = lerDocumento(KEY);
    if (s) {
      if (s.version !== 1 || !listas(s, ["shifts", "scales", "links", "exceptions"])) throw new Error("formato");
      dados = s as Dados;
    }
    for (const k of ["jornadas", "sets", "holidays", "dayLog"] as const)
      if (!Array.isArray(dados[k])) (dados as Record<string, unknown>)[k] = [];
    if (!dados.days || typeof dados.days !== "object" || Array.isArray(dados.days)) dados.days = {};
    const m = lerDocumento(MODELOS);
    if (m && (m.version !== 1 || !listas(m, PARTES))) throw new Error("formato");
    const modelos: { version: number } & Partes = m || { version: 1, ...partesVazias() };
    const copia = partesVazias();
    let juntou = false;
    const juntar = <T extends { id: string }>(docs: T[], doAparelho: T[]) => {
      const ids = new Set(docs.map((x) => x.id));
      for (const x of doAparelho)
        if (!ids.has(x.id)) {
          docs.push(structuredClone(x));
          ids.add(x.id);
          juntou = true;
        }
    };
    for (const k of PARTES) {
      if (s && Array.isArray(s[k])) copia[k] = s[k];
      juntar<{ id: string }>(modelos[k], copia[k]);
      (dados as Record<string, unknown>)[k] = modelos[k];
    }
    congelados = copia;
    if (juntou) localStorage.setItem(MODELOS, JSON.stringify(modelos));
    erroLeitura = false;
  } catch {
    erroLeitura = true;
  }
}

/** Muda e grava; se não der, volta ao que estava e devolve false (nada fica pela metade). */
function gravar(mudar: (d: Dados) => void): boolean {
  const antes = structuredClone(dados);
  const noDisco = { [KEY]: localStorage.getItem(KEY), [MODELOS]: localStorage.getItem(MODELOS) };
  try {
    if (erroLeitura) throw new Error("leitura");
    mudar(dados);
    const { jornadas, shifts, scales } = dados;
    // Trocar as três partes no lugar não muda a ordem dos campos do documento do aparelho.
    const doAparelho = { ...dados, ...congelados };
    for (const [chave, valor] of [
      [MODELOS, JSON.stringify({ version: 1, jornadas, shifts, scales })],
      [KEY, JSON.stringify(doAparelho)],
    ] as const)
      if (valor !== noDisco[chave]) localStorage.setItem(chave, valor);
    return true;
  } catch {
    dados = antes;
    for (const chave of [KEY, MODELOS] as const)
      try {
        const v = noDisco[chave];
        if (localStorage.getItem(chave) === v) continue;
        if (v == null) localStorage.removeItem(chave);
        else localStorage.setItem(chave, v);
      } catch {
        /* sem armazenamento: não há o que desfazer */
      }
    return false;
  }
}

/** Quem está usando (para o histórico da escala). */
const quemUsa = (): string => {
  try {
    return JSON.parse(sessionStorage.getItem("cicluz-sync-aba") || "null")?.perfil?.nome || "";
  } catch {
    return "";
  }
};

/** Vincula as pessoas ao cadastro a partir da data; intervalo: o individual, ou null para o do cadastro. */
export function vincular(
  tipo: Tipo,
  modelId: string,
  pessoas: string[],
  from: string,
  intervalo: [string, string] | null,
) {
  const m = cadastroDoVinculo(dados, { kind: tipo, modelId });
  const createdAt = agora();
  if (!m) return false;
  return gravar((d) => {
    for (const personId of pessoas)
      d.links.push({
        id: novoId(),
        personId,
        kind: tipo,
        modelId,
        from,
        breakStart: intervalo?.[0] || "",
        breakEnd: intervalo?.[1] || "",
        snapshot: retratoDe(tipo, m),
        createdAt,
      });
  });
}
/** A pessoa ligada ao cargo do lugar recebe o horário do cargo a partir de hoje (Organograma Multifuncional, P-62). */
export function vincularHorario(pessoaId: string, modelId: string) {
  ler();
  return vincular("jornada", modelId, [pessoaId], hoje(), null);
}

/** Cancelar não apaga: a exceção fica marcada. */
export const cancelarExcecao = (id: string) =>
  gravar((d) => {
    d.exceptions.find((x) => x.id === id)!.cancelledAt = agora();
  });

/* ---------- Escala individual ---------- */
type DiaParaGravar = { date: string; before: InfoDoDia; after: Pick<DiaLancado, "work" | "slot"> & { note: string } };
/** Lança os dias que mudaram, cada um com o seu registro no histórico. Devolve quantos mudaram, ou null se não gravou. */
export function registrarDias(personId: string, dias: DiaParaGravar[]): number | null {
  const at = agora(),
    by = quemUsa();
  let mudados = 0;
  const ok = gravar((d) => {
    const daPessoa = (d.days[personId] = d.days[personId] || {});
    for (const { date, before: b, after } of dias) {
      if (b.explicit && b.work === after.work && b.slot === after.slot && (b.note || "") === after.note) continue;
      mudados++;
      const before = { work: b.work, slot: b.slot, note: b.note || "", explicit: b.explicit };
      d.dayLog.push({ id: novoId(), personId, date, before, after, at, by });
      daPessoa[date] = { ...after, at, by };
    }
  });
  return ok ? mudados : null;
}
export const salvarAlternativos = (personId: string, from: string, escolhas: Record<Opcional, string>) =>
  gravar((d) => {
    const { alt2, alt3, sunday, holiday } = escolhas;
    d.sets.push({ id: novoId(), personId, from, alt2, alt3, sunday, holiday, createdAt: agora(), by: quemUsa() });
  });
export const cadastrarFeriado = (date: string, name: string) =>
  gravar((d) => {
    d.holidays.push({ id: novoId(), date, name, createdAt: agora() });
  });
export const cancelarFeriado = (id: string) =>
  gravar((d) => {
    d.holidays.find((x) => x.id === id)!.cancelledAt = agora();
  });

/* ---------- Horário / Escala novo (Rodrigo, 28/11/2026: "tornar o novo o real") ----------
   O formato do Organograma Multifuncional fica no campo `modelo`; name, type, padrao e dias são refeitos a cada gravação, e é deles que a
   Escala Individual, o Lançamento, o Contrato e os Cargos leem. A conversão dos já gravados roda uma vez, com cópia antes. */
const MIGRADO = "cicluz-horario-novo-migrado-v1";
const COPIA = "cicluz-jornadas-v1-copia-antes-horario-novo";
export type HorarioNovo = { id: string; nome: string; ativo?: boolean } & Record<string, unknown>;
type ParaJornada = Pick<Modelo, "name" | "type" | "padrao" | "dias">;
export type Conversao = {
  deJornada(j: Modelo): { nome: string };
  paraJornada(x: HorarioNovo): ParaJornada;
  novos(): HorarioNovo[];
};
const antesDe = (s: Modelo) => ({
  name: s.name,
  type: s.type,
  padrao: s.padrao,
  dias: s.dias,
  unitIds: s.unitIds || [],
  active: s.active,
  modelo: s.modelo,
});
const novoCadastro = (id: string, campos: ParaJornada, modelo: object, createdAt: string): Modelo => ({
  id,
  ...campos,
  notes: "",
  active: true,
  unitIds: [],
  modelo,
  createdAt,
  history: [],
});

export function adotarHorarioNovo(conv: Conversao) {
  try {
    if (localStorage.getItem(MIGRADO)) return;
  } catch {
    return;
  }
  ler();
  if (erroLeitura) return;
  try {
    const bruto = localStorage.getItem(KEY);
    if (bruto != null && localStorage.getItem(COPIA) == null) localStorage.setItem(COPIA, bruto);
  } catch {
    return;
  }
  const at = agora();
  const ok = gravar((d) => {
    for (const j of d.jornadas)
      if (!j.modelo) {
        const m = conv.deJornada(j);
        (j.history = j.history || []).push({ at, before: antesDe(j), nota: "Convertido para o Horário / Escala novo" });
        j.modelo = m;
        j.name = m.nome;
      }
    for (const x of conv.novos())
      if (!d.jornadas.some((j) => j.id === x.id)) {
        const { id, ...m } = x;
        d.jornadas.push(novoCadastro(id, conv.paraJornada(x), m, at));
      }
  });
  if (ok)
    try {
      localStorage.setItem(MIGRADO, at);
    } catch {
      /* sem armazenamento: converte de novo da próxima vez, sem repetir (o que já tem modelo fica como está) */
    }
}
/** Grava o horário da janela do organograma: novo ou, com o id que já existe, por cima (o anterior vai para o histórico). */
export function salvarModelo(item: HorarioNovo, campos: ParaJornada) {
  ler();
  const at = agora();
  // eslint-disable-next-line @typescript-eslint/no-unused-vars -- a situação mora em `active`, não dentro do modelo
  const { id, ativo, ...modelo } = item;
  return gravar((d) => {
    const s = d.jornadas.find((x) => x.id === id);
    if (!s) return void d.jornadas.push(novoCadastro(id, campos, modelo, at));
    (s.history = s.history || []).push({ at, before: antesDe(s) });
    Object.assign(s, campos, { modelo, updatedAt: at });
  });
}
export function alternarAtivo(id: string) {
  ler();
  return gravar((d) => {
    const x = d.jornadas.find((y) => y.id === id);
    if (!x) throw new Error("id");
    x.active = !x.active;
    x.updatedAt = agora();
  });
}

/* Separação dos feriados (01/12/2026, Washington): a lista daqui (escala) é só do DES; a da empresa mora em Configurações › Empresa ›
   Feriados. Só a migração (dist/acessos/feriados.js) usa estas duas: lê o que há aqui e tira os registros da carga de 2026 a 2030. */
export function feriadosParaMigrar(): Feriado[] {
  ler();
  return dados.holidays.map((h) => ({ ...h }));
}
export function retirarFeriados(ids: string[]) {
  ler();
  const s = new Set(ids);
  return gravar((d) => {
    d.holidays = d.holidays.filter((h) => !s.has(h.id));
  });
}
