/*
 * Caixa — Turno: diálogos (casca). Sangria, vendas do turno, vendas canceladas, "Não recebi" e "Encerrar vendas".
 * Base no principal: CaixaSangriasDialog, CaixaRetornoSangriaForm, CaixaVendasDoTurnoDialog, CaixaVendasCanceladasDialog,
 * CaixaRecebimentosSemLacre, CaixaInicioFechamentoDialog. Tudo lê e grava no estado único (CicluzCaixa).
 *
 * Adaptação da casca: no principal o formulário de sangria nasce em Transferências, fora do Caixa; aqui "Nova sangria" abre
 * esse formulário dentro do módulo. A sangria vira TRANSFERÊNCIA PENDENTE (sai do caixa na hora; só entra no Cofre quando a
 * Tesouraria conferir). Contagem cega (R-232): acima do disponível o operador só vê "acima do disponível no caixa", sem número.
 *
 * Formulário linha por linha (padrão da Nova Transferência, 27/11/2026): a Nova sangria tem o valor total no quadro grande do topo
 * (com a soma de dinheiro e moedas embaixo, em sinal + palavra) e grupos de linhas; os filtros das vendas e os pares de leitura
 * também são linhas. As peças vêm de CicluzCaixa (formulario, grupo, linhaLeitura, linhaCampo, linhaDinheiro, linhaEscolha, quadroValor).
 */
