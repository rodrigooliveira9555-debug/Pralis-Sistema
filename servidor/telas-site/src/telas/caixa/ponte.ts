import { compararLinha } from "@cicluz/shared/caixa/comparativo.ts";
import { criarMotor } from "@cicluz/shared/caixa/motor.ts";
import * as Rp from "@cicluz/shared/caixa/primeira-venda-regras.ts";
import * as S from "@cicluz/shared/caixa/sementes.ts";
import { totaisDaCasca, type TotaisDaCasca } from "@cicluz/shared/caixa/totais-pdv-regras.ts";
import { desenhoDoIcone, siteDoCaixa, voltarAoMenu } from "../../site/globais-vendas-caixa.ts";
import { lerDaApi } from "../vendas-pdv/api.ts";
import * as Site from "./site.ts";

// Caixa/Vendas — o motor do Caixa (servidor/shared/src/caixa/motor.ts) ligado ao site, publicado como window.CicluzCaixa com as MESMAS
// chaves de antes, e window.CicluzCaixaDados (antes dist/caixa/modulo.js, dados.js e inicio-vendas.js, apagados na migração de
// 22/12/2026). As telas do Caixa que ainda estão em JavaScript (dist/caixa/) leem e mudam o mesmo estado por aqui: o bundle carrega antes
// delas. window.CicluzCaixa é um objeto comum: caixa-ui.js e vendas.js acrescentam nele as peças e as telas (Object.assign), como antes.
// Nada é gravado: o Caixa é demonstração em memória ("dados fictícios, nada é gravado").

const ICONE = () => '<path d="' + desenhoDoIcone("computador") + '"/>';
// Adaptação da casca: [grupo, id, título, subtítulo]. "caixa" = Entradas → Lançamentos; "relatorios" = Entradas → Relatórios;
// "tesouraria" = Transferências → Lançamentos.
const CARDS: [string, string, string, string][] = [
  ["caixa", "gerencia", "VND - Gerência de Caixas", "Monitor, recebimento e mensagens"],
  ["relatorios", "fechamentos", "VND - Fechamentos de Caixa", "Fila, histórico, dossiê e conferência"],
  ["tesouraria", "tesouraria", "CNT - Tesouraria", "Transferências, lacres, conferência e saldo das contas"],
];
const hojeIso = () => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(new Date());

/** Cada tela se registra com um nome; "vendas@<id do grupo>" abre a tela daquele grupo de vendas (cartões do Criar / Lançar). */
const telas: Record<string, (arg?: string) => void> = {};
export const registrar = (nome: string, abrirTela: (arg?: string) => void) => {
  telas[nome] = abrirTela;
};
export function abrir(nome: string) {
  const [chave, arg] = String(nome).split("@");
  const t = telas[chave!];
  if (t) return t(arg);
  console.warn("Caixa: tela não encontrada", nome);
}

