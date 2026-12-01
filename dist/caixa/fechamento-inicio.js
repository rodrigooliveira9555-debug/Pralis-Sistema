/*
 * Caixa — Fechamento, etapa 1: "Início das vendas" (30/11/2026, Washington, P-66 item 1). Só leitura: o início das vendas é a primeira venda do PDV, lida da API na Abertura
 * (inicio-vendas.js); não há mais "Ajustar início" (a R-224, Marco 28/10/2026, saiu). Aqui ficam o resumo do período e o aviso de horário da folha (tolerância de 2 min).
 * Formulário linha por linha (padrão da Nova Transferência): o resumo do período é um grupo de linhas de leitura; as explicações ficam depois do quadro.
 * Dados FICTÍCIOS, em centavos, só em memória.
 */
(function () {
  'use strict';
  const U = window.CicluzComprasUI;
  const C = window.CicluzCaixa;
  const { el } = U;
  const Comum = window.CicluzCaixaFechamentoComum;

  const plural = (n, um, varios) => n + ' ' + (n === 1 ? um : varios);

  /** Resumo do período (somente leitura), dentro da seção da folha (etapa 1). */
  function bloco() {
    const a = C.estado.abertura;
    const t = C.estado.turno;
    const leituras = [
      ['Abertura' + (a.pelaPrimeiraVenda ? ' (primeira venda do PDV)' : ''), a.abertoEm + (a.pelaPrimeiraVenda && a.fontePrimeiraVenda === 'demo' ? ' (simulada)' : '')],
      ...(C.estado.fechamento && C.estado.fechamento.corte ? [['Corte das vendas', C.estado.fechamento.corte]] : []), // era do bloco do gerente, que saiu do topo
      ['Vendas deste caixa', String(t.vendas.length)],
      ['Vendas do PDV sem caixa', t.semCaixa.length ? String(t.semCaixa.length) : 'Nenhuma'],
    ];
    const notas = [U.nota('A abertura é a hora da primeira venda do PDV, lida da API de vendas (sem venda na API, a hora em que o caixa foi aberto). As vendas do PDV a partir dela entram neste caixa. Não há ajuste manual.')];
    if (t.semCaixa.length) notas.unshift(U.nota(plural(t.semCaixa.length, 'venda do PDV foi feita', 'vendas do PDV foram feitas') + ' antes da abertura deste caixa e ' + (t.semCaixa.length === 1 ? 'está sem caixa' : 'estão sem caixa') + '.'));
    return [C.grupo('Abertura e início das vendas', leituras.map(([t2, v]) => C.linhaLeitura(t2, v)), ...notas)];
  }

  /** Aviso de horário da folha (o "Período de" dela contra o início das vendas). */
  function avisoFolha(fo) {
    const c = C.compararFolha(fo.periodoDe);
    if (!c) return [];
    if (c.confere) return [U.situacao('Horário da folha confere com o início das vendas (' + c.periodo + ', tolerância de ' + C.TOLERANCIA_FOLHA_MIN + ' min)', 'positivo')];
    if (c.depois) return [el('p', 'caixa-alerta', 'A folha do CREARE começa às ' + c.periodo + ', depois do início das vendas (' + c.inicio + '). Confira se é a folha deste turno.')];
    return [el('p', 'caixa-alerta', 'A folha do CREARE começa às ' + c.periodo + ', antes do início das vendas (' + c.inicio + '). Confira se é a folha deste turno.')];
  }

  Comum.inicio = { bloco, avisoFolha };
})();
