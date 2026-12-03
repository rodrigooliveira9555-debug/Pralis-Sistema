/*
 * MER - Produção do Produto (Saídas · Mercadorias → Cadastros Geral Produção), desde 02/12/2026 (decisão do Zé).
 * O produto fabricado nasce na Ficha do Produto (tela nova /novo/fichas): lá ficam como ele é pedido (mínimo, múltiplos, máximo,
 * utensílio padrão e quanto cabe), o modelo de pedido (do estoque ou direto da produção) e o papel (final ou base). Esta tela mostra
 * esse resumo SÓ PARA LER, com o link para a Ficha, e edita apenas o que a Ficha não tem: o local de produção (cozinha), o local do
 * estoque, a conferência no recebimento e o modelo por unidade. Um lugar para cada coisa.
 */
(function () {
  'use strict';
  const D = window.CicluzProducaoDominio;
  const S = window.CicluzProducaoDados;
  const SV = window.CicluzProducaoServico;
  const U = window.CicluzComprasUI;
  const CD = window.CicluzComprasDominio;
  const M = window.CicluzProducao;
  const { el, botao, campo, seletor } = U;
  const TITULO = 'MER - Produção do Produto';
  // Rótulos iguais aos da Ficha do Produto (servidor/telas/src/paginas/FichaForm.tsx).
  const MODELOS = { estoque: 'Pede ao estoque', direto: 'Pede direto à produção', estoque_horario: 'Estoque por horário' };

  let tela = null;
  let busca = '';

  function abrir() {
    if (!tela) {
      tela = U.criarTela({ id: 'producao-produtos', titulo: TITULO, caminho: M.CAMINHO_CAD + TITULO, icone: 'forno', voltar: M.voltarCadastros });
      document.addEventListener('cicluz-producao-mudou', () => { if (tela.view.classList.contains('show')) render(); });
    }
    tela.ativar();
    render();
  }

  const unidadeDe = (p) => (p && p.unidade ? p.unidade.toLowerCase() : 'un');
  const volta = () => '?volta=' + encodeURIComponent(location.pathname + location.search + location.hash);
  /** Link para a Ficha do Produto (tela nova); sem id, a lista dos fabricados. */
  function linkFicha(produtoId, texto) {
    const a = el('a', 'btn secondary', texto);
    a.href = '/novo/fichas' + (produtoId ? '/' + encodeURIComponent(produtoId) : '') + volta();
    return a;
  }

  /** Resumo da regra da Ficha, só leitura: mínimo, múltiplos, máximo, utensílio, modelo de pedido. */
  function textoRegra(r, p) {
    const un = unidadeDe(p);
    const partes = [r.papel === 'base' ? 'Produto base' : 'Produto final'];
    partes.push(r.minimo != null ? 'mínimo ' + CD.numero(r.minimo) + ' ' + un + (r.multiplo ? ', em múltiplos' : '') : 'sem mínimo');
    if (r.maximo != null) partes.push('máximo ' + CD.numero(r.maximo) + ' ' + un);
    if (r.utensilioPadraoId) partes.push(S.nomeBem(r.utensilioPadraoId) + (r.porUtensilio > 0 ? ' com ' + CD.numero(r.porUtensilio) + ' ' + un : ''));
    if (r.papel !== 'base') partes.push(MODELOS[r.modelo] || 'modelo de pedido a definir');
    return partes.join(' · ');
  }
  /** O que esta tela guarda (os extras), em uma linha. */
  function textoExtras(c) {
    const partes = [];
    partes.push(c.localProducaoId ? 'feito em ' + S.nomeLocalProducao(c.localProducaoId) : 'sem local de produção');
    if (c.localEstoqueId) partes.push('estoque em ' + S.nomeLocal(c.localEstoqueId));
    partes.push(D.nomeDe(D.CONFERENCIAS, c.conferencia || 'nenhuma'));
    const proprias = Object.keys(c.porUnidade || {}).length;
    if (proprias) partes.push(proprias + (proprias > 1 ? ' unidades com modelo próprio' : ' unidade com modelo próprio'));
    return partes.join(' · ');
  }

  function render() {
    const lista = S.produzidos().sort((a, b) => a.p.descricao.localeCompare(b.p.descricao, 'pt-BR'));
    const topo = el('div', 'profiles-controls');
    topo.append(U.nota('O produto fabricado nasce na Ficha do Produto (como se pede, mínimo, múltiplos, máximo e utensílio). Aqui ficam só a cozinha, o local do estoque, a conferência no recebimento e o que muda por unidade. Fabricado sem a Etapa 1 da Ficha não aparece aqui.'));
    const filtros = el('div', 'compras-filtros');
    const b = U.busca('Buscar produto', (v) => { busca = v; desenha(); });
    b.value = busca;
    filtros.append(b, linkFicha('', 'Abrir a Ficha do Produto'));
    const sec = U.secao('Produtos', lista.length);
    const box = el('div', 'compras-lista');
    sec.append(box);
    function desenha() {
      box.replaceChildren();
      const vis = lista.filter((x) => U.dobrar(x.p.descricao).includes(U.dobrar(busca)));
      if (!lista.length) box.append(U.vazio('Nenhum produto com a Etapa 1 da Ficha do Produto.', 'Cadastre o produto fabricado em MER - Ficha do Produto (como fica pronto e como se pede); depois ele aparece aqui.'));
      vis.forEach(({ r, p, c }) => {
        const situacao = r.situacaoFicha === 'completa' ? U.situacao('Ficha completa', 'positivo') : U.situacao('Ficha pendente', 'atencao');
        box.append(U.linhaLista({
          icone: 'forno', titulo: p.descricao, detalhe: textoRegra(r, p) + ' · ' + textoExtras(c),
          direita: [situacao, linkFicha(p.id, 'Abrir a Ficha'), botao('Editar', () => formulario(r, p))],
        }));
      });
    }
    desenha();
    tela.body.replaceChildren(topo, filtros, sec);
  }

  function formulario(r, p) {
    const c = S.config(p.id) || {};
    U.dialogo({
      titulo: p.descricao, largo: true, subtitulo: 'Cozinha, local do estoque, conferência e por unidade',
      montar: (form) => {
        const sec = (t) => { const s = el('fieldset', 'compras-fieldset'); s.append(el('legend', null, t)); form.append(s); return s; };
        // Da Ficha do Produto: só leitura (muda-se lá).
        const sFicha = sec('Da Ficha do Produto');
        const resumo = el('p', 'profiles-note compras-largo', textoRegra(r, p) + '. ' + (r.situacaoFicha === 'completa' ? 'Ficha completa.' : D.motivoSemPedido(p.descricao, r)));
        const tem = p.estoqueMin != null && p.estoqueMin !== '' || p.estoqueMax != null && p.estoqueMax !== '';
        const minMax = el('p', 'profiles-note compras-largo', tem ? 'Estoque mínimo ' + CD.numero(p.estoqueMin) + ' · máximo ' + CD.numero(p.estoqueMax) + ' ' + unidadeDe(p) + ' (do cadastro do produto; muda-se lá, em MER - Produtos).' : 'Estoque mínimo e máximo: preencha no cadastro do produto (MER - Produtos). Sem mínimo, a Produção não sugere reposição.');
        sFicha.append(resumo, minMax, linkFicha(p.id, 'Abrir a Ficha'));

        // Onde é produzido (P-71 F2): o local de produção (cozinha) cadastrado em MER - Locais de Produção.
        const sLocal = sec('Onde é produzido e onde fica o estoque');
        const opcLp = S.locaisProducao().filter((x) => x.ativo !== false || x.id === c.localProducaoId).map((x) => [x.id, x.nome + (x.ativo === false ? ' (inativo)' : '')]);
        const localProd = seletor(opcLp, c.localProducaoId || '', opcLp.length ? 'Sem local escolhido' : 'Cadastre em MER - Locais de Produção');
        // Local do estoque escolhido na árvore Área › Setor › Subsetor (23/11/2026, Zé), como o setor de estoque do produto. Grava o id do nó.
        const localEst = U.campoLocal({ rotulo: 'Local do estoque', titulo: 'Local do estoque do produto', valor: c.localEstoqueId || '', textoVazio: 'Sem local' });
        sLocal.append(campo('Local de produção', localProd, 'A cozinha que faz este produto; quem ela atende fica no cadastro do local.'), campo('Local do estoque', localEst));

        const s3 = sec('Abastecimento');
        const conf = seletor(D.CONFERENCIAS, c.conferencia || 'nenhuma');
        s3.append(campo('Precisa de conferência no recebimento?', conf, '2 etapas: confere na saída da produção e de novo na chegada à loja, por outra pessoa.'));
        // Modelo por unidade (P-71 F4): cada unidade pode pedir do estoque ou direto à produção, e conferir ou não, por perguntas sim/não.
        const empresas = S.empresas();
        const porUnidade = {};
        if (empresas.length) {
          const sU = sec('Por unidade (se for diferente do que a Ficha diz)');
          empresas.forEach((e) => {
            const u = (c.porUnidade && c.porUnidade[e.id]) || {};
            const nomeU = (e.nomeFantasia || e.razaoSocial || 'Empresa');
            const est = seletor([['', 'Igual à Ficha'], ['sim', 'Sim, sai do estoque'], ['nao', 'Não, direto da produção']], u.comEstoque === true ? 'sim' : u.comEstoque === false ? 'nao' : '');
            const cf = seletor([['', 'Igual ao produto'], ...D.CONFERENCIAS], u.conferencia || '');
            porUnidade[e.id] = { est, cf };
            sU.append(campo(nomeU + ': pede do estoque?', est), campo(nomeU + ': conferência no recebimento', cf));
          });
        }
        return { localProd, localEst, conf, porUnidade };
      },
      rotuloSalvar: 'Salvar',
      salvar: (x) => {
        const res = SV.salvarConfig({
          produtoId: p.id, localProducaoId: x.localProd.value, localEstoqueId: x.localEst.value, conferencia: x.conf.value,
          porUnidade: Object.fromEntries(Object.entries(x.porUnidade).map(([id, s]) => [id, { comEstoque: s.est.value === 'sim' ? true : s.est.value === 'nao' ? false : null, conferencia: s.cf.value }])),
        });
        if (res.erro) return res.erro;
        U.avisar('Produção do produto salva.');
      },
    });
  }

  M.registrar('produtos', abrir);
})();
