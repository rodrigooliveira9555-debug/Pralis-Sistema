import type {
  AdmissaoResumo,
  AgendaExame,
  DadosExame,
  ExameGravado as ExameDoServidor,
  GravacaoExame,
  PeriodoTeste,
  ResultadoExame,
  TipoExame,
} from "@cicluz/shared/dp/admissao.ts";
import type { ColaboradorResumo } from "@cicluz/shared/dp/colaboradores.ts";
import type { ContratoExperiencia } from "@cicluz/shared/dp/experiencia.ts";
import type { Exame, ExperienciaSite, Periodo, Pessoa } from "../../site/globais.ts";
import type { Aso, ExameGravado } from "../exames/tipos.ts";

// O que vem do servidor (servidor/shared/src/dp) ⇄ o formato que as telas do site usam para a pessoa, o exame, o período de teste e a
// experiência. Os nomes em inglês são os do site. Antes em dist/people.js (doServidor) e dist/dp/admissao-api.js.

const TIPO: Record<TipoExame, string> = {
  admissional: "ADMISSIONAL",
  periodico: "PERIÓDICO",
  retorno: "RETORNO AO TRABALHO",
  mudanca_funcao: "MUDANÇA DE FUNÇÃO",
  demissional: "DEMISSIONAL",
};
const AGENDA: Record<AgendaExame, string> = {
  pendente: "Pendente",
  agendado: "Agendado",
  realizado: "Realizado",
  cancelado: "Cancelado",
};
const RESULTADO: Record<ResultadoExame, string> = {
  aguardando: "Aguardando resultado",
  apto: "APTO",
  nao_apto: "NÃO APTO",
};
/** Do texto da tela para o valor do servidor. */
const deVolta = <T extends string>(nomes: Record<T, string>, texto: string | undefined) =>
  (Object.keys(nomes) as T[]).find((k) => nomes[k] === texto);

/* ---------- Exame: servidor → tela ---------- */
const asoDoServidor = (a: NonNullable<DadosExame["aso"]>): Aso => ({
  origin: a.origem,
  file: a.arquivo
    ? { id: a.arquivo.id, name: a.arquivo.nome, type: a.arquivo.tipo, size: a.arquivo.tamanho }
    : null,
  issuedAt: a.emitidoEm,
  receivedAt: a.recebidoEm,
  doctor: a.medico,
  crm: a.crm,
  aptidao: RESULTADO[a.aptidao],
  nextPeriodicAt: a.proximoPeriodico,
  recordedAt: a.lancadoEm,
  recordedBy: a.lancadoPor,
  checkedAt: a.conferidoEm,
  checkedBy: a.conferidoPor,
});
export function exameDoServidor(x: ExameDoServidor, nome: string | undefined): Exame & ExameGravado {
  const d = x.dados;
  return {
    id: x.id,
    versao: x.versao,
    personId: x.colaboradorId,
    personName: nome || "",
    company: {
      name: d.empresa.nome,
      cnpj: d.empresa.cnpj,
      authorizer: d.empresa.autorizador,
      authorizerPhone: d.empresa.telefoneAutorizador,
    },
    snapshot: {
      birthDate: d.pessoa.nascimento,
      cpf: d.pessoa.cpf,
      rg: d.pessoa.rg,
      sector: d.pessoa.setor,
      jobName: d.pessoa.cargo,
      admissionDate: d.pessoa.admissao,
    },
    change: { sector: d.mudanca.setor, jobName: d.mudanca.cargo, cbo: d.mudanca.cbo },
    whatsapp: d.whatsapp,
    type: TIPO[x.tipo],
    complementary: d.complementar,
    complementaryList: d.complementares,
    unit: d.unidade,
    date: x.data || "",
    time: x.hora || "",
    scheduleStatus: AGENDA[x.agenda],
    result: RESULTADO[x.resultado],
    referrer: { name: d.encaminhador.nome, date: d.encaminhador.data },
    ...(d.preparadoEm ? { preparedAt: d.preparadoEm } : {}),
    ...(d.aso ? { aso: asoDoServidor(d.aso) } : {}),
    // Vencimento calculado pelo servidor (data do ASO ou APTO + periodicidade do cargo); só leitura.
    dueAt: x.venceEm || "",
    createdAt: x.criadoEm,
  };
}

