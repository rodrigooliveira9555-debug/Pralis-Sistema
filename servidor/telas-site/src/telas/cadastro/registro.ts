import { pedir } from "../../api/dp.ts";
import { dataBR, hoje } from "../../site/formato.ts";
import type { Empresa, Exame, Pessoa } from "../../site/globais.ts";
import * as API from "./api.ts";
import { exameDoServidor, pessoaDoServidor, soOLink, type ExameDaTela } from "./conversao.ts";
import * as E from "./etapas.ts";

// O cadastro único de pessoas (candidatos e colaboradores), por id: todas as telas leem daqui, por window.CicluzPeople. Antes em dist/people.js.
// Quem manda é o servidor (GET /api/dp/colaboradores, com o CPF cifrado lá). Este aparelho guarda uma cópia para abrir sem internet
// (cicluz-pessoas-v1), refeita a cada leitura, com o histórico de anotações e o link demonstrativo do Cadastro Completo. Os exames (CPF, RG e
// aptidão) ficam só na memória.

const CHAVE = "cicluz-pessoas-v1";
export type Dados = { version: 1; people: Pessoa[]; exams: Exame[]; companies: Empresa[] };
let exames: Exame[] = [];
let dados: Dados = { version: 1, people: [], exams: exames, companies: [] };
let naoLeu = false;

export const lidos = () => dados;
export const falhou = () => naoLeu;
export const porId = (id: string | null | undefined) => dados.people.find((p) => p.id === id);
const exigida = (d: Dados, id: string) => d.people.find((p) => p.id === id)!;

/** Relê a cópia do aparelho. O formato que não é o de hoje não é lido nem gravado por cima. */
export function carregar() {
  try {
    const salvo = JSON.parse(localStorage.getItem(CHAVE) || "null") as Partial<Dados> | null;
    if (salvo) {
      if (salvo.version !== 1 || !Array.isArray(salvo.people)) throw new Error("formato");
      dados = {
        ...salvo,
        version: 1,
        people: salvo.people.filter((p) => !p.demo),
        exams: exames,
        companies: Array.isArray(salvo.companies) ? salvo.companies : [],
      };
    }
    naoLeu = false;
  } catch {
    naoLeu = true;
  }
  dados.exams = exames;
}
/** Muda e grava a cópia; não gravando, tudo volta a ser como era e devolve false. */
export function transacao(mudar: (d: Dados) => void) {
  const antes = structuredClone(dados);
  try {
    if (naoLeu) throw new Error("leitura");
    mudar(dados);
    localStorage.setItem(CHAVE, JSON.stringify({ ...dados, exams: [] }));
    return true;
  } catch {
    dados = antes;
    return false;
  }
}
const escrever = (p: Pessoa, texto: string) => {
  (p.history = p.history || []).push({ at: new Date().toISOString(), text: texto });
};
/** Escreve no histórico da pessoa, neste aparelho. */
export const anotar = (id: string, texto: string) =>
  transacao((d) => {
    const p = d.people.find((x) => x.id === id);
    if (p) escrever(p, texto);
  });

/* ---------- Leitura do servidor ---------- */
let lendo: Promise<boolean> | null = null;
let lidoEm = 0;
let permissoes = { podeVer: false, podeEditar: false, podeVerSaude: false };
let aviso = 10;
export const podeEditar = () => permissoes.podeEditar;
export const podeVerSaude = () => permissoes.podeVerSaude;
export const avisoExperiencia = () => aviso;

