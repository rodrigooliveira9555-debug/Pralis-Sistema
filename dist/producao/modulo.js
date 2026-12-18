/*
 * Produção: entrada do módulo no menu do S2.
 *  - Saídas · Mercadorias → Lançamentos Produção: pedidos, mapa e abastecimento; → Relatórios: MER - Produção.
 *  - Lançamentos Produção → MER - Agenda de Produção (agendamento dos pedidos de produção; saiu do menu Agenda em 23/11/2026).
 *  - Saídas · Mercadorias → Cadastros Geral Produção: produtos da produção, fichas técnicas e parâmetros de custo.
 *  - Saídas · Retiradas → Cadastros Geral → RET - Patrimônios (a tela que já existia, agora salva).
 * Reaproveita as peças de tela do Compras (CicluzComprasUI); cada tela se registra com registrar().
 */
(function () {
  'use strict';
  const U = window.CicluzComprasUI;
  const telas = {};
  // Ícones próprios, acrescentados ao conjunto do Compras para criarTela/linhaLista acharem pelo nome.
  Object.assign(U.ICONES, {
    forno: '<path d="M3 4h18v16H3zM3 9h18M7 6.5h.01M10 6.5h.01M7 13h10v4H7z"/>',
    ficha: '<path d="M6 3h9l4 4v14H6zM14 3v5h5M9 12h7M9 16h7"/>',
    mapa: '<path d="M3 5h5v14H3zM10 5h5v9h-5zM17 5h4v6h-4zM10 17h5M17 14h4"/>',
    patrimonio: '<path d="M4 20V9l8-5 8 5v11M4 20h16M9 20v-6h6v6M8 11h.01M16 11h.01"/>',
    cifrao: '<path d="M12 2v20M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/>',
    relatorio: '<path d="M4 20V4M4 20h16M8 16v-5M12 16V8M16 16v-3M20 16V6"/>',
    entrega: '<path d="M3 7h11v9H3zM14 10h4l3 3v3h-7M7 19a2 2 0 1 0 0-.01M17 19a2 2 0 1 0 0-.01M6 11l2 2 3-3"/>',
    nutricao: '<path d="M12 7c-2-2.5-6-2-7 1.5-1 3.5 1 8.5 4 10.5 1.2.7 2 .2 3-.3 1 .5 1.8 1 3 .3 3-2 5-7 4-10.5C18 5 14 4.5 12 7ZM12 7c0-2 1-3.5 3-4"/>',
  });
  // Cor de origem: Produção fica em Mercadorias (verde, como o Compras); Patrimônio é RET (azul).
  const COR = U.COR;
  const COR_RET = '#2563eb';
  const COR_RET_TEXTO = '#174ca1';

  // Lugar de cada tela pela lógica do Rodrigo (vídeo de 06/11/2026), igual ao Compras:
  // Lançamentos Produção = rotina da produção; Relatórios = ver resultado; Cadastros Geral Produção = fichas e o que
  // a produção precisa ter cadastrado. O agendamento (MER - Agenda de Produção) abre os Lançamentos Produção (Zé, 23/11/2026).
  const CARDS = [
    ['agendamento', 'MER - Agenda de Produção', 'Produtos, janela de demanda e repetição', 'agenda'],
    ['pedidos', 'MER - Pedidos de Produção', 'A loja pede; pedido extra pelo celular', 'lista'],
    ['mapa', 'MER - Mapa de Produção', 'Por horário, processo, setor ou produto', 'mapa'],
    ['abastecimento', 'MER - Abastecimento', 'Entrega na loja, conferência, sobra e descarte', 'entrega'],
    ['estoque-horario-dia', 'MER - Estoque de Horário do Dia', 'A loja puxa pelo celular; no fim da janela, a sobra', 'relogio'],
    ['estoque-cascata', 'MER - Estoque em Cascata', 'Saldo por nível (congelado → resfriado), transferência e contagem', 'estoque'],
  ];
  const RELATORIOS = [
    ['relatorios', 'MER - Produção', 'Mais produzidos, mais vendidos, sobra e descarte', 'relatorio'],
  ];
  // A Ficha do Produto (tela nova em React) é onde o fabricado nasce e onde mora como ele é pedido. P-76 (um cadastro só, call de
  // 04/12/2026): a porta de entrada é MER - Produtos › Novo produto › Fabricação própria, e os fabricados são um filtro da lista de
  // produtos; o cartão "MER - Ficha do Produto" saiu daqui. A tela antiga "MER - Produtos da Produção" virou "MER - Produção do
  // Produto" no passo 5 (Zé, 02/12/2026) e ficou só com o que a Ficha não tem.
  const CADASTROS = [
    ['produtos', 'MER - Produção do Produto', 'Cozinha, local do estoque, conferência e por unidade', 'forno'],
    ['estoques-horario', 'MER - Estoques de Horário', 'Janela, pedido automático ou manual e o que fazer com a sobra', 'relogio'],
    ['fichas', 'MER - Ficha Técnica de Produtos', 'Estrutura, etapas, equipamentos, tempos e rendimento', 'ficha'],
    ['custos', 'MER - Parâmetros de Custo', 'Horas por mês, encargos, preço do kWh e do gás', 'cifrao'],
    ['locais', 'MER - Locais de Produção', 'Cozinhas, unidades que atendem e regra por vínculo', 'predio'],
    ['ingredientes', 'MER - Ingredientes Ficha Técnica / Tabela TACO', 'Ingredientes ligados à tabela de nutrição pelo código', 'nutricao'],
  ];
  const icone = (target) => {
    const nome = target.replace(/^producao:/, '');
    const item = [...CARDS, ...RELATORIOS, ...CADASTROS].find((c) => c[0] === nome);
    return U.svg(U.ICONES[item ? item[3] : 'forno']);
  };

  const voltarProducao = () => menuBack(3, 'Lançamentos Produção')();
  const voltarCadastros = () => menuBack(3, 'Cadastros Geral Produção')();
  const voltarRelatorios = () => menuBack(3, 'Relatórios')();

  function registrar(nome, abrir) { telas[nome] = abrir; }
  // Tela nova (React, /novo/): a seta "Voltar" de lá volta para cá.
  const telaNova = (caminho) => () => U.abrirTelaNova(caminho);
  // "Abrir a Ficha do Produto" (agendamento sem produto, fichas técnicas): a lista dos fabricados em MER - Produtos.
  registrar('ficha-produto', telaNova('/novo/produtos?mostrar=fabricados'));
  // MER - Produção do Produto e os estoques de horário: telas novas (React), com os dados no servidor (0028 e 0029, 03/12/2026).
  registrar('produtos', telaNova('/novo/producao-produto'));
  registrar('estoques-horario', telaNova('/novo/estoques-horario'));
  // P-76: o estoque de horário no dia a dia (tela nova, dados em tabela, 0045).
  registrar('estoque-horario-dia', telaNova('/novo/estoque-horario-dia'));
  // Bloco D da Ficha do Produto: o estoque da base em cascata no dia a dia (tela nova, dados em tabela, 0073).
  registrar('estoque-cascata', telaNova('/novo/estoque-cascata'));
  // MER - Agenda de Produção: tela nova (React), agendas em tabela (0087); os pedidos agendados nascem no servidor (P-97, entrega 6, parte 3).
  registrar('agendamento', telaNova('/novo/agenda-producao'));
  // MER - Pedidos de Produção: tela nova (React), o envio e as ordens no servidor (P-97, entrega 6, parte 4).
  registrar('pedidos', telaNova('/novo/pedidos-producao'));
  // MER - Abastecimento: tela nova (React); o estoque do Compras é gravado pelo servidor (P-97, entrega 6, parte 5).
  registrar('abastecimento', telaNova('/novo/abastecimento'));
  // MER - Produção (os relatórios): tela nova (React), calculada no servidor (P-97, entrega 7).
  registrar('relatorios', telaNova('/novo/relatorio-producao'));
  // MER - Mapa de Produção: tela nova (React); a etapa e a baixa da ordem pronta no servidor (P-97, entrega 8).
  registrar('mapa', telaNova('/novo/mapa-producao'));
  // MER - Parâmetros de Custo: tela nova (React), dados na tabela (0052); migração para React, entrega 1 (08/12/2026).
  registrar('custos', telaNova('/novo/parametros-custo'));
  // MER - Locais de Produção: tela nova (React), dados nas tabelas (0055); migração para React, entrega 2 (08/12/2026).
  registrar('locais', telaNova('/novo/locais-producao'));
  // MER - Ingredientes Ficha Técnica / Tabela TACO: tela nova (React), dados nas tabelas (0065); migração para React, entrega 5 (10/12/2026).
  registrar('ingredientes', telaNova('/novo/ingredientes'));
  // MER - Ficha Técnica de Produtos: a ficha técnica mora na Ficha do Produto (React, tabelas da 0072; Bloco C, C2, 11/12/2026). O cartão
  // abre a lista dos fabricados; cada produto abre a Ficha com as fichas técnicas dele.
  registrar('fichas', telaNova('/novo/fichas'));
  // RET - Tipos de Patrimônio: tela nova (React), dados na tabela (0056); migração para React, entrega 3 (09/12/2026).
  registrar('tipos-patrimonio', telaNova('/novo/tipos-patrimonio'));
  // RET - Patrimônios: lista, ficha, etiqueta e baixa na tela nova (React); o formulário ainda é o daqui (migração entrega 4, parte 2, 09/12/2026).
  registrar('patrimonio', telaNova('/novo/patrimonios'));
  function abrir(nome, ...args) {
    const t = telas[nome];
    if (t) return t(...args);
    console.warn('Produção: tela não encontrada', nome);
  }

  window.CicluzProducao = {
    cards: () => CARDS.map(([id, t, d]) => [t, d, 'producao:' + id]),
    relatorioCards: () => RELATORIOS.map(([id, t, d]) => [t, d, 'producao:' + id]),
    cadastroCards: () => CADASTROS.map(([id, t, d]) => [t, d, 'producao:' + id]),
    icone, abrir, registrar, voltarProducao, voltarCadastros, voltarRelatorios,
    COR, COR_RET, COR_RET_TEXTO,
    CAMINHO: 'Saídas · Mercadorias / Lançamentos Produção / ',
    CAMINHO_CAD: 'Saídas · Mercadorias / Cadastros Geral Produção / ',
    CAMINHO_REL: 'Saídas · Mercadorias / Relatórios / ',
  };
})();
