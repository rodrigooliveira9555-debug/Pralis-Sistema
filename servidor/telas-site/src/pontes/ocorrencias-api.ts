/*
 * Ocorrências no servidor (DP bloco 08a, 08/12/2026). A tela DES - Ocorrências continua a mesma; o que mudou é onde grava: tudo mora
 * em /api/dp/ocorrencias (contrato em servidor/shared/src/dp/ocorrencias.ts). Aqui só a conversão entre o formato da tela (rótulos
 * "ADVERTÊNCIA", "Aguardando análise do DP", o mesmo que a matriz e o catálogo leem) e o da API, as chamadas e a transferência única do
 * que ficou no aparelho (cicluz-ocorrencias-v1), que só o administrador faz e que apaga a chave local depois que tudo chegou.
 * Anexos e áudio continuam só no aparelho até o armazenamento de arquivos: o áudio fica ligado à ocorrência por cicluz-ocorrencias-audio-v1.
 * Arquivo do site: dist/dp/ocorrencias-api.js (window.CicluzOcorrenciasApi), gerado daqui por servidor/scripts/gerar-pecas-dp.mjs.
 */
import type {
  DadosMedicos,
  ImportacaoResposta,
  OcorrenciaGravada,
  OcorrenciasResposta,
} from "@cicluz/shared/dp/ocorrencias.ts";
import type { CorpoDaApi, JanelaPontes, Resposta } from "./globais-pontes.ts";

const w = window as JanelaPontes;
const CHAVE_LOCAL = "cicluz-ocorrencias-v1";
const CHAVE_AUDIO = "cicluz-ocorrencias-audio-v1";
const SEM_CONEXAO = "Sem conexão com o servidor. Nada foi gravado.";
const FALHOU = "Não foi possível gravar no servidor. Confira a internet e tente de novo.";
const CHAVE_RESERVA = "cicluz-ocorrencias-v1-nao-transferidas";
const MENSAGEM: Record<string, string> = {
  OCORRENCIA_VERSAO: "Alguém alterou esta ocorrência agora. A lista foi atualizada: abra de novo e refaça a alteração.",
};
const R = () => w.CicluzOcorrenciasRegras as NonNullable<JanelaPontes["CicluzOcorrenciasRegras"]>;

