/*
 * VND - API Cartões — os painéis do resultado: Resumo (números grandes), as barras (por maquininha, por forma de
 * pagamento e por bandeira), Contestações e Alertas. Mesmo desenho das Vendas dos PDVs (vendas-pdv.css): placas
 * tingidas da cor da origem e barras de 8 px que enchem da esquerda; tocar numa barra filtra (de novo, solta).
 */
(function () {
  'use strict';
  const U = window.CicluzComprasUI;
  const D = window.CicluzCartaoApiDados;
  const { el } = U;
  const { estado, moeda, numero } = D;
  const corpo = (...nos) => { const c = el('div', 'compras-corpo'); c.append(...nos.filter(Boolean)); return c; };
  const vendas = (n) => numero(n) + (n === 1 ? ' venda' : ' vendas');
  // Situação da disputa como a Stone manda; o que não estiver aqui aparece como veio.
  const SITUACAO_CONTESTACAO = { pending: 'Aguardando resposta', opened: 'Aberta', won: 'Ganha pela loja', lost: 'Perdida', accepted: 'Aceita', canceled: 'Cancelada', closed: 'Encerrada' };

  function numeroGrande(rotulo, valor, detalhe, tom) {
    const n = el('div', 'vendas-pdv-numero' + (tom ? ' tom-' + tom : ''));
    n.append(el('span', 'vendas-pdv-numero-rotulo', rotulo), el('strong', null, valor));
    if (detalhe) n.append(el('small', null, detalhe));
    return n;
  }

  /** Resumo do recorte. Taxas e líquido só aparecem quando a Stone devolve (hoje dependem da API de Conciliação). */
  function resumo(lista) {
    const t = D.totais(lista);
    const filtrado = estado.filtro.serie || D.filtrosEmUso() || estado.filtro.busca;
    const s = U.secao('Resumo' + (filtrado ? ' (filtrado)' : ''));
    const grade = el('div', 'vendas-pdv-numeros');
    grade.append(
      numeroGrande('Total aprovado', moeda(t.aprovado), vendas(t.aprovadas)),
      numeroGrande('Ticket médio', moeda(t.aprovadas ? Math.round(t.aprovado / t.aprovadas) : 0)),
      numeroGrande('Cancelamentos', numero(t.canceladas), t.valorCancelado ? moeda(t.valorCancelado) + ' fora do total' : '', t.canceladas ? 'negativo' : ''),
      numeroGrande('Recusadas', numero(t.recusadas), t.recusadas ? moeda(t.valorRecusado) + ' não cobrados' : ''),
      numeroGrande('Contestações', numero(t.contestadas), t.contestadas ? moeda(t.valorContestado) + ' em disputa' : '', t.contestadas ? 'negativo' : ''),
    );
    const financeiroOk = estado.dados && estado.dados.financeiro === 'ok';
    if (financeiroOk && t.comTaxa) {
      grade.append(
        numeroGrande('Taxas Stone', moeda(t.taxa), t.comTaxa < t.aprovadas ? 'de ' + vendas(t.comTaxa) + ' com taxa' : ''),
        numeroGrande('Líquido', moeda(t.liquido), 'o que cai na conta'),
      );
    }
    s.append(corpo(grade));
    if (!financeiroOk) {
      s.append(corpo(U.nota('Taxas, líquido e data de recebimento chegam pela API de Conciliação da Stone, no dia seguinte (D+1). Ela ainda não foi liberada para esta conta; até lá, estes números ficam no Portal Stone.')));
    }
    return s;
  }

  /** Barras: nome, valor, a parte do total e "N vendas". Tocar filtra (de novo, solta). */
  function barras(linhas, { marcado, aoTocar, vazio, detalhe }) {
    if (!linhas.length) return U.vazio(vazio);
    const total = linhas.reduce((t, l) => t + l.total, 0);
    const lista = el('ul', 'vendas-pdv-barras');
    linhas.forEach((l) => {
      const parte = total > 0 ? Math.max(0, Math.min(100, (l.total / total) * 100)) : 0;
      const b = el('button', 'vendas-pdv-barra' + (marcado === l.id ? ' marcada' : ''));
      b.type = 'button';
      b.setAttribute('aria-pressed', String(marcado === l.id));
      const cima = el('span', 'vendas-pdv-barra-topo');
      const linhaPequena = detalhe ? detalhe(l) : '';
      const nome = el('span', 'cartao-api-barra-nome');
      nome.append(el('b', null, l.nome));
      if (linhaPequena) nome.append(el('small', 'cartao-api-barra-serie', linhaPequena));
      cima.append(nome, el('span', 'vendas-pdv-barra-valor', moeda(l.total)));
      const trilho = el('span', 'vendas-pdv-trilho');
      const cheio = el('span', 'vendas-pdv-cheio');
      cheio.style.setProperty('--parte', (parte / 100).toFixed(4));
      trilho.append(cheio);
      b.append(cima, trilho, el('span', 'vendas-pdv-barra-rodape', vendas(l.quantidade) + ' · ' + parte.toFixed(1).replace('.', ',') + '%'));
      b.onclick = () => aoTocar(l.id);
      const item = el('li');
      item.append(b);
      lista.append(item);
    });
    return lista;
  }

  /** Por maquininha (só na aba Todas), por forma e por bandeira, sobre as vendas aprovadas do recorte. */
  function analise(aoMudar, aoEscolherMaquininha) {
    const f = estado.filtro;
    const alternar = (chave) => (id) => { f[chave] = f[chave] === id ? '' : id; estado.pagina = 1; aoMudar(); };
    const caixa = el('div', 'vendas-pdv-lado cartao-api-analise' + (f.serie ? ' sem-maquininha' : ''));
    if (!f.serie) {
      const s = U.secao('Por maquininha');
      s.append(corpo(barras(D.agrupar(D.filtradas({ ignorar: ['serie'] }), (v) => v.serie, (v) => v.maquininha), { aoTocar: aoEscolherMaquininha, vazio: 'Nenhuma venda aprovada neste filtro.', detalhe: (l) => l.id })));
      caixa.append(s);
    }
    const formas = U.secao('Por forma de pagamento');
    formas.append(corpo(barras(D.agrupar(D.filtradas({ ignorar: ['forma'] }), (v) => v.forma, (v) => D.nomeForma(v.forma)), { marcado: f.forma, aoTocar: alternar('forma'), vazio: 'Nenhuma venda aprovada neste filtro.' })));
    const bandeiras = U.secao('Por bandeira');
    bandeiras.append(corpo(barras(D.agrupar(D.filtradas({ ignorar: ['bandeira'] }), (v) => v.bandeira || 'Sem bandeira', (v) => v.bandeira || 'Sem bandeira'), { marcado: f.bandeira, aoTocar: alternar('bandeira'), vazio: 'Nenhuma venda aprovada neste filtro.' })));
    caixa.append(formas, bandeiras);
    return caixa;
  }

  /** Contestações (chargeback): motivo, situação da disputa e prazo. Só aparece quando há. */
  function contestacoes() {
    // Na aba de uma maquininha, só as contestações das vendas dela.
    const serieDaVenda = new Map(D.todas().map((v) => [v.id, v.serie]));
    const lista = (estado.dados ? estado.dados.contestacoes : []).filter((c) => !estado.filtro.serie || serieDaVenda.get(c.vendaId) === estado.filtro.serie);
    if (!lista.length) return null;
    const s = U.secao('Contestações (chargeback)', lista.length);
    s.append(U.tabela([
      ['Atualizada', (c) => D.dataCurta(c.atualizadaEm) + ' ' + D.hora(c.atualizadaEm).slice(0, 5), 'caixa-num'],
      ['Valor', (c) => moeda(c.valor), 'caixa-num'],
      ['Motivo', (c) => [c.codigoMotivo, c.motivo].filter(Boolean).join(' · ') || '—'],
      ['Situação', (c) => SITUACAO_CONTESTACAO[c.situacao] || c.situacao || '—'],
      ['Prazo para responder', (c) => (c.prazo ? D.dataLonga(c.prazo.slice(0, 10)) : '—'), 'caixa-num'],
    ], lista));
    return s;
  }

  /** Alertas do período (cancelamento alto ou tardio, muitos cancelamentos, fora do horário, recusa, chargeback). */
  function alertas() {
    const lista = (estado.dados ? estado.dados.alertas : []);
    if (!lista.length) return null;
    const s = U.secao('Alertas', lista.length);
    const ul = el('ul', 'cartao-api-alertas');
    lista.slice().reverse().forEach((a) => {
      const li = el('li');
      li.append(el('span', 'cartao-api-alerta-hora', D.dataCurta(a.criadoEm) + ' ' + D.hora(a.criadoEm).slice(0, 5)), el('span', null, a.mensagem));
      ul.append(li);
    });
    s.append(corpo(ul));
    return s;
  }

  window.CicluzCartaoApiPaineis = { resumo, analise, contestacoes, alertas };
})();