async function lerDoServidor() {
  try {
    const r = await API.lerColaboradores();
    if (!r) return false;
    permissoes = { podeVer: !!r.podeVer, podeEditar: !!r.podeEditar, podeVerSaude: !!r.podeVerSaude };
    if (Number.isInteger(r.avisoExperienciaDias)) aviso = r.avisoExperienciaDias;
    // Exame é dado de saúde: só quem edita pessoas e tem a permissão de saúde lê (bloco 02).
    const novos = permissoes.podeVerSaude ? await API.lerExames() : [];
    if (novos) {
      const nomes = new Map(r.colaboradores.map((c) => [c.id, c.nome]));
      exames = novos.map((x) => exameDoServidor(x, nomes.get(x.colaboradorId)));
    }
    carregar();
    if (naoLeu) return false;
    const antes = new Map(dados.people.map((p) => [p.id, p]));
    const ok = transacao((d) => {
      d.people = r.colaboradores.map((c) => pessoaDoServidor(c, antes.get(c.id), hoje()));
    });
    lidoEm = Date.now();
    if (ok) window.dispatchEvent(new Event("cicluz-pessoas-atualizadas"));
    return ok;
  } catch {
    return false;
  }
}
/** Lê o servidor, refaz a cópia e avisa as telas abertas (cicluz-pessoas-atualizadas). Sem internet, fica a cópia. */
export function sincronizar() {
  lendo ??= lerDoServidor().finally(() => {
    lendo = null;
  });
  return lendo;
}
/** Depois de gravar: espera a leitura em andamento (que pode ter começado antes da gravação) e lê de novo. */
export async function reler() {
  if (lendo) await lendo;
  return sincronizar();
}
/** Lê ao abrir o site e ao voltar para a aba depois de 30 segundos. */
export function ligarLeitura() {
  carregar();
  void sincronizar();
  window.addEventListener("focus", () => {
    if (Date.now() - lidoEm > 30000) void sincronizar();
  });
}

/* ---------- Gravações: devolvem a mensagem do erro, ou null ---------- */
async function gravar(id: string, ato: string, corpo: object) {
  const r = await pedir("POST", "colaboradores/" + encodeURIComponent(id) + "/" + ato, corpo);
  if (!r.ok) return r.erro;
  await reler();
  return null;
}
/** Grava no servidor e escreve no histórico deste aparelho. */
async function gravarEAnotar(id: string, ato: string, corpo: object, texto: string, semHistorico: string | null) {
  const erro = await gravar(id, ato, corpo);
  if (erro) return erro;
  return anotar(id, texto) ? null : semHistorico;
}
const versaoDe = (id: string) => porId(id)?.versao;

/** O posto da pessoa (um por vez, P-62), a partir de hoje; nulo tira do posto. */
export const vincularPosto = (id: string, postoId: string | null) =>
  gravar(id, "posto", { postoId, inicio: hoje(), versao: versaoDe(id) });

/** A permissão de acesso da pessoa (base/acessos/hierarquia.ts). */
type Acesso = { ok: boolean; motivo?: string };
const acessoDe = (id: string) =>
  (window as unknown as { CicluzHierarquia?: { acessoDe(id: string): Acesso } }).CicluzHierarquia?.acessoDe(id);

export function ativar(id: string) {
  const p = porId(id);
  if (!p || p.status === "ATIVO" || p.complete?.status !== "concluido" || !E.prontoParaCompleto(p, dados.exams))
    return "Para ativar, o exame admissional deve estar APTO, o Período de Teste aprovado e o Cadastro Completo concluído.";
  const acesso = acessoDe(id);
  if (acesso && !acesso.ok)
    return "Para começar a usar o sistema, o colaborador precisa de permissões. " + acesso.motivo;
  return gravarEAnotar(
    id,
    "situacao",
    { situacao: "ativo", versao: p.versao },
    "Colaborador ativado pelo DP.",
    "Ativado no servidor; o histórico deste aparelho não foi salvo.",
  );
}
export const mudarInativo = (id: string, inativo: boolean) =>
  gravarEAnotar(
    id,
    "situacao",
    { situacao: inativo ? "inativo" : "ativo", versao: versaoDe(id) },
    inativo ? "Colaborador marcado como inativo." : "Colaborador reativado.",
    "Gravado no servidor; o histórico deste aparelho não foi salvo.",
  );

