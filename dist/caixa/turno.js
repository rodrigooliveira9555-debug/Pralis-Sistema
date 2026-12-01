/*
 * Caixa — Turno (casca). Caixa já aberto, antes do fechamento. Fluxo do Caixa do sistema principal
 * (CaixaResumoPage, CaixaResumoOperacao, CaixaRecebimentosSemLacre, CaixaIndisponibilidadeDialog,
 * CaixaSangriasDialog, CaixaVendasDoTurnoDialog, CaixaVendasCanceladasDialog, CaixaInicioFechamentoDialog).
 * Tudo vem do estado único (CicluzCaixa.estado), em centavos, fictício e só em memória.
 *
 * Adaptação da casca: no principal o formulário de sangria nasce em Transferências, fora do Caixa.
 * Aqui o botão "Nova sangria" abre esse formulário dentro do próprio módulo.
 * Contagem cega (R-232): o operador não vê o saldo; a sangria acima do disponível só diz "acima do
 * disponível no caixa", sem número.
 *
 * Formulário linha por linha (padrão da Nova Transferência, 27/11/2026): a janela
 * "PDV desligado" lista os motivos como linhas com chave Sim/Não (o "Outro" abre a linha de descrição dentro do quadro). Os cartões de
 * resumo, as listas e os botões de ação ficam como estão (não são formulário).
 */
