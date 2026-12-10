// Regras puras da Produção (dist/producao/dominio.js). Rodar: node tests/producao-dominio.cjs
const assert = require('node:assert/strict');
const D = require('../dist/producao/dominio.js');

let n = 0;
const t = (nome, fn) => { fn(); n++; };

/*
 * Regra de pedido da Ficha do Produto (passo 5, 02/12/2026): a Produção lê a regra do servidor (/api/fichas/resumo). Exemplo: pão de sal
 * na assadeira 58x68 com 36 un, pedido mínimo de 18 em múltiplos de 18.
 */
const regra = (x = {}) => ({ produtoId: 'p-pao', nome: 'PÃO DE SAL', papel: 'final', situacaoFicha: 'completa', montagem: false, baseDoEstoque: null, baseProdutoId: null,
  equipamentoId: null, unidade: 'un', minimo: 18, multiplo: true, maximo: null, utensilioPadraoId: 'b1', porUtensilio: 36, utensiliosPorCiclo: null, capacidadeHora: null,
  modelo: 'estoque', modoEstoque: null, ...x });
t('formato tirado da regra da Ficha (utensílio padrão e quanto cabe)', () => {
  assert.deepEqual(D.formatoDaRegra(regra()), { utensilioId: 'b1', colunas: 36, linhas: 1, aceitaMeia: false });
  assert.equal(D.fornada(D.formatoDaRegra(regra())), 36);
  assert.equal(D.utensilios(54, D.formatoDaRegra(regra())), 1.5);
  assert.equal(D.formatoDaRegra(regra({ utensilioPadraoId: null })), null, 'sem utensílio padrão, não é pedido por utensílio');
  assert.equal(D.formatoDaRegra(regra({ porUtensilio: null })), null);
  assert.equal(D.formatoDaRegra(null), null);
});
t('quantidade pedida confere com a regra da Ficha (mínimo, múltiplos, máximo)', () => {
  assert.equal(D.validarQuantidade(108, regra()), '');
  assert.match(D.validarQuantidade(40, regra()), /múltiplos de 18/);
  assert.match(D.validarQuantidade(9, regra({ multiplo: false })), /menor que o mínimo \(18\)/);
  assert.equal(D.validarQuantidade(25, regra({ multiplo: false })), '', 'sem múltiplos, qualquer quantidade a partir do mínimo');
  assert.match(D.validarQuantidade(72, regra({ maximo: 54 })), /máximo \(54\)/);
  assert.match(D.validarQuantidade(0, regra()), /maior que zero/);
  assert.equal(D.validarQuantidade(7, null), '', 'sem regra, qualquer quantidade maior que zero');
});
t('RN01: sem o Como se pede o produto não é pedido; B7: a ficha pendente só barra a ordem automática', () => {
  assert.equal(D.motivoSemPedido('PÃO DE SAL', regra()), '');
  assert.match(D.motivoSemPedido('PÃO DE SAL', null), /Falta o Como se pede de PÃO DE SAL/);
  assert.equal(D.motivoSemPedido('PÃO DE SAL', regra({ situacaoFicha: 'pendente' })), '');
  assert.match(D.fichaRegras().motivoSemOrdemAutomatica('PÃO DE SAL', regra({ situacaoFicha: 'pendente' })), /ficha de PÃO DE SAL está pendente/);
  assert.equal(D.fichaRegras().motivoSemOrdemAutomatica('PÃO DE SAL', regra()), '');
});
t('com estoque: o base sempre; o final, pelo modelo de pedido da Ficha', () => {
  assert.equal(D.comEstoqueDaRegra(regra()), true);
  assert.equal(D.comEstoqueDaRegra(regra({ modelo: 'direto' })), false);
  assert.equal(D.comEstoqueDaRegra(regra({ modelo: 'estoque_horario' })), false);
  assert.equal(D.comEstoqueDaRegra(regra({ papel: 'base', modelo: null })), true);
  assert.equal(D.comEstoqueDaRegra(null), false);
  // P-76 (resposta 9): o modo do pedido ao estoque; sem o modo, o aval (como era).
  assert.equal(D.reposicaoDoModo(regra({ modoEstoque: 'automatico' })), 'automatica');
  assert.equal(D.reposicaoDoModo(regra({ modoEstoque: 'semiautomatico' })), 'aval');
  assert.equal(D.reposicaoDoModo(regra({ modoEstoque: 'manual' })), '');
  assert.equal(D.reposicaoDoModo(regra({ modoEstoque: null })), 'aval');
  // P-76 (call de 04/12): a loja pede ao estoque de N em N (vazio = de 1 em 1); nos outros modelos, pela Ficha.
  assert.equal(D.validarQuantidade(5, D.regraDaLoja(regra({ minimo: 18, multiplo: true }))), '');
  assert.notEqual(D.validarQuantidade(5, D.regraDaLoja(regra({ minimo: 18, multiplo: true, pedidoLoja: 6 }))), '');
  assert.notEqual(D.validarQuantidade(5, D.regraDaLoja(regra({ modelo: 'direto', minimo: 18, multiplo: true }))), '');
  assert.deepEqual(D.janelaSugerida(new Date(2026, 11, 7, 23, 10), 3), { de: '22:00', ate: '23:00' }, 'a janela nunca passa da meia-noite');
});
t('o que saiu do caminho antigo (formato da tela antiga, meia, sugestão, "estou ciente")', () => {
  for (const k of ['meia', 'passo', 'validarFormato', 'ehMultiplo', 'multiplos', 'resumoFormato', 'validarConfigProduto', 'EXATIDOES']) assert.equal(D[k], undefined, k + ' saiu');
});

