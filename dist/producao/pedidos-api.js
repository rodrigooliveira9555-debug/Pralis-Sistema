/*
 * Agendamentos, pedidos e ordens da Produção no servidor (P-97, entrega 6, parte 1; 0087): a ÚNICA porta entre o armazém da Produção
 * (producao/dados.js) e a API /api/producao/pedidos. Mesmo padrão do Patrimônio (producao/patrimonio-api.js), com 4 coleções.
 *
 * - Modo servidor: com login (conta do servidor). Sem login (modo local), tudo segue no documento como era.
 * - Leitura: S.producao.dados.agendas/ocorrencias/pedidos/ordens vêm do servidor, guardados no aparelho em cicluz-producao-pedidos-v1
 *   (não sincronizado), para ver sem internet. As telas (Pedidos, Mapa, Abastecimento, Relatório) não mudam.
 * - Gravação: cada transação do armazém que mexe nessas coleções vira UM lote (o que ela mudou), enviado em ordem. O servidor grava o
 *   lote inteiro ou nada. Rede fora: o lote fica guardado e vai quando a conexão voltar. Recusado (outra pessoa mudou antes, data já
 *   pedida, sem permissão): a tela volta ao que está no servidor, com o aviso do motivo.
 * - Número do pedido e da ordem: o servidor confirma; se outro aparelho já usou, ele dá o próximo e a tela passa a mostrar o dele.
 * - O documento antigo continua guardado como estava: o servidor copia dele uma vez, na primeira leitura.
 */
