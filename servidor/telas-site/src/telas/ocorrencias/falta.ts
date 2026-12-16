import * as K from "@cicluz/shared/dp/ocorrencias-aviso.ts";
import { ehDisciplinar, tipoDoRotulo } from "@cicluz/shared/dp/ocorrencias-regras.ts";
import { lerData } from "../../site/formato.ts";
import { doSite } from "./site.ts";
import type { Ocorrencia } from "./tipos.ts";

// O aviso da falta (DP bloco 09a) e o atestado pendente (09b) de DES - Ocorrências, antes dist/dp/ocorrencias-aviso.js e
// dist/dp/ocorrencias-atestado.js: as regras são as de servidor/shared/src/dp/ocorrencias-aviso.ts (fonte única com o servidor). O prazo
// do aviso (aviso_falta_min) e o do atestado (atestado_prazo_h) vêm dos Parâmetros de DES - Tipos de Ocorrência, pelo catálogo. Nada aqui aplica medida: a tela
// só avisa e sugere.

/** O aviso no formulário: datas DD/MM/AAAA, como digitadas; gravadoEm é o aviso que está no servidor (a confirmação sai com ele). */
export type FormAviso = {
  dia: string;
  hora: string;
  canal: string;
  entrada: string;
  excecao: boolean;
  justificativa: string;
  /** A mensagem recebida no WhatsApp da empresa que virou o aviso: data, hora e canal ficam travados (valem os da chegada). */
  mensagemId: string;
  gravadoEm: string;
};
export type FormAtestado = {
  vai: boolean;
  cDia: string;
  cHora: string;
  canal: string;
  eDia: string;
  eHora: string;
  gravado: { ciencia: string; prazo: string };
};
export const AVISO_VAZIO: FormAviso = {
  dia: "",
  hora: "",
  canal: "",
  entrada: "",
  excecao: false,
  justificativa: "",
  mensagemId: "",
  gravadoEm: "",
};
export const ATESTADO_VAZIO: FormAtestado = {
  vai: false,
  cDia: "",
  cHora: "",
  canal: "",
  eDia: "",
  eHora: "",
  gravado: { ciencia: "", prazo: "" },
};

const catalogo = () => doSite().CicluzOccurrenceCatalog?.estado() || null;
export const minimoDoAviso = () => catalogo()?.avisoFaltaMin ?? 30;
export const horasDoAtestado = () => catalogo()?.atestadoPrazoH ?? 48;
export const CANAIS = Object.entries(K.CANAL_ROTULO) as [string, string][];
export const quandoTexto = K.quandoTexto;
const tipoDe = (rotulo: string) => tipoDoRotulo(rotulo) || "";
export const ehFalta = (rotulo: string) => K.temAviso(tipoDe(rotulo));
const ativa = (r: { status: string }) => !/^Cancelad/.test(r.status || "");
const dois = (n: number) => String(n).padStart(2, "0");
/** Agora na hora local da loja (o navegador da loja), no formato do servidor. */
export function agora() {
  const d = new Date();
  return `${d.getFullYear()}-${dois(d.getMonth() + 1)}-${dois(d.getDate())}T${dois(d.getHours())}:${dois(d.getMinutes())}`;
}
/** Data DD/MM/AAAA + hora HH:MM no formato do servidor; vazio se faltar uma das duas. */
const junta = (dia: string, hora: string) => {
  const d = lerData(dia);
  return d && hora ? d + "T" + hora.slice(0, 5) : "";
};
/** "2026-12-16T07:40" → dia DD/MM/AAAA e hora, para os campos. */
export const separa = (dataHora: string) => ({
  dia: dataHora ? dataHora.slice(8, 10) + "/" + dataHora.slice(5, 7) + "/" + dataHora.slice(0, 4) : "",
  hora: dataHora ? dataHora.slice(11, 16) : "",
});

/** O aviso e o atestado gravados, nos campos do formulário (ao editar). */
export function formDoAviso(av: Ocorrencia["aviso"] | undefined): FormAviso {
  const em = separa(av?.em || "");
  return {
    dia: em.dia,
    hora: em.hora,
    canal: av?.canal || "",
    entrada: av?.entrada || "",
    excecao: !!av?.excecao,
    justificativa: av?.justificativa || "",
    mensagemId: av?.mensagemId || "",
    gravadoEm: av?.em || "",
  };
}
export function formDoAtestado(at: Ocorrencia["atestado"] | undefined): FormAtestado {
  const ci = separa(at?.ciencia || ""),
    en = separa(at?.entregue || "");
  return {
    vai: !!at?.ciencia,
    cDia: ci.dia,
    cHora: ci.hora,
    canal: at?.canal || "",
    eDia: en.dia,
    eHora: en.hora,
    gravado: { ciencia: at?.ciencia || "", prazo: at?.prazo || "" },
  };
}

