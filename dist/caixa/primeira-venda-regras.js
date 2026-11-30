/*
 * Caixa — Primeira venda do PDV e início das vendas: regras puras (30/11/2026, Washington, P-66 item 1). Sem DOM e sem armazenamento;
 * testado em tests/caixa-primeira-venda-regras.cjs.
 * O início das vendas de um caixa é a hora da PRIMEIRA VENDA DO PDV no dia, lida da API de vendas (VND - API Vendas Geral TNP / CREARE) pelo PDV,
 * mesmo que seja horas antes da abertura (exemplo do PDF: abertura às 9h, primeira venda às 6h). Isto SUBSTITUI a R-224 (Marco, 28/10/2026): saem o ajuste
 * manual no Fechamento e o teto de 60 min. Fica o piso: nunca antes do fechamento do caixa anterior do mesmo PDV (a venda vale a partir do minuto seguinte).
 * Horas são "HH:MM" de Brasília; o piso vem em minutos desde a meia-noite.
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.CicluzCaixaPrimeiraVendaRegras = api;
}(typeof window !== 'undefined' ? window : globalThis, function () {
  'use strict';

  const horaValida = (t) => /^([01]\d|2[0-3]):[0-5]\d$/.test(String(t || ''));
  const min = (hhmm) => { const [h, m] = String(hhmm).split(':').map(Number); return h * 60 + m; };
  const hhmm = (n) => { const x = Math.max(0, Math.round(n)); return String(Math.floor(x / 60) % 24).padStart(2, '0') + ':' + String(x % 60).padStart(2, '0'); };

  /** "HH:MM" em Brasília de um instante (ISO com fuso, como a API devolve); vazio se o instante for inválido. */
  function horaDeInstante(iso) {
    const t = Date.parse(iso);
    if (!Number.isFinite(t)) return '';
    const p = new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(new Date(t));
    const v = (tipo) => (p.find((x) => x.type === tipo) || {}).value || '00';
    return v('hour') + ':' + v('minute');
  }

  /** Início das vendas do caixa: a primeira venda do PDV, mas nunca antes do minuto seguinte ao fechamento do caixa anterior e nunca depois da abertura. */
  function inicioDasVendas({ primeira, abertura, piso = null }) {
    const a = min(abertura);
    if (!horaValida(primeira)) return hhmm(a); // sem venda antes da abertura: o início é a própria abertura
    let p = min(primeira);
    if (piso !== null && p <= piso) p = piso + 1;
    return hhmm(Math.min(p, a));
  }

  /** A hora a partir da qual pedir a primeira venda à API: o minuto seguinte ao fechamento do caixa anterior; vazio se não houve. */
  const apartirDe = (piso) => (piso === null || piso === undefined ? '' : hhmm(piso + 1));

  return { horaValida, min, hhmm, horaDeInstante, inicioDasVendas, apartirDe };
}));
