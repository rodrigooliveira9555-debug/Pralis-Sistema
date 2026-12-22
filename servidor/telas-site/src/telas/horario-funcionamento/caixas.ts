import * as R from "@cicluz/shared/caixa/horarios-dos-caixas.ts";

// VND - Horário de Funcionamento: a rotina que roda quando o site abre e dá horário a cada caixa PDV (1M, 1T…) que ainda não tem. Só
// ACRESCENTA: nunca mexe em subgrupo que já tem horário. Mesmas chaves e mesma ordem de dist/compras/horarios-dos-caixas.js (migração para
// TypeScript, 22/12/2026), para nada rodar de novo nem se perder no aparelho.

const MARCA = "cicluz-horarios-caixas-pdv-v1";
const MARCA_NOMES = "cicluz-horarios-caixas-nomes-v1";
const MARCA_ANTIGO = "cicluz-subgrupos-horario-antigo-movido-v1";
const CHAVE_COPIA = "cicluz-subgrupos-horario-antigo-v1";

type Janela = Window & {
  CicluzGruposVendas?: {
    subgruposDeCaixaPdv(): { id: string; nome: string; horarioId?: string }[];
    definirHorario(subgrupoId: string, horarioId: string): unknown;
    subgruposComHorarioAntigo?(): R.HorarioAntigo[];
    limparHorarioAntigo?(ids: string[]): unknown;
  };
  CicluzHorarioFuncionamento?: {
    criarHorario?(p: { id: string; nome: string; sigla: string; faixas: R.FaixaDoCaixa[] }): {
      ok: boolean;
      item?: { id: string };
      jaExistia?: boolean;
    };
    nomearFaixasSemNome?(prefixo: string, nomeDe: (f: { dias: string[] }) => string): number;
  };
  CicluzHorariosEmpresaDominio?: { normalizar(doc: unknown): Parameters<typeof R.faixasDoCaixa>[0] };
  CicluzComprasDados?: { dados?: { horariosEmpresa?: unknown } };
};
const janela = () => window as unknown as Janela;

/**
 * Cria o horário de cada caixa sem horário e liga o subgrupo a ele. Só roda com os dados à mão (Horários Empresa preenchido, grupos e
 * horários carregados); sem eles, tenta de novo na próxima abertura. A marca de "feito" só é gravada quando nenhum caixa ficou pendente.
 */
function criarHorarios() {
  const w = janela();
  if (localStorage.getItem(MARCA)) return;
  const G = w.CicluzGruposVendas;
  const criar = w.CicluzHorarioFuncionamento?.criarHorario;
  const H = w.CicluzHorariosEmpresaDominio;
  const quadro = w.CicluzComprasDados?.dados?.horariosEmpresa;
  if (!G || !criar || !H || !quadro) return;
  const doc = H.normalizar(quadro);
  const alvo = G.subgruposDeCaixaPdv();
  if (!alvo.length) return;
  let pendentes = 0;
  alvo.forEach((s) => {
    if (s.horarioId) return; // já tem horário: não se mexe
    const faixas = R.faixasDoCaixa(doc, R.turnoDe(s.nome));
    // Falta dia em Horários Empresa: não grava cópia pela metade.
    const r = R.completo(faixas)
      ? criar({ id: R.idDoHorario(s.nome), nome: R.nomeDoHorario(s.nome), sigla: s.nome.toUpperCase(), faixas })
      : null;
    if (!r || !r.ok || !r.item || !G.definirHorario(s.id, r.item.id)) pendentes += 1;
  });
  if (!pendentes) localStorage.setItem(MARCA, new Date().toISOString());
}
/** Horários dos caixas criados antes do campo Nome da faixa ganham os nomes (Normal, Sábado, Feriado); uma vez por aparelho. */
function nomearFaixas() {
  const nomear = janela().CicluzHorarioFuncionamento?.nomearFaixasSemNome;
  if (localStorage.getItem(MARCA_NOMES) || !nomear) return;
  if (nomear("hf-caixa-", R.nomeDaFaixa) > 0) localStorage.setItem(MARCA_NOMES, new Date().toISOString());
}
/**
 * Move o início e o fim antigos dos subgrupos para a chave de cópia (uma vez por aparelho). À prova de falha: grava a cópia, CONFERE que
 * ela guardou todos e só então tira do subgrupo; a marca vem no fim. Se algo falhar no meio, nada se perde e tenta de novo depois.
 */
function moverHorarioAntigo() {
  if (localStorage.getItem(MARCA_ANTIGO)) return;
  const G = janela().CicluzGruposVendas;
  if (!G || !G.subgruposComHorarioAntigo || !G.limparHorarioAntigo) return;
  const itens = G.subgruposComHorarioAntigo();
  const agora = new Date().toISOString();
  if (itens.length) {
    const ler = () => JSON.parse(localStorage.getItem(CHAVE_COPIA) || "null") as R.CopiaDoHorario | null;
    localStorage.setItem(CHAVE_COPIA, JSON.stringify(R.planoDaCopia(itens, ler(), agora)));
    const guardados = new Set((ler()?.itens || []).map((x) => x.subgrupoId));
    if (!itens.every((x) => guardados.has(x.id))) return; // a cópia não guardou tudo: não tira nada
    if (!G.limparHorarioAntigo(itens.map((x) => x.id))) return;
  }
  localStorage.setItem(MARCA_ANTIGO, agora);
}

/** Liga a rotina: roda depois que todos os scripts do site carregaram. Uma parte que falhe não impede as outras, nem o site. */
export function ligarHorariosDosCaixas() {
  const rodar = () =>
    [criarHorarios, nomearFaixas, moverHorarioAntigo].forEach((f) => {
      try {
        f();
      } catch {
        /* tenta de novo na próxima abertura */
      }
    });
  // O bundle carrega antes dos outros scripts: espera a vez depois de quem também ouve o DOMContentLoaded.
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", () => setTimeout(rodar, 0));
  else rodar();
}
