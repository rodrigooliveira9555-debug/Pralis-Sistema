// Catálogo DES - Tipos de Ocorrência, escada por reincidência e avisos (DP bloco 08c, migration 0053; SQL aprovado pelo Marco em
// 08/12/2026). Fonte única: a tela usa a cópia gerada dist/dp/ocorrencias-catalogo-regras.js e o servidor usa este arquivo.
// Decisões do Marco (08/12/2026): grupos A–E e níveis da especificação do Rodrigo (2.8, "Moderado" virou "Médio"); a escada da
// especificação substitui a regra por categoria; o período da reincidência é o dos Parâmetros do DP que já existiam
// (reincidencia_*_meses). NADA é aplicado automaticamente: a escada e os avisos só SUGEREM; quem decide é o gestor/DP.
import { AUSENCIAS_DE_DIREITO, ehDisciplinar, TIPO_ROTULO, type Tipo } from "./ocorrencias-regras.ts";

export const GRUPOS = ["A", "B", "C", "D", "E"] as const;
export type Grupo = (typeof GRUPOS)[number];
export const GRUPO_ROTULO: Record<Grupo, string> = {
  A: "A · Disciplina e pontualidade",
  B: "B · Atividades e rotinas",
  C: "C · Apresentação e higiene",
  D: "D · Respeito e relacionamento",
  E: "E · Registros sem punição"
};

export const NIVEIS = ["leve", "medio", "grave", "registro", "positiva"] as const;
export type Nivel = (typeof NIVEIS)[number];
export const NIVEL_ROTULO: Record<Nivel, string> = {
  leve: "Leve",
  medio: "Médio",
  grave: "Grave",
  registro: "Registro",
  positiva: "Positiva"
};
export const NIVEIS_COM_PUNICAO = ["leve", "medio", "grave"] as const;
export type NivelPunicao = (typeof NIVEIS_COM_PUNICAO)[number];
export const NIVEIS_SEM_PUNICAO: readonly Nivel[] = ["registro", "positiva"];
// Grupo E (registros sem punição) nunca é medida. 08d (0054): os tipos novos do grupo E só existem nele.
export const TIPOS_SO_GRUPO_E: readonly Tipo[] = [
  "ferias",
  "afastamento",
  "retorno_afastamento",
  "licenca",
  "falta_legal",
  "reconhecimento"
];
export const TIPOS_GRUPO_E: readonly Tipo[] = ["declaracao", "falta_justificada", ...TIPOS_SO_GRUPO_E];
const nomesDosTipos = (tipos: readonly Tipo[]) =>
  tipos
    .map((t) => TIPO_ROTULO[t].toLowerCase())
    .join(", ")
    .replace(/, ([^,]*)$/, " e $1");
export const ehNivelComPunicao = (n: string | null): n is NivelPunicao =>
  !!n && (NIVEIS_COM_PUNICAO as readonly string[]).includes(n);

export const MEDIDAS = ["comunicado", "advertencia", "suspensao", "suspensao_ou_justa_causa", "justa_causa"] as const;
export type Medida = (typeof MEDIDAS)[number];
export const MEDIDA_ROTULO: Record<Medida, string> = {
  comunicado: "Comunicado formal",
  advertencia: "Advertência escrita",
  suspensao: "Suspensão",
  suspensao_ou_justa_causa: "Suspensão ou justa causa",
  justa_causa: "Justa causa"
};
const COM_DIAS_NA_ESCALA: readonly Medida[] = ["suspensao", "suspensao_ou_justa_causa"];
export const PASSOS_MAX = 10;
export const ORIENTACAO_MAX = 1000;

export type Passo = { passo: number; medida: Medida; diasMin: number | null; diasMax: number | null };
const p = (passo: number, medida: Medida, diasMin: number | null = null, diasMax: number | null = null): Passo => ({
  passo,
  medida,
  diasMin,
  diasMax
});
// Especificação do Rodrigo 2.8. O DP ajusta na tela; o padrão vale enquanto a empresa não gravar a sua.
export const ESCALA_PADRAO: Record<NivelPunicao, Passo[]> = {
  leve: [p(1, "comunicado"), p(2, "advertencia"), p(3, "suspensao", 1, 2), p(4, "suspensao", 2, 3), p(5, "justa_causa")],
  medio: [p(1, "advertencia"), p(2, "suspensao", 1, 2), p(3, "suspensao", 2, 3), p(4, "justa_causa")],
  grave: [p(1, "suspensao_ou_justa_causa", 1, 2), p(2, "justa_causa")]
};
// O período da reincidência vem dos Parâmetros do DP (já existiam; com vigência).
export const PARAMETRO_PERIODO: Record<NivelPunicao, string> = {
  leve: "reincidencia_leve_meses",
  medio: "reincidencia_media_meses",
  grave: "reincidencia_grave_meses"
};
export const PARAMETRO_IMEDIATIDADE = "imediatidade_dias";