(function () {
  'use strict';
  const CHAVE = 'cicluz-producao-pedidos-v1';
  const COLECOES = ['agendas', 'ocorrencias', 'pedidos', 'ordens'];
  const COM_VERSAO = new Set(['agendas', 'pedidos', 'ordens']);

  const perfil = () => window.CicluzSessao && window.CicluzSessao.perfil;
  const conectado = () => { const p = perfil(); return Boolean(p && p.usuarioId && p.usuarioId !== 'local' && window.CicluzSync && window.CicluzSync.api); };
  const api = (caminho, opcoes) => window.CicluzSync.api('/producao/pedidos' + caminho, opcoes);
  const avisar = (msg) => { if (window.CicluzComprasUI && window.CicluzComprasUI.avisar) window.CicluzComprasUI.avisar(msg); else console.warn(msg); };
  const clonar = (v) => JSON.parse(JSON.stringify(v));
  const chave = (c, id) => c + ':' + id;

  // cache: { em (última leitura do servidor), agendas, ocorrencias, pedidos, ordens, versoes: { 'pedidos:pp-1': 2 }, fila: [[chaves]], podeLancar }
  let cache = null;
  try { cache = JSON.parse(localStorage.getItem(CHAVE) || 'null'); } catch (e) { cache = null; }
  const completar = (c) => {
    const x = c && typeof c === 'object' ? c : {};
    for (const k of COLECOES) if (!Array.isArray(x[k])) x[k] = [];
    if (!x.versoes || typeof x.versoes !== 'object') x.versoes = {};
    if (!Array.isArray(x.fila)) x.fila = [];
    if (!('em' in x)) x.em = null;
    if (typeof x.podeLancar !== 'boolean') x.podeLancar = true;
    return x;
  };
  cache = completar(cache);
  const gravarCache = () => { try { localStorage.setItem(CHAVE, JSON.stringify(cache)); } catch (e) { /* segue em memória */ } };
  const relerCache = () => { try { const s = JSON.parse(localStorage.getItem(CHAVE) || 'null'); if (s) cache = completar(s); } catch (e) { /* fica o da memória */ } };

  let aoMudar = () => {};
  let docAtual = () => null;
  let motivo = '';
  let mudancas = 0; // mudanças feitas nesta aba: a leitura que chega do servidor não apaga uma mudança mais nova

  /** Modo servidor: com login. A primeira leitura ainda não chegou: lê o que está guardado (vazio) e não grava até chegar. */
  const ativo = () => conectado() || Boolean(cache.em);

  /** A resposta do servidor vira o formato do site: a versão sai do registro e vai para cache.versoes. */
  function doServidor(r) {
    const novo = completar({ em: new Date().toISOString(), podeLancar: r.podeLancar !== false });
    for (const c of COLECOES) {
      novo[c] = (r[c] || []).map((x) => {
        const { versao, ...registro } = x;
        if (COM_VERSAO.has(c)) novo.versoes[chave(c, x.id)] = versao;
        else novo.versoes[chave(c, x.id)] = 1;
        return registro;
      });
    }
    return novo;
  }

  /** Busca tudo no servidor. Com lote na fila, primeiro tenta enviá-lo (a leitura não pode apagar o que ainda não chegou lá). */
  async function atualizar() {
    if (!conectado()) return cache;
    if (cache.fila.length) { await enviarFila(); if (cache.fila.length) return cache; }
    const antes = mudancas;
    const r = await api('');
    if (mudancas !== antes || cache.fila.length || enviando) { enviarFila(); return cache; }
    return trocarPeloServidor(r);
  }
  function trocarPeloServidor(r) {
    cache = doServidor(r);
    gravarCache();
    aoMudar();
    return cache;
  }

  /*
   * Fila de lotes, um por vez (trava do navegador entre abas). Cada lote leva o estado MAIS RECENTE dos registros que mudaram e a versão
   * do servidor daquele momento.
   */
  let enviando = null;
  let avisouRede = false;
  function enviarFila() {
    if (!enviando) {
      const travar = navigator.locks && navigator.locks.request ? (fn) => navigator.locks.request('cicluz-producao-pedidos-fila', fn) : (fn) => fn();
      enviando = travar(enviarTudo).finally(() => { enviando = null; });
    }
    return enviando;
  }
  function corpoDoLote(chaves) {
    const corpo = { agendas: [], ocorrencias: [], pedidos: [], ordens: [] };
    for (const k of chaves) {
      const i = k.indexOf(':');
      const c = k.slice(0, i), id = k.slice(i + 1);
      const registro = cache[c].find((x) => x.id === id);
      if (!registro) continue;
      if (c === 'ocorrencias') { if (cache.versoes[k] == null) corpo.ocorrencias.push(registro); continue; }
      corpo[c].push({ registro, versao: cache.versoes[k] == null ? null : cache.versoes[k] });
    }
    return corpo;
  }
  async function enviarTudo() {
    relerCache();
    while (cache.fila.length && conectado()) {
      const lote = cache.fila[0];
      const corpo = corpoDoLote(lote);
      try {
        const r = await api('/lote', { metodo: 'POST', corpo });
        for (const c of ['agendas', 'pedidos', 'ordens']) {
          for (const x of r[c] || []) {
            cache.versoes[chave(c, x.id)] = x.versao;
            const reg = cache[c].find((y) => y.id === x.id);
            if (reg && x.numero != null && reg.numero !== x.numero) reg.numero = x.numero; // outro aparelho já tinha o número
          }
        }
        for (const o of corpo.ocorrencias) cache.versoes[chave('ocorrencias', o.id)] = 1;
        cache.fila.shift();
        gravarCache();
        avisouRede = false;
        aoMudar();
      } catch (e) {
        if (e && e.status === 0) {
          if (!avisouRede) avisar('Sem conexão: a mudança nos pedidos de produção ficou guardada neste aparelho e vai para o servidor quando a conexão voltar.');
          avisouRede = true;
          return;
        }
        // Recusado: os lotes guardados partiam do que mudou; a tela volta inteira ao que está no servidor.
        cache.fila = [];
        cache.em = null;
        gravarCache();
        avisar('Os pedidos de produção não salvaram no servidor: ' + (e && e.message ? e.message : 'erro desconhecido') + ' A tela voltou ao que está salvo.');
        // Relê direto (a fila acabou de ser esvaziada; atualizar() esperaria este envio terminar). Mudança feita enquanto relia fica na fila.
        try { const r2 = await api(''); if (!cache.fila.length) trocarPeloServidor(r2); } catch (e2) { console.warn('Pedidos de produção: não deu para reler o servidor', e2); }
        return;
      }
    }
  }
  window.addEventListener('online', () => { if (cache.fila.length) enviarFila(); });
  setInterval(() => { if (cache.fila.length && !enviando) enviarFila(); }, 30000);

  const externo = {
    colecoes: COLECOES,
    ativo,
    /** Cópia da coleção guardada: a transação mexe nela e devolve o resultado em gravar. */
    lista: (c) => clonar(cache[c] || []),
    podeGravar() {
      motivo = '';
      if (!conectado()) { motivo = 'Sem conexão com o servidor: os pedidos de produção só salvam conectados.'; return false; }
      if (!cache.em) { motivo = 'Os pedidos de produção ainda estão chegando do servidor. Tente de novo em instantes.'; atualizar().catch(() => {}); return false; }
      if (!cache.podeLancar) { motivo = 'Você não pode lançar pedido nem ordem de produção (permissão "Lançar pedido e ordem de produção").'; return false; }
      return true;
    },
    get motivo() { return motivo; },
    /** antes e depois: { agendas, ocorrencias, pedidos, ordens }. O que mudou vira um lote; o que sumiu não é apagado no servidor. */
    gravar(antes, depois) {
      const lote = [];
      for (const c of COLECOES) {
        const porId = new Map((antes[c] || []).map((x) => [x.id, JSON.stringify(x)]));
        for (const x of depois[c] || []) if (porId.get(x.id) !== JSON.stringify(x)) lote.push(chave(c, x.id));
        const ficam = new Set((depois[c] || []).map((x) => x.id));
        for (const id of porId.keys()) if (!ficam.has(id)) console.warn('Pedidos de produção: ' + c + ' ' + id + ' saiu da tela, mas não é apagado no servidor.');
      }
      if (!lote.length) return;
      mudancas++;
      for (const c of COLECOES) cache[c] = clonar(depois[c] || []);
      cache.fila.push(lote);
      gravarCache();
      enviarFila();
    },
    ligar(fnMudou, fnDoc) {
      aoMudar = fnMudou; docAtual = fnDoc;
      setTimeout(() => { atualizar().catch((e) => console.warn('Pedidos de produção: servidor indisponível; segue com o que está guardado', e)); }, 0);
    },
  };

  // Outra aba gravou: esta também passa a usar.
  window.addEventListener('storage', (e) => {
    if (e.key !== CHAVE || !e.newValue) return;
    try { const novo = JSON.parse(e.newValue); if (novo) { cache = completar(novo); mudancas++; aoMudar(); } } catch (err) { /* ignora */ }
  });

  /** Espera a fila terminar (quem sai da página logo depois de salvar não perde a mudança). */
  const esperarFila = () => (enviando || (cache.fila.length && conectado() ? enviarFila() : Promise.resolve()));

  window.CicluzPedidosProducaoApi = { CHAVE, externo, conectado, atualizar, esperarFila, get docAtual() { return docAtual(); } };
})();