/* Desligamento (bloco 05c): a pessoa continua ATIVA enquanto ele está em andamento; só a conclusão do DP a deixa INATIVA. Nada é apagado. */
export function iniciarDesligamento(id: string) {
  const p = porId(id);
  if (p?.status !== "ATIVO") return "Somente colaboradores ativos podem iniciar o desligamento.";
  if (E.emDesligamento(p)) return null;
  const texto = "Desligamento iniciado: em andamento, encaminhado ao Exame Demissional.";
  return gravarEAnotar(id, "desligamento", {}, texto, null);
}
export function concluirDesligamento(id: string, o: { date: string; notes: string; ciente?: boolean }) {
  const p = porId(id);
  if (!p || !E.emDesligamento(p)) return "Este colaborador não tem desligamento em andamento.";
  const exame = E.examesDemissionais(p, dados.exams)[0];
  return gravarEAnotar(
    id,
    "desligamento/concluir",
    { versao: p.dismissal?.versao, dataDesligamento: o.date, observacoes: o.notes || "", ciente: !!o.ciente },
    "Desligamento concluído pelo DP em " +
      dataBR(o.date) +
      "; colaborador marcado como inativo. Exame demissional: " +
      (exame ? exame.result + " (" + exame.scheduleStatus + ")" : "não registrado") +
      ".",
    null,
  );
}
export function cancelarDesligamento(id: string) {
  const p = porId(id);
  if (!E.emDesligamento(p)) return null;
  const texto = "Desligamento cancelado pelo DP; colaborador segue ativo.";
  return gravarEAnotar(id, "desligamento/cancelar", { versao: p?.dismissal?.versao }, texto, null);
}

/* Admissão (bloco 05a): grava, relê pessoas e exames e devolve o que a tela precisa, ou { erro }. */
async function eReler<T extends { erro?: string }>(gravacao: Promise<T>) {
  const r = await gravacao;
  if (!r.erro) await reler();
  return r;
}
export const salvarExame = (e: ExameDaTela) => eReler(API.gravarExame(e));
export const salvarPeriodo = (id: string, p: API.DadosDoPeriodo) => eReler(API.gravarPeriodo(id, p));
export const salvarExperiencia = (id: string, x: API.DadosDaExperiencia) => eReler(API.gravarExperiencia(id, x));
export async function excluirExame(e: { id: string; versao?: number }) {
  const erro = await API.excluirExame(e);
  if (!erro) await reler();
  return erro;
}
export async function decidirPeriodo(id: string, aprovado: boolean) {
  const erro = await API.decidirPeriodo(id, aprovado, porId(id)?.trial?.versao);
  if (!erro) await reler();
  return erro;
}

/* ---------- Cadastro Completo: o que o aparelho guarda (o link demonstrativo e a etapa concluída) ---------- */
/** O link só funciona neste navegador: um código sem relação com o CPF, ligado à pessoa. */
export function linkDe(p: Pessoa | undefined) {
  const codigo = p?.complete?.token;
  return codigo ? location.origin + location.pathname + "#cadastro-completo/" + codigo : "";
}
export function gerarLink(id: string, novoCodigo: () => string) {
  const p = porId(id);
  if (!p || !E.prontoParaCompleto(p, dados.exams)) return null;
  if (!p.complete?.token)
    transacao((d) => {
      const x = exigida(d, id);
      x.complete = {
        ...x.complete,
        token: novoCodigo(),
        linkAt: new Date().toISOString(),
        status: x.complete?.status || "pendente",
      };
      escrever(x, "Link do Cadastro Completo gerado (demonstração local).");
    });
  return linkDe(porId(id));
}
export function marcarCompleto(id: string, completo: { atualizadoEm?: string; dependentes?: number } | null) {
  const dependentes = completo?.dependentes ?? 0;
  transacao((d) => {
    const x = d.people.find((p) => p.id === id);
    if (!x) return;
    const primeiro = x.complete?.status !== "concluido";
    x.complete = {
      ...soOLink(x.complete),
      status: "concluido",
      savedAt: completo?.atualizadoEm || new Date().toISOString(),
      dependents: dependentes,
    };
    escrever(
      x,
      primeiro
        ? "Cadastro Completo concluído (" + dependentes + " dependente(s)); aguardando ativação pelo DP."
        : "Cadastro Completo atualizado.",
    );
  });
}
