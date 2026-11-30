/*
 * Caixa — Fechamentos de Caixa: dossiê do caixa fechado (Tesouraria e Financeiro) e detalhe da Gerência.
 * Base no principal: relatório de fechamento + CaixaDetalhe (Caixa-Brain/06). O dossiê reúne quem fechou, a contagem e a
 * diferença, a folha digital contra o PDV e a maquininha, as paradas do computador, as transferências com seus lacres,
 * as provas e o histórico da conferência. A Gerência vê o detalhe SEM contagem, diferença, folha comparada nem decisão.
 * Tudo vem do retrato gravado no fechamento (modulo.js › fecharCaixa), não do turno vivo. Dados FICTÍCIOS, em centavos.
 * Os blocos de pares nome/valor são grupos de linhas de leitura (padrão da Nova Transferência: nome à esquerda, valor à direita, notas e
 * avisos depois do quadro); tabelas e listas não mudaram.
 */
(function () {
  'use strict';
  const U = window.CicluzComprasUI;
  const C = window.CicluzCaixa;
  const F = window.CicluzCaixaFechamentos;
  const { el } = U;
  const { moeda, formulario, grupo, linhaLeitura } = C;
  const { corpoSecao, sinal, classeDif } = F;

  const TIPO = { malote: 'Malote', sem_lacre: 'Sem lacre', sangria: 'Sangria', retorno_final: 'Retorno final', comum: 'Comum' };
  const SITUACAO_TR = { pendente: ['Pendente de conferência', 'atencao'], recebida: ['Recebida', 'positivo'], divergente: ['Divergente', 'negativo'], cancelada: ['Cancelada', 'info'] };
  const FORMAS = [['Crédito', 'credito', true], ['Débito', 'debito', true], ['Dinheiro', 'dinheiro', false], ['Pix', 'pix', true], ['Voucher', 'voucher', true]];

  /** Pares nome/valor viram as linhas de leitura de um grupo. */
  const leituras = (pares) => pares.map(([n, v]) => linhaLeitura(n, v));
  const secaoComSituacao = (titulo, h) => {
    const s = U.secao(titulo);
    s.querySelector('.compras-secao-cab').append(F.situacaoChip(h));
    return s;
  };

  function blocoQuem(h) {
    const s = secaoComSituacao('Dossiê · ' + h.pdv + ' · ' + h.turno + ' · ' + h.data, h);
    const depois = [];
    if (h.lacreFechamento !== h.lacreReservado) depois.push(el('p', 'caixa-alerta', 'O lacre de fechamento não bate com o reservado pela Tesouraria. Resolva antes de confirmar.'));
    if (h.observacao) depois.push(U.nota('Observação do operador: ' + h.observacao));
    s.append(corpoSecao(formulario(grupo('Fechamento', leituras([...(h.codigo ? [['Identificador do caixa', h.codigo], ['Grupo › subgrupo', (h.grupo || '—') + ' › ' + (h.subgrupo || '—')]] : []), ['Fechamento executado por', h.fechadoPor], ['Gerente', h.supervisor], ['Abertura → fechamento', h.abertura + ' → ' + h.fechamento],
      ['Lacre de fechamento usado', h.lacreFechamento], ['Lacre reservado pela Tesouraria', h.lacreReservado]]), ...depois))));
    return s;
  }

  function blocoContagem(h) {
    const s = U.secao('Contagem e diferença');
    const c = h.contagem;
    const depois = [el('p', 'caixa-diferenca ' + classeDif(h.diferenca), h.diferenca < 0 ? '▼ Falta de ' + moeda(-h.diferenca) + ': quebra registrada no fechamento.' : h.diferenca > 0 ? '▲ Sobra de ' + moeda(h.diferenca) + ': sem quebra, Tesouraria avisada.' : '✓ Bateu: sem diferença.')];
    if (c.correcoes.length) depois.push(U.nota('Correções da contagem (a primeira fica no histórico): ' + c.correcoes.map((x) => moeda(x.de) + ' → ' + moeda(x.para) + ' (' + x.justificativa + ')').join(' · ')));
    s.append(corpoSecao(formulario(grupo('Contagem', leituras([['Cédulas', moeda(c.especie)], ['Moedas', moeda(c.moedas)], ['Contado', moeda(h.contado)], ['Esperado (sistema)', moeda(h.esperado)], ['Diferença', sinal(h.diferenca)]]), ...depois))));
    return s;
  }

  function blocoQuebra(h) {
    if (!(h.diferenca < 0)) return null;
    const s = U.secao('Quebra de caixa');
    const q = h.quebraAceita;
    const d = q ? (C.estado.despesasColaborador || []).find((x) => x.id === q.despesaId) : null;
    s.append(corpoSecao(formulario(grupo('Aceite e despesa', leituras([['Valor da quebra', moeda(-h.diferenca)], ['Aceite do operador', q ? q.por + ' · ' + q.em : 'Ainda não aceita'],
      ...(d ? [['Despesa de colaborador', 'DES - ' + d.tipo + ' · ' + d.colaborador + ' · ' + d.data], ['Desconto', 'Na folha de pagamento (DES - Folha de Pagamento), no fim do mês']] : [])]),
      U.nota('Ao aceitar, o operador lança a quebra em DES - Quebra de caixa (despesa de colaborador) e o desconto chega à folha pelo DES - Folha de Pagamento. Na casca o lançamento fica só na memória: a folha de pagamento ainda não o lê.')))));
    return s;
  }

  /** Despesas, mercadorias e retiradas lançadas no turno (P-66, só telas). */
  function blocoSaidas(h) {
    const l = h.saidas || [];
    if (!l.length) return null;
    const s = U.secao('Despesas, Mercadorias e Retiradas', l.length);
    const nome = Object.fromEntries(C.TIPOS_SAIDA);
    const lista = el('div', 'compras-lista');
    l.forEach((x) => lista.append(U.linhaLista({ titulo: nome[x.tipo] + ' · ' + x.descricao + (x.cancelada ? ' (cancelado)' : ''), detalhe: x.hora + ' · ' + (x.forma === 'dinheiro' ? 'Dinheiro do caixa' : 'Outra forma (fora do caixa)') + ' · ' + x.por + (x.cancelada ? ' · cancelado por ' + x.cancelada.por + ' às ' + x.cancelada.em : x.correcoes && x.correcoes.length ? ' · corrigido por ' + x.correcoes[x.correcoes.length - 1].por + ' às ' + x.correcoes[x.correcoes.length - 1].em : ''), direita: el('span', 'caixa-dinheiro', moeda(x.valor)) })));
    s.append(corpoSecao(lista));
    return s;
  }

  function blocoFolha(h) {
    const s = U.secao('Folha digital × PDV × Maquininha');
    const campos = h.folha.campos;
    const linhas = FORMAS.map(([nome, k, cartao]) => {
      const folha = C.centavos(campos[k]);
      const pdv = h.pdvForma[nome] || 0;
      const maq = cartao ? C.centavos(h.maquininha[k]) : undefined;
      const dif = Math.max(folha === null ? 0 : Math.abs(folha - pdv), maq ? Math.abs(maq - pdv) : 0);
      return { nome, folha, pdv, maq, dif, semFolha: folha === null, semMaq: cartao && maq === null };
    });
    const parar = linhas.filter((l) => l.dif || l.semFolha || l.semMaq).length;
    s.querySelector('.compras-secao-cab').append(U.situacao(parar ? parar + (parar === 1 ? ' linha' : ' linhas') + ' para conferir' : 'Tudo confere', parar ? 'atencao' : 'positivo'));
    s.append(C.comparativo(linhas.map((l) => C.compararLinha({ rotulo: l.nome, folha: l.folha, pdv: l.pdv, maq: l.maq }))));
    const depois = [U.nota('Folha e maquininha só informam: divergência delas não vira quebra. Só a diferença da contagem física gera quebra.')];
    if (h.maquininhas && h.maquininhas.length > 1) depois.push(U.nota('Maquininha = soma dos relatórios de ' + h.maquininhas.map((m) => m.rotulo).join(' + ') + '.'));
    (h.maquininhas || []).filter((m) => m.desde).forEach((m) => depois.push(U.nota('Troca de maquininha: ' + m.rotulo + ' em uso desde ' + m.desde + '. Motivo: ' + m.motivo + '.')));
    if (h.folha.correcao) depois.push(el('p', 'caixa-alerta', 'Correção manual da folha: ' + h.folha.correcao));
    s.append(corpoSecao(formulario(grupo('Totais da folha', leituras([['Troco inicial', campos.trocoInicial], ['CLIENTES (VND/TRANS)', campos.clientes], ['Total impresso', campos.total], ['Saldo final dinheiro', campos.saldoFinal]]), ...depois))));
    return s;
  }

  /** Paradas do computador (PDV desligado) gravadas no turno: de quando até quando e por quê. */
  /** Início das vendas = a primeira venda do PDV, lida da API na Abertura (P-66 item 1; sem ajuste manual). */
  function blocoInicio(h) {
    const s = U.secao('Abertura e início das vendas');
    const horarios = leituras([['Abertura' + (h.pelaPrimeiraVenda ? ' (primeira venda do PDV)' : ''), h.abertura], ['Folha do CREARE começa às', h.periodoFolha || '—']]);
    s.append(corpoSecao(formulario(grupo('Horários', horarios, U.nota(h.pelaPrimeiraVenda ? 'A abertura é a hora da primeira venda do PDV, lida da API de vendas.' : 'A abertura é a hora em que o caixa foi aberto (o PDV não tinha venda na API).')))));
    return s;
  }

  function blocoParadas(h) {
    const s = U.secao('Paradas do computador', h.paradas.length);
    if (!h.paradas.length) { s.append(corpoSecao(U.nota('Nenhuma parada do PDV registrada neste turno.'))); return s; }
    const l = el('div', 'compras-lista');
    h.paradas.forEach((p) => l.append(U.linhaLista({ titulo: p.desde + ' → ' + p.ate, detalhe: p.motivos.join(', ') + (p.outro ? ' (' + p.outro + ')' : '') })));
    s.append(corpoSecao(l));
    return s;
  }

  function blocoTransferencias(h) {
    const s = U.secao('Transferências do fechamento');
    const trs = C.estado.transferencias.filter((t) => t.caixaId === h.id);
    s.append(U.tabela([
      ['Lançamento', (t) => t.id], ['Tipo', (t) => TIPO[t.tipo] || t.tipo], ['Valor', (t) => moeda(t.valor), 'caixa-num'],
      ['Lacre', (t) => t.lacre || 'Sem lacre'], ['Situação', (t) => U.situacao(SITUACAO_TR[t.situacao][0], SITUACAO_TR[t.situacao][1])],
    ], trs, { vazioTexto: 'Nenhuma transferência ligada a este caixa (nada contado).' }));
    const ret = h.retornoId ? C.transferencia(h.retornoId) : null;
    s.append(corpoSecao(U.nota(ret ? (ret.situacao === 'pendente' ? 'Retorno final ainda não recebido: a Tesouraria o confere (contagem e lacre) em CNT - Tesouraria.' : 'Retorno final ' + (ret.situacao === 'recebida' ? 'recebido pelo Cofre.' : 'com divergência registrada.')) : 'Sem retorno ao Cofre (nada contado).')));
    return s;
  }

  function blocoProvas(h) {
    const s = U.secao('Provas e avisos');
    const itens = [U.nota('Provas: Folha de fechamento ' + h.anexos.folha + ' · Folha CREARE ' + h.anexos.creare + ' · Comprovantes de cartão ' + h.anexos.comprovantes + '. Vendas canceladas no turno: ' + h.canceladas + ' (auditoria, fora dos totais).')];
    const notifs = C.estado.notificacoes.filter((n) => h.desta_sessao && n.titulo.includes(h.operador));
    itens.push(U.nota(notifs.length ? 'Notificações geradas: ' + notifs.map((n) => n.tipo + ' → ' + n.para + ' (' + n.titulo + ')').join(' · ') : 'Nenhuma notificação gerada por este fechamento.'));
    s.append(corpoSecao(...itens));
    return s;
  }

  function blocoHistorico(h) {
    const s = U.secao('Histórico da conferência', h.conferencias.length);
    if (!h.conferencias.length) { s.append(corpoSecao(U.nota('Ainda não conferido. Nada é apagado: cada decisão fica aqui.'))); return s; }
    const l = el('div', 'compras-lista');
    h.conferencias.forEach((c) => l.append(U.linhaLista({ titulo: c.resultado === 'conferido' ? 'Conferido' : 'Divergência registrada', detalhe: c.por + ' · ' + c.em + (c.observacao ? ' · ' + c.observacao : '') })));
    s.append(corpoSecao(l));
    return s;
  }

  /** Dossiê completo (Tesouraria e Financeiro). A decisão entra por fora, em fechamentos-decisao.js. */
  function dossie(h) {
    return [blocoQuem(h), blocoContagem(h), blocoQuebra(h), blocoSaidas(h), blocoFolha(h), blocoInicio(h), blocoParadas(h), blocoTransferencias(h), blocoProvas(h), blocoHistorico(h)].filter(Boolean);
  }

  /** Detalhe da Gerência: sem contagem cega, diferença, folha comparada, correções nem conferência da Tesouraria. */
  function detalheGerencia(l) {
    const a = C.estado.abertura;
    const s = U.secao('Detalhe · ' + l.pdv + ' · ' + l.turno + ' · ' + l.data);
    const linhas = l.status === 'fechado'
      ? leituras([['Fechamento executado por', l.fechadoPor], ['Lacre de fechamento', l.lacreFechamento], ['Supervisor responsável', l.supervisor]])
      : leituras([...(l.codigo ? [['Identificador do caixa', l.codigo]] : []), ['Responsável', l.sessao ? a.responsavel : l.operador], ['Lacre de abertura', l.sessao ? a.lacre : 'Não registrado'], ['Lacre de fechamento', 'Sem lacre (ainda aberto)']]);
    const itens = [];
    itens.push(U.nota(l.sessao && a.divergencia ? 'Conferência de abertura (malote): divergente, ' + moeda(a.divergencia) + ' em relação ao declarado. Motivo: ' + a.motivoDivergencia : 'Conferência de abertura do malote: convergente.'));
    if (l.status === 'fechado') itens.push(U.nota('Provas do fechamento: Folha de fechamento ' + l.anexos.folha + ' · Folha CREARE ' + l.anexos.creare + ' · Comprovante de cartão ' + l.anexos.comprovantes + '.'));
    itens.push(U.nota('Alterado após o fechamento: não. Vendas canceladas são auditoria e não entram nos totais.'));
    itens.push(U.nota('A contagem cega, as correções e a conferência da Tesouraria não aparecem para a Gerência.'));
    s.append(corpoSecao(formulario(grupo('Responsáveis e lacres', linhas, ...itens))));
    const partes = [s];
    if (l.status === 'fechado') partes.push(blocoParadas(l));
    return partes;
  }

  F.dossie = dossie;
  F.detalheGerencia = detalheGerencia;
})();
