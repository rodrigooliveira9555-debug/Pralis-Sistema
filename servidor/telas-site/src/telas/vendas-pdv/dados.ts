import { hierarquiaFinanceira, site, type NoFinanceiro } from "../../site/globais.ts";
import { lerOpcoes, lerPrimeira, lerSituacao, lerTotais, lerVendas } from "./api.ts";
import {
  ROTULO_STATUS,
  abasPdv as abasDosPdvs,
  dataCurta,
  faixaDoPeriodo,
  filtroVazio,
  hojeIso,
  hora,
  isoDe,
  letraDo,
  mensagemErro,
  moeda,
  nomePagamento,
  numero,
  parametros,
  somarDias,
} from "./regras.ts";
import type { ErroApi, Estado, GrupoDeVendas, Janela, TotalDoPdv } from "./tipos.ts";

// Vendas dos PDVs (CREARE) — os dados. O S2 não guarda venda: pergunta à própria API (/api/vendas-pdv), que consulta o Sistema Pralis ao
// vivo com os mesmos filtros e a mesma conta do Relatório de Vendas de lá. Ids de PDV, forma de pagamento e turno são os do Sistema Pralis.
// O estado é UM objeto, publicado em window.CicluzVendasPdvDados com a mesma interface da tela antiga (dist/vendas-pdv/dados.js): o
// groups.js (VND - Grupos de Vendas › Nome histórico) lê estado.opcoes.pdvs e chama carregarOpcoes(). A tela fica em VendasTela.tsx.

export const estado: Estado = {
  filtro: filtroVazio(),
  ordem: "desc",
  pagina: 1,
  porPagina: 50,
  opcoes: { pdvs: [], formasPagamento: [], turnos: [] },
  vendas: { itens: [], total: 0 },
  totais: null,
  canceladas: null,
  porPdv: [],
  carregando: false,
  erro: "",
  atualizadoEm: null,
  configurada: null,
  // A primeira venda do PDV do grupo escolhido, lida para a data do filtro (só com UM dia): { chave: 'grupo|data', hora: 'HH:MM:SS' }.
  primeiraVenda: { chave: "", hora: "" },
};

/** Parâmetros que vão à API. A janela do grupo de vendas acompanha as datas: é recalculada aqui, com o horário do caixa de cada dia. */
function params(extra: Record<string, string | number | null> = {}) {
  const f = estado.filtro;
  const jg = f.grupoId ? janelaDoGrupo(f.grupoId, f.dataInicio, f.dataFim) : null;
  estado.janelaAplicada = jg || null; // a tela mostra qual janela foi usada
  return parametros(f, jg, extra);
}

export async function situacao() {
  estado.configurada = (await lerSituacao()).configurada;
  return estado.configurada;
}
export async function carregarOpcoes() {
  estado.opcoes = await lerOpcoes();
}

/**
 * Uma consulta completa: a página da lista, os totais do filtro, as canceladas e o total de cada PDV ativo. Tudo em paralelo; a contagem
 * por PDV usa o mesmo filtro com o PDV trocado (exceto quando já há um PDV escolhido). Marca "carregando" antes do primeiro await.
 */
export async function consultar() {
  estado.carregando = true;
  estado.erro = "";
  try {
    const f = estado.filtro;
    await resolverPrimeiraVenda(); // a primeira venda do PDV (um dia só) entra na janela do grupo, como na Abertura
    const pdvsAtivos = estado.opcoes.pdvs.filter((p) => p.ativo);
    const [vendas, totais, canceladas, ...porPdv] = await Promise.all([
      lerVendas(params({ ordem: estado.ordem, page: estado.pagina, pageSize: estado.porPagina })),
      lerTotais(params()),
      f.status ? Promise.resolve(null) : lerTotais(params({ status: "cancelado" })),
      ...(f.pdvId
        ? []
        : pdvsAtivos.map((p) => lerTotais(params({ pdvId: p.id })).then((t): TotalDoPdv => ({ pdv: p, totais: t })))),
    ]);
    estado.vendas = vendas;
    estado.totais = totais;
    estado.canceladas = canceladas;
    estado.porPdv = porPdv as TotalDoPdv[];
    estado.atualizadoEm = new Date();
  } catch (erro) {
    estado.erro = mensagemErro(erro as ErroApi);
  } finally {
    estado.carregando = false;
  }
}

/* ---------- Grupos de Vendas (S2): subgrupo com computador e horário ---------- */