const fold = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .trim();

// Transferência do aparelho: as 4 categorias da matriz são os grupos A–D da especificação; declaração e falta justificada, o E.
const GRUPO_DA_CATEGORIA: ReadonlyArray<readonly [string, Grupo]> = [
  ["cumprimento de horarios e disciplina", "A"],
  ["cumprimento de atividades e rotinas", "B"],
  ["apresentacao e higiene pessoal", "C"],
  ["respeito, comunicacao e relacionamento", "D"]
];
export function grupoSugerido(tipo: string, categoriaNome: string | null): Grupo | null {
  if ((TIPOS_GRUPO_E as readonly string[]).includes(tipo)) return "E";
  const nome = fold(categoriaNome ?? "");
  return GRUPO_DA_CATEGORIA.find(([n]) => n === nome)?.[1] ?? null;
}
// Gravidade como o aparelho gravava ("Leve" / "Moderado" / "Grave").
export function nivelDoAparelho(severidade: string | null | undefined): Nivel | null {
  const s = fold(severidade ?? "");
  if (s === "leve") return "leve";
  if (s === "moderado" || s === "medio") return "medio";
  if (s === "grave") return "grave";
  return null;
}

export type LinhaCatalogo = {
  tipo: string;
  grupo: string;
  nivel: string | null;
  categoriaId: string | null;
  categoriaNome: string | null;
  orientacao: string | null;
};
// O que o banco também recusa (CHECKs da 0053), na ordem em que a tela mostra.
export function errosDaLinha(l: LinhaCatalogo): string[] {
  const erros: string[] = [];
  if (!(GRUPOS as readonly string[]).includes(l.grupo)) erros.push("Escolha o grupo (A a E).");
  if (!l.categoriaId || !(l.categoriaNome ?? "").trim()) erros.push("Escolha a categoria.");
  if (l.nivel !== null && !(NIVEIS as readonly string[]).includes(l.nivel)) erros.push("Nível desconhecido.");
  if (l.grupo === "E") {
    if (!(TIPOS_GRUPO_E as readonly string[]).includes(l.tipo)) {
      erros.push(`O grupo E é de registros sem punição: só ${nomesDosTipos(TIPOS_GRUPO_E)}.`);
    }
    if (l.nivel !== null && !NIVEIS_SEM_PUNICAO.includes(l.nivel as Nivel)) erros.push("No grupo E o nível é Registro ou Positiva.");
  } else {
    if ((TIPOS_SO_GRUPO_E as readonly string[]).includes(l.tipo)) {
      erros.push(`${nomesDosTipos(TIPOS_SO_GRUPO_E).replace(/^./, (c) => c.toUpperCase())} ficam só no grupo E.`);
    }
    if (l.nivel !== null && !ehNivelComPunicao(l.nivel)) erros.push("Nos grupos A a D o nível é Leve, Médio ou Grave.");
  }
  if ((l.orientacao ?? "").length > ORIENTACAO_MAX) erros.push(`Orientação até ${ORIENTACAO_MAX} caracteres.`);
  return erros;
}

// Escada de um nível: passos 1, 2, 3… sem buraco; suspensão com a faixa de dias (1 a 30).
export function errosDaEscala(passos: readonly Passo[]): string[] {
  const erros: string[] = [];
  if (!passos.length) erros.push("A escada precisa de pelo menos um passo.");
  if (passos.length > PASSOS_MAX) erros.push(`No máximo ${PASSOS_MAX} passos.`);
  passos.forEach((x, i) => {
    const n = i + 1;
    if (x.passo !== n) erros.push(`Os passos seguem 1, 2, 3… (o ${n}º está como ${x.passo}).`);
    if (!(MEDIDAS as readonly string[]).includes(x.medida)) erros.push(`${n}º passo: medida desconhecida.`);
    const comDias = COM_DIAS_NA_ESCALA.includes(x.medida);
    if (comDias && (x.diasMin === null || x.diasMax === null)) erros.push(`${n}º passo: informe os dias da suspensão.`);
    if (!comDias && (x.diasMin !== null || x.diasMax !== null)) erros.push(`${n}º passo: dias só na suspensão.`);
    if (x.diasMin !== null && x.diasMax !== null) {
      const ok = [x.diasMin, x.diasMax].every((d) => Number.isInteger(d) && d >= 1 && d <= 30) && x.diasMin <= x.diasMax;
      if (!ok) erros.push(`${n}º passo: dias de 1 a 30, o primeiro até o segundo.`);
    }
  });
  return erros;
}