function montarCaixa() {
  const motor = criarMotor({
    pdvs: Site.pdvs,
    hora: () => new Date().toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit", second: "2-digit" }),
    hoje: () => new Date().toLocaleDateString("pt-BR"),
    agoraMs: () => Date.now(),
    usuarioSessao: Site.usuarioSessao,
    usuarioLogado: Site.usuarioLogado,
    ehAdministrador: Site.ehAdministrador,
  });
  /**
   * Lê a primeira venda do PDV no dia: { hora: 'HH:MM:SS' ou '', fonte: 'api' | 'demo' } (rota estreita /api/vendas-pdv/primeira, só o
   * instante). Demonstração: com a API fora do ar, a primeira das vendas sem caixa fictícias, 50 min antes de agora (a tela diz).
   */
  async function lerPrimeiraVenda(pdv: string, piso?: number | null) {
    try {
      const q = new URLSearchParams({ pdvNome: pdv, data: hojeIso() });
      const depois = Rp.apartirDe(piso === undefined ? null : piso);
      if (depois) q.set("apartirDe", depois);
      const r = await lerDaApi<{ dataVenda?: string } | null>("/api/vendas-pdv/primeira?" + q.toString());
      return { hora: r && r.dataVenda ? Rp.horaDeInstante(r.dataVenda) : "", fonte: "api" };
    } catch {
      return { hora: Rp.hhmmss(Rp.seg(motor.hora()) + S.vendasSemCaixa[0]![0] * 60), fonte: "demo" };
    }
  }
  /**
   * Totais do PDV desde o início das vendas até agora (P-66: cruzar a folha com a API de vendas): { totais, fonte, em }. Na demonstração,
   * com a API fora do ar, totais = null e o Fechamento segue com as vendas fictícias do turno. Rota estreita /api/vendas-pdv/totais-do-caixa.
   */
  async function lerTotaisDoPdv(
    pdv: string,
    inicio: string,
  ): Promise<{ totais: TotaisDaCasca | null; fonte: string; em: string }> {
    const em = motor.hora();
    try {
      const r = await lerDaApi<{ porFormaPagamento?: [] } | null>(
        "/api/vendas-pdv/totais-do-caixa?" +
          new URLSearchParams({ pdvNome: pdv, data: hojeIso(), horaInicio: String(inicio).slice(0, 5) }).toString(),
      );
      return { totais: totaisDaCasca(r && r.porFormaPagamento), fonte: "api", em };
    } catch {
      return { totais: null, fonte: "demo", em };
    }
  }

  const voltar = () => voltarAoMenu(0, "Lançamentos");
  return {
    ...motor,
    pdvs: Site.pdvs,
    nomePdv: Site.nomePdv,
    maquininhas: Site.maquininhas,
    gruposDeVendas: Site.gruposDeVendas,
    nomeDoComputador: Site.nomeDoComputador,
    nomeDoEquipamento: Site.nomeDoEquipamento,
    horarioDoSubgrupo: Site.horarioDoSubgrupo,
    feriadoDeHoje: Site.feriadoDeHoje,
    usuarioLogado: Site.usuarioLogado,
    usuarioSessao: Site.usuarioSessao,
    postoDaSessao: Site.postoDaSessao,
    horariosEmpresa: Site.horariosEmpresa,
    lerPrimeiraVenda,
    lerTotaisDoPdv,
    cards: (grupo = "caixa") => CARDS.filter((c) => c[0] === grupo).map(([, id, t, d]) => [t, d, "caixa:" + id]),
    icone: () => {
      const svg = siteDoCaixa().CicluzComprasUI?.svg;
      return svg ? svg(ICONE()) : '<svg viewBox="0 0 24 24" aria-hidden="true">' + ICONE() + "</svg>";
    },
    voltar,
    voltarLancamentos: voltar,
    // Abertura, Turno e Fechamento são etapas do grupo de vendas (Criar / Lançar): o Voltar delas traz de volta para a tela do grupo.
    voltarVendas: () => abrir("vendas"),
    registrar,
    abrir,
    compararLinha,
  };
}
export type Caixa = ReturnType<typeof montarCaixa>;
let atual: Caixa | null = null;
/** O Caixa deste site (o mesmo objeto de window.CicluzCaixa), para as telas em React. */
export function caixa(): Caixa {
  if (!atual) throw new Error("O motor do Caixa ainda não foi publicado.");
  return atual;
}

export function publicarMotorDoCaixa() {
  atual = montarCaixa();
  siteDoCaixa().CicluzCaixa = atual;
  // Os dados do Caixa com os nomes de antes (dist/caixa/dados.js): a leitura do site e as sementes fictícias, sempre uma cópia nova.
  siteDoCaixa().CicluzCaixaDados = {
    pdvs: Site.pdvs,
    nomePdv: Site.nomePdv,
    maquininhas: Site.maquininhas,
    gruposDeVendas: Site.gruposDeVendas,
    nomeDoComputador: Site.nomeDoComputador,
    nomeDoEquipamento: Site.nomeDoEquipamento,
    horarioDoSubgrupo: Site.horarioDoSubgrupo,
    feriadoDeHoje: Site.feriadoDeHoje,
    usuarioLogado: Site.usuarioLogado,
    usuarioSessao: Site.usuarioSessao,
    postoDaSessao: Site.postoDaSessao,
    horariosEmpresa: Site.horariosEmpresa,
    comandas: (pdv: string) => S.comandas(pdv, Site.pdvs(), Site.nomePdv),
    COMANDAS_AGORA: S.COMANDAS_AGORA,
    contas: () => S.contas(Site.nomePdv),
    transferencias: () => S.transferencias(new Date().toLocaleDateString("pt-BR")),
    lacres: S.lacres,
    lancamentos: S.lancamentos,
    fechamentos: () => S.fechamentos(Site.nomePdv),
    caixasFicticios: () => S.caixasFicticios(Site.nomePdv),
    vendas: S.vendas,
    vendasSemCaixa: S.vendasSemCaixa,
    canceladas: S.canceladas,
  };
}
