/*
 * Entradas › API › VND - API Cartões (Stone). Três cartões, uma tela: Padaria TNP, HORA Restaurante e Padaria Lisboa
 * (FONTES). Substitui o caminho "VND - API Transações de Cartão" (30/11/2026, Washington, P-66), que ainda não lia nada:
 * a fonte agora existe (painel Stone de cada negócio, que recebe o aviso da Stone na hora).
 * O S2 não guarda venda: pergunta à própria API (/api/cartoes?fonte=…), que lê o painel Stone com o token no servidor.
 * De cima para baixo, pouca coisa por vez:
 *   1. Abas das maquininhas (Todas · PDV 1 … · Retaguarda) e o Sincronizar.
 *   2. Filtros (filtros.js): período e busca à vista; forma, bandeira e situação em "Mais filtros".
 *   3. Resumo (paineis.js): aprovado, ticket médio, cancelamentos, recusadas, contestações; taxas quando a Stone liberar.
 *   4. Por maquininha, por forma de pagamento e por bandeira (tocar filtra).
 *   5. Contestações e Alertas, quando há.
 *   6. Vendas: a tabela, com Detalhes (detalhe.js) e Exportar CSV.
 * Sozinha, a tela lê de novo a cada minuto enquanto está à vista.
 */
(function () {
  'use strict';
  const U = window.CicluzComprasUI;
  const D = window.CicluzCartaoApiDados;
  const P = window.CicluzCartaoApiPaineis;
  const FILTROS = window.CicluzCartaoApiFiltros;
  if (!U || !D || !P || !FILTROS) return;
  const { el, botao } = U;
  const { estado, moeda, numero } = D;
  const COR = '#eab308';
  const COR_TEXTO = '#785600';
  const INTERVALO_AO_VIVO = 60_000;
  U.ICONES.cartaoApi = '<rect x="3" y="6" width="18" height="12" rx="2"/><path d="M3 10h18M7 15h4"/>';
  const ICONE_SINCRONIZAR = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 11a8 8 0 0 0-14.3-4.9L4 8M4 4v4h4M4 13a8 8 0 0 0 14.3 4.9L20 16M20 20v-4h-4"/></svg>';
  const FONTES = {
    tnp: { titulo: 'VND - API Cartões TNP / Stone', descricao: 'Vendas das maquininhas Stone da Padaria TNP, ao vivo, por PDV', idTela: 'cartao-api-tnp-view' },
    hora: { titulo: 'VND - API Cartões HORA / Stone', descricao: 'Vendas das maquininhas Stone do HORA Restaurante, ao vivo', idTela: 'cartao-api-hora-view' },
    lisboa: { titulo: 'VND - API Cartões LI / Stone', descricao: 'Vendas das maquininhas Stone da Padaria Lisboa, ao vivo', idTela: 'cartao-api-lisboa-view' },
  };
  const telas = {};
  let tela = null;
  let partes = null;
  let relogio = null;
  const corpo = (...nos) => { const c = el('div', 'compras-corpo'); c.append(...nos.filter(Boolean)); return c; };

  /* ---------- Topo: abas das maquininhas e Sincronizar ---------- */

  function topo() {
    const barra = el('div', 'vendas-pdv-topo');
    const abas = el('div', 'vendas-pdv-abas');
    abas.setAttribute('role', 'tablist');
    abas.setAttribute('aria-label', 'Maquininha');
    [{ serie: '', nome: 'Todas' }, ...D.maquininhas()].forEach((m) => {
      const marcada = estado.filtro.serie === m.serie;
      // Nome da maquininha e, embaixo, a série em letra pequena ("Todas" não tem série).
      const b = el('button', 'vendas-pdv-aba' + (marcada ? ' ativa' : ''));
      b.append(el('span', 'cartao-api-aba-nome', m.nome));
      if (m.serie) b.append(el('small', 'cartao-api-aba-serie', m.serie));
      b.type = 'button';
      b.title = m.serie ? 'Série ' + m.serie : 'Todas as maquininhas';
      b.setAttribute('aria-label', m.serie ? m.nome + ', série ' + m.serie : 'Todas as maquininhas');
      b.setAttribute('role', 'tab');
      b.setAttribute('aria-selected', String(marcada));
      b.tabIndex = marcada ? 0 : -1;
      b.onclick = () => escolherMaquininha(m.serie);
      abas.append(b);
    });
    abas.addEventListener('keydown', (e) => {
      if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
      const bs = [...abas.children];
      const i = bs.indexOf(document.activeElement);
      bs[(i + (e.key === 'ArrowRight' ? 1 : -1) + bs.length) % bs.length].click();
      requestAnimationFrame(() => { const nova = document.querySelector('#' + FONTES[estado.fonte].idTela + ' .vendas-pdv-aba.ativa'); if (nova) nova.focus(); });
    });
    const lado = el('div', 'vendas-pdv-sincronia');
    const quando = el('span', 'vendas-pdv-vivo-texto');
    quando.setAttribute('aria-live', 'polite');
    const sinc = el('button', 'btn vendas-pdv-sincronizar');
    sinc.type = 'button';
    sinc.innerHTML = ICONE_SINCRONIZAR + '<span>Sincronizar</span>';
    sinc.title = 'Ler agora as vendas do painel Stone';
    sinc.onclick = () => consultar();
    lado.append(quando, sinc);
    barra.append(abas, lado);
    return { barra, quando, sinc };
  }

  function pintarSincronia() {
    if (!partes) return;
    const { quando, sinc } = partes.topo;
    quando.textContent = estado.carregando ? 'Sincronizando…' : estado.atualizadoEm ? 'Atualizado às ' + D.hora(estado.atualizadoEm.toISOString()) : '';
    sinc.disabled = estado.carregando;
    sinc.classList.toggle('girando', estado.carregando);
  }

  /** A aba é o único lugar onde se escolhe a maquininha (a barra "Por maquininha" leva até ela). */
  function escolherMaquininha(serie) {
    if (estado.filtro.serie === serie) return;
    estado.filtro.serie = serie;
    estado.pagina = 1;
    const novas = topo();
    partes.topo.barra.replaceWith(novas.barra);
    partes.topo = novas;
    desenharResultados();
  }

  /* ---------- Vendas (tabela) ---------- */

  function tabelaVendas(lista) {
    const ordenadas = lista.slice().sort((a, b) => b.pagoEm.localeCompare(a.pagoEm));
    const exportar = botao('Exportar CSV', () => D.baixarCsv(ordenadas), 'btn secondary');
    exportar.disabled = !ordenadas.length;
    const s = U.secao('Vendas', ordenadas.length, exportar);
    const umDia = estado.desde === estado.ate;
    const situacao = (v) => {
      const parcial = v.situacao === 'aprovada' && v.valorCancelado > 0;
      const [t, tom] = parcial ? ['Cancelada em parte', 'atencao'] : D.SITUACOES[v.situacao];
      const c = el('span', 'vendas-pdv-situacao');
      const b = botao('Detalhes', () => window.CicluzCartaoApiDetalhe.abrir(v, { cor: COR, corTexto: COR_TEXTO }), 'btn secondary vendas-pdv-detalhes');
      b.setAttribute('aria-label', 'Detalhes da venda das ' + D.hora(v.pagoEm));
      c.append(U.situacao(t, tom), b);
      return c;
    };
    const colunas = [
      ['Hora', (v) => (umDia ? '' : D.dataCurta(v.pagoEm) + ' ') + D.hora(v.pagoEm), 'caixa-num vendas-pdv-hora'],
      ...(estado.filtro.serie ? [] : [['Maquininha', (v) => v.maquininha]]),
      ['Pagamento', (v) => D.formaComParcelas(v)],
      ['Bandeira', (v) => v.bandeira || '—'],
      ['Valor', (v) => moeda(v.valor), 'caixa-num'],
      ['NSU', (v) => v.nsu || '—', 'caixa-num cartao-api-nsu'],
      ['Situação', situacao],
    ];
    const paginas = Math.max(1, Math.ceil(ordenadas.length / estado.porPagina));
    estado.pagina = Math.min(estado.pagina, paginas);
    const inicio = (estado.pagina - 1) * estado.porPagina;
    s.append(U.tabela(colunas, ordenadas.slice(inicio, inicio + estado.porPagina), { vazioTexto: 'Nenhuma venda neste filtro.' }));
    if (ordenadas.length > estado.porPagina) {
      const ant = botao('‹ Anterior', () => { estado.pagina -= 1; desenharResultados(); }, 'btn secondary');
      const prox = botao('Próxima ›', () => { estado.pagina += 1; desenharResultados(); }, 'btn secondary');
      ant.disabled = estado.pagina <= 1; prox.disabled = estado.pagina >= paginas;
      const pag = el('div', 'vendas-pdv-paginacao');
      pag.append(ant, el('span', null, numero(inicio + 1) + '–' + numero(Math.min(ordenadas.length, inicio + estado.porPagina)) + ' de ' + numero(ordenadas.length)), prox);
      s.append(pag);
    }
    return s;
  }

  /* ---------- Desenho e leitura ---------- */

  function desenharResultados() {
    if (!partes) return;
    pintarSincronia();
    const erro = estado.erro ? [corpo(el('p', 'profiles-error', estado.erro), botao('Tentar de novo', () => consultar(), 'btn secondary'))] : [];
    erro.forEach((e) => e.setAttribute('role', 'alert'));
    partes.erro.replaceChildren(...erro);
    if (!estado.dados) { partes.resultados.replaceChildren(U.vazio(estado.carregando ? 'Carregando…' : 'Sem dados ainda.')); return; }
    const lista = D.filtradas();
    partes.resultados.replaceChildren(...[
      P.resumo(lista),
      P.analise(desenharResultados, escolherMaquininha),
      P.contestacoes(),
      P.alertas(),
      tabelaVendas(lista),
    ].filter(Boolean));
    partes.resultados.setAttribute('aria-busy', String(estado.carregando));
  }

  /** Lê de novo do painel. Com remontar, refaz abas e filtros (o período mudou: maquininhas e opções podem mudar). */
  async function consultar({ remontar = false } = {}) {
    if (estado.carregando) return;
    const fonte = estado.fonte;
    const pedido = D.consultar();
    pintarSincronia();
    if (partes) partes.resultados.setAttribute('aria-busy', 'true');
    await pedido;
    if (estado.fonte !== fonte) return;
    if (remontar) montar(); else desenharResultados();
  }

  function programar() {
    clearInterval(relogio);
    relogio = setInterval(() => {
      const aVista = tela && tela.view.classList.contains('show') && document.visibilityState === 'visible';
      if (!aVista) { clearInterval(relogio); relogio = null; return; }
      consultar();
    }, INTERVALO_AO_VIVO);
  }

  function montar() {
    partes = { topo: topo(), erro: el('div'), resultados: el('div', 'vendas-pdv-resultados') };
    const filtros = FILTROS.montar({
      aoMudarPeriodo: () => { estado.pagina = 1; consultar({ remontar: true }); },
      aoFiltrar: desenharResultados,
      aoLimpar: montar,
    });
    tela.body.replaceChildren(partes.topo.barra, filtros, partes.erro, partes.resultados);
    desenharResultados();
  }

  /* ---------- Abrir ---------- */

  async function abrir(fonte) {
    const f = FONTES[fonte];
    if (!telas[fonte]) {
      telas[fonte] = U.criarTela({
        id: f.idTela, titulo: f.titulo, caminho: 'Entradas · Vendas / Faturamento / API / ' + f.titulo,
        icone: 'cartaoApi', voltar: () => openSection(sections[0][0], 'API', 'tree', COR), cor: COR, corTexto: COR_TEXTO, classe: 'vendas-pdv-view cartao-api-view',
      });
    }
    D.trocarFonte(fonte);
    tela = telas[fonte];
    tela.ativar();
    partes = null;
    tela.body.replaceChildren(U.vazio('Carregando…'));
    try {
      if (estado.configurado[fonte] === undefined) await D.situacao();
    } catch (erro) {
      tela.body.replaceChildren(U.vazio('Não foi possível abrir as vendas de cartão', D.mensagemErro(erro)), botao('Tentar de novo', () => { delete estado.configurado[fonte]; abrir(fonte); }, 'btn secondary'));
      return;
    }
    if (!estado.configurado[fonte]) {
      tela.body.replaceChildren(U.vazio('A leitura dos cartões ainda não foi ligada', 'O S2 lê as vendas do painel Stone deste negócio. Falta configurar a ligação (endereço, token e empresa) no servidor.'));
      return;
    }
    await D.consultar();
    if (estado.fonte !== fonte) return;
    montar();
    programar();
  }

  window.CicluzCartaoApi = {
    cards: () => Object.entries(FONTES).map(([fonte, f]) => [f.titulo, f.descricao, 'cartao-api:' + fonte]),
    abrir: (id) => { if (FONTES[id]) abrir(id); },
  };
})();