type Horario = { id: string };
const horariosPorId = () => {
  const HF = site().CicluzHorarioFuncionamento;
  return new Map<string, Horario>((HF ? HF.itens() : []).map((x) => [x.id, x]));
};
const feriadoEm = (iso: string) => {
  try {
    const F = site().CicluzFeriados;
    return F && F.feriadoEm ? Boolean(F.feriadoEm(iso)) : false;
  } catch {
    return false;
  }
};
const quadroEmpresa = () => {
  try {
    const H = site().CicluzHorariosEmpresaDominio;
    const d = site().CicluzComprasDados?.dados;
    return H && d && d.horariosEmpresa ? H.normalizar(d.horariosEmpresa) : null;
  } catch {
    return null;
  }
};
/** A faixa { abre, fecha } de um subgrupo num dia: horário do caixa, senão Horários Empresa do turno; feriado cadastrado vale a faixa Feriado. */
function faixaDoSubgrupoNoDia(s: NoFinanceiro, horarios: Map<string, Horario>, data: Date) {
  const R = site().CicluzCaixaAberturaRegras;
  if (!R || !R.faixaDoPosto) return null;
  return R.faixaDoPosto({
    horario: s.horarioId ? horarios.get(s.horarioId) || null : null,
    doc: quadroEmpresa(),
    letra: letraDo(s.name),
    data,
    feriado: feriadoEm(isoDe(data)),
  });
}
const faixaDeHoje = (s: NoFinanceiro, horarios: Map<string, Horario>) => faixaDoSubgrupoNoDia(s, horarios, new Date());

/** O piso do turno: no turno da TARDE (1T), o fechamento do turno da MANHÃ do mesmo PDV (1M) no dia, em minutos. */
function pisoDoTurno(grupoId: string, dataIso: string) {
  const RP = site().CicluzCaixaPrimeiraVendaRegras;
  if (!RP) return null;
  const alvo = (hierarquiaFinanceira().vendas || [])
    .flatMap((g) => (g.children || []).map((s) => ({ g, s })))
    .find((x) => x.s.id === grupoId);
  if (!alvo) return null;
  const m = /^([1-9])T$/i.exec(String(alvo.s.name).trim());
  if (!m) return null;
  const manha = (alvo.g.children || []).find((s) => String(s.name).trim().toUpperCase() === m[1] + "M");
  if (!manha) return null;
  const f = faixaDoSubgrupoNoDia(manha, horariosPorId(), new Date(dataIso + "T12:00:00"));
  return f ? RP.min(f.fecha) : null;
}
async function resolverPrimeiraVenda() {
  const f = estado.filtro;
  estado.primeiraVenda = { chave: "", hora: "" };
  if (!f.grupoId || f.dataInicio !== f.dataFim) return; // com vários dias a API só aceita uma janela: vale o horário do caixa
  const g = gruposDeVendas().find((x) => x.id === f.grupoId);
  const RP = site().CicluzCaixaPrimeiraVendaRegras;
  if (!g || !g.pdv || !RP) return;
  try {
    const q = new URLSearchParams({ pdvNome: g.pdv.nome, data: f.dataInicio });
    const piso = pisoDoTurno(f.grupoId, f.dataInicio);
    const depois = RP.apartirDe(piso);
    if (depois) q.set("apartirDe", depois);
    const r = await lerPrimeira(q);
    let h = r && r.dataVenda ? RP.horaDeInstante(r.dataVenda) : "";
    // Nunca antes do minuto seguinte ao fechamento do turno anterior (o mesmo piso da Abertura), mesmo que a rota devolva uma venda mais cedo.
    if (h && piso !== null && RP.seg(h) < (piso + 1) * 60) h = RP.hhmmss((piso + 1) * 60);
    estado.primeiraVenda = { chave: f.grupoId + "|" + f.dataInicio, hora: h };
  } catch {
    /* sem a primeira venda (rota fora do ar ou sem permissão): vale o horário do caixa */
  }
}
/**
 * A janela diária que vai à API para o período: do primeiro "abre" ao último "fecha" entre os dias do período. Num dia só e com a primeira
 * venda do PDV, o início é ela (a mesma regra da Abertura); senão, o horário do caixa. Sem horário em nenhum dia, null (o dia inteiro).
 */