/* ---------- Exame: tela → servidor ---------- */
const digitos = (v: string | undefined, max: number) =>
  String(v || "")
    .replace(/\D/g, "")
    .slice(0, max);
const asoParaServidor = (a: Aso): NonNullable<DadosExame["aso"]> => ({
  origem: a.origin as NonNullable<DadosExame["aso"]>["origem"],
  arquivo: a.file
    ? {
        id: String(a.file.id),
        nome: String(a.file.name || ""),
        tipo: String(a.file.type || ""),
        tamanho: Number(a.file.size) || 0,
      }
    : null,
  emitidoEm: a.issuedAt,
  recebidoEm: a.receivedAt,
  medico: a.doctor || "",
  crm: a.crm || "",
  aptidao: deVolta(RESULTADO, a.aptidao) as "apto" | "nao_apto",
  proximoPeriodico: a.nextPeriodicAt || "",
  lancadoEm: a.recordedAt || "",
  lancadoPor: a.recordedBy || "",
  conferidoEm: a.checkedAt || null,
  conferidoPor: a.checkedBy || "",
});
/** O exame como a tela o tem na hora de gravar: o novo ainda sem id nem versão, e com blocos que podem faltar. */
export type ExameDaTela = {
  [K in keyof ExameGravado]?: ExameGravado[K] extends object | undefined
    ? K extends "complementaryList" | "aso"
      ? ExameGravado[K] | undefined
      : Partial<NonNullable<ExameGravado[K]>> | undefined
    : ExameGravado[K] | undefined;
};
export function exameParaServidor(e: ExameDaTela): GravacaoExame {
  return {
    colaboradorId: e.personId!,
    // Tipo fora da lista: vai sem ele e o servidor recusa ("Selecione o tipo de exame clínico.").
    tipo: deVolta(TIPO, e.type) as TipoExame,
    agenda: deVolta(AGENDA, e.scheduleStatus) ?? "pendente",
    resultado: deVolta(RESULTADO, e.result) ?? "aguardando",
    data: e.date || null,
    hora: e.time || null,
    versao: e.versao || null,
    dados: {
      empresa: {
        nome: e.company?.name || "",
        cnpj: digitos(e.company?.cnpj, 14),
        autorizador: e.company?.authorizer || "",
        telefoneAutorizador: digitos(e.company?.authorizerPhone, 11),
      },
      pessoa: {
        nascimento: e.snapshot?.birthDate || "",
        cpf: digitos(e.snapshot?.cpf, 11),
        rg: e.snapshot?.rg || "",
        setor: e.snapshot?.sector || "",
        cargo: e.snapshot?.jobName || "",
        admissao: e.snapshot?.admissionDate || "",
      },
      mudanca: { setor: e.change?.sector || "", cargo: e.change?.jobName || "", cbo: e.change?.cbo || "" },
      whatsapp: digitos(e.whatsapp, 11),
      complementar: (e.complementary || "") as DadosExame["complementar"],
      complementares: e.complementaryList || [],
      unidade: e.unit || "",
      encaminhador: { nome: e.referrer?.name || "", data: e.referrer?.date || "" },
      preparadoEm: e.preparedAt || null,
      aso: e.aso ? asoParaServidor(e.aso) : null,
    },
  };
}

/* ---------- Período de teste e experiência ---------- */
// O servidor guarda só o cancelamento e a decisão do DP: a situação da tela sai das datas e deles.
const situacaoDoPeriodo = (p: PeriodoTeste, hoje: string) => {
  if (p.decisao) return p.decisao === "aprovado" ? "Aprovado para continuidade" : "Não aprovado";
  if (p.cancelado) return "Cancelado";
  if (hoje < p.inicio) return "Aguardando início";
  return hoje > p.fim ? "Prazo encerrado" : "Em andamento";
};
export const periodoDoServidor = (p: PeriodoTeste, hoje: string): Periodo => ({
  start: p.inicio,
  end: p.fim,
  days: p.dias,
  status: situacaoDoPeriodo(p, hoje),
  notes: p.observacoes || "",
  versao: p.versao,
  ...(p.decisao ? { decision: p.decisao, ...(p.decididoEm ? { decidedAt: p.decididoEm } : {}) } : {}),
});
export const experienciaDoServidor = (x: ContratoExperiencia): ExperienciaSite => ({
  start: x.inicio,
  stage1Days: x.primeiraEtapaDias,
  stage2Days: x.prorrogacaoDias,
  notes: x.observacoes || "",
  versao: x.versao,
  updatedAt: x.atualizadoEm,
});