/* ---------- Aviso da falta ---------- */
/** O aviso que vai ao servidor; null = não é falta (o servidor apaga o que houver). */
export function valorDoAviso(tipo: string, comunicado: string, a: FormAviso) {
  if (!ehFalta(tipo)) return null;
  const sim = comunicado === "SIM";
  return {
    em: sim ? junta(a.dia, a.hora) : "",
    canal: sim ? a.canal : "",
    entrada: a.entrada.slice(0, 5),
    excecao: a.excecao,
    justificativa: a.excecao ? a.justificativa : "",
    mensagemId: sim ? a.mensagemId : "",
  };
}
export type ValorDoAviso = NonNullable<ReturnType<typeof valorDoAviso>>;
/** Os erros do aviso na ordem antiga: data e hora juntas e, depois, o que o banco também recusa. */
export function errosDoAviso(tipo: string, comunicado: string, a: FormAviso): string[] {
  if (!ehFalta(tipo)) return [];
  const e: string[] = [];
  if (comunicado === "SIM" && !!lerData(a.dia) !== !!a.hora)
    e.push("Informe a data e a hora do aviso (as duas juntas).");
  const v = valorDoAviso(tipo, comunicado, a);
  if (v)
    e.push(
      ...K.errosDoAviso({
        tipo: tipoDe(tipo),
        comunicado: comunicado === "SIM",
        avisoEm: v.em || null,
        avisoCanal: v.canal || null,
        entradaPrevista: v.entrada || null,
        excecaoGrave: v.excecao,
        excecaoJustificativa: v.justificativa || null,
      }),
    );
  return e;
}
/** Situação do aviso de uma ocorrência (gravada ou do formulário). null = não é falta. */
export function situacaoDoAviso(r: {
  type: string;
  communicated: string;
  date: string;
  aviso: Pick<ValorDoAviso, "em" | "canal" | "entrada" | "excecao" | "justificativa"> | null;
}) {
  const a = r.aviso;
  if (!r.date) return null;
  return K.situacaoDoAviso(
    {
      tipo: tipoDe(r.type),
      comunicado: r.communicated === "SIM",
      avisoEm: a?.em || null,
      avisoCanal: a?.canal || null,
      entradaPrevista: a?.entrada || null,
      excecaoGrave: !!a?.excecao,
      excecaoJustificativa: a?.justificativa || null,
      data: r.date,
    },
    minimoDoAviso(),
  );
}
/** O texto do aviso no formulário (no prazo, fora do prazo, exceção). */
export const textoDoAviso = (s: NonNullable<ReturnType<typeof situacaoDoAviso>>, excecao: boolean) =>
  K.textoDoAviso(s, excecao, minimoDoAviso());
/** "Comunicado: SIM · fora do prazo" na lista. */
export function rotuloComunicado(r: Ocorrencia) {
  const s = situacaoDoAviso(r);
  if (s?.estado === "fora_do_prazo") return r.communicated + " · fora do prazo";
  if (s?.estado === "no_prazo") return r.communicated + " · no prazo";
  return r.communicated;
}
/** Linhas do aviso para os detalhes da ocorrência. */
export function linhasDoAviso(r: Ocorrencia): [string, string][] {
  const s = situacaoDoAviso(r),
    a = r.aviso;
  if (!s) return [];
  const linhas: [string, string][] = [];
  if (a.em)
    linhas.push(["Aviso recebido", K.quandoTexto(a.em) + " · " + (K.CANAL_ROTULO[a.canal as K.Canal] || a.canal)]);
  if (a.entrada) linhas.push(["Entrada prevista", a.entrada.replace(":", "h")]);
  linhas.push(["Prazo do aviso", textoDoAviso(s, !!a.excecao)]);
  if (a.excecao) linhas.push(["Exceção grave", a.justificativa || "Sem justificativa"]);
  return linhas;
}
/**
 * Fora do prazo ou sem aviso, sem exceção: cabe a medida pela falta de aviso (o botão só abre o formulário preenchido). Some quando a
 * pessoa já tem medida ativa na mesma data (não se aplicam duas penalidades ao mesmo fato).
 */