/* Ficha */
const masseira = { id: 'm40', capacidade: { valor: 40, unidade: 'KG' } };
const ficha = {
  produtoId: 'p-pao', nome: 'Do zero', quantidadeBase: 36,
  etapas: [
    { processo: 'pre-pesar', parte: 'massa', ingredientes: [{ produtoId: 'farinha', quantidade: 5, unidade: 'KG' }, { produtoId: 'sal', quantidade: 100, unidade: 'G' }, { produtoId: 'ovos', quantidade: 40, unidade: 'UN' }],
      recursos: [{ patrimonioId: 'bal', tempoMin: 15, acompanhamento: 1, nivel: 'ajudante' }] },
    { processo: 'misturar', parte: 'massa', ingredientes: [{ produtoId: 'farinha', quantidade: 5, unidade: 'KG' }, { produtoId: 'agua', quantidade: 3, unidade: 'KG' }],
      recursos: [{ patrimonioId: 'm40', tempoMin: 5, acompanhamento: 0 }, { patrimonioId: 'm40', tempoMin: 10, acompanhamento: 0 }] },
  ],
};
const bens = (id) => (id === 'm40' ? masseira : null);
t('tempo efetivo = tempo × acompanhamento', () => {
  assert.equal(D.tempoEfetivo(60, 0.5), 30);
  assert.equal(D.tempoEfetivo(15, 1), 15);
});
t('ingredientes escalam pela quantidade-base', () => {
  const e = D.ingredientesPara(ficha.etapas[0], ficha, 72);
  assert.deepEqual(e.map((x) => x.quantidade), [10, 200, 80]);
});
t('capacidade: 40,7 kg na masseira de 40 kg vira 2 processos e o tempo dobra', () => {
  assert.equal(D.lotes(masseira.capacidade, { kg: 40 }), 1);
  assert.equal(D.lotes(masseira.capacidade, { kg: 40.7 }), 2);
  assert.equal(D.lotes({ valor: 500, unidade: 'G' }, { kg: 1.2 }), 3);
  assert.equal(D.lotes({ valor: 10, unidade: 'UN' }, { quantidade: 25 }), 3);
  assert.equal(D.lotes(null, { kg: 99 }), 1);
  const pequeno = D.planoDaFicha(ficha, 36, bens); // 8 kg na mistura
  assert.equal(pequeno.etapas[1].lotes, 1);
  assert.equal(pequeno.etapas[1].tempo, 15);
  const grande = D.planoDaFicha(ficha, 36 * 5.1, bens); // 40,8 kg
  assert.equal(grande.etapas[1].lotes, 2);
  assert.equal(grande.etapas[1].tempo, 30);
});
t('plano soma tempos e tempo de equipe', () => {
  const p = D.planoDaFicha(ficha, 36, bens);
  assert.equal(p.tempo, 30);
  assert.equal(p.tempoEquipe, 15, 'a masseira trabalha sozinha (sem acompanhamento)');
  assert.equal(p.etapas[0].kg, 5.1, 'ovos em UN não pesam');
});
t('faixas: etapa e recurso só valem dentro do de/até', () => {
  const f = { ...ficha, etapas: [{ processo: 'assar', faixaDe: 18, faixaAte: 108, recursos: [{ tempoMin: 20, acompanhamento: 0.2, faixaDe: 18, faixaAte: 54 }, { tempoMin: 35, acompanhamento: 0.2, faixaDe: 72, faixaAte: 108 }] }, { processo: 'assar', faixaDe: 126, recursos: [{ tempoMin: 50, acompanhamento: 0.2 }] }] };
  assert.equal(D.planoDaFicha(f, 36).tempo, 20);
  assert.equal(D.planoDaFicha(f, 90).tempo, 35);
  assert.equal(D.planoDaFicha(f, 144).tempo, 50);
});
t('perda da receita', () => {
  assert.deepEqual(D.perda(10, 9), { kg: -1, pct: -0.1 });
  assert.equal(D.perda(0, 1), null);
});
t('validação da ficha', () => {
  assert.equal(D.validarFicha(ficha), '');
  assert.match(D.validarFicha({ ...ficha, nome: ' ' }), /nome/);
  assert.match(D.validarFicha({ ...ficha, quantidadeBase: 0 }), /quantidade-base/);
  assert.match(D.validarFicha({ ...ficha, etapas: [] }), /ao menos uma etapa/);
  assert.match(D.validarFicha({ ...ficha, etapas: [{ processo: '' }] }), /processo/);
  assert.match(D.validarFicha({ ...ficha, etapas: [{ processo: 'assar', ingredientes: [{ produtoId: 'x', quantidade: 0 }] }] }), /maior que zero/);
  assert.match(D.validarFicha({ ...ficha, etapas: [{ processo: 'assar', recursos: [{ tempoMin: 5, acompanhamento: 1.5 }] }] }), /100%/);
  assert.match(D.validarFicha({ ...ficha, etapas: [{ processo: 'assar', faixaDe: 50, faixaAte: 10 }] }), /faixa/);
});

/* Estoque */
t('conversão da ficha para a unidade do estoque', () => {
  const farinha = { unidade: 'SC', quantidadeIndividual: 25, unidadeIndividual: 'KG' };
  assert.equal(D.converter(60, 'KG', farinha), 2.4);
  assert.equal(D.converter(500, 'G', farinha), 0.02);
  const fermento = { unidade: 'UN', quantidadeIndividual: 500, unidadeIndividual: 'G' };
  assert.equal(D.converter(300, 'G', fermento), 0.6);
  assert.equal(D.converter(0.3, 'KG', fermento), 0.6);
  assert.equal(D.converter(250, 'G', { unidade: 'KG' }), 0.25);
  assert.equal(D.converter(2, 'UN', { unidade: 'UN' }), 2);
  assert.equal(D.converter(1, 'KG', { unidade: 'UN', quantidadeIndividual: 0, transformacao: { quantidade: 5000, unidade: 'G' } }), 0.2, 'pela transformação do receituário');
  assert.equal(D.converter(40, 'UN', { unidade: 'DZ' }), null, 'sem caminho de conversão');
});
t('com estoque: sai do livre, o que falta é produzido pela regra da Ficha', () => {
  assert.deepEqual(D.aProduzir(72, 100, regra()), { doEstoque: 72, produzir: 0 });
  assert.deepEqual(D.aProduzir(72, 40, regra()), { doEstoque: 40, produzir: 36 }, 'faltam 32 → 36 (múltiplo de 18)');
  assert.deepEqual(D.aProduzir(72, 64, regra()), { doEstoque: 64, produzir: 18 }, 'faltam 8 → sobe ao mínimo (18)');
  assert.deepEqual(D.aProduzir(72, 0, regra()), { doEstoque: 0, produzir: 72 });
  assert.deepEqual(D.aProduzir(10, -5, null), { doEstoque: 0, produzir: 10 });
});
t('sugestão de reposição', () => {
  const est = { estoqueMin: 36, estoqueMax: 108 }; // mínimo e máximo do produto (Compras)
  assert.equal(D.sugestaoReposicao(40, regra(), est), 0, 'acima do mínimo');
  assert.equal(D.sugestaoReposicao(20, regra(), est), 90, 'completa até o máximo, nos múltiplos (88 → 90)');
  assert.equal(D.sugestaoReposicao(20, regra({ maximo: 54 }), est), 54, 'limitada ao máximo do pedido (Ficha)');
  assert.equal(D.sugestaoReposicao(10, regra(), { estoqueMin: 36 }), 36, 'sem máximo, completa até o mínimo');
  assert.equal(D.sugestaoReposicao(0, regra(), { estoqueMax: 100 }), 0, 'sem mínimo não sugere');
  assert.equal(D.sugestaoReposicao(0, regra(), { estoqueMin: '', estoqueMax: '' }), 0, 'campo vazio do Compras não sugere');
  assert.equal(D.sugestaoReposicao(0, null, est), 0, 'sem a regra da Ficha não sugere');
});