export const textoDoPasso = (x: Passo) =>
  MEDIDA_ROTULO[x.medida] +
  (x.diasMin !== null && x.diasMax !== null
    ? ` de ${x.diasMin}${x.diasMax !== x.diasMin ? ` a ${x.diasMax}` : ""} ${x.diasMax === 1 ? "dia" : "dias"}`
    : "");

// ---------- Datas (ISO "AAAA-MM-DD", sem fuso) ----------
const dia = (iso: string) => Date.UTC(Number(iso.slice(0, 4)), Number(iso.slice(5, 7)) - 1, Number(iso.slice(8, 10)));
const iso = (ms: number) => new Date(ms).toISOString().slice(0, 10);
export const somarDias = (data: string, n: number) => iso(dia(data) + n * 864e5);
export const diasEntre = (de: string, ate: string) => Math.round((dia(ate) - dia(de)) / 864e5);
export function menosMeses(data: string, meses: number): string {
  const d = new Date(dia(data));
  const alvo = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() - meses, 1));
  const ultimo = new Date(Date.UTC(alvo.getUTCFullYear(), alvo.getUTCMonth() + 1, 0)).getUTCDate();
  alvo.setUTCDate(Math.min(d.getUTCDate(), ultimo));
  return iso(alvo.getTime());
}

// ---------- Escada: o que se sugere para a próxima medida ----------
export type Anterior = {
  id: string;
  tipo: string;
  data: string;
  situacao: string;
  categoriaId: string | null;
  nivel: string | null;
};
export type Sugestao = { passo: Passo; contadas: number; desde: string; ultimoPasso: boolean };
// Conta as medidas anteriores da pessoa na MESMA categoria e no mesmo nível, dentro do período do nível (categorias diferentes
// nunca se somam, como antes). Sugere o passo seguinte; depois do último, repete o último.
export function sugestaoDaEscala(a: {
  nivel: string | null;
  categoriaId: string | null;
  data: string;
  periodoMeses: number;
  escala: readonly Passo[];
  anteriores: readonly Anterior[];
  ignorarId?: string | null;
}): Sugestao | null {
  if (!ehNivelComPunicao(a.nivel) || !a.categoriaId || !a.escala.length) return null;
  const desde = menosMeses(a.data, a.periodoMeses);
  const contadas = a.anteriores.filter(
    (x) =>
      x.id !== a.ignorarId &&
      ehDisciplinar(x.tipo) &&
      x.situacao !== "cancelado" &&
      x.categoriaId === a.categoriaId &&
      x.nivel === a.nivel &&
      x.data >= desde &&
      x.data <= a.data
  ).length;
  const i = Math.min(contadas, a.escala.length - 1);
  return { passo: a.escala[i]!, contadas, desde, ultimoPasso: i === a.escala.length - 1 };
}

// ---------- Avisos (só avisam; nada bloqueia) ----------
export type DaPessoa = { id: string; tipo: string; data: string; dias: number | null; situacao: string; comunicado?: boolean };
const atestados = (lista: readonly DaPessoa[], ignorarId?: string | null) =>
  lista.filter((x) => x.id !== ignorarId && x.tipo === "falta_justificada" && x.situacao !== "cancelado" && x.dias);
const cobre = (x: DaPessoa, data: string) => data >= x.data && data <= somarDias(x.data, (x.dias ?? 1) - 1);

