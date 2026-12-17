/*
 * Mapa de produção (Saídas · Mercadorias → Lançamentos Produção). O Abastecimento é a tela nova /novo/abastecimento (P-97, entrega 6, parte 5).
 * Mapa [34:04]: as etapas das ordens do dia, vistas por horário (janela de demanda), por processo
 * (modelo "por etapa": uma pessoa faz a mesma etapa para todos), por setor (local da etapa) ou por
 * produto (modelo "por produto": uma pessoa faz a ordem de cima a baixo) [35:05]. Iniciar/concluir
 * registra a hora: "isso tudo vai ser cronometrado" [09:28].
 */
(function () {
  'use strict';
  const D = window.CicluzProducaoDominio;
  const S = window.CicluzProducaoDados;
  const SV = window.CicluzProducaoServico;
  const U = window.CicluzComprasUI;
  const CD = window.CicluzComprasDominio;
  const M = window.CicluzProducao;
  const { el, botao, campo, entrada, seletor } = U;
  const un = (produtoId) => { const p = S.produto(produtoId); return p && p.unidade ? p.unidade.toLowerCase() : 'un'; };
  const horaDe = (iso) => new Date(iso).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
  const nomeNivel = (n) => (n && window.CicluzFichaTecnica && window.CicluzFichaTecnica.NOMES_NIVEL[n]) || '';
  /**
   * Quem faz a etapa (Bloco E2): o nível mínimo e os cargos que podem fazer ("Profissional intermediário: Cozinheiro, Chef"); sem nenhum,
   * avisa. A ordem gravada antes do E2 mostra o cargo dela, como antes.
   */
  const quemFaz = (e) => [...new Set(e.recursos.map((r) => (Array.isArray(r.cargosAptos)
    ? (r.cargosAptos.length ? [nomeNivel(r.nivel), r.cargosAptos.map((c) => c.cargoNome).join(', ')].filter(Boolean).join(': ') : 'nenhum cargo do setor pode fazer' + (r.nivel ? ' (' + nomeNivel(r.nivel).toLowerCase() + ')' : ''))
    : [r.cargoKey || r.cargoNome ? S.nomeCargo(r.cargoKey, r.cargoNome) : '', nomeNivel(r.nivel)].filter(Boolean).join(' · '))).filter(Boolean))];

  /* =====================================================================
   * Mapa de produção
   * ===================================================================== */
  let telaM = null;
  const estado = { dia: '', visao: 'horario', concluidas: false, quem: null };
  // P-97, pergunta 9 (Zé, 17/12/2026): quem toca Iniciar ou Concluir fica como responsável da etapa (o relatório por profissional lê
  // daqui). Por padrão, a pessoa da conta logada; num iPad compartilhado, escolhe-se outra pessoa no alto do Mapa.
  const euId = () => (window.CicluzSessao && window.CicluzSessao.perfil ? window.CicluzSessao.perfil.usuarioId : '');

  function abrirMapa(dia) {
    if (!telaM) {
      telaM = U.criarTela({ id: 'producao-mapa', titulo: 'MER - Mapa de Produção', caminho: M.CAMINHO + 'MER - Mapa de Produção', icone: 'mapa', voltar: M.voltarProducao });
      U.topoDoCartao(telaM.view); // cabeçalho e cartão de cima no padrão de referência do Design System (13/12/2026)
      document.addEventListener('cicluz-producao-mudou', () => { if (telaM.view.classList.contains('show')) renderMapa(); });
    }
    estado.dia = typeof dia === 'string' ? dia : estado.dia || S.hojeIso();
    SV.lancarEstoque();
    // A reposição automática e o pedido do dia dos estoques de horário nascem no servidor (P-97, entrega 6, parte 4): abrir o Mapa relê.
    if (window.CicluzPedidosProducaoApi) window.CicluzPedidosProducaoApi.atualizar().catch(() => {});
    telaM.ativar();
    renderMapa();
  }

  function tarefasDoDia() {
    const ordens = S.producao.dados.ordens.filter((o) => o.dataEntrega === estado.dia && o.status !== 'cancelada');
    const tarefas = [];
    ordens.forEach((o) => o.etapas.forEach((e, k) => {
      tarefas.push({
        ordem: o, etapa: e, ordemId: o.id, anteriorFeita: k === 0 || Boolean(o.etapas[k - 1].fim),
        produto: S.nomeProduto(o.produtoId), quantidadeTexto: CD.numero(o.quantidade) + ' ' + un(o.produtoId),
        processo: e.processo, setor: e.localId ? S.nomeLocal(e.localId) : '', janela: o.janelaDe + '–' + o.janelaAte, janelaDe: o.janelaDe,
        cargo: quemFaz(e).join(' + '),
      });
    }));
    return tarefas;
  }

  function cartao(t) {
    const { ordem: o, etapa: e } = t;
    const box = el('article', 'producao-tarefa' + (e.fim ? ' feita' : e.inicio ? ' andando' : ''));
    const cab = el('div', 'producao-tarefa-cab');
    const tit = el('div');
    tit.append(el('b', null, t.produto + ' · ' + t.quantidadeTexto), el('small', null, e.numero + 'ª etapa · ' + S.nomeProcesso(e.processo) + (e.parte ? ' · ' + D.nomeDe(D.PARTES, e.parte) : '')));
    cab.append(tit, U.situacao(e.fim ? 'Concluída ' + horaDe(e.fim) : e.inicio ? 'Começou ' + horaDe(e.inicio) : t.anteriorFeita ? 'A fazer' : 'Aguarda a etapa anterior', e.fim ? 'positivo' : e.inicio ? 'info' : t.anteriorFeita ? 'atencao' : 'neutro'));
    const det = [];
    det.push('Ordem nº ' + o.numero + (o.origem === 'reposicao' ? (o.aprovadoPor === 'automatico' ? ' (reposição automática de estoque)' : ' (reposição de estoque)') : o.origem === 'massa_base' ? ' (massa base do pedido)' : ''), 'janela ' + t.janela, 'tempo ' + D.minutos(e.tempo) + ' (equipe ' + D.minutos(e.tempoEquipe) + ')');
    const bens = e.recursos.filter((r) => r.patrimonioId).map((r) => S.nomeBem(r.patrimonioId) + (r.lotes > 1 ? ' — ' + r.lotes + ' processos' : ''));
    if (bens.length) det.push([...new Set(bens)].join(', '));
    const niveis = quemFaz(e);
    if (niveis.length) det.push(niveis.join(', '));
    if (t.setor) det.push(t.setor);
    if (e.responsavelId) det.push((e.fim ? 'feita por ' : 'com ') + S.responsavel(e.responsavelId));
    const p = el('p', 'producao-tarefa-det', det.join(' · '));
    box.append(cab, p);
    if (e.instrucao) box.append(el('p', 'producao-tarefa-instrucao', e.instrucao));
    if (e.numero === o.etapas.length && o.pendenciasEstoque && o.pendenciasEstoque.length) box.append(el('p', 'producao-tarefa-pendencia', 'Baixa de estoque pendente — ' + o.pendenciasEstoque.join('; ') + '. Confira a unidade do ingrediente na ficha.'));
    if (e.ingredientes && e.ingredientes.length) {
      const d = el('details', 'producao-tarefa-ing');
      d.append(el('summary', null, 'Ingredientes (' + e.ingredientes.length + ')'));
      const ul = el('ul');
      e.ingredientes.forEach((x) => ul.append(el('li', null, S.nomeProduto(x.produtoId) + ' — ' + CD.numero(x.quantidade) + ' ' + String(x.unidade || '').toLowerCase())));
      d.append(ul);
      box.append(d);
    }
    const acoes = el('div', 'producao-tarefa-acoes');
    const marcar = (acao, msg) => { const r = SV.marcarEtapa(o.id, e.numero, acao, estado.quem || null); U.avisar(r.erro || msg); };
    // Etapa que espera a anterior não mostra ação: a etiqueta "Aguarda a etapa anterior" já explica.
    if (!e.fim && t.anteriorFeita) {
      if (!e.inicio) acoes.append(botao('Iniciar', () => marcar('iniciar', 'Etapa iniciada.')));
      acoes.append(botao('Concluir', () => marcar('concluir', 'Etapa concluída.'), 'btn'));
    } else if (e.fim) acoes.append(botao('Desfazer', () => marcar('desfazer', 'Etapa reaberta.')));
    box.append(acoes);
    return box;
  }

  function renderMapa() {
    const todas = tarefasDoDia();
    const topo = el('div', 'profiles-controls');
    const dia = entrada('date', estado.dia);
    dia.setAttribute('aria-label', 'Dia da entrega');
    dia.onchange = () => { estado.dia = dia.value || S.hojeIso(); renderMapa(); };
    const visao = U.chips(D.VISOES, estado.visao, (v) => { estado.visao = v; renderMapa(); });
    visao.setAttribute('aria-label', 'Ver o mapa');
    const conc = el('label', 'compras-interruptor');
    const concI = entrada('checkbox');
    concI.checked = estado.concluidas;
    concI.onchange = () => { estado.concluidas = concI.checked; renderMapa(); };
    conc.append(concI, el('span', null, 'Mostrar concluídas'));
    const campoDia = campo('Dia', dia);
    campoDia.classList.add('producao-campo-dia');
    const pessoas = S.RESPONSAVEIS;
    if (estado.quem === null) estado.quem = pessoas.some((x) => x.id === euId()) ? euId() : '';
    const quem = seletor(pessoas.map((x) => [x.id, x.nome]), estado.quem, 'Selecione');
    quem.onchange = () => { estado.quem = quem.value; };
    const campoQuem = campo('Quem está fazendo', quem);
    campoQuem.classList.add('producao-campo-dia');
    topo.append(campoDia, campoQuem, visao, conc);
    const ordensDia = new Set(todas.map((t) => t.ordemId));
    const falta = todas.filter((t) => !t.etapa.fim);
    const resumo = U.nota(ordensDia.size ? ordensDia.size + ' ordem(ns) · ' + falta.length + ' etapa(s) por fazer · tempo de equipe restante ' + D.minutos(falta.reduce((s, t) => s + (t.etapa.tempoEquipe || 0), 0)) : 'Nenhuma ordem de produção neste dia. As ordens nascem quando a loja envia um pedido.');
    const vis = estado.concluidas ? todas : todas.filter((t) => !t.etapa.fim);
    const corpo = [U.faixaDaLista(U.secao(''), { botoes: [topo] }), resumo]; // dia, visão e concluídas no cartão colado no cabeçalho (padrão de referência, 13/12/2026)
    // Cronograma estimado (P-71 F6): o que fazer, em que ordem e com quem; a etapa espera o equipamento ficar livre.
    const cron = SV.cronogramaDoDia(estado.dia);
    if (cron.linhas.length) {
      const det = el('details', 'producao-cronograma');
      det.append(el('summary', null, 'Cronograma estimado · tudo pronto por volta de ' + D.horaDosMinutos(cron.fimMin)));
      const ul = el('ul');
      cron.linhas.forEach((l) => ul.append(el('li', null, D.horaDosMinutos(l.inicioMin) + '–' + D.horaDosMinutos(l.fimMin) + ' · ordem nº ' + l.numero + ' · ' + S.nomeProduto(l.produtoId) + ' · ' + l.etapa + 'ª etapa, ' + S.nomeProcesso(l.processo) + (l.equipamentos.length ? ' · ' + l.equipamentos.map(S.nomeBem).join(', ') : '') + (l.cargos.length ? ' · ' + l.cargos.join(' ou ') : ''))));
      det.append(ul, U.nota('Etapas em sequência e um equipamento por vez; ' + (estado.dia === S.hojeIso() ? 'começando agora' : 'começando às 05:00') + '. A quantidade de pessoas por cargo ainda não entra na conta.'));
      corpo.push(det);
    }
    D.agrupar(vis, estado.visao, S.processos()).forEach((g) => {
      const sec = U.secao(g.titulo, g.tarefas.length);
      const grade = el('div', 'producao-mapa-grade');
      g.tarefas.sort((a, b) => (a.janela + String(a.ordem.numero).padStart(6, '0') + a.etapa.numero).localeCompare(b.janela + String(b.ordem.numero).padStart(6, '0') + b.etapa.numero)).forEach((t) => grade.append(cartao(t)));
      sec.append(grade);
      corpo.push(sec);
    });
    if (todas.length && !vis.length) corpo.push(U.vazio('Tudo concluído neste dia.', 'Os pedidos prontos estão em Abastecimento.'));
    telaM.body.replaceChildren(...corpo);
  }

  /* MER - Abastecimento: tela nova (React, /novo/abastecimento), com o estoque do Compras gravado pelo servidor (P-97, entrega 6, parte 5). */

  M.registrar('mapa', abrirMapa);
})();