/* Mapa */
t('agrupa por horário, processo, setor e produto', () => {
  const ts = [
    { ordemId: 'o1', produto: 'Pão de sal', quantidadeTexto: '36 un', processo: 'assar', setor: 'Forno', janela: '06:00–08:00' },
    { ordemId: 'o1', produto: 'Pão de sal', quantidadeTexto: '36 un', processo: 'pre-pesar', setor: 'Pré-pesagem', janela: '06:00–08:00' },
    { ordemId: 'o2', produto: 'Rosca', quantidadeTexto: '4 un', processo: 'assar', setor: 'Forno', janela: '09:00–12:00' },
  ];
  assert.deepEqual(D.agrupar(ts, 'horario').map((g) => [g.titulo, g.tarefas.length]), [['06:00–08:00', 2], ['09:00–12:00', 1]]);
  // Processo pelo catálogo da empresa (desde 10/12/2026): a etapa antiga ("assar") cai no par do catálogo; sem catálogo, o nome da carga inicial.
  assert.deepEqual(D.agrupar(ts, 'processo').map((g) => g.titulo), ['Pré-pesar', 'Assar']);
  const catalogo = [{ id: 'proc-assar', nome: 'Assar no forno', ativo: true }, { id: 'proc-pre-pesar', nome: 'Pré-pesar', ativo: false }, { id: 'proc-x', nome: 'Glaciar', ativo: true }];
  const comNovo = [...ts, { ordemId: 'o3', produto: 'Bolo', quantidadeTexto: '1 un', processo: 'proc-x', janela: '' }, { ordemId: 'o4', produto: 'Bolo', quantidadeTexto: '1 un', processo: 'receber', janela: '' }, { ordemId: 'o5', produto: 'Bolo', quantidadeTexto: '1 un', processo: '', janela: '' }];
  assert.deepEqual(D.agrupar(comNovo, 'processo', catalogo).map((g) => g.titulo), ['Pré-pesar (inativo)', 'Assar no forno', 'Glaciar', 'Receber / conferir / garantir (lista antiga)', 'Sem processo']);
  assert.deepEqual(D.agrupar(ts, 'setor').map((g) => g.titulo), ['Forno', 'Pré-pesagem']);
  assert.equal(D.agrupar(ts, 'produto').length, 2);
  const tt = [{ janelaDe: '13:00', cargo: 'Padeiro · Ajudante' }, { janelaDe: '06:00', cargo: '' }, { janelaDe: '11:30', cargo: 'Padeiro · Ajudante' }];
  // Turnos: Manhã 05:00–14:00, Tarde 14:00–22:00; fora disso, "Fora do turno" (decisão do Zé, 06/11/2026)
  for (const [h, t] of [['05:00', 'Manhã'], ['06:00', 'Manhã'], ['13:59', 'Manhã'], ['14:00', 'Tarde'], ['21:59', 'Tarde'], ['22:00', 'Fora do turno'], ['04:59', 'Fora do turno'], ['', '']]) assert.equal(D.turnoDe(h), t, h + ' → ' + t);
  const tu = [{ janelaDe: '15:00' }, { janelaDe: '23:00' }, { janelaDe: '06:00' }, { janelaDe: '13:00' }, { janelaDe: '' }];
  assert.deepEqual(D.agrupar(tu, 'turno').map((g) => [g.titulo, g.tarefas.length]), [['Manhã', 2], ['Tarde', 1], ['Fora do turno', 1], ['Sem horário', 1]]);
  assert.deepEqual(D.agrupar(tt, 'cargo').map((g) => [g.titulo, g.tarefas.length]), [['Padeiro · Ajudante', 2], ['Sem cargo definido', 1]]);
});
t('situação da ordem', () => {
  assert.equal(D.situacaoOrdem({ etapas: [{}, {}] }), 'aguardando');
  assert.equal(D.situacaoOrdem({ etapas: [{ inicio: 'x' }, {}] }), 'em_producao');
  assert.equal(D.situacaoOrdem({ etapas: [{ inicio: 'x', fim: 'y' }, { fim: 'z' }] }), 'pronta');
  assert.equal(D.situacaoOrdem({ status: 'cancelada', etapas: [] }), 'cancelada');
});
t('fechamento: sobra + descarte ≤ real', () => {
  assert.equal(D.validarFechamento([{ nome: 'Pão', real: 36, sobra: 4, descarte: 2 }]), '');
  assert.match(D.validarFechamento([{ nome: 'Pão', real: 36, sobra: 30, descarte: 10 }]), /Pão/);
  assert.match(D.validarFechamento([{ nome: 'Pão', real: -1 }]), /negativos/);
});
t('custos C1–C5', () => {
  // Minuto do padeiro: R$ 2.640 × 1,5 ÷ (220 h × 60) = R$ 0,30
  assert.equal(D.centavos(D.custoMinuto(2640, { horasMes: 220, encargosPct: 50 })), 0.3);
  assert.equal(D.custoMinuto(2640, { horasMes: 0 }), null);
  const forno = { energia: 'gas', consumoHora: 2 };
  const plano = { etapas: [
    { ingredientes: [{ produtoId: 'f', quantidade: 60, unidade: 'KG' }], recursos: [{ tempoEquipe: 15, tempo: 15 }] },
    { ingredientes: [], recursos: [{ tempoEquipe: 0, tempo: 40, bem: { energia: 'eletrica', consumoHora: 3 } }, { tempoEquipe: 5, tempo: 30, bem: forno }] },
  ] };
  const f = { custoIngrediente: () => 240, custoMinuto: () => 0.3, precoEnergia: (t) => (t === 'gas' ? 8 : 0.9) };
  // C1 240 · C2 (15 + 5) × 0,30 = 6 · C3 40/60 × 3 × 0,90 = 1,80 + 30/60 × 2 × 8 = 8 → 9,80 · C4 255,80
  assert.deepEqual(D.custoDoPlano(plano, f), { ingredientes: 240, maoDeObra: 6, energia: 9.8, total: 255.8, faltas: [] });
  const parcial = D.custoDoPlano(plano, { ...f, custoMinuto: () => null, precoEnergia: (t) => (t === 'gas' ? null : 0.9) });
  assert.equal(parcial.total, 241.8);
  assert.deepEqual(parcial.faltas.sort(), ['preço do gás', 'salário do cargo ou horas por mês']);
  // C5: 7,27 × 1,45 + 0,01 = 10,55 (exemplo da planilha); sem pontual usa a do grupo
  assert.equal(D.valorSugerido(7.27, 0.45, 0.7), 10.55);
  assert.equal(D.valorSugerido(7.27, null, 0.7), 12.37);
  assert.equal(D.valorSugerido(7.27, null, null), null);
  assert.equal(D.valorSugerido(0, 0.45), null);
});
t('relatório por produto no período', () => {
  const pedidos = [
    { status: 'abastecido', dataEntrega: '2026-11-05', itens: [{ produtoId: 'pao', quantidade: 72, real: 72, sobra: 4, descarte: 2 }] },
    { status: 'conferencia_loja', dataEntrega: '2026-11-06', itens: [{ produtoId: 'pao', quantidade: 36, real: 36, recebido: 34 }] },
    { status: 'cancelado', dataEntrega: '2026-11-05', itens: [{ produtoId: 'pao', quantidade: 999 }] },
    { status: 'rascunho', dataEntrega: '2026-11-05', itens: [{ produtoId: 'pao', quantidade: 500 }] },
    { status: 'abastecido', dataEntrega: '2026-10-01', itens: [{ produtoId: 'pao', quantidade: 18, real: 18 }] },
  ];
  const ordens = [{ produtoId: 'pao', quantidade: 72, dataEntrega: '2026-11-05', etapas: [{ fim: 'x' }] }, { produtoId: 'pao', quantidade: 36, dataEntrega: '2026-11-06', etapas: [{}] }];
  const [l] = D.relatorio(pedidos, ordens, '2026-11-01', '2026-11-30');
  assert.deepEqual(l, { produtoId: 'pao', pedido: 108, produzido: 72, real: 106, sobra: 4, descarte: 2, desperdicio: 0.0189 });
});
t('manutenção do patrimônio: próxima data = última + N meses', () => {
  assert.equal(D.proximaData('2026-06-20', 6), '2026-12-20');
  assert.equal(D.proximaData('2026-11-15', 3), '2027-02-15'); // vira o ano
  assert.equal(D.proximaData('2027-01-31', 1), '2027-02-28'); // mês sem o dia 31
  assert.equal(D.proximaData('2027-12-31', 2), '2028-02-29'); // ano bissexto
  assert.equal(D.proximaData('2026-06-20', 24), '2028-06-20');
  assert.equal(D.proximaData('', 6), '');
  assert.equal(D.proximaData('2026-06-20', null), '');
  assert.equal(D.proximaData('2026-06-20', 0), '');
  assert.equal(D.proximaData('2026-06-20', 1.5), '');
});
t('manutenção do patrimônio: vencida, próxima ou sem aviso', () => {
  assert.equal(D.situacaoManutencao('2026-11-14', '2026-11-15'), 'vencida');
  assert.equal(D.situacaoManutencao('2026-11-15', '2026-11-15'), 'proxima');
  assert.equal(D.situacaoManutencao('2026-12-15', '2026-11-15'), 'proxima'); // 30 dias
  assert.equal(D.situacaoManutencao('2026-12-16', '2026-11-15'), '');
  assert.equal(D.situacaoManutencao('', '2026-11-15'), '');
});
t('textos de tempo', () => {
  assert.equal(D.minutos(45), '45 min');
  assert.equal(D.minutos(60), '1 h');
  assert.equal(D.minutos(95), '1 h 35 min');
  assert.equal(D.pct(0.5), '50%');
});

