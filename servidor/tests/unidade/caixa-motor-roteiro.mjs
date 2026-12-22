// Caixa — o roteiro da prova de equivalência do motor (servidor/tests/unidade/caixa-motor.test.ts). Roda o MESMO passo a passo no motor
// antigo (dist/caixa/modulo.js, dados.js e inicio-vendas.js, guardado em caixa-motor-antigo.json) e no novo (shared/src/caixa/motor.ts):
// o que cada ação devolve e o estado inteiro em alguns pontos têm de sair iguais. Dados fictícios, como a demonstração.
// C: o motor (window.CicluzCaixa ou criarMotor). papel(p): troca o papel da conta que entrou ('administrador' ou 'operador').

const copia = (x) => (x === undefined ? null : JSON.parse(JSON.stringify(x)));

export function roteiro(C, papel) {
  const passos = [];
  const p = (nome, valor) => passos.push({ nome, valor: copia(valor) });
  const foto = (nome) => passos.push({ nome: 'estado: ' + nome, valor: copia(C.estado) });
  const e = C.estado;

  foto('inicial');
  p('moeda', [C.moeda(123456), C.moeda(-500), C.moeda(0)]);
  p('centavos', ['1.234,56', 'R$ 12,5', '12,345', '', 'abc', '10'].map((x) => C.centavos(x)));
  p('somarMin', [C.somarMin('06:13', 6), C.somarMin('00:10', -50), C.somarMin('23:50', 30)]);
  p('saldos iniciais', e.contas.map((c) => [c.id, C.saldoConta(c.id)]));
  p('malotes', C.malotes());
  p('malotePorLacre', [C.malotePorLacre(' 001 '), C.malotePorLacre('999')]);
  p('lacreExiste', [C.lacreExiste('fch-001'), C.lacreExiste('X')]);
  p('sem caixa', [C.bolsasLivres(), C.pendentesSemLacre(), C.sangriasDoCaixa(), C.resumo(), C.alertasDeComandas(), C.caixaPrincipal(), C.aCegas(), C.primeiraVendaPdv()]);
  p('sem lacre sem caixa', C.criarSemLacre({ destino: 'cx-1m', especie: 1000, moedas: 0, criadoPor: 'Gerente' }));
  p('caixas antes', C.caixas());
  p('pode', C.PERFIS.map(([perfil]) => { e.perfil = perfil; return ['operar', 'verSaldo', 'conferir', 'ajustarSaldo', 'mensagens'].map((a) => C.pode(a)); }));
  e.perfil = 'operador';

  // Mensagens da Gerência antes da abertura: as vigentes que alcançam o PDV chegam a quem abre.
  e.mensagens.push(
    { id: 'm1', texto: 'Para a empresa', alvoTipo: 'empresa', pdvs: [], entregas: [] },
    { id: 'm2', texto: 'Para o PDV 1', alvoTipo: 'pdvs', pdvs: [C.nomePdv(1)], entregas: [] },
    { id: 'm3', texto: 'Para o PDV 2', alvoTipo: 'pdvs', pdvs: [C.nomePdv(2)], entregas: [] },
    { id: 'm4', texto: 'Encerrada', alvoTipo: 'empresa', pdvs: [], entregas: [], encerrada: true },
    { id: 'm5', texto: 'Vencida', alvoTipo: 'empresa', pdvs: [], entregas: [], validade: '2020-01-01T00:00:00Z' },
  );
  C.abrirCaixa({
    maloteId: 'tr-001', contaId: 'cx-1m', pdv: C.nomePdv(1), turno: 'Manhã', responsavel: 'Operador Teste', valorInicial: 34000, divergencia: -1000,
    abertoEm: '06:13:48', lacreFechamento: 'FCH-001', maquininhaId: 'op-1/maq-1', maquininha: 'Stone · Balcão', codigo: 'CX-20261222-1M-001',
    grupoId: 'g-1', grupoNome: 'CAIXA PDV', subgrupoNome: '1M', usuarioId: 'u-1', colaboradorId: 'col-1', supervisor: 'Supervisor Teste',
    pelaPrimeiraVenda: true, aCegas: true,
  });
  foto('aberto');
  p('aberto: derivados', [C.resumo(), C.bolsasLivres(), C.pendentesSemLacre().map((t) => t.id), C.caixaPrincipal(), C.aCegas(), C.vendasDinheiro()]);
  p('aberto: comandas', C.alertasDeComandas());
  p('aberto: comandas de novo (não repete)', C.alertasDeComandas().historico.length);
  p('aberto: início das vendas', [C.primeiraVendaPdv(), C.compararFolha('06:15'), C.compararFolha('06:20'), C.compararFolha('6h'), C.totalSemCaixa(), C.totalSemCaixa('Dinheiro'), C.totalSemCaixa('Pix'), C.pisoCaixaAnterior(C.nomePdv(1))]);
  p('horaDeAbertura', C.horaDeAbertura({ primeira: '06:30:10', agora: '09:00:00', piso: 420 }));

  C.registrarSangria({ valor: 5000, especie: 4000, moedas: 1000, lacre: 'SNG-014', obs: 'Sangria do meio da manhã', responsavel: 'Operador Teste' });
  p('sangria', [C.sangriasDoCaixa(), C.bolsasLivres(), C.resumo()]);

  const saidas = [
    { tipo: 'outro', valor: 100, descricao: 'abc', forma: 'dinheiro' },
    { tipo: 'despesa', valor: 0, descricao: 'abc', forma: 'dinheiro' },
    { tipo: 'despesa', valor: 100, descricao: ' a ', forma: 'dinheiro' },
    { tipo: 'despesa', valor: 100, descricao: 'x'.repeat(121), forma: 'dinheiro' },
    { tipo: 'despesa', valor: 100, descricao: 'Gás', forma: 'pix' },
    { tipo: 'despesa', valor: 99999999, descricao: 'Muito alto', forma: 'dinheiro' },
    { tipo: 'despesa', valor: 1500, descricao: '  Gás de cozinha  ', forma: 'dinheiro' },
    { tipo: 'mercadoria', valor: 2000, descricao: 'Leite do vizinho', forma: 'outra' },
    { tipo: 'retirada', valor: 700, descricao: 'Troco do café', forma: 'dinheiro' },
  ];
  p('saídas', saidas.map((s) => C.registrarSaida(s)));
  papel('operador');
  p('corrigir sem ser administrador', [C.corrigirSaida('sd-001', { ...saidas[6], valor: 1200, ciente: true }), C.cancelarSaida('sd-001', true), C.ehAdministrador()]);
  papel('administrador');
  p('corrigir', [
    C.corrigirSaida('sd-999', { ...saidas[6], ciente: true }),
    C.corrigirSaida('sd-001', { ...saidas[6], ciente: false }),
    C.corrigirSaida('sd-001', { tipo: 'despesa', valor: 0, descricao: 'Gás', forma: 'dinheiro', ciente: true }),
    C.corrigirSaida('sd-001', { tipo: 'despesa', valor: 99999999, descricao: 'Gás', forma: 'dinheiro', ciente: true }),
    C.corrigirSaida('sd-001', { tipo: 'mercadoria', valor: 1200, descricao: ' Gás certo ', forma: 'dinheiro', ciente: true }),
    C.cancelarSaida('sd-002', false),
    C.cancelarSaida('sd-002', true),
    C.cancelarSaida('sd-002', true),
    C.corrigirSaida('sd-002', { ...saidas[7], ciente: true }),
    C.ehAdministrador(),
  ]);
  p('depois das saídas', [C.resumo(), e.turno.saidas]);

  const pendente = C.pendentesSemLacre()[0];
  C.resolverRecebimento(pendente.id, true);
  p('reforço recebido', C.resumo());
  p('sem lacre com caixa', C.criarSemLacre({ destino: 'cx-1m', especie: 2000, moedas: 500, observacao: 'Mais troco', criadoPor: 'Gerente' }));
  C.resolverRecebimento(C.pendentesSemLacre()[0].id, false);
  p('sem lacre recusado', [C.resumo(), C.pendentesSemLacre()]);

  e.perfil = 'tesoureiro';
  p('quemOpera', C.quemOpera());
  p('transferências', [
    C.criarTransferencia({ origem: 'cofre', destino: 'cofre', especie: 100, moedas: 0 }),
    C.criarTransferencia({ origem: 'cofre', destino: 'troco', especie: 0, moedas: 0 }),
    C.criarTransferencia({ origem: 'troco', destino: 'cofre', especie: 99999999, moedas: 0 }),
    C.criarTransferencia({ origem: 'cofre', destino: 'troco', especie: 100000, moedas: 2500, observacao: 'Troco da semana' }),
  ]);
  const comum = e.transferencias.find((t) => t.tipo === 'comum');
  const sangria = e.transferencias.find((t) => t.tipo === 'sangria');
  p('conferências', [
    C.conferirTransferencia('nao-existe', { especie: 0, moedas: 0, lacre: '' }),
    C.conferirTransferencia(e.transferencias.find((t) => t.tipo === 'sem_lacre').id, { especie: 0, moedas: 0, lacre: '' }),
    C.conferirTransferencia('tr-001', { especie: 0, moedas: 0, lacre: '' }),
    C.conferirTransferencia(comum.id, { especie: 0, moedas: 0, lacre: '' }),
    C.conferirTransferencia(sangria.id, { especie: 4000, moedas: 1000, lacre: 'SNG-015' }),
    C.recusarConferencia(sangria.id, { motivo: '  ', especie: 4000, moedas: 1000, lacre: 'SNG-014' }),
    C.recusarConferencia(sangria.id, { motivo: 'Lacre trocado', especie: 4000, moedas: 1000, lacre: 'SNG-015' }),
    C.recusarConferencia(sangria.id, { motivo: 'Sobrou', especie: 6000, moedas: 0, lacre: 'SNG-014', encerrar: true }),
    C.recusarConferencia(sangria.id, { motivo: '  Faltou dinheiro ', especie: 3000, moedas: 500, lacre: 'SNG-014', encerrar: true }),
    C.recusarConferencia('tr-001', { motivo: 'x', especie: 0, moedas: 0, lacre: '' }),
    C.conferirTransferencia('tr-090', { especie: 41200, moedas: 0, lacre: ' FCH-090 ' }),
    C.recusarConferencia('tr-091', { motivo: 'Sobra confirmada', especie: 40000, moedas: 0, lacre: 'FCH-091', encerrar: true, sobraConfirmada: true }),
  ]);
  foto('depois das conferências');

  e.perfil = 'operador';
  p('ajuste sem ser tesoureiro', C.ajustarSaldo('troco', 1000, 'Motivo longo'));
  e.perfil = 'tesoureiro';
  p('ajustes', [
    C.ajustarSaldo('troco', null, 'Motivo longo'),
    C.ajustarSaldo('troco', 1000, ' abc '),
    C.ajustarSaldo('troco', C.saldoConta('troco'), 'Motivo longo'),
    C.ajustarSaldo('troco', 700000, '  Contagem do cofre de troco  '),
  ]);
  p('saldos depois', e.contas.map((c) => [c.id, C.saldoConta(c.id)]));
  e.perfil = 'operador';

  p('caixas com o vivo', [C.caixas(), C.caixasAbertos().map((c) => c.id)]);
  e.turno.paradas.push({ desde: '07:00', ate: '07:10', motivos: ['Teste'], outro: '' });
  C.iniciarFechamento();
  foto('em fechamento');
  const f = e.fechamento;
  const tentativas = [];
  const tenta = () => tentativas.push(C.fecharCaixa({ lacre: f.lacre, observacao: f.observacao }));
  e.turno.pdvLigado = false; tenta(); e.turno.pdvLigado = true;
  f.lacre = 'FCH-000'; tenta(); f.lacre = 'FCH-001';
  tenta();
  f.folhaFechamento = { nome: 'folha.jpg' }; tenta();
  f.relatorioGerado = true; tenta();
  const esperado = C.resumo().saldo;
  f.contagem.registrada = { especie: esperado - 1200, moedas: 200, total: esperado - 1000, esperado, diferenca: -1000, correcoes: [{ de: 1, para: 2 }] };
  tenta();
  f.maq.itens[0].comprovante = { nome: 'maq.jpg' };
  f.maq.itens[0].valores = { credito: '128,10', debito: '42,00', pix: '1,234', voucher: '24,90' };
  f.maq.itens.push({ id: 'op-1/maq-2', rotulo: 'Stone · Reserva', comprovante: { nome: 'maq2.jpg' }, valores: { credito: '10,00', debito: '', pix: '5,00', voucher: '0' }, desde: '08:00', motivo: 'Bateria' });
  p('soma das maquininhas', C.somaMaquininhas(f.maq));
  tenta();
  f.observacao = '  Faltou R$ 10,00  ';
  tenta();
  f.quebraAceita = { valor: 999, em: '09:30:00' }; tenta();
  p('pode aceitar a quebra', C.podeAceitarQuebra());
  f.quebraAceita = { valor: 1000, em: '09:30:00' };
  f.folha.campos = { credito: '1,00' }; f.folha.correcao = '  ajuste  '; f.folha.periodoDe = '06:13';
  f.gerente = 'Gerente Teste'; f.gerenteId = 'g-9';
  tenta();
  p('fechar', tentativas);
  foto('fechado');
  p('fechados', [C.caixas().length, e.fechamentos.map((h) => [h.id, C.situacaoDe(h), C.ROTULO_SITUACAO[C.situacaoDe(h)], C.TOM_SITUACAO[C.situacaoDe(h)]])]);
  p('aceitar a quebra', [C.aceitarQuebra('x'), C.aceitarQuebra('cx-90'), C.aceitarQuebra(e.fechamentos[0].id), C.aceitarQuebra('cx-91', '10:00:00'), C.aceitarQuebra('cx-91')]);
  p('fecharCaixa fechado', C.fecharCaixa({ lacre: 'FCH-001' }));
  p('saldos no fim', e.contas.map((c) => [c.id, C.saldoConta(c.id)]));
  let reiniciou = 0;
  C.aoReiniciar(() => { reiniciou += 1; });
  const mesmo = C.estado;
  C.reiniciar();
  p('reiniciar', [reiniciou, mesmo === C.estado]);
  foto('recomeçado');
  return passos;
}