(function () {
  'use strict';
  const U = window.CicluzComprasUI;
  const C = window.CicluzCaixa;
  const { el, botao, entrada, seletor } = U;
  const { moeda, centavos } = C;
  let atualizar = () => {}; // a tela do Turno se redesenha depois de cada ação
  /** Pares nome/valor de leitura: um grupo de linhas (sem título quando a janela já diz do que se trata). */
  const leituras = (titulo, pares) => C.formulario(C.grupo(titulo, pares.map(([t, v]) => C.linhaLeitura(t, v))));
  const plural = (n, um, varios) => n + ' ' + (n === 1 ? um : varios);

  function naoRecebi(r) {
    C.dialogo({
      titulo: 'Não recebeu ' + moeda(r.valor) + '?',
      rotuloSalvar: 'Não recebi',
      montar: (form) => { form.append(el('p', null, 'A transferência é cancelada, o valor volta para ' + C.conta(r.origem).nome + ' e a Tesouraria é avisada.')); },
      salvar: () => { C.resolverRecebimento(r.id, false); U.avisar('Recebimento recusado. A Tesouraria foi avisada.'); atualizar(); },
    });
  }

  /** Fechar caixa (P-66): vai direto ao Fechamento, sem janela de confirmação (como a Abertura vai direto ao Turno). O aviso de que depois não se lança mais fica na nota do bloco Encerrar turno. */
  function encerrar() {
    if (C.resumo().pendentes.length) { U.avisar('Resolva os recebimentos pendentes antes de fechar o caixa.'); return; }
    C.iniciarFechamento();
    U.avisar('Vendas encerradas às ' + C.hora() + '.');
    C.abrir('fechamento');
  }

  /* ---------- Sangria ---------- */

  function novaSangria() {
    const e = C.estado;
    const bolsas = C.bolsasLivres();
    const AJUDA = 'Envie dinheiro físico do caixa aberto para o cofre.';
    C.dialogo({
      titulo: 'Nova sangria',
      subtitulo: AJUDA,
      rotuloSalvar: 'Salvar sangria',
      padrao: true,
      montar: (form, dlg) => {
        // O quadro do valor é o primeiro item e fica fixo no topo: a linha repetida do cabeçalho sai e o texto vira nota no formulário.
        const sub = dlg.querySelector('.compras-dialog-sub');
        if (sub) sub.remove();
        // Só o VALOR TOTAL (P-66, Washington, 30/11/2026): sem a composição de dinheiro físico e moedas.
        const total = entrada('text', '', { inputMode: 'decimal', placeholder: 'R$ 0,00', autocomplete: 'off' });
        const valor = C.quadroValor('Valor total *', total, null);
        total.setAttribute('aria-label', 'Valor total');
        let lacre = null;
        let gLacre;
        if (bolsas.length) {
          const l = C.linhaEscolha('Lacre disponível', bolsas, '', null, true);
          lacre = l.controle;
          gLacre = C.grupo('Lacre', [l.no], U.nota(AJUDA), U.nota('Confira fisicamente o número antes de fechar a bolsa.'));
        } else {
          gLacre = C.pecas().secao('Lacre', U.nota('Nenhum lacre disponível. Solicite à Tesouraria.'));
        }
        const gResponsavel = C.grupo('Responsável', [C.linhaLeitura('Responsável pela sangria', e.abertura.responsavel)], U.nota('Preenchido com quem abriu o caixa.'));
        const obs = entrada('text', '', { autocomplete: 'off' });
        const gObs = C.grupo('Observação', [C.linhaCampo('Observação (opcional)', obs)]);
        // Só a Gerência vê o teto; o operador recebe a recusa sem o número.
        const notas = C.estado.perfil === 'gerente' ? [U.nota('Disponível para retorno: ' + moeda(C.resumo().saldoLivre) + '.')] : [];
        form.append(C.formulario(valor.no, gLacre, gResponsavel, gObs, ...notas));
        return { total, lacre, obs };
      },
      salvar: (c) => {
        const valor = centavos(c.total.value);
        if (!valor) return 'Informe o valor total da sangria, maior que zero.';
        if (!c.lacre || !c.lacre.value) return 'Escolha o lacre da sangria.';
        if (valor > C.resumo().saldoLivre) return 'Valor acima do disponível no caixa.';
        // Sem composição informada: o valor todo conta como dinheiro; a Tesouraria conta dinheiro e moedas na conferência (contagem cega).
        C.registrarSangria({ valor, especie: valor, moedas: 0, lacre: c.lacre.value, obs: c.obs.value.trim(), responsavel: e.abertura.responsavel });
        U.avisar('Sangria de ' + moeda(valor) + ' registrada com o lacre ' + c.lacre.value + '.');
        atualizar();
      },
    });
  }

  /* ---------- Despesa, mercadoria ou retirada do turno (P-66, só telas) ---------- */

  function novaSaida(tipo, existente) {
    const nome = (C.TIPOS_SAIDA.find(([k]) => k === tipo) || [tipo, 'Lançamento'])[1];
    const e = C.estado;
    const corrige = Boolean(existente); // só o administrador chega aqui com um lançamento existente (turno.js)
    C.dialogo({
      titulo: (corrige ? 'Corrigir ' : 'Nova ') + nome.toLowerCase(),
      subtitulo: 'Lançamento do turno, pago com o dinheiro do caixa ou por outra forma.',
      rotuloSalvar: corrige ? 'Salvar correção' : 'Salvar ' + nome.toLowerCase(),
      padrao: true,
      montar: (form, dlg) => {
        const sub = dlg.querySelector('.compras-dialog-sub');
        if (sub) sub.remove();
        const total = entrada('text', corrige ? moeda(existente.valor) : '', { inputMode: 'decimal', placeholder: 'R$ 0,00', autocomplete: 'off' });
        const valor = C.quadroValor('Valor *', total, null);
        total.setAttribute('aria-label', 'Valor');
        const desc = entrada('text', corrige ? existente.descricao : '', { maxLength: 120, autocomplete: 'off' });
        const forma = C.linhaEscolha('Pago com', [['dinheiro', 'Dinheiro do caixa'], ['outra', 'Outra forma (fora do caixa)']], corrige ? existente.forma : '', null, true);
        const g = C.grupo('Lançamento', [C.linhaCampo('Descrição', desc, true), forma.no],
          U.nota('Só o que sai do dinheiro do caixa desconta do saldo do turno. Demonstração: nada é gravado em Lançamentos; o banco ainda não está estruturado.'));
        const gResp = C.grupo('Responsável', [C.linhaLeitura('Lançado por', e.abertura.responsavel)], U.nota('Preenchido com quem abriu o caixa.'));
        // Correção: o administrador confirma que sabe que o lançamento foi errado (a justificativa dele, Washington, 30/11/2026).
        const ciente = corrige ? C.linhaEscolha('Confirmação', [['sim', 'Estou ciente de que este lançamento foi lançado errado']], '', null, true) : null;
        const gCiente = ciente ? [C.grupo('Correção', [ciente.no], U.nota('A correção guarda o valor anterior, quem corrigiu e a hora. Só o administrador corrige.'))] : [];
        form.append(C.formulario(valor.no, g, gResp, ...gCiente));
        return { total, desc, forma: forma.controle, ciente: ciente ? ciente.controle : null };
      },
      salvar: (c) => {
        const dados = { tipo, valor: centavos(c.total.value), descricao: c.desc.value, forma: c.forma.value };
        const erro = corrige ? C.corrigirSaida(existente.id, { ...dados, ciente: Boolean(c.ciente && c.ciente.value === 'sim') }) : C.registrarSaida(dados);
        if (erro) return erro;
        U.avisar(corrige ? nome + ' corrigida.' : nome + ' de ' + moeda(centavos(c.total.value)) + ' lançada.');
        atualizar();
      },
    });
  }

  /** Cancelar um lançamento do turno: só o administrador, ciente de que ele foi lançado errado (a confirmação é o próprio botão). */
  function cancelarSaida(x) {
    U.confirmar('Cancelar lançamento', 'Estou ciente de que o lançamento "' + x.descricao + '", de ' + moeda(x.valor) + ', foi lançado errado. Ele fica na lista, marcado como cancelado, e deixa de contar no saldo.', 'Estou ciente, cancelar', () => {
      const erro = C.cancelarSaida(x.id, true);
      if (erro) return erro;
      U.avisar('Lançamento cancelado.');
      atualizar();
      return undefined;
    });
  }

  /* ---------- Vendas do turno e canceladas ---------- */

  function itensDaVenda(itens) {
    return U.tabela(
      [['Produto', (i) => i[0]], ['Qtd.', (i) => String(i[1]), 'caixa-num'], ['Unitário', (i) => moeda(i[2]), 'caixa-num'], ['Total', (i) => moeda(i[1] * i[2]), 'caixa-num']],
      itens
    );
  }

  function cartaoVenda(v, extra) {
    const d = el('details', 'caixa-venda');
    const resumo = el('summary');
    const texto = el('span', 'caixa-venda-texto');
    texto.append(el('b', null, v.descricao), el('small', null, v.hora + ' · ' + (extra || v.formas.map((f) => f[0]).join(' + '))));
    resumo.append(texto, el('span', 'caixa-dinheiro', moeda(v.valor)));
    d.append(resumo);
    return d;
  }

  function vendas() {
    const a = C.estado.abertura;
    const todas = C.estado.turno.vendas;
    C.dialogo({
      titulo: 'Vendas do caixa',
      subtitulo: 'Consulta do turno atual · ' + a.pdv + ' · de ' + a.abertoEm + ' até agora',
      largo: true,
      montar: (form) => {
        const produto = entrada('text', '', { placeholder: 'Ex.: pão', autocomplete: 'off' });
        const formasUsadas = [...new Set(todas.flatMap((v) => v.formas.map((f) => f[0])))];
        const forma = seletor(formasUsadas, '', 'Todas as formas');
        const sumario = el('div');
        const lista = el('div', 'caixa-vendas');
        const aplicar = () => {
          const termo = U.dobrar(produto.value.trim());
          const achadas = todas.filter((v) => (!termo || v.itens.some((i) => U.dobrar(i[0]).includes(termo))) && (!forma.value || v.formas.some((f) => f[0] === forma.value)));
          const total = achadas.reduce((s, v) => s + v.valor, 0);
          const usadas = [...new Set(achadas.flatMap((v) => v.formas.map((f) => f[0])))];
          sumario.replaceChildren(C.grupo('Resumo', [
            C.linhaLeitura('Vendas encontradas', String(achadas.length)),
            C.linhaLeitura('Total recebido', achadas.length ? moeda(total) : '—'),
            C.linhaLeitura('Formas usadas', usadas.length ? usadas.join(' · ') : '—'),
          ]));
          lista.replaceChildren(...(achadas.length ? achadas.map((v) => {
            const c = cartaoVenda(v);
            c.append(itensDaVenda(v.itens));
            return c;
          }) : [U.vazio('Nenhuma venda aprovada deste caixa corresponde aos filtros.')]));
        };
        produto.oninput = aplicar;
        produto.onkeydown = (ev) => { if (ev.key === 'Enter') ev.preventDefault(); };
        forma.onchange = aplicar;
        const filtros = C.grupo('Filtros', [C.linhaCampo('Produto', produto), C.linhaCampo('Forma de pagamento', forma)]);
        const limpar = botao('Limpar filtros', () => { produto.value = ''; forma.value = ''; aplicar(); }, 'btn secondary');
        const acoes = el('div', 'caixa-acoes caixa-acoes-esq');
        acoes.append(limpar);
        form.append(C.formulario(filtros, acoes, sumario), lista);
        aplicar();
      },
    });
  }

  function canceladas() {
    const lista = C.estado.turno.canceladas;
    C.dialogo({
      titulo: 'Vendas canceladas',
      subtitulo: 'Auditoria: estas vendas não entram nos totais nem no saldo do caixa.',
      largo: true,
      montar: (form) => {
        if (!lista.length) { form.append(U.vazio('Nenhuma venda cancelada foi vinculada a este caixa.')); return; }
        lista.forEach((c) => {
          const d = cartaoVenda(c, c.id);
          d.append(
            el('p', 'caixa-alerta', 'Cancelamento no CREARE'),
            leituras(null, [['Autorizado por', c.autorizadoPor || 'Não informado'], ['Motivo', c.motivo || 'Não informado'], ['Justificativa', c.justificativa || 'Não informada']]),
            el('h4', 'caixa-subtitulo', 'Forma de pagamento'),
            U.situacao(c.forma + ': ' + moeda(c.valor), 'neutro'),
            el('h4', 'caixa-subtitulo', 'Produtos da venda'),
            itensDaVenda(c.itens),
            U.situacao('Cancelado', 'negativo')
          );
          form.append(d);
        });
      },
    });
  }

  window.CicluzCaixaTurnoDialogos = { aoMudar: (f) => { atualizar = f; }, naoRecebi, encerrar, novaSangria, novaSaida, cancelarSaida, vendas, canceladas };
})();