t('estimativa nutricional da ficha por 100 g (P-31)', () => {
  // 1 kg de farinha (364 kcal/100 g) + 0,5 kg de açúcar (387 kcal/100 g); sem rendimento líquido, divide pela soma (1,5 kg).
  const ficha = { etapas: [{ ingredientes: [{ produtoId: 'far', quantidade: 1, unidade: 'KG' }, { produtoId: 'acu', quantidade: 500, unidade: 'G' }, { produtoId: 'ovo', quantidade: 3, unidade: 'UN' }] }] };
  const valores = { far: { kcal: 364, proteina: 9.8 }, acu: { kcal: 387, proteina: 0 } };
  const ctx = { pesoG: (x) => (x.unidade === 'KG' ? x.quantidade * 1000 : x.unidade === 'G' ? x.quantidade : null), valoresDe: (id) => valores[id] || null, nomeDe: (id) => id };
  const r = D.nutricaoDaFicha(ficha, ctx);
  assert.equal(r.totalG, 1500);
  assert.equal(r.por100g.kcal, Math.round(((3640 + 1935) * 100 / 1500) * 10) / 10);
  assert.equal(r.por100g.proteina, Math.round((98 * 100 / 1500) * 10) / 10);
  assert.deepEqual(r.faltas, ['peso de ovo']);
  // Com rendimento líquido de 1,2 kg (perda no preparo), divide pelo peso pronto.
  assert.equal(D.nutricaoDaFicha({ ...ficha, rendimentoLiquido: 1.2 }, ctx).por100g.kcal, Math.round(((3640 + 1935) * 100 / 1200) * 10) / 10);
  // Nenhum ingrediente ligado: sem estimativa, com o que falta.
  const sem = D.nutricaoDaFicha(ficha, { ...ctx, valoresDe: () => null });
  assert.equal(sem.por100g, null);
  assert.ok(sem.faltas.includes('far sem ingrediente da TACO'));
});

