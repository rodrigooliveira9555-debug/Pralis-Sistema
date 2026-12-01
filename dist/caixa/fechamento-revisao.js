/*
 * Caixa — Fechamento: etapa 4, Fechamento e revisão (casca). Esperado × contado, lacre reservado, observação e "Revisar fechamento do caixa".
 * Formulário linha por linha (padrão da Nova Transferência): grupos com título, quadro de linhas e notas depois do quadro; a janela de revisão também.
 * Parte do fechamento em 4 etapas (fechamento.js monta a tela). Estado único em CicluzCaixa.estado; o que é só da tela
 * (erros, textos digitados) vive em ctx (fechamento-comum.js). Dados FICTÍCIOS, em centavos, só em memória.
 */
(function () {
  'use strict';
  const U = window.CicluzComprasUI;
  const C = window.CicluzCaixa;
  const { el, botao, entrada } = U;
  const { moeda, centavos } = C;
  const { ctx: K, dl } = window.CicluzCaixaFechamentoComum;
  const { quadro, secao } = C.pecas();
  const { linhaCampo, linhaEscolha, linhaLeitura, formulario } = C;
  const P = (window.CicluzCaixaFechamentoPartes = window.CicluzCaixaFechamentoPartes || {});

  /* ---------- Etapa 4: Fechamento ---------- */

  function pendencias(f) {
    const l = [];
    if (!f.contagem.registrada) l.push('Registre a contagem do dinheiro em Vendas e gere o relatório.');
    if (!f.lacre) l.push('Informe o lacre de fechamento.');
    if (f.contagem.registrada && f.contagem.registrada.diferenca !== 0 && !f.observacao.trim()) l.push(f.contagem.registrada.diferenca < 0 ? 'Explique a falta na observação.' : 'Explique a sobra na observação.');
    if (f.maisValor === 'Sim') l.push('Lance o valor que falta (sangria, recebimento ou despesa) no Turno do caixa e volte a este passo.');
    else if (f.maisValor !== 'Não') l.push('Responda se há mais algum valor a lançar.');
    if (!f.gerenteOk) l.push(f.gerenteBusca && f.gerenteBusca.motivo ? 'Gerente responsável: ' + f.gerenteBusca.motivo : 'Escolha o gerente responsável.');
    if (f.maq.itens.some((i) => !i.comprovante)) l.push('Anexe o relatório de cada maquininha.');
    if (!f.folhaFechamento) l.push('Anexe a foto da folha de fechamento.');
    return l;
  }

  /** A etapa devolve a lista de grupos (nós) que a tela coloca no formulário. */
  function etapa4(f) {
    const a = C.estado.abertura;
    const reg = f.contagem.registrada;
    const nos = [];
    // Esperado × contado: só aparece aqui (etapa 4), como manda a contagem cega.
    if (reg) {
      const d = reg.diferenca;
      const alerta = el('p', 'caixa-diferenca ' + (d < 0 ? 'falta' : d > 0 ? 'sobra' : 'bateu'));
      alerta.setAttribute('role', 'status');
      alerta.textContent = d < 0 ? '▼ A falta de ' + moeda(-d) + ' gera quebra de caixa e notifica a Tesouraria. A observação é obrigatória.'
        : d > 0 ? '▲ Há sobra de ' + moeda(d) + '; não há quebra positiva, mas a Tesouraria será notificada. A observação é obrigatória.' : '✓ Confere com o sistema.';
      nos.push(secao('Esperado × contado', dl([['Esperado (sistema)', moeda(reg.esperado)], ['Contado', moeda(reg.total)], ['Diferença', (d > 0 ? '+' : '') + moeda(d)]]), alerta));
    } else nos.push(secao('Esperado × contado', U.nota('Registre a contagem do dinheiro na etapa 1 para ver o esperado × contado.')));

    const ac = el('div', 'caixa-acoes caixa-acoes-esq');
    ac.append(botao(f.folhaFechamento ? 'Trocar folha de fechamento (simulado)' : 'Anexar folha de fechamento do malote (simulado)', () => { f.folhaFechamento = 'folha-fechamento-malote.jpg'; K.atualizar(); }, 'btn secondary'));
    if (f.folhaFechamento) ac.append(botao('Remover', () => { f.folhaFechamento = null; K.atualizar(); }, 'btn secondary'));
    nos.push(secao('Folha de fechamento do malote', quadro(linhaLeitura('Folha anexada', f.folhaFechamento || 'Nenhuma')), ac));

    const lacre = linhaEscolha('Lacre de fechamento', [a.lacreFechamento], f.lacre, (v) => { f.lacre = v; K.atualizar(); });
    const obs = entrada('text', f.observacao, { autocomplete: 'off' });
    obs.oninput = () => { f.observacao = obs.value; if (K.fecharRefresh) K.fecharRefresh(); };
    const diverge = reg && reg.diferenca !== 0;
    nos.push(secao('Lacre e observação', quadro(lacre.no, linhaCampo(diverge ? 'Observação da divergência' : 'Observação do fechamento', obs, diverge)),
      U.nota('A Tesouraria reservou este lacre no malote; o servidor recusa qualquer outro.'),
      U.nota('Observação: máximo 500 caracteres. (No principal também dá para ditar por voz.)')));
    nos.push(K.blocoGerente(f)); // o gerente responsável mora aqui (Washington, 01/12/2026), com a escolha quando há mais de um candidato

    // A pergunta "Há mais algum valor a lançar?" fica ANTES do botão de encerrar (Washington, 01/12/2026): com "Sim" o botão fica travado e a tela manda voltar aos lançamentos (Turno).
    const notaSim = U.nota('Lance antes de fechar o que falta (sangria, recebimento ou despesa) no Turno do caixa e volte a este passo.'); notaSim.hidden = f.maisValor !== 'Sim';
    const pergunta = linhaEscolha('Há mais algum valor a lançar?', ['Não', 'Sim'], f.maisValor || '', (v) => { f.maisValor = v; notaSim.hidden = v !== 'Sim'; if (K.fecharRefresh) K.fecharRefresh(); });
    nos.push(secao('Último passo', quadro(pergunta.no), notaSim));

    // Pendências e botão são atualizados no lugar (digitar a observação não pode trocar o botão antes do clique).
    const box = el('div', 'caixa-pendencias');
    box.setAttribute('role', 'alert');
    const b = botao('', revisar, 'btn');
    K.fecharRefresh = () => {
      const pend = pendencias(f);
      box.replaceChildren();
      if (pend.length) { box.append(el('b', null, 'Antes de encerrar:')); const ul = el('ul'); pend.forEach((p) => ul.append(el('li', null, p))); box.append(ul); }
      const falta = reg && reg.diferenca < 0;
      b.textContent = falta ? 'Encerrar com divergência' : 'Encerrar e enviar à Tesouraria';
      b.disabled = pend.length > 0;
    };
    K.fecharRefresh();
    const acoes = el('div', 'caixa-acoes');
    acoes.append(b);
    nos.push(box, acoes);
    return nos;
  }

  function revisar() {
    const f = C.estado.fechamento;
    const a = C.estado.abertura;
    const reg = f.contagem.registrada;
    C.dialogo({
      padrao: true,
      titulo: 'Revisar fechamento do caixa',
      subtitulo: 'Confira antes de encerrar. Depois de confirmado não dá para editar.',
      rotuloSalvar: 'Confirmar fechamento',
      montar: (form) => {
        const S = C.somaMaquininhas(f.maq);
        const aviso = reg.diferenca !== 0 ? [el('p', reg.diferenca < 0 ? 'caixa-diferenca falta' : 'caixa-diferenca sobra', (reg.diferenca < 0 ? '▼ Falta de ' : '▲ Sobra de ') + moeda(Math.abs(reg.diferenca)) + (reg.diferenca < 0 ? ': gera quebra de caixa.' : ': só notifica a Tesouraria.'))] : [];
        form.append(formulario(
          secao('Contagem', dl([['Total contado', moeda(reg.total)], ['Diferença', reg.diferenca === 0 ? 'Conferência: bateu' : (reg.diferenca > 0 ? '+' : '') + moeda(reg.diferenca)], ['Dinheiro físico', moeda(reg.especie)], ['Moedas', moeda(reg.moedas)]]), ...aviso),
          secao('Fechamento', dl([['Lacre de fechamento', f.lacre], ['Caixa responsável', a.responsavel], ['Supervisor responsável', f.gerente], ['Observação', f.observacao.trim() || '—'], ['Anexos', 'Folha 1 · CREARE 1 · Comprovantes de cartão 1']])),
          secao('Maquininha' + (f.maq.itens.length > 1 ? 's (soma)' : ''), dl([['Maquininha' + (f.maq.itens.length > 1 ? 's' : ''), f.maq.itens.map((i) => i.rotulo).join(' + ')], ...f.maq.itens.filter((i) => i.desde).map((i) => ['Troca · ' + i.rotulo, 'desde ' + i.desde + ' · ' + i.motivo]), ['Crédito', moeda(S.credito)], ['Débito', moeda(S.debito)], ['Pix', moeda(S.pix)], ['Voucher', moeda(S.voucher)]])),
        ));
      },
      salvar: () => {
        const erro = C.fecharCaixa({ lacre: f.lacre, observacao: f.observacao });
        if (erro) return erro;
        U.avisar('Caixa fechado com sucesso.');
        K.atualizar();
      },
    });
  }


  P.etapa4 = etapa4;
})();