export function janelaDoGrupo(grupoId: string, dataInicio: string, dataFim: string): Janela | null {
  const alvo = (hierarquiaFinanceira().vendas || []).flatMap((g) => g.children || []).find((s) => s.id === grupoId);
  if (!alvo) return null;
  const horarios = horariosPorId();
  const faixa = faixaDoPeriodo(dataInicio, dataFim, (d) => faixaDoSubgrupoNoDia(alvo, horarios, d));
  if (!faixa) return null;
  const { abre, fecha } = faixa;
  const RP = site().CicluzCaixaPrimeiraVendaRegras;
  const pv = estado.primeiraVenda;
  if (RP && dataInicio === dataFim && pv && pv.chave === grupoId + "|" + dataInicio && pv.hora) {
    const j = RP.janelaDoTurno({ abre, fecha, primeira: pv.hora });
    return { inicio: j.inicio, fim: j.fim, daPrimeiraVenda: j.daPrimeiraVenda, primeiraVenda: pv.hora };
  }
  return { inicio: abre, fim: fecha, daPrimeiraVenda: false, primeiraVenda: "" };
}
/** Subgrupos de caixa que só têm o computador antigo (VND - Computadores) e nenhum bem do Patrimônio: precisam ser ligados a um bem. */
export function subgruposSoComComputador() {
  return (hierarquiaFinanceira().vendas || [])
    .filter((g) => g.active !== false)
    .flatMap((g) =>
      (g.children || [])
        .filter((s) => s.active !== false && s.computerId && !s.patrimonioId)
        .map((s) => g.name + " › " + s.name),
    );
}

/**
 * Subgrupos de "VND - Grupos de Vendas" que têm equipamento. O equipamento do S2 se liga ao PDV do Sistema Pralis pelo NOME da máquina (é o
 * nome do computador no CREARE, ex.: TNP-PC-CXPDV-1): os dois sistemas não dividem ids. Sem PDV de mesmo nome, o grupo aparece mas avisa.
 * Horário (Washington, 01/12/2026): o do CAIXA (VND - Horário de Funcionamento ligado ao subgrupo; sem faixa no dia, Horários Empresa do turno).
 */
export function gruposDeVendas(): GrupoDeVendas[] {
  const h = hierarquiaFinanceira();
  const computadores = new Map<string, NoFinanceiro>();
  (h.computadores || []).forEach((g) => (g.children || []).forEach((c) => computadores.set(c.id, c)));
  const pdvPorNome = new Map(estado.opcoes.pdvs.map((p) => [String(p.nome).trim().toUpperCase(), p]));
  const lista: GrupoDeVendas[] = [];
  const horarios = horariosPorId();
  (h.vendas || [])
    .filter((g) => g.active !== false)
    .forEach((g) =>
      (g.children || []).forEach((s) => {
        const f = faixaDeHoje(s, horarios);
        // Equipamento (P-64 E2): o nome da máquina vem do bem do Patrimônio (patrimonioId); o subgrupo antigo usa o computador de VND - Computadores.
        const SV = site().CicluzProducaoServico;
        const doBem = s.patrimonioId && SV ? SV.nomeDaMaquina(s.patrimonioId) : "";
        if (s.active === false || (!s.patrimonioId && !s.computerId)) return; // sem equipamento não há PDV para ligar
        const pc = s.computerId ? computadores.get(s.computerId) : undefined;
        const nomePc = (doBem || (pc ? String(pc.name) : "")).trim().toUpperCase();
        // Nome histórico (P-66): o nome com que as vendas chegam pela API, quando ainda não é o nome atual da máquina.
        const hist = String(s.nomeHistorico || "")
          .trim()
          .toUpperCase();
        const pdv = (nomePc ? pdvPorNome.get(nomePc) : undefined) || (hist ? pdvPorNome.get(hist) : undefined) || null;
        lista.push({
          id: s.id,
          nome: g.name + " › " + s.name,
          computador: nomePc || (s.patrimonioId ? "Equipamento sem nome da máquina" : "Computador removido"),
          inicio: f ? f.abre : "",
          fim: f ? f.fecha : "",
          horarioId: s.horarioId || "",
          letra: letraDo(s.name),
          pdv,
        });
      }),
    );
  return lista;
}

/** Limpar filtros: tudo volta ao começo, menos a aba do PDV. */
export function reiniciarFiltro() {
  const pdvId = estado.filtro.pdvId;
  estado.filtro = { ...filtroVazio(), pdvId };
  estado.pagina = 1;
}

export const abasPdv = () => abasDosPdvs(estado.opcoes.pdvs);

/** window.CicluzVendasPdvDados: a mesma interface de dist/vendas-pdv/dados.js. */
export const DADOS = {
  estado,
  situacao,
  carregarOpcoes,
  consultar,
  gruposDeVendas,
  janelaDoGrupo,
  subgruposSoComComputador,
  reiniciarFiltro,
  abasPdv,
  mensagemErro,
  hojeIso: () => hojeIso(),
  somarDias,
  moeda,
  numero,
  hora,
  dataCurta,
  nomePagamento,
  ROTULO_STATUS,
};