t('locais de produção e regra por vínculo (P-71 F2)', () => {
  const empresas = [{ id: 'e1', vinculo: 'matriz' }, { id: 'e2', vinculo: 'filial' }, { id: 'e3', vinculo: 'franquia' }];
  const base = { nome: 'Cozinha Central', localId: 'a-lj', empresaId: 'e1', modelo: 'unificada', atende: ['e1', 'e2', 'e3'] };
  assert.equal(D.validarLocalProducao(base, { empresas }), '');
  assert.match(D.validarLocalProducao({ ...base, nome: 'x' }, { empresas }), /nome/);
  assert.match(D.validarLocalProducao(base, { empresas, existentes: [{ id: 'outro', nome: 'cozinha  central' }] }), /Já existe/);
  assert.match(D.validarLocalProducao({ ...base, localId: '' }, { empresas }), /onde fica/i);
  assert.match(D.validarLocalProducao({ ...base, modelo: 'x' }, { empresas }), /modelo/);
  assert.match(D.validarLocalProducao({ ...base, empresaId: '' }, { empresas }), /unidade/);
  assert.match(D.validarLocalProducao({ ...base, atende: [] }, { empresas }), /Marque as unidades/);
  assert.match(D.validarLocalProducao({ ...base, atende: ['e9'] }, { empresas }), /não existe mais/);
  assert.equal(D.validarLocalProducao({ ...base, empresaId: '', atende: [] }, { empresas: [] }), '', 'sem empresa cadastrada, o local fica sem unidade');
  assert.deepEqual(D.unidadesAtendidas(base), ['e1', 'e2', 'e3']);
  assert.deepEqual(D.unidadesAtendidas({ ...base, modelo: 'individual' }), ['e1']);
  // Padrão do exemplo da especificação; o resto fica a definir; o gravado vale por cima.
  const r = D.regrasVinculo();
  assert.deepEqual([r.matriz, r.filial, r.franquia, r.parceira, r.grupo, r.associado], ['transferencia', 'transferencia', 'compra_venda', 'compra_venda', undefined, undefined]);
  assert.equal(D.regrasVinculo({ grupo: 'transferencia', franquia: '' }).grupo, 'transferencia');
  assert.equal(D.regrasVinculo({ franquia: '' }).franquia, '');
});

t('ficha inteligente: massa base, peso, equipamento principal e avisos pelos ciclos (P-71 F3, exemplos da especificação)', () => {
  const PD = require('../dist/producao/patrimonio-dominio.js');
  const bens = [
    PD.normalizar({ id: 'u60', nome: 'ASSADEIRA 60X70', categoria: 'UTS', equivalencias: [{ utensilioId: 'u35', quantidade: 2 }] }),
    PD.normalizar({ id: 'u35', nome: 'ASSADEIRA 35X70', categoria: 'UTS' }),
    PD.normalizar({ id: 'forno', nome: 'FORNO TURBO', categoria: 'MAC', ciclos: [{ tipo: 'discreto', unidade: 'UTS', utensilioId: 'u60', minimo: 0.5, maximo: 8, tempoMin: 25 }] }),
    PD.normalizar({ id: 'masseira', nome: 'MASSEIRA', categoria: 'MAC', ciclos: [{ tipo: 'discreto', unidade: 'KG', minimo: 3, maximo: 40 }] }),
    PD.normalizar({ id: 'divisora', nome: 'DIVISORA', categoria: 'MAC', ciclos: [{ tipo: 'discreto', unidade: 'UN', maximo: 30, pesoPecaMinG: 20, pesoPecaMaxG: 100 }] }),
  ];
  const bem = (id) => bens.find((b) => b.id === id);
  const etapa = (recursos, ingredientes = []) => ({ processo: 'forno', ingredientes, recursos });
  // Pão de sal: 30 un de 65 g por assadeira 60x70 (5 × 6); forno de 8 assadeiras = 240 un = 15,6 kg por fornada.
  const formato60 = { utensilioId: 'u60', colunas: 5, linhas: 6 };
  const pao = { produtoId: 'p-pao', nome: 'Do zero', quantidadeBase: 240, pesoUnitarioG: 65, massaBaseId: 'p-massa', etapas: [etapa([{ patrimonioId: 'masseira', tempoMin: 15, acompanhamento: 1 }, { patrimonioId: 'forno', tempoMin: 25, acompanhamento: 0, principal: true }], [{ produtoId: 'p-massa', quantidade: 15.6, unidade: 'KG' }])] };
  assert.equal(D.validarFicha(pao), '');
  assert.equal(D.massaDaBase(pao), 15.6);
  assert.equal(D.capacidadeDoPrincipal(pao, { bem, formato: formato60, bens }).unidades, 240);
  // Mesmo forno, produto na assadeira 35x70 (15 un): pela equivalência, 16 assadeiras = 240 un.
  assert.equal(D.capacidadeDoPrincipal(pao, { bem, formato: { utensilioId: 'u35', colunas: 3, linhas: 5 }, bens }).unidades, 240);
  // Principal em peso (masseira 40 kg): 40 000 g ÷ 65 g = 615 un.
  const comMasseira = { ...pao, etapas: [etapa([{ patrimonioId: 'masseira', tempoMin: 15, acompanhamento: 1, principal: true }], pao.etapas[0].ingredientes)] };
  assert.equal(D.capacidadeDoPrincipal(comMasseira, { bem, bens }).unidades, 615);
  assert.deepEqual(D.avisosDaFicha(pao, { bem }), []);
  // Avisos: abaixo do mínimo da masseira, acima do máximo, peso fora da divisora, massa base fora dos ingredientes.
  assert.match(D.avisosDaFicha({ ...pao, quantidadeBase: 30 }, { bem }).join(' '), /abaixo do mínimo \(3 kg\)/);
  assert.match(D.avisosDaFicha({ ...pao, quantidadeBase: 1000 }, { bem }).join(' '), /passa do máximo \(40 kg\) e vira 2 batidas/);
  const comDivisora = { ...pao, pesoUnitarioG: 120, etapas: [etapa([{ patrimonioId: 'divisora', tempoMin: 5, acompanhamento: 1 }], pao.etapas[0].ingredientes)] };
  assert.match(D.avisosDaFicha(comDivisora, { bem }).join(' '), /fora da faixa do pedaço \(20 a 100 g\)/);
  assert.match(D.avisosDaFicha({ ...pao, etapas: [etapa([])] }, { bem }).join(' '), /massa base não está entre os ingredientes/);
  // Validação: dois principais, massa base = o próprio produto, peso zero.
  assert.match(D.validarFicha({ ...pao, etapas: [etapa([{ patrimonioId: 'forno', tempoMin: 1, acompanhamento: 0, principal: true }, { patrimonioId: 'masseira', tempoMin: 1, acompanhamento: 1, principal: true }])] }), /um só equipamento principal/);
  assert.match(D.validarFicha({ ...pao, massaBaseId: 'p-pao' }), /massa base é outro produto/);
  assert.match(D.validarFicha({ ...pao, pesoUnitarioG: 0 }), /peso por unidade/);
  assert.equal(D.validarFicha({ ...pao, massaBaseId: '', pesoUnitarioG: null }), '', 'ficha antiga, sem os campos novos, continua válida');
});

