import { faixaDoHorario, postoDoSubgrupo, type HorarioDoSubgrupo } from "@cicluz/shared/caixa/abertura-regras.ts";
import { hierarquiaDoCaixa, siteDoCaixa, type NoDoCaixa } from "../../site/globais-vendas-caixa.ts";

// Caixa — a LEITURA dos cadastros reais que a casca usa (só leitura; o cadastro é feito nas telas de Cadastros Geral) e da sessão. Portada
// igual de dist/caixa/dados.js (migração para TypeScript, 22/12/2026); os dados fictícios foram para servidor/shared/src/caixa/sementes.ts.

/**
 * Os PDVs pelo NOME REAL da máquina no CREARE: os computadores ATIVOS de "VND - Computadores" (Entradas › Cadastros Geral) cujo nome
 * termina em CXPDV-n, em ordem do número (a mesma regra das abas de Vendas dos PDVs). Fonte única: não há lista própria do Caixa.
 */
export function pdvs() {
  const nomes: string[] = [];
  (hierarquiaDoCaixa().computadores || []).forEach((g) =>
    (g.children || []).forEach((c) => {
      if (c.active !== false && /CXPDV-?\d+$/i.test(String(c.name).trim())) nomes.push(String(c.name).trim());
    }),
  );
  return nomes.sort((a, b) => parseInt(/(\d+)$/.exec(a)![1]!, 10) - parseInt(/(\d+)$/.exec(b)![1]!, 10));
}
/** Nome do PDV de número n para os dados FICTÍCIOS (o cadastro nasce com TNP-PC-CXPDV-1 a 4; o padrão só vale se alguém os apagar). */
export const nomePdv = (n: number) => pdvs()[n - 1] || "TNP-PC-CXPDV-" + n;

/**
 * A conta de POSTO da sessão (PDV × turno, P-66 permissão por caixa): { pdv: 1, turno: 'M' } ou null para quem não é conta de posto.
 * Esconder na tela não é barreira: a API é que recusa; isto só mostra a cada conta o que é dela.
 */
