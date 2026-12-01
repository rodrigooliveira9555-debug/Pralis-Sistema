/*
 * Caixa — dados FICTÍCIOS da casca (sementes) e a LEITURA dos cadastros reais que ela usa (computadores e máquinas das operadoras, só leitura).
 * O estado vivo mora em modulo.js (CicluzCaixa.estado).
 * Dinheiro sempre em CENTAVOS. Cada função devolve uma cópia nova, para "Recomeçar a demonstração" zerar tudo.
 */
(function () {
  'use strict';

  /* ---------- Cadastros reais (só leitura; o cadastro é feito nas telas de Cadastros Geral) ---------- */

  function hierarquia() {
    try { if (typeof financialGroups !== 'undefined' && financialGroups) return financialGroups; } catch (e) { /* fora do escopo */ }
    try { return JSON.parse(localStorage.getItem('cicluz-financial-hierarchy-v1') || 'null') || {}; } catch (e) { return {}; }
  }
  /**
   * Os PDVs pelo NOME REAL da máquina no CREARE (dispositivo.DESCRICAO): os computadores ATIVOS de "VND - Computadores" (Entradas › Cadastros Geral)
   * cujo nome termina em CXPDV-n, em ordem do número (a mesma regra das abas de Vendas dos PDVs). Fonte única: não há lista própria do Caixa.
   */
  function pdvs() {
    const nomes = [];
    (hierarquia().computadores || []).forEach((g) => (g.children || []).forEach((c) => { if (c.active !== false && /CXPDV-?\d+$/i.test(String(c.name).trim())) nomes.push(String(c.name).trim()); }));
    return nomes.sort((a, b) => parseInt(/(\d+)$/.exec(a)[1], 10) - parseInt(/(\d+)$/.exec(b)[1], 10));
  }
  /**
   * Os grupos de vendas ATIVOS e os subgrupos ATIVOS de cada um ("VND - Grupos de Vendas", Entradas › Cadastros Geral): só leitura.
   * O subgrupo guarda o computador (vínculo por id, de VND - Computadores).
   */
  /**
   * A conta de POSTO da sessão (PDV × turno, P-66 permissão por caixa): { pdv: 1, turno: 'M' } ou null para quem não é conta de posto. O servidor entrega o posto no perfil
   * (manha/tarde); aqui vira a letra do subgrupo. Esconder na tela não é barreira: a API é que recusa (aplicada:false no catálogo, doc 15); isto só mostra a cada conta o que é dela.
   */
  function postoDaSessao() {
    try {
      const x = window.CicluzSessao && window.CicluzSessao.posto; // administrador nunca é posto (cicluz-sessao.js)
      if (!x || !x.pdv || !x.turno) return null;
      return { pdv: Number(x.pdv), turno: x.turno === 'tarde' ? 'T' : 'M' };
    } catch (e) { return null; }
  }
  /** O subgrupo (1M, 2T…) é do posto da sessão? Quem não é conta de posto vê todos. */
  const subgrupoPermitido = (s) => {
    const x = postoDaSessao();
    if (!x) return true;
    const p = window.CicluzCaixaAberturaRegras && window.CicluzCaixaAberturaRegras.postoDoSubgrupo(s.name);
    return Boolean(p) && p.numero === x.pdv && p.letra === x.turno;
  };
  function gruposDeVendas() {
    const soDoPosto = Boolean(postoDaSessao());
    return (hierarquia().vendas || []).filter((g) => g && g.active !== false).map((g) => ({
      id: g.id, nome: String(g.name || '').trim(),
      subgrupos: (g.children || []).filter((s) => s && s.active !== false && subgrupoPermitido(s)).map((s) => ({ id: s.id, nome: String(s.name || '').trim(), computerId: s.computerId || '', patrimonioId: s.patrimonioId || '', horarioId: s.horarioId || '', aCegas: s.aCegas !== false })),
    })).filter((g) => !soDoPosto || g.subgrupos.length);
  }
  /** O nome do computador cadastrado em VND - Computadores pelo id (vínculo por id); vazio se não achar. */
  function nomeDoComputador(id) {
    if (!id) return '';
    for (const g of hierarquia().computadores || []) { const c = (g.children || []).find((x) => x.id === id); if (c) return String(c.name || '').trim(); }
    return '';
  }
  /** O nome da máquina do posto (P-64 E2): o do bem do Patrimônio ligado ao subgrupo; sem bem, o computador antigo de VND - Computadores. */
  function nomeDoEquipamento(sub) {
    const SV = window.CicluzProducaoServico; const doBem = sub && sub.patrimonioId && SV ? SV.nomeDaMaquina(sub.patrimonioId) : '';
    return doBem || nomeDoComputador(sub && sub.computerId);
  }
  /** O usuário que entrou no sistema (o mesmo que o Ponto usa); vazio se a sessão não está à mão. */
  function usuarioLogado() {
    try { return String(((JSON.parse(sessionStorage.getItem('cicluz-sync-aba') || 'null') || {}).perfil || {}).nome || '').trim(); } catch (e) { return ''; }
  }
  /** A conta que entrou no sistema, por id: { id (usuarioId), colaboradorId (se a conta tem colaborador ligado), nome }. Ids vazios se a sessão não está à mão. */
  function usuarioSessao() {
    try { const p = (JSON.parse(sessionStorage.getItem('cicluz-sync-aba') || 'null') || {}).perfil || {}; return { id: String(p.usuarioId || ''), colaboradorId: String(p.colaboradorId || ''), nome: String(p.nome || '').trim() }; } catch (e) { return { id: '', colaboradorId: '', nome: '' }; }
  }
  /**
   * O horário PRÓPRIO do subgrupo, se ele tem um de VND - Horário de Funcionamento ligado e ele vale hoje: { nome, faixa: { abre, fecha } }; senão null e vale Horários Empresa
   * (P-66, Washington, 30/11/2026). Vínculo por id (horarioId do subgrupo).
   */
  /** O feriado cadastrado em Configurações › Empresa › Feriados para HOJE ({ id, date, name }) ou null. */
  function feriadoDeHoje() {
    try { const FE = window.CicluzFeriados; const F = window.CicluzFeriadosDominio; return FE && F ? FE.feriadoEm(F.isoDe(new Date())) : null; } catch (e) { return null; }
  }
  function horarioDoSubgrupo(sub) {
    try {
      const id = sub && sub.horarioId;
      const HF = window.CicluzHorarioFuncionamento;
      if (!id || !HF) return null;
      const h = HF.itens().find((x) => x.id === id);
      const faixa = h && window.CicluzCaixaAberturaRegras.faixaDoHorario(h, new Date(), Boolean(feriadoDeHoje()));
      return faixa ? { nome: h.nome, faixa } : null;
    } catch (e) { return null; }
  }
  /** O quadro de Configurações › Empresa › Horários Empresa (dias × turnos), como está guardado; null se ainda não há. */
  function horariosEmpresa() {
    try { const d = (window.CicluzComprasDados && window.CicluzComprasDados.dados) || {}; return d.horariosEmpresa || null; } catch (e) { return null; }
  }
  /** Nome do PDV de número n para os dados FICTÍCIOS de demonstração (o cadastro nasce com TNP-PC-CXPDV-1 a 4; o padrão só vale se alguém os apagar). */
  const nomePdv = (n) => pdvs()[n - 1] || 'TNP-PC-CXPDV-' + n;
  /**
   * As máquinas de cartão cadastradas nas operadoras ("VND - Tipos de Operadoras Cartões" › etapa Cadastro das máquinas): só as ativas, de operadora ativa.
   * O id junta a operadora e a máquina (vínculo por id, nunca por nome); o rótulo é o que aparece na tela.
   */
  function maquininhas() {
    const lista = [];
    (hierarquia().operadoras || []).filter((o) => o.active !== false).forEach((o) => (o.maquinas || []).filter((m) => m.ativa !== false).forEach((m) => {
      const partes = [o.name, m.apelido, m.modelo && m.modelo !== m.apelido ? m.modelo : '', m.serie ? 'série ' + m.serie : ''].filter(Boolean);
      lista.push({ id: o.id + '/' + m.id, operadora: o.name, rotulo: partes.join(' · ') });
    }));
    return lista;
  }

  /** Contas/locais. As 8 contas de posto são PDV 1–4 × Manhã/Tarde (Caixa 1M … 4T). */
  const contas = () => [
    { id: 'cofre', nome: 'Cofre Principal', tipo: 'cofre', inicial: 10000000 },
    { id: 'troco', nome: 'Cofre Troco', tipo: 'cofre', inicial: 500000 },
    ...[1, 2, 3, 4].flatMap((n) => [['M', 'Manhã'], ['T', 'Tarde']].map(([s, turno]) => ({ id: 'cx-' + n + s.toLowerCase(), nome: 'Caixa ' + n + s, tipo: 'caixa', pdv: nomePdv(n), turno, inicial: 0 }))),
  ];

  /** O malote 001 (TNP-PC-CXPDV-1 · Manhã) já está pronto desde o início da demonstração. */
  const transferencias = () => [
    { id: 'tr-001', data: new Date().toLocaleDateString('pt-BR'), tipo: 'malote', origem: 'cofre', destino: 'cx-1m', valor: 35000, especie: 30000, moedas: 5000, valorRecebido: null, lacre: '001', lacreFechamento: 'FCH-001', bolsas: ['SNG-014', 'SNG-015'],
      situacao: 'pendente', caixaId: null, criadoPor: 'Carla (Tesoureiro)', criadoEm: '07:30', observacao: '' },
    // Retornos finais dos caixas de ontem, ainda esperando a conferência da Tesouraria.
    { id: 'tr-090', data: '04/11/2026', tipo: 'retorno_final', origem: 'cx-2t', destino: 'cofre', valor: 41200, especie: 41200, moedas: 0, valorRecebido: null, lacre: 'FCH-090', situacao: 'pendente', caixaId: 'cx-90', criadoPor: 'Bruna Costa', criadoEm: '21:58', observacao: '' },
    { id: 'tr-091', data: '04/11/2026', tipo: 'retorno_final', origem: 'cx-3m', destino: 'cofre', valor: 38400, especie: 38400, moedas: 0, valorRecebido: null, lacre: 'FCH-091', situacao: 'pendente', caixaId: 'cx-91', criadoPor: 'Carlos Henrique', criadoEm: '13:55', observacao: '' },
    { id: 'tr-092', data: '03/11/2026', tipo: 'retorno_final', origem: 'cx-1t', destino: 'cofre', valor: 35300, especie: 35300, moedas: 0, valorRecebido: 35300, lacre: 'FCH-088', situacao: 'recebida', caixaId: 'cx-92', criadoPor: 'Ana Paula', criadoEm: '22:01', observacao: '' },
  ];

  /** Lacres: abertura, fechamento (reservado) e bolsas de sangria. O estado de cada um é gravado aqui. */
  const lacres = () => [
    { numero: '001', tipo: 'abertura', transferenciaId: 'tr-001', situacao: 'disponivel' },
    { numero: 'FCH-001', tipo: 'fechamento', transferenciaId: 'tr-001', situacao: 'reservado' },
    { numero: 'SNG-014', tipo: 'sangria', transferenciaId: 'tr-001', situacao: 'disponivel' },
    { numero: 'SNG-015', tipo: 'sangria', transferenciaId: 'tr-001', situacao: 'disponivel' },
    { numero: 'FCH-090', tipo: 'fechamento', transferenciaId: 'tr-090', situacao: 'usado' },
    { numero: 'FCH-091', tipo: 'fechamento', transferenciaId: 'tr-091', situacao: 'usado' },
    { numero: 'FCH-088', tipo: 'fechamento', transferenciaId: 'tr-092', situacao: 'usado' },
  ];

  /** Fecha o saldo das contas dos caixas de ontem (vendas e quebra já lançadas), para ficarem em zero depois do retorno. */
  const lancamentos = () => [
    { contaId: 'cx-2t', tipo: 'fechamento', valor: 41200, ref: 'cx-90' },
    { contaId: 'cx-3m', tipo: 'fechamento', valor: 38400, ref: 'cx-91' },
    { contaId: 'cx-1t', tipo: 'fechamento', valor: 35300, ref: 'cx-92' },
  ];

  /** Caixas de "ontem" já fechados (Conferência/Histórico). `retornoId` aponta para a transferência do retorno final. */
  const fechamentos = () => [
    { id: 'cx-90', data: '04/11/2026', pdv: nomePdv(2), turno: 'Tarde', contaId: 'cx-2t', operador: 'Bruna Costa', supervisor: 'Patrícia Souza', abertura: '14:00', fechamento: '21:58', fechadoPor: 'Bruna Costa',
      entradas: 612350, transfEntrada: 35000, transfSaida: 0, esperado: 41200, contado: 41200, diferenca: 0, lacreFechamento: 'FCH-090', lacreReservado: 'FCH-090', observacao: '',
      retornoId: 'tr-090', conferencias: [], anexos: { folha: 1, creare: 1, comprovantes: 1 },
      contagem: { especie: 41000, moedas: 200, total: 41200, correcoes: [] }, pdvForma: { 'Crédito': 210000, 'Débito': 135050, Dinheiro: 180100, Pix: 65000, Voucher: 22200 },
      folha: { campos: { trocoInicial: '350,00', saldoInicial: '0,00', clientes: '412', credito: '2.100,00', debito: '1.350,50', dinheiro: '1.801,00', pix: '650,00', voucher: '222,00', total: '6.123,50', despesas: '0,00', sangria: '0,00', saldoFinal: '412,00' }, correcao: '' },
      maquininha: { credito: '2.100,00', debito: '1.350,50', pix: '650,00', voucher: '222,00' }, paradas: [], canceladas: 0, },
    { id: 'cx-91', data: '04/11/2026', pdv: nomePdv(3), turno: 'Manhã', contaId: 'cx-3m', operador: 'Carlos Henrique', supervisor: 'Marcos Lima', abertura: '06:00', fechamento: '13:55', fechadoPor: 'Carlos Henrique',
      entradas: 488900, transfEntrada: 35000, transfSaida: 0, esperado: 38900, contado: 38400, diferenca: -500, lacreFechamento: 'FCH-091', lacreReservado: 'FCH-091', observacao: 'Faltou uma nota de R$ 5,00 no troco do início da manhã.',
      retornoId: 'tr-091', conferencias: [], anexos: { folha: 1, creare: 1, comprovantes: 1 },
      contagem: { especie: 38000, moedas: 400, total: 38400, correcoes: [] }, pdvForma: { 'Crédito': 150000, 'Débito': 120000, Dinheiro: 130900, Pix: 60000, Voucher: 28000 },
      folha: { campos: { trocoInicial: '350,00', saldoInicial: '0,00', clientes: '377', credito: '1.500,00', debito: '1.200,00', dinheiro: '1.304,00', pix: '600,00', voucher: '280,00', total: '4.884,00', despesas: '0,00', sangria: '0,00', saldoFinal: '389,00' }, correcao: '' },
      maquininha: { credito: '1.500,00', debito: '1.200,00', pix: '600,00', voucher: '280,00' }, canceladas: 1,
      paradas: [{ desde: '09:10', ate: '09:42', motivos: ['Falta de energia na loja'], outro: '' }], },
    { id: 'cx-92', data: '03/11/2026', pdv: nomePdv(1), turno: 'Tarde', contaId: 'cx-1t', operador: 'Ana Paula', supervisor: 'Marcos Lima', abertura: '14:02', fechamento: '22:01', fechadoPor: 'Ana Paula',
      entradas: 530120, transfEntrada: 35000, transfSaida: 20000, esperado: 35000, contado: 35300, diferenca: 300, lacreFechamento: 'FCH-088', lacreReservado: 'FCH-088', observacao: 'Sobra de R$ 3,00: cliente deixou o troco.',
      retornoId: 'tr-092', conferencias: [{ resultado: 'conferido', observacao: '', por: 'Carla (Tesoureiro)', em: '04/11 08:10' }], anexos: { folha: 1, creare: 1, comprovantes: 1 },
      contagem: { especie: 35000, moedas: 300, total: 35300, correcoes: [] }, pdvForma: { 'Crédito': 160000, 'Débito': 100000, Dinheiro: 150120, Pix: 90000, Voucher: 30000 },
      folha: { campos: { trocoInicial: '350,00', saldoInicial: '0,00', clientes: '441', credito: '1.600,00', debito: '1.000,00', dinheiro: '1.501,20', pix: '900,00', voucher: '300,00', total: '5.301,20', despesas: '0,00', sangria: '200,00', saldoFinal: '353,00' }, correcao: '' },
      maquininha: { credito: '1.600,00', debito: '1.000,00', pix: '900,00', voucher: '300,00' }, paradas: [], canceladas: 0, },
  ];

  /** Caixas abertos de OUTROS PDVs (só para o monitor da Gerência ter o que mostrar). */
  const caixasFicticios = () => [
    { id: 'ab-2', pdv: nomePdv(2), turno: 'Manhã', contaId: 'cx-2m', operador: 'Bruna Costa', abertura: '06:02', entradas: 214300, transfEntrada: 35000, transfSaida: 0, saldo: 93000, situacao: 'aberto', ficticio: true },
    { id: 'ab-3', pdv: nomePdv(3), turno: 'Manhã', contaId: 'cx-3m', operador: 'Carlos Henrique', abertura: '06:00', entradas: 188700, transfEntrada: 35000, transfSaida: 20000, saldo: 73000, situacao: 'aberto', ficticio: true },
  ];

  // [minuto depois da abertura, forma (ou formas [[forma, centavos]]), itens [[produto, qtd, unitário]]]
  const vendas = [
    [6, 'Dinheiro', [['Pão francês', 10, 80], ['Café coado', 1, 450]]],
    [14, 'Pix', [['Bolo de cenoura (fatia)', 2, 750], ['Suco de laranja', 1, 800]]],
    [22, 'Débito', [['Pão de queijo', 6, 350]]],
    [31, 'Crédito', [['Pão francês', 20, 80], ['Leite 1 L', 2, 620], ['Manteiga 200 g', 1, 1290]]],
    [40, 'Dinheiro', [['Coxinha', 2, 650]]],
    [47, 'Voucher', [['Marmitex', 1, 2490]]],
    [55, [['Dinheiro', 2000], ['Pix', 1090]], [['Torta de frango', 1, 1890], ['Refrigerante lata', 2, 600]]],
    [63, 'Pix', [['Pão de forma', 1, 1190], ['Café coado', 2, 450]]],
    [71, 'Crédito', [['Bolo inteiro', 1, 4800]]],
    [80, 'Dinheiro', [['Pão francês', 5, 80], ['Água 500 ml', 1, 400]]],
    [92, 'Débito', [['Sonho', 3, 550]]],
    [105, 'Dinheiro', [['Café coado', 3, 450], ['Pão na chapa', 2, 500]]],
  ];
  // Vendas do PDV feitas ANTES da abertura do caixa no sistema (R-224): sem caixa até o operador ajustar o início das vendas.
  // [minutos antes da abertura (negativo), forma, itens]. Ficam todas dentro do recuo máximo de 60 min.
  /**
   * Comandas FICTÍCIAS dos caixas (P-66, item 4.5): { numero, pdv, inicio, fim } em minutos desde a abertura do caixa; inicio = primeiro produto lançado,
   * fim = pagamento (null = ainda aberta). "Agora" da demonstração = COMANDAS_AGORA. As do caixa aberto vêm com o PDV dele; as outras, de dois outros PDVs
   * (o Caixa 1 vê os alertas de todos). Dado real das comandas: painel das Comandas CREARE, hoje só do administrador (Marco, 25/11/2026), sem ligação comanda → caixa.
   */
  const COMANDAS_AGORA = 120;
  function comandas(pdvAtual) {
    const todos = pdvs();
    const outros = todos.filter((p) => p !== pdvAtual);
    const outro = (i) => outros[i] || nomePdv(i + 2);
    const de = (pdv, linhas) => linhas.map(([numero, inicio, fim]) => ({ numero, pdv, inicio, fim }));
    return [
      ...de(pdvAtual, [[201, 5, 14], [202, 20, 27], [203, 31, 55], [204, 60, 68], [205, 70, 76], [206, 88, null], [207, 112, null]]),
      ...de(outro(0), [[301, 10, 22], [302, 40, 49], [303, 95, null]]),
      ...de(outro(1), [[401, 15, 21], [402, 50, 80]]),
    ];
  }

  const vendasSemCaixa = [
    [-50, 'Dinheiro', [['Pão francês', 12, 80], ['Café coado', 1, 450]]],
    [-35, 'Pix', [['Pão de queijo', 4, 350]]],
    [-20, 'Dinheiro', [['Coxinha', 3, 650], ['Suco de laranja', 1, 800]]],
  ];
  const canceladas = [
    { min: 35, id: 'CRE-000231', forma: 'Dinheiro', autorizadoPor: 'Marcos Lima', motivo: 'Cliente desistiu', justificativa: 'Cliente saiu sem pagar a venda no balcão.', itens: [['Coxinha', 4, 650]] },
    { min: 88, id: 'CRE-000236', forma: 'Pix', autorizadoPor: 'Patrícia Souza', motivo: 'Produto lançado errado', justificativa: 'Lançado pão de forma em vez de pão integral.', itens: [['Pão de forma', 1, 1190]] },
  ];

  window.CicluzCaixaDados = { pdvs, nomePdv, maquininhas, gruposDeVendas, nomeDoComputador, nomeDoEquipamento, horarioDoSubgrupo, feriadoDeHoje, usuarioLogado, usuarioSessao, postoDaSessao, horariosEmpresa, comandas, COMANDAS_AGORA, contas, transferencias, lacres, lancamentos, fechamentos, caixasFicticios, vendas, vendasSemCaixa, canceladas };
})();
