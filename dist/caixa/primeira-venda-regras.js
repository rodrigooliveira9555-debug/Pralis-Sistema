/*
 * Caixa — Hora de abertura = primeira venda do PDV: regras puras (30/11/2026, Washington, P-66 item 1). Sem DOM e sem armazenamento;
 * testado em tests/caixa-primeira-venda-regras.cjs.
 * A HORA DE ABERTURA do caixa é a hora da PRIMEIRA VENDA DO PDV no dia, lida da API de vendas (VND - API Vendas Geral TNP / CREARE) pelo PDV, em HH:MM:SS como no relatório
 * da API, mesmo que seja horas antes de o operador confirmar (exemplo do PDF: abertura às 9h, primeira venda às 6h). Se o PDV não tem venda na API, vale a hora atual.
 * É o mesmo horário do início das vendas: não há mais dois horários nem ajuste manual (a R-224, Marco 28/10/2026, saiu). Fica o piso: nunca antes do minuto seguinte ao
 * fechamento do caixa anterior do mesmo PDV. Horas são "HH:MM:SS" (ou "HH:MM") de Brasília; o piso vem em minutos desde a meia-noite.
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.CicluzCaixaPrimeiraVendaRegras = api;
}(typeof window !== 'undefined' ? window : globalThis, function () {
  'use strict';

  const horaValida = (t) => /^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/.test(String(t || ''));
  /** Minutos desde a meia-noite (ignora os segundos). */
  const min = (hhmm) => { const [h, m] = String(hhmm).split(':').map(Number); return h * 60 + m; };
  /** Segundos desde a meia-noite ("HH:MM" vale com segundos zero). */
  const seg = (hhmmss) => { const [h, m, s] = String(hhmmss).split(':').map(Number); return h * 3600 + m * 60 + (s || 0); };
  const dois = (n) => String(n).padStart(2, '0');
  const hhmm = (n) => { const x = Math.max(0, Math.round(n)); return dois(Math.floor(x / 60) % 24) + ':' + dois(x % 60); };
  const hhmmss = (n) => { const x = Math.max(0, Math.round(n)); return dois(Math.floor(x / 3600) % 24) + ':' + dois(Math.floor((x % 3600) / 60)) + ':' + dois(x % 60); };

  /** "HH:MM:SS" em Brasília de um instante (ISO com fuso, como a API devolve); vazio se o instante for inválido. */
  function horaDeInstante(iso) {
    const t = Date.parse(iso);
    if (!Number.isFinite(t)) return '';
    const p = new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' }).formatToParts(new Date(t));
    const v = (tipo) => (p.find((x) => x.type === tipo) || {}).value || '00';
    return v('hour') + ':' + v('minute') + ':' + v('second');
  }

  /**
   * A hora de abertura do caixa, "HH:MM:SS": a primeira venda do PDV (nunca antes do minuto seguinte ao fechamento do caixa anterior e nunca depois de agora);
   * sem venda do PDV na API, a hora atual.
   */
  function horaDeAbertura({ primeira, agora, piso = null }) {
    if (!horaValida(primeira)) return hhmmss(seg(agora));
    let s = seg(primeira);
    if (piso !== null && piso !== undefined && s < (piso + 1) * 60) s = (piso + 1) * 60;
    return hhmmss(Math.min(s, seg(agora)));
  }

  /** A hora a partir da qual pedir a primeira venda à API: o minuto seguinte ao fechamento do caixa anterior; vazio se não houve. */
  const apartirDe = (piso) => (piso === null || piso === undefined ? '' : hhmm(piso + 1));

  /**
   * A janela de horário de um caixa num dia, para a Vendas dos PDVs (Washington, 01/12/2026): o INÍCIO é a primeira venda do PDV, quando existe (a mesma regra da Abertura, mesmo que seja
   * antes do "abre" do horário); sem primeira venda, o "abre" do horário do caixa. O FIM é sempre o "fecha" do horário. Se a primeira venda cair depois do fim (o PDV não vendeu no turno),
   * vale o horário do caixa inteiro. Devolve { inicio, fim, daPrimeiraVenda } com horas "HH:MM".
   */
  function janelaDoTurno({ abre, fecha, primeira }) {
    if (horaValida(primeira)) {
      const inicio = hhmm(Math.floor(seg(primeira) / 60));
      if (inicio <= fecha) return { inicio, fim: fecha, daPrimeiraVenda: true };
    }
    return { inicio: abre, fim: fecha, daPrimeiraVenda: false };
  }

  return { horaValida, min, seg, hhmm, hhmmss, horaDeInstante, horaDeAbertura, apartirDe, janelaDoTurno };
}));