async function pedir<T>(metodo: string, caminho: string, corpo?: unknown): Promise<Resposta<T>> {
  try {
    const r = await fetch("/api/dp/ocorrencias" + caminho, {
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
    // Validação do contrato: a mensagem de cada campo (ex.: "Quantidade de dias a partir de 1.").
    const campos =
      codigo === "VALIDATION_ERROR" && Array.isArray(j?.details)
        ? (j.details as { mensagem?: string }[])
            .map((d) => d.mensagem)
            .filter(Boolean)
            .join(" ")
        : "";
    return { ok: false, status: r.status, codigo, erro: MENSAGEM[codigo] || campos || (j && j.title) || FALHOU };
  } catch {
    return { ok: false, status: 0, codigo: "", erro: SEM_CONEXAO };
  }
}

// ---------- Áudio: só no aparelho ----------
type Audios = Record<string, unknown>;
function audios(): Audios {
  try {
    return (JSON.parse(localStorage.getItem(CHAVE_AUDIO) || "{}") as Audios | null) || {};
  } catch {
    return {};
  }
}
function guardarAudio(id: string, meta: unknown) {
  const a = audios();
  if (meta) a[id] = meta;
  else delete a[id];
  try {
    localStorage.setItem(CHAVE_AUDIO, JSON.stringify(a));
    return true;
  } catch {
    return false;
  }
}

// ---------- Servidor → tela ----------
const MEDICO: readonly (readonly [string, keyof DadosMedicos])[] = [
  ["clinic", "clinica"],
  ["cid", "cid"],
  ["doctor", "medico"],
  ["crm", "crm"],
];
function pessoa(id: string) {
  const p = w.CicluzPeople && w.CicluzPeople.byId ? w.CicluzPeople.byId(id) : null;
  return p ? { name: p.name, active: p.status !== "INATIVO" } : null;
}
function ocorrenciaDoServidor(o: OcorrenciaGravada, audio: Audios) {
  const rot = (s: string | null) => (s ? R().rotuloDaSituacao(o.tipo, s) : "");
  const p = pessoa(o.colaboradorId);
  const type = R().TIPO_ROTULO[o.tipo] || o.tipo;
  const label = o.categoriaNome ? o.categoriaNome + (o.subcategoriaNome ? " · " + o.subcategoriaNome : "") : "";
  const medicos = o.dadosMedicos;
  return {
    id: o.id,
    versao: o.versao,
    date: o.data,
    days: o.dias,
    collaboratorId: o.colaboradorId,
    collaboratorName: p ? p.name : "Colaborador fora do cadastro",
    collaboratorActive: p ? p.active : false,
    type,
    status: rot(o.situacao),
    communicated: o.comunicado ? "SIM" : "NÃO",
    reason: o.motivo || "",
    note: o.observacao || "",
    categoryId: o.matrizLinhaId || "",
    matrixCatId: o.matrizCategoriaId || "",
    matrixSubId: o.matrizSubcategoriaId || "",
    matrixLabel: label,
    subcategoryName: o.subcategoriaNome || "",
    documentName: o.documentoNome || "",
    classification: {
      rowId: o.matrizLinhaId || "",
      catId: o.matrizCategoriaId || "",
      subId: o.matrizSubcategoriaId || "",
      type,
      category: o.categoriaNome || "",
      subcategory: o.subcategoriaNome || "",
      document: o.documentoNome || "",
    },
    decisions: o.historico.map((h) => ({ at: h.em, by: h.por, from: rot(h.de), to: rot(h.para) })),
    // Dado médico: só vem para quem vê saúde (undefined = não pode ver; null = não há).
    hasMedical: !!o.temDadosMedicos,
    medical:
      medicos === undefined
        ? undefined
        : medicos
          ? Object.fromEntries(MEDICO.map(([t, s]) => [t, medicos[s] || ""]))
          : null,
    // Aviso de ausência (09a): hora local "AAAA-MM-DDTHH:MM", canal, entrada prevista "HH:MM" e a exceção grave.
    // mensagemId: a mensagem recebida no WhatsApp da empresa que virou o aviso (Evolution, TESTE); a hora é a da chegada.
    aviso: {
      em: o.avisoEm || "",
      canal: o.avisoCanal || "",
      entrada: o.entradaPrevista || "",
      excecao: !!o.excecaoGrave,
      justificativa: o.excecaoJustificativa || "",
      mensagemId: o.avisoMensagemId || "",
    },
    // Atestado pendente (09b): ciência do prazo, canal, prazo (fixado pelo servidor) e entrega; hora local "AAAA-MM-DDTHH:MM".
    atestado: {
      ciencia: o.atestadoCienciaEm || "",
      canal: o.atestadoCienciaCanal || "",
      prazo: o.atestadoPrazoEm || "",
      entregue: o.atestadoEntregueEm || "",
    },
    audio: audio[o.id] || null,
    createdAt: o.criadoEm,
    updatedAt: o.atualizadoEm,
  };
}
function estadoDoServidor(d: OcorrenciasResposta) {
  const a = audios();
  return {
    records: d.ocorrencias.map((o) => ocorrenciaDoServidor(o, a)),
    podeEditar: !!d.podeEditar,
    podeVerSaude: !!d.podeVerSaude,
    podeFormalizar: !!d.podeFormalizar,
  };
}

// ---------- Tela → servidor ----------
// f: { collaboratorId, type, date, days, rowId, matrixCatId, matrixSubId, category, subcategory, document, status, communicated,
//      reason, note, medical (só quem vê saúde; undefined = não manda), exigeDp, exigeJuridico, aviso, versao }
//   aviso: { em, canal, entrada, excecao, justificativa, mensagemId } (09a; vazio = sem aviso; a tela só manda na falta).
type Envio = {
  collaboratorId: string;
  type: string;
  date: string;
  days: number | null;
  rowId?: string | null;
  matrixCatId?: string | null;
  matrixSubId?: string | null;
  category?: string | null;
  subcategory?: string | null;
  document?: string | null;
  status: string;
  communicated: string;
  reason?: string | null;
  note?: string | null;
  medical?: Record<string, unknown> | null;
  exigeDp?: boolean;
  exigeJuridico?: boolean;
  aviso?: {
    em?: string | null;
    canal?: string | null;
    entrada?: string | null;
    excecao?: boolean;
    justificativa?: string | null;
    mensagemId?: string | null;
  } | null;
  atestado?: { ciencia?: string | null; canal?: string | null; entregue?: string | null } | null;
  versao?: number | null;
};
const texto = (v: unknown) => String(v || "").trim() || null;
function envio(f: Envio) {
  const medico = f.medical;
  return {
    colaboradorId: f.collaboratorId,
    tipo: R().tipoDoRotulo(f.type),
    data: f.date,
    dias: f.days,
    matrizLinhaId: texto(f.rowId),
    matrizCategoriaId: texto(f.matrixCatId),
    matrizSubcategoriaId: texto(f.matrixSubId),
    categoriaNome: texto(f.category),
    subcategoriaNome: texto(f.subcategory),
    documentoNome: texto(f.document),
    situacao: R().situacaoDoRotulo(f.status),
    comunicado: f.communicated === "SIM",
    motivo: texto(f.reason),
    observacao: texto(f.note),
    ...(medico === undefined
      ? {}
      : { dadosMedicos: medico ? Object.fromEntries(MEDICO.map(([t, s]) => [s, texto(medico[t])])) : null }),
    exigeDp: !!f.exigeDp,
    exigeJuridico: !!f.exigeJuridico,
    avisoEm: texto(f.aviso?.em),
    avisoCanal: texto(f.aviso?.canal),
    entradaPrevista: texto(f.aviso?.entrada),
    excecaoGrave: !!f.aviso?.excecao,
    excecaoJustificativa: f.aviso?.excecao ? texto(f.aviso.justificativa) : null,
    avisoMensagemId: texto(f.aviso?.mensagemId),
    // f.atestado: { ciencia, canal, entregue } (09b; null = sem pendência). O prazo é do servidor.
    atestadoCienciaEm: texto(f.atestado?.ciencia),
    atestadoCienciaCanal: texto(f.atestado?.canal),
    atestadoEntregueEm: texto(f.atestado?.entregue),
    versao: f.versao ?? null,
  };
}

type Gravada = OcorrenciasResposta & { id?: string };
const resultado = (r: Resposta<Gravada>) =>
  r.ok ? { estado: estadoDoServidor(r.data), id: r.data.id } : { erro: r.erro, status: r.status, codigo: r.codigo };
async function ler() {
  const r = await pedir<OcorrenciasResposta>("GET", "");
  return r.ok
    ? { estado: estadoDoServidor(r.data) }
    : {
        erro:
          r.status === 403
            ? "Sua conta não tem acesso às ocorrências. Peça a liberação de Pessoas em Configurações › Usuários."
            : r.erro,
        status: r.status,
      };
}
const gravar = async (id: string | null | undefined, f: Envio) =>
  resultado(await pedir<Gravada>(id ? "PUT" : "POST", id ? "/" + encodeURIComponent(id) : "", envio(f)));
const cancelar = async (r: { id: string; versao: number }) =>
  resultado(await pedir<Gravada>("POST", "/" + encodeURIComponent(r.id) + "/cancelar", { versao: r.versao }));

// ---------- Transferência do aparelho (uma vez) ----------
type RegistroLocal = {
  id?: string | number;
  type?: string;
  status?: string;
  communicated?: string;
  collaboratorId?: string | number;
  date?: string;
  days?: number;
  categoryId?: string;
  matrixCatId?: string;
  matrixSubId?: string;
  matrixLabel?: string;
  subcategoryName?: string;
  documentName?: string;
  reason?: string;
  note?: string;
  createdAt?: string;
  classification?: { rowId?: string; category?: string; subcategory?: string; document?: string };
  decisions?: { from?: string; to?: string; by?: string; at?: string }[];
  audio?: unknown;
} | null;
type Local = { records?: RegistroLocal[] } | null;
const ISO_DIA = /^\d{4}-\d{2}-\d{2}$/;
const instante = (v: string | undefined) => {
  const t = Date.parse(v || "");
  return Number.isNaN(t) ? null : new Date(t).toISOString();
};
const corte = (v: unknown, n: number) =>
  String(v || "")
    .trim()
    .slice(0, n) || null;
// Devolve { ocorrencias, ignorados, audios }: o que não tem tipo, situação, data, pessoa ou "foi comunicado?" fica de fora (contado).
function localParaServidor(local: Local) {
  const ocorrencias = [],
    audio: Record<string, unknown> = {};
  let ignorados = 0;
  for (const r of local && Array.isArray(local.records) ? local.records : []) {
    const tipo = r && R().tipoDoRotulo(r.type as string),
      situacao = r && R().situacaoDoRotulo(r.status as string);
    const comunicado = r && (r.communicated === "SIM" ? true : r.communicated === "NÃO" ? false : null);
    if (
      !r ||
      !r.id ||
      String(r.id).length > 64 ||
      !r.collaboratorId ||
      !tipo ||
      !situacao ||
      comunicado === null ||
      !ISO_DIA.test(r.date || "")
    ) {
      ignorados++;
      continue;
    }
    const c: NonNullable<NonNullable<RegistroLocal>["classification"]> = r.classification || {};
    ocorrencias.push({
      id: String(r.id),
      colaboradorId: String(r.collaboratorId).slice(0, 64),
      tipo,
      data: r.date,
      dias: Number.isInteger(r.days) && (r.days as number) >= 1 ? r.days : null,
      matrizLinhaId: corte(r.categoryId || c.rowId, 64),
      matrizCategoriaId: corte(r.matrixCatId, 64),
      matrizSubcategoriaId: corte(r.matrixSubId, 64),
      categoriaNome: corte(c.category || (r.matrixLabel || "").split(" · ")[0], 200),
      subcategoriaNome: corte(r.subcategoryName || c.subcategory, 200),
      documentoNome: corte(r.documentName || c.document, 200),
      situacao,
      comunicado,
      motivo: corte(r.reason, 1000),
      observacao: corte(r.note, 1000),
      criadoEm: instante(r.createdAt),
      historico: (Array.isArray(r.decisions) ? r.decisions : [])
        .map((d) => ({
          de: R().situacaoDoRotulo(d.from || "") || null,
          para: R().situacaoDoRotulo(d.to || ""),
          por: corte(d.by, 200) || "",
          em: instante(d.at),
        }))
        .filter((h) => h.para && h.em)
        .slice(0, 200),
    });
    if (r.audio) audio[r.id] = r.audio;
  }
  return { ocorrencias, ignorados, audio };
}
// O que não entrou no servidor nunca some: vai para uma cópia de segurança neste navegador (não é lida por tela nenhuma).
function guardarReserva(registros: RegistroLocal[]) {
  if (!registros.length) return true;
  try {
    const atual = JSON.parse(localStorage.getItem(CHAVE_RESERVA) || '{"records":[]}') as { records: RegistroLocal[] };
    const ids = new Set(atual.records.map((x) => x && x.id));
    atual.records.push(...registros.filter((x) => !x || !ids.has(x.id)));
    localStorage.setItem(CHAVE_RESERVA, JSON.stringify({ version: 1, records: atual.records }));
    return true;
  } catch {
    return false;
  }
}
function fecharLocal(registros: RegistroLocal[]) {
  // Sem conseguir guardar a cópia de segurança, a chave original fica (nada se perde; a próxima transferência ignora o que já existe).
  if (!guardarReserva(registros)) return;
  try {
    localStorage.removeItem(CHAVE_LOCAL);
  } catch {
    /* fica */
  }
}
// null quando não há nada a transferir; { erro } quando falhou (a chave local fica); { estado, recebidos…, fora } quando foi ao
// servidor; { fora } quando nada servia. fora = quantas ficaram de fora (guardadas na cópia de segurança).
async function transferirDoAparelho() {
  let bruto = null;
  try {
    bruto = localStorage.getItem(CHAVE_LOCAL);
  } catch {
    return null;
  }
  if (!bruto) return null;
  let local: Local = null;
  try {
    local = JSON.parse(bruto) as Local;
  } catch {
    return { erro: "As ocorrências guardadas neste navegador estão ilegíveis. Nada foi transferido." };
  }
  const todos = local && Array.isArray(local.records) ? local.records : [];
  const { ocorrencias, audio } = localParaServidor(local);
  if (!ocorrencias.length) {
    fecharLocal(todos);
    return todos.length ? { fora: todos.length } : null;
  }
  const r = await pedir<ImportacaoResposta>("POST", "/importacao", { ocorrencias });
  if (!r.ok)
    return {
      erro:
        r.status === 403
          ? "Há ocorrências guardadas só neste navegador. Entre aqui com o administrador para transferi-las ao servidor."
          : r.erro,
      status: r.status,
    };
  for (const [id, meta] of Object.entries(audio)) guardarAudio(id, meta);
  const noServidor = new Set(r.data.ocorrencias.map((o) => o.id));
  const fora = todos.filter((x) => !x || !noServidor.has(String(x.id)));
  fecharLocal(fora);
  return {
    estado: estadoDoServidor(r.data),
    recebidos: r.data.recebidos,
    jaExistiam: r.data.jaExistiam,
    fora: fora.length,
  };
}

const api = { ler, gravar, cancelar, guardarAudio, transferirDoAparelho, localParaServidor, estadoDoServidor, envio };
(window as Window & { CicluzOcorrenciasApi?: typeof api }).CicluzOcorrenciasApi = api;
