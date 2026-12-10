/* Protótipo visual do Quadro de Tarefas, refeito pelo PDF "Quadro de Tarefas – Migração do Sistema" e pelo menu real do sistema (Washington, 03/12/2026).
   Dados de exemplo (só os nomes de menus, grupos e telas são os do sistema), nada é salvo nem enviado. Não segue a regra de tela nova em React
   (CLAUDE.md 7.1) de propósito: é só para ver como ficaria; a tela de verdade nasce no novo ambiente.

   VOCABULÁRIO DO SISTEMA (como o menu lateral mostra):
     MENU  = entrada principal do menu lateral: "Entradas · Vendas / Faturamento" (código VND), "Transferências · Contas / Locais"…
     GRUPO = item que abre dentro do menu: "Criar / Lançar", "Relatórios", "Cadastros Geral", "Pastas Documentos", "API"…
     TELA  = cada cartão dentro do grupo: "CNT - Transferências", "DES - Cargos C/Salários"…
   O PDF chama o menu de "Grupo" e o grupo de "Menu"; aqui vale o nome do sistema.
   RESPONSÁVEL: o menu tem um; o grupo herda do menu e a tela herda do grupo (copiado na criação, como o gatilho do PDF). */
(function () {
  'use strict';

  /* As seis fases do PDF: nome curto (cabeçalho do quadro), nome do passo e nome por extenso (legenda). */
  var FASES = [
    { curta: 'Telas', passo: 'Tela nova em React + TypeScript', longa: 'Telas novas (React + TypeScript)' },
    { curta: 'Migrar', passo: 'Migração JS para TS', longa: 'Migrar telas antigas (JS → TS)' },
    { curta: 'Banco', passo: 'Banco de dados', longa: 'Banco de dados' },
    { curta: 'Back-end', passo: 'Back-end (API)', longa: 'Back-end (API)' },
    { curta: 'Testes', passo: 'Integração e testes', longa: 'Integração e testes' },
    { curta: 'Implantação', passo: 'Implantação', longa: 'Implantação' }
  ];

  /* Check duplo (PDF): a tarefa só fica concluída com os dois checks verdes. Primeiro vem o da máquina (pipeline, só leitura), depois o manual.
     Os 7 itens que a máquina avalia estão no PDF; ele não diz quais valem em cada fase. No protótipo: os itens 1 a 6 em toda fase e o 7 só na fase 2. */
  var ITENS = [
    { id: 1, nome: 'Compila sem erro de TypeScript (strict, sem any)', obs: 'Uso de any ou erro de TypeScript', g: 'alta' },
    { id: 2, nome: 'Passa no ESLint e no Prettier', obs: 'ESLint ou Prettier com erro', g: 'baixa' },
    { id: 3, nome: 'Testes automáticos da tela passam (Vitest e Playwright)', obs: 'Teste falhando', g: 'média' },
    { id: 4, nome: 'A tela existe na rota cadastrada e abre sem erro', obs: 'Tela não abre na rota', g: 'alta' },
    { id: 5, nome: 'A rota da API responde e exige login e permissão', obs: 'Rota sem permissão', g: 'alta' },
    { id: 6, nome: 'A migration do banco foi aplicada', obs: 'Migration não aplicada', g: 'alta' },
    { id: 7, nome: 'Na fase 2, nenhum arquivo .js restante na tela migrada', obs: 'Arquivo .js restante na tela migrada', g: 'média' }
  ];
  function itensDaFase(k) { return ITENS.filter(function (i) { return i.id !== 7 || k === 1; }); }
  function itensOk(k) { return itensDaFase(k).map(function (i) { return { id: i.id, r: 'ok' }; }); }

  /* Menus, grupos e telas lidos do menu real do sistema (window.CicluzMenu, em 03/12/2026). Grupo sem tela no sistema não aparece no menu lateral e não entra aqui. */
  var CINZA = { cor: '#71717a', tinta: '#ffffff' };
  var REAL = [
    { id: 'vnd', cod: 'VND', nome: 'Entradas · Vendas / Faturamento', resp: 'Washington', cor: '#eab308', tinta: '#422006', avanco: [3, 2, 2, 1, 0], prazos: [-6, -3, 4, 8, null], grupos: [
      ['Criar / Lançar', ['VND - CAIXA PDV', 'VND - NFE', 'VND - DELIVERY']],
      ['Relatórios', ['VND - Vendas', 'VND - Fechamentos de Caixa']],
      ['Cadastros Geral', ['VND - Clientes', 'VND - Grupos de Vendas', 'VND - Tipos de Venda', 'VND - Tipos de Bandeiras Cartões', 'VND - Tipos de Operadoras Cartões', 'VND - Computadores', 'VND - Horário de Funcionamento']],
      ['Pastas Documentos', ['VND - Imagens Notas Vendas Lançadas', 'VND - Contratos Clientes', 'VND - Documentos Clientes']],
      ['API', ['VND - API Vendas Geral TNP / Sistema Criare', 'VND - API Cartões TNP / Stone', 'VND - API Cartões HORA / Stone', 'VND - API Cartões LI / Stone', 'VND - API Vendas Comandas TNP / Sistema Compilart']]] },
    { id: 'cnt', cod: 'CNT', nome: 'Transferências · Contas / Locais', resp: 'Washington', cor: '#f97316', tinta: '#ffffff', avanco: [2, 1, 1, 0, 0], prazos: [3, 10, null, null, null], grupos: [
      ['Criar / Lançar', ['CNT - Transferências']],
      ['Relatórios', ['CNT - Transferências']],
      ['Cadastros Geral', ['CNT - Grupos de Contas']],
      ['Pastas Documentos', ['CNT - Imagens Notas Transferências']],
      ['API', ['CNT - API Open Finance TNP / Banco Caixa Econômica', 'CNT - API Open Finance HORA / Banco Bradesco', 'CNT - API Open Finance LI / Banco Caixa Econômica']]] },
    { id: 'des', cod: 'DES', nome: 'Saídas · Despesas / Custos', resp: 'Marcos', cor: '#ef4444', tinta: '#ffffff', avanco: [1, 1, 0, 0, 0, 0, 0, 0], prazos: [20, 20, null, null, null, null, null, null], grupos: [
      ['Criar / Lançar', ['DES - Despesas']],
      ['Criar / Lançar Colaboradores', ['DES - Despesas Colaboradores', 'DES - Exames Ocupacionais', 'DES - Uniformes Entrega (-) Recebimento (+)', 'DES - Ocorrências', 'DES - Período de Teste', 'DES - Ponto Eletrônico Importação', 'DES - Folha de Pagamento Importação Contabilidade', 'DES - Admissão / Contratação', 'DES - Demissão / Desligamento', 'DES - Capacitação / Desenvolvimento']],
      ['Relatórios', ['DES - Despesas', 'DES - Folha de Pagamento', 'DES - Uniformes', 'DES - Ocorrências', 'DES - Exames Ocupacionais', 'DES - Cadastro Colaborador']],
      ['Cadastros Geral', ['DES - Grupos de Despesas', 'DES - Fornecedores']],
      ['Cadastros Geral Colaboradores', ['DES - Simples Colaborador', 'DES - Completo Colaborador C/Dependente', 'DES - Área / Setor', 'DES - Cargos C/Salários', 'DES - Atualização Salários Dissídio Coletivo', 'DES - Ficha de Cargos', 'DES - Organograma Multifuncional', 'DES - Horário / Escala', 'DES - Tipos de Ocorrência', 'DES - Tipos de Uniforme']],
      ['Estoque', ['DES - Grupo Despesas', 'DES - Uniformes']],
      ['Pastas Documentos', ['DES - Imagens Notas Despesas Lançadas', 'DES - Contratos Colaboradores', 'DES - Contratos Fornecedores', 'DES - Documentos Colaboradores', 'DES - Documentos Fornecedores']],
      ['API', ['DES - API Dados Contábeis TNP / Contabilidade Conplus']]] },
    { id: 'mer', cod: 'MER', nome: 'Saídas · Mercadorias / CMV', resp: 'Zé', cor: '#22c55e', tinta: '#ffffff', avanco: [1, 0, 0, 0, 0, 0, 0], prazos: [15, null, null, null, null, null, null], grupos: [
      ['Criar / Lançar', ['MER - Mercadorias', 'MER - Agenda de Pedidos', 'MER - Pedido de Compra', 'MER - Cotação por Fornecedor', 'MER - Pedidos a Receber']],
      ['Criar / Lançar Produção', ['MER - Agenda de Produção', 'MER - Pedidos de Produção', 'MER - Mapa de Produção', 'MER - Abastecimento']],
      ['Relatórios', ['MER - Mercadorias', 'MER - Pedidos', 'MER - Produção']],
      ['Cadastros Geral', ['MER - Grupos de Mercadorias', 'MER - Fornecedores', 'MER - Produtos', 'Unidades de Medida', 'MER - Catálogo e Preço-Base']],
      ['Cadastros Geral Produção', ['MER - Produtos da Produção', 'MER - Ficha Técnica de Produtos', 'MER - Parâmetros de Custo', 'MER - Locais de Produção', 'MER - Ingredientes Ficha Técnica / Tabela TACO']],
      ['Estoques', ['MER - Grupo Mercadorias', 'MER - Contagem de Estoque']],
      ['Pastas Documentos', ['MER - Imagens Notas Mercadorias Lançadas', 'MER - Contratos Fornecedores', 'MER - Documentos Fornecedores']]] },
    { id: 'ret', cod: 'RET', nome: 'Saídas · Retiradas / Investimentos', resp: 'Zé', cor: '#2563eb', tinta: '#ffffff', avanco: [0, 0, 0, 0, 0], prazos: [null, null, null, null, null], grupos: [
      ['Criar / Lançar', ['RET - Retiradas']],
      ['Relatórios', ['RET - Retiradas']],
      ['Cadastros Geral', ['RET - Grupos de Retiradas', 'RET - Tipos de Patrimônio', 'RET - Patrimônios']],
      ['Estoque', ['RET - Grupo Patrimônio']],
      ['Pastas Documentos', ['RET - Imagens Notas Retiradas Lançadas', 'RET - Contratos Sócios', 'RET - Contratos Fornecedores', 'RET - Documentos Sócios', 'RET - Documentos Fornecedores']]] },
    { id: 'res', cod: 'RES', nome: 'Resultados · Relatórios', resp: 'Marcos', cor: '#7c3aed', tinta: '#ffffff', avanco: [0, 0], prazos: [null, null], grupos: [
      ['Criar / Lançar', ['RES - Resultado', 'CAR - Cartões Relatórios', 'PDV - PDV Relatório']],
      ['Relatórios', ['RES - Resultado', 'CAR - Cartões Relatórios', 'PDV - PDV Relatório']]] },
    /* segundo plano (PDF): quem concluir os seis primeiros assume. Só Configurações tem as telas lidas do sistema; nos outros o PDF só lista os grupos. */
    { id: 'vg', cod: 'VG', nome: 'Visão Geral', resp: 'a definir', segundo: true, grupos: [['Painel inicial', []]] },
    { id: 'ag', cod: 'AG', nome: 'Agenda · Atividades', resp: 'a definir', segundo: true, grupos: [['Agenda', []], ['Configurações da Agenda', []]] },
    { id: 'en', cod: 'EN', nome: 'Entrevistas · Candidatos', resp: 'a definir', segundo: true, grupos: [] },
    { id: 'av', cod: 'AV', nome: 'Avaliações · Pessoas e equipes', resp: 'a definir', segundo: true, grupos: [['Avaliação Individual', []], ['Avaliação em Equipe', []], ['Avaliação Geral', []], ['Vínculos do setor', []], ['Avaliações salvas', []]] },
    { id: 'cf', cod: 'CF', nome: 'Configurações', resp: 'a definir', segundo: true, grupos: [
      ['Empresa', ['Dados da Empresa', 'Horários Empresa', 'Feriados', 'Estrutura de Dados da Empresa']],
      ['Permissões', ['Acesso por Tela']],
      ['Usuários', ['Pessoas com Acesso', 'Dados no Servidor']],
      ['Senhas', ['Minha Senha', 'Senha de Outra Pessoa']],
      ['Diversos', ['Salário Mínimo Vigente', 'Perfis Comportamentais', 'Leitura por IA']]] },
    /* Design System e Design System Referência saíram de Configurações para Desenvolvimento e Migração (10/12/2026), como no menu do sistema. */
    { id: 'dm', cod: 'DM', nome: 'Desenvolvimento e Migração', resp: 'a definir', segundo: true, grupos: [
      ['Design System', ['Formulário linha por linha (padrão da Transferência)', 'Letras', 'Tamanho das Letras', 'Cores', 'Espaçamento', 'Ícones', 'Cabeçalho e Barra de Baixo', 'Botões', 'Campos de Preenchimento', 'Máscaras', 'Quadros e Molduras', 'Listas', 'Menu e Cartões', 'Janelas e Painéis', 'Mensagens e Avisos', 'Conferência Final']],
      ['Design System Referência', ['Catálogo de Elementos HTML']]] }
  ];

  /* ---------- datas ---------- */
  function iso(d) { return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
  function somaDias(n) { var d = new Date(); d.setDate(d.getDate() + n); return iso(d); }
  var HOJE = iso(new Date());
  function fmt(s) { if (!s) return ''; var p = s.split('-'); return p[2] + '/' + p[1] + '/' + p[0].slice(2); }

  /* ---------- elementos ---------- */
  var NS = 'http://www.w3.org/2000/svg';
  function h(tag, attrs) {
    var el = document.createElement(tag);
    if (attrs) Object.keys(attrs).forEach(function (k) {
      var v = attrs[k];
      if (v === null || v === undefined || v === false) return;
      if (k === 'class') el.className = v;
      else if (k.slice(0, 2) === 'on') el.addEventListener(k.slice(2), v);
      else el.setAttribute(k, v === true ? '' : v);
    });
    for (var i = 2; i < arguments.length; i++) add(el, arguments[i]);
    return el;
  }
  function add(el, c) {
    if (c === null || c === undefined || c === false) return;
    if (Array.isArray(c)) { c.forEach(function (x) { add(el, x); }); return; }
    el.appendChild(typeof c === 'string' || typeof c === 'number' ? document.createTextNode(String(c)) : c);
  }
  function icone(d, cls) {
    var s = document.createElementNS(NS, 'svg');
    s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('aria-hidden', 'true');
    if (cls) s.setAttribute('class', cls);
    var p = document.createElementNS(NS, 'path'); p.setAttribute('d', d); s.appendChild(p);
    return s;
  }
  var D_CHECK = 'm5 12.5 4.5 4.5L19 7.5';
  var D_SETA = 'm9 6 6 6-6 6';
  var D_X = 'M6 6l12 12M18 6 6 18';
  var D_BAIXO = 'm6 9 6 6 6-6';
  var D_LAPIS = 'M4 20h4L19 9l-4-4L4 16v4zM13.5 6.5l4 4';
  var D_CAL = 'M7 3v3M17 3v3M4 8h16M5 5h14a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1z';

  /* ---------- ícones (os do menu lateral do sistema; markup estático, nada digitado entra aqui) ---------- */
  function svgInterno(markup, cls) {
    var s = document.createElementNS(NS, 'svg');
    s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('aria-hidden', 'true');
    if (cls) s.setAttribute('class', cls);
    s.innerHTML = markup;
    return s;
  }
  function caminhos(ds) { return ds.map(function (d) { return '<path d="' + d + '"/>'; }).join(''); }
  var P_DOLAR = 'M17 3.5v17M20.2 7.2H16a2.6 2.6 0 0 0 0 5.2h2a2.6 2.6 0 0 1 0 5.2H13.4';
  var P_DOC = 'M14 3H6a1 1 0 0 0-1 1v16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V8zM14 3v5h5M9 13h6M9 17h6';
  var ICONES_MENU = {
    vnd: caminhos([P_DOLAR, 'M6.5 8.5v7M3 12h7']),
    cnt: caminhos([P_DOLAR, 'M3 9h7M7.5 6.5 10 9l-2.5 2.5M10 15H3M5.5 12.5 3 15l2.5 2.5']),
    des: caminhos([P_DOLAR, 'M3 12h7']), mer: caminhos([P_DOLAR, 'M3 12h7']), ret: caminhos([P_DOLAR, 'M3 12h7']),
    res: caminhos([P_DOLAR, 'M3 9.8h7M3 14.2h7']),
    cf: '<polygon points="12.00,4.30 13.95,2.19 15.83,2.76 16.28,5.60 17.44,6.56 20.31,6.44 21.24,8.17 19.55,10.50 19.70,12.00 21.81,13.95 21.24,15.83 18.40,16.28 17.44,17.44 17.56,20.31 15.83,21.24 13.50,19.55 12.00,19.70 10.05,21.81 8.17,21.24 7.72,18.40 6.56,17.44 3.69,17.56 2.76,15.83 4.45,13.50 4.30,12.00 2.19,10.05 2.76,8.17 5.60,7.72 6.56,6.56 6.44,3.69 8.17,2.76 10.50,4.45"/><circle cx="12" cy="12" r="3.2"/>',
    vg: caminhos(['M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z']),
    ag: caminhos(['M7 3v3M17 3v3M4 8h16M5 5h14a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1z']),
    en: caminhos(['M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM22 21v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8']),
    av: caminhos(['M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z'])
  };
  var ICONES_GRUPO = {
    lancar: 'M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z',
    relatorios: 'M3 3v16a2 2 0 0 0 2 2h16M8 17v-3M13 17V9M18 17V5',
    cadastros: 'M8 4H6a1 1 0 0 0-1 1v15a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V5a1 1 0 0 0-1-1h-2M9 3h6v3H9zM9 11h6M9 15h6',
    pastas: 'M20 20a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.69-.9L9.6 3.9A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2Z',
    api: 'M10 13a5 5 0 0 0 7.1 0l3-3a5 5 0 0 0-7.1-7.1l-1.7 1.7M14 11a5 5 0 0 0-7.1 0l-3 3a5 5 0 0 0 7.1 7.1l1.7-1.7',
    estoque: 'M12 2.5 3.5 6.8v10.4l8.5 4.3 8.5-4.3V6.8zM3.5 6.8 12 11.1l8.5-4.3M12 11.1v10.4',
    permissoes: 'M12 22s8-3.5 8-10V5l-8-3-8 3v7c0 6.5 8 10 8 10zM9 12l2 2 4-4',
    usuarios: 'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM22 21v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8',
    diversos: 'M4 5h16v14H4zM8 12h.01M12 12h.01M16 12h.01',
    design: 'M3 5h18v6H3zM7 5v3M11 5v3M15 5v3M19 5v3M5 21l2-6 8-8 4 4-8 8zM13 9l4 4',
    designRef: 'M4 4h16v16H4zM4 9h16M9 9v11M13 13h4M13 16h4',
    senhas: 'M5 11h14v10H5zM8 11V7a4 4 0 0 1 8 0v4M12 15v2',
    empresa: 'M3 21V8l6-4v4l6-4v4l6-4v17ZM7 17h2m4 0h2'
  };
  function caminhoDoGrupo(nome) {
    if (nome.indexOf('Criar / Lançar') === 0) return ICONES_GRUPO.lancar;
    if (nome.indexOf('Cadastros Geral') === 0) return ICONES_GRUPO.cadastros;
    if (nome.indexOf('Estoque') === 0) return ICONES_GRUPO.estoque;
    var mapa = { 'Relatórios': 'relatorios', 'Pastas Documentos': 'pastas', 'API': 'api', 'Permissões': 'permissoes', 'Usuários': 'usuarios', 'Diversos': 'diversos', 'Design System': 'design', 'Design System Referência': 'designRef', 'Senhas': 'senhas', 'Empresa': 'empresa' };
    return ICONES_GRUPO[mapa[nome]] || P_DOC;
  }
  function iconeMenu(m) { return h('span', { class: 'ico-menu', style: 'background:' + m.cor, 'aria-hidden': 'true' }, svgInterno(ICONES_MENU[m.id] || ICONES_MENU.vg)); }
  function iconeGrupo(m, g) { return h('span', { class: 'ico-grupo', style: 'color:' + m.cor, 'aria-hidden': 'true' }, svgInterno(caminhos([caminhoDoGrupo(g.nome)]))); }
  function iconeTela(m, t) {
    var cod = /^([A-Z]{3}) - /.exec(t.nome);
    return h('span', { class: 'ico-tela', style: 'background:' + m.cor, 'aria-hidden': 'true' }, cod ? cod[1] : svgInterno(caminhos([P_DOC])));
  }

  function chip(tipo, texto) { return h('span', { class: 'chip ' + tipo }, texto); }
  function barra(pct) { return h('div', { class: 'barra' + (pct === 100 ? ' cheia' : ''), role: 'progressbar', 'aria-valuenow': pct, 'aria-valuemin': 0, 'aria-valuemax': 100 }, h('i', { style: 'width:' + pct + '%' })); }
  function marcaPasso(feito, rotulo, aoMudar, travado) {
    return h('button', { type: 'button', class: 'marca-alvo', 'aria-label': rotulo, 'aria-pressed': feito ? 'true' : 'false', disabled: travado, onclick: aoMudar },
      h('span', { class: 'marca', 'aria-hidden': 'true' }, icone(D_CHECK)));
  }
  function prazoCampo(valor, vencido, aoMudar, rotulo) {
    var inp = h('input', { type: 'date', value: valor || '', 'aria-label': rotulo, onchange: function (e) { aoMudar(e.target.value || null); } });
    return h('label', { class: 'prazo' + (valor ? '' : ' indefinido') + (vencido ? ' vencido' : '') }, icone(D_CAL), valor ? fmt(valor) : 'a definir', inp);
  }
  function plural(n, um, varios) { return n + ' ' + (n === 1 ? um : varios); }

  /* ---------- dados: menu > grupo > tela > seis passos (uma só fonte para o quadro e para o painel) ---------- */
  function concluido(p) { return p.manual && p.auto === true; }
  function pct(ps) { return ps.length ? Math.round(ps.filter(concluido).length / ps.length * 100) : 0; }
  function novoPasso(f, k) { return { fase: k + 1, nome: f.passo, prazo: null, manual: false, auto: false, itens: null, obs: [] }; }
  function passosDeGrupo(g) { var r = []; g.telas.forEach(function (t) { r = r.concat(t.passos); }); return r; }
  function passosDeMenu(m) { var r = []; m.grupos.forEach(function (g) { r = r.concat(passosDeGrupo(g)); }); return r; }
  function totalTelas(m) { var n = 0; m.grupos.forEach(function (g) { n += g.telas.length; }); return n; }

  var MENUS = REAL.map(function (r) {
    var m = { id: r.id, cod: r.cod, nome: r.nome, resp: r.resp, segundo: !!r.segundo, cor: r.cor || CINZA.cor, tinta: r.tinta || CINZA.tinta, grupos: [] };
    m.grupos = r.grupos.map(function (gr, i) {
      var feitos = r.avanco ? (r.avanco[i] || 0) : 0;
      var prazo = r.prazos && r.prazos[i] !== null && r.prazos[i] !== undefined ? somaDias(r.prazos[i]) : null;
      return { nome: gr[0], prazo: prazo, resp: m.resp, telas: gr[1].map(function (nome) {
        return { nome: nome, resp: m.resp, prazo: prazo, passos: FASES.map(function (f, k) {
          var feito = k < feitos;
          return { fase: k + 1, nome: f.passo, prazo: !feito && k === feitos ? prazo : null, manual: feito, auto: feito, itens: feito ? itensOk(k) : null, obs: [] };
        }) };
      }) };
    });
    return m;
  });
  function menuPorId(id) { return MENUS.find(function (m) { return m.id === id; }); }
  /* observações que a máquina gravaria (na tela são só leitura) */
  function reprovar(p, ids) {
    var aplic = ITENS.filter(function (i) { return itensDaFase(p.fase - 1).some(function (a) { return a.id === i.id; }); });
    p.auto = 'falha'; p.manual = false;
    p.itens = aplic.map(function (i) { return { id: i.id, r: ids.indexOf(i.id) >= 0 ? 'falha' : 'ok' }; });
    ids.forEach(function (id) { var it = ITENS.find(function (x) { return x.id === id; }); p.obs.push({ t: it.obs, s: it.g, st: 'aberta', data: somaDias(-1), item: id }); });
  }
  reprovar(menuPorId('vnd').grupos[0].telas[0].passos[3], [5]);
  reprovar(menuPorId('mer').grupos[0].telas[0].passos[1], [1, 3]);
  menuPorId('cnt').grupos[0].telas[0].passos[2].obs.push({ t: 'Campo sem validação', s: 'média', st: 'aberta', data: somaDias(-2), item: null });

  function vencida(g) { return !!g.prazo && g.prazo < HOJE && pct(passosDeGrupo(g)) < 100; }

  /* ---------- check duplo: a máquina primeiro (só leitura), o manual depois; o manual só clica com a máquina verde ---------- */
  var P_PC = 'M3 4h18v12H3zM8 20h8M12 16v4';
  function iconeMaquina(estado) {
    var dentro = estado === 'ok' ? 'm8.4 10.2 2.2 2.2 4.4-4.4' : estado === 'falha' ? 'M9.5 8l5 5M14.5 8l-5 5' : null;
    return svgInterno(caminhos(dentro ? [P_PC, dentro] : [P_PC]), 'ico-pc');
  }
  function marcaMaquina(p, rotulo, aoClicar) { var ae = estadoAuto(p); return aoClicar ? h('button', { type: 'button', class: 'auto-marca', 'data-auto': ae, 'aria-label': rotulo + ' (ver a verificação)', onclick: aoClicar }, iconeMaquina(ae)) : h('span', { class: 'auto-marca', 'data-auto': ae, role: 'img', 'aria-label': rotulo }, iconeMaquina(ae)); }
  function liberadoNaTela(t, i) { return i === 0 || concluido(t.passos[i - 1]); }
  function podeManual(t, i) { return t.passos[i].auto === true && liberadoNaTela(t, i); }
  function estadoAuto(p) { return p.auto === true ? 'ok' : p.auto === 'falha' ? 'falha' : 'pend'; }
  function textoMaquina(p) { return p.auto === true ? 'verde' : p.auto === 'falha' ? 'vermelho' : 'ainda não rodou'; }
  function situacao(t, i) {
    var p = t.passos[i], lib = liberadoNaTela(t, i);
    if (concluido(p)) return ['ok', 'Concluído'];
    if (p.auto === 'falha') return ['erro', 'A máquina reprovou'];
    if (!lib) return ['neutro', 'Bloqueado'];
    return p.auto === true ? ['atencao', 'Aguardando o manual'] : ['neutro', 'Aguardando a máquina'];
  }
  function alternarManualTela(t, i) {
    var p = t.passos[i];
    if (p.manual) { for (var k = i; k < t.passos.length; k++) t.passos[k].manual = false; }
    else if (podeManual(t, i)) p.manual = true;
    desenhar();
  }
  /* O pipeline roda a cada envio de código e grava o resultado (só leitura na tela). Reprovou: o check fica vermelho, o manual desmarca e a tarefa volta para pendente. */
  function rodarVerificacao(t, i, reprovados) {
    var p = t.passos[i];
    p.itens = itensDaFase(i).map(function (it) { return { id: it.id, r: reprovados.indexOf(it.id) >= 0 ? 'falha' : 'ok' }; });
    p.obs.forEach(function (o) { if (o.item && o.st === 'aberta' && reprovados.indexOf(o.item) < 0) o.st = 'resolvida'; });
    reprovados.forEach(function (id) {
      var it = ITENS.find(function (x) { return x.id === id; });
      if (!p.obs.some(function (o) { return o.item === id && o.st === 'aberta'; })) p.obs.push({ t: it.obs, s: it.g, st: 'aberta', data: HOJE, item: id });
    });
    if (reprovados.length) { p.auto = 'falha'; for (var k = i; k < t.passos.length; k++) t.passos[k].manual = false; }
    else p.auto = true;
  }
  function resumoVerif(p) {
    if (!p.itens) return 'ainda não rodou';
    var n = p.itens.filter(function (r) { return r.r === 'falha'; }).length;
    return n ? plural(n, 'item reprovado', 'itens reprovados') : 'todos os itens passaram';
  }

  /* ---------- filtros (as opções são refeitas quando entra menu, grupo, tela ou troca de responsável) ---------- */
  var selects = [];
  function preencher(s) {
    var atual = s.sel.value;
    var ops = [['', 'Todos']].concat(s.opcoes());
    s.sel.replaceChildren.apply(s.sel, ops.map(function (o) { return h('option', { value: o[0] }, o[1]); }));
    s.sel.value = ops.some(function (o) { return o[0] === atual; }) ? atual : '';
    s.estado[s.chave] = s.sel.value;
  }
  function selectCom(id, rotulo, opcoes, estado, chave, redesenhar) {
    var sel = h('select', { id: id, onchange: function (e) { estado[chave] = e.target.value; redesenhar(); } });
    var s = { sel: sel, opcoes: opcoes, estado: estado, chave: chave };
    selects.push(s); preencher(s);
    return h('label', null, rotulo, sel);
  }
  function atualizarFiltros() { selects.forEach(preencher); }

  /* ---------- aviso e janela de diálogo ---------- */
  var tAviso = null;
  function avisar(texto) {
    var el = document.getElementById('aviso-acao');
    el.textContent = texto; el.hidden = false;
    clearTimeout(tAviso); tAviso = setTimeout(function () { el.hidden = true; }, 12000);
  }
  function dialogo(titulo, corpo, confirmar, aoConfirmar) {
    var dlg = document.getElementById('dlg');
    var erro = h('p', { class: 'dlg-erro', role: 'alert', hidden: true });
    var form = h('form', { class: 'dlg-form', onsubmit: function (ev) {
      ev.preventDefault();
      var msg = aoConfirmar();
      if (msg) { erro.textContent = msg; erro.hidden = false; return; }
      dlg.close();
    } },
      h('h2', { class: 'dlg-titulo' }, titulo),
      h('div', { class: 'campos' }, corpo, erro),
      h('div', { class: 'dlg-acoes' },
        h('button', { type: 'button', class: 'btn-acao', onclick: function () { dlg.close(); } }, confirmar ? 'Cancelar' : 'Fechar'),
        confirmar ? h('button', { type: 'submit', class: 'btn-acao primario' }, confirmar) : null));
    dlg.replaceChildren(form);
    dlg.showModal();
  }
  function campoSelect(rotulo, ops, valor) {
    var sel = h('select', null, ops.map(function (o) { return h('option', { value: o[0] }, o[1]); }));
    if (valor !== undefined) sel.value = valor;
    return { sel: sel, el: h('label', null, rotulo, sel) };
  }
  function escolhas(nome, ops, inicial) {
    var el = h('div', { class: 'escolhas', role: 'radiogroup' }, ops.map(function (o) {
      return h('label', { class: 'escolha' }, h('input', { type: 'radio', name: nome, value: o.v, checked: o.v === inicial }), h('span', null, o.t));
    }));
    return { el: el, valor: function () { var r = el.querySelector('input:checked'); return r ? r.value : inicial; } };
  }
  var USUARIOS = ['Washington', 'Zé', 'Marcos'];
  var OPCOES_USUARIOS = USUARIOS.map(function (u) { return [u, u]; });
  function respInicial(r) { return USUARIOS.indexOf(r) >= 0 ? r : USUARIOS[0]; }

  /* ---------- o sistema cria tela, grupo ou menu: entram sozinhos no quadro ----------
     Não existe botão de cadastro no quadro. Os três botões do alto da página só simulam o sistema criando, para ver o efeito. */
  function OPCOES_MENUS() { return MENUS.map(function (m) { return [m.id, m.nome]; }); }
  var destaque = null;
  var colapsados = new Set();
  var gcolapsados = new Set();
  function recolherTudo() { MENUS.forEach(function (m) { if (!m.segundo) colapsados.add(m.id); m.grupos.forEach(function (g) { gcolapsados.add(g); }); }); }
  recolherTudo();

  function abrirNovaTela() {
    var mSel = campoSelect('Menu', OPCOES_MENUS(), MENUS[0].id);
    var gSel = campoSelect('Grupo', []);
    var nome = h('input', { type: 'text', maxlength: '70', placeholder: 'Ex.: VND - Fechamento do mês', autocomplete: 'off' });
    var info = h('p', { class: 'dlg-info' });
    function menuAtual() { return menuPorId(mSel.sel.value); }
    function grupoAtual() { return gSel.sel.value === '' ? null : menuAtual().grupos[Number(gSel.sel.value)]; }
    function atualizaInfo() {
      var g = grupoAtual();
      info.textContent = g ? 'Ao ser criada, a tela entra sozinha no quadro com o responsável do grupo (' + g.resp + '), prazo "a definir" e os seis passos; só a fase 1 fica liberada.'
        : 'Este menu ainda não tem grupo para receber a tela.';
    }
    function refazGrupos() {
      var ops = [];
      menuAtual().grupos.forEach(function (g, i) { ops.push(h('option', { value: String(i) }, g.nome)); });
      gSel.sel.replaceChildren.apply(gSel.sel, ops);
      atualizaInfo();
    }
    mSel.sel.addEventListener('change', refazGrupos);
    gSel.sel.addEventListener('change', atualizaInfo);
    refazGrupos();
    dialogo('Simular: o sistema criou uma tela', [mSel.el, gSel.el, h('label', null, 'Nome da tela', nome), info], 'Simular criação', function () {
      var m = menuAtual(), g = grupoAtual(), n = nome.value.trim();
      if (!g) return 'Escolha um grupo.';
      if (!n) return 'Informe o nome da tela.';
      if (g.telas.some(function (t) { return t.nome.toLowerCase() === n.toLowerCase(); })) return 'Já existe uma tela com esse nome neste grupo.';
      var nova = { nome: n, resp: g.resp, prazo: null, passos: FASES.map(novoPasso) };
      g.telas.push(nova);
      destaque = nova; colapsados.delete(m.id); gcolapsados.delete(g);
      desenhar();
      avisar('A tela “' + n + '” entrou no quadro sozinha: ' + m.nome + ' › ' + g.nome + '. Responsável: ' + g.resp + ' (do grupo). Prazo: a definir. Os seis passos foram criados; só a fase 1 está liberada.');
      return null;
    });
  }

  function abrirNovoGrupo() {
    var mSel = campoSelect('Menu', OPCOES_MENUS(), MENUS[0].id);
    var nome = h('input', { type: 'text', maxlength: '60', placeholder: 'Ex.: Conciliação', autocomplete: 'off' });
    var info = h('p', { class: 'dlg-info' });
    function menuAtual() { return menuPorId(mSel.sel.value); }
    function atualizaInfo() { info.textContent = 'Ao ser criado, o grupo entra sozinho no quadro com o responsável do menu (' + menuAtual().resp + '). Para trocar, use o lápis do responsável.'; }
    mSel.sel.addEventListener('change', atualizaInfo); atualizaInfo();
    dialogo('Simular: o sistema criou um grupo', [mSel.el, h('label', null, 'Nome do grupo', nome), info], 'Simular criação', function () {
      var m = menuAtual(), n = nome.value.trim();
      if (!n) return 'Informe o nome do grupo.';
      if (m.grupos.some(function (g) { return g.nome.toLowerCase() === n.toLowerCase(); })) return 'Já existe um grupo com esse nome neste menu.';
      var novo = { nome: n, prazo: null, resp: m.resp, telas: [] };
      m.grupos.push(novo); destaque = novo; colapsados.delete(m.id);
      desenhar();
      avisar('O grupo “' + n + '” entrou no quadro sozinho em ' + m.nome + ', com o responsável do menu (' + novo.resp + '). As telas que nascerem nele herdam o responsável do grupo.');
      return null;
    });
  }

  function abrirNovoMenu() {
    var nome = h('input', { type: 'text', maxlength: '60', placeholder: 'Ex.: Estoque · Inventário', autocomplete: 'off' });
    var rSel = campoSelect('Responsável do menu', OPCOES_USUARIOS, USUARIOS[0]);
    dialogo('Simular: o sistema criou um menu', [h('label', null, 'Nome do menu', nome), rSel.el,
      h('p', { class: 'dlg-info' }, 'O menu novo nasce com o responsável escolhido; os grupos e as telas que nascerem nele herdam esse responsável. Dá para trocar depois, escolhendo o alcance.')], 'Simular criação', function () {
      var n = nome.value.trim();
      if (!n) return 'Informe o nome do menu.';
      if (MENUS.some(function (m) { return m.nome.toLowerCase() === n.toLowerCase(); })) return 'Já existe um menu com esse nome.';
      var cod = n.replace(/[^A-Za-zÀ-ÿ]/g, '').slice(0, 3).toUpperCase() || 'NOV';
      var novo = { id: 'n' + MENUS.length, cod: cod, nome: n, resp: rSel.sel.value, segundo: false, cor: CINZA.cor, tinta: CINZA.tinta, grupos: [] };
      MENUS.push(novo); destaque = null; colapsados.delete(novo.id);
      desenhar();
      avisar('O menu “' + n + '” entrou no quadro sozinho, com o responsável ' + novo.resp + '. Os grupos e as telas que nascerem nele herdam esse responsável.');
      return null;
    });
  }

  /* Verificação da máquina de uma fase (só leitura): os 7 itens do PDF e as observações com gravidade, status e data. */
  function abrirVerificacao(t, i) {
    var p = t.passos[i];
    var itens = p.itens ? h('ul', { class: 'verif-itens' }, p.itens.map(function (r) {
      var it = ITENS.find(function (x) { return x.id === r.id; });
      return h('li', { class: 'verif-item' }, h('span', { class: 'verif-r', 'data-r': r.r, 'aria-label': r.r === 'ok' ? 'passou' : 'reprovou' }, r.r === 'ok' ? '✓' : '✗'), it.nome);
    })) : h('p', { class: 'dlg-info' }, 'A máquina ainda não rodou nesta fase.');
    var obs = p.obs.length ? h('ul', { class: 'verif-obs' }, p.obs.map(function (o) {
      return h('li', null, chip(o.s === 'alta' ? 'erro' : o.s === 'média' ? 'atencao' : 'neutro', o.t + ' · gravidade ' + o.s), h('small', null, (o.st === 'aberta' ? 'aberta' : 'resolvida') + ' · ' + fmt(o.data)));
    })) : null;
    dialogo('Verificação da máquina · fase ' + p.fase, [h('p', { class: 'dlg-info' }, t.nome + ' · ' + p.nome + ' · ' + resumoVerif(p)), itens, obs ? h('p', { class: 'dlg-info' }, 'Observações') : null, obs], null, function () { return null; });
  }

  /* Só para a demonstração: o pipeline é do sistema; aqui você escolhe o resultado de exemplo de um envio de código. */
  function abrirEnvio() {
    var comTelas = MENUS.filter(function (m) { return m.grupos.some(function (g) { return g.telas.length; }); });
    var mSel = campoSelect('Menu', comTelas.map(function (m) { return [m.id, m.nome]; }), comTelas[0].id);
    var gSel = campoSelect('Grupo', []), tSel = campoSelect('Tela', []), fSel = campoSelect('Fase', []);
    var res = escolhas('res', [{ v: 'passa', t: 'A máquina aprovou todos os itens' }, { v: 'reprova', t: 'A máquina reprovou em alguns itens (marque quais)' }], 'passa');
    var lista = h('div', { class: 'marcas-area', hidden: true }), cks = [];
    function menuAtual() { return menuPorId(mSel.sel.value); }
    function grupoAtual() { return menuAtual().grupos[Number(gSel.sel.value)]; }
    function telaAtual() { return grupoAtual().telas[Number(tSel.sel.value)]; }
    function refazItens() {
      var i = Number(fSel.sel.value); cks = [];
      var linhas = itensDaFase(i).map(function (it) { var c = h('input', { type: 'checkbox', checked: it.id === 3 }); cks.push({ id: it.id, c: c }); return h('label', { class: 'marca-item menu' }, c, h('span', null, it.nome)); });
      lista.replaceChildren.apply(lista, [h('div', { class: 'marcas' }, linhas)]);
    }
    function refazFases() {
      var t = telaAtual(), cur = 5;
      for (var k = 0; k < t.passos.length; k++) { if (!concluido(t.passos[k])) { cur = k; break; } }
      var ops = []; for (var j = 0; j <= cur; j++) ops.push(h('option', { value: String(j) }, 'Fase ' + (j + 1) + ' · ' + FASES[j].passo));
      fSel.sel.replaceChildren.apply(fSel.sel, ops); fSel.sel.value = String(cur);
      refazItens();
    }
    function refazTelas() { var g = grupoAtual(), ops = []; g.telas.forEach(function (t, i) { ops.push(h('option', { value: String(i) }, t.nome)); }); tSel.sel.replaceChildren.apply(tSel.sel, ops); refazFases(); }
    function refazGrupos() { var m = menuAtual(), ops = []; m.grupos.forEach(function (g, i) { if (g.telas.length) ops.push(h('option', { value: String(i) }, g.nome)); }); gSel.sel.replaceChildren.apply(gSel.sel, ops); refazTelas(); }
    mSel.sel.addEventListener('change', refazGrupos); gSel.sel.addEventListener('change', refazTelas); tSel.sel.addEventListener('change', refazFases); fSel.sel.addEventListener('change', refazItens);
    res.el.addEventListener('change', function () { lista.hidden = res.valor() !== 'reprova'; });
    refazGrupos();
    dialogo('Simular: um envio de código', [mSel.el, gSel.el, tSel.el, fSel.el,
      h('p', { class: 'dlg-info' }, 'O pipeline roda a cada envio de código para o GitHub e grava o resultado; ninguém marca esse check na tela. A fase padrão é a primeira que ainda não está concluída.'),
      res.el, lista], 'Simular envio', function () {
      var t = telaAtual(), i = Number(fSel.sel.value), ids = [];
      if (res.valor() === 'reprova') { cks.forEach(function (x) { if (x.c.checked) ids.push(x.id); }); if (!ids.length) return 'Marque ao menos um item que reprovou.'; }
      var estavaConcluida = concluido(t.passos[i]);
      rodarVerificacao(t, i, ids);
      desenhar();
      avisar(ids.length
        ? 'A máquina reprovou a fase ' + (i + 1) + ' de “' + t.nome + '” em ' + plural(ids.length, 'item', 'itens') + '. O check dela ficou vermelho, o manual foi desmarcado e a tarefa voltou para pendente' + (estavaConcluida ? ' (estava concluída)' : '') + '.'
        : 'A máquina aprovou a fase ' + (i + 1) + ' de “' + t.nome + '”. ' + (t.passos[i].manual ? 'Ela continua concluída.' : 'Agora o check manual pode ser marcado.'));
      return null;
    });
  }

  /* ---------- troca de responsável: escolher o alcance ---------- */
  /* Lista de marcas para "grupos e telas a escolher". Marcar um grupo marca as telas dele; as telas podem ser desmarcadas uma a uma. */
  function listaMarcas(grupos, comGrupos) {
    var el = h('div', { class: 'marcas' }), itens = [];
    grupos.forEach(function (g) {
      var cg = comGrupos ? h('input', { type: 'checkbox', checked: true }) : null;
      var tcs = g.telas.map(function (t) { return { t: t, c: h('input', { type: 'checkbox', checked: true }) }; });
      if (cg) {
        cg.addEventListener('change', function () { tcs.forEach(function (x) { x.c.checked = cg.checked; }); });
        tcs.forEach(function (x) { x.c.addEventListener('change', function () { if (x.c.checked) cg.checked = true; }); });
        el.appendChild(h('label', { class: 'marca-item menu' }, cg, h('span', null, g.nome + ' (hoje ' + g.resp + ')')));
      }
      tcs.forEach(function (x) { el.appendChild(h('label', { class: 'marca-item tela' }, x.c, h('span', null, x.t.nome + ' (hoje ' + x.t.resp + ')'))); });
      itens.push({ g: g, cg: cg, tcs: tcs });
    });
    return { el: el, itens: itens };
  }
  function escopoComLista(opTudo, opEscolher, grupos, comGrupos) {
    var esc = escolhas('escopo', [{ v: 'tudo', t: opTudo }, { v: 'escolher', t: opEscolher }], 'tudo');
    var lista = listaMarcas(grupos, comGrupos);
    var area = h('div', { class: 'marcas-area', hidden: true }, lista.el);
    esc.el.addEventListener('change', function () { area.hidden = esc.valor() !== 'escolher'; });
    return { el: [esc.el, area], valor: esc.valor, lista: lista };
  }

  /* GRUPO (lápis da linha): o grupo e todas as telas, ou o grupo e as telas a escolher. */
  function abrirTrocaGrupo(m, g) {
    var novo = campoSelect('Novo responsável', OPCOES_USUARIOS, respInicial(g.resp));
    var esc = g.telas.length ? escopoComLista('Aplicar ao grupo e a todas as telas (' + g.telas.length + ')', 'Aplicar ao grupo e às telas que eu escolher', [g], false) : null;
    dialogo('Trocar responsável de “' + g.nome + '”', [h('p', { class: 'dlg-info' }, m.nome + ' · hoje: ' + g.resp), novo.el, esc ? esc.el : h('p', { class: 'dlg-info' }, 'Aplicar ao grupo. Ele ainda não tem telas; as próximas herdam o novo responsável.')], 'Trocar', function () {
      var r = novo.sel.value, tudo = !esc || esc.valor() === 'tudo';
      var alvo = tudo ? g.telas : esc.lista.itens[0].tcs.filter(function (x) { return x.c.checked; }).map(function (x) { return x.t; });
      if (!tudo && !alvo.length) return 'Marque ao menos uma tela.';
      if (r === g.resp && !alvo.some(function (t) { return t.resp !== r; })) return 'Nada a trocar: o grupo e as telas escolhidas já são de ' + r + '.';
      g.resp = r; alvo.forEach(function (t) { t.resp = r; });
      desenhar();
      avisar('Responsável de ' + m.cod + ' › ' + g.nome + ' trocado para ' + r + ' no grupo' + (alvo.length ? ' e em ' + plural(alvo.length, 'tela', 'telas') : '') + '.');
      return null;
    });
  }

  /* MENU (lápis ao lado do nome do menu): o menu, todos os grupos e telas, ou o que eu escolher. */
  function abrirTrocaMenu(m) {
    var novo = campoSelect('Novo responsável', OPCOES_USUARIOS, respInicial(m.resp));
    var esc = escopoComLista('Aplicar ao menu, a todos os grupos e a todas as telas (' + plural(m.grupos.length, 'grupo', 'grupos') + ', ' + plural(totalTelas(m), 'tela', 'telas') + ')',
      'Aplicar ao menu e aos grupos e telas que eu escolher', m.grupos, true);
    dialogo('Trocar responsável de “' + m.nome + '”', [h('p', { class: 'dlg-info' }, 'Hoje: ' + m.resp), novo.el, esc.el], 'Trocar', function () {
      var r = novo.sel.value, tudo = esc.valor() === 'tudo', ng = 0, nt = 0;
      if (tudo) { m.grupos.forEach(function (g) { ng++; nt += g.telas.length; }); }
      else {
        esc.lista.itens.forEach(function (it) { if (it.cg.checked) ng++; it.tcs.forEach(function (x) { if (x.c.checked) nt++; }); });
        if (!ng && !nt) return 'Marque ao menos um grupo ou uma tela.';
      }
      m.resp = r;
      if (tudo) m.grupos.forEach(function (g) { g.resp = r; g.telas.forEach(function (t) { t.resp = r; }); });
      else esc.lista.itens.forEach(function (it) { if (it.cg.checked) it.g.resp = r; it.tcs.forEach(function (x) { if (x.c.checked) x.t.resp = r; }); });
      desenhar();
      avisar('Responsável de ' + m.nome + ' trocado para ' + r + (ng || nt ? ' em ' + plural(ng, 'grupo', 'grupos') + ' e ' + plural(nt, 'tela', 'telas') + '.' : '.'));
      return null;
    });
  }

  /* TELA: vale só para esta tela. */
  function abrirTrocaTela(m, g, t) {
    var novo = campoSelect('Novo responsável', OPCOES_USUARIOS, respInicial(t.resp));
    var esc = escolhas('escopo', [{ v: 'tela', t: 'Aplicar a esta tela' }], 'tela');
    dialogo('Trocar responsável da tela “' + t.nome + '”', [h('p', { class: 'dlg-info' }, 'Hoje: ' + t.resp), novo.el, esc.el], 'Trocar', function () {
      var r = novo.sel.value;
      if (r === t.resp) return 'Essa tela já é de ' + r + '.';
      t.resp = r; desenhar();
      avisar('Responsável da tela “' + t.nome + '” trocado para ' + r + '.');
      return null;
    });
  }

  /* ---------- Painel 1: quadro. Blocos por MENU; uma linha por GRUPO com as seis fases (soma das telas dele) ---------- */
  var fq = { menu: '', resp: '' };
  function menusDoQuadro() { return MENUS.filter(function (m) { return !m.segundo && (!fq.menu || m.id === fq.menu); }); }

  function telaVencida(t) { return !!t.prazo && t.prazo < HOJE && pct(t.passos) < 100; }
  function celulasTela(t) {
    return FASES.map(function (f, i) {
      var p = t.passos[i], pode = podeManual(t, i), estado = concluido(p) ? 'feito' : pode ? 'livre' : 'travado';
      var rotulo = 'Fase ' + (i + 1) + ', ' + f.longa + ', ' + t.nome;
      return h('td', { class: 'c-fase', 'data-rotulo': (i + 1) + ' ' + f.curta }, h('div', { class: 'duplo' },
        marcaMaquina(p, rotulo + ': máquina ' + textoMaquina(p), function () { abrirVerificacao(t, i); }),
        h('button', { type: 'button', class: 'fase-cel', 'data-estado': estado, disabled: estado === 'travado',
          'aria-label': rotulo + ': manual ' + (concluido(p) ? 'feito' : pode ? 'pendente, pode marcar' : 'bloqueado, a máquina precisa estar verde'), onclick: function () { alternarManualTela(t, i); } },
          h('span', { class: 'marca', 'aria-hidden': 'true' }, icone(D_CHECK)))));
    });
  }

  function telasAtrasadas(grupos) { var n = 0; grupos.forEach(function (g) { g.telas.forEach(function (x) { if (telaVencida(x)) n++; }); }); return n; }

  function linhaGrupo(m, g) {
    var venc = vencida(g), aberto = !gcolapsados.has(g), p = pct(passosDeGrupo(g)), atras = telasAtrasadas([g]);
    function alternar() { if (gcolapsados.has(g)) gcolapsados.delete(g); else gcolapsados.add(g); desenharQuadro(); }
    var resp = h('button', { type: 'button', class: 'resp-btn', 'aria-label': 'Trocar o responsável do grupo ' + g.nome + ' (hoje ' + g.resp + ')',
      onclick: function (ev) { ev.stopPropagation(); abrirTrocaGrupo(m, g); } }, g.resp, icone(D_LAPIS));
    var prazo = h('span', { class: 'gcab-prazo', onclick: function (ev) { ev.stopPropagation(); } }, prazoCampo(g.prazo, venc, function (v) { g.prazo = v; desenhar(); }, 'Prazo do grupo ' + g.nome + ' de ' + m.nome));
    var seta = g.telas.length ? h('button', { type: 'button', class: 'gseta', 'aria-expanded': aberto ? 'true' : 'false', 'aria-label': (aberto ? 'Recolher as telas de ' : 'Mostrar as telas de ') + g.nome }, icone(D_BAIXO, 'seta')) : h('span', { class: 'gseta-vazio' });
    var cab = h('div', { class: 'gcab grupo', onclick: g.telas.length ? alternar : null },
      iconeGrupo(m, g),
      h('div', { class: 'gcab-texto' }, h('b', null, g.nome),
        h('div', { class: 'gcab-sub' }, h('span', null, plural(g.telas.length, 'tela', 'telas') + ' · Responsável:'), resp, venc ? chip('erro', 'Atrasado') : (g.telas.length ? null : chip('neutro', 'Sem telas')))),
      h('div', { class: 'gcab-status' }, prazo, atras ? chip('erro', plural(atras, 'tela atrasada', 'telas atrasadas')) : null, h('span', { class: 'gcab-prog' }, barra(p), h('span', null, p + '%'))),
      seta);
    return h('tr', { class: 'grupo-item' + (destaque === g ? ' destaque' : '') }, h('td', { colspan: 9 }, cab));
  }

  function linhaTela(m, g, t) {
    var venc = telaVencida(t);
    return h('tr', { class: 'tela-linha' + (destaque === t ? ' destaque' : '') },
      h('td', { class: 'c-menu' }, h('div', { class: 'cel' }, iconeTela(m, t), h('div', { class: 'cel-texto' }, h('b', null, t.nome), venc ? chip('erro', 'Atrasado') : null))),
      h('td', { class: 'c-resp' }, h('button', { type: 'button', class: 'resp-btn', 'aria-label': 'Trocar o responsável da tela ' + t.nome + ' (hoje ' + t.resp + ')', onclick: function () { abrirTrocaTela(m, g, t); } }, t.resp, icone(D_LAPIS))),
      h('td', { class: 'c-prazo' }, prazoCampo(t.prazo, venc, function (v) { t.prazo = v; desenhar(); }, 'Prazo da tela ' + t.nome)),
      celulasTela(t));
  }

  function linhaMenu(m) {
    var aberto = !colapsados.has(m.id), p = pct(passosDeMenu(m)), atras = telasAtrasadas(m.grupos);
    function alternar() { if (colapsados.has(m.id)) colapsados.delete(m.id); else colapsados.add(m.id); desenharQuadro(); }
    var resp = h('button', { type: 'button', class: 'resp-btn', 'aria-label': 'Trocar o responsável do menu ' + m.nome + ' (hoje ' + m.resp + ')',
      onclick: function (ev) { ev.stopPropagation(); abrirTrocaMenu(m); } }, m.resp, icone(D_LAPIS));
    var cab = h('div', { class: 'gcab', onclick: alternar },
      iconeMenu(m),
      h('div', { class: 'gcab-texto' }, h('b', null, m.nome),
        h('div', { class: 'gcab-sub' }, h('span', null, m.cod + ' · ' + plural(m.grupos.length, 'grupo', 'grupos') + ' · ' + plural(totalTelas(m), 'tela', 'telas') + ' · Responsável:'), resp)),
      h('div', { class: 'gcab-status' }, atras ? chip('erro', plural(atras, 'tela atrasada', 'telas atrasadas')) : null, h('span', { class: 'gcab-prog' }, barra(p), h('span', null, p + '%'))),
      h('button', { type: 'button', class: 'gseta', 'aria-expanded': aberto ? 'true' : 'false', 'aria-label': (aberto ? 'Recolher ' : 'Expandir ') + m.nome }, icone(D_BAIXO, 'seta')));
    return h('tr', { class: 'grupo-linha' }, h('td', { colspan: 9 }, cab));
  }

  function desenharQuadro() {
    var trs = [];
    menusDoQuadro().forEach(function (m) {
      var gs = m.grupos.filter(function (g) { return !fq.resp || g.resp === fq.resp || g.telas.some(function (t) { return t.resp === fq.resp; }); });
      if (!gs.length && (fq.resp || m.grupos.length)) return;
      trs.push(linhaMenu(m));
      if (colapsados.has(m.id)) return;
      gs.forEach(function (g) {
        trs.push(linhaGrupo(m, g));
        if (!gcolapsados.has(g)) g.telas.forEach(function (t) { if (!fq.resp || t.resp === fq.resp) trs.push(linhaTela(m, g, t)); });
      });
    });
    var corpo = document.getElementById('q-corpo');
    if (!trs.length) { corpo.replaceChildren(h('tr', null, h('td', { class: 'vazio', colspan: 9 }, 'Nenhum grupo com esses filtros.'))); return; }
    corpo.replaceChildren.apply(corpo, trs);
    if (destaque) {
      var alvo = corpo.querySelector('tr.destaque');
      if (alvo) alvo.scrollIntoView({ block: 'nearest' });
      var d = destaque; setTimeout(function () { if (destaque === d) { destaque = null; var x = corpo.querySelector('tr.destaque'); if (x) x.classList.remove('destaque'); } }, 5000);
    }
  }

  function botao(texto, aoClicar) { return h('button', { type: 'button', class: 'btn-acao', onclick: aoClicar }, texto); }

  function respsDoQuadro() {
    var s = new Set();
    MENUS.forEach(function (m) { if (!m.segundo) m.grupos.forEach(function (g) { s.add(g.resp); }); });
    return Array.from(s).map(function (r) { return [r, r]; });
  }

  function construirQuadro() {
    var raiz = document.getElementById('painel-quadro');
    var segundo = MENUS.filter(function (m) { return m.segundo; }).map(function (m) { return m.nome.split(' · ')[0]; });
    var cab = h('tr', null, h('th', { class: 'c-menu', scope: 'col' }, 'Grupo'), h('th', { class: 'c-resp', scope: 'col' }, 'Responsável'), h('th', { class: 'c-prazo', scope: 'col' }, 'Prazo'),
      FASES.map(function (f, i) { return h('th', { class: 'c-fase', scope: 'col', title: f.longa }, h('div', null, (i + 1) + ' ' + f.curta), h('span', { class: 'leg-duplo', 'aria-hidden': 'true' }, svgInterno(caminhos([P_PC]), 'ico-pc'), icone(D_CHECK))); }));
    raiz.replaceChildren(
      h('div', { class: 'quadro' },
        h('h2', { class: 'quadro-titulo' }, 'Etapas'),
        h('p', { class: 'fases-texto' }, 'Fases: ' + FASES.map(function (f, i) { return (i + 1) + ' ' + f.longa; }).join(' · ') + '.'),
        h('div', { class: 'acoes' }, botao('Expandir tudo', function () { colapsados.clear(); gcolapsados.clear(); desenharQuadro(); }),
          botao('Recolher tudo', function () { recolherTudo(); desenharQuadro(); }),
          botao('Só os grupos', function () { colapsados.clear(); MENUS.forEach(function (m) { m.grupos.forEach(function (g) { gcolapsados.add(g); }); }); desenharQuadro(); })),
        h('div', { class: 'filtros' },
          selectCom('q-menu', 'Menu', function () { return MENUS.filter(function (m) { return !m.segundo; }).map(function (m) { return [m.id, m.nome]; }); }, fq, 'menu', desenharQuadro),
          selectCom('q-resp', 'Responsável', respsDoQuadro, fq, 'resp', desenharQuadro)),
        h('div', { class: 'tabela-rolagem' }, h('table', { class: 'tabela-fases' }, h('thead', null, cab), h('tbody', { id: 'q-corpo' }))),
        h('p', { class: 'quadro-nota' }, 'Segundo plano (quem concluir primeiro assume): ' + segundo.join(', ') + '.'),
        h('p', { class: 'quadro-nota' }, 'Menu, grupo e tela seguem o menu lateral do sistema. O menu tem um responsável; o grupo e a tela herdam dele, e ninguém escolhe por tela. O status de conclusão (telas atrasadas e percentual) é do menu e do grupo; as fases marcáveis, com responsável e prazo, são só das telas, em linhas próprias (a seta do grupo, na mesma coluna da seta do menu, mostra ou esconde as telas). O quadro abre recolhido; os ícones são os do menu lateral do sistema (a tela leva o código do cartão). Na troca (lápis ao lado do menu, do grupo ou da tela) você escolhe se vale para tudo ou só para o que marcar. Tela, grupo e menu novos entram aqui sozinhos, sem cadastro. Em cada fase da tela vêm dois checks, nesta ordem: primeiro o da máquina (ícone de computador, automático e só leitura: o pipeline roda a cada envio de código), depois o manual (círculo com check), que só pode ser marcado com o da máquina verde. A fase só conta como concluída com os dois verdes, e só então a próxima é liberada; se a máquina reprovar, o check dela fica vermelho, o manual desmarca e a tarefa volta para pendente. O percentual do grupo e do menu soma as telas. O prazo fica "a definir" até o responsável preencher; grupo com prazo vencido e não concluído aparece em destaque, com o texto "Atrasado". Desmarcar o manual de uma fase também desmarca o manual das seguintes.')));
    desenharQuadro();
  }

  /* ---------- Painel 2: processo de desenvolvimento = só o dashboard (percentual geral e por fase) ---------- */
  function desenharDev() {
    var todos = [];
    MENUS.forEach(function (m) { todos = todos.concat(passosDeMenu(m)); });
    var fasesEl = FASES.map(function (f, i) {
      var ps = todos.filter(function (p) { return p.fase === i + 1; }), v = pct(ps);
      return h('div', { class: 'fase' }, h('small', null, (i + 1) + 'ª fase · ' + f.curta), h('b', null, v + '%'), barra(v),
        h('span', { class: 'suave' }, ps.filter(concluido).length + ' de ' + ps.length + ' passos'));
    });
    var geral = pct(todos);
    document.getElementById('dev-geral').replaceChildren(
      h('div', { class: 'geral-topo' }, h('b', null, geral + '%'), h('span', null, 'geral · ' + todos.filter(concluido).length + ' de ' + todos.length + ' passos concluídos (máquina + manual)')),
      barra(geral), h('div', { class: 'fases' }, fasesEl));
  }

  function construirDev() {
    var raiz = document.getElementById('painel-dev');
    raiz.replaceChildren(h('div', { class: 'quadro' }, h('h2', { class: 'quadro-titulo' }, 'Percentual de conclusão'), h('div', { class: 'geral', id: 'dev-geral' }),
      h('p', { class: 'quadro-nota' }, 'Todos os passos de todas as telas somam 100%. Um passo só conta como concluído com os dois checks verdes, nesta ordem: primeiro o automático (da máquina), depois o manual.')));
    desenharDev();
  }

  function desenhar() { atualizarFiltros(); desenharQuadro(); desenharDev(); }

  /* ---------- abas e tema ---------- */
  var abas = Array.from(document.querySelectorAll('[role=tab]'));
  function ir(nome) {
    abas.forEach(function (a) { var on = a.dataset.painel === nome; a.setAttribute('aria-selected', on ? 'true' : 'false'); a.tabIndex = on ? 0 : -1; });
    document.getElementById('painel-quadro').hidden = nome !== 'quadro';
    document.getElementById('painel-dev').hidden = nome !== 'dev';
    try { history.replaceState(null, '', '#' + nome); } catch (e) { /* sem histórico */ }
  }
  abas.forEach(function (a, i) {
    a.addEventListener('click', function () { ir(a.dataset.painel); });
    a.addEventListener('keydown', function (e) {
      if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
      var alvo = abas[(i + (e.key === 'ArrowRight' ? 1 : abas.length - 1)) % abas.length]; alvo.focus(); ir(alvo.dataset.painel);
    });
  });
  document.getElementById('tema').addEventListener('click', function () {
    var r = document.documentElement, escuro = r.dataset.tema === 'escuro' || (!r.dataset.tema && matchMedia('(prefers-color-scheme: dark)').matches);
    r.dataset.tema = escuro ? 'claro' : 'escuro';
  });
  document.getElementById('sim-tela').addEventListener('click', abrirNovaTela);
  document.getElementById('sim-grupo').addEventListener('click', abrirNovoGrupo);
  document.getElementById('sim-menu').addEventListener('click', abrirNovoMenu);
  document.getElementById('sim-envio').addEventListener('click', abrirEnvio);

  var params = new URLSearchParams(location.search);
  if (params.get('embutido') === '1') {
    document.documentElement.classList.add('embutido');
    if (params.get('tema') === 'escuro' || params.get('tema') === 'claro') document.documentElement.dataset.tema = params.get('tema');
  }

  construirQuadro();
  construirDev();
  ir(params.get('painel') === 'dev' || (!params.get('painel') && location.hash === '#dev') ? 'dev' : 'quadro');
})();
