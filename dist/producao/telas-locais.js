/*
 * MER - Locais de Produção (Saídas · Mercadorias → Cadastros Geral Produção) — Produção Inteligente, P-71 F2 (01/12/2026).
 * Duas partes na mesma tela:
 *  1) LOCAIS DE PRODUÇÃO (ponto B da especificação): a cozinha, onde fica (nó da árvore de locais), a unidade dona (empresa de
 *     Configurações › Empresa), o modelo (unificada: atende várias unidades; individual: só a própria) e as unidades atendidas;
 *  2) REGRA POR VÍNCULO: para cada tipo de vínculo da empresa, se a produção passa por transferência interna ou por compra e venda
 *     com nota fiscal. Só configuração: nada aqui emite documento nem lança dinheiro.
 * Regras em producao/dominio.js (validarLocalProducao, regrasVinculo); gravação em producao/servico.js. Dados em cicluz-producao-v1
 * (coleção locaisProducao e parametros.regrasVinculo).
 */
(function () {
  'use strict';
  const S = window.CicluzProducaoDados;
  const SV = window.CicluzProducaoServico;
  const D = window.CicluzProducaoDominio;
  const U = window.CicluzComprasUI;
  const M = window.CicluzProducao;
  if (!S || !SV || !D || !U || !M) return;
  const { el, botao, campo, entrada, seletor } = U;
  const TITULO = 'MER - Locais de Produção';
  const nomeDe = (lista, id) => (lista.find(([k]) => k === id) || [])[1] || '';

  let tela = null;
  function abrir() {
    if (!tela) {
      tela = U.criarTela({ id: 'producao-locais', titulo: TITULO, caminho: M.CAMINHO_CAD + TITULO, icone: 'predio', voltar: M.voltarCadastros });
      U.atalho(tela, 'Novo local de produção', 'M12 5v14M5 12h14', () => formulario(), { criar: true });
      document.addEventListener('cicluz-producao-mudou', () => { if (tela.view.classList.contains('show')) render(); });
    }
    tela.ativar();
    render();
  }

  function render() {
    const locais = S.locaisProducao().slice().sort((a, b) => (a.ativo === b.ativo ? a.nome.localeCompare(b.nome, 'pt-BR') : a.ativo === false ? 1 : -1));
    const ativos = locais.filter((l) => l.ativo !== false).length;
    const sec = U.secao('Locais de produção', undefined, U.pontaDaLista(ativos, ativos + (ativos === 1 ? ' local ativo' : ' locais ativos')));
    sec.querySelector('.compras-secao-cab h3').replaceChildren(U.botaoTitulo('Novo Local', 'Cadastrar local de produção', () => formulario()));
    const linhas = el('div', 'compras-lista');
    if (!locais.length) linhas.append(U.vazio('Nenhum local de produção cadastrado.', 'Use "Novo Local": a cozinha, a unidade dona e quem ela atende.'));
    locais.forEach((l) => {
      const atende = D.unidadesAtendidas(l).map(S.nomeEmpresa).filter(Boolean);
      const semUnidade = S.empresas().length && !l.empresaId;
      const detalhe = [S.nomeLocal(l.localId), l.empresaId ? S.nomeEmpresa(l.empresaId) : '', nomeDe(D.MODELOS_LOCAL, l.modelo).replace(/ \(.*/, ''), atende.length ? 'atende ' + atende.join(', ') : ''].filter(Boolean).join(' · ');
      const linha = U.linhaLista({ icone: 'predio', titulo: l.nome, detalhe: semUnidade ? detalhe + ' · sem unidade: edite para escolher a unidade e quem ela atende' : detalhe, estado: l.ativo === false ? 'Inativo' : semUnidade ? 'Completar' : 'Ativo',
        acoes: { rotulo: l.nome, lista: linhas, aoEditar: () => formulario(l), aoExcluir: () => excluir(l) } });
      if (l.ativo === false) linha.classList.add('inativo');
      linhas.append(linha);
    });
    sec.append(linhas);

    // Regra por vínculo: uma linha por tipo de vínculo da empresa.
    const regras = SV.regrasVinculo();
    const vinculos = window.CicluzEmpresa ? window.CicluzEmpresa.VINCULOS : [];
    const secR = U.secao('Regra por vínculo', undefined, botao('Editar', editarRegras, 'btn'));
    const listaR = el('div', 'compras-lista');
    vinculos.forEach(([k, nome]) => listaR.append(U.linhaLista({ icone: 'predio', titulo: nome, detalhe: nomeDe(D.TRATAMENTOS_VINCULO, regras[k]) || 'A definir' })));
    secR.append(listaR);
    // Equipe da produção (P-71, pendência h): quantas pessoas de cada cargo; o cronograma espera a pessoa livre.
    const equipe = S.parametros().equipe || {};
    const secE = U.secao('Equipe da produção', undefined, botao('Editar', editarEquipe, 'btn'));
    const listaE = el('div', 'compras-lista');
    const nomesE = Object.keys(equipe);
    if (!nomesE.length) listaE.append(U.vazio('Equipe não cadastrada.', 'Sem a equipe, o cronograma só espera pelas máquinas, não pelas pessoas.'));
    nomesE.sort((a, b) => a.localeCompare(b, 'pt-BR')).forEach((k) => listaE.append(U.linhaLista({ icone: 'predio', titulo: k, detalhe: equipe[k] + (equipe[k] === 1 ? ' pessoa' : ' pessoas') })));
    secE.append(listaE);
    const semEmpresas = !S.empresas().length;
    tela.body.replaceChildren(
      U.infoDaLista(sec, 'A cozinha fica num lugar da árvore de locais e pertence a uma unidade (Configurações › Empresa). Unificada atende várias unidades; individual, só a própria.' + (semEmpresas ? ' Nenhuma empresa cadastrada ainda: cadastre em Configurações › Empresa para escolher a unidade.' : ''), 'producao-locais'),
      U.infoDaLista(secR, 'Como a produção passa de uma unidade para outra, pelo tipo de vínculo: transferência interna ou compra e venda com nota fiscal. Só configuração: nenhum documento é emitido aqui.', 'producao-regras-vinculo'),
      U.infoDaLista(secE, 'Quantas pessoas de cada cargo trabalham na produção. O cronograma do Mapa de Produção espera a pessoa (do cargo ou do cargo alternativo da ficha) ficar livre.', 'producao-equipe'),
    );
  }

  function excluir(l) {
    U.confirmar('Excluir local de produção?', '"' + l.nome + '" será excluído. Não dá para desfazer.', 'Excluir', () => {
      const r = SV.excluirLocalProducao(l.id);
      if (r.erro) return r.erro;
      U.avisar('Local de produção excluído.');
    });
  }

  function formulario(l) {
    U.dialogo({
      titulo: l ? 'Editar local de produção' : 'Novo local de produção', largo: true, classe: 'compras-form-padrao',
      montar: (form) => {
        const empresas = S.empresas();
        const situacao = U.quadroSituacao('Situação do local', l ? l.ativo !== false : true, { dica: 'Local inativo sai das listas de escolha. Nada é apagado.' });
        situacao.classList.add('compras-largo');
        const nome = entrada('text', l ? l.nome : '', { maxLength: 60, placeholder: 'Ex.: Cozinha Central' });
        const onde = U.campoLocal({ rotulo: 'Onde fica *', titulo: 'Onde fica a cozinha', valor: l ? l.localId : '', textoVazio: 'Escolha na árvore de locais' });
        const opcEmp = empresas.map((e) => [e.id, (e.nomeFantasia || e.razaoSocial || 'Empresa') + ' · ' + S.nomeVinculo(e.vinculo)]);
        const empresa = seletor(opcEmp, l ? l.empresaId : (empresas[0] ? empresas[0].id : ''), opcEmp.length ? 'Escolha a unidade' : 'Nenhuma empresa cadastrada');
        const modelo = seletor(D.MODELOS_LOCAL, l ? l.modelo : 'individual');
        // Unidades atendidas (só na unificada): uma chave por empresa cadastrada.
        const marcadas = new Set(l ? l.atende || [] : []);
        const caixaAtende = el('div', 'compras-largo producao-atende');
        const chaves = empresas.map((e) => {
          const rot = el('label', 'compras-interruptor'); const ch = entrada('checkbox'); ch.checked = marcadas.has(e.id); ch.dataset.empresaId = e.id;
          rot.append(ch, el('span', null, (e.nomeFantasia || e.razaoSocial || 'Empresa') + ' · ' + S.nomeVinculo(e.vinculo))); caixaAtende.append(rot); return ch;
        });
        const notaAtende = el('p', 'profiles-note compras-largo');
        const blocoAtende = el('div', 'compras-largo'); blocoAtende.append(el('span', 'compras-rotulo', 'Unidades que esta cozinha atende *'), caixaAtende, notaAtende);
        const pintar = () => {
          const unif = modelo.value === 'unificada';
          blocoAtende.style.display = unif && empresas.length ? '' : 'none';
          notaAtende.textContent = 'A regra entre a cozinha e cada unidade segue o vínculo da unidade (Regra por vínculo, nesta tela).';
        };
        modelo.addEventListener('change', pintar);
        const q = el('fieldset', 'compras-fieldset compras-largo');
        q.append(el('legend', null, 'Dados do local'), situacao, campo('Nome *', nome), campo('Onde fica *', onde), campo('Unidade (empresa) *', empresa), campo('Modelo *', modelo), blocoAtende);
        if (!empresas.length) q.append(U.nota('Nenhuma empresa cadastrada em Configurações › Empresa: o local fica sem unidade até a empresa ser cadastrada.'));
        form.append(q);
        pintar();
        return { nome, onde, empresa, modelo, chaves, situacao };
      },
      rotuloSalvar: 'Salvar local',
      salvar: (c) => {
        const r = SV.salvarLocalProducao({
          id: l ? l.id : '', nome: c.nome.value, localId: c.onde.value, empresaId: c.empresa.value, modelo: c.modelo.value,
          atende: c.chaves.filter((x) => x.checked).map((x) => x.dataset.empresaId), ativo: c.situacao.ativo,
        });
        if (r.erro) return r.erro;
        U.avisar('Local de produção salvo.');
      },
    });
  }

  function editarEquipe() {
    const atual = S.parametros().equipe || {};
    // Os cargos do cadastro de Cargos e os que já estão na equipe (mesmo que o nome tenha saído do cadastro).
    const nomes = [...new Set([...S.cargos().map((c) => c.nome.toLocaleUpperCase('pt-BR')), ...Object.keys(atual)])].sort((a, b) => a.localeCompare(b, 'pt-BR'));
    U.dialogo({
      titulo: 'Equipe da produção',
      montar: (form) => {
        const ctx = {};
        if (!nomes.length) form.append(U.nota('Nenhum cargo cadastrado (Configurações › Cargos).'));
        nomes.forEach((k) => { ctx[k] = entrada('number', atual[k] ?? '', { min: 0, step: 1, inputMode: 'numeric', placeholder: '0' }); form.append(campo(k, ctx[k])); });
        form.append(U.nota('Vazio ou 0: o cargo não limita o cronograma.'));
        return ctx;
      },
      rotuloSalvar: 'Salvar equipe',
      salvar: (ctx) => {
        const r = SV.salvarEquipe(Object.fromEntries(Object.entries(ctx).map(([k, i]) => [k, i.value])));
        if (r.erro) return r.erro;
        U.avisar('Equipe salva.');
      },
    });
  }

  function editarRegras() {
    const regras = SV.regrasVinculo();
    const vinculos = window.CicluzEmpresa ? window.CicluzEmpresa.VINCULOS : [];
    U.dialogo({
      titulo: 'Regra por vínculo',
      montar: (form) => {
        const ctx = {};
        vinculos.forEach(([k, nome]) => { ctx[k] = seletor(D.TRATAMENTOS_VINCULO, regras[k] || '', 'A definir'); form.append(campo(nome, ctx[k])); });
        form.append(U.nota('Exemplo da especificação: filial = transferência interna; franquia e loja parceira = compra e venda com nota fiscal. "A definir" fica até alguém decidir.'));
        return ctx;
      },
      rotuloSalvar: 'Salvar regras',
      salvar: (ctx) => {
        const r = SV.salvarRegrasVinculo(Object.fromEntries(Object.entries(ctx).map(([k, s]) => [k, s.value])));
        if (r.erro) return r.erro;
        U.avisar('Regras salvas.');
      },
    });
  }

  M.registrar('locais', abrir);
})();