t('pedido entre unidades, motor de ciclo e cronograma (P-71 F4–F6, exemplos da especificação)', () => {
  // F4: modelo por unidade e regra entre a cozinha e a unidade.
  // O "com estoque" padrão vem da Ficha (3º parâmetro); a configuração extra guarda a conferência e o que muda por unidade.
  const c = { conferencia: '1', porUnidade: { franq: { comEstoque: false, conferencia: '2' }, filial: { conferencia: '' } } };
  assert.deepEqual(D.modeloDaUnidade(c, 'franq', true), { comEstoque: true, conferencia: '2', proprio: true }, 'P-76: vale o modelo da Ficha; o comEstoque da unidade não é mais lido');
  assert.deepEqual(D.modeloDaUnidade(c, 'filial', true), { comEstoque: true, conferencia: '1', proprio: false });
  assert.deepEqual(D.modeloDaUnidade(c, '', true), { comEstoque: true, conferencia: '1', proprio: false });
  assert.deepEqual(D.modeloDaUnidade({ ...c, comEstoque: true }, '', false), { comEstoque: false, conferencia: '1', proprio: false }, 'o comEstoque antigo da configuração não é mais lido');
  assert.deepEqual(D.modeloDaUnidade({ porUnidade: { x: { comEstoque: true } } }, 'x', false), { comEstoque: false, conferencia: 'nenhuma', proprio: false }, 'P-76: a unidade não sobrescreve mais o com estoque');
  const matriz = { id: 'm', vinculo: 'matriz' }; const franquia = { id: 'f', vinculo: 'franquia' }; const grupo = { id: 'g', vinculo: 'grupo' };
  const regras = D.regrasVinculo();
  assert.equal(D.tratamentoEntre(matriz, franquia, regras), 'compra_venda');
  assert.equal(D.tratamentoEntre(franquia, matriz, regras), 'compra_venda', 'a cozinha da franquia atendendo a matriz: vale o vínculo da franquia');
  assert.equal(D.tratamentoEntre(matriz, matriz, regras), '');
  assert.equal(D.tratamentoEntre(matriz, grupo, regras), 'a_definir');
  assert.equal(D.cozinhaAtende({ modelo: 'unificada', atende: ['m', 'f'] }, 'f'), true);
  assert.equal(D.cozinhaAtende({ modelo: 'individual', empresaId: 'm' }, 'f'), false);
  // F5: motor de ciclo. Massa do pão de sal (masseira 3 a 40 kg na ficha da massa); pão 65 g; bisnaga de queijo 65 g, mesma massa.
  const PD = require('../dist/producao/patrimonio-dominio.js');
  const bens = [
    PD.normalizar({ id: 'u60', nome: 'ASSADEIRA 60X70', categoria: 'UTS' }),
    PD.normalizar({ id: 'forno', nome: 'FORNO TURBO', categoria: 'MAC', ciclos: [{ tipo: 'discreto', unidade: 'UTS', utensilioId: 'u60', maximo: 8 }] }),
    PD.normalizar({ id: 'masseira', nome: 'MASSEIRA', categoria: 'MAC', ciclos: [{ tipo: 'discreto', unidade: 'KG', minimo: 3, maximo: 40 }] }),
  ];
  const bem = (id) => bens.find((b) => b.id === id);
  const fichas = {
    massa: { produtoId: 'massa', etapas: [{ processo: 'misturar', recursos: [{ patrimonioId: 'masseira', tempoMin: 15 }] }] },
    pao: { produtoId: 'pao', massaBaseId: 'massa', pesoUnitarioG: 65, etapas: [{ processo: 'assar', recursos: [{ patrimonioId: 'forno', tempoMin: 25, principal: true }] }] },
    bisnaga: { produtoId: 'bisnaga', massaBaseId: 'massa', pesoUnitarioG: 65, etapas: [{ processo: 'assar', recursos: [{ patrimonioId: 'forno', tempoMin: 25, principal: true }] }] },
  };
  // Regras da Ficha: os dois na assadeira 60x70 (30 un), forno de 8 assadeiras por ciclo = 240 un por fornada.
  const regrasFicha = { pao: regra({ produtoId: 'pao', equipamentoId: 'forno', utensilioPadraoId: 'u60', porUtensilio: 30, utensiliosPorCiclo: 8, minimo: 30 }),
    bisnaga: regra({ produtoId: 'bisnaga', equipamentoId: 'forno', utensilioPadraoId: 'u60', porUtensilio: 30, utensiliosPorCiclo: 8, minimo: 15 }) };
  const ctx = { ficha: (id) => fichas[id], regra: (id) => regrasFicha[id] || null, bem, bens, nome: (id) => ({ massa: 'MASSA PÃO DE SAL', pao: 'PÃO DE SAL', bisnaga: 'BISNAGA QUEIJO' })[id] };
  // 2 fornadas de pão (480 un) = 31,2 kg: cabem numa batida de 40 kg; no forno, 2 ciclos.
  let r = D.motorDeCiclo([{ produtoId: 'pao', quantidade: 480 }], ctx);
  assert.equal(r.grupos.length, 1);
  assert.deepEqual([r.grupos[0].nome, r.grupos[0].kg, r.grupos[0].batidas, r.grupos[0].abaixoDoMinimo], ['MASSA PÃO DE SAL', 31.2, 1, false]);
  assert.deepEqual(r.ciclos, [{ equipamentoId: 'forno', equipamento: 'FORNO TURBO', ciclos: 2, produtos: ['pao'] }]);
  assert.equal(r.grupos[0].produtos[0].utensilios, 16, '480 un em assadeira de 30 = 16 assadeiras');
  // Pão e bisnaga no mesmo forno dividem a fornada: 180 pães (0,75) + 30 bisnagas (0,125) = 0,875 de 1 fornada. Só informa (sem sugestão).
  const junto = D.motorDeCiclo([{ produtoId: 'pao', quantidade: 180 }, { produtoId: 'bisnaga', quantidade: 30 }], ctx);
  assert.deepEqual([junto.ciclos.length, junto.ciclos[0].ciclos, junto.ciclos[0].produtos], [1, 0.875, ['pao', 'bisnaga']]);
  assert.equal(D.fichaRegras().textoCiclos(junto.ciclos[0].ciclos), 'Isso equivale a 0,88 ciclos.');
  assert.ok(!('sugestoes' in junto) && !('bloqueios' in junto), 'P-72 resposta 3: o motor não sugere completar a fornada nem trava');
  assert.equal(D.textoGrupoMassa(r.grupos[0]), 'MASSA PÃO DE SAL: 31.2 kg em 1 batida (MASSEIRA 3 a 40 kg)');
  // 900 pães = 58,5 kg: 2 batidas.
  assert.equal(D.motorDeCiclo([{ produtoId: 'pao', quantidade: 900 }], ctx).grupos[0].batidas, 2);
  // 5 bisnagas sozinhas (0,325 kg) ficam abaixo do mínimo: o motor só informa; junto com o pão de sal, a mesma massa completa a batida.
  r = D.motorDeCiclo([{ produtoId: 'bisnaga', quantidade: 5 }], ctx);
  assert.equal(r.grupos[0].abaixoDoMinimo, true);
  r = D.motorDeCiclo([{ produtoId: 'bisnaga', quantidade: 5 }, { produtoId: 'pao', quantidade: 240 }], ctx);
  assert.deepEqual([r.grupos.length, r.grupos[0].kg, r.grupos[0].abaixoDoMinimo], [1, 15.925, false]);
  // Sem regra (fabricado sem a Etapa 1): o motor ainda soma a massa pela ficha técnica, mas não há ciclo da Ficha.
  assert.deepEqual(D.motorDeCiclo([{ produtoId: 'pao', quantidade: 240 }], { ...ctx, regra: () => null }).ciclos, []);
  // F6: cronograma. Duas ordens disputam o mesmo forno: a segunda espera.
  const ordens = [
    { id: 'o2', numero: 2, produtoId: 'b', janelaDe: '08:00', etapas: [{ numero: 1, processo: 'misturar', tempo: 10, recursos: [{ patrimonioId: 'masseira', cargoNome: 'PADEIRO' }] }, { numero: 2, processo: 'assar', tempo: 30, recursos: [{ patrimonioId: 'forno' }] }] },
    { id: 'o1', numero: 1, produtoId: 'a', janelaDe: '06:00', etapas: [{ numero: 1, processo: 'misturar', tempo: 15, recursos: [{ patrimonioId: 'masseira' }] }, { numero: 2, processo: 'assar', tempo: 25, recursos: [{ patrimonioId: 'forno' }] }] },
  ];
  const cr = D.cronograma(ordens, { inicioMin: 300 }); // começa às 05:00
  const de = (o, e) => cr.linhas.find((l) => l.ordemId === o && l.etapa === e);
  assert.deepEqual([de('o1', 1).inicioMin, de('o1', 1).fimMin, de('o1', 2).inicioMin, de('o1', 2).fimMin], [300, 315, 315, 340], 'a ordem da janela 06:00 vai primeiro');
  assert.deepEqual([de('o2', 1).inicioMin, de('o2', 2).inicioMin, de('o2', 2).fimMin], [315, 340, 370], 'a masseira e o forno esperam ficar livres');
  assert.equal(cr.fimMin, 370); assert.equal(D.horaDosMinutos(cr.fimPorOrdem.o1), '05:40'); assert.equal(D.horaDosMinutos(1500), '01:00 (+1d)');
  assert.deepEqual(de('o2', 1).cargos, ['PADEIRO']);
  assert.equal(D.minutosDaHora('06:30'), 390);
  // Etapa concluída não ocupa o cronograma.
  assert.equal(D.cronograma([{ ...ordens[1], etapas: [{ ...ordens[1].etapas[0], fim: 'x' }, ordens[1].etapas[1]] }], { inicioMin: 0 }).fimMin, 25);
});

