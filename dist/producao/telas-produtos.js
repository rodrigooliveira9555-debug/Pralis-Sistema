/*
 * Produtos da produção (Saídas · Mercadorias → Cadastros Geral Produção): liga um produto do Compras à produção e diz COMO ELE É
 * PEDIDO [17:40]: em qual utensílio vai, quantos cabem (largura × altura), se aceita meia, com ou sem
 * estoque, mínimo e máximo em múltiplos da meia fornada, e o tipo de conferência no abastecimento.
 * O produto em si continua no cadastro do Compras (MER - Produtos): aqui só a parte da produção.
 */
(function () {
  'use strict';
  const D = window.CicluzProducaoDominio;
  const S = window.CicluzProducaoDados;
  const SV = window.CicluzProducaoServico;
  const U = window.CicluzComprasUI;
  const CD = window.CicluzComprasDominio;
  const C = window.CicluzComprasDados;
  const M = window.CicluzProducao;
  const { el, botao, campo, entrada, seletor } = U;

  let tela = null;
  let busca = '';

  function abrir() {
    if (!tela) {
      tela = U.criarTela({ id: 'producao-produtos', titulo: 'MER - Produtos da Produção', caminho: M.CAMINHO_CAD + 'MER - Produtos da Produção', icone: 'forno', voltar: M.voltarCadastros });
      U.atalho(tela, 'Ligar produto à produção', 'M12 5v14M5 12h14', () => formulario(), { criar: true });
      document.addEventListener('cicluz-producao-mudou', () => { if (tela.view.classList.contains('show')) render(); });
    }
    tela.ativar();
    render();
  }

  const unidadeDe = (p) => (p && p.unidade ? p.unidade.toLowerCase() : 'un');
  function resumo(c, p) {
    const partes = [];
    if (c.formato) partes.push(D.resumoFormato(c.formato, S.nomeBem(c.formato.utensilioId), unidadeDe(p)));
    else partes.push('Sem utensílio de fornada');
    partes.push(c.comEstoque ? 'com estoque' : 'sem estoque');
    if (c.localProducaoId) partes.push('feito em ' + S.nomeLocalProducao(c.localProducaoId));
    if (p && (p.estoqueMin != null || p.estoqueMax != null)) partes.push('mín. ' + CD.numero(p.estoqueMin) + ' · máx. ' + CD.numero(p.estoqueMax));
    return partes.join(' · ');
  }

  function render() {
    const lista = S.producao.dados.produtos.map((c) => ({ c, p: S.produto(c.produtoId) })).filter((x) => x.p)
      .sort((a, b) => a.p.descricao.localeCompare(b.p.descricao, 'pt-BR'));
    const topo = el('div', 'profiles-controls');
    topo.append(U.nota('Os produtos vêm do cadastro do Compras (Saídas · Mercadorias → Cadastros Geral → MER - Produtos). Aqui você diz como cada um é pedido e produzido.'));
    const filtros = el('div', 'compras-filtros');
    const b = U.busca('Buscar produto', (v) => { busca = v; desenha(); });
    b.value = busca;
    filtros.append(b);
    const sec = U.secao('Produtos', lista.filter((x) => x.c.ativo !== false).length);
    const box = el('div', 'compras-lista');
    sec.append(box);
    function desenha() {
      box.replaceChildren();
      const vis = lista.filter((x) => U.dobrar(x.p.descricao).includes(U.dobrar(busca)));
      if (!lista.length) box.append(U.vazio('Nenhum produto ligado à produção.', 'Use o "+" para escolher um produto do Compras (ex.: pão de sal) e dizer como ele é pedido.'));
      vis.forEach(({ c, p }) => {
        const fichas = S.fichasDo(c.produtoId).length;
        box.append(U.linhaLista({
          icone: 'forno', titulo: p.descricao, detalhe: resumo(c, p),
          direita: [
            c.ativo === false ? U.situacao('Desligado', 'neutro') : fichas ? U.situacao(fichas + (fichas > 1 ? ' fichas' : ' ficha'), 'positivo') : U.situacao('Sem ficha', 'atencao'),
            botao('Fichas', () => M.abrir('fichas', c.produtoId)),
            botao('Editar', () => formulario(c)),
          ],
        }));
      });
    }
    desenha();
    tela.body.replaceChildren(topo, filtros, sec);
  }

  /** Produtos que ainda podem ser ligados: ativos, sem configuração. Fabricação própria primeiro. */
  /** Produtos que ainda podem ser ligados à produção: ativos e não ligados. A árvore os agrupa por grupo e subgrupo (FAB. PRÓPRIA aparece lá). */
  function candidatos() {
    const ligados = new Set(S.producao.dados.produtos.map((c) => c.produtoId));
    return S.produtos().filter((p) => p.status === 'ativo' && !ligados.has(p.id)).sort((a, b) => a.descricao.localeCompare(b.descricao, 'pt-BR'));
  }

  function formulario(c) {
    const p0 = c ? S.produto(c.produtoId) : null;
    U.dialogo({
      titulo: c ? p0.descricao : 'Ligar produto à produção', largo: true,
      subtitulo: c ? 'Como este produto é pedido e produzido' : null,
      montar: (form) => {
        const sec = (t) => { const s = el('fieldset', 'compras-fieldset'); s.append(el('legend', null, t)); form.append(s); return s; };
        const s0 = sec('Produto');
        // Produto novo: escolhido na árvore grupo › subgrupo › produto do cadastro (23/11/2026, Zé); só o produto é marcável.
        // Produto já ligado: o campo só mostra qual é (não muda).
        const arvProduto = c ? null : U.campoArvore({
          rotulo: 'Produto', titulo: 'Produto a ligar à produção', sigla: 'MER', iconeFolha: U.ICONES.produto, rotuloBusca: 'Buscar grupo, subgrupo ou produto', obrigatorio: true,
          vazio: 'Nenhum produto ativo para ligar. Cadastre antes em Saídas · Mercadorias → Cadastros Geral → MER - Produtos.',
          nos: () => U.arvoreGruposMercadoria(C.gruposMercadoria(), { produtos: candidatos(), soProdutos: true }), textoVazio: 'Selecione o produto',
        });
        const fixo = c ? seletor([[c.produtoId, p0.descricao]], c.produtoId) : null;
        if (fixo) fixo.disabled = true;
        const produto = c ? fixo : { get value() { return arvProduto.value.replace(/^prd:/, ''); }, addEventListener: (...a) => arvProduto.addEventListener(...a) };
        const processo = seletor(D.PROCESSOS, c?.processoPrincipal || '', 'Selecione');
        s0.append(campo('Produto *', c ? fixo : arvProduto, c ? null : 'Não achou? Cadastre antes em Saídas · Mercadorias → Cadastros Geral → MER - Produtos (grupo FAB. PRÓPRIA PROD FINAL ou PROD BASE).'), campo('Principal processo', processo));

        const s1 = sec('Como se pede: utensílio de fornada');
        const temFormato = el('label', 'compras-interruptor compras-largo');
        const temInput = entrada('checkbox');
        temInput.checked = c ? Boolean(c.formato) : true;
        temFormato.append(temInput, el('span', null, 'É pedido por utensílio (assadeira, lata, tira)'));
        const f = c?.formato || {};
        // Utensílios primeiro (assadeira, lata, tira); os outros bens continuam disponíveis.
        const bens = S.patrimonio.dados.bens.filter((x) => x.ativo !== false || x.id === f.utensilioId)
          .sort((a, b) => ((['utensilio', 'UTS'].includes(b.categoria)) - (['utensilio', 'UTS'].includes(a.categoria))) || a.nome.localeCompare(b.nome, 'pt-BR'));
        const utensilio = seletor(bens.map((x) => [x.id, x.nome + (x.medidas ? ' (' + CD.numero(x.medidas.largura) + '×' + CD.numero(x.medidas.comprimento) + ')' : '')]), f.utensilioId || '', bens.length ? 'Selecione' : 'Cadastre em RET - Patrimônios');
        const colunas = entrada('number', f.colunas || '', { min: 1, step: 1, inputMode: 'numeric' });
        const linhas = entrada('number', f.linhas || '', { min: 1, step: 1, inputMode: 'numeric' });
        const exatidao = seletor(D.EXATIDOES, f.exatidao || 'exato');
        const meiaL = el('label', 'compras-interruptor');
        const meiaInput = entrada('checkbox');
        meiaInput.checked = c?.formato ? Boolean(f.aceitaMeia) : true;
        meiaL.append(meiaInput, el('span', null, 'Dá para fazer meia (½) neste utensílio'));
        const resumoF = el('p', 'compras-texto-auto compras-largo');
        resumoF.setAttribute('aria-live', 'polite');
        const camposF = [campo('Utensílio *', utensilio), campo('Quantos na largura *', colunas, 'A meia divide a largura: precisa ser par.'), campo('Quantos na altura *', linhas), campo('Exatidão', exatidao), meiaL, resumoF];
        s1.append(temFormato, ...camposF);

        const s2 = sec('Estoque');
        const estL = el('label', 'compras-interruptor compras-largo');
        const estInput = entrada('checkbox');
        estInput.checked = c ? Boolean(c.comEstoque) : true;
        estL.append(estInput, el('span', null, 'Este produto tem estoque? (pronto ou cru)'));
        // Mínimo e máximo: um só, o do cadastro do produto no Compras (P-71, Zé 01/12/2026). Aqui só aparece; edita-se no produto.
        const minMax = el('p', 'profiles-note compras-largo'); minMax.setAttribute('aria-live', 'polite');
        const prodMax = entrada('number', c?.producaoMax ?? '', { min: 0, inputMode: 'decimal' });
        // Local do estoque escolhido na árvore Área › Setor › Subsetor (23/11/2026, Zé), como o setor de estoque do produto. Grava o id do nó.
        const localEst = U.campoLocal({ rotulo: 'Local do estoque', titulo: 'Local do estoque do produto', valor: c?.localEstoqueId || '', textoVazio: 'Sem local' });
        const dicaMult = el('small', 'profiles-note');
        s2.append(estL, minMax, campo('Produção máxima por pedido', prodMax), campo('Local do estoque', localEst), dicaMult);

        // Onde é produzido (P-71 F2): o local de produção (cozinha) cadastrado em MER - Locais de Produção.
        // Massa base (P-71, pendência i): se este produto é uma massa base, produzi-la junto com os pedidos dos produtos que a usam.
        const sMassa = sec('Se for massa base');
        const massaL = el('label', 'compras-interruptor compras-largo'); const massaIn = entrada('checkbox'); massaIn.checked = Boolean(c && c.gerarComPedidos);
        massaL.append(massaIn, el('span', null, 'Produzir esta massa junto com os pedidos dos produtos que a usam'));
        sMassa.append(massaL, U.nota('Ligado: o pedido de pão de sal (com esta massa base na ficha) gera antes a ordem desta massa, na quantidade somada (kg). Precisa da ficha desta massa e da unidade KG ou G. Desligado: a massa sai do estoque, como hoje.'));
        const sLocal = sec('Onde é produzido');
        const opcLp = S.locaisProducao().filter((x) => x.ativo !== false || x.id === c?.localProducaoId).map((x) => [x.id, x.nome + (x.ativo === false ? ' (inativo)' : '')]);
        const localProd = seletor(opcLp, c?.localProducaoId || '', opcLp.length ? 'Sem local escolhido' : 'Cadastre em MER - Locais de Produção');
        sLocal.append(campo('Local de produção', localProd, 'A cozinha que faz este produto; quem ela atende fica no cadastro do local.'));

        const s3 = sec('Abastecimento');
        const conf = seletor(D.CONFERENCIAS, c?.conferencia || 'nenhuma');
        s3.append(campo('Precisa de conferência no recebimento?', conf, '2 etapas: confere na saída da produção e de novo na chegada à loja, por outra pessoa.'));
        // Modelo por unidade (P-71 F4): cada unidade pode pedir do estoque ou direto à produção, e conferir ou não, por perguntas sim/não.
        const empresas = S.empresas();
        const porUnidade = {};
        if (empresas.length) {
          const sU = sec('Por unidade (se for diferente do produto)');
          empresas.forEach((e) => {
            const u = (c && c.porUnidade && c.porUnidade[e.id]) || {};
            const nomeU = (e.nomeFantasia || e.razaoSocial || 'Empresa');
            const est = seletor([['', 'Igual ao produto'], ['sim', 'Sim, sai do estoque'], ['nao', 'Não, direto da produção']], u.comEstoque === true ? 'sim' : u.comEstoque === false ? 'nao' : '');
            const cf = seletor([['', 'Igual ao produto'], ...D.CONFERENCIAS], u.conferencia || '');
            porUnidade[e.id] = { est, cf };
            sU.append(campo(nomeU + ': pede do estoque?', est), campo(nomeU + ': conferência no recebimento', cf));
          });
        }

        const formatoAtual = () => (temInput.checked ? { utensilioId: utensilio.value, colunas: Number(colunas.value) || 0, linhas: Number(linhas.value) || 0, exatidao: exatidao.value, aceitaMeia: meiaInput.checked } : null);
        const atualiza = () => {
          camposF.forEach((x) => { x.style.display = temInput.checked ? '' : 'none'; });
          const fa = formatoAtual();
          const un = unidadeDe(S.produto(produto.value));
          if (fa && D.fornada(fa)) {
            const erroF = D.validarFormato(fa);
            resumoF.textContent = erroF && erroF.includes('par') ? erroF : D.resumoFormato(fa, utensilio.selectedOptions[0]?.textContent || 'Utensílio', un) + ' · pedidos de ' + D.passo(fa) + ' em ' + D.passo(fa);
          } else resumoF.textContent = temInput.checked ? 'Preencha largura e altura para ver a fornada.' : '';
          dicaMult.textContent = fa && D.passo(fa) ? 'Produção máxima: múltiplos de ' + D.passo(fa) + ' ' + un + ' (' + D.multiplos(D.passo(fa), D.passo(fa) * 4).join(', ') + '…). A reposição arredonda para o mesmo passo.' : '';
          const pr = S.produto(produto.value);
          const tem = pr && (pr.estoqueMin != null && pr.estoqueMin !== '' || pr.estoqueMax != null && pr.estoqueMax !== '');
          minMax.textContent = !pr ? '' : tem ? 'Estoque mínimo ' + CD.numero(pr.estoqueMin) + ' · máximo ' + CD.numero(pr.estoqueMax) + ' ' + un + ' (do cadastro do produto; muda-se lá, em MER - Produtos).' : 'Estoque mínimo e máximo: preencha no cadastro do produto (MER - Produtos). Sem mínimo, a Produção não sugere reposição.';
        };
        [temInput, utensilio, colunas, linhas, meiaInput, produto].forEach((x) => { x.addEventListener('input', atualiza); x.addEventListener('change', atualiza); });
        atualiza();

        if (c) {
          const rod = el('div', 'compras-form-rodape');
          rod.append(botao(c.ativo === false ? 'Religar à produção' : 'Desligar da produção', () => { const r = SV.desligarProducao(c.produtoId); if (r.erro) return U.avisar(r.erro); form.closest('dialog').close(); U.avisar('Produto atualizado.'); }));
          form.append(rod);
        }
        return { produto, processo, formatoAtual, estInput, prodMax, localEst, localProd, conf, porUnidade, massaIn };
      },
      rotuloSalvar: 'Salvar produto',
      salvar: (x) => {
        const n = (i) => (String(i.value).trim() === '' ? null : Number(i.value));
        const r = SV.salvarConfig({
          produtoId: x.produto.value, processoPrincipal: x.processo.value, formato: x.formatoAtual(), comEstoque: x.estInput.checked,
          producaoMax: n(x.prodMax), localProducaoId: x.localProd.value, gerarComPedidos: x.massaIn.checked,
          porUnidade: Object.fromEntries(Object.entries(x.porUnidade).map(([id, s]) => [id, { comEstoque: s.est.value === 'sim' ? true : s.est.value === 'nao' ? false : null, conferencia: s.cf.value }])), localEstoqueId: x.localEst.value, conferencia: x.conf.value,
        });
        if (r.erro) return r.erro;
        U.avisar('Produto salvo.');
      },
    });
  }

  M.registrar('produtos', abrir);
})();