(function () {
  'use strict';
  const U = window.CicluzComprasUI;
  const C = window.CicluzCaixa;
  const { el, botao, entrada, seletor } = U;
  const { moeda, centavos } = C;

  const Dlg = window.CicluzCaixaTurnoDialogos;
  const MOTIVOS = [
    'Falta de energia na loja', 'Oscilação ou pane elétrica', 'Internet caiu', 'Esbarrão em fio / cabo desconectado',
    'Computador travou, tive que reiniciar', 'Limpeza ou manutenção na loja', 'Atualização do sistema (Windows)', 'Outro',
  ];
  const MOTIVO_TRAVA = 'há dinheiro sem lacre aguardando sua confirmação em Recebimentos pendentes.';

  let tela = null;
  let conteudo = null;
  Dlg.aoMudar(() => atualizar());

  function abrir() {
    if (!tela) tela = C.criarTela({ id: 'caixa-turno', titulo: 'VND - Turno do Caixa', caminho: C.caminhoDoGrupo() + ' / Turno do Caixa', voltar: C.voltarVendas });
    tela.ativar();
    montar();
  }

  function montar() {
    // A faixa (aviso + "Ver como") fica fora do que é redesenhado, para o foco não se perder ao trocar de visão.
    conteudo = el('div', 'caixa-corpo');
    tela.body.replaceChildren(
      C.faixaDemo('Demonstração: dados fictícios, nada é gravado. O operador não vê o saldo esperado até o fechamento.', atualizar, ['operador', 'gerente']),
      conteudo
    );
    atualizar();
  }

  const gerencia = () => C.estado.perfil === 'gerente';
  const plural = (n, um, varios) => n + ' ' + (n === 1 ? um : varios);
  /** Corpo da seção com o respiro de 14 px (as listas ficam sem ele, de borda a borda). */
  const corpo = (...nos) => { const c = el('div', 'compras-corpo'); c.append(...nos); return c; };

  function atualizar() {
    const e = C.estado;
    if (e.status === 'fechado') return conteudo.replaceChildren(semCaixa());
    if (e.status === 'em_fechamento') return conteudo.replaceChildren(vendasEncerradas());
    const r = C.resumo();
    conteudo.replaceChildren(
      ...blocoMensagensGerencia(),
      // Ordem (Washington, 01/12/2026): Controle do PDV, as Comandas logo abaixo (e os alertas de todos os caixas, no Caixa 1), depois o Resumo da operação, Sangrias e Despesas.
      blocoPdv(), blocoComandas(), ...(C.caixaPrincipal() ? [blocoAlertasPrincipal()] : []), blocoResumo(r), blocoSangrias(), blocoSaidas(),
      // Recebimentos pendentes ficam no fim, logo antes de Encerrar turno: é o que resta resolver antes de fechar o caixa (P-66, Washington, 30/11/2026)
      ...(r.pendentes.length ? [blocoRecebimentos(r.pendentes)] : []), blocoAcoes(r)
    );
  }

  /* ---------- Sem caixa aberto / vendas encerradas ---------- */

  function semCaixa() {
    const s = U.secao('Caixa ainda não aberto');
    const acoes = el('div', 'caixa-acoes');
    acoes.append(botao('Ir para a Abertura do caixa', () => C.abrir('abertura'), 'btn'));
    s.append(corpo(U.nota('O turno só existe depois da abertura. Abra o caixa para acompanhar o resumo, a sangria, o PDV e as vendas.'), acoes));
    return s;
  }

  function vendasEncerradas() {
    const a = C.estado.abertura;
    const s = U.secao('Vendas encerradas · ' + a.pdv + ' · ' + a.turno);
    s.querySelector('.compras-secao-cab').append(U.situacao('Aguardando conferência', 'atencao'));
    const acoes = el('div', 'caixa-acoes');
    acoes.append(botao('Recomeçar a demonstração', () => { C.reiniciar(); atualizar(); }, 'btn secondary'), botao('Ir para o Fechamento', () => C.abrir('fechamento'), 'btn'));
    s.append(corpo(U.nota('O PDV parou de receber vendas e o caixa segue para a conferência final: gerente, contagem, folha, maquininha, lacre.'), acoes));
    return s;
  }

  /* ---------- Mensagens da Gerência (enviadas em Gerência → Mensagens) ---------- */

  function blocoMensagensGerencia() {
    const pdv = C.estado.abertura.pdv;
    const pend = [];
    C.estado.mensagens.filter((m) => !m.encerrada).forEach((m) => m.entregas.forEach((x) => {
      if (x.pdv === pdv && (x.situacao === 'entregue' || x.situacao === 'visualizada')) pend.push([m, x]);
    }));
    return pend.map(([m, x]) => {
      x.situacao = 'visualizada'; // aparecer na tela já conta como visualizada
      const s = U.secao('Mensagem da Gerência');
      const acoes = el('div', 'caixa-acoes');
      acoes.append(botao('Fechar', () => { x.situacao = 'fechada_sem_confirmar'; atualizar(); }, 'btn secondary'), botao('Entendi', () => { x.situacao = 'confirmada'; atualizar(); }, 'btn'));
      s.append(corpo(el('b', null, m.titulo), U.nota(m.corpo), acoes));
      return s;
    });
  }

  /* ---------- 1. Recebimentos pendentes (quem confirma é o operador) ---------- */

  function blocoRecebimentos(pendentes) {
    const s = U.secao('Recebimentos pendentes', pendentes.length);
    s.append(corpo(U.nota('Dinheiro sem lacre enviado para este caixa. Conte e confirme; só depois ele entra no saldo. O caixa só fecha depois de resolver.')));
    const lista = el('div', 'compras-lista');
    pendentes.forEach((r) => {
      // R-028: quem enviou não confirma nem recusa o próprio envio (RECEBIMENTO_PROPRIO_ENVIO): só o operador do caixa.
      const proprio = C.estado.perfil === 'gerente' && /Gerente/.test(r.criadoPor);
      const direita = proprio ? [U.situacao('Quem enviou não confirma', 'neutro')] : [
        botao('Confirmar recebimento', () => { C.resolverRecebimento(r.id, true); U.avisar('Recebimento de ' + moeda(r.valor) + ' confirmado.'); atualizar(); }, 'btn'),
        botao('Não recebi', () => Dlg.naoRecebi(r), 'btn secondary caixa-perigo'),
      ];
      const linha = U.linhaLista({
        titulo: moeda(r.valor),
        detalhe: 'De ' + C.conta(r.origem).nome + ' · enviado por ' + r.criadoPor + ' · ' + r.criadoEm,
        direita,
      });
      const texto = linha.querySelector('.compras-linha-texto');
      texto.append(el('small', null, 'Físico ' + moeda(r.especie) + ' · Moedas ' + moeda(r.moedas)));
      if (r.observacao) texto.append(el('small', 'caixa-obs', r.observacao));
      lista.append(linha);
    });
    s.append(lista);
    return s;
  }

  /* ---------- 2. PDV ligado / desligado ---------- */

  function blocoPdv() {
    const t = C.estado.turno;
    const s = U.secao('Controle do PDV');
    const ligado = t.pdvLigado;
    const linha = el('div', 'caixa-pdv');
    linha.append(
      U.situacao(ligado ? 'PDV ligado' : 'PDV desligado', ligado ? 'positivo' : 'negativo'),
      el('span', 'caixa-pdv-texto', ligado ? 'Operação normal' : 'Parado desde ' + t.parada.desde)
    );
    linha.append(botao(ligado ? 'Registrar PDV desligado' : 'Computador voltou', ligado ? dialogoParada : dialogoRetorno, 'btn secondary'));
    const notas = [];
    if (!ligado) notas.push(U.nota('Motivos: ' + t.parada.motivos.join(', ') + (t.parada.outro ? ' (' + t.parada.outro + ')' : '') + '.'));
    if (t.paradas.length) notas.push(U.nota(plural(t.paradas.length, 'parada registrada', 'paradas registradas') + ' neste turno.'));
    s.append(corpo(linha, ...notas));
    // O estado do PDV fica à vista no cabeçalho mesmo recolhido; abre sozinho se já está desligado (P-66)
    s.querySelector('.compras-secao-cab').append(U.situacao(ligado ? 'PDV ligado' : 'PDV desligado', ligado ? 'positivo' : 'negativo'));
    return C.recolhivel(s, 'turno-pdv', !ligado);
  }

  function dialogoParada() {
    C.dialogo({
      titulo: 'PDV desligado',
      subtitulo: 'O PDV está ligado. Ao registrar os motivos abaixo, ele ficará marcado como desligado.',
      rotuloSalvar: 'Registrar parada',
      padrao: true,
      montar: (form) => {
        const { linha, quadro, secao, chave } = C.pecas();
        const marcados = new Set();
        const outro = entrada('text', '', { autocomplete: 'off' });
        const linhaOutro = C.linhaCampo('Descreva o outro motivo', outro, true);
        // Uma linha por motivo, com a chave Sim/Não. A linha do "Outro" entra e sai do quadro (a linha é display:flex: hidden não a esconde).
        const motivos = MOTIVOS.map((m) => linha(m, chave(m, false, ['Sim', 'Não'], (sim) => {
          if (sim) marcados.add(m); else marcados.delete(m);
          if (m === 'Outro') pintar();
        })));
        const q = quadro();
        function pintar() { q.replaceChildren(...motivos, ...(marcados.has('Outro') ? [linhaOutro] : [])); }
        pintar();
        form.append(C.formulario(secao('Motivos (marque pelo menos um)', q, U.nota('Solicitação iniciada às ' + C.hora() + '. A hora oficial será confirmada ao registrar a parada.'))));
        return { marcados, outro };
      },
      salvar: ({ marcados, outro }) => {
        if (!marcados.size) return 'Marque pelo menos um motivo.';
        if (marcados.has('Outro') && !outro.value.trim()) return 'Obrigatório para Outro.';
        const t = C.estado.turno;
        t.pdvLigado = false;
        t.parada = { desde: C.hora(), motivos: MOTIVOS.filter((m) => marcados.has(m)), outro: marcados.has('Outro') ? outro.value.trim() : '' };
        U.avisar('Parada do PDV registrada às ' + t.parada.desde + '.');
        atualizar();
      },
    });
  }

  function dialogoRetorno() {
    const t = C.estado.turno;
    C.dialogo({
      titulo: 'PDV desligado',
      subtitulo: 'O PDV está desligado desde ' + t.parada.desde + '.',
      rotuloSalvar: 'Computador voltou',
      montar: (form) => { form.append(el('p', null, 'Quando o computador voltar a funcionar, registre o retorno para concluir este intervalo no histórico do caixa.')); },
      salvar: () => {
        t.paradas.push({ ...t.parada, ate: C.hora() });
        t.parada = null;
        t.pdvLigado = true;
        U.avisar('Retorno do PDV registrado.');
        atualizar();
      },
    });
  }

  /* ---------- Sangrias: lista, lacres livres e o botão Nova sangria (antes ficava ao lado de Fechar caixa) ---------- */

  /** Dinheiro enviado ao cofre neste turno, com o lacre de cada sangria; "Nova sangria" mora aqui. */
  function blocoSangrias() {
    const lista = C.sangriasDoCaixa();
    const s = U.secao('Sangrias', lista.length);
    const itens = el('div', 'compras-lista');
    lista.forEach((x) => itens.append(U.linhaLista({
      titulo: moeda(x.valor) + ' · lacre ' + x.lacre,
      detalhe: x.criadoEm + ' · ' + (x.situacao === 'pendente' ? 'aguardando a conferência da Tesouraria' : x.situacao === 'recebida' ? 'conferida pela Tesouraria' : x.situacao),
    })));
    const acoes = el('div', 'caixa-acoes caixa-acoes-esq');
    const b = botao('Nova sangria', Dlg.novaSangria, 'btn secondary');
    b.disabled = C.estado.status !== 'aberto' || !C.pode('operar');
    acoes.append(b);
    s.append(corpo(lista.length ? itens : U.nota('Nenhuma sangria realizada neste caixa.'), acoes,
      U.nota((lista.length ? plural(lista.length, 'sangria', 'sangrias') + ' · Total ' + moeda(C.resumo().sangrias) + '. ' : '') + 'Lacres disponíveis: ' + (C.bolsasLivres().length ? C.bolsasLivres().join(' · ') : 'nenhum.'))));
    return C.recolhivel(s, 'turno-sangrias');
  }

  /* ---------- Despesas, Mercadorias e Retiradas do turno (P-66, só telas) ---------- */

  const ROTULO_SAIDA = Object.fromEntries(C.TIPOS_SAIDA);

  /** Lista do que foi lançado no turno e os três botões. Só o que é pago com dinheiro do caixa desconta do saldo (e entra na DRE e no relatório final). */
  function blocoSaidas() {
    const t = C.estado.turno;
    const s = U.secao('Despesas, Mercadorias e Retiradas', t.saidas.length);
    const lista = el('div', 'compras-lista');
    // Só o administrador corrige ou cancela (P-66, Washington, 30/11/2026), ciente de que o lançamento foi errado; vale com o caixa aberto.
    const mexe = C.ehAdministrador() && C.estado.status === 'aberto';
    const ultima = (x) => x.correcoes[x.correcoes.length - 1];
    t.saidas.forEach((x) => lista.append(U.linhaLista({
      titulo: ROTULO_SAIDA[x.tipo] + ' · ' + x.descricao + (x.cancelada ? ' (cancelado)' : ''),
      detalhe: x.hora + ' · ' + (x.forma === 'dinheiro' ? 'Dinheiro do caixa' : 'Outra forma (fora do caixa)') + ' · ' + x.por
        + (x.cancelada ? ' · cancelado por ' + x.cancelada.por + ' às ' + x.cancelada.em : x.correcoes && x.correcoes.length ? ' · corrigido por ' + ultima(x).por + ' às ' + ultima(x).em : ''),
      direita: el('span', 'caixa-dinheiro', moeda(x.valor)),
      acoes: mexe && !x.cancelada ? { rotulo: ROTULO_SAIDA[x.tipo] + ' ' + moeda(x.valor), lista, aoEditar: () => Dlg.novaSaida(x.tipo, x), aoExcluir: () => Dlg.cancelarSaida(x) } : undefined,
    })));
    const acoes = el('div', 'caixa-acoes caixa-acoes-esq');
    const pode = C.estado.status === 'aberto' && C.pode('operar');
    C.TIPOS_SAIDA.forEach(([k, nome]) => { const b = botao('Nova ' + nome.toLowerCase(), () => Dlg.novaSaida(k), 'btn secondary'); b.disabled = !pode; acoes.append(b); });
    s.append(corpo(t.saidas.length ? lista : U.nota('Nenhum lançamento neste turno.'), acoes,
      U.nota('Pago com o dinheiro do caixa: ' + moeda(C.resumo().saidasDinheiro) + '. Só esse valor desconta do saldo do turno.')));
    return C.recolhivel(s, 'turno-saidas');
  }

  /* ---------- Comandas (P-66, item 4.5) ---------- */

  const minutosFmt = (m) => (Math.round(m * 10) / 10).toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + ' min';

  /** Alerta na tela do caixa do usuário: "X comandas com tempo excedido" (as acima do tempo médio das comandas). */
  function blocoComandas() {
    const R = window.CicluzCaixaComandasRegras;
    const info = C.alertasDeComandas();
    const s = U.secao('Comandas');
    const n = info.desteCaixa.length;
    const alerta = el('p', n ? 'caixa-alerta' : 'caixa-diferenca bateu', n ? '▼ ' + R.textoResumo(n) : '✓ Nenhuma comanda com tempo excedido');
    alerta.setAttribute('role', 'status');
    const l = (a, b) => C.linhaLeitura(a, b);
    const agora = C.comandasAgora;
    const linhas = [l('Tempo médio das comandas', info.media == null ? 'Sem comanda paga ainda' : minutosFmt(info.media)),
      ...info.desteCaixa.map((c) => l('Comanda ' + c.numero, minutosFmt(R.minutosDe(c, agora)) + (c.fim == null ? ' · ainda aberta' : ' · paga')))];
    s.append(corpo(alerta, C.formulario(C.grupo(null, linhas)), U.nota('Tempo da comanda: do primeiro produto lançado até o pagamento. Acima da média gera alerta.')));
    return C.recolhivel(s, 'turno-comandas');
  }

  /** Só no Caixa 1: os alertas de todos os caixas e o histórico (cada comanda entra uma vez). */
  function blocoAlertasPrincipal() {
    const info = C.alertasDeComandas();
    const s = U.secao('Alertas de comandas · todos os caixas', info.historico.length);
    const lista = el('div', 'compras-lista');
    info.historico.forEach((x) => lista.append(U.linhaLista({ titulo: x.texto, detalhe: x.pdv + ' · ' + minutosFmt(x.minutos) + ' (média ' + minutosFmt(x.media) + ') · visto às ' + x.em })));
    s.append(info.historico.length ? corpo(lista) : corpo(U.nota('Nenhum alerta de comanda até agora.')));
    return C.recolhivel(s, 'turno-alertas-comandas');
  }

  /* ---------- DRE do caixa (P-66, item 4.4): entradas em dinheiro − saídas = saldo, e a diferença da contagem ---------- */

  /** Só aparece para quem vê o saldo: a Gerência, ou o operador quando o caixa está em modo normal (no cadastro do subgrupo). */
  function blocoDre(r) {
    const a = C.estado.abertura;
    const vendas = C.vendasDinheiro();
    const entradas = r.saldo + r.sangrias + r.saidasDinheiro;
    const outras = entradas - a.valorInicial - r.recebido - vendas;
    const reg = C.estado.fechamento && C.estado.fechamento.contagem && C.estado.fechamento.contagem.registrada;
    const l = (t, v) => C.linhaLeitura(t, v);
    const linhas = [l('Valor inicial (malote)', moeda(a.valorInicial)), l('Recebimentos sem lacre', moeda(r.recebido)), l('Vendas em dinheiro', moeda(vendas)),
      ...(outras ? [l('Outras entradas', moeda(outras))] : []),
      l('Entradas em dinheiro', moeda(entradas)), l('Saídas (sangrias)', moeda(r.sangrias)), l('Saídas (despesas, mercadorias e retiradas)', moeda(r.saidasDinheiro)), l('Saldo (entradas − saídas)', moeda(r.saldo)),
      l('Diferença da contagem', reg ? (reg.diferenca > 0 ? '+' : '') + moeda(reg.diferenca) : 'Depois da contagem do fechamento')];
    return [el('h4', 'caixa-subtitulo', 'DRE do caixa'), corpo(C.formulario(C.grupo(null, linhas)))];
  }

  /* ---------- 4. Resumo da operação ---------- */

  function blocoResumo(r) {
    const t = C.estado.turno;
    const s = U.secao('Resumo da operação');
    const cartoes = el('div', 'caixa-cartoes');

    const veSaldo = gerencia() || !C.aCegas();
    const saldo = el('div', 'caixa-cartao ancora');
    if (veSaldo) saldo.append(el('small', null, 'Saldo do caixa'), el('strong', null, moeda(r.saldo)), el('small', null, 'Saldo físico do turno'));

    const entradas = el('button', 'caixa-cartao');
    entradas.type = 'button';
    entradas.setAttribute('aria-label', 'Consultar vendas nas Entradas: ' + moeda(r.entradas));
    entradas.onclick = Dlg.vendas;
    entradas.append(el('small', null, 'Entradas'), el('strong', null, moeda(r.entradas)),
      el('small', null, 'Vendas do PDV neste turno · ' + plural(t.vendas.length, 'venda', 'vendas') + (C.estado.abertura.pelaPrimeiraVenda ? ' · desde ' + C.estado.abertura.abertoEm + ' (primeira venda do PDV)' : '')));
    cartoes.append(...(veSaldo ? [saldo] : []), entradas); // às cegas, o operador não vê o cartão do saldo (nem aviso no lugar)
    s.append(corpo(cartoes));
    if (veSaldo) s.append(...blocoDre(r));

    s.append(el('h4', 'caixa-subtitulo', 'Movimentações'));
    const mov = el('div', 'compras-lista');
    mov.append(
      U.linhaLista({
        titulo: 'Transferências recebidas',
        detalhe: r.recebido ? 'Recebimentos confirmados neste turno' : 'Nenhum recebimento confirmado',
        direita: el('span', 'caixa-dinheiro', moeda(r.recebido)),
      }),
      U.linhaLista({
        titulo: 'Vendas canceladas',
        detalhe: plural(t.canceladas.length, 'venda cancelada', 'vendas canceladas'),
        direita: el('span', 'caixa-dinheiro', String(t.canceladas.length)),
        aoClicar: Dlg.canceladas,
      })
    );
    s.append(mov);

    s.append(el('h4', 'caixa-subtitulo', 'Vendas por forma de pagamento'));
    const formas = el('div', 'compras-lista');
    r.porForma.forEach(([forma, valor, qtd]) => formas.append(U.linhaLista({
      titulo: forma, detalhe: plural(qtd, 'venda', 'vendas'), direita: el('span', 'caixa-dinheiro', moeda(valor)),
    })));
    s.append(formas);
    return C.recolhivel(s, 'turno-resumo-operacao', true); // nasce expandido (Washington, 01/12/2026)
  }

  /* ---------- 5. Ações: nova sangria e encerrar vendas ---------- */

  /**
   * A lembrança do último lançamento (Washington, 01/12/2026): antes de fechar o caixa o operador responde "Há mais algum valor a lançar?". Sem resposta ou com "Sim", "Fechar caixa" fica travado e
   * a tela manda lançar o que falta (sangria, recebimento ou despesa) nos blocos acima. A resposta "Não" só vale para os lançamentos que existem agora: qualquer lançamento novo, correção ou
   * cancelamento depois dela apaga a resposta e a pergunta volta.
   */
  function assinaturaDosLancamentos(r) {
    const t = C.estado.turno;
    return C.sangriasDoCaixa().length + '|' + t.saidas.map((x) => x.id + ':' + (x.correcoes ? x.correcoes.length : 0) + (x.cancelada ? 'c' : '')).join(',') + '|' + r.recebido;
  }
  function blocoAcoes(r) {
    const t = C.estado.turno;
    const s = U.secao('Encerrar turno');
    const travado = r.pendentes.length > 0;
    const assinatura = assinaturaDosLancamentos(r);
    if (t.maisValorAssinatura !== assinatura) { t.maisValor = ''; t.maisValorAssinatura = assinatura; } // lançamento novo: a pergunta volta
    const aviso = U.nota(travado
      ? 'Fechamento travado: ' + MOTIVO_TRAVA
      : 'Confira os valores e lance tudo antes de continuar: ao fechar o caixa, as vendas e a sangria ficam bloqueadas e você segue direto para o Fechamento.');
    const acoes = el('div', 'caixa-acoes');
    const fechar = botao('Fechar caixa', Dlg.encerrar, 'btn');
    const notaSim = U.nota('Lance o que falta (sangria, recebimento ou despesa) nos blocos desta tela e responda de novo.'); notaSim.hidden = t.maisValor !== 'Sim';
    const pergunta = C.linhaEscolha('Há mais algum valor a lançar?', ['Não', 'Sim'], t.maisValor || '', (v) => { t.maisValor = v; notaSim.hidden = v !== 'Sim'; pintar(); });
    const pintar = () => {
      fechar.disabled = travado || t.maisValor !== 'Não';
      fechar.title = travado ? 'Resolva os recebimentos pendentes para fechar.' : t.maisValor === 'Sim' ? 'Lance o que falta antes de fechar o caixa.' : t.maisValor !== 'Não' ? 'Responda se há mais algum valor a lançar.' : '';
    };
    pintar();
    acoes.append(fechar);
    s.append(corpo(C.formulario(C.grupo(null, [pergunta.no])), notaSim, aviso, acoes));
    return s;
  }
  // Recomeçar a demonstração volta o "Ver como" para Operador: a faixa precisa ser refeita junto.
  C.aoReiniciar(() => { if (tela) montar(); });
  C.registrar('turno', abrir);
})();