t('cronograma com a equipe por cargo (pendência h da P-71)', () => {
  const etapa = (n, tempo, cargo, extra = {}) => ({ numero: n, processo: 'modelar', tempo, recursos: [{ cargoNome: cargo, acompanhamento: 1, ...extra }] });
  const ordens = [{ id: 'a', numero: 1, janelaDe: '06:00', etapas: [etapa(1, 30, 'PADEIRO')] }, { id: 'b', numero: 2, janelaDe: '06:00', etapas: [etapa(1, 30, 'Padeiro')] }];
  assert.equal(D.cronograma(ordens, { inicioMin: 0 }).fimMin, 30, 'sem equipe cadastrada, ninguém espera por gente');
  assert.equal(D.cronograma(ordens, { inicioMin: 0, equipe: { PADEIRO: 1 } }).fimMin, 60, 'um padeiro: a segunda espera');
  assert.equal(D.cronograma(ordens, { inicioMin: 0, equipe: { PADEIRO: 2 } }).fimMin, 30, 'dois padeiros: ao mesmo tempo');
  const comAlt = [ordens[0], { ...ordens[1], etapas: [etapa(1, 30, 'PADEIRO', { cargosAlternativos: [{ cargoNome: 'AJUDANTE' }] })] }];
  assert.equal(D.cronograma(comAlt, { inicioMin: 0, equipe: { PADEIRO: 1, AJUDANTE: 1 } }).fimMin, 30, 'padeiro OU ajudante: o ajudante assume');
  const semAcomp = [ordens[0], { ...ordens[1], etapas: [etapa(1, 30, 'PADEIRO', { acompanhamento: 0 })] }];
  assert.equal(D.cronograma(semAcomp, { inicioMin: 0, equipe: { PADEIRO: 1 } }).fimMin, 30, 'máquina sozinha (sem acompanhamento) não ocupa a pessoa');
});

