/*
 * Agenda — rotina (P-46, áudios do Rodrigo de 23/11/2026). Servidor: servidor/api/src/agenda/rotina.*.
 * - Configurações da Agenda (menu Agenda › Configurações da Agenda): o administrador liga cada conta ao colaborador
 *   do cadastro (o expediente passa a vir dos Horários/Escalas dele) e define, por pessoa, o expediente de reserva,
 *   se a Agenda abre fora dele e em quantos minutos parado o sistema sai (padrão 15). Cada pessoa vê a própria regra.
 * - Desempenho (aba da Agenda): no prazo, fora do prazo, não feitas, em aberto, resposta média e hora fora do
 *   expediente (sempre calculada, só relatório: P-46 item 6). Cada pessoa vê o seu; o administrador vê todos.
 * - Ícone roxo de agendar (barra de baixo, em toda tela): cria um compromisso ligado à tela aberta; a tarefa
 *   leva de volta a ela.
 * - Pedido agendado (Compras e Produção) que chega na hora vira tarefa na Agenda do responsável, que leva à tela
 *   do pedido; enviar o pedido conclui a tarefa.
 * - Regras por permissão (P-46 itens 1 e 2): pedido de produção enviado → "Lançar a produção" para quem tem
 *   "Lançar pedido e ordem de produção" (fecha quando o pedido fica pronto; sai se o pedido for cancelado);
 *   Período de Teste registrado → "Integração de <nome>" para quem cadastra colaboradores.
 * - Horários/Escalas → servidor: o aparelho calcula o dia a dia (trabalha/folga e horário) dos colaboradores ligados
 *   a contas e manda só isso (P-46 item 5; nada de nome nem anotação do dia).
 * - Sair do sistema depois do tempo parado (padrão 15 min; posto do caixa não sai). Mexer avisa o servidor.
 */
