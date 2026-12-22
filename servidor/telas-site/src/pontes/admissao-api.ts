/*
 * Admissão no servidor (DP bloco 05a, 06/12/2026). As telas DES - Exames Ocupacionais, DES - Período de Teste e Colaboradores
 * Cadastrados continuam as mesmas; o que mudou é onde gravam: exame e período de teste moram no servidor (GET/POST/PUT/DELETE
 * /api/dp/exames, PUT /api/dp/colaboradores/:id/periodo-teste e POST .../decisao) e a ativação só passa com as etapas cumpridas.
 * Aqui só a conversão entre o formato das telas (exams.js, exam-aso.js, trial.js) e o da API (servidor/shared/src/dp/admissao.ts)
 * e as chamadas. Nada de exame fica guardado no aparelho (tem CPF, RG e a aptidão). O arquivo do ASO segue no aparelho até o 05d.
 * Arquivo do site: dist/dp/admissao-api.js (window.CicluzAdmissaoApi), gerado daqui por servidor/scripts/gerar-pecas-dp.mjs.
 */
import type { Aso, ExameGravado, ExamesResposta, PeriodoTeste } from "@cicluz/shared/dp/admissao.ts";
import type { ExamesCargoResposta, ExamesDoCargo } from "@cicluz/shared/dp/exames-cargo.ts";
import type { ContratoExperiencia } from "@cicluz/shared/dp/experiencia.ts";
import type { CorpoDaApi, Resposta } from "./globais-pontes.ts";

const TIPO: Record<string, string> = {
  admissional: "ADMISSIONAL",
  periodico: "PERIÓDICO",
  retorno: "RETORNO AO TRABALHO",
  mudanca_funcao: "MUDANÇA DE FUNÇÃO",
  demissional: "DEMISSIONAL",
};
const AGENDA: Record<string, string> = {
  pendente: "Pendente",
  agendado: "Agendado",
  realizado: "Realizado",
  cancelado: "Cancelado",
};
const RESULTADO: Record<string, string> = { aguardando: "Aguardando resultado", apto: "APTO", nao_apto: "NÃO APTO" };
const inverso = (o: Record<string, string>): Record<string, string> =>
  Object.fromEntries(Object.entries(o).map(([k, v]) => [v, k]));
const DE_TIPO = inverso(TIPO);
const DE_AGENDA = inverso(AGENDA);
const DE_RESULTADO = inverso(RESULTADO);
const SEM_CONEXAO = "Sem conexão com o servidor. Nada foi gravado.";
const FALHOU = "Não foi possível gravar no servidor. Confira a internet e tente de novo.";
const MENSAGEM: Record<string, string> = {
  EXAME_VERSAO: "Outro aparelho mudou este exame agora. Feche e abra de novo antes de gravar.",
  PERIODO_VERSAO: "Outro aparelho mudou este período de teste agora. Feche e abra de novo antes de gravar.",
  COLABORADOR_VERSAO: "Outro aparelho mudou este cadastro agora. Feche e abra de novo antes de gravar.",
  EXPERIENCIA_VERSAO: "Outro aparelho mudou este contrato de experiência agora. Feche e abra de novo antes de gravar.",
};

async function pedir<T>(metodo: string, caminho: string, corpo?: unknown): Promise<Resposta<T>> {
  try {
    const r = await fetch("/api/dp/" + caminho, {
      method: metodo,
      credentials: "same-origin",
      headers: { "content-type": "application/json" },
      ...(corpo ? { body: JSON.stringify(corpo) } : {}),
    });
    let j: CorpoDaApi | null = null;
    try {
      j = (await r.json()) as CorpoDaApi | null;
    } catch {
      /* resposta sem corpo */
    }
    if (r.ok) return { ok: true, data: (j && j.data) as T };
    const codigo = (j && j.code) || "";
    return { ok: false, status: r.status, codigo, erro: MENSAGEM[codigo] || (j && j.title) || FALHOU };
  } catch {
    return { ok: false, status: 0, codigo: "", erro: SEM_CONEXAO };
  }
}

