/*
 * VND - API Cartões — o quadro de Filtros. À vista: o período (atalhos e as duas datas no calendário) e a busca
 * (NSU, autorização ou valor). Em "Mais filtros": forma de pagamento, bandeira e situação, com a quantidade de cada uma
 * no período. A maquininha não está aqui: é escolhida nas abas do topo (um caminho só). Mudar o período busca de novo;
 * o resto só refaz a tela. Montado uma vez por abertura, para não perder o foco nem o painel aberto.
 */
(function () {
  'use strict';
  const U = window.CicluzComprasUI;
  const D = window.CicluzCartaoApiDados;
  const { el, botao, campo, entrada, seletor } = U;
  const { estado } = D;
  let maisAberto = false;

  function montar({ aoMudarPeriodo, aoFiltrar, aoLimpar }) {
    const f = estado.filtro;
    const s = U.secao('Filtros');

    /* Período: atalhos + as duas datas (máximo de 31 dias). */
    const ini = U.campoData({ valor: estado.desde, rotulo: 'Data inicial' });
    const fim = U.campoData({ valor: estado.ate, rotulo: 'Data final' });
    const hoje = D.hojeIso();
    const inicioMes = hoje.slice(0, 8) + '01';
    const fimMesPassado = D.somarDias(inicioMes, -1);
    const faixas = {
      hoje: [hoje, hoje], ontem: [D.somarDias(hoje, -1), D.somarDias(hoje, -1)], 7: [D.somarDias(hoje, -6), hoje],
      mes: [inicioMes, hoje], passado: [fimMesPassado.slice(0, 8) + '01', fimMesPassado], 31: [D.somarDias(hoje, -30), hoje],
    };
    const chipDe = () => Object.keys(faixas).find((k) => faixas[k][0] === estado.desde && faixas[k][1] === estado.ate) || '';
    const periodo = U.chips([['hoje', 'Hoje'], ['ontem', 'Ontem'], ['7', '7 dias'], ['mes', 'Este mês'], ['passado', 'Mês passado'], ['31', '31 dias']], chipDe(), (v) => {
      [estado.desde, estado.ate] = faixas[v];
      ini.definir(estado.desde); fim.definir(estado.ate);
      aviso.hidden = true;
      aoMudarPeriodo();
    });
    const aviso = el('p', 'profiles-error vendas-pdv-aviso');
    aviso.setAttribute('role', 'alert');
    aviso.hidden = true;
    const dias = (a, b) => (Date.parse(b + 'T00:00:00Z') - Date.parse(a + 'T00:00:00Z')) / 86_400_000;
    const mudarDatas = () => {
      const [a, b] = [ini.valor(), fim.valor()];
      if (!a || !b) return;
      const erro = a > b ? 'A data inicial está depois da final.' : dias(a, b) > 30 ? 'O período vai até 31 dias.' : '';
      aviso.textContent = erro; aviso.hidden = !erro;
      if (erro) return;
      estado.desde = a; estado.ate = b;
      periodo.atualizar(chipDe());
      aoMudarPeriodo();
    };
    [ini.input, fim.input].forEach((i) => i.addEventListener('change', mudarDatas));

    /* Busca: NSU, autorização, valor ou bandeira (espera o fim da digitação). */
    const busca = entrada('search', f.busca, { placeholder: 'NSU, autorização ou valor' });
    busca.setAttribute('aria-label', 'Buscar venda');
    let espera = null;
    busca.oninput = () => { clearTimeout(espera); espera = setTimeout(() => { f.busca = busca.value; estado.pagina = 1; aoFiltrar(); }, 300); };

    /* Mais filtros: só as opções que existem no período, com a quantidade de cada uma. */
    const o = D.opcoes();
    const comQuantos = (lista) => lista.map((x) => [x.id, x.nome + ' (' + D.numero(x.quantidade) + ')']);
    const forma = seletor(comQuantos(o.formas), f.forma, 'Todas');
    const bandeira = seletor(comQuantos(o.bandeiras), f.bandeira, 'Todas');
    const situacao = seletor(comQuantos(o.situacoes), f.situacao, 'Todas');
    forma.onchange = () => { f.forma = forma.value; estado.pagina = 1; rotular(); aoFiltrar(); };
    bandeira.onchange = () => { f.bandeira = bandeira.value; estado.pagina = 1; rotular(); aoFiltrar(); };
    situacao.onchange = () => { f.situacao = situacao.value; estado.pagina = 1; rotular(); aoFiltrar(); };
    const extras = el('div', 'vendas-pdv-mais');
    extras.id = 'cartao-api-mais-filtros-' + estado.fonte;
    extras.hidden = !maisAberto;
    const campos = el('div', 'vendas-pdv-campos');
    campos.append(campo('Forma de pagamento', forma), campo('Bandeira', bandeira), campo('Situação', situacao));
    extras.append(campos);
    const mais = botao('', () => { maisAberto = !maisAberto; extras.hidden = !maisAberto; rotular(); }, 'btn secondary vendas-pdv-mais-botao');
    mais.setAttribute('aria-controls', extras.id);
    const rotular = () => { const n = D.filtrosEmUso(); mais.textContent = (maisAberto ? 'Menos filtros' : 'Mais filtros') + (n ? ' (' + n + ')' : ''); mais.setAttribute('aria-expanded', String(maisAberto)); };
    rotular();
    const limpar = botao('Limpar filtros', () => { D.reiniciarFiltro(); aoLimpar(); }, 'btn ghost');

    const linha = el('div', 'cartao-api-periodo');
    linha.append(periodo, campo('Início', ini.caixa), campo('Fim', fim.caixa));
    const acoes = el('div', 'cartao-api-acoes');
    acoes.append(campo('Buscar', busca), mais, limpar);
    const c = el('div', 'compras-corpo');
    c.append(linha, aviso, acoes, extras);
    s.append(c, ini.painel, fim.painel);
    return s;
  }

  window.CicluzCartaoApiFiltros = { montar };
})();
