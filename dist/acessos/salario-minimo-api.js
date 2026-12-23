/*
 * Salário Mínimo Vigente — porta do site antigo para o servidor (migração para React, 22/12/2026). A tela é React (/novo/salario-minimo);
 * a lista continua no documento do Compras (cicluz-compras-v1 › salariosMinimos), gravada pelo servidor. O contrato do site antigo
 * (etapa Contrato do cliente, em React) pergunta aqui o valor vigente e o alerta, calculados pelas regras únicas (salario-minimo-dominio.js, gerado de
 * servidor/shared/src/salario-minimo.ts), sobre o que o servidor devolve; sem resposta ainda, usa a cópia do documento neste aparelho.
 * "Cadastrar salário mínimo" abre a tela nova noutra aba, já no valor novo; quando a pessoa volta para esta aba, o valor é lido de novo.
 */
(function () {
  'use strict';
  const R = window.CicluzSalarioMinimoDominio; const S = window.CicluzComprasDados; const U = window.CicluzComprasUI;
  if (!R) return;
  let doServidor = null; // a última resposta de /api/salario-minimo
  const ouvintes = new Set();
  const lista = () => (doServidor ? doServidor.itens : (S && S.dados && Array.isArray(S.dados.salariosMinimos) ? S.dados.salariosMinimos : []));
  const hoje = () => R.hojeNoNegocio(new Date());
  async function atualizar() {
    try {
      const r = await fetch('/api/salario-minimo', { credentials: 'same-origin' });
      if (!r.ok) return null;
      doServidor = (await r.json()).data || null;
      ouvintes.forEach((f) => { try { f(); } catch (e) { console.warn('Salário mínimo: aviso a quem ouve falhou', e); } });
      return doServidor;
    } catch (e) { return null; }
  }
  function cadastrar() {
    if (U && U.abrirFora) U.abrirFora('/novo/salario-minimo?novo=1'); else window.open('/novo/salario-minimo?novo=1', '_blank', 'noopener');
  }
  /** aoMudar(): chamada quando chega o valor novo do servidor (o contrato recalcula). Devolve a função que para de ouvir. */
  function ouvir(aoMudar) { ouvintes.add(aoMudar); return () => ouvintes.delete(aoMudar); }
  window.addEventListener('focus', () => { if (ouvintes.size) void atualizar(); });
  window.CicluzSalarioMinimo = {
    vigente: () => R.vigente(lista(), hoje()),
    alerta: () => R.alerta(lista(), hoje()),
    valorDoPercentual: R.valorDoPercentual, percentualDoValor: R.percentualDoValor,
    atualizar, cadastrar, ouvir,
  };
})();