export const cabeMedida = (r: Ocorrencia, lista: Ocorrencia[]) =>
  !!situacaoDoAviso(r)?.cabeMedida &&
  ativa(r) &&
  !lista.some(
    (x) =>
      x.id !== r.id &&
      x.collaboratorId === r.collaboratorId &&
      x.date === r.date &&
      ativa(x) &&
      ehDisciplinar(tipoDe(x.type)),
  );
export const textoDaConfirmacao = K.textoDaConfirmacao;
export const motivoDaMedida = K.motivoDaMedida;

/* ---------- Atestado ---------- */
/** O atestado que vai ao servidor (o prazo é do servidor). */
export function valorDoAtestado(tipo: string, a: FormAtestado) {
  if (!ehFalta(tipo) || !a.vai) return { ciencia: "", canal: "", entregue: "" };
  return { ciencia: junta(a.cDia, a.cHora), canal: a.canal, entregue: junta(a.eDia, a.eHora) };
}
/** O prazo que vale: o gravado, se a ciência não mudou; senão, a prévia com o parâmetro de hoje (o servidor confirma ao gravar). */
export function prazoAtual(tipo: string, a: FormAtestado) {
  const v = valorDoAtestado(tipo, a);
  if (!v.ciencia) return "";
  return v.ciencia === a.gravado.ciencia && a.gravado.prazo
    ? a.gravado.prazo
    : K.prazoDoAtestado(v.ciencia, horasDoAtestado());
}
export function errosDoAtestado(tipo: string, data: string, a: FormAtestado): string[] {
  if (!ehFalta(tipo) || !a.vai) return [];
  const e: string[] = [];
  if (!!lerData(a.cDia) !== !!a.cHora) e.push("Informe a data e a hora da ciência do prazo (as duas juntas).");
  if (!!lerData(a.eDia) !== !!a.eHora) e.push("Informe a data e a hora da entrega do atestado (as duas juntas).");
  const v = valorDoAtestado(tipo, a);
  if (!v.ciencia && !a.canal) e.push("Informe quando a pessoa foi avisada do prazo do atestado e por onde.");
  e.push(
    ...K.errosDoAtestado({
      tipo: tipoDe(tipo),
      ...(data ? { data } : {}),
      atestadoCienciaEm: v.ciencia || null,
      atestadoCienciaCanal: v.canal || null,
      atestadoEntregueEm: v.entregue || null,
    }),
  );
  return [...new Set(e)];
}
/** Situação do atestado com um prazo: pendente, vencido, entregue no prazo ou fora. */
export const situacaoDoAtestado = (prazo: string, entregue: string) =>
  prazo ? K.situacaoDoAtestado({ atestadoPrazoEm: prazo, atestadoEntregueEm: entregue || null }, agora()) : null;
export const textoDoAtestado = K.textoDoAtestado;
/** Situação do atestado de uma ocorrência gravada: null = sem pendência. */
export const estadoDoAtestado = (r: Ocorrencia) =>
  situacaoDoAtestado(r.atestado?.prazo || "", r.atestado?.entregue || "");
export const rotuloDoAtestado = (r: Ocorrencia) => {
  const e = ativa(r) && estadoDoAtestado(r);
  return e ? K.ROTULO_ATESTADO[e] : "";
};
export function linhasDoAtestado(r: Ocorrencia): [string, string][] {
  const a = r.atestado,
    e = estadoDoAtestado(r);
  if (!e) return [];
  const linhas: [string, string][] = [
    [
      "Ciência do prazo do atestado",
      K.quandoTexto(a.ciencia) + " · " + (K.CANAL_ROTULO[a.canal as K.Canal] || a.canal),
    ],
  ];
  // Cancelada: guarda o que foi registrado, sem dizer que a falta segue sem justificativa.
  linhas.push([
    "Atestado",
    ativa(r) ? K.textoDoAtestado(e, a.prazo) : "Prazo até " + K.quandoTexto(a.prazo) + " (ocorrência cancelada).",
  ]);
  if (a.entregue) linhas.push(["Atestado entregue em", K.quandoTexto(a.entregue)]);
  return linhas;
}
export const podeLembrar = (r: Ocorrencia) => {
  const e = ativa(r) && estadoDoAtestado(r);
  return e === "pendente" || e === "vencido";
};
export const textoDoLembrete = K.textoDoLembrete;
