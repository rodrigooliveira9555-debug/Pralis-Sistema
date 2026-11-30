/*
 * Caixa — Início das vendas = a primeira venda do PDV (30/11/2026, Washington, P-66 item 1). Regra de domínio, sem tela. SUBSTITUI a R-224 (Marco, 28/10/2026):
 * saíram o ajuste manual no Fechamento, o diálogo "Ajustar início", o motivo, o histórico de ajustes e o teto de 60 min. Regras puras em primeira-venda-regras.js (testadas).
 * Na Abertura o caixa lê, na API de vendas (VND - API Vendas Geral TNP / CREARE), a primeira venda do dia do PDV (pelo NOME do PDV; vale a partir do minuto seguinte ao
 * fechamento do caixa anterior do mesmo PDV). Esse é o início das vendas; as vendas do PDV sem caixa a partir dele entram neste caixa (Entradas, saldo, relatório).
 * A abertura oficial é a hora em que o operador confirma e não muda. Folha × início: tolerância de 2 min (só aviso).
 * Casca: com a API fora do ar (ou sem o PDV nela) a demonstração usa uma primeira venda SIMULADA, dita na tela; quando o Caixa sair da casca, esse recurso sai e a falha
 * da API vira "abre sem primeira venda". As vendas sem caixa são FICTÍCIAS (dados.js), em centavos, só em memória.
 */
(function () {
  'use strict';
  const C = window.CicluzCaixa;
  const R = window.CicluzCaixaPrimeiraVendaRegras;
  const D = window.CicluzCaixaDados;

  const TOLERANCIA_FOLHA_MIN = 2;
  const hojeIso = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(new Date());
  const semCaixa = () => (C.estado.turno ? C.estado.turno.semCaixa : []);

  /** Fechamento do caixa anterior do mesmo PDV no mesmo dia, em minutos (o piso do início); null se não houve. */
  function pisoCaixaAnterior(pdv) {
    const hoje = new Date().toLocaleDateString('pt-BR');
    const horas = C.estado.fechamentos.filter((h) => h.pdv === pdv && h.data === hoje && h.fechamento).map((h) => R.min(h.fechamento));
    return horas.length ? Math.max(...horas) : null;
  }

  /**
   * Lê a primeira venda do PDV no dia: { hora: 'HH:MM' ou '', fonte: 'api' | 'demo' }. A rota estreita /api/vendas-pdv/primeira devolve só o instante.
   * Hora (HH:MM:SS) vazia = nenhuma venda do PDV no período (a abertura passa a ser a hora atual).
   */
  async function lerPrimeiraVenda(pdv, piso) {
    try {
      const S = window.CicluzSync;
      if (!S || !S.api) throw new Error('sem a API');
      const q = new URLSearchParams({ pdvNome: pdv, data: hojeIso() });
      const depois = R.apartirDe(piso === undefined ? null : piso);
      if (depois) q.set('apartirDe', depois);
      const r = await S.api('/vendas-pdv/primeira?' + q.toString());
      return { hora: r && r.dataVenda ? R.horaDeInstante(r.dataVenda) : '', fonte: 'api' };
    } catch (e) {
      // Demonstração: a primeira das vendas do PDV sem caixa fictícias (dados.js), 50 min antes de agora.
      return { hora: R.hhmmss(R.seg(C.horaCompleta()) + D.vendasSemCaixa[0][0] * 60), fonte: 'demo' };
    }
  }

  /**
   * Totais do PDV desde o início das vendas até agora (P-66: cruzar a folha com a API de vendas): { totais, fonte: 'api' | 'demo', em }. totais = centavos por forma
   * ({ dinheiro, credito, debito, pix, voucher, outros, total }, totais-pdv-regras.js) quando a API responde; na demonstração, com a API fora do ar, totais = null e o Fechamento
   * segue com as vendas fictícias do turno (a tela diz). Rota estreita /api/vendas-pdv/totais-do-caixa: só totais por forma, nenhuma venda.
   */
  async function lerTotaisDoPdv(pdv, inicio) {
    const em = C.hora();
    try {
      const S = window.CicluzSync;
      if (!S || !S.api) throw new Error('sem a API');
      const r = await S.api('/vendas-pdv/totais-do-caixa?' + new URLSearchParams({ pdvNome: pdv, data: hojeIso(), horaInicio: String(inicio).slice(0, 5) }).toString()); // a rota pede HH:MM
      return { totais: window.CicluzCaixaTotaisPdvRegras.totaisDaCasca(r && r.porFormaPagamento), fonte: 'api', em };
    } catch (e) {
      return { totais: null, fonte: 'demo', em };
    }
  }

  /** Primeira venda do PDV (com ou sem caixa) no turno: é o "Período de" que a folha do CREARE imprime. */
  function primeiraVendaPdv() {
    const t = C.estado.turno;
    if (!t) return '';
    const horas = [...t.vendas, ...t.semCaixa].map((v) => R.min(v.hora));
    return horas.length ? R.hhmm(Math.min(...horas)) : '';
  }

  /** Compara o início da folha com o início das vendas (só aviso). */
  function compararFolha(periodo) {
    if (!R.horaValida(periodo) || !C.estado.abertura) return null;
    const inicio = C.estado.abertura.abertoEm;
    const diff = R.min(periodo) - R.min(inicio);
    return { periodo, inicio, diff, confere: Math.abs(diff) <= TOLERANCIA_FOLHA_MIN, antes: diff < -TOLERANCIA_FOLHA_MIN, depois: diff > TOLERANCIA_FOLHA_MIN };
  }

  /** Total das vendas ainda sem caixa numa forma de pagamento ("Dinheiro", "Pix", "Débito"…); sem nome, soma tudo. */
  function totalSemCaixa(forma) {
    return semCaixa().reduce((s, v) => s + v.formas.filter((f) => !forma || f[0] === forma).reduce((x, f) => x + f[1], 0), 0);
  }

  Object.assign(C, { TOLERANCIA_FOLHA_MIN, pisoCaixaAnterior, lerPrimeiraVenda, lerTotaisDoPdv, horaDeAbertura: R.horaDeAbertura, primeiraVendaPdv, compararFolha, totalSemCaixa });
})();
