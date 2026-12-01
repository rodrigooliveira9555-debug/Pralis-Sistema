/*
 * Caixa — Abertura (casca), em formulário linha por linha (padrão da Nova Transferência: grupo, quadro, linhas).
 * Refeita em 27/11/2026 (pedido do Washington, com o roteiro da abertura); desde 29/11/2026 (Rodrigo) o grupo de vendas e o subgrupo (1M, 1T, 2M…)
 * são escolhidos na tela do grupo, no Criar / Lançar (vendas.js), e aqui só aparecem. Com o subgrupo aparecem duas linhas: o HARDWARE (só o nome da máquina, ex.: TNP-PC-CXPDV-1)
 * e o HORÁRIO DE FUNCIONAMENTO do dia da semana de hoje (Horários Empresa, ou o horário próprio do subgrupo), em linha separada (Washington, 01/12/2026).
 * Depois de escolher a maquininha aparece o lacre do malote. Não há mais Estabelecimento, Operador, Horário de referência nem Responsável,
 * Supervisor e Usuário logado na tela (quem opera e quem supervisiona virão do nível hierárquico e das permissões; o operador é o usuário que entrou
 * e é gravado no registro). "Conferir e abrir caixa" abre direto e leva ao Turno, sem diálogo de confirmação. A data e o horário EFETIVO são os do clique.
 * O valor inicial continua vindo da TRANSFERÊNCIA (o malote do Cofre, conferido pelo lacre); ao confirmar nasce o registro do caixa com o
 * identificador único CX-AAAAMMDD-<subgrupo>-NNN (abertura-regras.js, testado). Dados FICTÍCIOS, em centavos; nada é gravado e tudo some ao recarregar.
 * Na casca só os subgrupos de PDV (nome "1M", "2T"…) têm conta de posto e malote; os outros (NFE › EMPRESAS, DELIVERY › IFOOD) são bloqueados com aviso.
 */
