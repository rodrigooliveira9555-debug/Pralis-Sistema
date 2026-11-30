/*
 * Caixa — Fechamento: etapas 2 e 3, Maquininha e Relatório final (casca). Comprovante da maquininha e a conferência Folha × PDV × Maquininha (só informa).
 * Formulário linha por linha (padrão da Nova Transferência): grupos com título, quadro de linhas e notas depois do quadro (a conferência Folha × PDV × Maquininha segue em tabela).
 * Parte do fechamento em 4 etapas (fechamento.js monta a tela). Estado único em CicluzCaixa.estado; o que é só da tela
 * (erros, textos digitados) vive em ctx (fechamento-comum.js). Dados FICTÍCIOS, em centavos, só em memória.
 */
(function () {
  'use strict';
  const U = window.CicluzComprasUI;
  const C = window.CicluzCaixa;
  const { el, botao, entrada } = U;
  const { moeda, centavos } = C;
  const { ctx: K, dl, linhaSituacao, cadeado, fmt, CAMPOS_FOLHA, FORMAS_CARTAO, pralis, lidoNoPdv } = window.CicluzCaixaFechamentoComum;
  const { quadro, secao } = C.pecas();
  const { linhaCampo, linhaLeitura, formulario } = C;
  const P = (window.CicluzCaixaFechamentoPartes = window.CicluzCaixaFechamentoPartes || {});

  /* ---------- Etapa 2: Maquininhas ---------- */

  const FORMAS = FORMAS_CARTAO.map(([k]) => k);

  /**
   * Leitura SIMULADA dos relatórios (no principal, uma IA lê cada um): reparte o cartão do PDV entre as maquininhas que já têm relatório, para a soma bater com o PDV
   * (a primeira fica com 70%, as outras dividem o resto; a última leva a sobra de centavos). Os valores lidos ficam travados. Com uma só, ela lê tudo.
   */
  function lerRelatorios(m) {
    const p = lidoNoPdv();
    const lidas = m.itens.filter((i) => i.comprovante);
    lidas.forEach((i) => { i.valores = { credito: '', debito: '', pix: '', voucher: '' }; i.travados = true; });
    FORMAS.forEach((k) => {
      const total = p[k] || 0;
      let resto = total;
      lidas.forEach((i, j) => {
        const fatia = j === lidas.length - 1 ? resto : j === 0 ? Math.round(total * 0.7) : Math.floor((total - Math.round(total * 0.7)) / (lidas.length - 1));
        i.valores[k] = fmt(fatia);
        resto -= fatia;
      });
    });
    m.salvo = false; // mudou um relatório: a conferência salva não vale mais
  }

  function dialogoAdicionar(m, livres) {
    C.dialogo({
      padrao: true,
      titulo: 'Adicionar maquininha',
      subtitulo: 'Outra maquininha usada neste caixa durante o dia.',
      rotuloSalvar: 'Adicionar',
      montar: (form) => {
        const sel = U.seletor(livres.map((x) => [x.id, x.rotulo]), '', 'Escolha…');
        sel.required = true;
        form.append(formulario(secao('Maquininha', quadro(linhaCampo('Maquininha', sel, true)),
          U.nota('Use quando a maquininha falhou, descarregou ou foi trocada durante o dia: o cartão vendido neste caixa tem de bater com a soma dos relatórios de todas.'))));
        return { sel };
      },
      salvar: ({ sel }) => {
        const x = livres.find((l) => l.id === sel.value);
        if (!x) return 'Escolha a maquininha.';
        m.itens.push({ id: x.id, rotulo: x.rotulo, comprovante: null, valores: null });
        m.salvo = false;
        K.atualizar();
      },
    });
  }

  function blocoMaquininha(m, it, i) {
    const ac = el('div', 'caixa-acoes caixa-acoes-esq');
    // Anexar já lê (P-66): sem botão "Ler"; os valores lidos ficam travados (simulado na casca, IA no principal).
    ac.append(botao(it.comprovante ? 'Trocar relatório (simulado)' : 'Anexar relatório (simulado)', () => {
      it.comprovante = 'relatorio-maquininha-' + (i + 1) + '.jpg';
      lerRelatorios(m);
      K.atualizar();
    }, 'btn secondary'));
    if (i > 0) ac.append(botao('Remover maquininha', () => { m.itens.splice(i, 1); lerRelatorios(m); K.atualizar(); }, 'btn secondary caixa-perigo'));
    const nos = [secao('Maquininha ' + (i + 1) + ' · ' + it.rotulo, quadro(linhaLeitura('Relatório anexado', it.comprovante || 'Nenhum')),
      ...(i === 0 ? [U.nota('É a maquininha escolhida na abertura. A leitura é o acumulado do dia (na tarde, desconta a manhã; não simulado na casca).')] : []), ac)];
    if (it.comprovante) {
      const linhas = FORMAS_CARTAO.map(([k, rotulo]) => {
        const inp = C.mascaraDinheiro(entrada('text', it.valores[k], { inputMode: 'decimal', placeholder: '0,00', readOnly: true, autocomplete: 'off' }));
        return linhaCampo(rotulo, inp, true);
      });
      nos.push(secao('Acumulado do dia · maquininha ' + (i + 1) + ' (R$)', quadro(...linhas),
        cadeado('Valores lidos do relatório ficam travados: na maquininha não há correção manual (decisão do Marco, 29/10).')));
    }
    return nos;
  }

  /** Cada etapa devolve a lista de grupos (nós) que a tela coloca no formulário. */
  function etapa2(f) {
    const m = f.maq;
    const livres = C.maquininhas().filter((x) => !m.itens.some((i) => i.id === x.id));
    const nos = [secao('Maquininhas deste caixa', quadro(linhaSituacao('Situação', m.salvo ? 'Revisado' : 'Pendente', m.salvo ? 'positivo' : 'atencao'), linhaLeitura('Maquininhas usadas', String(m.itens.length))),
      U.nota('A primeira é a escolhida na abertura. Se uma falhar, descarregar ou for trocada durante o dia, adicione a outra: a soma dos relatórios de todas tem de bater com o cartão vendido neste caixa (conferido no relatório final).'))];
    m.itens.forEach((it, i) => nos.push(...blocoMaquininha(m, it, i)));
    const mais = el('div', 'caixa-acoes caixa-acoes-esq');
    const b = botao('Adicionar outra maquininha', () => dialogoAdicionar(m, livres), 'btn secondary');
    b.disabled = !livres.length;
    if (!livres.length) b.title = 'Não há outra maquininha cadastrada em VND - Tipos de Operadoras Cartões.';
    mais.append(b);
    nos.push(mais);
    const msg = el('div', 'caixa-pendencias');
    msg.setAttribute('role', 'alert');
    if (K.erroMaq) msg.append(el('b', null, K.erroMaq));
    const acoes = el('div', 'caixa-acoes');
    acoes.append(botao('Salvar conferência da maquininha', salvarMaq, 'btn'));
    nos.push(msg, acoes);
    return nos;
  }

  function salvarMaq() {
    const m = C.estado.fechamento.maq;
    K.erroMaq = '';
    const sem = m.itens.find((i) => !i.comprovante);
    if (sem) K.erroMaq = 'Anexe o relatório da maquininha ' + sem.rotulo + ' antes de salvar.';
    else if (m.itens.some((i) => FORMAS_CARTAO.some(([k]) => centavos(i.valores[k]) === null))) K.erroMaq = 'Informe crédito, débito, Pix e voucher no relatório de cada maquininha.';
    if (K.erroMaq) return K.atualizar();
    m.salvo = true;
    U.avisar('Conferência da maquininha salva.');
    K.atualizar();
  }

  /* ---------- Etapa 3: Relatório final (Folha × PDV × Maquininha) ---------- */

  function etapa3(f) {
    if (!f.relatorioGerado || !f.folha.campos) return [secao('Relatório final', U.nota('Gere o relatório de vendas na etapa 1 (com a folha lida) para comparar Folha × PDV × Maquininha.'))];
    const p = pralis();
    const somaMaq = C.somaMaquininhas(f.maq);
    const maqVal = f.maq.salvo ? Object.fromEntries(Object.entries(somaMaq).map(([k, v]) => [k, fmt(v)])) : null; // a soma dos relatórios de todas as maquininhas do caixa
    const linhas = CAMPOS_FOLHA.filter(([, , comp]) => comp).map(([k, rotulo]) => {
      const folha = centavos(f.folha.campos[k]);
      const pdv = p[k];
      const cartao = FORMAS_CARTAO.some(([kk]) => kk === k);
      const maq = cartao ? (maqVal ? centavos(maqVal[k]) : null) : undefined;
      const problemas = [];
      let maior = 0;
      if (folha === null) problemas.push('Sem valor na folha');
      else if (folha !== pdv) { problemas.push('Folha ' + moeda(Math.abs(folha - pdv)) + (folha > pdv ? ' a mais' : ' a menos') + ' que o PDV'); maior = Math.max(maior, Math.abs(folha - pdv)); }
      if (cartao) {
        if (maq === null) problemas.push('Maquininha sem leitura');
        else if (maq !== pdv) { problemas.push('Maquininha ' + moeda(Math.abs(maq - pdv)) + (maq > pdv ? ' a mais' : ' a menos') + ' que o PDV'); maior = Math.max(maior, Math.abs(maq - pdv)); }
      }
      return { k, rotulo, folha, pdv, maq, problemas, maior };
    });
    const paraConferir = linhas.filter((l) => l.problemas.length).length;
    // A comparação lado a lado (Folha, PDV, Maquininha, Situação) é uma tabela, não um formulário: segue como está.
    const s = U.secao('Folha × PDV × Maquininha');
    s.querySelector('.compras-secao-cab').append(U.situacao(paraConferir ? plural(paraConferir) + ' para conferir' : 'Tudo confere', paraConferir ? 'atencao' : 'positivo'));
    const tabela = U.tabela(
      [
        ['Campo', (l) => l.rotulo],
        ['Folha', (l) => (l.folha === null ? '—' : moeda(l.folha)), 'caixa-num'],
        ['PDV', (l) => moeda(l.pdv), 'caixa-num'],
        ['Maquininha', (l) => (l.maq === undefined ? '—' : l.maq === null ? 'sem leitura' : moeda(l.maq)), 'caixa-num'],
        ['Situação', (l) => {
          const w = el('span', 'caixa-situacao-linha');
          if (!l.problemas.length) { w.append(U.situacao('✓ Confere', 'positivo')); return w; }
          w.append(U.situacao(l.maior ? '▲▼ Diferença ' + moeda(l.maior) : 'Sem valor', 'negativo'), el('small', null, l.problemas.join(' · ')));
          return w;
        }],
      ],
      linhas
    );
    const api = f.totaisApi;
    const fonte = api && api.fonte === 'api' && api.totais
      ? 'Valores do PDV: API de vendas (VND - API Vendas Geral TNP / CREARE), da abertura (' + C.estado.abertura.abertoEm + ') até ' + api.em + '.' + (api.totais.outros ? ' Outras formas na API, fora das cinco acima: ' + moeda(api.totais.outros) + '.' : '')
      : 'Valores do PDV simulados na demonstração (a API de vendas não respondeu).';
    s.append(tabela, U.nota(fonte), ...(f.maq.itens.length > 1 ? [U.nota('Maquininha = soma dos relatórios de ' + f.maq.itens.map((i) => i.rotulo).join(' + ') + '.')] : []), U.nota('Esta etapa só informa: divergência de folha ou de maquininha não bloqueia o fechamento nem vira quebra. Só a diferença da contagem física gera quebra.'));

    const campos = f.folha.campos;
    const soma = ['clientes', 'credito', 'debito', 'dinheiro', 'pix', 'voucher'].reduce((t, k) => t + (centavos(campos[k]) || 0), 0);
    const o = secao('Outros dados da folha', dl([['Saldo Inicial', moeda(centavos(campos.saldoInicial) || 0)], ['CLIENTES (VND/TRANS)', moeda(centavos(campos.clientes) || 0)], ['Saldo Final Dinheiro', moeda(centavos(campos.saldoFinal) || 0)]]),
      ...(soma !== (centavos(campos.total) || 0) ? [el('p', 'caixa-alerta', 'A soma das formas de pagamento da folha não dá o Total impresso.')] : []),
      ...(f.folha.correcao.trim() ? [el('p', 'caixa-alerta', 'Correção manual da folha: ' + f.folha.correcao.trim())] : []));

    const r = C.resumo();
    const t = C.estado.turno;
    const mv = secao('Movimentações do turno', dl([['Entradas no PDV', moeda(r.entradas)], ['Transferências recebidas', moeda(C.estado.abertura.valorInicial + r.recebido)], ['Sangrias', moeda(r.sangrias)],
      ['Despesas / Mercadorias / Retiradas (dinheiro do caixa)', moeda(r.saidasDinheiro)], ['Vendas canceladas', String(t.canceladas.length)],
      ['Sangrias com lacre', C.sangriasDoCaixa().length ? C.sangriasDoCaixa().map((x) => x.lacre + ' (' + moeda(x.valor) + ')').join(' · ') : 'Nenhuma']]));
    return [s, o, mv];
  }
  const plural = (n) => n + (n === 1 ? ' linha' : ' linhas');


  P.etapa2 = etapa2;
  P.etapa3 = etapa3;
})();