t('achados da revisão (01/12/2026): mínimo por batida, cozinha sem empresa, massa antes do pão, masseira certa', () => {
  const PD = require('../dist/producao/patrimonio-dominio.js');
  const bens = [
    PD.normalizar({ id: 'm30', nome: 'MASSEIRA GRANDE', categoria: 'MAC', ciclos: [{ tipo: 'discreto', unidade: 'KG', minimo: 30, maximo: 40 }] }),
    PD.normalizar({ id: 'fornoVelho', nome: 'FORNO VELHO', categoria: 'MAC', capacidade: { valor: 20, unidade: 'KG' } }),
  ];
  const bem = (id) => bens.find((b) => b.id === id);
  const ficha = { produtoId: 'pao', pesoUnitarioG: 1000, etapas: [{ processo: 'assar', recursos: [{ patrimonioId: 'fornoVelho' }] }, { processo: 'misturar', recursos: [{ patrimonioId: 'm30' }] }] };
  const ctx = { ficha: () => ficha, bem, bens, nome: () => 'PÃO' };
  // 41 kg numa masseira de 30 a 40: 2 batidas de 20,5 kg, cada uma abaixo do mínimo (informação, não trava).
  const r = D.motorDeCiclo([{ produtoId: 'pao', quantidade: 41 }], ctx);
  assert.equal(r.grupos[0].masseira.nome, 'MASSEIRA GRANDE', 'a masseira é a da etapa de misturar, não o forno antigo com capacidade em kg');
  assert.deepEqual([r.grupos[0].batidas, r.grupos[0].kgPorBatida, r.grupos[0].abaixoDoMinimo], [2, 20.5, true]);
  assert.equal(D.textoGrupoMassa(r.grupos[0]), 'PÃO: 41 kg em 2 batidas de 20.5 kg (MASSEIRA GRANDE 30 a 40 kg)');
  assert.equal(D.motorDeCiclo([{ produtoId: 'pao', quantidade: 70 }], ctx).grupos[0].abaixoDoMinimo, false, '70 kg = 2 batidas de 35 kg: ok');
  // Catálogo único de processos (10/12/2026): a etapa nova guarda o id do catálogo; a empresa que já tinha "Misturar" com outro id também acha a masseira.
  const fichaNova = { ...ficha, etapas: [{ processo: 'proc-assar', recursos: [{ patrimonioId: 'fornoVelho' }] }, { processo: 'proc-misturar', recursos: [{ patrimonioId: 'm30' }] }] };
  assert.equal(D.motorDeCiclo([{ produtoId: 'pao', quantidade: 41 }], { ...ctx, ficha: () => fichaNova }).grupos[0].masseira.nome, 'MASSEIRA GRANDE', 'etapa com o id do catálogo');
  const daEmpresa = [{ id: 'proc-123', nome: 'MISTURAR', ativo: true }];
  const fichaEmpresa = { ...ficha, etapas: [{ processo: 'assar', recursos: [{ patrimonioId: 'fornoVelho' }] }, { processo: 'proc-123', recursos: [{ patrimonioId: 'm30' }] }] };
  assert.equal(D.motorDeCiclo([{ produtoId: 'pao', quantidade: 41 }], { ...ctx, ficha: () => fichaEmpresa, processos: daEmpresa }).grupos[0].masseira.nome, 'MASSEIRA GRANDE', 'Misturar da empresa (outro id), achado pelo par');
  // Cozinha cadastrada antes das empresas não trava os pedidos.
  assert.equal(D.cozinhaAtende({ modelo: 'unificada', empresaId: '', atende: [] }, 'f'), true);
  // A ordem da massa base vai antes e o pão do mesmo pedido espera por ela.
  const ordens = [
    { id: 'pao', numero: 2, pedidoId: 'p1', janelaDe: '06:00', etapas: [{ numero: 1, processo: 'assar', tempo: 20, recursos: [{ patrimonioId: 'forno' }] }] },
    { id: 'massa', numero: 1, pedidoId: 'p1', origem: 'massa_base', janelaDe: '06:00', etapas: [{ numero: 1, processo: 'misturar', tempo: 15, recursos: [{ patrimonioId: 'm30' }] }] },
  ];
  const cr = D.cronograma(ordens, { inicioMin: 0 });
  assert.deepEqual([cr.fimPorOrdem.massa, cr.linhas.find((l) => l.ordemId === 'pao').inicioMin, cr.fimPorOrdem.pao], [15, 15, 35]);
});

t('o forno com ciclo em assadeiras repete a fornada (01/12/2026)', () => {
  const PD = require('../dist/producao/patrimonio-dominio.js');
  const bens = [PD.normalizar({ id: 'u60', nome: 'A60', categoria: 'UTS', equivalencias: [{ utensilioId: 'u35', quantidade: 2 }] }), PD.normalizar({ id: 'u35', nome: 'A35', categoria: 'UTS' }),
    PD.normalizar({ id: 'forno', nome: 'FORNO', categoria: 'MAC', ciclos: [{ tipo: 'discreto', unidade: 'UTS', utensilioId: 'u60', maximo: 8 }] })];
  const bem = (id) => bens.find((b) => b.id === id);
  const ficha = { quantidadeBase: 240, etapas: [{ processo: 'assar', ingredientes: [], recursos: [{ patrimonioId: 'forno', tempoMin: 25, acompanhamento: 0 }] }] };
  const formato = { utensilioId: 'u60', colunas: 6, linhas: 5 };
  assert.equal(D.planoDaFicha(ficha, 240, bem, { formato, bens }).etapas[0].recursos[0].lotes, 1);
  const p480 = D.planoDaFicha(ficha, 480, bem, { formato, bens }).etapas[0];
  assert.deepEqual([p480.recursos[0].lotes, p480.tempo], [2, 50], '480 pães = 2 fornadas de 240 = 50 min');
  // Na assadeira menor (35x70, 15 por assadeira), o forno leva 16: 240 por fornada também.
  assert.equal(D.planoDaFicha(ficha, 480, bem, { formato: { utensilioId: 'u35', colunas: 3, linhas: 5 }, bens }).etapas[0].recursos[0].lotes, 2);
  assert.equal(D.planoDaFicha(ficha, 480, bem).etapas[0].recursos[0].lotes, 1, 'sem o formato (chamada antiga), não repete');
});

console.log('producao-dominio: ' + n + ' grupos de verificação ok');
