/*
 * Agenda — a ÚNICA porta da tela para a API da Agenda (plano docs/AGENDA_NO_SERVIDOR_PLANO.md, seção 5).
 * O servidor guarda cada compromisso e confere a permissão; a tela recebe só o que a pessoa vê, com `acesso`
 * pronto (a tela não calcula permissão). Gravar é sempre pelo servidor e devolve Promise.
 * - Atualiza ao abrir, ao voltar para a aba e a cada 30 s, perguntando "mudou algo?" (If-None-Match → 304).
 * - Sem internet: mostra a última cópia (cicluz-agenda-cache-v1, só neste aparelho, com o usuário dentro; apagada
 *   no "Sair") e não grava.
 * - Antes da transferência (situacao 'nao-transferida'): nada para mostrar; o administrador leva a Agenda.
 * - Documento antigo (cicluz-agenda-v1): não é lido nem gravado aqui. A cópia que o aparelho ainda tiver vai UMA vez
 *   para o servidor (guardada para conferência) e fica marcada em cicluz-agenda-transferida-v1. Nada é apagado.
 * Conversão API → tela num lugar só (deApi).
 * Desde 22/12/2026 a Agenda é React (/novo/agenda): aqui fica só o que os avisos e as outras telas do site usam.
 */
(function () {
  'use strict';
  const R = window.CicluzAgendaRegras;
  const CHAVE_CACHE = 'cicluz-agenda-cache-v1';
  const CHAVE_ANTIGA = 'cicluz-agenda-v1';
  const MARCA_TRANSFERIDA = 'cicluz-agenda-transferida-v1';
  const INTERVALO = 30000;
  const CORES_LISTA = ['#7c3aed', '#2563eb', '#16a34a', '#ea580c', '#dc2626', '#db2777', '#0891b2', '#ca8a04', '#52525b'];
  // Cor só #rrggbb entra no desenho (G2); qualquer outra vira a primeira cor.
  const corSegura = (c) => (/^#[0-9a-fA-F]{6}$/.test(String(c || '')) ? c : CORES_LISTA[0]);
  const NADA = { ver: false, editar: false, concluir: false, excluir: false, gestor: false, responsavel: false };
  const SEM = {
    editar: 'Você não tem permissão para editar este compromisso.',
    concluir: 'Você não tem permissão para concluir este compromisso.',
    excluir: 'Você não tem permissão para excluir este compromisso.',
  };
  const SEM_INTERNET = 'Sem internet: a Agenda mostra a última cópia. Para criar ou alterar, conecte.';
  const NAO_TRANSFERIDA = 'A Agenda está sendo levada para o servidor. Volte em alguns minutos.';

  const novoId = (prefixo) => prefixo + '-' + (crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2));
  const perfil = () => (window.CicluzSessao && window.CicluzSessao.perfil) || null;
  const conectado = () => { const p = perfil(); return Boolean(p && p.usuarioId && p.usuarioId !== 'local' && window.CicluzSync && window.CicluzSync.api); };

  let dados = { listas: [], colunas: [], itens: [], relacoes: [] };
  /** carregando | cache | servidor | sem-internet | nao-transferida | fora-expediente | erro */
  let situacao = 'carregando';
  /** Fora do expediente com a Agenda bloqueada (Configurações da Agenda): a mensagem do servidor. */
  let motivoBloqueio = '';
  let usuarioId = '';
  let etag = '';
  let pessoasLista = [];
  let ultimaResposta = null;
  /** Quando o que está na tela foi lido do servidor (data ISO); '' = nada lido. */
  let copiadaEm = '';
  /** Pedidos ao servidor em andamento (leitura ou gravação). */
  let emAndamento = 0;
  /** Sobe a cada gravação que termina: leitura que começou antes dela é descartada (não volta a versão velha). */
  let gravacoes = 0;

  const avisar = (externo) => document.dispatchEvent(new CustomEvent('cicluz-agenda-mudou', { detail: { externo: Boolean(externo) } }));

  /* ---------- Conversão ---------- */
  function deApi(c) {
    return {
      id: c.id, listaId: c.grupoId, titulo: c.titulo, notas: c.notas, url: c.url, local: c.local, localizacao: c.localizacao,
      data: c.data, hora: c.hora, horaFim: c.horaFim, repeticao: c.repeticao, alerta: c.alerta, adiadoPara: c.adiadoPara,
      prioridade: c.prioridade, sinalizado: c.sinalizado, etiquetas: c.etiquetas || [], subtarefas: c.subtarefas || [],
      pessoas: c.pessoas || [], avaliacao: c.avaliacao || { tipo: '', notas: [] }, colunaId: c.colunaId, ordem: c.ordem,
      concluida: c.concluida, concluidaEm: c.concluidaEm, origemId: c.origemId, ocorrencia: c.ocorrencia,
      // Tela ligada (ícone roxo de agendar / tarefa criada por uma tela): a tarefa abre essa tela.
      vinculoTela: c.vinculoTela || '', vinculoTitulo: c.vinculoTitulo || '', vinculoRef: c.vinculoRef || '',
      // Área (P-58): nó do DES - Área / Setor, pelo id ('' = nenhuma).
      areaId: c.areaId || '',
      // Rotina da área (0016): é o modelo; ou é a cópia de uma pessoa (o id do modelo); quantas cópias abertas o modelo tem.
      rotinaArea: Boolean(c.rotinaArea), rotinaModeloId: c.rotinaModeloId || '', rotinaPessoas: c.rotinaPessoas || 0, rotinaCargoIds: c.rotinaCargoIds || [],
      // Hora fora do expediente (0018): '' = não definida.
      horaForaTipo: c.horaForaTipo || '',
      // Regra de interação (0020): '' = segue a configuração da pessoa.
      interacaoFora: c.interacaoFora || '', interacaoForaMinutos: c.interacaoForaMinutos == null ? null : c.interacaoForaMinutos,
      // O gestor é quem criou: o nome da tela continua `criadoPor`.
      criadoEm: c.criadoEm, criadoPor: c.gestorId, atualizadoEm: c.atualizadoEm, versao: c.versao, acesso: c.acesso || NADA,
    };
  }
  const listaDeApi = (g) => ({ id: g.id, nome: g.nome, cor: corSegura(g.cor), icone: g.icone || 'lista', ordenacao: g.ordenacao || 'manual', ordem: g.ordem, donoId: g.donoId, membro: g.membro, podeGerir: g.podeGerir, versao: g.versao, area: g.area || '' });

  /* ---------- Estado em memória ---------- */
  function aplicarResposta(r) {
    ultimaResposta = r;
    usuarioId = r.usuarioId || '';
    if (!r.estado || !r.estado.noServidor) {
      dados = { listas: [], colunas: [], itens: [], relacoes: [] };
      return;
    }
    dados = {
      listas: (r.grupos || []).map(listaDeApi),
      colunas: (r.colunas || []).map((c) => ({ id: c.id, nome: c.nome, ordem: c.ordem })),
      itens: (r.compromissos || []).map(deApi),
      relacoes: (r.relacoes || []).map((x) => ({ id: x.id, de: x.de, para: x.para, rotulo: x.rotulo })),
    };
  }

  function guardarItem(c) {
    const novo = deApi(c);
    const n = dados.itens.findIndex((i) => i.id === novo.id);
    if (n >= 0) dados.itens[n] = novo; else dados.itens.push(novo);
    return novo;
  }

  function guardarLista(g) {
    const nova = listaDeApi(g);
    const n = dados.listas.findIndex((l) => l.id === nova.id);
    if (n >= 0) dados.listas[n] = nova; else dados.listas.push(nova);
    return nova;
  }

  /** Gravou: a próxima pergunta "mudou algo?" já traz a versão nova inteira. */
  const gravou = () => { etag = ''; avisar(false); };

  /* ---------- Cópia sem internet ---------- */
  function lerCache() {
    try {
      const c = JSON.parse(localStorage.getItem(CHAVE_CACHE) || 'null');
      const p = perfil();
      // Cópia de outra conta (iPad compartilhado) é ignorada.
      return c && p && c.usuarioId === p.usuarioId && c.resposta ? c : null;
    } catch (e) { return null; }
  }

  function gravarCache() {
    const p = perfil();
    if (!p || !ultimaResposta) return;
    try { localStorage.setItem(CHAVE_CACHE, JSON.stringify({ usuarioId: p.usuarioId, salvoEm: copiadaEm, resposta: ultimaResposta, pessoas: pessoasLista })); }
    catch (e) { /* aparelho cheio: segue só na memória */ }
  }

  function usarCache(motivo) {
    const c = lerCache();
    if (c) { aplicarResposta(c.resposta); pessoasLista = c.pessoas || []; copiadaEm = c.salvoEm || ''; }
    situacao = motivo;
    avisar(true);
  }

  /* ---------- Leitura ---------- */
  let buscando = null;
  /** Pergunta ao servidor. Sem mudança (304) não custa nada. forcar: busca inteira (sem If-None-Match). */
  function atualizar(forcar) {
    if (buscando) return buscando;
    emAndamento++;
    buscando = buscar(forcar).finally(() => { buscando = null; emAndamento--; });
    return buscando;
  }

  async function buscar(forcar) {
    if (!conectado()) return usarCache('sem-internet');
    const marca = gravacoes;
    let resp;
    try {
      // Leitura automática (a cada 30 s e depois de gravar): não conta como "mexeu" (P-46 item 4).
      resp = await fetch('/api/agenda', { credentials: 'same-origin', headers: Object.assign({ 'X-Cicluz-Automatico': '1' }, etag && !forcar ? { 'If-None-Match': etag } : {}) });
    } catch (e) {
      return usarCache('sem-internet');
    }
    // Uma gravação terminou enquanto esta leitura andava: a resposta pode ser de antes dela. Busca de novo.
    if (marca !== gravacoes) { etag = ''; setTimeout(() => atualizar(true), 0); return; }
    if (resp.status === 304) {
      if (situacao !== 'servidor') { situacao = 'servidor'; avisar(true); }
      return;
    }
    if (!resp.ok) {
      const corpo = resp.status === 403 ? await resp.json().catch(() => null) : null;
      if (corpo && corpo.code === 'AGENDA_FORA_EXPEDIENTE') return bloquear(corpo.title || corpo.detail);
      if (situacao === 'carregando' || situacao === 'cache') usarCache('erro');
      return;
    }
    const json = await resp.json().catch(() => null);
    const r = json && json.data;
    if (!r || !r.estado) return usarCache('erro');
    etag = resp.headers.get('ETag') || '';
    aplicarResposta(r);
    copiadaEm = new Date().toISOString();
    situacao = r.estado.noServidor ? 'servidor' : 'nao-transferida';
    if (r.estado.noServidor) {
      // Pessoa que a tela ainda não conhece (conta criada depois de a página abrir): busca as contas de novo.
      const conhecidas = new Set(pessoasLista.map((x) => x.id));
      const faltaAlguem = (r.compromissos || []).some((c) => c.gestorId && !conhecidas.has(c.gestorId) || (c.pessoas || []).some((x) => !conhecidas.has(x.id)));
      if (!pessoasLista.length || faltaAlguem) { await carregarPessoas(); document.dispatchEvent(new Event('cicluz-pessoas-carregadas')); }
      gravarCache();
      enviarCopiaAntiga();
    }
    avisar(true);
  }

  /** Fora do expediente: nada fica à mostra (nem a cópia do aparelho) até o horário voltar. */
  function bloquear(motivo) {
    motivoBloqueio = motivo || 'Fora do seu expediente.';
    dados = { listas: [], colunas: [], itens: [], relacoes: [] };
    copiadaEm = '';
    try { localStorage.removeItem(CHAVE_CACHE); } catch (e) { /* sem acesso ao armazenamento */ }
    situacao = 'fora-expediente';
    avisar(true);
  }

  async function carregarPessoas() {
    try { pessoasLista = (await window.CicluzSync.api('/agenda/pessoas')).pessoas || []; } catch (e) { /* fica a lista anterior */ }
  }

  /** A cópia antiga que ainda está neste aparelho vai uma vez para o servidor (guardada para conferência). */
  let enviandoCopia = false;
  function enviarCopiaAntiga() {
    if (enviandoCopia) return;
    let valor = null;
    try {
      if (localStorage.getItem(MARCA_TRANSFERIDA)) return;
      valor = localStorage.getItem(CHAVE_ANTIGA);
    } catch (e) { return; }
    const marcar = () => { try { localStorage.setItem(MARCA_TRANSFERIDA, new Date().toISOString()); } catch (e) { /* tenta de novo na próxima vez */ } };
    if (!valor) return marcar();
    enviandoCopia = true;
    window.CicluzSync.api('/agenda/transferencia/aparelho', { metodo: 'POST', corpo: { valor } })
      .then(marcar)
      .catch(() => { /* sem conexão: tenta na próxima abertura */ })
      .finally(() => { enviandoCopia = false; });
  }

  // Ao abrir, ao voltar para a aba e a cada 30 s.
  (function iniciar() {
    const c = lerCache();
    if (c) { aplicarResposta(c.resposta); pessoasLista = c.pessoas || []; copiadaEm = c.salvoEm || ''; situacao = 'cache'; }
    if (!window.CicluzSessao) return;
    // As contas da empresa servem também ao Compras e à Produção (responsável): carregam ao abrir.
    if (conectado()) carregarPessoas().then(() => document.dispatchEvent(new Event('cicluz-pessoas-carregadas')));
    atualizar();
    setInterval(() => { if (document.visibilityState === 'visible') atualizar(); }, INTERVALO);
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') atualizar(); });
  })();

  /* ---------- Gravação: um caminho só ---------- */
  const erro = (texto) => ({ erro: texto });
  /** Chama a API. Devolve { dados } ou { erro }. Conflito de versão: a tela fica com a versão atual. */
  async function enviar(caminho, metodo, corpo) {
    if (situacao === 'sem-internet' || situacao === 'cache') return erro(SEM_INTERNET);
    if (situacao === 'nao-transferida') return erro(NAO_TRANSFERIDA);
    if (situacao === 'fora-expediente') return erro(motivoBloqueio);
    if (!conectado()) return erro(SEM_INTERNET);
    emAndamento++;
    try {
      return { dados: await window.CicluzSync.api(caminho, { metodo, ...(corpo === undefined ? {} : { corpo }) }) };
    } catch (e) {
      if (e && e.codigo === 'AGENDA_VERSAO' && e.detalhes) {
        if (e.detalhes.compromisso) guardarItem(e.detalhes.compromisso);
        if (e.detalhes.grupo) guardarLista(e.detalhes.grupo);
        avisar(false);
      }
      if (e && e.status === 0) { situacao = 'sem-internet'; avisar(true); }
      if (e && e.codigo === 'AGENDA_FORA_EXPEDIENTE') bloquear(e.message);
      if (e && e.codigo === 'AGENDA_COMPROMISSO_NAO_ENCONTRADO') atualizar(true);
      return erro((e && e.message) || 'Não foi possível salvar. Tente de novo.');
    } finally {
      gravacoes++;
      emAndamento--;
    }
  }
  const caminhoItem = (id) => '/agenda/compromissos/' + encodeURIComponent(id);

  /* ---------- Pessoas ---------- */
  // Contas ativas da empresa (do servidor; a lista provisória do Compras saiu, P-18).
  function pessoas() {
    const p = perfil();
    const lista = pessoasLista.slice();
    if (p && p.usuarioId && !lista.some((x) => x.id === p.usuarioId)) lista.unshift({ id: p.usuarioId, nome: p.nome || 'Eu' });
    return lista;
  }
  const usuarioAtual = () => usuarioId || ((perfil() && perfil().usuarioId !== 'local' && perfil().usuarioId) || '');
  /** O que a pessoa pode fazer: vem pronto do servidor. */
  const acesso = (i) => (i && i.acesso) || NADA;
  const visiveis = () => dados.itens.filter((i) => acesso(i).ver);

  /* ---------- Consultas ---------- */
  const lista = (id) => dados.listas.find((l) => l.id === id);
  const item = (id) => dados.itens.find((i) => i.id === id);

  /**
   * Concluir ou reabrir pelo ESTADO desejado (o segundo toque pede o mesmo estado e não muda nada; M2/M4).
   * Se repete, o servidor deixa uma cópia concluída e passa o compromisso para a próxima data.
   * ocorrencia: a data que se está concluindo (o cartão de alerta manda a dele; padrão: a data atual).
   * Devolve { resultado: 'repetiu' | 'concluiu' | 'reabriu' | 'sem-mudanca' } ou { erro }.
   */
  async function concluir(id, desejado, ocorrencia) {
    const i = item(id);
    if (!i) return erro('Compromisso não encontrado.');
    if (!acesso(i).concluir) return erro(SEM.concluir);
    const corpo = desejado ? { concluida: true, ...(R.temRepeticao(i) && (ocorrencia || i.data) ? { ocorrencia: ocorrencia || i.data } : {}) } : { concluida: false };
    const r = await enviar(caminhoItem(id) + '/conclusao', 'POST', corpo);
    if (r.erro) return r;
    guardarItem(r.dados.compromisso);
    if (r.dados.copia) guardarItem(r.dados.copia);
    gravou();
    return { resultado: r.dados.resultado };
  }

  /** Soneca do alerta: só para quem adiou. */
  async function adiar(id, minutosDepois) {
    if (!item(id)) return erro('Compromisso não encontrado.');
    const r = await enviar(caminhoItem(id) + '/adiamento', 'PUT', { ate: new Date(Date.now() + minutosDepois * 60000).toISOString() });
    if (r.erro) return r;
    guardarItem(r.dados);
    gravou();
    return { ok: true };
  }

  /* ---------- Configuração da pessoa e tarefa de tela (P-46) ---------- */
  const api = async (caminho, opcoes) => {
    if (!conectado()) return erro(SEM_INTERNET);
    try { return { dados: await window.CicluzSync.api(caminho, opcoes) }; }
    catch (e) { if (e && e.codigo === 'AGENDA_FORA_EXPEDIENTE') bloquear(e.message); return erro((e && e.message) || 'Não foi possível falar com o servidor.'); }
  };
  const minhaConfig = () => api('/agenda/configuracoes/minha');
  /*
   * Fila das tarefas que as telas pedem (30/11/2026; pendência da P-46: "tarefa automática sem nova tentativa"). Sem internet ou
   * com o servidor fora, o pedido (criar, concluir, cancelar a tarefa de uma tela) fica guardado NESTE aparelho e vai sozinho
   * quando a conexão volta — em ordem, e só pela mesma conta que fez (o iPad pode ser de várias pessoas). O servidor não duplica:
   * uma tarefa por referência. Erro de regra (4xx) não fica na fila. Chave só local (não está na lista do cicluz-sessao);
   * o que passa de 7 dias é descartado. Sem migração: chave nova.
   */
  const CHAVE_FILA = 'cicluz-agenda-fila-telas-v1';
  const FILA_DIAS = 7;
  const lerFila = () => { try { const f = JSON.parse(localStorage.getItem(CHAVE_FILA) || '[]'); return Array.isArray(f) ? f : []; } catch (e) { return []; } };
  const gravarFila = (f) => { try { if (f.length) localStorage.setItem(CHAVE_FILA, JSON.stringify(f)); else localStorage.removeItem(CHAVE_FILA); } catch (e) { /* sem espaço: o pedido se perde, como antes */ } };
  /** Falha que vale tentar de novo: sem conexão, sessão caída ou servidor fora (5xx). */
  const passageira = (e) => !e || !e.status || e.status === 401 || e.status >= 500;
  async function pedirTela(caminho, corpo) {
    const u = usuarioAtual();
    if (!conectado()) {
      if (u) gravarFila(lerFila().concat([{ usuarioId: u, caminho, corpo, em: new Date().toISOString() }]));
      return erro(SEM_INTERNET);
    }
    try { return { dados: await window.CicluzSync.api(caminho, { metodo: 'POST', corpo }) }; } catch (e) {
      if (passageira(e) && u) gravarFila(lerFila().concat([{ usuarioId: u, caminho, corpo, em: new Date().toISOString() }]));
      return erro((e && e.message) || 'Não foi possível falar com o servidor.');
    }
  }
  let esvaziando = false;
  /** Manda o que ficou na fila desta conta, em ordem; para no primeiro que ainda falhar por conexão. */
  async function esvaziarFila() {
    const u = usuarioAtual();
    if (esvaziando || !u || !conectado()) return;
    const limite = Date.now() - FILA_DIAS * 86400000;
    let fila = lerFila().filter((x) => x && x.caminho && Date.parse(x.em) >= limite);
    if (!fila.some((x) => x.usuarioId === u)) { gravarFila(fila); return; }
    esvaziando = true;
    try {
      for (const item of fila.filter((x) => x.usuarioId === u)) {
        try { await window.CicluzSync.api(item.caminho, { metodo: 'POST', corpo: item.corpo }); } catch (e) { if (passageira(e)) break; }
        fila = fila.filter((x) => x !== item);
        gravarFila(fila);
      }
    } finally { esvaziando = false; }
  }
  window.addEventListener('online', () => { esvaziarFila(); });
  document.addEventListener('cicluz-agenda-mudou', () => { if (situacao === 'servidor') esvaziarFila(); });

  /** Tarefa que uma tela pede (ex.: pedido de compra agendado chegou na hora). Uma por referência. */
  async function tarefaDeTela(corpo) {
    const r = await pedirTela('/agenda/tarefas-de-tela', { id: novoId('ag'), ...corpo });
    if (r.erro) return r;
    // O compromisso só volta para quem participa dele (quem só disparou a tela recebe o id).
    if (r.dados.compromisso && situacao === 'servidor') { guardarItem(r.dados.compromisso); gravou(); }
    return { ok: true, id: r.dados.id };
  }
  /* Conta ligada ao colaborador e expediente dos Horários/Escalas (0009, P-46 item 5). */
  const contasEColaboradores = () => api('/agenda/expedientes/contas');
  const enviarExpedientes = (corpo) => api('/agenda/expedientes', { metodo: 'PUT', corpo });
  /* Ações programadas por tela (0012, P-53). */
  const acaoFeita = (acao, quantidade, tela, grupo) => api('/agenda/acoes-de-tela', { metodo: 'POST', corpo: { acao, quantidade, ...(tela ? { tela } : {}), ...(grupo ? { grupo } : {}) } });
  const telasIcone = () => api('/agenda/telas-icone');

  window.CicluzAgendaDados = {
    CHAVE_CACHE,
    get dados() { return dados; },
    /** carregando | cache | servidor | sem-internet | nao-transferida | fora-expediente | erro */
    get situacao() { return situacao; },
    get motivoBloqueio() { return motivoBloqueio; },
    /** Quando a cópia foi lida do servidor (data ISO). */
    get copiadaEm() { return copiadaEm; },
    /** Pedidos ao servidor em andamento (os testes esperam chegar a zero). */
    get emAndamento() { return emAndamento; },
    atualizar, pessoas, usuarioAtual, acesso, visiveis, lista, item, concluir, adiar,
    minhaConfig, tarefaDeTela, esvaziarFila, conectado,
    contasEColaboradores, enviarExpedientes, acaoFeita, telasIcone,
  };
})();