// ---------- Formato das telas (exams.js, exam-aso.js, trial.js, contracts.js) ----------
type ArquivoDaTela = { id: string | number; name?: string; type?: string; size?: number | string };
type AsoDaTela = {
  origin: string;
  file?: ArquivoDaTela | null;
  issuedAt: string;
  receivedAt: string;
  doctor?: string;
  crm?: string;
  aptidao: string;
  nextPeriodicAt?: string;
  recordedAt?: string;
  recordedBy?: string;
  checkedAt?: string | null;
  checkedBy?: string;
};
type ExameDaTela = {
  id?: string;
  versao?: number | null;
  personId: string;
  type: string;
  scheduleStatus?: string;
  result?: string;
  date?: string;
  time?: string;
  company?: { name?: string; cnpj?: string; authorizer?: string; authorizerPhone?: string };
  snapshot?: {
    birthDate?: string;
    cpf?: string;
    rg?: string;
    sector?: string;
    jobName?: string;
    admissionDate?: string;
  };
  change?: { sector?: string; jobName?: string; cbo?: string };
  referrer?: { name?: string; date?: string };
  whatsapp?: string;
  complementary?: string;
  complementaryList?: string[];
  unit?: string;
  preparedAt?: string | null;
  aso?: AsoDaTela | null;
};
type ExperienciaDaTela = {
  start: string;
  stage1Days: number;
  stage2Days: number;
  notes?: string;
  versao?: number | null;
};

// ---------- Exame: servidor → tela ----------
const asoDoServidor = (a: Aso | null | undefined) =>
  a
    ? {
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
      }
    : undefined;
function exameDoServidor(x: ExameGravado, nome?: string) {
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
    // Bloco 06: vencimento calculado pelo servidor (data do ASO ou APTO + periodicidade do cargo); só leitura.
    dueAt: x.venceEm || "",
    createdAt: x.criadoEm,
    updatedAt: x.atualizadoEm,
  };
}

// ---------- Exame: tela → servidor ----------
const so = (v: unknown, n: number) =>
  String(v || "")
    .replace(/\D/g, "")
    .slice(0, n);
const asoParaServidor = (a: AsoDaTela | null | undefined) =>
  a
    ? {
        origem: a.origin,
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
        aptidao: DE_RESULTADO[a.aptidao],
        proximoPeriodico: a.nextPeriodicAt || "",
        lancadoEm: a.recordedAt || "",
        lancadoPor: a.recordedBy || "",
        conferidoEm: a.checkedAt || null,
        conferidoPor: a.checkedBy || "",
      }
    : null;
function exameParaServidor(e: ExameDaTela) {
  const c: NonNullable<ExameDaTela["company"]> = e.company || {};
  const s: NonNullable<ExameDaTela["snapshot"]> = e.snapshot || {};
  const m: NonNullable<ExameDaTela["change"]> = e.change || {};
  const r: NonNullable<ExameDaTela["referrer"]> = e.referrer || {};
  return {
    colaboradorId: e.personId,
    tipo: DE_TIPO[e.type],
    agenda: DE_AGENDA[e.scheduleStatus ?? ""] || "pendente",
    resultado: DE_RESULTADO[e.result ?? ""] || "aguardando",
    data: e.date || null,
    hora: e.time || null,
    versao: e.versao || null,
    dados: {
      empresa: {
        nome: c.name || "",
        cnpj: so(c.cnpj, 14),
        autorizador: c.authorizer || "",
        telefoneAutorizador: so(c.authorizerPhone, 11),
      },
      pessoa: {
        nascimento: s.birthDate || "",
        cpf: so(s.cpf, 11),
        rg: s.rg || "",
        setor: s.sector || "",
        cargo: s.jobName || "",
        admissao: s.admissionDate || "",
      },
      mudanca: { setor: m.sector || "", cargo: m.jobName || "", cbo: m.cbo || "" },
      whatsapp: so(e.whatsapp, 11),
      complementar: e.complementary || "",
      complementares: e.complementaryList || [],
      unidade: e.unit || "",
      encaminhador: { nome: r.name || "", data: r.date || "" },
      preparadoEm: e.preparedAt || null,
      aso: asoParaServidor(e.aso),
    },
  };
}

