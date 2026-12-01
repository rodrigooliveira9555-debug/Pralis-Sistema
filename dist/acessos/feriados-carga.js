/*
 * Feriados de 2026 a 2030 — Brasil, Minas Gerais, Zona da Mata, Juiz de Fora (01/12/2026, pedido do Washington).
 * Regras puras e dados da carga inicial; testado em tests/feriados-dominio.cjs (as datas móveis são conferidas pelo cálculo da Páscoa).
 * O cadastro tem só data e nome (Configurações › Empresa › Feriados): a abrangência abaixo é só para quem confere a lista, não é gravada.
 * Fontes conferidas em 01/12/2026:
 *  - Nacionais: Lei 662/1949 (Confraternização, Dia do Trabalhador, Natal…), Lei 10.607/2002 (Finados, Proclamação), Lei 6.802/1980 (12/10),
 *    Lei 14.759/2023 (20/11, Consciência Negra, nacional desde 2023); Sexta-feira da Paixão pela Lei 9.093/1995, art. 2º, e prática nacional.
 *  - Municipais de Juiz de Fora: Corpus Christi e Santo Antônio (13/06), Lei municipal 8.733/1995 (calendário de feriados locais do TRT-3).
 *  - Fora da carga (conferido): 31/05 (aniversário da cidade), 16/07 (Dia de Minas: data cívica, não feriado nem ponto facultativo estadual),
 *    15/08 e Domingo de Páscoa não são feriados cadastrados; Carnaval, Dia do Servidor, vésperas de Natal e Ano-Novo são ponto facultativo (decreto de cada ano).
 * Datas de 2027 a 2030 são projeções das regras vigentes: valem até uma lei ou decreto novo dizer outra coisa.
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.CicluzFeriadosCarga = api;
}(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const ANOS = [2026, 2027, 2028, 2029, 2030];
  /** [nome, abrangência, datas "DD/MM" de 2026 a 2030]. */
  const TABELA = [
    ['Confraternização Universal', 'Nacional', ['01/01', '01/01', '01/01', '01/01', '01/01']],
    ['Sexta-feira Santa', 'Religioso', ['03/04', '26/03', '14/04', '30/03', '19/04']],
    ['Tiradentes', 'Nacional', ['21/04', '21/04', '21/04', '21/04', '21/04']],
    ['Dia do Trabalhador', 'Nacional', ['01/05', '01/05', '01/05', '01/05', '01/05']],
    ['Corpus Christi', 'Municipal', ['04/06', '27/05', '15/06', '31/05', '20/06']],
    ['Santo Antônio', 'Municipal', ['13/06', '13/06', '13/06', '13/06', '13/06']],
    ['Independência do Brasil', 'Nacional', ['07/09', '07/09', '07/09', '07/09', '07/09']],
    ['Nossa Senhora Aparecida', 'Nacional', ['12/10', '12/10', '12/10', '12/10', '12/10']],
    ['Finados', 'Nacional', ['02/11', '02/11', '02/11', '02/11', '02/11']],
    ['Proclamação da República', 'Nacional', ['15/11', '15/11', '15/11', '15/11', '15/11']],
    ['Dia Nacional de Zumbi e da Consciência Negra', 'Nacional', ['20/11', '20/11', '20/11', '20/11', '20/11']],
    ['Natal', 'Nacional', ['25/12', '25/12', '25/12', '25/12', '25/12']],
  ];

  /** Os registros da carga, em ordem cronológica: { date: 'AAAA-MM-DD', name }. Sem fuso: a data é montada em texto. */
  const LOTE = TABELA.flatMap(([name, , datas]) => datas.map((dm, i) => ({ date: ANOS[i] + '-' + dm.slice(3, 5) + '-' + dm.slice(0, 2), name })))
    .sort((a, b) => a.date.localeCompare(b.date));

  /** Domingo de Páscoa (calendário gregoriano, algoritmo de Meeus/Jones/Butcher) como { mes (1-12), dia }. Só para conferir as datas móveis. */
  function pascoa(ano) {
    const a = ano % 19; const b = Math.floor(ano / 100); const c = ano % 100;
    const d = Math.floor(b / 4); const e = b % 4; const f = Math.floor((b + 8) / 25); const g = Math.floor((b - f + 1) / 3);
    const h = (19 * a + b - d - g + 15) % 30; const i = Math.floor(c / 4); const k = c % 4;
    const l = (32 + 2 * e + 2 * i - h - k) % 7; const m = Math.floor((a + 11 * h + 22 * l) / 451);
    const mes = Math.floor((h + l - 7 * m + 114) / 31); const dia = ((h + l - 7 * m + 114) % 31) + 1;
    return { mes, dia };
  }
  /** 'AAAA-MM-DD' da Páscoa somada de "dias" (negativo volta). Conta em UTC para o horário de verão não mexer no dia. */
  function aPartirDaPascoa(ano, dias) {
    const p = pascoa(ano); const t = new Date(Date.UTC(ano, p.mes - 1, p.dia + dias));
    return t.getUTCFullYear() + '-' + String(t.getUTCMonth() + 1).padStart(2, '0') + '-' + String(t.getUTCDate()).padStart(2, '0');
  }

  /**
   * O que falta cadastrar: itens da carga cuja DATA não tem nenhum registro (ativo ou cancelado). Cancelado conta: quem cancelou um feriado não o vê voltar;
   * quem já cadastrou a data com outro nome também não é sobrescrito. Rodar de novo devolve lista vazia.
   */
  function faltantes(existentes, lote) {
    const tem = new Set((Array.isArray(existentes) ? existentes : []).filter(Boolean).map((h) => h.date));
    const vistos = new Set();
    return (lote || LOTE).filter((x) => { if (tem.has(x.date) || vistos.has(x.date)) return false; vistos.add(x.date); return true; });
  }

  return { ANOS, TABELA, LOTE, pascoa, aPartirDaPascoa, faltantes };
}));