export const INSS_DIAS = 15;
export const INSS_JANELA = 60;
// Mais de 15 dias de atestado (num só ou somados em 60 dias): pela mesma doença, do 16º dia em diante é com o INSS.
export function avisoInss(lista: readonly DaPessoa[], atual: DaPessoa): string | null {
  if (atual.tipo !== "falta_justificada" || !atual.dias) return null;
  const fim = somarDias(atual.data, atual.dias - 1);
  const inicio = somarDias(fim, -(INSS_JANELA - 1));
  let total = 0;
  for (const x of [...atestados(lista, atual.id), atual]) {
    for (let k = 0; k < (x.dias ?? 0); k++) {
      const d = somarDias(x.data, k);
      if (d >= inicio && d <= fim) total++;
    }
  }
  if (total <= INSS_DIAS) return null;
  return `${total} dias de atestado em ${INSS_JANELA} dias. Se for a mesma doença, do 16º dia em diante o afastamento é com o INSS: avise o DP para o encaminhamento à perícia.`;
}

export const RETORNO_DIAS = 30;
export function avisoRetorno(atual: DaPessoa): string | null {
  if (atual.tipo === "retorno_afastamento") {
    return `Retorno de afastamento: se o afastamento foi de ${RETORNO_DIAS} dias ou mais, o exame de retorno é obrigatório no primeiro dia de volta ao trabalho (NR-7). Lance em DES - Exames Ocupacionais.`;
  }
  if (!["falta_justificada", "afastamento"].includes(atual.tipo) || !atual.dias || atual.dias < RETORNO_DIAS) return null;
  return `Afastamento de ${atual.dias} dias: o exame de retorno é obrigatório no primeiro dia de volta ao trabalho (NR-7). Lance em DES - Exames Ocupacionais.`;
}

// 08d: falta ou medida em dia(s) em que a pessoa estava de férias, de licença ou afastada (qualquer dia em comum conta).
const AUSENCIA_LANCADA = { ferias: "férias lançadas", licenca: "licença lançada", afastamento: "afastamento lançado" };
export function avisoAusenciaDeDireito(lista: readonly DaPessoa[], atual: DaPessoa): string | null {
  if (atual.tipo !== "falta_injustificada" && !ehDisciplinar(atual.tipo)) return null;
  const fimAtual = somarDias(atual.data, (atual.dias ?? 1) - 1);
  const ausencia = lista.find(
    (x) =>
      x.id !== atual.id &&
      (AUSENCIAS_DE_DIREITO as readonly string[]).includes(x.tipo) &&
      x.situacao !== "cancelado" &&
      !!x.dias &&
      x.data <= fimAtual &&
      somarDias(x.data, (x.dias ?? 1) - 1) >= atual.data
  );
  if (!ausencia) return null;
  const qual = (AUSENCIA_LANCADA as Record<string, string>)[ausencia.tipo] ?? "afastamento lançado";
  const n = ausencia.dias ?? 1;
  return `Neste dia a pessoa tem ${qual} (${n} ${n === 1 ? "dia" : "dias"} desde ${ausencia.data.split("-").reverse().join("/")}): confira antes de lançar falta ou medida.`;
}

// O atestado abona a falta; a medida disciplinar só cabe pela falta de aviso.
export function avisoAbono(lista: readonly DaPessoa[], atual: DaPessoa): string | null {
  const coberto = atestados(lista, atual.id).some((x) => cobre(x, atual.data));
  if (!coberto) return null;
  if (atual.tipo === "falta_injustificada") return "Há atestado cobrindo este dia: a falta fica abonada (lance como falta justificada).";
  if (ehDisciplinar(atual.tipo)) {
    return atual.comunicado
      ? "Há atestado cobrindo este dia e a ausência foi comunicada: o atestado abona a falta e não cabe medida por ela."
      : "Há atestado cobrindo este dia: o atestado abona a falta; a medida só cabe pela falta de aviso.";
  }
  return null;
}

export function avisoImediatidade(atual: DaPessoa, hoje: string, limiteDias: number): string | null {
  if (!ehDisciplinar(atual.tipo)) return null;
  const n = diasEntre(atual.data, hoje);
  if (n <= limiteDias) return null;
  return `A medida está sendo lançada ${n} dias depois do fato (limite configurado: ${limiteDias}). Sem imediatidade, a punição pode ser vista como perdão tácito: confira com o DP.`;
}

export const avisos = (lista: readonly DaPessoa[], atual: DaPessoa, hoje: string, limiteImediatidade: number) =>
  [
    avisoAbono(lista, atual),
    avisoAusenciaDeDireito(lista, atual),
    avisoInss(lista, atual),
    avisoRetorno(atual),
    avisoImediatidade(atual, hoje, limiteImediatidade)
  ].filter((x): x is string => !!x);