/* ---------- Pessoa: servidor por cima do que o aparelho tem ---------- */
const SITUACAO: Record<string, string> = {
  candidato: "CANDIDATO",
  ativo: "ATIVO",
  inativo: "INATIVO",
  cancelado: "CANCELADO",
};
const diaLocal = (momento: string) => {
  const d = new Date(momento);
  const dois = (n: number) => String(n).padStart(2, "0");
  return d.getFullYear() + "-" + dois(d.getMonth() + 1) + "-" + dois(d.getDate());
};
/** Do Completo o aparelho só guarda o link demonstrativo: os dados (campos, resumo, dependentes) que uma cópia antiga tenha saem. */
export function soOLink(c: Pessoa["complete"]): NonNullable<Pessoa["complete"]> {
  return {
    ...(c?.token ? { token: c.token } : {}),
    ...(c?.linkAt ? { linkAt: c.linkAt } : {}),
    ...(c?.dependents === undefined ? {} : { dependents: c.dependents }),
  };
}
function doDesligamento(d: AdmissaoResumo["desligamento"]): Pessoa["dismissal"] {
  // O cancelado não conta.
  if (!d || d.situacao === "cancelado") return undefined;
  return {
    status: d.situacao,
    startedAt: d.iniciadoEm,
    startedDay: diaLocal(d.iniciadoEm),
    date: d.dataDesligamento || "",
    notes: d.observacoes || "",
    examId: d.exameId || null,
    concludedAt: d.concluidoEm || null,
    versao: d.versao,
  };
}
/** Etapa que o servidor não tem fica undefined e some da cópia, mesmo que o aparelho a tivesse. */
function etapasDoServidor(a: ColaboradorResumo["admissao"], antes: Pessoa["complete"], hoje: string) {
  const link = soOLink(antes);
  const complete: Pessoa["complete"] = a?.completoEm
    ? { ...link, status: "concluido", savedAt: a.completoEm }
    : link.token
      ? { token: link.token, ...(link.linkAt ? { linkAt: link.linkAt } : {}), status: "pendente" }
      : undefined;
  return {
    complete,
    trial: a?.periodoTeste ? periodoDoServidor(a.periodoTeste, hoje) : undefined,
    experience: a?.experiencia ? experienciaDoServidor(a.experiencia) : undefined,
    activatedAt: a?.ativadoEm || undefined,
    dismissal: doDesligamento(a?.desligamento ?? null),
    pastDismissals: undefined,
  };
}
/** O CPF inteiro só vem para quem edita pessoas; os outros veem o mascarado. */
export function pessoaDoServidor(c: ColaboradorResumo, antes: Pessoa | undefined, hoje: string): Pessoa {
  const posto = c.posto?.posto;
  return {
    ...antes,
    id: c.id,
    name: c.nome,
    status: SITUACAO[c.situacao] ?? "CANDIDATO",
    cpf: c.cpf || c.contato?.cpfMascarado || "",
    whatsapp: c.contato?.whatsapp || "",
    email: c.contato?.email || "",
    birthDate: c.contato?.nascimento || antes?.birthDate || "",
    shift: c.turno || "",
    postoId: c.posto?.postoId ?? "",
    jobKey: posto?.cargoId ?? "",
    jobName: posto?.cargoNome || "",
    orgUnitIds: posto ? [posto.localId] : [],
    sector: c.posto?.localNome || "",
    versao: c.versao,
    createdAt: antes?.createdAt || c.criadoEm,
    flow: antes?.flow || 2,
    simple:
      antes?.simple?.status === "ok" ? antes.simple : { status: "ok", savedAt: c.criadoEm, okAt: c.criadoEm },
    history: antes?.history || [],
    ...etapasDoServidor(c.admissao, antes?.complete, hoje),
  };
}