(function () {
  'use strict';
  const U = window.CicluzComprasUI;
  const A = window.CicluzAgendaDados;
  const D = window.CicluzAgendaDominio;
  const { el, botao, svg } = U;
  const COR = '#7c3aed';
  const COR_TEXTO = '#5520ad';
  const DIAS = [[1, 'Seg'], [2, 'Ter'], [3, 'Qua'], [4, 'Qui'], [5, 'Sex'], [6, 'Sáb'], [0, 'Dom']];
  const FORA = [['permitir', 'Pode usar fora do expediente'], ['bloquear', 'Só no expediente (bloqueia fora dele)']];
  const PADRAO_PARADO = 15;
  const SAI_PARADO = [['sim', 'Sim, depois do tempo parado'], ['nao', 'Nunca sai sozinho']];
  /** Telas dos pedidos (o mesmo endereço que o rotas.js grava ao abrir pelo menu). */
  const TELA_PEDIDO_COMPRA = { endereco: '#/saidas-mercadorias/lancamentos/compras-solicitacao', titulo: 'MER - Pedido de Compra' };
  const TELA_PEDIDO_PRODUCAO = { endereco: '#/saidas-mercadorias/lancamentos-producao/producao-pedidos', titulo: 'MER - Pedidos de Produção' };
  const TELA_MAPA_PRODUCAO = { endereco: '#/saidas-mercadorias/lancamentos-producao/producao-mapa', titulo: 'MER - Mapa de Produção' };
  const TELA_PERIODO_TESTE = { endereco: '#/gestao-de-pessoas/lancamentos/trial', titulo: 'DES - Período de Teste' };
  const SUBTAREFAS_INTEGRACAO = ['Conferir documentos', 'Entregar uniforme', 'Treinamento/integração'];

  const perfil = () => (window.CicluzSessao && window.CicluzSessao.perfil) || null;
  const ehAdmin = () => Boolean(perfil() && perfil().papel === 'administrador');
  const minutosTexto = (m) => (m >= 60 ? Math.floor(m / 60) + ' h' + (m % 60 ? ' ' + (m % 60) + ' min' : '') : m + ' min');
  const descricaoDias = (dias) => {
    const nomes = DIAS.filter(([d]) => dias.includes(d)).map(([, n]) => n.toLowerCase());
    return nomes.length === 7 ? 'todos os dias' : nomes.join(', ');
  };
  const resumoExpediente = (c) => (c.expedienteInicio ? descricaoDias(c.expedienteDias) + ', das ' + c.expedienteInicio + ' às ' + c.expedienteFim : 'Sem expediente definido');

  /* ================= Configurações da Agenda ================= */
  let tela = null;
  function garantirTela() {
    if (tela) return tela;
    tela = U.criarTela({
      id: 'agenda-config-view', titulo: 'Configurações da Agenda', caminho: 'Agenda · Atividades / Configurações da Agenda', icone: 'agenda',
      voltar: () => { if (typeof returnToNavigation === 'function') returnToNavigation(); }, cor: COR, corTexto: COR_TEXTO, classe: 'agenda-view agenda-config-view',
    });
    return tela;
  }
  function abrirConfiguracoes() {
    garantirTela().ativar();
    renderConfiguracoes();
  }

  /* Configurações no padrão "linha por linha" da Nova Transferência (P-53): grupos com título pequeno e quadro de linhas. */
  const pecas = () => window.CicluzTransferencias.pecas;
  const SETA = '<path d="m9 6 6 6-6 6"/>';
  function linhaQueLeva(rotulo, resumo, aoToque, classe = '') {
    const b = el('button', 'transferencia-linha transferencia-linha-acao agenda-linha-leva' + (classe ? ' ' + classe : ''));
    b.type = 'button';
    const valor = el('span', 'transferencia-linha-valor', resumo);
    const seta = el('span', 'transferencia-seta');
    seta.setAttribute('aria-hidden', 'true');
    seta.innerHTML = svg(SETA);
    b.append(el('span', 'transferencia-linha-rotulo', rotulo), valor, seta);
    b.onclick = aoToque;
    return b;
  }
  const leitura = (rotulo, valor) => pecas().linha(rotulo, el('span', 'transferencia-linha-valor', valor));

  async function renderConfiguracoes() {
    const body = tela.body;
    body.replaceChildren(U.nota('Carregando…'));
    if (!A.conectado()) { body.replaceChildren(U.vazio('As configurações da Agenda ficam no servidor.', 'Entre com seu usuário para ver.')); return; }
    const minha = await A.minhaConfig();
    body.replaceChildren();
    if (minha.erro) { body.append(U.situacao(minha.erro, 'negativo')); return; }
    const P = pecas();
    const corpo = el('div', 'transferencia-tela transferencia-corpo agenda-form agenda-config');
    body.append(corpo);
    const m = minha.dados;
    const sua = P.secao('A sua Agenda', P.quadro(
      leitura('Expediente', m.descricaoExpediente),
      leitura('Fora do expediente', m.foraExpediente === 'bloquear' ? 'Fecha fora do expediente' : 'Abre a qualquer hora'),
      leitura('Sair sozinho', m.inatividadeEfetivaMinutos ? 'Depois de ' + minutosTexto(m.inatividadeEfetivaMinutos) + ' sem mexer' : 'Nunca sai sozinho'),
    ));
    if (m.bloqueadaAgora) sua.append(U.situacao('Agora você está fora do expediente: a Agenda abre de novo no horário.', 'atencao'));
    sua.append(U.nota(ehAdmin() ? 'Você é administrador: mude a sua regra na lista abaixo.' : 'Quem muda estas regras é o administrador.'));
    // Perfil comportamental (0022): a própria pessoa responde o questionário (a tela dos perfis fica em Configurações › Diversos).
    if (window.CicluzPerfis) {
      const meuPerfil = el('button', 'transferencia-linha transferencia-linha-acao');
      meuPerfil.type = 'button';
      meuPerfil.append(el('span', 'transferencia-linha-rotulo', 'Meu perfil comportamental: responder o questionário'));
      meuPerfil.onclick = () => window.CicluzPerfis.questionario();
      sua.append(P.quadro(meuPerfil));
    }
    corpo.append(sua);
    if (!ehAdmin()) return;

    const [r, c] = await Promise.all([A.configs(), A.contasEColaboradores()]);
    if (r.erro || c.erro) { corpo.append(U.situacao(r.erro || c.erro, 'negativo')); return; }
    const colaboradorDe = new Map(c.dados.contas.map((x) => [x.usuarioId, x.colaboradorId]));
    const linhas = r.dados.pessoas.filter((p) => p.ativo).map((p) => {
      const pessoa = { ...p, colaboradorId: colaboradorDe.get(p.usuarioId) || '' };
      const nomeColab = pessoa.colaboradorId && colaboradoresDoAparelho().find((x) => x.id === pessoa.colaboradorId);
      const det = [pessoa.colaboradorId ? 'Escala de ' + (nomeColab ? nomeColab.name : 'colaborador ligado') : resumoExpediente(p)];
      if (p.foraExpediente === 'bloquear') det.push('bloqueia fora do expediente');
      det.push(p.saiPorTempoParado === false ? 'nunca sai sozinho' : 'sai em ' + minutosTexto(p.inatividadeMinutos || PADRAO_PARADO) + ' parado');
      const l = linhaQueLeva(p.nome, det.join(' · '), () => editarConfig(pessoa), 'agenda-config-linha');
      l.setAttribute('aria-label', 'Configurar a Agenda de ' + p.nome);
      return l;
    });
    corpo.append(P.secao('Pessoas', P.quadro(...linhas), U.nota('Ligue cada pessoa ao colaborador do cadastro: o expediente passa a vir dos Horários/Escalas dele. Sem colaborador ligado, vale o expediente escrito aqui. A hora fora do expediente aparece no Desempenho e não vai para a folha de pagamento.')));

    // Telas em que o ícone roxo de agendar aparece (P-53): o administrador decide.
    await carregarTelasIcone();
    const todas = telasDoMenu();
    const ligadas = todas.filter((t) => iconeLigado(t.endereco)).length;
    corpo.append(P.secao('Ícone de agendar', P.quadro(linhaQueLeva('Telas com o ícone', ligadas + ' de ' + todas.length, () => escolherTelas())),
      U.nota('O ícone roxo da barra de baixo cria uma tarefa ligada à tela aberta (com repetição e, onde a tela conta, a ação que conclui sozinha). Começa ligado em todas, menos nos formulários de lançamento.')));
  }

  /** Lista de todas as telas do menu, por origem, com Sim/Não do ícone de agendar. Grava cada mudança na hora. */
  function escolherTelas() {
    const P = pecas();
    U.dialogo({
      titulo: 'Telas com o ícone de agendar', cor: COR, corTexto: COR_TEXTO, classe: 'agenda-dialog agenda-sub-janela',
      aoFechar: () => renderConfiguracoes(),
      montar: (form, dlg) => {
        const repetido = dlg.querySelector('.compras-dialog-sub');
        if (repetido) repetido.remove();
        const corpo = el('div', 'transferencia-tela transferencia-corpo agenda-form');
        form.append(corpo);
        const porOrigem = new Map();
        telasDoMenu().forEach((t) => { const k = t.origem + ' · ' + t.secao; porOrigem.set(k, [...(porOrigem.get(k) || []), t]); });
        porOrigem.forEach((telas, origem) => {
          corpo.append(P.secao(origem, P.quadro(...telas.map((t) => {
            const chave = P.chave(t.titulo, iconeLigado(t.endereco), ['Sim', 'Não'], async (sim) => {
              const r = await A.definirTelaIcone(t.endereco, sim);
              if (r.erro) { U.avisar(r.erro); return; }
              excecoesIcone[t.endereco] = sim;
              aplicarIcone();
            });
            const l = P.linha(t.titulo, chave);
            l.title = t.secao;
            return l;
          }))));
        });
        corpo.append(U.nota('Cada mudança vale na hora, para todas as pessoas.'));
        return {};
      },
    });
  }

  /** Colaboradores do cadastro deste aparelho (o cadastro não vai para o servidor: P-11). */
  function colaboradoresDoAparelho() {
    try { return (window.CicluzPeople && window.CicluzPeople.selectable()) || []; } catch { return []; }
  }

  function editarConfig(p) {
    let dias = new Set(p.expedienteDias);
    const P = pecas();
    U.dialogo({
      titulo: 'Agenda de ' + p.nome,
      cor: COR,
      corTexto: COR_TEXTO,
      classe: 'agenda-dialog',
      rotuloSalvar: 'Salvar configuração',
      montar: (form, dlg) => {
        const repetido = dlg.querySelector('.compras-dialog-sub');
        if (repetido) repetido.remove();
        const corpo = el('div', 'transferencia-tela transferencia-corpo agenda-form');
        form.append(corpo);
        const grupoDias = el('div', 'compras-chips agenda-dias');
        grupoDias.setAttribute('role', 'group');
        grupoDias.setAttribute('aria-label', 'Dias do expediente');
        const desenharDias = () => grupoDias.replaceChildren(...DIAS.map(([d, nome]) => {
          const b = botao(nome, () => { if (dias.has(d)) dias.delete(d); else dias.add(d); desenharDias(); }, 'compras-chip' + (dias.has(d) ? ' ativo' : ''));
          b.setAttribute('aria-pressed', String(dias.has(d)));
          return b;
        }));
        desenharDias();
        const inicio = U.campoHora({ rotulo: 'Início do expediente', valor: p.expedienteInicio || '' });
        const fim = U.campoHora({ rotulo: 'Fim do expediente', valor: p.expedienteFim || '' });
        const fora = U.seletor(FORA, p.foraExpediente);
        const parado = U.roletaNumero({ rotulo: 'Sair do sistema depois de quantos minutos parado', titulo: 'Minutos parado', min: 1, max: 480, valor: p.inatividadeMinutos ? String(p.inatividadeMinutos) : '' });
        parado.input.placeholder = 'Padrão: ' + PADRAO_PARADO + ' min';
        // Quem o administrador escolhe que nunca sai sozinho (Zé, 25/11/2026): o tempo fica guardado, sem efeito.
        const sai = U.seletor(SAI_PARADO, p.saiPorTempoParado === false ? 'nao' : 'sim');
        const linhaParado = P.linhaDe('Minutos parado', parado.input);
        parado.input.setAttribute('aria-label', 'Sair do sistema depois de quantos minutos parado');
        linhaParado.append(parado.painel);
        P.abreAoTocarNaLinha(linhaParado, parado.input, parado.painel);
        const linhaSai = P.linhaDe('Sair sozinho por tempo parado', sai);
        // A linha dos minutos só existe com "Sim" (a linha tem display:flex: entra e sai do quadro, sem hidden).
        const mostrarParado = () => { if (sai.value === 'nao') linhaParado.remove(); else if (!linhaParado.isConnected && linhaSai.parentElement) linhaSai.after(linhaParado); };
        sai.addEventListener('change', mostrarParado);
        const eu = perfil() && perfil().usuarioId === p.usuarioId;
        if (eu) { fora.value = 'permitir'; fora.disabled = true; }
        /*
         * Colaborador ligado à conta: só para ver aqui. Ligar e trocar é num lugar só, Configurações › Pessoas com Acesso
         * (30/11/2026: eram dois caminhos para o mesmo campo; ficou o da conta, que já exige o colaborador ao criar).
         */
        const ligado = colaboradoresDoAparelho().find((x) => x.id === p.colaboradorId);
        const nomeColab = !p.colaboradorId ? 'Nenhum: usa o expediente abaixo' : ligado ? ligado.name + (ligado.jobName ? ' · ' + ligado.jobName : '') : 'Colaborador ligado (o cadastro não está neste aparelho)';
        const irContas = el('button', 'transferencia-linha transferencia-linha-acao agenda-ir-contas');
        irContas.type = 'button';
        irContas.append(el('span', 'transferencia-linha-rotulo', 'Ligar ou trocar em Pessoas com Acesso'));
        irContas.onclick = () => { document.querySelectorAll('dialog[open]').forEach((d) => d.close()); if (window.CicluzAcessos) window.CicluzAcessos.abrir('usuarios'); };
        corpo.append(
          P.secao('Colaborador', P.quadro(P.linha('Colaborador do cadastro', el('span', 'transferencia-linha-valor', nomeColab)), irContas),
            U.nota('Com colaborador, o expediente de cada dia vem dos Horários/Escalas dele. O de baixo vale só nos dias sem escala.')),
          P.secao('Expediente', P.quadro(
            P.linha('Dias', grupoDias),
            P.abreAoTocarNaLinha(P.linha('Início', inicio.caixa, inicio.painel), inicio.input, inicio.painel),
            P.abreAoTocarNaLinha(P.linha('Fim', fim.caixa, fim.painel), fim.input, fim.painel),
          )),
          P.secao('Regras', P.quadro(P.linhaDe('Fora do expediente', fora), linhaSai, linhaParado),
            U.nota((eu ? 'Você não pode bloquear a sua própria Agenda. ' : 'Bloqueado: fora do horário a Agenda e o chat não abrem. ') + 'Minutos vazios = o padrão de ' + PADRAO_PARADO + '. Posto do caixa nunca sai sozinho.')),
        );
        mostrarParado();
        return { inicio: inicio.input, fim: fim.input, fora, parado: parado.input, sai };
      },
      salvar: async (c) => {
        const corpo = {
          expedienteDias: [...dias].sort(), expedienteInicio: c.inicio.value, expedienteFim: c.fim.value,
          foraExpediente: c.fora.value, inatividadeMinutos: c.parado.value ? Number(c.parado.value) : null, saiPorTempoParado: c.sai.value !== 'nao',
        };
        // As mesmas regras do servidor, com a mensagem antes de mandar.
        if (Boolean(corpo.expedienteInicio) !== Boolean(corpo.expedienteFim)) return 'Informe o início e o fim do expediente, ou nenhum dos dois.';
        if (corpo.expedienteInicio && corpo.expedienteFim <= corpo.expedienteInicio) return 'O fim do expediente deve ser depois do início.';
        if (corpo.expedienteInicio && !corpo.expedienteDias.length) return 'Marque os dias do expediente.';
        if (!corpo.expedienteInicio && corpo.foraExpediente === 'bloquear' && !p.colaboradorId) return 'Para bloquear fora do expediente, informe o expediente ou ligue o colaborador (em Pessoas com Acesso).';
        if (corpo.inatividadeMinutos !== null && !(corpo.inatividadeMinutos >= 1 && corpo.inatividadeMinutos <= 480 && Number.isInteger(corpo.inatividadeMinutos))) return 'Minutos parado: um número inteiro de 1 a 480.';
        const r = await A.salvarConfig(p.usuarioId, corpo);
        if (r.erro) return r.erro;
        U.avisar('Configuração salva.');
        renderConfiguracoes();
        return undefined;
      },
    });
  }

  /* ================= Desempenho (aba da Agenda) ================= */
  // Quadro "Período" (atalhos + datas) e um cartão por pessoa: iniciais, % no prazo em destaque, barra com legenda,
  // os quatro indicadores no desenho dos da Agenda (Para hoje, Programados…) e a linha de apoio.
  const periodo = { de: '', ate: '', atalho: 'mes' };
  const ICONES_DESEMPENHO = {
    'no-prazo': '<path d="M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18ZM8 12l3 3 5-6"/>',
    'fora-prazo': '<path d="M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18ZM12 7v5l3 2"/>',
    'nao-feitas': '<path d="M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18ZM9 9l6 6M15 9l-6 6"/>',
    'em-aberto': '<path d="M7 3h10M7 21h10M8 3c0 5 8 5 8 9s-8 4-8 9M16 3c0 5-8 5-8 9s8 4 8 9"/>',
  };
  const iniciais = (nome) => String(nome || '?').split(/\s+/).filter((p) => /^[A-Za-zÀ-ÿ]/.test(p)).slice(0, 2).map((p) => p[0].toUpperCase()).join('') || '?';
  function mesAtual() {
    const hoje = D.isoData(new Date());
    const de = hoje.slice(0, 8) + '01';
    return { de, ate: D.somarDias(D.somarMeses(de, 1), -1) };
  }
  function aplicarAtalho(v) {
    const hoje = D.isoData(new Date());
    if (v === 'mes') Object.assign(periodo, mesAtual());
    else if (v === 'anterior') Object.assign(periodo, { de: D.somarMeses(mesAtual().de, -1), ate: D.somarDias(mesAtual().de, -1) });
    else if (v === '7') Object.assign(periodo, { de: D.somarDias(hoje, -6), ate: hoje });
    periodo.atalho = v;
  }
  function renderDesempenho(body) {
    if (!periodo.de) aplicarAtalho('mes');
    const tela = el('div', 'agenda-desempenho');

    // Período
    const quadro = U.secao(ehAdmin() ? 'Desempenho da equipe' : 'O seu desempenho');
    const filtros = el('div', 'agenda-desempenho-periodo');
    const de = U.entrada('date', periodo.de);
    const ate = U.entrada('date', periodo.ate);
    const atalhos = U.chips([['mes', 'Este mês'], ['anterior', 'Mês passado'], ['7', 'Últimos 7 dias']], periodo.atalho, (v) => {
      aplicarAtalho(v);
      de.value = periodo.de;
      ate.value = periodo.ate;
      carregar();
    });
    atalhos.setAttribute('aria-label', 'Período');
    const datas = el('div', 'agenda-desempenho-datas');
    datas.append(U.campo('De', de), U.campo('Até', ate));
    filtros.append(atalhos, datas);
    quadro.append(filtros);
    const mudou = () => {
      if (!de.value || !ate.value) return;
      Object.assign(periodo, { de: de.value, ate: ate.value, atalho: '' });
      atalhos.atualizar('');
      carregar();
    };
    de.addEventListener('change', mudou);
    ate.addEventListener('change', mudou);

    const resultado = el('div', 'agenda-desempenho-lista');
    resultado.setAttribute('aria-live', 'polite');
    tela.append(quadro, resultado, U.nota('Conta os compromissos com data no período em que a pessoa é responsável. No prazo = concluído até o término do compromisso (sem término, até o fim do dia). Hora fora do expediente: só registro, não vai para a folha.'));
    body.append(tela);

    async function carregar() {
      if (!A.conectado()) { resultado.replaceChildren(U.vazio('O desempenho vem do servidor.', 'Entre com seu usuário para ver.')); return; }
      if (periodo.ate < periodo.de) { resultado.replaceChildren(U.situacao('O fim do período deve ser depois do início.', 'atencao')); return; }
      resultado.replaceChildren(U.nota('Carregando…'));
      const r = await A.desempenho(periodo.de, periodo.ate);
      if (r.erro) { resultado.replaceChildren(U.situacao(r.erro, 'negativo')); return; }
      const pessoas = r.dados.pessoas;
      if (!pessoas.length) { resultado.replaceChildren(U.vazio('Nada no período.', 'Ninguém tinha compromisso como responsável nessas datas.')); return; }
      resultado.replaceChildren(...pessoas.map(cartao));
    }
    carregar();
  }

  function cartao(p) {
    const feitas = p.noPrazo + p.foraDoPrazo;
    const pct = feitas ? Math.round((p.noPrazo / feitas) * 100) : null;
    const sec = el('section', 'compras-secao agenda-desempenho-cartao');

    const cab = el('div', 'compras-secao-cab agenda-desempenho-cab');
    const quem = el('div', 'agenda-desempenho-quem');
    const av = el('span', 'agenda-avatar', iniciais(p.nome));
    av.setAttribute('aria-hidden', 'true');
    const nome = el('div', 'agenda-desempenho-nome');
    nome.append(el('h3', null, p.nome), el('small', null, p.recebidas + (p.recebidas === 1 ? ' compromisso recebido' : ' compromissos recebidos')));
    quem.append(av, nome);
    const destaque = el('div', 'agenda-desempenho-pct');
    destaque.append(el('b', null, pct === null ? '—' : pct + '%'), el('small', null, pct === null ? 'nada concluído' : 'no prazo'));
    cab.append(quem, destaque);

    const partes = [['no-prazo', 'No prazo', p.noPrazo], ['fora-prazo', 'Fora do prazo', p.foraDoPrazo], ['nao-feitas', 'Não feitas', p.naoFeitas], ['em-aberto', 'Em aberto', p.emAberto]];
    const barra = el('div', 'agenda-desempenho-barra');
    barra.setAttribute('role', 'img');
    barra.setAttribute('aria-label', partes.map(([, t, n]) => n + ' ' + t.toLowerCase()).join(', '));
    partes.forEach(([k, , n]) => { if (!n) return; const s = el('span', 'agenda-desempenho-parte ' + k); s.style.flexGrow = String(n); barra.append(s); });

    const indicadores = el('div', 'compras-indicadores agenda-desempenho-indicadores');
    partes.forEach(([k, t, n]) => {
      const c = el('div', 'compras-indicador agenda-automatica agenda-desempenho-indicador d-' + k);
      const i = el('span', 'agenda-automatica-icone');
      i.innerHTML = svg(ICONES_DESEMPENHO[k]);
      c.append(i, el('b', null, String(n)), el('small', null, t));
      indicadores.append(c);
    });

    const apoio = el('dl', 'agenda-desempenho-apoio');
    const item = (t, v) => { const d = el('div'); d.append(el('dt', null, t), el('dd', null, v)); apoio.append(d); };
    item('Resposta média', p.tempoMedioRespostaHoras === null ? '—' : String(p.tempoMedioRespostaHoras).replace('.', ',') + ' h');
    item('Fora do expediente', minutosTexto(p.minutosForaExpediente) + (p.diasForaSemExpediente ? ' + ' + p.diasForaSemExpediente + (p.diasForaSemExpediente === 1 ? ' dia de folga' : ' dias de folga') : ''));
    // Separado pela remuneração escolhida no compromisso/atividade (0018). Só registro: não vai para a folha.
    const RG = window.CicluzAgendaRegras;
    Object.entries(p.minutosPorRemuneracao || {}).filter(([, m]) => m > 0).forEach(([k, m]) => item('· ' + RG.nomeRemuneracao(k), minutosTexto(m)));

    const corpo = el('div', 'agenda-desempenho-corpo');
    corpo.append(barra, indicadores, apoio);
    sec.append(cab, corpo);
    return sec;
  }

  /* ================= Ícone roxo de agendar (em toda tela) ================= */
  /** Endereço e nome da tela aberta agora (o rotas.js guarda o caminho dos cliques). */
  function telaAtual() {
    const R = window.CicluzRotas;
    const rota = R ? R.atual() : [];
    if (!rota.length || rota[0] === 'agenda') return null;
    const nome = (document.getElementById('title') || {}).textContent || (document.getElementById('crumb') || {}).textContent || '';
    return { endereco: R.montarEndereco(rota), titulo: nome.trim().slice(0, 120) || 'Tela do sistema' };
  }
  function agendarDaTela() {
    const t = telaAtual();
    if (!t) return U.avisar('Abra uma tela do sistema para agendar uma tarefa ligada a ela.');
    if (A.situacao === 'fora-expediente') return U.avisar(A.motivoBloqueio);
    if (A.situacao !== 'servidor') return U.avisar(A.situacao === 'nao-transferida' ? 'A Agenda ainda está indo para o servidor.' : 'A Agenda precisa do servidor: entre com seu usuário e tente de novo.');
    window.CicluzAgenda.novo({ vinculoTela: t.endereco, vinculoTitulo: t.titulo, titulo: t.titulo });
  }
  function abrirTela(endereco) {
    if (!endereco || !window.CicluzRotas) return;
    document.querySelectorAll('dialog[open]').forEach((d) => d.close());
    window.CicluzRotas.abrir(endereco);
  }

  /* ================= Pedido agendado vira tarefa (Compras e Produção) ================= */
  const ehConta = (id) => Boolean(id) && !/^u-/.test(id);
  /** O pedido de compra agendado chegou na hora: tarefa na Agenda do responsável, que leva à tela do pedido. */
  function tarefaDoPedidoDeCompra({ ocorrenciaId, grupo, data, hora, responsavelId }) {
    if (!ehConta(responsavelId)) return;
    A.tarefaDeTela({
      vinculoRef: 'compras:oc:' + ocorrenciaId, vinculoTela: TELA_PEDIDO_COMPRA.endereco, vinculoTitulo: TELA_PEDIDO_COMPRA.titulo,
      titulo: 'Fazer o pedido de compra' + (grupo ? ': ' + grupo : ''), data, hora,
      notas: 'Agendado em MER - Agenda de Pedidos. Abra a tela, confira as quantidades e envie o pedido: a tarefa é concluída sozinha.',
      responsaveis: [responsavelId],
    });
  }
  const pedidoDeCompraFeito = (ocorrenciaId) => { A.concluirPorVinculo('compras:oc:' + ocorrenciaId); };
  function tarefaDoPedidoDeProducao({ pedidoId, numero, data, hora, responsavelId }) {
    if (!ehConta(responsavelId)) return;
    A.tarefaDeTela({
      vinculoRef: 'producao:pp:' + pedidoId, vinculoTela: TELA_PEDIDO_PRODUCAO.endereco, vinculoTitulo: TELA_PEDIDO_PRODUCAO.titulo,
      titulo: 'Fazer o pedido de produção' + (numero ? ' nº ' + numero : ''), data, hora,
      notas: 'Agendado em Agenda de Produção. Abra a tela, confira as quantidades e envie à produção: a tarefa é concluída sozinha.',
      responsaveis: [responsavelId],
    });
  }
  const pedidoDeProducaoFeito = (pedidoId) => { A.concluirPorVinculo('producao:pp:' + pedidoId); };

  /* ================= Regras por permissão (P-46 itens 1 e 2) ================= */
  // O servidor escolhe quem recebe (todas as contas ativas com a permissão) e recusa quem dispara sem ela.
  /** Pedido de produção enviado: "Lançar a produção" para quem tem "Lançar pedido e ordem de produção". */
  function producaoParaLancar({ pedidoId, numero, data, hora }) {
    A.tarefaDeTela({
      vinculoRef: 'producao:lancar:' + pedidoId, vinculoTela: TELA_MAPA_PRODUCAO.endereco, vinculoTitulo: TELA_MAPA_PRODUCAO.titulo,
      titulo: 'Lançar a produção do pedido' + (numero ? ' nº ' + numero : ''), data: data || '', hora: hora || '',
      notas: 'Abra o Mapa de Produção e lance o que foi produzido em cima do pedido: a tarefa é concluída sozinha quando o pedido fica pronto.',
      paraQuemTem: 'producao_lancar',
    });
  }
  const producaoLancada = (pedidoId) => { A.concluirPorVinculo('producao:lancar:' + pedidoId); };
  const producaoCancelada = (pedidoId) => { A.cancelarPorVinculo('producao:lancar:' + pedidoId); };
  /** Período de Teste registrado: "Integração de <nome>" para quem cadastra colaboradores. Ligação pelo id. */
  function integracaoDoColaborador({ colaboradorId, nome, inicio }) {
    if (!colaboradorId) return;
    A.tarefaDeTela({
      vinculoRef: 'pessoas:integracao:' + colaboradorId, vinculoTela: TELA_PERIODO_TESTE.endereco, vinculoTitulo: TELA_PERIODO_TESTE.titulo,
      titulo: 'Integração de ' + String(nome || 'colaborador novo').slice(0, 180), data: inicio || '',
      notas: 'Colaborador novo começando o Período de Teste. Marque cada passo quando for feito.',
      paraQuemTem: 'pessoas_editar', subtarefas: SUBTAREFAS_INTEGRACAO,
    });
  }

  /* ================= Horários/Escalas → servidor (P-46 item 5) ================= */
  // O cálculo do dia é o da tela de Horários/Escalas (fonte única: CicluzJornada.dayInfo/shiftFor). Vai só o
  // resultado — trabalha ou folga e o horário — dos colaboradores ligados a contas. Dia sem escala não vai
  // (vale o expediente das Configurações da Agenda). Só manda quando mudou (marca no aparelho).
  const MARCA_ESCALA = 'cicluz-agenda-escala-enviada-v1';
  const podeMandarEscala = () => ehAdmin() || Boolean(perfil() && (perfil().permissoes || []).includes('pessoas_editar'));
  let enviandoEscala = null;
  function diasDaEscala(colaboradorId, de, ate) {
    const J = window.CicluzJornada;
    const dias = [];
    for (let dia = de; dia <= ate; dia = D.somarDias(dia, 1)) {
      const info = J.dayInfo(colaboradorId, dia);
      if (info.work === null || info.work === undefined) continue;
      if (!info.work) { dias.push({ dia, trabalha: false }); continue; }
      const t = J.shiftFor(colaboradorId, dia, info.slot);
      const inicio = t && t.shift && t.shift.start, fim = t && t.shift && t.shift.end;
      if (inicio && fim && inicio !== fim) dias.push({ dia, trabalha: true, inicio, fim });
    }
    return dias;
  }
  async function mandarEscalas(forcar) {
    if (!A.conectado() || !podeMandarEscala() || !window.CicluzJornada) return;
    const r = await A.contasEColaboradores();
    if (r.erro) return;
    const ligados = [...new Set(r.dados.contas.map((c) => c.colaboradorId).filter(Boolean))];
    if (!ligados.length) return;
    const hoje = D.isoData(new Date());
    const de = D.somarDias(hoje, -31), ate = D.somarDias(hoje, 62);
    try { window.CicluzJornada.load(); } catch { /* lê o que já está carregado */ }
    // Aparelho sem a escala (celular, computador: ela só mora no iPad) não manda nada — não pode apagar a do servidor.
    const escala = window.CicluzJornada.get && window.CicluzJornada.get();
    if (!escala || !(escala.links || []).length) return;
    const colaboradores = ligados.map((colaboradorId) => ({ colaboradorId, dias: diasDaEscala(colaboradorId, de, ate) })).filter((c) => c.dias.length);
    if (!colaboradores.length) return;
    const corpo = { de, ate, colaboradores };
    // Marca curta do que foi mandado (não guarda os horários de novo no aparelho).
    const marca = [...JSON.stringify(corpo)].reduce((h, ch) => (Math.imul(h, 31) + ch.charCodeAt(0)) | 0, 7).toString(36);
    let anterior = '';
    try { anterior = localStorage.getItem(MARCA_ESCALA) || ''; } catch { /* sem armazenamento: manda */ }
    if (!forcar && anterior === marca) return;
    const e = await A.enviarExpedientes(corpo);
    if (!e.erro) { try { localStorage.setItem(MARCA_ESCALA, marca); } catch { /* manda de novo da próxima vez */ } }
  }
  function enviarEscalas(forcar) {
    if (enviandoEscala) return enviandoEscala;
    enviandoEscala = mandarEscalas(forcar).catch(() => undefined).finally(() => { enviandoEscala = null; });
    return enviandoEscala;
  }


  /* ================= Ações programadas por tela (P-53, áudio do Rodrigo de 25/11/2026) ================= */
  // A tarefa ligada a uma tela pode esperar uma ação (e a quantidade): ao chegar na quantidade, conclui sozinha.
  // - Compras e Produção contam atos com nome: o serviço de cada uma chama contarSe quando o ato dá certo.
  // - Toda tela do menu conta a ação geral "Salvar algo nesta tela" (Zé, 26/11/2026), sem mexer no código das telas
  //   dos outros: conta quando a pessoa mexe na tela e, logo depois, algo é salvo (no aparelho ou no servidor).
  const TELA_PRODUTOS = '#/saidas-mercadorias/cadastros-geral/compras-produtos';
  const ACAO_GERAL = 'tela:salvar';
  // Chave: o último pedaço do endereço da tela (o card do menu).
  const ACOES_POR_TELA = {
    // Rótulos com os verbos padronizados (Rodrigo, 27/11/2026: Cadastrar, Lançar/criar, Editar, Ativar, Inativar,
    // Conferir; P-58). Os ids não mudam (estão gravados nas atividades). grupo: a tela sabe o grupo do que foi feito.
    'compras-produtos': [
      { id: 'produtos:cadastrar', rotulo: 'Cadastrar produto', grupo: true },
      { id: 'produtos:alterar', rotulo: 'Editar produto', grupo: true },
      { id: 'produtos:excluir', rotulo: 'Inativar produto', grupo: true },
      // "Ativar" (verbo da lista do Rodrigo, 30/11/2026): produto inativo que volta a ativo.
      { id: 'produtos:ativar', rotulo: 'Ativar produto', grupo: true },
    ],
    'compras-agendamento': [{ id: 'compras:agendar', rotulo: 'Lançar/criar agendamento de pedido' }],
    'compras-solicitacao': [{ id: 'compras:enviar-pedido', rotulo: 'Lançar/criar pedido de compra' }],
    'compras-cotacao': [
      { id: 'compras:aceitar-oferta', rotulo: 'Aceitar oferta de fornecedor' },
      { id: 'compras:pedido-urgente', rotulo: 'Fazer pedido urgente' },
      { id: 'compras:encerrar-cotacao', rotulo: 'Encerrar cotação' },
    ],
    'compras-pedidos': [{ id: 'compras:receber', rotulo: 'Conferir pedido recebido' }],
    'compras-conferencias': [
      { id: 'compras:concluir-contagem', rotulo: 'Concluir contagem de estoque' },
      { id: 'compras:aprovar-contagem', rotulo: 'Aprovar contagem de estoque' },
      { id: 'compras:agendar-contagem', rotulo: 'Lançar/criar agendamento de contagem' },
    ],
    'compras-cadastro': [
      { id: 'compras:preco-base', rotulo: 'Editar preço-base' },
      { id: 'compras:vincular', rotulo: 'Ligar fornecedor a produto' },
    ],
    'producao-agendamento': [{ id: 'producao:agendar', rotulo: 'Lançar/criar agendamento de produção' }],
    'producao-pedidos': [
      { id: 'producao:enviar-pedido', rotulo: 'Lançar/criar pedido de produção' },
      { id: 'producao:pedido-extra', rotulo: 'Lançar/criar pedido extra' },
      { id: 'producao:aprovar-reposicao', rotulo: 'Aprovar reposição' },
    ],
    'producao-mapa': [{ id: 'producao:concluir-etapa', rotulo: 'Concluir etapa da produção' }],
    'producao-abastecimento': [
      { id: 'producao:abastecer', rotulo: 'Abastecer a loja' },
      { id: 'producao:conferir-loja', rotulo: 'Conferir a chegada na loja' },
    ],
    'producao-fichas': [{ id: 'producao:salvar-ficha', rotulo: 'Editar ficha técnica' }],
    'producao-produtos': [{ id: 'producao:configurar-produto', rotulo: 'Editar produto da produção' }],
    'producao-custos': [{ id: 'producao:parametros', rotulo: 'Editar parâmetros de custo' }],
    'producao-locais': [
      { id: 'producao:salvar-local', rotulo: 'Cadastrar ou editar local de produção' },
      { id: 'producao:regras-vinculo', rotulo: 'Editar regra por vínculo' },
      { id: 'producao:equipe', rotulo: 'Editar a equipe da produção' },
    ],
  };
  const ehTelaDoMenu = (endereco) => /^#\/(?!agenda\/)[a-z0-9-]+\/./.test(String(endereco || ''));
  const acoesDaTela = (endereco) => (ehTelaDoMenu(endereco)
    ? [...(ACOES_POR_TELA[String(endereco).split('/').pop()] || []), { id: ACAO_GERAL, rotulo: 'Salvar algo nesta tela' }]
    : []);
  /** A ação sabe o grupo do que foi feito (Produtos)? Então a atividade pode pedir um grupo. */
  const acaoTemGrupo = (acao) => Object.values(ACOES_POR_TELA).some((l) => l.some((x) => x.id === acao && x.grupo));
  /** Nome do grupo ("g" ou "g|s") de MER - Grupos de Mercadorias, como no Compras. */
  function nomeDoGrupo(valor) {
    const [gid, sid] = String(valor || '').split('|');
    const S = window.CicluzComprasDados;
    const g = S && S.gruposMercadoria ? S.gruposMercadoria().find((x) => x.id === gid) : null;
    if (!g) return valor ? 'grupo removido' : '';
    const s = sid ? (g.subgrupos || []).find((x) => x.id === sid) : null;
    return s ? g.nome + ' › ' + s.nome : g.nome;
  }
  /** "Inativar produto · Confeitaria" — o rótulo da ação de uma atividade, com o grupo quando há. */
  function rotuloAcao(tela, a) {
    const x = acoesDaTela(tela).find((y) => y.id === a.acao) || Object.values(ACOES_POR_TELA).flat().find((y) => y.id === a.acao);
    const r = x ? x.rotulo : a.acao === ACAO_GERAL ? 'Salvar algo nesta tela' : a.acao;
    return a.grupo ? r + ' · ' + nomeDoGrupo(a.grupo) : r;
  }
  /** Campo de grupo para a ação (o mesmo campo em árvore do Compras); vazio = qualquer grupo. */
  function campoGrupo(valor, rotulo) {
    const S = window.CicluzComprasDados;
    return U.campoArvore({
      rotulo, titulo: 'Grupo da ação', sigla: 'MER', rotuloBusca: 'Buscar grupo ou subgrupo', textoVazio: 'Qualquer grupo', valor,
      vazio: 'Nenhum grupo em MER - Grupos de Mercadorias.', nos: () => U.arvoreGruposMercadoria(S && S.gruposMercadoria ? S.gruposMercadoria() : [], { atual: valor }),
    });
  }

  /** Para os serviços das telas: conta a ação quando o ato deu certo ({ ok: true }) e devolve o resultado como veio. */
  function contarSe(acao, resultado, n = 1) {
    if (resultado && resultado.ok) acaoFeita(acao, n).catch(() => undefined);
    return resultado;
  }
  /** A tela avisa: a ação foi feita n vezes. O servidor soma e conclui a tarefa que chegou na quantidade.
      A ação geral leva a tela junto: só conta para a tarefa ligada a ela. */
  async function acaoFeita(acao, n = 1, tela = '', grupo = '') {
    if (!A.conectado() || A.situacao !== 'servidor') return;
    const r = await A.acaoFeita(acao, n, tela, grupo);
    if (r.erro || !r.dados.tarefas.length) return;
    // O progresso já aparece no aviso, sem esperar a próxima leitura da Agenda (por atividade e ação, 0014).
    r.dados.tarefas.forEach((t) => {
      const s = ((A.item(t.id) || {}).subtarefas || []).find((x) => x.id === t.atividadeId);
      const a = s && (s.acoes || []).find((x) => x.id === t.acaoId);
      if (a) a.feitas = t.feitas;
    });
    pintarAviso();
    const concluidas = [...new Set(r.dados.tarefas.filter((t) => t.concluiu).map((t) => t.id + '|' + t.atividadeId))];
    if (concluidas.length) U.avisar(concluidas.length === 1 ? 'Atividade da Agenda concluída: ' + (((A.item(concluidas[0].split('|')[0]) || {}).subtarefas || []).find((x) => x.id === concluidas[0].split('|')[1]) || {}).titulo + '.' : concluidas.length + ' atividades da Agenda concluídas.');
    await A.atualizar(true);
    pintarAviso();
  }

  /* Telas em que o ícone de agendar aparece: o administrador decide (Configurações da Agenda). Padrão: todas,
     menos os formulários de lançamento. Só as exceções ficam no servidor. */
  const DESLIGADAS_PADRAO = new Set([
    '#/transferencias-contas/lancamentos/vz-lan-cnt-transfere-ncias',
    '#/saidas-despesas/lancamentos/vz-lan-des-despesas', '#/saidas-mercadorias/lancamentos/vz-lan-mer-mercadorias',
    '#/saidas-retiradas/lancamentos/vz-lan-ret-retiradas',
  ]);
  let excecoesIcone = {};
  // As telas dos grupos de vendas (Criar / Lançar de Entradas, 29/11/2026) também são lançamento: o endereço leva o id do grupo.
  const iconeLigado = (endereco) => (endereco in excecoesIcone ? excecoesIcone[endereco] : !DESLIGADAS_PADRAO.has(endereco) && !String(endereco).startsWith('#/entradas-vendas/lancamentos/caixa-vendas-'));
  async function carregarTelasIcone() {
    if (!A.conectado()) return;
    const r = await A.telasIcone();
    if (!r.erro) excecoesIcone = r.dados.telas || {};
    aplicarIcone();
  }
  function aplicarIcone() {
    const t = telaAtual();
    document.body.classList.toggle('agendar-desligado', Boolean(t && !iconeLigado(t.endereco)));
  }
  /** Todas as telas do menu (origem, seção e cartão), com o endereço que o rotas.js grava. */
  function telasDoMenu() {
    const R = window.CicluzRotas;
    if (!R || typeof sections === 'undefined' || typeof menuCardsOf !== 'function') return [];
    const saida = [];
    sections.forEach(([nome, subs], i) => subs.forEach((s) => {
      let cartoes = [];
      try { cartoes = menuCardsOf(i, s, 'tree'); } catch { cartoes = []; }
      cartoes.forEach((c) => { if (Array.isArray(c) && c[2]) saida.push({ endereco: R.montarEndereco([R.slugMenu(nome), R.slug(s), R.slug(c[2])]), titulo: c[0], origem: nome.split(' · ')[0], secao: s, menu: nome, indice: i }); });
    }));
    return saida;
  }

  /**
   * As telas do menu em árvore (P-58, Rodrigo 27/11/2026: "apareceria o caminho como se fosse lá no menu"): menu › seção › tela,
   * para o campo "Tela" do compromisso (U.campoArvore). Só a tela é marcável; o id dela é o endereço (#/…).
   * A sigla e a cor de cada menu são as da origem (VND, CNT, DES, MER, RET; cor de `menuColor` do index.html); Resultados e
   * Configurações levam RES e CFG; Desenvolvimento do Sistema leva DEV. Sem "Ativo/Inativo": tela do menu não tem situação.
   */
  const SIGLAS_MENU = ['VND', 'CNT', 'DES', 'MER', 'RET', 'RES', 'CFG', 'DEV', 'DES']; /* DEV: Desenvolvimento do Sistema, menu criado depois de Configurações (sigla provisória, a confirmar com o Rodrigo). O último é Gestão de Pessoas, com a sigla que as telas do DP já usam. */
  function arvoreDoMenu() {
    const menus = new Map();
    telasDoMenu().forEach((t) => {
      const cor = typeof menuColor !== 'undefined' ? menuColor[t.indice] : undefined;
      if (!menus.has(t.indice)) menus.set(t.indice, { id: 'menu:' + t.indice, nome: t.menu, sigla: SIGLAS_MENU[t.indice] || '', cor, semEstado: true, selecionavel: false, filhos: [] });
      const m = menus.get(t.indice);
      let s = m.filhos.find((x) => x.secao === t.secao);
      if (!s) { s = { id: 'secao:' + t.indice + '|' + t.secao, nome: t.secao, secao: t.secao, sigla: m.sigla, cor: m.cor, semEstado: true, selecionavel: false, filhos: [] }; m.filhos.push(s); }
      s.filhos.push({ id: t.endereco, nome: t.titulo, folha: true, semEstado: true, cor: m.cor });
    });
    return [...menus.values()].map((m) => ({ ...m, conta: m.filhos.length + (m.filhos.length === 1 ? ' seção' : ' seções'), filhos: m.filhos.map((s) => ({ ...s, conta: s.filhos.length + (s.filhos.length === 1 ? ' tela' : ' telas') })) }));
  }

  /* Aviso na tela (P-53): tarefas de hoje ligadas à tela aberta, com "Feito" (e o progresso, quando há ação que conta). */
  const avisoFechado = new Set();
  let aviso = null;
  function tarefasDaTela(endereco) {
    if (A.situacao !== 'servidor') return [];
    const hoje = D.isoData(new Date());
    return A.visiveis().filter((i) => !i.concluida && i.vinculoTela === endereco && (!i.data || i.data <= hoje) && (A.acesso(i).concluir || minhasAtividades(i).length) && !avisoFechado.has(i.id + '|' + (i.data || '')));
  }
  /** As atividades abertas deste compromisso de que a pessoa é o executor (sem executor gravado, o gestor). */
  const minhasAtividades = (i) => (i.subtarefas || []).filter((s) => !s.concluida && (s.executorId || i.criadoPor) === A.usuarioAtual());
  function pintarAviso() {
    const t = telaAtual();
    const itens = t ? tarefasDaTela(t.endereco) : [];
    if (!itens.length) { if (aviso) aviso.hidden = true; return; }
    if (!aviso) {
      aviso = el('aside', 'agenda-aviso-tela');
      aviso.setAttribute('role', 'status');
      aviso.setAttribute('aria-label', 'Tarefas da Agenda nesta tela');
      document.body.append(aviso);
    }
    aviso.hidden = false;
    const cab = el('div', 'agenda-aviso-cab');
    const fechar = botao('', () => { itens.forEach((i) => avisoFechado.add(i.id + '|' + (i.data || ''))); aviso.hidden = true; }, 'agenda-aviso-fechar');
    fechar.innerHTML = svg('<path d="M6 6l12 12M18 6 6 18"/>');
    fechar.setAttribute('aria-label', 'Fechar o aviso');
    cab.append(el('b', null, 'Hoje nesta tela'), fechar);
    const quadro = el('div', 'agenda-aviso-quadro');
    itens.slice(0, 3).forEach((i) => {
      const linha = el('div', 'agenda-aviso-linha');
      const texto = el('span', 'agenda-aviso-texto');
      texto.append(el('b', null, i.titulo));
      const acoes = minhasAtividades(i).flatMap((s) => (s.acoes || []).map((a) => rotuloAcao(i.vinculoTela, a) + ' ' + (a.feitas || 0) + ' de ' + a.quantidade));
      if (acoes.length) texto.append(el('small', null, acoes.join(' · ') + ' · conclui sozinha ao chegar'));
      else if (i.data && i.data < D.isoData(new Date())) texto.append(el('small', null, 'Atrasada desde ' + D.dataCurta(i.data)));
      if (!A.acesso(i).concluir) { linha.append(texto); quadro.append(linha); return; }
      const feito = botao('Feito', async () => {
        feito.disabled = true;
        const r = await A.concluir(i.id, true, i.data);
        if (r.erro) { feito.disabled = false; U.avisar(r.erro); return; }
        U.avisar('Tarefa concluída na Agenda.');
        pintarAviso();
      }, 'btn agenda-aviso-feito');
      linha.append(texto, feito);
      quadro.append(linha);
    });
    if (itens.length > 3) quadro.append(el('p', 'agenda-aviso-mais', '+ ' + (itens.length - 3) + ' na Agenda'));
    aviso.replaceChildren(cab, quadro);
  }
  function aoTrocarDeTela() { telaAbertaEm = Date.now(); aplicarIcone(); pintarAviso(); }

  /* Ação geral (P-53): a pessoa tocou nesta tela depois de abri-la e, em até 3 s, algo foi salvo (o cicluz-sync avisa
     com "cicluz-dado-salvo"). O que é salvo junto (em 1,5 s) conta uma vez. Só pergunta ao servidor quando há tarefa
     aberta esperando essa ação nesta tela. */
  let gestoEm = 0;
  let telaAbertaEm = Date.now();
  let contandoGeral = null;
  ['pointerdown', 'keydown'].forEach((ev) => window.addEventListener(ev, () => { gestoEm = Date.now(); }, { passive: true, capture: true }));
  function algoSalvo() {
    const t = telaAtual();
    if (!t || contandoGeral || gestoEm <= telaAbertaEm || Date.now() - gestoEm > 3000) return;
    const espera = ((A.dados && A.dados.itens) || []).some((i) => i.vinculoTela === t.endereco && !i.concluida && minhasAtividades(i).some((s) => (s.acoes || []).some((a) => a.acao === ACAO_GERAL)));
    if (!espera) return;
    contandoGeral = setTimeout(() => { contandoGeral = null; acaoFeita(ACAO_GERAL, 1, t.endereco).catch(() => undefined); }, 1500);
  }
  document.addEventListener('cicluz-dado-salvo', algoSalvo);
  window.addEventListener('hashchange', () => setTimeout(aoTrocarDeTela, 0));
  window.addEventListener('popstate', () => setTimeout(aoTrocarDeTela, 0));
  document.addEventListener('cicluz-rota-mudou', aoTrocarDeTela);
  document.addEventListener('cicluz-agenda-mudou', () => pintarAviso());

  /* ================= Sair do sistema depois do tempo parado ================= */
  // Padrão de 15 minutos no sistema todo (P-46 item 4); posto do caixa não sai. A tela sai sozinha e, enquanto a
  // pessoa mexe, avisa o servidor a cada minuto (as atualizações automáticas não contam como uso lá).
  let limiteMs = 0;
  let timer = null;
  let avisoSaida = null;
  let ultimo = 0;
  let ultimoSinal = Date.now();
  function sair() {
    const b = document.querySelector('[aria-label="Sair do sistema"]');
    if (b) b.click(); else location.href = 'entrar.html?sair=1';
  }
  function mexeu() {
    const agora = Date.now();
    if (agora - ultimo < 2000) return; // não refaz o relógio a cada movimento
    ultimo = agora;
    if (agora - ultimoSinal > 60000 && window.CicluzSync && window.CicluzSync.api) {
      ultimoSinal = agora;
      window.CicluzSync.api('/sessao').catch(() => undefined);
    }
    if (!limiteMs) return;
    clearTimeout(timer);
    clearTimeout(avisoSaida);
    if (limiteMs > 60000) avisoSaida = setTimeout(() => U.avisar('Você vai sair do sistema em 1 minuto por falta de uso.'), limiteMs - 60000);
    timer = setTimeout(sair, limiteMs);
  }
  async function iniciarInatividade() {
    if (!A.conectado()) return;
    ['pointerdown', 'pointermove', 'keydown', 'wheel', 'touchstart', 'scroll'].forEach((ev) => window.addEventListener(ev, mexeu, { passive: true, capture: true }));
    const r = await A.minhaConfig();
    if (!r.erro && r.dados.inatividadeEfetivaMinutos) limiteMs = r.dados.inatividadeEfetivaMinutos * 60000;
    mexeu();
    // Horários/Escalas: confere ao abrir e a cada 10 minutos (só manda o que mudou).
    enviarEscalas(false);
    // Ações programadas (P-53): telas do ícone de agendar e o aviso da tela aberta.
    carregarTelasIcone();
    pintarAviso();
    setInterval(() => { if (document.visibilityState === 'visible') enviarEscalas(false); }, 10 * 60000);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', iniciarInatividade); else setTimeout(iniciarInatividade, 0);

  window.CicluzAgendaRotina = {
    abrirConfiguracoes, renderDesempenho, agendarDaTela, abrirTela, telaAtual,
    tarefaDoPedidoDeCompra, pedidoDeCompraFeito, tarefaDoPedidoDeProducao, pedidoDeProducaoFeito,
    producaoParaLancar, producaoLancada, producaoCancelada, integracaoDoColaborador, enviarEscalas,
    acoesDaTela, acaoTemGrupo, rotuloAcao, campoGrupo, acaoFeita, contarSe, ACAO_GERAL, telasDoMenu, arvoreDoMenu, iconeLigado, carregarTelasIcone, DESLIGADAS_PADRAO, TELA_PRODUTOS,
    TELA_PEDIDO_COMPRA, TELA_PEDIDO_PRODUCAO, TELA_MAPA_PRODUCAO, TELA_PERIODO_TESTE,
  };
})();
