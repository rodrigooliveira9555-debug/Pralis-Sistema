/*
 * Caixa — Fechamento (casca): tela, gerente, navegação das etapas e caixa fechado. Wizard de 4 etapas como no principal (CaixaFechamentoWizard):
 *  gerente responsável → 1 Vendas (contagem cega + folha CREARE) → 2 Maquininha → 3 Relatório final → 4 Fechamento.
 * Regras (ver Caixa-Brain/05): contagem por DOIS totais (cédulas e moedas), esperado congelado ao gerar o relatório,
 * diferença = contado − esperado sem tolerância, folha e maquininha só INFORMAM (só a contagem física vira quebra),
 * lacre de fechamento = o reservado pela Tesouraria, observação obrigatória se houver falta OU sobra.
 * Tela em formulário linha por linha (padrão da Nova Transferência): cada assunto é um grupo com título, quadro de linhas e notas depois do quadro.
 * Adaptação da casca: a leitura da folha CREARE e do comprovante (IA no principal) é SIMULADA por um botão;
 * anexos são só um nome de arquivo. Dados FICTÍCIOS, em centavos, só em memória.
 */
(function () {
  'use strict';
  const U = window.CicluzComprasUI;
  const C = window.CicluzCaixa;
  const { el, botao, entrada } = U;
  const { moeda } = C;
  const { ctx: K, linhaSituacao } = window.CicluzCaixaFechamentoComum;
  const { linha, quadro, secao, chave } = C.pecas();
  const { formulario, linhaLeitura, linhaCampo } = C;
  const P = window.CicluzCaixaFechamentoPartes;

  const ETAPAS = ['Vendas', 'Maquininha', 'Relatório final', 'Fechamento'];

  let tela = null;
  let corpo = null;
  let faixa = null;

  function abrir() {
    if (!tela) tela = C.criarTela({ id: 'caixa-fechamento', titulo: 'VND - Fechamento de Caixa', caminho: C.caminhoDoGrupo() + ' / Fechamento de Caixa', voltar: C.voltarVendas });
    tela.ativar();
    montar();
  }
  function montar() {
    faixa = C.faixaDemo('Demonstração: dados fictícios, nada é gravado. A leitura da folha e do comprovante (IA no principal) é simulada por botão.', atualizar, ['operador', 'gerente']);
    corpo = formulario();
    tela.body.replaceChildren(corpo);
    atualizar();
  }
  /** Redesenha o formulário: a faixa "Ver como" fica sempre no topo e os grupos da etapa vêm depois. */
  const mostrar = (...nos) => corpo.replaceChildren(faixa, ...nos);
  C.aoReiniciar(() => { K.erroGerar = K.erroMaq = K.justContagem = ''; K.corrigindoContagem = false; if (tela) montar(); });

  /* ---------- tela ---------- */

  K.atualizar = () => atualizar();

  function atualizar() {
    const e = C.estado;
    const f = e.fechamento;
    if (e.status === 'fechado' && f && f.resultado) return mostrar(blocoFechado(f.resultado));
    if (e.status !== 'em_fechamento' || !f) {
      const acoes = el('div', 'caixa-acoes');
      acoes.append(botao(e.status === 'aberto' ? 'Ir para o Turno' : 'Ir para a Abertura', () => C.abrir(e.status === 'aberto' ? 'turno' : 'abertura'), 'btn'));
      return mostrar(secao('Fechamento ainda não iniciado', U.nota('O fechamento começa depois de "Fechar caixa" → "Encerrar vendas e ir para conferência" no Turno do caixa.'), acoes));
    }
    // O gerente responsável NÃO aparece mais no topo (Washington, 01/12/2026): resolve-se aqui, em silêncio (o relatório final já o mostra), e a escolha fica na etapa 4, Fechamento.
    resolverGerente(f);
    mostrar(blocoNavegacao(f), ...[P.etapa1, P.etapa2, P.etapa3, P.etapa4][f.etapa - 1](f), blocoRodape(f));
  }

  /* ---------- gerente responsável ---------- */

  /**
   * O gerente responsável pelo fechamento (P-66): o líder direto do cargo de quem abriu o caixa, achado por id no organograma (gerente-regras.js). Não se digita.
   * Um só: confirma sozinho. Mais de um: o operador escolhe na lista. Elo que falta: a tela diz o que cadastrar e o fechamento não segue sem gerente.
   */
  function gerentes() {
    const H = window.CicluzHierarquia;
    const J = window.CicluzJobCards;
    const nomeDoCargo = (id) => { const c = H ? H.cargos().find((x) => String(x.id) === String(id)) : null; return c ? (c.nomeReduzido || c.nome) : ''; };
    return window.CicluzCaixaGerenteRegras.gerentesDoOperador({
      colaboradorId: C.estado.abertura.colaboradorId,
      pessoas: H ? H.pessoas() : [],
      liderDoCargo: (id) => (J && J.liderDoCargo ? J.liderDoCargo(id) : ''),
      nomeDoCargo,
    });
  }
  function resolverGerente(f) {
    if (f.gerenteOk) return;
    f.gerenteBusca = gerentes();
    const s = f.gerenteBusca.situacao;
    if (s === 'ok') { const g = f.gerenteBusca.candidatos[0]; f.gerente = g.name; f.gerenteId = g.id; f.gerenteOk = true; return; }
    // Administrador (Washington, 01/12/2026): quando o organograma não resolve o gerente (conta sem colaborador, sem cargo, sem líder…), o administrador assume como gerente responsável
    // e fecha; o administrador age como operador e gerente no Caixa. Com mais de um candidato (varios) vale a escolha normal da lista.
    if (s !== 'varios' && C.ehAdministrador()) {
      f.gerenteMotivoOriginal = f.gerenteBusca.motivo || '';
      f.gerente = window.CicluzCaixaDados.usuarioLogado() || 'Administrador'; f.gerenteId = ''; f.gerenteOk = true; f.gerentePorAdministrador = true;
    }
  }

  function blocoGerente(f) {
    resolverGerente(f);
    const b = f.gerenteBusca;
    const varios = b && b.situacao === 'varios';
    const itens = [];
    if (varios) {
      const acoes = el('div', 'caixa-acoes caixa-acoes-esq');
      acoes.append(botao(f.gerenteOk ? 'Alterar gerente' : 'Escolher gerente', dialogoGerente, f.gerenteOk ? 'btn secondary' : 'btn'));
      itens.push(acoes);
    } else if (!f.gerenteOk && b && b.motivo) {
      itens.push(el('p', 'caixa-alerta', b.motivo));
    }
    return secao('Gerente responsável',
      quadro(linhaSituacao('Situação', f.gerenteOk ? 'Confirmado: ' + f.gerente : varios ? 'Falta escolher' : 'Sem gerente definido', f.gerenteOk ? 'positivo' : 'atencao'),
        linhaLeitura('Responsável pelo caixa', C.estado.abertura.responsavel), linhaLeitura('Gerente responsável', f.gerenteOk ? f.gerente : '—')),
      U.nota('O responsável pelo caixa (R-226) é quem abriu. O gerente responsável vem do organograma: é o líder direto do cargo de quem abriu.'),
      ...(f.gerentePorAdministrador ? [U.nota('Administrador: assume como gerente responsável porque o organograma não definiu um' + (f.gerenteMotivoOriginal ? ' (' + f.gerenteMotivoOriginal.split('. ')[0].replace(/\.$/, '') + ')' : '') + '.')] : []), ...itens);
  }

  K.blocoGerente = blocoGerente; // a etapa 4 (fechamento-revisao.js) o mostra

  /** Só com mais de uma pessoa no cargo líder: escolher numa lista (nunca digitar). */
  function dialogoGerente() {
    const f = C.estado.fechamento;
    const candidatos = (f.gerenteBusca && f.gerenteBusca.candidatos) || [];
    C.dialogo({
      padrao: true,
      titulo: 'Gerente responsável pelo fechamento',
      subtitulo: 'Mais de uma pessoa ocupa o cargo líder de quem abriu o caixa.',
      rotuloSalvar: 'Confirmar gerente',
      montar: (form) => {
        const sel = U.seletor(candidatos.map((c) => [c.id, c.name]), f.gerenteId || '', 'Escolha…');
        sel.required = true;
        form.append(formulario(secao('Gerente responsável', quadro(linhaCampo('Gerente responsável', sel, true)), U.nota('A lista traz só quem ocupa o cargo líder do cargo de quem abriu o caixa.'))));
        return { sel };
      },
      salvar: ({ sel }) => {
        const c = candidatos.find((x) => x.id === sel.value);
        if (!c) return 'Escolha o gerente responsável.';
        f.gerente = c.name; f.gerenteId = c.id; f.gerenteOk = true;
        atualizar();
      },
    });
  }

  /* ---------- navegação das etapas ---------- */

  /**
   * As etapas do fechamento no MESMO padrão do seletor de dias de Horários Empresa (Washington, 01/12/2026): o quadro fixo do alto na cor da origem, o rótulo, os círculos (1 a 4; o da etapa atual
   * vira branco; a bolinha marca as etapas já feitas) e, embaixo, o nome da etapa. As classes e o CSS são os do seletor de dias (hr-dia, hr-dia-nome, transferencia-valor-cab), sem estilo novo.
   */
  function blocoNavegacao(f) {
    const raiz = el('div', 'transferencia-tela caixa-etapas');
    const cab = el('div', 'transferencia-valor-cab');
    const circulos = el('div', 'compras-chips hr-dias caixa-etapas-circulos'); circulos.setAttribute('role', 'group'); circulos.setAttribute('aria-label', 'Etapa do fechamento');
    const nome = el('span', 'hr-dia-nome', f.etapa + ' · ' + ETAPAS[f.etapa - 1]); nome.setAttribute('aria-live', 'polite');
    ETAPAS.forEach((titulo, i) => {
      const n = i + 1;
      const b = botao(String(n), () => { f.etapa = n; atualizar(); }, 'compras-chip hr-dia' + (n === f.etapa ? ' ativo' : '') + (n < f.etapa ? ' tem' : ''));
      b.title = titulo; b.setAttribute('aria-label', 'Etapa ' + n + ': ' + titulo + (n < f.etapa ? ' (feita)' : n === f.etapa ? ' (atual)' : ''));
      if (n === f.etapa) b.setAttribute('aria-current', 'step');
      circulos.append(b);
    });
    cab.append(el('span', 'transferencia-valor-rotulo', 'Etapa do fechamento'), circulos, nome);
    raiz.append(cab);
    return raiz;
  }
  function blocoRodape(f) {
    const acoes = el('div', 'caixa-acoes');
    if (f.etapa > 1) acoes.append(botao('Voltar', () => { f.etapa -= 1; atualizar(); }, 'btn secondary'));
    let extra = null;
    if (f.etapa === 1) {
      // Conferir maquininha já registra a contagem e lê os totais do PDV (sem "Gerar relatório de vendas"); as pendências aparecem aqui, em cima do botão.
      const lista = el('ul', 'caixa-lista-pend');
      const msg = el('div', 'caixa-pendencias');
      msg.setAttribute('role', 'alert');
      if (K.erroGerar) msg.append(el('b', null, K.erroGerar));
      const b = botao('Conferir maquininha', async () => {
        const erro = await P.concluirEtapa1();
        K.erroGerar = erro || '';
        if (!erro) f.etapa = 2;
        atualizar();
      }, 'btn');
      K.gerarRefresh = () => { const p = P.pendenciasEtapa1(f); lista.replaceChildren(...p.map((x) => el('li', null, x))); lista.hidden = !p.length; b.disabled = p.length > 0; };
      K.gerarRefresh();
      acoes.append(b);
      extra = [lista, msg];
    } else if (f.etapa === 2) {
      // Sem "salvar conferência": basta cada maquininha ter o relatório anexado para ver o relatório final.
      const pend = f.maq.itens.filter((i) => !i.comprovante).map((i) => 'Anexe o relatório da maquininha ' + i.rotulo + '.');
      const b = botao('Ver relatório final', () => { f.etapa = 3; atualizar(); }, 'btn');
      b.disabled = pend.length > 0;
      if (pend.length) { const lista = el('ul', 'caixa-lista-pend'); lista.append(...pend.map((x) => el('li', null, x))); extra = [lista]; }
      acoes.append(b);
    }
    else if (f.etapa === 3) acoes.append(botao('Ir para fechamento', () => { f.etapa = 4; atualizar(); }, 'btn'));
    if (!extra) return acoes;
    const caixa = el('div');
    caixa.append(...extra, acoes);
    return caixa;
  }

  /* ---------- Caixa fechado ---------- */

  function blocoFechado(h) {
    const d = h.diferenca;
    const depois = [el('p', 'caixa-diferenca ' + (d < 0 ? 'falta' : d > 0 ? 'sobra' : 'bateu'), d < 0 ? '▼ Falta de ' + moeda(-d) + ': quebra registrada e Tesouraria avisada.' : d > 0 ? '▲ Sobra de ' + moeda(d) + ': Tesouraria avisada (sem quebra).' : '✓ Bateu: sem diferença.')];
    if (h.retornoId) depois.push(U.nota('Retorno final ao Cofre: ' + moeda(C.transferencia(h.retornoId).valor) + ' (sem lacre próprio, aguardando conferência da Tesouraria).'));
    // Quebra (P-66, item 4.7): depois de fechar, o operador vê a quebra e clica em Aceitar; ao aceitar ela é lançada como despesa de colaborador.
    const operador = C.estado.perfil === 'operador';
    if (d < 0 && h.quebraAceita) depois.push(U.nota('Quebra aceita por ' + h.quebraAceita.por + ' às ' + h.quebraAceita.em + '. Lançada em DES - Quebra de caixa (despesa de colaborador) de ' + moeda(-d) + ', descontada da folha de pagamento (DES - Folha de Pagamento) no fim do mês.'));
    else if (d < 0 && operador) depois.push(U.nota('Confira a quebra acima: ' + moeda(-d) + ' serão descontados da sua folha de pagamento (DES - Folha de Pagamento) no fim do mês. Ao aceitar, ela é lançada em DES - Quebra de caixa, com o seu nome e a data.'));
    const acoes = el('div', 'caixa-acoes');
    if (d < 0 && operador && !h.quebraAceita) acoes.append(botao('Aceitar', () => { const e = C.aceitarQuebra(h.id); U.avisar(e || 'Quebra aceita e lançada como despesa de colaborador.'); atualizar(); }, 'btn'));
    acoes.append(botao('Recomeçar a demonstração', () => { C.reiniciar(); }, 'btn secondary'), botao('Ir para Fechamentos de Caixa', () => C.abrir('fechamentos'), 'btn'));
    return secao('Caixa fechado · ' + h.pdv + ' · ' + h.turno,
      quadro(linhaSituacao('Situação', C.ROTULO_SITUACAO[C.situacaoDe(h)], C.TOM_SITUACAO[C.situacaoDe(h)]),
        ...[['Fechado por', h.fechadoPor], ['Gerente', h.supervisor], ['Lacre de fechamento', h.lacreFechamento], ['Esperado', moeda(h.esperado)], ['Contado', moeda(h.contado)], ['Diferença', (d > 0 ? '+' : '') + moeda(d)]].map(([t, v]) => linhaLeitura(t, v))),
      ...depois, acoes);
  }


  C.registrar('fechamento', abrir);
})();