(function () {
  'use strict';
  const U = window.CicluzComprasUI;
  const C = window.CicluzCaixa;
  const R = window.CicluzCaixaAberturaRegras;
  const { el, botao, entrada, seletor } = U;

  // Malote que a Tesouraria declarou para o lacre digitado (vem de C.estado.malotes; o 001 já existe de início).
  const MALOTE = { lacre: '', dinheiro: 0, moedas: 0, lacresSangria: [], lacreFechamento: '', rota: 'Malote Cofre → Conta do PDV' };
  const { moeda, centavos, hora } = C;

  // Campos do formulário (só da Abertura). O que vale para as outras telas fica em C.estado.
  const novoEstado = () => ({ grupoId: '', subgrupoId: '', lacre: '', encontrado: false, conferido: null, dinheiro: '', moedas: '', motivo: '', maquininha: '', tentou: false, pv: null });
  let estado = novoEstado();
  let tela = null;
  let espera = 0;

  /* ---------- O posto escolhido: grupo e subgrupo do cadastro, e a conta de posto que recebe o malote ---------- */
  const grupoAtual = () => C.gruposDeVendas().find((g) => g.id === estado.grupoId) || null;
  const subgrupoAtual = () => { const g = grupoAtual(); return (g && g.subgrupos.find((s) => s.id === estado.subgrupoId)) || null; };
  /** Subgrupo de PDV (1M, 1T…) → { pdv, turno, contaId } da conta de posto; outro subgrupo ou conta que não existe → null. */
  function posto() {
    const s = subgrupoAtual();
    const p = s && R.postoDoSubgrupo(s.nome);
    const conta = p && C.estado.contas.find((c) => c.id === p.contaId && c.tipo === 'caixa');
    return conta ? { pdv: conta.pdv, turno: conta.turno, letra: p.letra, contaId: conta.id } : null;
  }
  const nomeDoDia = (d) => (window.CicluzHorariosEmpresaDominio ? window.CicluzHorariosEmpresaDominio.nomeDoDia(String(d.getDay())) : '') || 'hoje';
  /**
   * O hardware do posto (só o nome, ex.: TNP-PC-CXPDV-1) e a faixa do dia. O nome é o do equipamento do subgrupo (VND - Grupos de Vendas); sem ele no cadastro
   * vale o PDV da conta de posto. A faixa é a de Horários Empresa para o dia da semana de hoje e o turno do subgrupo, ou a do horário próprio do subgrupo.
   */
  function hardwareDoPosto(sub, p) {
    const doCadastro = C.nomeDoEquipamento(sub); // o nome da máquina do equipamento (Patrimônio) ou, no subgrupo antigo, o computador
    const nome = doCadastro || p.pdv;
    // O horário de Horários Empresa, a não ser que o subgrupo tenha o dele (um PDV que precise mudar, P-66): aí vale o do subgrupo.
    const proprio = C.horarioDoSubgrupo(sub);
    const feriado = C.feriadoDeHoje();
    const faixa = proprio ? proprio.faixa : R.faixaDoDia(C.horariosEmpresa(), new Date(), p.letra, Boolean(feriado));
    return { nome, doCadastro: Boolean(doCadastro), faixa, doSubgrupo: proprio ? proprio.nome : '', feriado: feriado ? feriado.name : '' };
  }
  const limparMalote = () => Object.assign(estado, { lacre: '', encontrado: false, conferido: null, dinheiro: '', moedas: '', motivo: '', erroLacre: '' });
  const operador = () => C.usuarioLogado() || 'Usuário não identificado';
  const hoje = () => new Date().toLocaleDateString('pt-BR');

  /** Consulta o lacre como o servidor: inexistente, já rompido ou de outro posto recusam com a mensagem do principal. */
  function consultarLacre(digitado) {
    const p = posto();
    if (!p) return { erro: 'Escolha o subgrupo de vendas antes de informar o lacre.' };
    const m = C.malotePorLacre(digitado);
    if (!m) return { erro: 'Lacre inexistente. Confira o número no malote.' };
    if (m.situacao !== 'disponivel') return { erro: 'Lacre já rompido - não pode ser reutilizado.' };
    if (m.pdv !== p.pdv || m.turno !== p.turno) return { erro: 'A conta deste caixa não é destino desta transferência.' };
    Object.assign(MALOTE, { lacre: m.lacre, dinheiro: m.especie, moedas: m.moedas, lacresSangria: m.lacresRetorno.slice(), lacreFechamento: m.lacreFechamento, rota: 'Malote ' + m.origem + ' → ' + m.destino, id: m.id });
    return { m };
  }

  function abrir() {
    if (!tela) tela = C.criarTela({ id: 'caixa-abertura', titulo: 'VND - Abertura de Caixa', caminho: C.caminhoDoGrupo() + ' / Abertura de Caixa', voltar: C.voltarVendas });
    tela.ativar();
    render();
  }

  // Peças do formulário linha por linha (a Nova Transferência é a referência): grupo com título, quadro e linhas.
  const { linha, linhaDe, quadro, secao } = C.pecas();
  const { valorDa, formulario, linhaLeitura } = C;
  /** Linha de escolha obrigatória: o valor vai para estado[chave]; "aoMudar" roda depois (por exemplo, limpar o que depende da escolha). */
  const escolha = (rotulo, opcoes, chave, aoMudar, desligada) => {
    const s = seletor(opcoes, estado[chave], 'Escolha…');
    s.required = true;
    if (desligada) s.disabled = true;
    s.onchange = () => { estado[chave] = s.value; if (aoMudar) aoMudar(); };
    return linhaDe(rotulo + ' *', s);
  };

  function bloqueios() {
    const lista = [];
    if (!estado.grupoId || !estado.subgrupoId) lista.push('Escolha o grupo e o subgrupo em Entradas › Criar / Lançar.');
    else if (!posto()) lista.push('Este subgrupo não é um posto de PDV: a demonstração só abre os postos 1M a 4T.');
    if (posto() && estado.pv && estado.pv.status === 'carregando') lista.push('Aguarde a leitura da primeira venda do PDV.');
    if (!C.maquininhas().length) lista.push('Cadastre uma máquina de cartão em VND - Tipos de Operadoras Cartões.');
    else if (!estado.maquininha) lista.push('Escolha a maquininha de cartão.');
    if (posto() && estado.maquininha) {
      if (!estado.encontrado) lista.push('Informe o lacre do malote de abertura.');
      else if (estado.conferido === null) lista.push('Responda se o malote confere.');
      else if (estado.conferido === false) {
        const d = centavos(estado.dinheiro), m = centavos(estado.moedas);
        if (d === null || m === null) lista.push('Informe o dinheiro e as moedas contados.');
        else if (d + m !== MALOTE.dinheiro + MALOTE.moedas && !estado.motivo.trim()) lista.push('Explique o motivo da divergência.');
      }
    }
    return lista;
  }

  /**
   * Primeira venda do PDV (P-66 item 1): lida da API de vendas pelo PDV do posto, uma vez por PDV; quando chega, a tela se redesenha. Vale a partir do minuto seguinte
   * ao fechamento do caixa anterior do mesmo PDV. Na demonstração, com a API fora do ar, a leitura é simulada e a tela diz isso.
   */
  function garantirPrimeiraVenda() {
    const p = posto();
    if (!p) { estado.pv = null; return; }
    if (estado.pv && estado.pv.pdv === p.pdv) return;
    const alvo = { pdv: p.pdv, status: 'carregando', hora: '', fonte: '' };
    estado.pv = alvo;
    C.lerPrimeiraVenda(p.pdv, C.pisoCaixaAnterior(p.pdv)).then((r) => { if (estado.pv !== alvo) return; Object.assign(alvo, r, { status: 'ok' }); if (C.estado.status === 'fechado') render(); });
  }
  /**
   * As linhas do período: a data e a hora de abertura. A hora de abertura É a primeira venda do PDV, em HH:MM:SS como no relatório da API de vendas; só quando o PDV não tem
   * venda na API vale a hora atual (P-66, Washington, 30/11/2026).
   */
  function linhasDoPeriodo() {
    const pv = estado.pv;
    const carregando = !pv || pv.status === 'carregando';
    const rotulo = !carregando && pv.hora ? 'Hora de abertura (primeira venda do PDV)' : 'Hora de abertura';
    const valor = carregando ? 'Lendo da API de vendas…'
      : pv.hora ? pv.hora + (pv.fonte === 'demo' ? ' (simulada na demonstração)' : '')
        : C.hora() + ' (hora atual: o PDV não tem venda na API)';
    return [linhaLeitura('Data', hoje()), linhaLeitura(rotulo, valor)];
  }

  function render() {
    if (C.estado.status !== 'fechado') return renderAberto();
    garantirPrimeiraVenda();
    const aviso = U.nota('Demonstração: dados fictícios, nada é gravado. Use um lacre criado em "Malote da Tesouraria" (o 001 do Caixa 1M, subgrupo 1M, já existe).');
    aviso.classList.add('caixa-aviso');
    const intro = U.nota('O grupo e o subgrupo vêm do Criar / Lançar; o restante vem dos cadastros. A abertura só é confirmada depois da conferência do malote.');

    const g1 = blocoIdentificacao();
    const g2 = posto() && estado.maquininha ? secao('Conferir malote de abertura', ...blocoMalote()) : null;

    const pend = el('div', 'caixa-pendencias');
    pend.setAttribute('role', 'alert');
    const lista = estado.tentou ? bloqueios() : [];
    if (lista.length) {
      pend.append(el('b', null, 'Antes de abrir:'));
      const ul = el('ul');
      lista.forEach((t) => ul.append(el('li', null, t)));
      pend.append(ul);
    }

    const acoes = el('div', 'caixa-acoes');
    acoes.append(el('small', null, 'Abra somente quando estiver no PDV.'), botao('Conferir e abrir caixa', tentarAbrir, 'btn'));
    tela.body.replaceChildren(formulario(aviso, intro, g1, ...(g2 ? [g2, ...blocoComposicao()] : []), pend, acoes));
  }

  /** Identificação da operação: grupo de vendas, subgrupo (do grupo escolhido) e maquininha. */
  function blocoIdentificacao() {
    const grupos = C.gruposDeVendas();
    const g = grupoAtual();
    const maqs = C.maquininhas();
    const p = posto();
    const hw = p ? hardwareDoPosto(subgrupoAtual(), p) : null;
    const linhas = [
      // O grupo e o subgrupo vêm da tela do grupo no Criar / Lançar (29/11/2026): aqui só aparecem, sem perguntar de novo.
      linhaLeitura('Grupo de vendas', g ? g.nome : '—'),
      linhaLeitura('Subgrupo de vendas', subgrupoAtual() ? subgrupoAtual().nome : '—'),
      linhaLeitura('Usuário logado', operador()),
      ...(hw ? [linhaLeitura('Hardware', hw.nome), linhaLeitura('Horário de funcionamento', R.textoDoHorarioDoDia(hw.feriado ? 'Feriado (' + hw.feriado + ')' : nomeDoDia(new Date()), hw.faixa))] : []),
      ...(p ? linhasDoPeriodo() : []),
      maqs.length ? escolha('Maquininha de cartão', maqs.map((m) => [m.id, m.rotulo]), 'maquininha', render) : linha('Maquininha de cartão *', valorDa('Nenhuma cadastrada')),
    ];
    const notas = [];
    if (!grupos.length) notas.push(U.nota('Nenhum grupo de vendas cadastrado. Cadastre em Entradas › Cadastros Geral › VND - Grupos de Vendas.'));
    else if (g && !g.subgrupos.length) notas.push(U.nota('Este grupo não tem subgrupo ativo. Cadastre em VND - Grupos de Vendas.'));
    if (subgrupoAtual() && !posto()) {
      const n = U.nota('Este subgrupo não é um posto de PDV (1M, 1T, 2M…). Na demonstração, só os postos de PDV têm malote e abrem caixa.');
      n.classList.add('caixa-aviso');
      notas.push(n);
    }
    if (hw && !hw.doCadastro) notas.push(U.nota('O subgrupo ainda não tem computador cadastrado: vale o PDV da conta (' + p.pdv + '). Cadastre em Entradas › Cadastros Geral › VND - Grupos de Vendas › subgrupo.'));
    if (hw && hw.doSubgrupo) notas.push(U.nota('O horário vem do próprio subgrupo (' + hw.doSubgrupo + '), não de Horários Empresa.'));
    if (hw && !hw.faixa) notas.push(U.nota(hw.feriado ? 'Hoje é feriado (' + hw.feriado + ') e a linha Feriado de Horários Empresa não tem horário da ' + p.turno + ': cadastre em Configurações › Empresa › Horários Empresa. No feriado não vale o horário do dia da semana.'
      : 'Sem horário da ' + p.turno + ' para ' + nomeDoDia(new Date()).toLocaleLowerCase('pt-BR') + ' em Configurações › Empresa › Horários Empresa: o horário de funcionamento fica sem hora.'));
    if (p) notas.push(U.nota('A hora de abertura é a da primeira venda do PDV, lida da API de vendas (VND - API Vendas Geral TNP / CREARE), mesmo que seja antes de você confirmar; sem venda do PDV na API, vale a hora atual. As vendas do PDV a partir dela entram neste caixa. Não há ajuste manual.'));
    notas.push(U.nota('A maquininha é obrigatória para o relatório final deste turno; escolhida ela, aparece o lacre do malote.' + (maqs.length ? '' : ' Cadastre as máquinas em Entradas › Cadastros Geral › VND - Tipos de Operadoras Cartões (etapa Cadastro das máquinas).')));
    return secao('Identificação da operação', quadro(...linhas), ...notas);
  }

  /** Grupo do lacre: a linha do lacre, a rota do malote e o resultado da consulta. Devolve os filhos do grupo. */
  function blocoMalote() {
    const lacre = entrada('text', estado.lacre, { placeholder: 'Ex.: 001', autocomplete: 'off', required: true });
    const status = el('small', 'caixa-status');
    status.setAttribute('role', 'status');
    if (estado.lacre && !estado.encontrado) { status.textContent = estado.erroLacre || 'Lacre não encontrado. Confira o número no malote.'; status.classList.add('erro'); }
    lacre.oninput = () => {
      clearTimeout(espera);
      estado.lacre = lacre.value;
      estado.encontrado = false;
      estado.conferido = null;
      status.classList.remove('erro');
      status.textContent = lacre.value.trim() ? 'Consultando a composição declarada do malote…' : '';
      if (!lacre.value.trim()) return;
      // Simula a consulta do lacre na Tesouraria.
      espera = setTimeout(() => {
        const r = consultarLacre(lacre.value);
        estado.encontrado = !r.erro;
        estado.erroLacre = r.erro || '';
        render();
        const novo = tela.body.querySelector('.caixa-malote-lacre input');
        if (novo) { novo.focus(); novo.setSelectionRange(novo.value.length, novo.value.length); }
      }, 500);
    };
    const linhaLacre = linhaDe('Lacre do malote de abertura *', lacre);
    linhaLacre.classList.add('caixa-malote-lacre');
    return [quadro(linhaLacre), U.nota(MALOTE.rota + '. Use o lacre do malote recebido da Tesouraria; ele é diferente do lacre de fechamento.'), status];
  }

  /** Grupo da composição declarada e da conferência (só depois de achar o lacre). Devolve uma lista de grupos (vazia sem lacre). */
  function blocoComposicao() {
    if (!estado.encontrado) return [];
    const declarado = secao('Composição declarada do malote', quadro(
      linhaLeitura('Origem do valor inicial', 'Transferência (malote)'),
      linhaLeitura('Malote declarado', moeda(MALOTE.dinheiro + MALOTE.moedas)),
      linhaLeitura('Dinheiro', moeda(MALOTE.dinheiro)),
      linhaLeitura('Moedas', moeda(MALOTE.moedas)),
      // Um lacre por linha (Washington, 01/12/2026)
      ...(MALOTE.lacresSangria.length ? MALOTE.lacresSangria.map((l, i) => linhaLeitura('Lacre para sangria ' + (i + 1), l)) : [linhaLeitura('Lacres para sangria', 'Nenhum')]),
      linhaLeitura('Lacre para fechar o caixa', MALOTE.lacreFechamento)));
    const opcoes = U.chips([['sim', 'Sim, confere'], ['nao', 'Não confere']], estado.conferido === null ? '' : estado.conferido ? 'sim' : 'nao', (v) => { estado.conferido = v === 'sim'; render(); });
    const linhas = [linha('Confere com o recebido? *', opcoes)];
    if (estado.conferido === false) linhas.push(...contagem());
    return [declarado, secao('Conferência', quadro(...linhas))];
  }

  /** "Não confere": conta dinheiro e moedas; havendo diferença, o motivo é obrigatório. Linhas sempre presentes (sem aparecer e sumir). */
  function contagem() {
    const resumo = el('p', 'caixa-diferenca');
    resumo.setAttribute('role', 'status');
    const linhaResumo = el('div', 'transferencia-linha transferencia-linha-resumo');
    linhaResumo.append(resumo);
    let linhaMoedas = null;
    let temResumo = false;
    const motivo = entrada('text', estado.motivo, { placeholder: 'Obrigatório se houver diferença', maxLength: 500 });
    motivo.oninput = () => { estado.motivo = motivo.value; };
    const atualizar = () => {
      const d = centavos(estado.dinheiro), m = centavos(estado.moedas);
      temResumo = d !== null && m !== null;
      if (!temResumo) { linhaResumo.remove(); return; }
      if (!linhaResumo.isConnected && linhaMoedas && linhaMoedas.parentNode) linhaMoedas.after(linhaResumo);
      const dif = d + m - (MALOTE.dinheiro + MALOTE.moedas);
      resumo.className = 'caixa-diferenca ' + (dif < 0 ? 'falta' : dif > 0 ? 'sobra' : 'bateu');
      resumo.textContent = dif ? (dif < 0 ? '▼ Falta de ' : '▲ Sobra de ') + moeda(Math.abs(dif)) + ' em relação ao declarado.' : '✓ Sem diferença em relação ao declarado.';
    };
    const dinheiro = (rotulo, chave) => {
      const i = C.mascaraDinheiro(entrada('text', estado[chave], { inputMode: 'decimal', placeholder: '0,00', required: true }));
      i.oninput = () => { estado[chave] = i.value; atualizar(); };
      return linhaDe(rotulo + ' *', i);
    };
    atualizar();
    const linhaDinheiroContado = dinheiro('Dinheiro físico contado (R$)', 'dinheiro');
    linhaMoedas = dinheiro('Moedas contadas (R$)', 'moedas');
    return [linhaDinheiroContado, linhaMoedas, ...(temResumo ? [linhaResumo] : []), linhaDe('Motivo da divergência', motivo)];
  }

  /** O identificador do caixa que vai nascer: CX-AAAAMMDD-<subgrupo>-NNN, o próximo número do dia para o subgrupo. */
  const codigoNovo = (sub) => R.codigoDoCaixa({ data: new Date(), subgrupo: sub.nome, existentes: C.estado.fechamentos.map((h) => h.codigo) });

  function tentarAbrir() {
    estado.tentou = true;
    if (bloqueios().length) { render(); tela.body.querySelector('.caixa-pendencias').scrollIntoView({ block: 'center' }); return; }
    const maquina = C.maquininhas().find((m) => m.id === estado.maquininha);
    if (!maquina) { estado.maquininha = ''; render(); return U.avisar('Essa máquina de cartão não está mais ativa. Escolha outra.'); }
    const maq = maquina.rotulo;
    const p = posto(); const g = grupoAtual(); const sub = subgrupoAtual();
    const hw = hardwareDoPosto(sub, p);
    const referencia = hw.faixa ? R.horarioDeReferencia(hw.faixa.abre, hw.faixa.fecha) : '';
    const contado = (centavos(estado.dinheiro) || 0) + (centavos(estado.moedas) || 0);
    // "Conferir e abrir caixa" já abre: sem diálogo de confirmação e sem tela de resumo, vai direto ao Turno (vendas do caixa).
    // A abertura É a primeira venda do PDV (HH:MM:SS); sem venda na API, a hora atual (P-66).
    const pelaPrimeiraVenda = Boolean(estado.pv && estado.pv.hora);
    const abertoEm = C.horaDeAbertura({ primeira: estado.pv ? estado.pv.hora : '', agora: C.hora(), piso: C.pisoCaixaAnterior(p.pdv) });
    const codigo = codigoNovo(sub);
    // O turno nasce no estado único: o saldo inicial é o declarado (confere) ou o contado (divergência).
    // "responsavel" guarda o operador (o usuário que entrou): é o campo que Turno, Fechamento e dossiê já leem; supervisor não existe mais na abertura.
    C.abrirCaixa({
      codigo, grupoId: g.id, grupoNome: g.nome, subgrupoId: sub.id, subgrupoNome: sub.nome, hardware: hw.nome, horarioReferencia: referencia, dataOperacao: hoje(),
      pdv: p.pdv, turno: p.turno, pelaPrimeiraVenda, fontePrimeiraVenda: estado.pv ? estado.pv.fonte : '', usuario: operador(), usuarioId: C.usuarioSessao().id, colaboradorId: C.usuarioSessao().colaboradorId, abertoEm,
      lacre: estado.lacre.trim(), maquininha: maq, maquininhaId: maquina.id,
      responsavel: operador(), supervisor: '',
      valorInicial: estado.conferido ? MALOTE.dinheiro + MALOTE.moedas : contado,
      divergencia: estado.conferido ? 0 : contado - (MALOTE.dinheiro + MALOTE.moedas),
      motivoDivergencia: estado.conferido ? '' : estado.motivo.trim(),
      lacresSangria: MALOTE.lacresSangria.slice(), lacreFechamento: MALOTE.lacreFechamento,
      contaId: p.contaId, maloteId: MALOTE.id,
      aCegas: sub.aCegas !== false, // fechamento às cegas ou normal: vem do cadastro do subgrupo (padrão às cegas, como sempre foi)
    });
    // Abrir é confirmar o recebimento: C.abrirCaixa recebe o malote pelo CONTADO e rompe o lacre.
    estado = novoEstado(); // o formulário não carrega o malote antigo para a próxima abertura
    render(); // quem voltar à Abertura com o caixa aberto vê o resumo dele
    U.avisar('Caixa ' + codigo + ' aberto às ' + abertoEm + '.');
    C.abrir('turno');
  }

  function renderAberto() {
    const e = C.estado;
    const a = e.abertura;
    const fechando = e.status === 'em_fechamento';
    const situacao = el('span', 'transferencia-linha-valor');
    situacao.append(U.situacao(fechando ? 'Aguardando conferência' : 'Aberto às ' + a.abertoEm, fechando ? 'atencao' : 'positivo'));
    const grupo = secao((fechando ? 'Vendas encerradas · ' : 'Caixa aberto · ') + a.pdv + ' · ' + a.turno,
      quadro(linha('Situação', situacao), linhaLeitura('Identificador do caixa', a.codigo), linhaLeitura('Grupo › subgrupo', a.grupoNome + ' › ' + a.subgrupoNome), linhaLeitura('Operador', a.responsavel), linhaLeitura('Lacre do malote', a.lacre)),
      U.nota(fechando ? 'O fechamento será a próxima tela da casca.' : 'Próximo passo: acompanhar o turno (resumo, sangria, PDV e vendas).'));
    const acoes = el('div', 'caixa-acoes');
    acoes.append(botao('Recomeçar a demonstração', () => { C.reiniciar(); render(); }, 'btn secondary'));
    if (!fechando) acoes.append(botao('Ir para o turno', () => C.abrir('turno'), 'btn'));
    tela.body.replaceChildren(formulario(grupo, acoes));
  }

  C.aoReiniciar(() => { estado = novoEstado(); });
  /** O posto escolhido na tela do grupo (vendas.js). Trocar de posto limpa o malote conferido para o posto anterior. */
  C.definirPosto = (g, s) => { if (estado.grupoId === g && estado.subgrupoId === s) return; estado.grupoId = g; estado.subgrupoId = s; limparMalote(); };
  C.registrar('abertura', abrir);
})();
