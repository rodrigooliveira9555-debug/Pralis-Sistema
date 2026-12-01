/*
 * Caixa — entrada do módulo no menu do S2 (casca: só tela, dados fictícios, nada gravado).
 * Entradas · Vendas / Faturamento → Lançamentos traz os cartões abaixo. Fluxo e regras vêm do Caixa do
 * sistema principal (web-vue/components/caixa); o visual é o das telas internas do S2.
 * Cada tela se registra com CicluzCaixa.registrar(nome, abrir).
 *
 * ESTADO ÚNICO da casca (CicluzCaixa.estado): tudo em memória e em centavos; recarregar zera. As telas leem e
 * gravam SÓ aqui (nenhuma guarda estado próprio), por isso uma ação numa tela aparece nas outras:
 *   contas ← transferencias (pendente/recebida) + lancamentos → saldo de cada conta/local
 *   lacres (abertura · fechamento · bolsa de sangria) ligados à transferência que os trouxe
 *   caixa vivo (abertura, turno, status, fechamento) · fechamentos (caixas já fechados) · mensagens · notificacoes
 * As sementes fictícias ficam em dados.js; os valores derivados (saldo, resumo) nunca são gravados.
 */
(function () {
  'use strict';
  const U = window.CicluzComprasUI;
  const D = window.CicluzCaixaDados;
  const COR = '#eab308';
  const COR_TEXTO = '#785600';
  const ICONE = '<path d="' + telaIcone.computador + '"/>';
  const reinicios = [];

  // Adaptação da casca: no principal a criação do malote fica em Transferências e a Conferência/Histórico
  // em telas próprias; aqui o Caixa mora em Entradas → Lançamentos e a Tesouraria em Transferências → Lançamentos.
  // [grupo, id, título, subtítulo]. Grupo "caixa" = Entradas → Lançamentos; "relatorios" = Entradas → Relatórios;
  // "tesouraria" = Transferências → Lançamentos.
  const CARDS = [
    ['caixa', 'gerencia', 'VND - Gerência de Caixas', 'Monitor, recebimento e mensagens'],
    ['relatorios', 'fechamentos', 'VND - Fechamentos de Caixa', 'Fila, histórico, dossiê e conferência'],
    ['tesouraria', 'tesouraria', 'CNT - Tesouraria', 'Transferências, lacres, conferência e saldo das contas'],
  ];
  const voltar = () => menuBack(0, 'Lançamentos')();
  // Abertura, Turno e Fechamento são etapas do grupo de vendas (Criar / Lançar): o Voltar delas traz de volta para a tela do grupo.
  const voltarVendas = () => window.CicluzCaixa.abrir('vendas');

  /* ---------- Formatação (dinheiro sempre em centavos) ---------- */

  const moeda = (c) => (c / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  /** "1.234,56" → 123456; vazio ou inválido → null. */
  function centavos(texto) {
    const limpo = String(texto || '').replace(/[R$\s.]/g, '').replace(',', '.');
    if (!limpo || !/^\d+(\.\d{1,2})?$/.test(limpo)) return null;
    return Math.round(Number(limpo) * 100);
  }
  /** A hora de agora em HH:MM:SS, como o relatório da API de vendas (P-66, Washington, 30/11/2026): vale para toda hora que o Caixa grava ou mostra (abertura, corte das vendas, contagem, parada do PDV…). */
  const hora = () => new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
  function somarMin(hhmm, minutos) { // as vendas fictícias do turno ficam depois da abertura
    const [h, m] = hhmm.split(':').map(Number);
    const t = (((h * 60 + m + minutos) % 1440) + 1440) % 1440; // minutos negativos: vendas antes da abertura
    return String(Math.floor(t / 60)).padStart(2, '0') + ':' + String(t % 60).padStart(2, '0');
  }
  const totalItens = (itens) => itens.reduce((s, [, q, u]) => s + q * u, 0);

  /* ---------- Perfis ("Ver como") e permissões ---------- */

  const PERFIS = [['operador', 'Operador'], ['gerente', 'Gerente'], ['tesoureiro', 'Tesoureiro'], ['financeiro', 'Financeiro']];
  // Padrão de referência do principal (Caixa-Brain/07). Quem confere o fechamento (tesoureiro × financeiro) é pergunta em aberto.
  const PODE = {
    operar: ['operador', 'gerente'], verSaldo: ['gerente'], historico: ['gerente'], conferir: ['tesoureiro'], fechamentos: ['tesoureiro', 'financeiro', 'gerente'], // ver a tela; só a Tesouraria decide
    tesouraria: ['tesoureiro', 'financeiro', 'gerente'], // ver e criar transferências, conferir recebimentos (transferencias_conferir)
    ajustarSaldo: ['tesoureiro'], // doc 72: só Tesouraria (e administrador)
    envioSemLacre: ['gerente'], mensagens: ['gerente'],
  };
  const pode = (acao) => PODE[acao].includes(estado.perfil);
  /** Os três tipos de saída lançados no turno: [chave, nome]. */
  const TIPOS_SAIDA = [['despesa', 'Despesa'], ['mercadoria', 'Mercadoria'], ['retirada', 'Retirada']];

  /* ---------- Estado único ---------- */

  const base = () => ({
    perfil: 'operador', status: 'fechado', abertura: null, turno: null, fechamento: null,
    contas: D.contas(), transferencias: D.transferencias(), lacres: D.lacres(), lancamentos: D.lancamentos(),
    fechamentos: D.fechamentos(), caixasFicticios: D.caixasFicticios(), mensagens: [], notificacoes: [], quebras: [], despesasColaborador: [], alertasComandas: [],
  });
  const estado = base();

  const conta = (id) => estado.contas.find((c) => c.id === id);
  const transferencia = (id) => estado.transferencias.find((t) => t.id === id) || null;
  const contaDoPosto = (pdv, turno) => estado.contas.find((c) => c.tipo === 'caixa' && c.pdv === pdv && c.turno === turno);
  const vivo = () => estado.status === 'aberto' || estado.status === 'em_fechamento';
  const proximoId = (prefixo, lista) => prefixo + '-' + String(lista.length + 1).padStart(3, '0');

  /** Vendas em dinheiro do caixa vivo: entram no saldo da conta do posto enquanto o caixa está aberto. */
  const vendasDinheiro = () => (!estado.turno ? 0 : estado.turno.vendas.reduce((s, v) => s + v.formas.filter((f) => f[0] === 'Dinheiro').reduce((x, f) => x + f[1], 0), 0));

  /** Despesas, mercadorias e retiradas pagas com o DINHEIRO DO CAIXA neste turno (P-66): saem do saldo na hora. Pagas por outra forma não descontam. */
  const saidasDinheiro = () => (!estado.turno ? 0 : estado.turno.saidas.filter((s) => s.forma === 'dinheiro' && !s.cancelada).reduce((x, s) => x + s.valor, 0)); // lançamento cancelado não conta

  /** Saldo da conta/local = inicial + entradas recebidas − saídas (pendente, recebida, divergente) + lançamentos. Nunca é gravado. */
  function saldoConta(id) {
    let s = conta(id).inicial;
    estado.transferencias.forEach((t) => {
      if (t.destino === id && (t.situacao === 'recebida' || t.situacao === 'divergente')) s += t.valorRecebido == null ? t.valor : t.valorRecebido;
      if (t.origem === id && ['pendente', 'recebida', 'divergente'].includes(t.situacao)) s -= t.valor;
    });
    estado.lancamentos.forEach((l) => { if (l.contaId === id) s += l.valor; });
    if (vivo() && estado.abertura && estado.abertura.contaId === id) s += vendasDinheiro() - saidasDinheiro();
    return s;
  }

  /** Malotes como a Tesouraria e a Abertura os veem (derivado das transferências do tipo malote). */
  function malotes() {
    return estado.transferencias.filter((t) => t.tipo === 'malote').map((t) => {
      const c = conta(t.destino);
      return { id: t.id, lacre: t.lacre, pdv: c.pdv, turno: c.turno, destino: c.nome, origem: conta(t.origem).nome, especie: t.especie, moedas: t.moedas, valor: t.valor,
        lacresRetorno: t.bolsas.slice(), lacreFechamento: t.lacreFechamento, criadoPor: t.criadoPor, criadoEm: t.criadoEm,
        situacao: t.situacao === 'pendente' ? 'disponivel' : t.situacao === 'recebida' ? 'usado' : 'cancelado', caixa: t.caixaRotulo || '' };
    });
  }
  const malotePorLacre = (n) => malotes().find((m) => m.lacre.toLowerCase() === String(n).trim().toLowerCase()) || null;
  const lacreExiste = (n) => estado.lacres.some((l) => l.numero.toLowerCase() === String(n).trim().toLowerCase());
  const lacre = (n) => estado.lacres.find((l) => l.numero === n) || null;

  /* ---------- Tesouraria: malote com lacre e envio sem lacre ---------- */

  function criarMalote({ destino, especie, moedas, lacre: abertura, lacreFechamento, bolsas, criadoPor }) {
    const id = proximoId('tr', estado.transferencias);
    estado.transferencias.push({ id, tipo: 'malote', origem: 'cofre', destino, valor: especie + moedas, especie, moedas, valorRecebido: null, lacre: abertura, lacreFechamento, bolsas: bolsas.slice(),
      situacao: 'pendente', caixaId: null, criadoPor, criadoEm: hora(), observacao: '' });
    estado.lacres.push({ numero: abertura, tipo: 'abertura', transferenciaId: id, situacao: 'disponivel' }, { numero: lacreFechamento, tipo: 'fechamento', transferenciaId: id, situacao: 'reservado' },
      ...bolsas.map((b) => ({ numero: b, tipo: 'sangria', transferenciaId: id, situacao: 'disponivel' })));
    return id;
  }
  /** Envio sem lacre (R-231): só com caixa aberto naquela conta; o operador confirma. Devolve erro (string) ou null. */
  function criarSemLacre({ origem = 'cofre', destino, especie, moedas, observacao, criadoPor }) {
    if (estado.status !== 'aberto' || !estado.abertura || estado.abertura.contaId !== destino) return 'O ' + conta(destino).nome + ' não tem caixa aberto. Sem caixa aberto o dinheiro vai pelo malote com lacre.';
    estado.transferencias.push({ id: proximoId('tr', estado.transferencias), tipo: 'sem_lacre', origem, destino, valor: especie + moedas, especie, moedas, valorRecebido: null, lacre: '',
      situacao: 'pendente', caixaId: estado.abertura.caixaId, criadoPor, criadoEm: hora(), observacao: observacao || '' });
    return null;
  }

  /* ---------- Caixa vivo: abertura, sangria, recebimentos, fechamento ---------- */

  const pendentesSemLacre = () => (!vivo() || !estado.abertura ? [] : estado.transferencias.filter((t) => t.tipo === 'sem_lacre' && t.situacao === 'pendente' && t.destino === estado.abertura.contaId));
  const sangriasDoCaixa = () => (!estado.abertura ? [] : estado.transferencias.filter((t) => t.tipo === 'sangria' && t.caixaId === estado.abertura.caixaId && t.situacao !== 'cancelada'));
  /** Bolsas de sangria ainda livres do malote com que este caixa abriu. */
  const bolsasLivres = () => (!estado.abertura ? [] : estado.lacres.filter((l) => l.tipo === 'sangria' && l.transferenciaId === estado.abertura.maloteId && l.situacao === 'disponivel').map((l) => l.numero));

  const novaVenda = (id, hora, forma, itens) => {
    const valor = totalItens(itens);
    return { id, hora, valor, itens, formas: Array.isArray(forma) ? forma : [[forma, valor]], descricao: itens.map(([p, q]) => q + '× ' + p).join(', ') };
  };
  /**
   * Vendas do turno (P-66 item 1): as do caixa e, desde o INÍCIO DAS VENDAS (a primeira venda do PDV, lida na Abertura), as do PDV que estavam sem caixa (entram sozinhas, sem
   * ajuste manual); o que ficou antes do início segue sem caixa. Na demonstração a primeira venda sem caixa cai exatamente no início lido.
   */
  const vendasDoTurno = (abertura) => {
    const Rp = window.CicluzCaixaPrimeiraVendaRegras;
    const inicio = Rp.min(abertura.abertoEm); // a abertura É o início das vendas (primeira venda do PDV, ou a hora atual sem venda)
    const ancora = Rp.hhmm(inicio - D.vendasSemCaixa[0][0]); // demonstração: a primeira venda fictícia sem caixa cai exatamente na abertura
    const doCaixa = D.vendas.map(([min, forma, itens], i) => novaVenda('V-' + (101 + i), somarMin(abertura.abertoEm, min), forma, itens));
    const sem = D.vendasSemCaixa.map(([min, forma, itens], i) => novaVenda('P-' + (901 + i), somarMin(ancora, min), forma, itens));
    const porHora = (x, y) => Rp.min(x.hora) - Rp.min(y.hora);
    return { vendas: [...doCaixa, ...sem.filter((v) => Rp.min(v.hora) >= inicio)].sort(porHora), semCaixa: sem.filter((v) => Rp.min(v.hora) < inicio) };
  };
  const novoTurno = (abertura) => ({
    pdvLigado: true, parada: null, paradas: [],
    ...vendasDoTurno(abertura),
    saidas: [], // despesas, mercadorias e retiradas lançadas neste turno (P-66; só telas, em memória)
    comandas: D.comandas(abertura.pdv), // fictícias (P-66, item 4.5): as do caixa e as de outros PDVs, para o Caixa 1
    canceladas: D.canceladas.map((c) => ({ ...c, hora: somarMin(abertura.abertoEm, c.min), valor: totalItens(c.itens), descricao: c.itens.map(([p, q]) => q + '× ' + p).join(', ') })),
  });

  /** A Abertura confirma: o malote vira "recebida" (pelo CONTADO), o lacre é rompido e o turno nasce. */
  function abrirCaixa(abertura) {
    const m = transferencia(abertura.maloteId);
    const caixaId = proximoId('cx', estado.fechamentos) + '-v';
    estado.abertura = { ...abertura, caixaId }; // início das vendas = a primeira venda do PDV (P-66 item 1); sem ela, a abertura
    m.situacao = 'recebida'; m.valorRecebido = abertura.valorInicial; m.caixaId = caixaId; m.caixaRotulo = abertura.pdv + ' · ' + abertura.turno;
    lacre(m.lacre).situacao = 'usado';
    if (abertura.divergencia) estado.notificacoes.push({ tipo: 'quebra_caixa', titulo: 'Divergência na abertura do caixa - ' + abertura.responsavel, valor: abertura.divergencia, para: 'Tesouraria' });
    estado.turno = novoTurno(abertura);
    estado.status = 'aberto';
    // A Gerência já mandou um reforço sem lacre: chega ao Turno para o operador confirmar ou recusar.
    estado.transferencias.push({ id: proximoId('tr', estado.transferencias), tipo: 'sem_lacre', origem: 'cofre', destino: abertura.contaId, valor: 15000, especie: 10000, moedas: 5000, valorRecebido: null, lacre: '',
      situacao: 'pendente', caixaId, criadoPor: 'Patrícia Souza (Gerente)', criadoEm: abertura.abertoEm, observacao: 'Reforço de troco para o movimento.' });
    // Mensagens vigentes da Gerência para a empresa ou para este PDV chegam a quem abre (nunca bloqueiam a abertura).
    estado.mensagens.forEach((m2) => {
      const vigente = !m2.encerrada && (!m2.validade || new Date(m2.validade).getTime() > Date.now());
      const alcanca = m2.alvoTipo === 'empresa' || (m2.alvoTipo === 'pdvs' && m2.pdvs.includes(abertura.pdv));
      if (vigente && alcanca && !m2.entregas.some((x) => x.pdv === abertura.pdv)) m2.entregas.push({ operador: abertura.responsavel, pdv: abertura.pdv, situacao: 'entregue' });
    });
  }

  /** Sangria = transferência do caixa ao Cofre: sai do caixa na hora, entra no Cofre quando a Tesouraria confirmar. */
  function registrarSangria({ valor, especie, moedas, lacre: bolsa, obs, responsavel }) {
    const a = estado.abertura;
    estado.transferencias.push({ id: proximoId('tr', estado.transferencias), tipo: 'sangria', origem: a.contaId, destino: 'cofre', valor, especie, moedas, valorRecebido: null, lacre: bolsa,
      situacao: 'pendente', caixaId: a.caixaId, criadoPor: responsavel, criadoEm: hora(), observacao: obs || '' });
    lacre(bolsa).situacao = 'usada_aguardando_conferencia';
  }
  /**
   * Despesa, mercadoria ou retirada do turno (P-66, só as telas: o banco ainda não está estruturado e nada vai para Lançamentos). Só vale com o caixa aberto (depois de encerrar
   * as vendas fica bloqueado, como a sangria). Paga com dinheiro do caixa, desconta do saldo e não passa do disponível (o operador recebe a recusa sem o número, contagem cega).
   * Correção e cancelamento: só o ADMINISTRADOR, ciente de que o lançamento foi errado (Washington, 30/11/2026); ver corrigirSaida e cancelarSaida. Devolve a mensagem de erro ou null.
   */
  function registrarSaida({ tipo, valor, descricao, forma }) {
    if (estado.status !== 'aberto' || !estado.turno) return 'O caixa não está aberto: não dá para lançar agora.';
    if (!TIPOS_SAIDA.some(([k]) => k === tipo)) return 'Escolha o tipo do lançamento.';
    if (!valor || valor <= 0) return 'Informe o valor, maior que zero.';
    const d = String(descricao || '').trim();
    if (d.length < 3 || d.length > 120) return 'Descreva o lançamento (de 3 a 120 letras).';
    if (forma !== 'dinheiro' && forma !== 'outra') return 'Escolha com o que foi pago.';
    if (forma === 'dinheiro' && valor > resumo().saldoLivre) return 'Valor acima do disponível no caixa.';
    estado.turno.saidas.push({ id: proximoId('sd', estado.turno.saidas), tipo, valor, descricao: d, forma, hora: hora(), por: estado.abertura.responsavel });
    return null;
  }
  /** A conta que entrou é de administrador? Só ela corrige ou cancela lançamento do turno (a Gerência e o operador não). */
  function ehAdministrador() {
    try { return ((window.CicluzSessao || {}).perfil || {}).papel === 'administrador'; } catch (e) { return false; }
  }
  const quemMexeu = () => (window.CicluzCaixaDados.usuarioLogado() || 'Administrador');
  function saidaCorrigivel(id, ciente) {
    if (!ehAdministrador()) return { erro: 'Só o administrador corrige ou cancela lançamento do turno.' };
    if (estado.status !== 'aberto' || !estado.turno) return { erro: 'O caixa não está aberto: não dá para mexer no lançamento agora.' };
    const s = estado.turno.saidas.find((x) => x.id === id);
    if (!s) return { erro: 'Lançamento não encontrado.' };
    if (s.cancelada) return { erro: 'Este lançamento já foi cancelado.' };
    if (ciente !== true) return { erro: 'Confirme que o lançamento foi lançado errado.' };
    return { s };
  }
  /**
   * Corrige um lançamento do turno (P-66, Washington, 30/11/2026): só o administrador, ciente de que o lançamento foi errado. Guarda o que era antes, quem corrigiu e a hora;
   * quem lançou continua sendo o original. Mesmas regras do lançamento novo (valor, descrição, forma, teto do caixa, contando o valor antigo de volta). Devolve a mensagem de erro ou null.
   */
  function corrigirSaida(id, { tipo, valor, descricao, forma, ciente }) {
    const r = saidaCorrigivel(id, ciente);
    if (r.erro) return r.erro;
    const s = r.s;
    if (!TIPOS_SAIDA.some(([k]) => k === tipo)) return 'Escolha o tipo do lançamento.';
    if (!valor || valor <= 0) return 'Informe o valor, maior que zero.';
    const d = String(descricao || '').trim();
    if (d.length < 3 || d.length > 120) return 'Descreva o lançamento (de 3 a 120 letras).';
    if (forma !== 'dinheiro' && forma !== 'outra') return 'Escolha com o que foi pago.';
    const devolvido = s.forma === 'dinheiro' ? s.valor : 0; // o valor antigo volta ao caixa antes de conferir o teto
    if (forma === 'dinheiro' && valor > resumo().saldoLivre + devolvido) return 'Valor acima do disponível no caixa.';
    (s.correcoes = s.correcoes || []).push({ de: { tipo: s.tipo, valor: s.valor, descricao: s.descricao, forma: s.forma }, por: quemMexeu(), em: hora() });
    Object.assign(s, { tipo, valor, descricao: d, forma });
    return null;
  }
  /** Cancela um lançamento do turno (mesmas regras: administrador, ciente do erro). Fica na lista, marcado, e deixa de contar no saldo. Devolve a mensagem de erro ou null. */
  function cancelarSaida(id, ciente) {
    const r = saidaCorrigivel(id, ciente);
    if (r.erro) return r.erro;
    r.s.cancelada = { por: quemMexeu(), em: hora() };
    return null;
  }
  /** Recebimento sem lacre: o operador confirma (entra no saldo) ou diz "Não recebi" (cancela; o dinheiro volta à origem). */
  function resolverRecebimento(id, recebi) {
    const t = transferencia(id);
    t.situacao = recebi ? 'recebida' : 'cancelada';
    if (recebi) t.valorRecebido = t.valor;
  }
  /** Tesouraria confere uma transferência pendente: entra no destino e o lacre dela é dado como conferido/usado. */
  function confirmarTransferencia(id) {
    const t = transferencia(id);
    t.situacao = 'recebida'; t.valorRecebido = t.valor;
    const l = t.lacre && lacre(t.lacre);
    if (l) l.situacao = t.tipo === 'sangria' ? 'conferida' : 'usado';
  }
  const quemOpera = () => ({ tesoureiro: 'Carla (Tesoureiro)', financeiro: 'Financeiro', gerente: 'Patrícia Souza (Gerente)' }[estado.perfil] || 'Usuário');

  /** Transferência comum entre contas/locais (não é malote nem do caixa). Nasce pendente; o dinheiro já sai da origem. Devolve erro ou null. */
  function criarTransferencia({ origem, destino, especie, moedas, observacao }) {
    if (origem === destino) return 'Conta de destino deve ser diferente da origem.';
    if (especie + moedas <= 0) return 'Informe o dinheiro físico ou as moedas.';
    if (saldoConta(origem) < especie + moedas) return 'Saldo insuficiente em ' + conta(origem).nome + ': não existe transferência sem fundo na origem.';
    estado.transferencias.push({ id: proximoId('tr', estado.transferencias), tipo: 'comum', origem, destino, valor: especie + moedas, especie, moedas, valorRecebido: null, lacre: '',
      situacao: 'pendente', caixaId: null, criadoPor: quemOpera(), criadoEm: hora(), observacao: observacao || '', recusas: [] });
    return null;
  }

  /**
   * Conferência ESTRITA do retorno do caixa (sangria e retorno final), como o /confirmar do principal: valor, dinheiro, moedas e lacre
   * precisam bater com o declarado. Qualquer diferença NÃO confirma: devolve { divergente } e o caminho é recusarConferencia.
   */
  function conferirTransferencia(id, { especie, moedas, lacre: informado }) {
    const t = transferencia(id);
    if (!t || t.situacao !== 'pendente') return { erro: 'Transferência não está pendente de confirmação.' };
    if (t.tipo === 'sem_lacre') return { erro: 'Dinheiro sem lacre é confirmado pelo operador, em Recebimentos pendentes na tela do Caixa.' };
    if (t.tipo === 'malote') return { erro: 'O malote para o PDV só é recebido pela abertura do caixa, usando o lacre do malote.' };
    if (t.tipo === 'comum') { confirmarTransferencia(id); return {}; } // a Tesouraria é exceção à segregação criador/confirmador (R-189)
    if (especie + moedas !== t.valor || especie !== t.especie || moedas !== t.moedas || String(informado || '').trim() !== t.lacre) {
      return { divergente: true, erro: 'Conferência divergente: registre a recusa com o motivo.' };
    }
    confirmarTransferencia(id);
    return {};
  }
  /**
   * Recusa da conferência. Sem "encerrar" a transferência continua pendente e a tentativa fica registrada; com "encerrar" ela vira
   * divergente (estado final): o CONTADO entra no destino e a falta vira quebra (R-183). Contado acima do declarado exige confirmar a sobra.
   */
  function recusarConferencia(id, { motivo, especie, moedas, lacre: informado, encerrar, sobraConfirmada }) {
    const t = transferencia(id);
    if (!t || t.situacao !== 'pendente' || !['sangria', 'retorno_final'].includes(t.tipo)) return { erro: 'Registro não encontrado.' };
    if (!String(motivo || '').trim()) return { erro: 'Informe o motivo da recusa.' };
    const contado = especie + moedas;
    if (encerrar && contado > t.valor && !sobraConfirmada) return { erro: 'Contagem acima do declarado: confirme a sobra para encerrar a divergência.' };
    t.recusas = t.recusas || [];
    t.recusas.push({ motivo: motivo.trim(), contado, especie, moedas, lacre: String(informado || '').trim(), por: quemOpera(), em: hora(), encerrou: Boolean(encerrar) });
    estado.notificacoes.push({ tipo: 'transferencia_divergencia', titulo: 'Conferência recusada - ' + (t.tipo === 'sangria' ? 'sangria ' : 'retorno final ') + t.lacre, valor: contado - t.valor, para: 'Tesouraria' });
    if (!encerrar) return {};
    t.situacao = 'divergente'; t.valorRecebido = contado;
    const l = lacre(t.lacre);
    if (l) l.situacao = t.tipo === 'sangria' ? 'conferida' : 'usado';
    if (contado < t.valor) {
      estado.quebras.push({ transferenciaId: t.id, valor: contado - t.valor, motivo: motivo.trim(), por: quemOpera(), em: hora() });
      estado.notificacoes.push({ tipo: 'quebra_caixa', titulo: 'Quebra na conferência - ' + t.lacre, valor: contado - t.valor, para: 'Tesouraria' });
    }
    return {};
  }
  /** Ajuste de saldo da conta (doc 72): imutável (saldo anterior, desejado, diferença, motivo, autor). Devolve erro ou null. */
  function ajustarSaldo(contaId, desejado, motivo) {
    if (!pode('ajustarSaldo')) return 'Somente o Tesoureiro (ou o administrador) pode ajustar saldo de conta.';
    if (desejado === null) return 'Informe o saldo desejado.';
    if (String(motivo || '').trim().length < 5) return 'Informe uma justificativa com pelo menos 5 caracteres.';
    const atual = saldoConta(contaId);
    if (desejado === atual) return 'A conta já está com o saldo informado.';
    estado.lancamentos.push({ contaId, tipo: 'ajuste', valor: desejado - atual, ref: 'ajuste-' + (estado.lancamentos.length + 1), motivo: motivo.trim(), por: quemOpera(), em: hora(), saldoAnterior: atual, saldoPosterior: desejado });
    return null;
  }

  /** Valores derivados do caixa vivo (a casca calcula aqui; no servidor virá pronto). */
  function resumo() {
    const t = estado.turno;
    const a = estado.abertura;
    if (!t || !a) return null;
    const porForma = new Map();
    let entradas = 0;
    t.vendas.forEach((v) => {
      entradas += v.valor;
      v.formas.forEach(([forma, valor]) => { const x = porForma.get(forma) || { valor: 0, qtd: 0 }; x.valor += valor; x.qtd += 1; porForma.set(forma, x); });
    });
    const recebido = estado.transferencias.filter((x) => x.tipo === 'sem_lacre' && x.situacao === 'recebida' && x.destino === a.contaId && x.caixaId === a.caixaId).reduce((s, x) => s + x.valor, 0);
    const sangrias = sangriasDoCaixa().reduce((s, x) => s + x.valor, 0);
    const saldo = saldoConta(a.contaId);
    return { entradas, porForma: [...porForma].map(([f, x]) => [f, x.valor, x.qtd]), recebido, sangrias, saidasDinheiro: saidasDinheiro(), saldo, saldoLivre: Math.max(0, saldo), pendentes: pendentesSemLacre() };
  }

  const novoFechamento = () => ({
    etapa: 1, gerente: '', gerenteOk: false, corte: hora(),
    contagem: { especie: '', moedas: '', registrada: null }, // registrada = { total, esperado, diferenca, correcoes[] }
    folha: { anexo: null, campos: null, travados: true, correcao: '', periodoDe: '' }, relatorioGerado: false,
    // Maquininhas do caixa (P-66, Washington, 30/11/2026): a da abertura e, se uma falhar, descarregar ou for trocada no dia, quantas mais forem usadas; a SOMA dos relatórios tem de bater com o cartão vendido.
    maq: { itens: [{ id: estado.abertura.maquininhaId, rotulo: estado.abertura.maquininha, comprovante: null, valores: null }] }, folhaFechamento: null, lacre: '', observacao: '', resultado: null,
  });
  /** "Encerrar vendas": grava o corte e abre o fechamento (sem volta). */
  function iniciarFechamento() { estado.status = 'em_fechamento'; estado.fechamento = novoFechamento(); }
  const diferencaDe = (contado, esperado) => contado - esperado;
  /** Soma, em centavos, dos relatórios de todas as maquininhas do fechamento: { credito, debito, pix, voucher }. Maquininha sem relatório conta zero. */
  function somaMaquininhas(maq) {
    const s = { credito: 0, debito: 0, pix: 0, voucher: 0 };
    (maq.itens || []).forEach((i) => { if (i.valores) Object.keys(s).forEach((k) => { s[k] += centavos(i.valores[k]) || 0; }); });
    return s;
  }
  const reais = (c) => (c / 100).toFixed(2).replace('.', ',');

  /** Conclui o fechamento (regras do `fecharCaixa` do principal, na ordem do servidor). Devolve erro (string) ou null. */
  function fecharCaixa({ lacre: lacreInformado, observacao }) {
    const f = estado.fechamento;
    const a = estado.abertura;
    if (estado.status !== 'em_fechamento' || !f) return 'Inicie o fechamento e conclua os relatórios antes de fechar o caixa.';
    if (estado.turno.pdvLigado === false) return 'Registre o retorno do computador do PDV antes de fechar o caixa.';
    if (lacreInformado !== a.lacreFechamento) return 'O lacre informado não corresponde ao lacre de fechamento reservado no malote.';
    if (!f.folhaFechamento) return 'Anexe ao menos uma foto da folha de fechamento antes de fechar o caixa.';
    if (!f.relatorioGerado) return 'Gere o relatório completo de vendas antes de fechar o caixa.';
    if (!f.contagem.registrada) return 'Informe a contagem física (cédulas e moedas) em Vendas e gere o relatório antes de fechar o caixa.';
    if (f.maq.itens.some((i) => !i.comprovante)) return 'Anexe o relatório de cada maquininha antes de fechar o caixa.';
    if (pendentesSemLacre().length) return 'Há dinheiro sem lacre aguardando confirmação neste caixa. Confirme o recebimento ou marque “Não recebi” antes de fechar.';
    const r = resumo();
    const esperado = r.saldo; // recalculado no fechamento, como no servidor
    if (esperado < 0) return 'O saldo físico calculado está negativo. Revise as saídas físicas antes de fechar o caixa.';
    const contado = f.contagem.registrada.total;
    const diferenca = diferencaDe(contado, esperado);
    if (diferenca !== 0 && !String(observacao || '').trim()) return 'Observação obrigatória quando a contagem física do fechamento divergir.';
    // A quebra é aceita na etapa 4, logo abaixo do alerta da falta (Washington, 01/12/2026): sem o aceite do valor atual, não fecha.
    if (diferenca < 0 && !(f.quebraAceita && f.quebraAceita.valor === -diferenca)) return 'Aceite a quebra na etapa Fechamento antes de fechar o caixa.';
    const id = a.caixaId;
    const retornoId = contado > 0 ? proximoId('tr', estado.transferencias) : null;
    // As vendas em dinheiro e a quebra/sobra passam a lançamentos da conta; o contado sai como retorno final ao Cofre (pendente).
    estado.lancamentos.push({ contaId: a.contaId, tipo: 'vendas', valor: vendasDinheiro(), ref: id }, { contaId: a.contaId, tipo: 'saidas', valor: -saidasDinheiro(), ref: id }, { contaId: a.contaId, tipo: 'fechamento', valor: diferenca, ref: id });
    if (retornoId) estado.transferencias.push({ id: retornoId, tipo: 'retorno_final', origem: a.contaId, destino: 'cofre', valor: contado, especie: f.contagem.registrada.especie, moedas: f.contagem.registrada.moedas, valorRecebido: null,
      lacre: lacreInformado, situacao: 'pendente', caixaId: id, criadoPor: a.responsavel, criadoEm: hora(), observacao: '' });
    lacre(lacreInformado).situacao = 'usado';
    const registro = {
      id, codigo: a.codigo || '', grupo: a.grupoNome || '', subgrupo: a.subgrupoNome || '', data: new Date().toLocaleDateString('pt-BR'), pdv: a.pdv, turno: a.turno, contaId: a.contaId, operador: a.responsavel, operadorId: a.usuarioId || '', operadorColaboradorId: a.colaboradorId || '', supervisor: f.gerente || a.supervisor, supervisorId: f.gerenteId || '', abertura: a.abertoEm, fechamento: hora(), fechadoPor: a.responsavel,
      entradas: r.entradas, transfEntrada: a.valorInicial + r.recebido, transfSaida: r.sangrias, esperado, contado, diferenca, lacreFechamento: lacreInformado, lacreReservado: a.lacreFechamento,
      observacao: String(observacao || '').trim(), retornoId, conferencias: [], anexos: { folha: 1, creare: 1, comprovantes: 1 }, desta_sessao: true,
      // Retrato do que o dossiê mostra (a tela de Fechamentos não lê o turno vivo, que some ao recomeçar).
      contagem: { especie: f.contagem.registrada.especie, moedas: f.contagem.registrada.moedas, total: contado, correcoes: f.contagem.registrada.correcoes.slice() },
      folha: { campos: { ...f.folha.campos }, correcao: f.folha.correcao.trim() }, maquininha: Object.fromEntries(Object.entries(somaMaquininhas(f.maq)).map(([k, v]) => [k, reais(v)])), maquininhas: f.maq.itens.map((i) => ({ rotulo: i.rotulo, desde: i.desde || '', motivo: i.motivo || '', valores: { ...i.valores } })),
      pdvForma: Object.fromEntries(['Crédito', 'Débito', 'Dinheiro', 'Pix', 'Voucher'].map((n) => [n, (r.porForma.find((x) => x[0] === n) || [n, 0])[1]])),
      paradas: estado.turno.paradas.map((p) => ({ ...p })), canceladas: estado.turno.canceladas.length,
      pelaPrimeiraVenda: Boolean(a.pelaPrimeiraVenda), saidas: estado.turno.saidas.map((s) => ({ ...s })), periodoFolha: f.folha.periodoDe,
    };
    estado.fechamentos.unshift(registro);
    // O aceite dado na etapa 4 já lança a quebra como despesa de colaborador (DES - Quebra de caixa), com a hora em que foi dado.
    if (diferenca < 0) aceitarQuebra(id, f.quebraAceita.em);
    // Notificações como no principal: falta = quebra + aviso; sobra = só aviso; sem usuário de Tesouraria não há aviso.
    if (diferenca < 0) estado.notificacoes.push({ tipo: 'quebra_caixa', titulo: 'Quebra de caixa - ' + a.responsavel, valor: diferenca, para: 'Tesouraria' });
    if (diferenca > 0) estado.notificacoes.push({ tipo: 'transferencia_divergencia', titulo: 'Sobra na conferência de fechamento - ' + a.responsavel, valor: diferenca, para: 'Tesouraria' });
    f.resultado = registro;
    estado.status = 'fechado';
    return null;
  }

  /**
   * Monitor de comandas (P-66, item 4.5): a média é de todas as comandas pagas; as acima dela geram alerta. Devolve { media, desteCaixa, todas, historico }.
   * O histórico do Caixa 1 guarda cada comanda excedida uma vez só (chave PDV + número), com a hora em que o alerta foi visto.
   */
  function alertasDeComandas() {
    const t = estado.turno; const a = estado.abertura;
    if (!t || !a || !t.comandas) return null;
    const R = window.CicluzCaixaComandasRegras;
    const media = R.tempoMedio(t.comandas);
    const todas = R.excedidas(t.comandas, D.COMANDAS_AGORA, media);
    todas.forEach((c) => {
      const chave = c.pdv + '#' + c.numero;
      if (!estado.alertasComandas.some((x) => x.chave === chave)) estado.alertasComandas.push({ chave, numero: c.numero, pdv: c.pdv, minutos: R.minutosDe(c, D.COMANDAS_AGORA), media, texto: R.textoAlerta(c, media), em: hora() });
    });
    return { media, desteCaixa: todas.filter((c) => c.pdv === a.pdv), todas, historico: estado.alertasComandas };
  }
  /** O Caixa 1 (caixa principal) é o do PDV 1: ele recebe os alertas de comanda de todos os caixas. */
  const caixaPrincipal = () => Boolean(estado.abertura) && estado.abertura.pdv === D.nomePdv(1);

  /** Fechamento às cegas (padrão) ou normal: escolhido no cadastro do subgrupo e guardado na abertura. Sem caixa aberto vale o padrão (às cegas). */
  const aCegas = () => !estado.abertura || estado.abertura.aCegas !== false;

  /**
   * O operador aceita a quebra do fechamento (P-66, Especificação do Módulo de Vendas, item 4.7): a falta é lançada como despesa de colaborador do tipo
   * "Quebra de caixa", com o nome de quem operou e a data, para desconto no fim do mês. Casca: o lançamento fica só na memória (estado.despesasColaborador) e
   * o colaborador vai pelo NOME do operador, porque o posto ainda não tem login por pessoa (P-52 item 1, P-61 item 7); a ligação por id vem com o backend.
   * Quem sofre o desconto é o **operador logado que abriu o caixa** (Washington, 30/11/2026): o fechamento guarda o id da conta (operadorId) e o colaborador ligado a ela
   * (operadorColaboradorId, vazio se a conta não tem). Só essa conta aceita; sem sessão (casca de demonstração) vale o operador da tela.
   * Aceitar duas vezes não lança duas vezes. Sobra não gera despesa.
   */
  /** Quem pode aceitar a quebra: só a conta de quem abriu o caixa (a mesma regra de aceitarQuebra, para a etapa 4 do Fechamento checar antes). Devolve o erro em texto ou null. */
  function podeAceitarQuebra() {
    const a = estado.abertura; const eu = D.usuarioSessao();
    if (a && a.usuarioId && eu.id && a.usuarioId !== eu.id) return 'Só quem abriu o caixa pode aceitar a quebra.';
    return null;
  }
  function aceitarQuebra(caixaId, quando) {
    const r = estado.fechamentos.find((x) => x.id === caixaId);
    if (!r) return 'Fechamento não encontrado.';
    if (!(r.diferenca < 0)) return 'Este fechamento não teve quebra.';
    if (r.quebraAceita) return null;
    const eu = D.usuarioSessao();
    if (r.operadorId && eu.id && r.operadorId !== eu.id) return 'Só quem abriu o caixa pode aceitar a quebra.';
    const despesa = { id: proximoId('dc', estado.despesasColaborador), caixaId, tipo: 'Quebra de caixa', colaborador: r.operador, usuarioId: r.operadorId || '', colaboradorId: r.operadorColaboradorId || '', valor: -r.diferenca, data: r.data, desconto: 'fim do mês' };
    estado.despesasColaborador.push(despesa);
    r.quebraAceita = { por: r.operador, em: quando || hora(), despesaId: despesa.id };
    return null;
  }

  /** Todos os caixas, vivos e fechados, para os monitores (Gerente/Financeiro). */
  function caixas() {
    const l = estado.fechamentos.map((h) => ({ ...h, situacao: 'fechado', saldo: 0 }));
    if (vivo() && estado.abertura) {
      const r = resumo(); const a = estado.abertura;
      l.unshift({ id: a.caixaId, codigo: a.codigo || '', data: new Date().toLocaleDateString('pt-BR'), pdv: a.pdv, turno: a.turno, contaId: a.contaId, operador: a.responsavel, abertura: a.abertoEm, fechamento: '',
        entradas: r.entradas, transfEntrada: a.valorInicial + r.recebido, transfSaida: r.sangrias, saldo: r.saldo, situacao: estado.status, sessao: true });
    }
    estado.caixasFicticios.forEach((c) => l.unshift({ ...c, data: new Date().toLocaleDateString('pt-BR'), fechamento: '' }));
    return l;
  }

  /** Caixas ABERTOS agora (o monitor da Gerência não mostra os em fechamento). */
  const caixasAbertos = () => caixas().filter((c) => c.situacao === 'aberto');

  /** Recomeça a demonstração inteira; cada tela limpa o que guardou ao se registrar em aoReiniciar. */
  function reiniciar() { Object.assign(estado, base()); reinicios.forEach((f) => f()); }
  const aoReiniciar = (f) => reinicios.push(f);

  /** Situação do caixa fechado para a Tesouraria (derivada, como no principal; a conferência não muda o status). */
  function situacaoDe(h) {
    const ultima = h.conferencias[h.conferencias.length - 1];
    if (ultima) return ultima.resultado === 'conferido' ? 'conferido_tesouraria' : 'divergencia_confirmada_tesouraria';
    if (h.diferenca < 0) return 'com_quebra';
    return h.diferenca === 0 ? 'fechado_sem_pendencias' : 'aguardando_tesouraria';
  }
  const ROTULO_SITUACAO = { aguardando_tesouraria: 'Aguardando Tesouraria', fechado_sem_pendencias: 'Fechado sem pendências', com_quebra: 'Com quebra',
    conferido_tesouraria: 'Conferido pela Tesouraria', divergencia_confirmada_tesouraria: 'Divergência confirmada pela Tesouraria' };
  const TOM_SITUACAO = { aguardando_tesouraria: 'atencao', fechado_sem_pendencias: 'info', com_quebra: 'negativo', conferido_tesouraria: 'positivo', divergencia_confirmada_tesouraria: 'atencao' };

  window.CicluzCaixa = {
    COR, COR_TEXTO, PERFIS, pdvs: D.pdvs, nomePdv: D.nomePdv, maquininhas: D.maquininhas, gruposDeVendas: D.gruposDeVendas, nomeDoComputador: D.nomeDoComputador, nomeDoEquipamento: D.nomeDoEquipamento, horarioDoSubgrupo: D.horarioDoSubgrupo, feriadoDeHoje: D.feriadoDeHoje, usuarioLogado: D.usuarioLogado, usuarioSessao: D.usuarioSessao, postoDaSessao: D.postoDaSessao, horariosEmpresa: D.horariosEmpresa, estado, pode,
    moeda, centavos, hora, somarMin, totalItens,
    conta, saldoConta, contaDoPosto, transferencia, malotes, malotePorLacre, lacreExiste, lacre, bolsasLivres, pendentesSemLacre, sangriasDoCaixa,
    criarMalote, criarSemLacre, abrirCaixa, registrarSangria, resolverRecebimento, confirmarTransferencia, quemOpera, criarTransferencia, conferirTransferencia, recusarConferencia, ajustarSaldo, resumo, iniciarFechamento, fecharCaixa, diferencaDe, caixas, caixasAbertos,
    somaMaquininhas, registrarSaida, corrigirSaida, cancelarSaida, ehAdministrador, podeAceitarQuebra, TIPOS_SAIDA, alertasDeComandas, caixaPrincipal, comandasAgora: D.COMANDAS_AGORA, aCegas, aceitarQuebra, vendasDinheiro, reiniciar, aoReiniciar, situacaoDe, ROTULO_SITUACAO, TOM_SITUACAO,
    cards: (grupo = 'caixa') => CARDS.filter((c) => c[0] === grupo).map(([, id, t, d]) => [t, d, 'caixa:' + id]),
    icone: () => U.svg(ICONE),
    voltar, voltarLancamentos: voltar, voltarVendas,
  };
})();