// ---------- Período de Teste ----------
// O status da tela sai das datas e da decisão (o servidor guarda só o cancelamento e a decisão do DP).
function periodoDoServidor(pt: PeriodoTeste, hoje: string) {
  const status =
    pt.decisao === "aprovado"
      ? "Aprovado para continuidade"
      : pt.decisao === "reprovado"
        ? "Não aprovado"
        : pt.cancelado
          ? "Cancelado"
          : hoje < pt.inicio
            ? "Aguardando início"
            : hoje > pt.fim
              ? "Prazo encerrado"
              : "Em andamento";
  return {
    start: pt.inicio,
    end: pt.fim,
    days: pt.dias,
    status,
    notes: pt.observacoes || "",
    versao: pt.versao,
    createdAt: pt.criadoEm,
    updatedAt: pt.atualizadoEm,
    ...(pt.decisao ? { decision: pt.decisao, decidedAt: pt.decididoEm } : {}),
  };
}

// ---------- Chamadas (cada uma devolve { erro } ou o que a tela precisa) ----------
async function lerExames() {
  const r = await pedir<ExamesResposta>("GET", "exames");
  return r.ok && r.data && Array.isArray(r.data.exames) ? r.data.exames : null;
}
async function gravarExame(e: ExameDaTela) {
  const r = e.id
    ? await pedir<{ id: string }>("PUT", "exames/" + encodeURIComponent(e.id), exameParaServidor(e))
    : await pedir<{ id: string }>("POST", "exames", exameParaServidor(e));
  return r.ok ? { id: r.data.id } : { erro: r.erro };
}
async function excluirExame(e: { id: string; versao: number | string }) {
  const r = await pedir("DELETE", "exames/" + encodeURIComponent(e.id) + "?versao=" + encodeURIComponent(e.versao));
  return r.ok ? {} : { erro: r.erro };
}
async function gravarPeriodo(id: string, p: unknown) {
  const r = await pedir<{ primeiro?: boolean }>("PUT", "colaboradores/" + encodeURIComponent(id) + "/periodo-teste", p);
  return r.ok ? { primeiro: !!r.data.primeiro } : { erro: r.erro };
}
async function decidirPeriodo(id: string, decisao: string, versao: number) {
  const r = await pedir("POST", "colaboradores/" + encodeURIComponent(id) + "/periodo-teste/decisao", {
    decisao,
    versao,
  });
  return r.ok ? {} : { erro: r.erro };
}

// ---------- Contrato de experiência (0074, P-89) ----------
// Registrado em DES - Contrato de Trabalho (contracts.js) e acompanhado em DES - Período de Teste. Antes ficava só no aparelho.
const experienciaDoServidor = (x: ContratoExperiencia | null | undefined) =>
  x
    ? {
        start: x.inicio,
        stage1Days: x.primeiraEtapaDias,
        stage2Days: x.prorrogacaoDias,
        notes: x.observacoes || "",
        versao: x.versao,
        updatedAt: x.atualizadoEm,
      }
    : undefined;
async function gravarExperiencia(id: string, x: ExperienciaDaTela) {
  const r = await pedir("PUT", "colaboradores/" + encodeURIComponent(id) + "/experiencia", {
    inicio: x.start,
    primeiraEtapaDias: x.stage1Days,
    prorrogacaoDias: x.stage2Days,
    observacoes: x.notes || "",
    versao: x.versao || null,
  });
  return r.ok ? {} : { erro: r.erro };
}

// Checklist de admissão e de demissão (blocos 05b e 05c): lido e gravado pelas telas em React (servidor/telas-site/src/api/dp.ts).

// ---------- Exames por cargo (bloco 06) ----------
async function lerExamesCargo() {
  const r = await pedir<ExamesCargoResposta>("GET", "exames-cargo");
  return r.ok && r.data
    ? r.data
    : { erro: r.status === 403 ? "Só quem edita pessoas vê os exames por cargo." : r.erro };
}
async function gravarExamesCargo(chave: string, corpo: unknown) {
  const r = await pedir<{ cargos: ExamesDoCargo[]; avisoDias: number }>(
    "PUT",
    "exames-cargo/" + encodeURIComponent(chave),
    corpo,
  );
  return r.ok ? { dados: r.data } : { erro: r.erro };
}

const api = {
  exameDoServidor,
  exameParaServidor,
  periodoDoServidor,
  experienciaDoServidor,
  gravarExperiencia,
  lerExames,
  gravarExame,
  excluirExame,
  gravarPeriodo,
  decidirPeriodo,
  lerExamesCargo,
  gravarExamesCargo,
};
(window as Window & { CicluzAdmissaoApi?: typeof api }).CicluzAdmissaoApi = api;
