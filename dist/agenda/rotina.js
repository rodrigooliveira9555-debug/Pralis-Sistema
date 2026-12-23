/*
 * Agenda — rotina (P-46, áudios do Rodrigo de 23/11/2026). Servidor: servidor/api/src/agenda/rotina.*.
 * As telas (Configurações da Agenda e Desempenho) são React: servidor/telas/src/paginas/agenda. Aqui fica o que age no site:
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
  const TELA_PERIODO_TESTE = { endereco: '#/gestao-de-pessoas/processos/trial', titulo: 'DES - Período de Teste' };
  const SUBTAREFAS_INTEGRACAO = ['Conferir documentos', 'Entregar uniforme', 'Treinamento/integração'];

  const perfil = () => (window.CicluzSessao && window.CicluzSessao.perfil) || null;
  const ehAdmin = () => Boolean(perfil() && perfil().papel === 'administrador');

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
    agendarDaTela, abrirTela, telaAtual,
       integracaoDoColaborador, enviarEscalas,
    acoesDaTela, rotuloAcao, acaoFeita, contarSe, ACAO_GERAL, telasDoMenu, iconeLigado, carregarTelasIcone, DESLIGADAS_PADRAO, TELA_PRODUTOS,
    TELA_PERIODO_TESTE,
  };
})();
