/*
 * Produção e Patrimônio: armazenamento local (uma chave por assunto), no mesmo padrão do Compras:
 * documento versionado, gravação transacional, relê o que outra aba gravou e avisa as telas.
 * Com login, as duas chaves vão para o banco pela sincronização do S2 (servidor/shared/src/documentos.ts).
 *
 *  - cicluz-producao-v1:   configuração extra da produção por produto (a regra de pedido vem da Ficha do Produto, no servidor:
 *                          producao/fichas-api.js), fichas técnicas, agendamentos,
 *                          pedidos de produção e ordens (vínculo com o produto do Compras pelo id).
 *  - cicluz-patrimonio-v1: bens (RET - Patrimônios). Antes desta versão a tela não salvava nada.
 *
 * Começam vazias: sem dados de exemplo, para nada fictício ir para o banco.
 */
(function () {
  'use strict';

  /**
   * externo (opcional): coleções que moram no SERVIDOR: os bens do Patrimônio (externo.colecao, producao/patrimonio-api.js) e os
   * agendamentos, pedidos e ordens da Produção (externo.colecoes, producao/pedidos-api.js; P-97, entrega 6). Com várias coleções, a
   * transação entrega a gravar(antes, depois) um objeto { coleção: lista }. Quando
   * externo.ativo(documento) for verdadeiro, as telas veem essa coleção vinda do servidor, cada transação entrega a lista de
   * antes e a de depois para externo.gravar e o documento guarda só o resto (a coleção antiga fica como estava, sem apagar).
   */
  function criarArmazem(KEY, COLECOES, evento, externo) {
    const vazio = () => Object.assign({ versao: 1 }, Object.fromEntries(COLECOES.map((c) => [c, []])));
    const completar = (d) => { for (const c of COLECOES) if (!Array.isArray(d[c])) d[c] = []; return d; };
    const valido = (d) => d && typeof d === 'object' && !Array.isArray(d);
    let doc = vazio(); // como está no localStorage
    let dados = doc; // o que as telas veem
    let erroLeitura = false;
    let motivoFalha = '';
    const externoAtivo = () => Boolean(externo && externo.ativo(doc));
    const varias = Boolean(externo && externo.colecoes);
    const colecoesExternas = externo ? (externo.colecoes || [externo.colecao]) : [];
    // Com a coleção externa, as telas veem uma CÓPIA do documento (sem a coleção antiga) mais a coleção do servidor: assim uma
    // mudança feita na transação não altera o documento por baixo (a comparação do que mudou fica certa e o erro volta atrás inteiro).
    const montar = () => {
      if (!externoAtivo()) { dados = doc; return; }
      const resto = Object.assign({}, doc);
      for (const c of colecoesExternas) delete resto[c];
      dados = Object.assign(structuredClone(resto), Object.fromEntries(colecoesExternas.map((c) => [c, externo.lista(c)])));
    };
    try {
      const salvo = JSON.parse(localStorage.getItem(KEY) || 'null');
      if (salvo) { if (!valido(salvo)) throw new Error('formato'); doc = completar(salvo); }
    } catch (e) { erroLeitura = true; }
    montar();

    function transacao(mudanca) {
      try {
        const atual = JSON.parse(localStorage.getItem(KEY) || 'null');
        if (valido(atual)) doc = completar(atual);
      } catch (e) { /* mantém a cópia em memória */ }
      montar();
      motivoFalha = '';
      const comExterno = externoAtivo();
      if (comExterno && !externo.podeGravar()) { motivoFalha = externo.motivo; return false; }
      const antes = structuredClone(dados);
      const textoAntes = JSON.stringify(dados);
      try {
        if (erroLeitura) throw new Error('leitura');
        const r = mudanca(dados);
        const texto = JSON.stringify(dados);
        if (texto !== textoAntes) {
          if (comExterno) {
            const novoDoc = Object.assign({}, dados, Object.fromEntries(colecoesExternas.map((c) => [c, doc[c]])));
            const textoDoc = JSON.stringify(novoDoc);
            if (textoDoc !== JSON.stringify(doc)) localStorage.setItem(KEY, textoDoc);
            doc = novoDoc;
            const mudou = colecoesExternas.filter((c) => JSON.stringify(antes[c]) !== JSON.stringify(dados[c]));
            if (varias && mudou.length) externo.gravar(Object.fromEntries(colecoesExternas.map((c) => [c, antes[c]])), Object.fromEntries(colecoesExternas.map((c) => [c, dados[c]])));
            else if (mudou.length) externo.gravar(antes[mudou[0]], dados[mudou[0]]);
          } else {
            localStorage.setItem(KEY, texto);
            doc = dados;
          }
          montar();
          document.dispatchEvent(new CustomEvent(evento));
        }
        return r === undefined ? true : r;
      } catch (e) {
        dados = antes;
        console.warn(KEY + ': alteração não salva', e);
        return false;
      }
    }
    window.addEventListener('storage', (e) => {
      if (e.key !== KEY || !e.newValue) return;
      try { const novo = JSON.parse(e.newValue); if (valido(novo)) { doc = completar(novo); montar(); document.dispatchEvent(new CustomEvent(evento, { detail: { externo: true } })); } } catch (err) { /* ignora */ }
    });
    if (externo) externo.ligar(() => { montar(); document.dispatchEvent(new CustomEvent(evento, { detail: { externo: true } })); }, () => doc);
    return { KEY, get dados() { return dados; }, get erroLeitura() { return erroLeitura; }, get motivoFalha() { return motivoFalha; }, get noServidor() { return externoAtivo(); }, transacao };
  }

  // "ingredientes" (18/11/2026): coleção nova e opcional; documento antigo sem ela ganha a lista vazia ao abrir, sem migração.
  // "locaisProducao" (P-71 F2, 01/12/2026): coleção nova e opcional, mesma regra (documento antigo ganha a lista vazia, sem migração).
  // Agendamentos, pedidos e ordens no servidor (P-97, entrega 6, 0087): producao/pedidos-api.js, carregado antes deste arquivo.
  const producao = criarArmazem('cicluz-producao-v1', ['produtos', 'fichas', 'agendas', 'ocorrencias', 'pedidos', 'ordens', 'ingredientes', 'locaisProducao'], 'cicluz-producao-mudou', window.CicluzPedidosProducaoApi ? window.CicluzPedidosProducaoApi.externo : null);
  // Bens no servidor (passo 2 da Ficha do Produto): producao/patrimonio-api.js, carregado antes deste arquivo.
  const patrimonio = criarArmazem('cicluz-patrimonio-v1', ['bens', 'tipos'], 'cicluz-patrimonio-mudou', window.CicluzPatrimonioApi ? window.CicluzPatrimonioApi.externo : null); // "tipos" (27/11/2026): lista editável de Tipo do bem (desde o P-65, cada tipo com o grupoId = subgrupo de RET › INVESTIMENTO); coleção nova e opcional, sem migração

  /* ---------- Integrações (só leitura) ---------- */
  const C = () => window.CicluzComprasDados;

  /** Nós da árvore Área / Setor com o caminho completo; o vínculo é pelo id do nó. */
  function locais() {
    const r = [];
    try {
      const salvo = JSON.parse(localStorage.getItem('cicluz-location-tree-v1') || '[]');
      const raiz = Array.isArray(salvo) ? salvo : salvo.tree || [];
      const andar = (nos, pai) => nos.forEach((n) => {
        if (!n || !n.id) return;
        const caminho = pai ? pai + ' › ' + n.name : n.name;
        r.push({ id: n.id, nome: n.name, caminho });
        andar(n.children || [], caminho);
      });
      andar(raiz, '');
    } catch (e) { /* sem árvore salva */ }
    return r;
  }
  const local = (id) => locais().find((l) => l.id === id);
  const nomeLocal = (id) => { if (!id) return ''; const l = local(id); return l ? l.caminho : 'Local não encontrado'; };

  const produtos = () => C().dados.produtos;
  const produto = (id) => C().produto(id);
  const nomeProduto = (id) => { const p = produto(id); return p ? p.descricao : 'Produto não encontrado'; };
  const unidades = () => C().unidades();

  /** Fornecedores do cadastro do Compras (MER - Fornecedores), o único cadastro de fornecedor; vínculo pelo id. */
  const fornecedores = () => C().dados.fornecedores;
  const nomeFornecedor = (id) => { if (!id) return ''; const f = C().fornecedor(id); return f ? f.nome : 'Fornecedor não encontrado'; };
  /** Grupos e subgrupos de DES - Grupos de Despesas (cicluz-financial-hierarchy-v1), só leitura; vínculo pelos ids. */
  function gruposDespesa() {
    let lista = null;
    try { if (typeof financialGroups !== 'undefined') lista = financialGroups.despesas; } catch (e) { /* ainda não carregado */ }
    if (!lista) {
      try { lista = (JSON.parse(localStorage.getItem('cicluz-financial-hierarchy-v1') || 'null') || {}).despesas; } catch (e) { lista = null; }
    }
    return (Array.isArray(lista) ? lista : []).map((g) => ({ id: g.id, nome: g.name, ativo: g.active !== false, subgrupos: (g.children || []).map((s) => ({ id: s.id, nome: s.name, ativo: s.active !== false })) }));
  }
  function nomeGrupoDespesa(grupoId, subgrupoId) {
    if (!grupoId) return '';
    const g = gruposDespesa().find((x) => x.id === grupoId);
    if (!g) return 'Grupo não encontrado';
    const s = g.subgrupos.find((x) => x.id === subgrupoId);
    return s ? g.nome + ' › ' + s.nome : g.nome;
  }

  const bem = (id) => patrimonio.dados.bens.find((b) => b.id === id);
  const nomeBem = (id) => { const b = bem(id); return b ? b.nome : 'Bem não encontrado'; };
  /**
   * Catálogo único de processos (Ficha do Produto — Estrutura e Processos, A1, 10/12/2026): a tabela tipos_processo da empresa, que chega
   * no resumo do Patrimônio (producao/patrimonio-api.js, guardado no aparelho), na ordem da produção. Aparelho que nunca recebeu o resumo
   * (primeiro uso sem internet): vale a carga inicial do mesmo catálogo (PROCESSOS_INICIAIS, os mesmos ids que o servidor grava).
   */
  const PAT = () => window.CicluzPatrimonioDominio;
  const processos = () => {
    const doServidor = window.CicluzPatrimonioApi ? window.CicluzPatrimonioApi.tiposProcesso() : [];
    return PAT().ordenarProcessos(doServidor.length ? doServidor : PAT().PROCESSOS_INICIAIS.map(([id, nome]) => ({ id, nome, ativo: true })));
  };
  const nomeProcesso = (valor) => PAT().nomeDoProcesso(valor, processos());
  /**
   * Regra de pedido da Ficha do Produto (servidor, /api/fichas/resumo; producao/fichas-api.js): mínimo, múltiplos, máximo, utensílio
   * padrão, ciclos, modelo de pedido, papel (final/base) e a situação da ficha. null = o fabricado ainda não tem o Como se pede.
   */
  const regra = (produtoId) => (window.CicluzFichasApi ? window.CicluzFichasApi.regra(produtoId) : null);
  /**
   * Configuração EXTRA do produto na Produção (MER - Produção do Produto): só o que a Ficha não tem — local de produção
   * (localProducaoId), local do estoque (localEstoqueId), conferência no recebimento e o modelo por unidade (porUnidade). Desde
   * 03/12/2026 mora no SERVIDOR (tabela produtos_producao, tela React /novo/producao-produto) e chega no resumo da Ficha
   * (regra.producao). Pode não existir (vale o padrão). O que estava em cicluz-producao-v1 › produtos[] foi copiado uma vez para a
   * tabela e fica no documento, sem uso (nada é apagado).
   */
  const config = (produtoId) => { const r = regra(produtoId); return r && r.producao ? { produtoId, ...r.producao } : undefined; };
  /**
   * Fichas técnicas: moram no servidor desde a Ficha Técnica nova (Bloco C, C2, 11/12/2026; tela na Ficha do Produto). Chegam pela porta
   * producao/fichas-tecnicas-api.js já no formato do motor; sem cópia no aparelho ainda, valem as do documento antigo (as mesmas que o
   * servidor copiou).
   */
  const fichas = () => (window.CicluzFichasTecnicasApi && window.CicluzFichasTecnicasApi.guardadas()) || producao.dados.fichas;
  const ficha = (id) => fichas().find((f) => f.id === id);
  const fichasDo = (produtoId) => fichas().filter((f) => f.produtoId === produtoId);
  const fichaPadrao = (produtoId) => fichasDo(produtoId).find((f) => f.padrao && f.ativa !== false) || fichasDo(produtoId).find((f) => f.ativa !== false);
  /**
   * Produtos fabricados com o Como se pede (têm regra) e ativos no Compras: { r (regra), p (produto), c (configuração
   * extra, ou { produtoId } se ainda não houver) }. O produto fabricado nasce no cadastro de produtos; não há mais "ligar à produção" aqui.
   */
  const produzidos = () => (window.CicluzFichasApi ? window.CicluzFichasApi.regras() : [])
    .map((r) => ({ r, p: produto(r.produtoId), c: config(r.produtoId) || { produtoId: r.produtoId } }))
    .filter((x) => x.p && x.p.status === 'ativo');

  /**
   * Cargos do cadastro de Cargos do S2 (jobsCurrent, em index.html). O S2 não tem id fixo de cargo: a chave é
   * 'ref:N' (referência) ou 'local:N' (criado aqui), e o cadastro de salários guarda chave + nome. A ficha guarda
   * os dois e resolve pela chave conferindo o nome; se o nome não bater, procura pelo nome.
   */
  function cargos() {
    try { return (typeof jobsCurrent === 'function' ? jobsCurrent() : []).map((x) => ({ key: x.key, nome: x.j.nome, salario: window.CicluzComprasDominio.lerNumero(x.j.valor) })).sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR')); } catch (e) { return []; }
  }
  function cargo(key, nome) {
    const lista = cargos();
    return lista.find((c) => c.key === key && (!nome || c.nome === nome)) || (nome ? lista.find((c) => c.nome === nome) : null) || null;
  }
  const nomeCargo = (key, nome) => { if (!key && !nome) return ''; const c = cargo(key, nome); return c ? c.nome : (nome || 'Cargo não encontrado') + ' (fora do cadastro)'; };

  /**
   * Parâmetros da produção: a regra por vínculo e a equipe (MER - Locais de Produção, no servidor desde 08/12/2026; cópia no aparelho por
   * producao/locais-api.js). Sem cópia do servidor ainda, valem os do documento. Os números do custo (horas, encargos, kWh e gás) só o
   * servidor usa, nas contas da ficha técnica (Bloco C, C3).
   */
  const locaisDoServidor = () => (window.CicluzLocaisProducaoApi ? window.CicluzLocaisProducaoApi.guardados() : null);
  const parametros = () => {
    const doc = producao.dados.parametros || {};
    // A regra por vínculo e a equipe moram no servidor desde 08/12/2026 (MER - Locais de Produção, tela nova).
    const locais = locaisDoServidor();
    return { ...doc, ...(locais ? { regrasVinculo: locais.regras, equipe: locais.equipe } : {}) };
  };

  /**
   * Locais de produção (cozinhas) e unidades (empresas de Configurações › Empresa, só leitura; vínculo pelo id). As cozinhas moram no
   * servidor desde 08/12/2026 (cópia no aparelho por producao/locais-api.js); sem cópia do servidor ainda, valem as do documento.
   */
  const locaisProducao = () => { const s = locaisDoServidor(); return s ? s.locais : producao.dados.locaisProducao; };
  const localProducao = (id) => locaisProducao().find((l) => l.id === id);
  const nomeLocalProducao = (id) => { if (!id) return ''; const l = localProducao(id); return l ? l.nome : 'Local de produção não encontrado'; };
  const empresas = () => { try { return window.CicluzEmpresa ? window.CicluzEmpresa.todas() : []; } catch (e) { return []; } };
  const nomeEmpresa = (id) => { const e = empresas().find((x) => x.id === id); return e ? (e.nomeFantasia || e.razaoSocial || 'Empresa') : id ? 'Empresa não encontrada' : ''; };
  const nomeVinculo = (id) => { const v = window.CicluzEmpresa ? window.CicluzEmpresa.VINCULOS : []; return (v.find(([k]) => k === id) || [])[1] || id; };

  const novoId = (prefixo) => C().novoId(prefixo);
  const agoraIso = () => new Date().toISOString();
  const hojeIso = () => C().hojeIso();

  window.CicluzProducaoDados = {
    producao, patrimonio, criarArmazem,
    locais, local, nomeLocal, produtos, produto, nomeProduto, unidades,
    fornecedores, nomeFornecedor, gruposDespesa, nomeGrupoDespesa,
    bem, nomeBem, processos, nomeProcesso, cargos, cargo, nomeCargo, parametros, regra, config, fichas, ficha, fichasDo, fichaPadrao, produzidos,
    locaisProducao, localProducao, nomeLocalProducao, empresas, nomeEmpresa, nomeVinculo,
    novoId, agoraIso, hojeIso,
    get RESPONSAVEIS() { return C().RESPONSAVEIS; },
    responsavel: (id) => C().responsavel(id),
  };
})();