export function postoDaSessao() {
  try {
    const x = siteDoCaixa().CicluzSessao && siteDoCaixa().CicluzSessao!.posto; // administrador nunca é posto (base/sessao/porteiro.ts)
    if (!x || !x.pdv || !x.turno) return null;
    return { pdv: Number(x.pdv), turno: x.turno === "tarde" ? "T" : "M" };
  } catch {
    return null;
  }
}
/** O subgrupo (1M, 2T…) é do posto da sessão? Quem não é conta de posto vê todos. */
const subgrupoPermitido = (s: NoDoCaixa) => {
  const x = postoDaSessao();
  if (!x) return true;
  const p = postoDoSubgrupo(s.name);
  return Boolean(p) && p!.numero === x.pdv && p!.letra === x.turno;
};
/** Os grupos de vendas ATIVOS e os subgrupos ATIVOS de cada um ("VND - Grupos de Vendas"): só leitura. O subgrupo guarda o computador (id). */
export function gruposDeVendas() {
  const soDoPosto = Boolean(postoDaSessao());
  return (hierarquiaDoCaixa().vendas || [])
    .filter((g) => g && g.active !== false)
    .map((g) => ({
      id: g.id,
      nome: String(g.name || "").trim(),
      subgrupos: (g.children || [])
        .filter((s) => s && s.active !== false && subgrupoPermitido(s))
        .map((s) => ({
          id: s.id,
          nome: String(s.name || "").trim(),
          computerId: s.computerId || "",
          patrimonioId: s.patrimonioId || "",
          horarioId: s.horarioId || "",
          aCegas: s.aCegas !== false,
        })),
    }))
    .filter((g) => !soDoPosto || g.subgrupos.length);
}
/** O nome do computador cadastrado em VND - Computadores pelo id (vínculo por id); vazio se não achar. */
export function nomeDoComputador(id: string) {
  if (!id) return "";
  for (const g of hierarquiaDoCaixa().computadores || []) {
    const c = (g.children || []).find((x) => x.id === id);
    if (c) return String(c.name || "").trim();
  }
  return "";
}
/** O nome da máquina do posto (P-64 E2): o do bem do Patrimônio ligado ao subgrupo; sem bem, o computador antigo de VND - Computadores. */
export function nomeDoEquipamento(sub: { patrimonioId?: string; computerId?: string } | null | undefined) {
  const SV = siteDoCaixa().CicluzProducaoServico;
  const doBem = sub && sub.patrimonioId && SV ? SV.nomeDaMaquina(sub.patrimonioId) : "";
  return doBem || nomeDoComputador((sub && sub.computerId) || "");
}
const perfilDaAba = (): { nome?: string; usuarioId?: string; colaboradorId?: string } => {
  try {
    return (JSON.parse(sessionStorage.getItem("cicluz-sync-aba") || "null") || {}).perfil || {};
  } catch {
    return {};
  }
};
/** O usuário que entrou no sistema (o mesmo que o Ponto usa); vazio se a sessão não está à mão. */
export const usuarioLogado = () => String(perfilDaAba().nome || "").trim();
/** A conta que entrou no sistema, por id: { id (usuarioId), colaboradorId, nome }. Ids vazios se a sessão não está à mão. */
export function usuarioSessao() {
  const p = perfilDaAba();
  return {
    id: String(p.usuarioId || ""),
    colaboradorId: String(p.colaboradorId || ""),
    nome: String(p.nome || "").trim(),
  };
}
/** A conta que entrou é de administrador? Só ela corrige ou cancela lançamento do turno. */
export function ehAdministrador() {
  try {
    return ((siteDoCaixa().CicluzSessao || {}).perfil || {}).papel === "administrador";
  } catch {
    return false;
  }
}
/** O feriado cadastrado em Configurações › Empresa › Feriados para HOJE ou null. */
export function feriadoDeHoje() {
  try {
    const FE = siteDoCaixa().CicluzFeriados;
    const F = siteDoCaixa().CicluzFeriadosDominio;
    return FE && F && FE.feriadoEm ? FE.feriadoEm(F.isoDe(new Date())) : null;
  } catch {
    return null;
  }
}
/**
 * O horário PRÓPRIO do subgrupo, se ele tem um de VND - Horário de Funcionamento ligado e ele vale hoje: { nome, faixa: { abre, fecha } };
 * senão null e vale Horários Empresa (P-66, Washington, 30/11/2026). Vínculo por id (horarioId do subgrupo).
 */
export function horarioDoSubgrupo(sub: { horarioId?: string } | null | undefined) {
  try {
    const id = sub && sub.horarioId;
    const HF = siteDoCaixa().CicluzHorarioFuncionamento;
    if (!id || !HF) return null;
    const h = HF.itens().find((x) => x.id === id);
    const faixa = h && faixaDoHorario(h as HorarioDoSubgrupo, new Date(), Boolean(feriadoDeHoje()));
    return faixa ? { nome: h!.nome, faixa } : null;
  } catch {
    return null;
  }
}
/** O quadro de Configurações › Empresa › Horários Empresa (dias × turnos), como está guardado; null se ainda não há. */
export function horariosEmpresa() {
  try {
    const d = (siteDoCaixa().CicluzComprasDados && siteDoCaixa().CicluzComprasDados!.dados) || {};
    return d.horariosEmpresa || null;
  } catch {
    return null;
  }
}
/**
 * As máquinas de cartão cadastradas nas operadoras ("VND - Tipos de Operadoras Cartões" › Cadastro das máquinas): só as ativas, de
 * operadora ativa. O id junta a operadora e a máquina (vínculo por id, nunca por nome); o rótulo é o que aparece na tela.
 */
export function maquininhas() {
  const lista: { id: string; operadora: string; rotulo: string }[] = [];
  (hierarquiaDoCaixa().operadoras || [])
    .filter((o) => o.active !== false)
    .forEach((o) =>
      (o.maquinas || [])
        .filter((m) => m.ativa !== false)
        .forEach((m) => {
          const partes = [
            o.name,
            m.apelido,
            m.modelo && m.modelo !== m.apelido ? m.modelo : "",
            m.serie ? "série " + m.serie : "",
          ].filter(Boolean);
          lista.push({ id: o.id + "/" + m.id, operadora: o.name, rotulo: partes.join(" · ") });
        }),
    );
  return lista;
}
