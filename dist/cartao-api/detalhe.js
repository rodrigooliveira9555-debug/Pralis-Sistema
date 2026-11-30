/*
 * VND - API Cartões — o popup de Detalhes de uma venda (o mesmo popup de consulta das Vendas dos PDVs). Em cima o
 * essencial (valor, situação, maquininha e hora); embaixo o cartão, os códigos da Stone e o dinheiro (taxa, líquido e
 * quando cai, quando a Stone devolve). Nenhum dado de cartão além da bandeira e do tipo: o painel não guarda número.
 */
(function () {
  'use strict';
  const U = window.CicluzComprasUI;
  const D = window.CicluzCartaoApiDados;
  const { el } = U;
  const { moeda } = D;

  function abrir(v, { cor, corTexto }) {
    const parcial = v.situacao === 'aprovada' && v.valorCancelado > 0;
    const [st, tom] = parcial ? ['Cancelada em parte', 'atencao'] : D.SITUACOES[v.situacao];
    const bloco = (titulo, ...nos) => { const b = el('section', 'vendas-pdv-detalhe-bloco'); b.append(el('h3', null, titulo), ...nos); return b; };
    const linhas = (pares) => {
      const dl = el('dl', 'vendas-pdv-detalhe-linhas');
      pares.filter(([, valor]) => valor !== null && valor !== undefined && valor !== '').forEach(([t, valor, forte]) => {
        const d = el('div', forte ? 'forte' : null);
        d.append(el('dt', null, t), el('dd', null, String(valor)));
        dl.append(d);
      });
      return dl;
    };
    window.CicluzVendasPdvPopup.abrir({
      titulo: 'Detalhes da venda',
      subtitulo: D.dataLonga(D.diaDe(v.pagoEm)) + ' às ' + D.hora(v.pagoEm),
      cor, corTexto,
      montar(form) {
        const topo = el('div', 'vendas-pdv-detalhe-topo');
        const valor = el('div');
        valor.append(el('span', 'vendas-pdv-numero-rotulo', 'Valor'), el('strong', null, moeda(v.valor)));
        topo.append(valor, U.situacao(st, tom));
        const quem = el('p', 'vendas-pdv-detalhe-quem', [v.maquininha, v.serie && v.serie !== v.maquininha ? 'série ' + v.serie : ''].filter(Boolean).join(' · '));
        form.append(
          topo,
          quem,
          bloco('Pagamento', linhas([
            ['Forma', D.formaComParcelas(v)],
            ['Bandeira', v.bandeira],
            ['Tipo do cartão', D.nomeTipoCartao(v.tipoCartao)],
            ['Leitura', D.nomeLeitura(v.leitura)],
          ])),
          bloco('Códigos da Stone', linhas([
            ['NSU', v.nsu],
            ['Autorização', v.autorizacao],
            ['Cobrança', v.id],
          ])),
        );
        if (v.taxa !== null) {
          form.append(bloco('Dinheiro', linhas([
            ['Taxa Stone', moeda(v.taxa)],
            ['Líquido', moeda(v.liquido), true],
            ['Cai em', v.caiEm.map(D.dataLonga).join(', ')],
          ])));
        } else {
          form.append(bloco('Dinheiro', U.nota('Taxa, líquido e data em que o dinheiro cai chegam pela API de Conciliação da Stone (D+1), ainda não liberada.')));
        }
        if (parcial) form.append(bloco('Cancelamento parcial', linhas([['Voltou ao cliente', moeda(v.valorCancelado)], ['Ficou', moeda(v.valor - v.valorCancelado), true]])));
        if (v.situacao === 'cancelada' || v.situacao === 'contestada') {
          form.append(bloco(v.situacao === 'contestada' ? 'Contestação' : 'Cancelamento', linhas([
            [v.situacao === 'contestada' ? 'Contestada em' : 'Cancelada em', v.estornadoEm ? D.dataLonga(D.diaDe(v.estornadoEm)) + ' às ' + D.hora(v.estornadoEm) : 'Data não informada'],
          ])));
        }
        if (v.situacao === 'recusada') form.append(bloco('Recusa', U.nota(v.motivoRecusa || 'A Stone não informou o motivo.')));
      },
    });
  }

  window.CicluzCartaoApiDetalhe = { abrir };
})();
