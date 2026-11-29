/*
 * RET - Tipos de Patrimônio (Saídas · Retiradas → Cadastros Geral) — pedido do Washington, 27/11/2026.
 * Cadastro dos GRUPOS e dos TIPOS que aparecem no cadastro de RET - Patrimônios. Desde o P-65 F1 (29/11/2026, Rodrigo — Anexo A do "Formulário de
 * Cadastro de Patrimônio") cada tipo pertence a um grupo (Máquinas, Informática, Vitrines / Balcões…) e cada grupo diz se é usado no patrimônio;
 * no bem, escolhe-se o grupo e o tipo daquele grupo. Lista no mesmo desenho dos outros cadastros de apoio (busca no rodapé, linha com seta para
 * Editar e Excluir) e janela com a situação (chave Ativo/Inativo). Vínculo por id: renomear não mexe nos bens; tipo em uso e grupo com tipos não se
 * apagam (inative). Inativo some das escolhas novas e continua aparecendo no bem que já o tinha.
 * Regras do nome em PD.validarTipo / PD.validarGrupo (testadas); gravação em SV.salvarTipoDoBem / SV.salvarGrupo (coleções "tipos" e "grupos" de
 * cicluz-patrimonio-v1).
 */
(function () {
  'use strict';
  const S = window.CicluzProducaoDados;
  const SV = window.CicluzProducaoServico;
  const U = window.CicluzComprasUI;
  const M = window.CicluzProducao;
  if (!S || !SV || !U || !M) return;
  const { el, campo, entrada, seletor } = U;
  const TITULO = 'RET - Tipos de Patrimônio';
  const cores = { cor: M.COR_RET, corTexto: M.COR_RET_TEXTO };
  const plural = (q, um, varios) => (q === 1 ? '1 ' + um : q + ' ' + varios);

  let tela = null; let busca = '';
  function abrir() {
    if (!tela) {
      tela = U.criarTela({ id: 'producao-tipos-patrimonio', titulo: TITULO, caminho: 'Saídas · Retiradas / Cadastros Geral / ' + TITULO, icone: 'patrimonio', voltar: M.voltarPatrimonio, ...cores });
      U.atalho(tela, 'Novo tipo de patrimônio', 'M12 5v14M5 12h14', () => formulario(), { criar: true });
      document.addEventListener('cicluz-patrimonio-mudou', () => { if (tela.view.classList.contains('show')) render(); });
    }
    tela.ativar();
    render();
  }

  const ordem = (a, b) => (a.ativo === b.ativo ? a.nome.localeCompare(b.nome, 'pt-BR') : a.ativo === false ? 1 : -1);

  function render() {
    const tipos = SV.todosOsTipos();
    const grupos = SV.todosOsGrupos();
    const achou = (t) => U.dobrar(t).includes(U.dobrar(busca));
    U.buscaRodape(tela, 'Buscar grupo ou tipo de patrimônio', (v) => { busca = v; if (tela.view.classList.contains('show')) render(); });

    // Grupos
    const gruposVistos = grupos.filter((g) => achou(g.nome)).sort(ordem);
    const gAtivos = grupos.filter((g) => g.ativo !== false).length;
    const secG = U.secao('Grupos de Patrimônio', undefined, U.pontaDaLista(gAtivos, plural(gAtivos, 'grupo ativo', 'grupos ativos')));
    secG.querySelector('.compras-secao-cab h3').replaceChildren(U.botaoTitulo('Novo Grupo', 'Cadastrar grupo de patrimônio', () => formularioGrupo()));
    const linhasG = el('div', 'compras-lista');
    if (!gruposVistos.length) linhasG.append(U.vazio(busca ? 'Nenhum grupo encontrado.' : 'Nenhum grupo cadastrado.', ''));
    gruposVistos.forEach((g) => {
      const q = SV.tiposDoGrupo(g.id);
      const linha = U.linhaLista({ icone: 'patrimonio', titulo: g.nome, detalhe: plural(q, 'tipo', 'tipos') + ' · ' + (g.usaPatrimonio === false ? 'Não usa no patrimônio' : 'Usa no patrimônio'), estado: g.ativo === false ? 'Inativo' : 'Ativo',
        acoes: { rotulo: g.nome, lista: linhasG, aoEditar: () => formularioGrupo(g), aoExcluir: () => excluirGrupo(g) } });
      if (g.ativo === false) linha.classList.add('inativo');
      linhasG.append(linha);
    });
    secG.append(linhasG);

    // Tipos
    const tiposVistos = tipos.filter((x) => achou(x.nome) || achou(SV.nomeDoGrupo(x.grupoId))).sort(ordem);
    const ativos = tipos.filter((x) => x.ativo !== false).length;
    const sec = U.secao('Tipos de Patrimônio', undefined, U.pontaDaLista(ativos, plural(ativos, 'tipo ativo', 'tipos ativos')));
    sec.querySelector('.compras-secao-cab h3').replaceChildren(U.botaoTitulo('Novo Tipo', 'Cadastrar tipo de patrimônio', () => formulario()));
    const linhas = el('div', 'compras-lista');
    if (!tiposVistos.length) linhas.append(U.vazio(busca ? 'Nenhum tipo encontrado.' : 'Nenhum tipo de patrimônio cadastrado.', busca ? '' : 'Use "Novo Tipo" para cadastrar: por exemplo, Notebook, Computador ou Celular.'));
    tiposVistos.forEach((x) => {
      const q = SV.usosDoTipo(x.id);
      const linha = U.linhaLista({ icone: 'patrimonio', titulo: x.nome, detalhe: (SV.nomeDoGrupo(x.grupoId) || 'Sem grupo') + ' · ' + (q === 0 ? 'Nenhum patrimônio com este tipo' : plural(q, 'patrimônio com este tipo', 'patrimônios com este tipo')), estado: x.ativo === false ? 'Inativo' : 'Ativo',
        acoes: { rotulo: x.nome, lista: linhas, aoEditar: () => formulario(x), aoExcluir: () => excluir(x) } });
      if (x.ativo === false) linha.classList.add('inativo');
      linhas.append(linha);
    });
    sec.append(linhas);
    tela.body.replaceChildren(U.nota('Cada tipo pertence a um grupo. No cadastro de RET - Patrimônios aparecem só os grupos que usam no patrimônio e, escolhido o grupo, os tipos dele. Tocar na linha edita; a seta mostra Editar e Excluir.'), secG, sec);
  }

  function excluir(x) {
    U.confirmar('Excluir tipo de patrimônio?', '"' + x.nome + '" será excluído. Não dá para desfazer.', 'Excluir', () => {
      const r = SV.excluirTipoDoBem(x.id);
      if (r.erro) return r.erro;
      U.avisar('Tipo excluído.');
    });
  }

  function excluirGrupo(g) {
    U.confirmar('Excluir grupo de patrimônio?', '"' + g.nome + '" será excluído. Não dá para desfazer.', 'Excluir', () => {
      const r = SV.excluirGrupo(g.id);
      if (r.erro) return r.erro;
      U.avisar('Grupo excluído.');
    });
  }

  function formulario(tipo) {
    U.dialogo({
      titulo: tipo ? 'Editar tipo de patrimônio' : 'Novo tipo de patrimônio', largo: true, classe: 'compras-form-padrao', ...cores,
      montar: (form) => {
        const situacao = U.quadroSituacao('Situação do tipo', tipo ? tipo.ativo !== false : true, { dica: 'Tipo inativo sai das escolhas novas. Os patrimônios que já o têm continuam como estão.' });
        situacao.classList.add('compras-largo');
        const nome = entrada('text', tipo ? tipo.nome : '', { maxLength: 60, required: true, placeholder: 'Ex.: Notebook' });
        const atual = tipo ? tipo.grupoId || '' : '';
        const opc = SV.todosOsGrupos().filter((g) => g.ativo !== false || g.id === atual).map((g) => [g.id, g.nome + (g.ativo === false ? ' (inativo)' : '')]);
        const grupo = seletor(opc, atual, 'Selecione');
        grupo.required = true;
        const q = el('fieldset', 'compras-fieldset compras-largo');
        q.append(el('legend', null, 'Dados do tipo'), situacao, campo('Nome do tipo *', nome), campo('Grupo *', grupo));
        form.append(q);
        return { nome, situacao, grupo };
      },
      salvar: (c) => {
        const r = SV.salvarTipoDoBem({ id: tipo ? tipo.id : undefined, nome: c.nome.value, ativo: c.situacao.ativo, grupoId: c.grupo.value });
        if (r.erro) return r.erro;
        U.avisar('Tipo salvo.');
      },
    });
  }

  function formularioGrupo(g) {
    U.dialogo({
      titulo: g ? 'Editar grupo de patrimônio' : 'Novo grupo de patrimônio', largo: true, classe: 'compras-form-padrao', ...cores,
      montar: (form) => {
        const situacao = U.quadroSituacao('Situação do grupo', g ? g.ativo !== false : true, { dica: 'Grupo inativo sai das escolhas novas. Os tipos e patrimônios que já o têm continuam como estão.' });
        situacao.classList.add('compras-largo');
        const usa = U.quadroSituacao('Usa no patrimônio?', g ? g.usaPatrimonio !== false : true, { textos: ['Sim', 'Não'], dica: 'Sim: o grupo e os tipos dele aparecem no cadastro de RET - Patrimônios. Não: servem só para classificar investimento e manutenção (ex.: material elétrico).' });
        usa.classList.add('compras-largo');
        const nome = entrada('text', g ? g.nome : '', { maxLength: 60, required: true, placeholder: 'Ex.: Informática' });
        const q = el('fieldset', 'compras-fieldset compras-largo');
        q.append(el('legend', null, 'Dados do grupo'), situacao, campo('Nome do grupo *', nome), usa);
        form.append(q);
        return { nome, situacao, usa };
      },
      salvar: (c) => {
        const r = SV.salvarGrupo({ id: g ? g.id : undefined, nome: c.nome.value, ativo: c.situacao.ativo, usaPatrimonio: c.usa.ativo });
        if (r.erro) return r.erro;
        U.avisar('Grupo salvo.');
      },
    });
  }

  M.registrar('tipos-patrimonio', abrir);
})();
