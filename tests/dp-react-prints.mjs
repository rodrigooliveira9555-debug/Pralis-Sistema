// Prova de "design idêntico" das telas do DP que passam para React (ilha React dentro do site; servidor/telas-site/README.md).
// Tira prints da tela inteira em 1440/1024/768/390, nos temas Luz e Sombra, em cada estado da tela, e guarda também o HTML da view e
// da janela aberta. Rode ANTES da troca (na main) e DEPOIS (na branch) e compare as duas pastas.
//   node tests/dp-react-prints.mjs <pasta>                → grava <pasta>/<estado>-<largura>-<tema>.png e .html
//   node tests/dp-react-prints.mjs --comparar <antes> <depois> [<saida>] → compara pixel a pixel e o HTML de cada par e monta
//                                                            <saida>/index.html com os pares lado a lado
// Ruído do próprio Chrome: duas rodadas do MESMO código já diferem em ~20 pixels de serrilhado nos cantos arredondados (diferença
// pequena de cor). Por isso a comparação conta à parte os pixels com diferença acima de LIMITE (visível) e exige o HTML idêntico.
// O HTML é comparado com os atributos de cada tag em ordem alfabética: o React grava o "type" dos <input> depois dos outros
// atributos, e a ordem dos atributos não muda CSS nem comportamento. Tags, textos, classes e valores têm de ser iguais.
// A API é FINGIDA (o mesmo contrato de tests/checklist-telas.mjs e tests/desligamento-telas.mjs). Dados fictícios. Os cliques são
// feitos pelo DOM (element.click()), sem mover o mouse, para nenhum estado de passar o mouse entrar no print.
import fs from 'node:fs';
import path from 'node:path';

/** Põe os atributos de cada tag em ordem alfabética (o HTML vem do outerHTML do Chrome: atributos sempre com aspas duplas). */
function ordenarAtributos(html) {
  return html.replace(/<([a-zA-Z][\w-]*)((?:\s+[^\s=>]+(?:="[^"]*")?)+)\s*(\/?)>/g, (_, tag, attrs, fecha) => {
    const lista = attrs.match(/[^\s=>]+(?:="[^"]*")?/g) || [];
    return `<${tag} ${lista.sort().join(' ')}${fecha}>`;
  });
}
import { abrirNavegador } from './navegador.mjs';
import { iniciar, SESSAO_LOCAL } from './servidor.mjs';

// SO_LARGURAS e SO_TEMAS (separados por vírgula) repartem a rodada em partes que correm ao mesmo tempo; sem eles, tudo.
const LARGURAS = (process.env.SO_LARGURAS || '1440,1024,768,390').split(',').map(Number);
const TEMAS = (process.env.SO_TEMAS || 'luz,sombra').split(',');
const ALTURA = 3200;
const LIMITE = 48;
const HOJE = '2026-12-08';
const agora = '2026-12-08T10:00:00.000Z';

// ---------- API fingida ----------
const desligamento = (id, situacao, extra = {}) => ({
  id, situacao, iniciadoEm: '2026-12-01T10:00:00.000Z', dataDesligamento: null, observacoes: '', exameId: null,
  concluidoEm: null, canceladoEm: null, versao: 1, ...extra,
});
const pessoa = (id, nome, situacao, cpf, admissao) => ({
  id, nome, situacao, turno: 'Manhã', versao: 1, criadoEm: '2026-10-01T10:00:00Z', posto: null,
  contato: { cpfMascarado: '•••.' + cpf.slice(3, 6) + '.' + cpf.slice(6, 9) + '-••', whatsapp: '32999990001', email: null, nascimento: '1990-05-10' },
  cpf, admissao,
});
const periodo = (inicio, fim, observacoes) => ({ inicio, fim, dias: (Date.parse(fim) - Date.parse(inicio)) / 864e5 + 1, cancelado: false, observacoes, decisao: null, decididoEm: null, versao: 1, criadoEm: agora, atualizadoEm: agora });
const aprovado = { inicio: '2026-11-01', fim: '2026-11-15', dias: 15, cancelado: false, observacoes: '', decisao: 'aprovado', decididoEm: '2026-11-16T10:00:00Z', versao: 2, criadoEm: agora, atualizadoEm: agora };
const dadosExame = { empresa: { nome: '', cnpj: '', autorizador: '', telefoneAutorizador: '' }, pessoa: { nascimento: '', cpf: '', rg: '', setor: '', cargo: '', admissao: '' }, mudanca: { setor: '', cargo: '', cbo: '' }, whatsapp: '', complementar: '', complementares: [], unidade: '', encaminhador: { nome: '', data: '' }, preparadoEm: null, aso: null };
const exame = (id, colaboradorId, tipo, agenda, resultado, extra = {}) => ({ id, colaboradorId, tipo, agenda, data: '2026-12-08', hora: '08:00', resultado, resultadoEm: resultado === 'aguardando' ? null : agora, versao: 1, criadoEm: agora, atualizadoEm: agora, dados: dadosExame, ...extra });
// Exames: uma guia completa (mudança de função, complementares, prestador pela chave antiga CENTRO) e um periódico sem data.
const guiaCompleta = { ...dadosExame, empresa: { nome: 'Comercial tudinupao LTDA', cnpj: '08351168000153', autorizador: 'Dora DP', telefoneAutorizador: '32988887777' },
  pessoa: { nascimento: '1990-05-10', cpf: '39053344705', rg: 'MG-12.345.678', setor: 'Caixa', cargo: 'OPERADOR DE CAIXA', admissao: '2026-10-11' },
  mudanca: { setor: 'Padaria', cargo: 'PADEIRO', cbo: '8483-05' }, whatsapp: '32999990001', complementar: 'SIM', complementares: ['Audiometria', 'Hemograma'],
  unidade: 'CENTRO', encaminhador: { nome: 'Dora DP', data: '2026-12-08' } };
// Prestador fixo (o site semeia o AcessaMed+ com ids sorteados; fixos, o HTML dos prints não muda de uma rodada para a outra).
const PRESTADORES = { version: 1, seeded: true, providers: [{ id: 'pr1', name: 'AcessaMed+ Trabalho', service: 'Medicina do Trabalho', phone: '(32) 3031-6269', mobile: '(32) 99813-4294', site: 'www.acessamedmais.com.br',
  hours: 'Horário de atendimento: de segunda a sexta-feira, das 7h às 19h.', notes: 'Pagamento: boleto bancário.', active: true, createdAt: agora, history: [],
  addresses: [{ id: 'en1', label: 'Centro', street: 'Av. Getúlio Vargas, 209 e 245', city: 'Juiz de Fora — MG', legacyKey: 'CENTRO', active: true }, { id: 'en2', label: 'Benfica', street: 'R. Martins Barbosa, 175', city: 'Juiz de Fora — MG', legacyKey: 'BENFICA', active: true }] }] };
// Áreas, setores e subsetores (a mesma árvore que dist/org-units.js semeia com ids sorteados): aqui com ids fixos, para o HTML dos
// prints não mudar de uma rodada para a outra.
const ARVORE = (() => {
  const PDF = [['Gestão', '#7c3aed', [['Direção Geral'], ['Gerência Geral']]], ['Comercial', '#a16207', [['Compras'], ['Marketing']]],
    ['Operação de Loja', '#2563eb', [['Caixa', ['Principal', 'Secundário']], ['Atendimento', ['Copa', 'Mesa']], ['Reposição'], ['Limpeza']]],
    ['Operação de Produção', '#c2410c', [['Panificação'], ['Confeitaria']]], ['Gestão de Pessoas', '#b91c1c', [['RH'], ['Departamento Pessoal']]]];
  let n = 0;
  const no = (name, color, filhos = []) => ({ id: 'o' + ++n, identityMode: 'text', sigla: Array.from(name.replace(/[^\p{L}\p{N}]/gu, '')).slice(0, 3).join(''), name, color, children: filhos });
  return PDF.map(([a, cor, setores]) => { const area = no(a, cor); area.children = setores.map(([s, subs]) => { const setor = no(s, cor); setor.children = (subs || []).map((x) => no(x, cor)); return setor; }); return area; });
})();
const LOJA = 'location:' + ARVORE.find((a) => a.name === 'Operação de Loja').id;
// Ficha de Cargos: o Faxineiro vinculado à Operação de Loja, sem ficha e com uma entrega. O site acrescenta sozinho o Operador de Caixa
// com a ficha de referência (seedCashier), na mesma área.
const FICHAS = { areas: [{ id: 'profile:pa1', name: 'Área do teste' }], cards: {},
  roles: [{ id: 'rf1', areaId: LOJA, areaName: 'Operação de Loja', sourceId: 'ref:0', jobName: 'Faxineiro', cbo: '5143-20', mission: 'Manter a loja limpa e organizada', autonomy: 'Pede material ao gerente', required: ['q1', 'q2'] }],
  requirements: [{ id: 'q1', areaId: LOJA, group: 'individual', text: 'Limpar a área de vendas' }, { id: 'q2', areaId: LOJA, group: 'behavior', text: 'Capacidade de ouvir' }] };
// Horários e Escalas (22/12/2026): os modelos (documento do servidor) e os vínculos do aparelho. Carla tem horário com outro já programado,
// horários alternativos, dias lançados e histórico; Davi segue no cadastro antigo (horário e escala separados); Eva, num horário desativado.
const JORNADA = (id, name, padrao, dias, extra = {}) => ({ id, name, type: 'Dias fixos da semana', active: true, notes: '', unitIds: [], createdAt: agora, history: [], padrao, dias,
  modelo: { nome: name, sigla: 'T', escala: '5x2', dias: Object.keys(dias), entrada: padrao.start, saida: padrao.end, intervaloInicio: padrao.breakStart, intervaloMin: padrao.breakStart ? 60 : 0, porDia: {}, cargaSemanal: 40 }, ...extra });
const H_MANHA = { start: '08:00', end: '17:00', breakStart: '12:00', breakEnd: '13:00' }, H_TARDE = { start: '13:00', end: '22:00', breakStart: '17:00', breakEnd: '18:00' }, H_NOITE = { start: '22:00', end: '06:00', breakStart: '', breakEnd: '' };
const HORARIOS = { version: 1, jornadas: [
  JORNADA('hr-m', 'Manhã Teste', H_MANHA, { 1: H_MANHA, 2: H_MANHA, 3: H_MANHA, 4: H_MANHA, 5: H_MANHA, 6: { start: '08:00', end: '12:00', breakStart: '', breakEnd: '' } }),
  JORNADA('hr-t', 'Tarde da Loja', H_TARDE, { 0: H_TARDE, 2: H_TARDE, 3: H_TARDE, 4: H_TARDE, 5: H_TARDE, 6: H_TARDE }, { unitIds: [LOJA.slice(9)] }),
  JORNADA('hr-n', 'Noite Teste', H_NOITE, { 1: H_NOITE, 2: H_NOITE, 3: H_NOITE }, { active: false }),
], shifts: [{ id: 'tu-1', name: 'Turno antigo', start: '06:00', end: '14:00', breakStart: '10:00', breakEnd: '10:30', active: true }], scales: [{ id: 'es-1', name: 'Escala antiga', type: 'Dias fixos da semana', days: [1, 2, 3, 4, 5, 6], active: true }] };
const VINCULO = (id, personId, kind, modelId, from, snapshot, brk = ['', '']) => ({ id, personId, kind, modelId, from, breakStart: brk[0], breakEnd: brk[1], snapshot, createdAt: from + 'T10:00:00.000Z' });
const RETRATO = (id) => { const j = HORARIOS.jornadas.find((x) => x.id === id); return { name: j.name, type: j.type, padrao: j.padrao, dias: j.dias, unitIds: j.unitIds }; };
const ESCALAS = { version: 1, shifts: [], scales: [], jornadas: [],
  links: [VINCULO('vi-1', 'c3', 'jornada', 'hr-m', '2026-12-01', RETRATO('hr-m'), ['12:30', '13:30']), VINCULO('vi-2', 'c3', 'jornada', 'hr-t', '2026-12-21', RETRATO('hr-t')),
    VINCULO('vi-3', 'c4', 'shift', 'tu-1', '2026-11-02', { name: 'Turno antigo', start: '06:00', end: '14:00', breakStart: '10:00', breakEnd: '10:30' }), VINCULO('vi-4', 'c4', 'scale', 'es-1', '2026-11-02', { name: 'Escala antiga', type: 'Dias fixos da semana', days: [1, 2, 3, 4, 5, 6] }),
    VINCULO('vi-5', 'c5', 'jornada', 'hr-n', '2026-10-15', RETRATO('hr-n'))],
  exceptions: [{ id: 'ex-1', personId: 'c4', date: '2026-11-20', kind: 'Folga', scaleId: 'es-1', note: 'Troca com a Carla', createdAt: agora }, { id: 'ex-2', personId: 'c4', date: '2026-11-21', kind: 'Troca de folga', scaleId: 'es-1', note: '', createdAt: agora, cancelledAt: agora }],
  sets: [{ id: 'se-1', personId: 'c3', from: '2026-12-01', alt2: 'hr-t', alt3: '', sunday: 'tu-1', holiday: 'hr-t', createdAt: agora, by: 'Dora DP' }],
  holidays: [{ id: 'fe-1', date: '2026-12-25', name: 'Natal', createdAt: agora }, { id: 'fe-2', date: '2026-12-08', name: 'Padroeira', createdAt: agora }, { id: 'fe-3', date: '2026-12-31', name: 'Cancelado', createdAt: agora, cancelledAt: agora }],
  days: { c3: { '2026-12-07': { work: true, slot: 'alt2', note: 'Cobriu a tarde', at: agora, by: 'Dora DP' }, '2026-12-09': { work: false, slot: 'main', note: '', at: agora, by: 'Dora DP' } } },
  dayLog: [{ id: 'lo-1', personId: 'c3', date: '2026-12-07', before: { work: true, slot: 'main', note: '', explicit: false }, after: { work: true, slot: 'alt2', note: 'Cobriu a tarde' }, at: agora, by: 'Dora DP' }, { id: 'lo-2', personId: 'c3', date: '2026-12-09', before: { work: true, slot: 'alt3', note: '', explicit: true }, after: { work: false, slot: 'main', note: '' }, at: '2026-12-08T11:00:00.000Z', by: '' }] };
const EXAMES_CARGO = { cargos: [{ cargoChave: 'ref:0', periodicidadeMeses: 12, complementares: ['Audiometria', 'Hemograma'], observacao: 'Conforme o PCMSO', versao: 1 }], avisoDias: 30 };

function api() {
  const colaboradores = [
    pessoa('c1', 'Ana Teste', 'candidato', '52998224725', { periodoTeste: aprovado, completoEm: '2026-11-20T10:00:00Z', ativadoEm: null }),
    pessoa('c2', 'Bruno Teste', 'candidato', '11144477735', { periodoTeste: null, completoEm: null, ativadoEm: null }),
    pessoa('c3', 'Carla Teste', 'ativo', '39053344705', { periodoTeste: null, completoEm: '2026-10-10T10:00:00Z', ativadoEm: '2026-10-11T10:00:00Z', desligamento: null }),
    pessoa('c4', 'Davi Teste', 'ativo', '86288366757', { periodoTeste: null, completoEm: '2026-10-10T10:00:00Z', ativadoEm: '2026-10-11T10:00:00Z', desligamento: desligamento('d4', 'andamento') }),
    pessoa('c5', 'Eva Teste', 'inativo', '71428793860', { periodoTeste: null, completoEm: '2026-10-10T10:00:00Z', ativadoEm: '2026-10-11T10:00:00Z', desligamento: desligamento('d5', 'concluido', { dataDesligamento: '2026-12-03', concluidoEm: '2026-12-03T12:00:00Z', versao: 2 }) }),
    // Período de Teste: um em andamento, um com o prazo vencido (gera aviso) e c2 apto sem período (aparece para registrar).
    pessoa('c6', 'Fábio Teste', 'candidato', '45317828791', { periodoTeste: periodo('2026-12-01', '2026-12-20', 'Acompanhar na padaria do centro'), completoEm: null, ativadoEm: null }),
    pessoa('c7', 'Gina Teste', 'candidato', '82868577150', { periodoTeste: periodo('2026-11-10', '2026-11-24', ''), completoEm: null, ativadoEm: null }),
  ];
  const exames = [exame('ex1', 'c1', 'admissional', 'realizado', 'apto'), exame('ex4', 'c4', 'demissional', 'agendado', 'aguardando'),
    exame('ex2', 'c2', 'admissional', 'realizado', 'apto'), exame('ex6', 'c6', 'admissional', 'realizado', 'apto'), exame('ex7', 'c7', 'admissional', 'realizado', 'apto'),
    exame('ex8', 'c3', 'mudanca_funcao', 'agendado', 'aguardando', { data: '2026-12-15', hora: '09:30', dados: guiaCompleta }),
    exame('ex9', 'c3', 'periodico', 'pendente', 'aguardando', { data: null, hora: null })];
  const responsaveis = [{ id: 'u1', nome: 'Dora DP' }, { id: 'u2', nome: 'Edu Gerente' }];
  const item = (colaboradorId, processo, i, extra) => ({ colaboradorId, processo, item: i, situacao: null, concluidoEm: null, responsavelId: null, prazo: null, observacao: '', versao: 1, atualizadoEm: agora, ...extra });
  const itens = [
    item('c1', 'admissao', 'capacitacao', { situacao: 'entregue', concluidoEm: '2026-12-05', responsavelId: 'u1', observacao: 'Turma da manhã' }),
    item('c1', 'admissao', 'documentos', { responsavelId: 'u2', prazo: '2026-12-01' }),
    item('c4', 'demissao', 'patrimonio', { responsavelId: 'u1', prazo: '2026-12-20', observacao: 'Crachá com o gerente' }),
  ];
  // Quadro de Lotação: Carla ocupa a vaga da manhã do caixa (as outras ficam em aberto).
  colaboradores[2].posto = { postoId: 'm', inicio: '2026-12-01', posto: null, localNome: null };
  const lista = { hoje: HOJE, podeVer: true, podeEditar: true, podeVerSaude: true, colaboradores };
  return (metodo, url) => {
    const partes = url.pathname.split('/').filter(Boolean);
    if (metodo !== 'GET') return [404, { title: 'Só leitura nos prints.', status: 404, code: 'NOT_FOUND' }];
    // Só a lista: as rotas de uma pessoa (cadastro completo, treinamentos) respondem 404 e a ficha mostra o aviso.
    if (partes[2] === 'colaboradores' && partes.length === 3) return [200, { ok: true, data: lista }];
    if (partes[2] === 'exames') return [200, { ok: true, data: { hoje: HOJE, exames } }];
    if (partes[2] === 'exames-cargo') return [200, { ok: true, data: EXAMES_CARGO }];
    if (partes[2] === 'checklist') return [200, { ok: true, data: { itens: itens.filter((i) => i.processo === url.searchParams.get('processo')), responsaveis } }];
    return [404, { title: 'Rota não fingida.', status: 404, code: 'NOT_FOUND' }];
  };
}

// ---------- Estados de cada tela ----------
// abrir: função global que abre a tela; pessoa: abre já com ela; clicar: botões (rótulo ou texto) clicados em ordem; janela: espera
// uma <dialog> aberta.
const ESTADOS = [
  { nome: 'admissao-lista', view: 'admission-view', abrir: 'showAdmission' },
  { nome: 'admissao-ficha', view: 'admission-view', abrir: 'showAdmission', clicar: ['Ver checklist de Ana Teste'] },
  { nome: 'admissao-janela-item', view: 'admission-view', abrir: 'showAdmission', clicar: ['Ver checklist de Ana Teste', 'Editar Capacitação inicial'], janela: true },
  { nome: 'admissao-janela-etapa', view: 'admission-view', abrir: 'showAdmission', clicar: ['Ver checklist de Ana Teste', 'Editar Colaborador ativado'], janela: true },
  { nome: 'desligamento-lista', view: 'dismissal-view', abrir: 'showDismissal' },
  { nome: 'desligamento-andamento', view: 'dismissal-view', abrir: 'showDismissal', clicar: ['Ver checklist de Davi Teste'] },
  { nome: 'desligamento-concluir', view: 'dismissal-view', abrir: 'showDismissal', clicar: ['Ver checklist de Davi Teste', 'Concluir desligamento'], janela: true },
  { nome: 'desligamento-ativo', view: 'dismissal-view', abrir: 'showDismissal', pessoa: 'c3' },
  { nome: 'desligamento-iniciar', view: 'dismissal-view', abrir: 'showDismissal', pessoa: 'c3', clicar: ['Iniciar desligamento'], janela: true },
  // Período de Teste: os avisos de prazo ficam num role=status que não esvazia; "pronto" é a frase do histórico.
  ...[
    { nome: 'periodo-lista' },
    { nome: 'periodo-novo', clicar: ['Registrar período de teste de um candidato'], janela: true },
    { nome: 'periodo-editar', clicar: ['Editar período'], janela: true },
    { nome: 'periodo-detalhes', clicar: ['Visualizar detalhes'], janela: true },
    { nome: 'periodo-aprovar', clicar: ['Aprovar Continuidade'], janela: true },
    { nome: 'periodo-pessoa', pessoa: 'c6', janela: true },
  ].map((e) => ({ view: 'trial-view', abrir: 'showTrial', pronto: '#trial-view .uniforms-history p.profiles-note', ...e })),
  // Cadastro Colaborador: a lista, as janelas de ativar e reativar, a ficha de cada situação e o acompanhamento da admissão.
  ...[
    { nome: 'colab-lista' },
    { nome: 'colab-ativar', clicar: ['Ativar Colaborador'], janela: true },
    { nome: 'colab-reativar', clicar: ['Reativar colaborador'], janela: true },
    { nome: 'colab-ficha-ativo', pessoa: 'c3' },
    { nome: 'colab-ficha-desligamento', pessoa: 'c4' },
    { nome: 'colab-ficha-inativo', pessoa: 'c5' },
    { nome: 'colab-ficha-candidato', pessoa: 'c6' },
    { nome: 'colab-acompanhamento', clicar: ['Acompanhamento da admissão'] },
    { nome: 'colab-acompanhamento-pessoa', clicar: ['Acompanhamento da admissão', 'Ver acompanhamento de Fábio Teste'] },
  ].map((e) => ({ view: 'collaborators-view', abrir: 'showCollaborators', pronto: e.nome.startsWith('colab-ficha') ? '#collaborators-view .people-file-top' : '#collaborators-view [role=status]', ...e })),
  { nome: 'lotacao', view: 'quadro-lotacao', abrir: 'showQuadroLotacao', pronto: '#quadro-lotacao .compras-lista' },
  // Exames Ocupacionais: o histórico com os exames por cargo, a guia (nova, com a pessoa, editando, com o menu de envio) e as janelas.
  ...[
    { nome: 'exames-lista' },
    { nome: 'exames-novo', clicar: ['Novo encaminhamento de exame ocupacional'], janela: true },
    { nome: 'exames-pessoa', pessoa: 'c2', janela: true },
    { nome: 'exames-editar', clicar: ['Editar exame'], janela: true },
    { nome: 'exames-enviar', clicar: ['Editar exame', 'Enviar'], janela: true },
    { nome: 'exames-detalhes', clicar: ['Visualizar detalhes'], janela: true },
    { nome: 'exames-resultado', clicar: ['Registrar Resultado'], janela: true },
    { nome: 'exames-excluir', clicar: ['Excluir exame'], janela: true },
    { nome: 'exames-cargo', clicar: ['Editar exames de Ajudante'], janela: true },
  ].map((e) => ({ view: 'exams-view', abrir: 'showExams', pronto: '#exams-view .exams-cargo table', ...e })),
  // Relatório de Exames: o quadro escolhido fica de uma abertura para a outra (como no antigo), por isso a ordem importa.
  ...[
    { nome: 'relatorio-pendentes' },
    { nome: 'relatorio-proximos', clicar: ['Agendamentos próximos'] },
    { nome: 'relatorio-realizados', clicar: ['Exames realizados'] },
    { nome: 'relatorio-fechado', clicar: ['Exames realizados'] },
  ].map((e) => ({ view: 'exams-report-view', abrir: 'showExamsReport', pronto: '#exams-report-view .exams-alerts', ...e })),
  // Ficha de Cargos: a área escolhida, a ordem e o filtro da Matriz e a busca ficam de uma abertura para a outra (como no antigo), por
  // isso a ordem importa: o quadro vazio primeiro e a busca aberta por último.
  ...[
    { nome: 'fichas-vazio' },
    { nome: 'fichas-quadro', escolher: ['Área do quadro', 'Operação de Loja'] },
    // A busca logo depois do quadro: no antigo, depois de abrir um cargo ou a Matriz o site apagava o campo e a lupa parava (corrigido no React).
    { nome: 'fichas-busca', clicar: ['Buscar exigência'] },
    { nome: 'fichas-busca-fechada', clicar: ['Buscar exigência'] },
    { nome: 'fichas-nova-area', clicar: ['Nova área'], janela: true },
    { nome: 'fichas-vincular', clicar: ['Vincular cargo'], janela: true },
    { nome: 'fichas-exigencia', clicar: ['Adicionar exigência'], janela: true },
    { nome: 'fichas-editar-exigencia', clicar: ['Limpar a área de vendas'], janela: true },
    { nome: 'fichas-perfil', clicar: ['Operador de Caixa'] },
    { nome: 'fichas-perfil-editar', clicar: ['Operador de Caixa', 'Editar identificação e função'], janela: true },
    { nome: 'fichas-ficha-editar', clicar: ['Operador de Caixa', 'Editar ficha do cargo'], janela: true },
    { nome: 'fichas-selecionar', clicar: ['Operador de Caixa', 'Selecionar exigências'], janela: true },
    { nome: 'fichas-duplicar', clicar: ['Operador de Caixa', 'Duplicar como novo modelo'], janela: true },
    { nome: 'fichas-sem-ficha', clicar: ['Faxineiro'] },
    { nome: 'fichas-preencher', clicar: ['Faxineiro', 'Preencher ficha do cargo'], janela: true },
    { nome: 'fichas-matriz', clicar: ['Matriz de Exigências'] },
    { nome: 'fichas-ranking', clicar: ['Matriz de Exigências', 'Ranking'] },
    { nome: 'fichas-matriz-ordenada', clicar: ['Matriz de Exigências', 'Ordenar cargos por exigência'] },
    { nome: 'fichas-matriz-area', clicar: ['Matriz de Exigências', 'Ordem por área', 'Operação de Loja'] },
  ].map((e) => ({ view: 'job-profiles-view', abrir: 'showJobProfiles', pronto: '#job-profiles-view .profiles-controls', ...e })),
  // Horários e Escalas: o atalho (a lista vem do Organograma), o lançamento e a escala individual. O modelo escolhido, a visão (semana, mês ou
  // ano) e a data ficam de uma abertura para a outra (como no antigo), por isso a ordem importa.
  // DES - Prestadores de Serviços (22/12/2026, antes dist/prestadores.js): cadastro, o que falta, dois endereços, a janela de edição e desativar.
  ...[{ nome: 'prestadores' }, { nome: 'prestadores-erro', clicar: ['Salvar prestador'] }, { nome: 'prestadores-enderecos', clicar: ['Adicionar endereço'] }, { nome: 'prestadores-cancelado', clicar: ['Cancelar'] },
    { nome: 'prestadores-editar', clicar: ['Editar prestador AcessaMed+ Trabalho'], janela: true }, { nome: 'prestadores-desativar', clicar: ['Desativar prestador AcessaMed+ Trabalho'], janela: true }].map((e) => ({ view: 'prestadores-view', abrir: 'showPrestadores', pronto: '#prestadores-view tbody', ...e })),
  { nome: 'horarios-atalho', view: 'jornada-shifts-view', abrir: 'showJornada', args: ['shifts'], pronto: '#jornada-shifts-view .compras-lista' },
  ...[
    { nome: 'horarios-lancamento' },
    { nome: 'horarios-lancamento-erro', clicar: ['Vincular aos selecionados'] },
    { nome: 'horarios-lancamento-modelo', escolher: ['Horário / Escala', 'Manhã Teste · Seg a Sáb · 08:00 às 17:00 (muda em Sáb)'] },
    { nome: 'horarios-lancamento-setor', escolher: ['Horário / Escala', 'Tarde da Loja · Dom, Ter a Sáb · 13:00 às 22:00'] },
    { nome: 'horarios-lancamento-cancelado', clicar: ['Cancelar'] },
    { nome: 'horarios-historico', clicar: ['Histórico de horário / escala de Carla Teste'], janela: true },
    { nome: 'horarios-historico-antigo', clicar: ['Histórico de horário / escala de Davi Teste'], janela: true },
    { nome: 'horarios-intervalo', clicar: ['Intervalo individual de Carla Teste'], janela: true },
    { nome: 'horarios-excecao', clicar: ['Cancelar registro de Folga'], janela: true },
  ].map((x) => ({ view: 'jornada-links-view', abrir: 'showJornada', args: ['links'], pronto: '#jornada-links-view .uniforms-table', ...x })),
  ...[
    { nome: 'horarios-escala-vazia', args: ['calendar'] },
    { nome: 'horarios-escala-semana' },
    { nome: 'horarios-escala-copiada', clicar: ['Copiar semana anterior'] },
    { nome: 'horarios-escala-sem-vinculo', clicar: ['Anterior', 'Anterior', 'Salvar semana'] },
    { nome: 'horarios-escala-log', clicar: ['Hoje', 'Histórico de alterações'], janela: true },
    { nome: 'horarios-escala-feriado', clicar: ['Cancelar feriado Natal'], janela: true },
    { nome: 'horarios-escala-feriado-erro', clicar: ['Cadastrar feriado'] },
    { nome: 'horarios-escala-mes', clicar: ['Mensal'] },
    { nome: 'horarios-escala-ano', clicar: ['Anual'] },
    { nome: 'horarios-escala-antigo', args: ['calendar', { personId: 'c4' }], clicar: ['Semanal'] },
  ].map((x) => ({ view: 'jornada-calendar-view', abrir: 'showJornada', args: ['calendar', { personId: 'c3' }], pronto: '#jornada-calendar-view h3.uniforms-heading', ...x })),
  // DES - Área / Setor: abre de dentro do menu Cadastros Geral Colaboradores, no #sector-view do site (sem view própria). Ficam por
  // último: a árvore é a da prova (ids fixos) e nenhum estado grava.
  ...[
    { nome: 'area-lista' },
    { nome: 'area-expandida', clicar: ['Expandir todos'] },
    { nome: 'area-recolhida', clicar: ['Expandir todos', 'Recolher todos'] },
    { nome: 'area-busca', digitar: ['Buscar área, setor ou subsetor', 'caixa'] },
    { nome: 'area-sem-resultado', digitar: ['Buscar área, setor ou subsetor', 'nada disso'] },
    { nome: 'area-acoes', clicar: ['Ações de Operação de Loja'] },
    { nome: 'area-nova', clicar: ['Adicionar área'], janela: true },
    { nome: 'area-novo-setor', clicar: ['Adicionar Setor em Operação de Loja'], janela: true },
    { nome: 'area-novo-subsetor', clicar: ['Expandir todos', 'Adicionar Subsetor em Caixa'], janela: true },
    { nome: 'area-editar', clicar: ['Ações de Operação de Loja', 'Editar Operação de Loja'], janela: true },
    { nome: 'area-excluir', clicar: ['Expandir todos', 'Ações de Limpeza', 'Excluir Limpeza'], janela: true },
    { nome: 'area-historico', clicar: ['Histórico de transferências'], janela: true },
  ].map((x) => ({ view: 'sector-view', abrir: 'showConfig', menu: 'Cadastros Geral Colaboradores', args: ['area', 'Cadastros Geral Colaboradores'], pronto: '#sector-content .location-tree', ...x })),
  // DES - Cargos C/Salários: a confirmação de desativar e reativar é a camada #job-confirm, fora da tela; o cadastro do cargo abre na
  // view job-edit (captura). Ficam por último e nesta ordem: desativar grava (o Faxineiro fica inativo para os estados de depois); a
  // busca, o filtro de categoria e ocultar as colunas ficam de uma abertura para a outra (como no antigo).
  ...[
    { nome: 'cargos-lista' },
    { nome: 'cargos-acoes', clicar: ['Ações de Faxineiro'] },
    { nome: 'cargos-novo', clicar: ['Cadastrar cargo'], captura: 'job-edit' },
    { nome: 'cargos-editar', clicar: ['Ações de Faxineiro', 'Editar Faxineiro'], captura: 'job-edit' },
    { nome: 'cargos-editar-padeiro', clicar: ['Ações de Padeiro', 'Editar Padeiro'], captura: 'job-edit' },
    { nome: 'cargos-desativar', clicar: ['Ações de Faxineiro', 'Desativar Faxineiro'] },
    { nome: 'cargos-desativar-confirma', clicar: ['Ações de Faxineiro', 'Desativar Faxineiro', 'Continuar'] },
    { nome: 'cargos-desativado', clicar: ['Ações de Faxineiro', 'Desativar Faxineiro', 'Continuar', 'Sim, desativar'] },
    { nome: 'cargos-reativar', clicar: ['Ações de Faxineiro', 'Reativar Faxineiro'] },
    { nome: 'cargos-busca', digitar: ['Buscar cargo ou CBO', 'padeiro'] },
    { nome: 'cargos-sem-resultado', digitar: ['Buscar cargo ou CBO', 'nada disso'] },
    { nome: 'cargos-filtro', escolher: ['Filtrar por categoria', 'Categoria J'], digitar: ['Buscar cargo ou CBO', ''] },
    { nome: 'cargos-colunas', clicar: ['Ocultar todas as colunas'] },
  ].map((x) => ({ view: 'jobs-view', abrir: 'showJobs', pronto: '#jobs-list', ...x })),
];
// Postos do Quadro de Lotação (o contrato de GET /api/dp/postos, como em tests/quadro-lotacao-telas.mjs).
const LUGAR = (id, paiId, nivel, ordem, nome) => ({ id, paiId, nivel, ordem, nome, sigla: null, cor: null });
const POSTO = (id, localId, cargoId, cargoNome, horarioId, horarioNome, vagasPrevistas) => ({ id, localId, cargoId, cargoNome, horarioId, horarioNome, contratacao: 'clt', pagamento: 'mensalista', vagasPrevistas });
const POSTOS = {
  lugares: [LUGAR('a1', null, 1, 0, 'Loja'), LUGAR('s2', 'a1', 2, 1, 'Padaria'), LUGAR('s1', 'a1', 2, 0, 'Caixa')],
  postos: [POSTO('m', 's1', 'ref:3', 'Operador de Caixa', 'hr-m', 'Manhã', 1), POSTO('t', 's1', 'ref:3', 'Operador de Caixa', 'hr-t', 'Tarde', 2), POSTO('pd', 's2', 'cg-1', null, null, null, 0)],
  situacao: { assunto: 'locais', situacao: 'ok', mensagem: null },
};

async function fotografar(pasta) {
  fs.mkdirSync(pasta, { recursive: true });
  const navegador = await abrirNavegador();
  const site = await iniciar();
  const erros = [];
  try {
    for (const tema of TEMAS) {
      for (const largura of LARGURAS) {
        // Altura grande: o site rola por dentro do <main>, então a "página inteira" é a janela; 3200px cabe a tela toda em 390px.
        // Movimento reduzido: para o brilho animado da busca (base/marca/luz.ts), que mudaria a cada print.
        const ctx = await navegador.newContext({ viewport: { width: largura, height: ALTURA }, deviceScaleFactor: 1, timezoneId: 'America/Sao_Paulo', locale: 'pt-BR', reducedMotion: 'reduce' });
        await ctx.addInitScript(([s, t, p, o, f, h, e]) => {
          sessionStorage.setItem('cicluz-sync-aba', s); localStorage.setItem('cicluz-tema', t); localStorage.setItem('cicluz-prestadores-v1', p);
          // Só na primeira carga: a semente da Ficha de Cargos grava por cima, e cada contexto novo começa daqui.
          if (!localStorage.getItem('cicluz-org-seed-v1')) {
            localStorage.setItem('cicluz-location-tree-v1', o); localStorage.setItem('cicluz-org-seed-v1', JSON.stringify({ at: '2026-12-01T10:00:00Z', source: 'prints', added: 0 }));
            localStorage.setItem('cicluz-job-profiles-v1', f);
            localStorage.setItem('cicluz-horario-novo-migrado-v1', '2026-11-28T10:00:00.000Z'); localStorage.setItem('cicluz-horarios-v1', h); localStorage.setItem('cicluz-jornadas-v1', e);
          }
        }, [JSON.stringify(SESSAO_LOCAL), tema, JSON.stringify(PRESTADORES), JSON.stringify({ tree: ARVORE, history: [] }), JSON.stringify(FICHAS), JSON.stringify(HORARIOS), JSON.stringify(ESCALAS)]);
        const s = await ctx.newPage();
        await s.clock.setFixedTime(new Date('2026-12-08T13:00:00-03:00'));
        s.on('pageerror', (e) => erros.push(`${tema} ${largura}: ${e.stack || e.message}`));
        await s.route('https://fonts.googleapis.com/**', (r) => r.abort());
        await s.route('https://fonts.gstatic.com/**', (r) => r.abort());
        await s.route('**/api/dp/postos', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ok: true, data: POSTOS }) }));
        const atender = api();
        await s.route(/\/api\/dp\/(colaboradores|exames|checklist)/, async (r) => {
          const [status, corpo] = atender(r.request().method(), new URL(r.request().url()));
          await r.fulfill({ status, contentType: 'application/json', body: JSON.stringify(corpo) });
        });
        await s.goto(site.url, { waitUntil: 'load' });
        await s.waitForFunction(() => window.CicluzPeople && window.showAdmission && window.showDismissal && window.CicluzPeople.get().people.some((x) => x.name === 'Eva Teste'));
        await s.waitForFunction(() => window.CicluzPeople.get().exams.length === 7 && window.showTrial);
        for (const e of ESTADOS.filter((x) => !process.env.SO_ESTADOS || process.env.SO_ESTADOS.split('|').some((p) => x.nome.startsWith(p)))) {
          // A camada de confirmação (#job-confirm) fica aberta de um estado para o outro: fecha pelo Cancelar dela, como a pessoa.
          await s.evaluate(() => { for (const d of document.querySelectorAll('dialog[open]')) d.close(); for (const c of document.querySelectorAll('.confirm-layer:not([hidden])')) [...c.querySelectorAll('button')].find((b) => b.textContent.trim() === 'Cancelar')?.click(); });
          await s.evaluate(({ abrir, pessoa, menu, args }) => {
            if (document.body.classList.contains('mobile-menu-visible')) document.getElementById('toggleMenu').click();
            window.scrollTo(0, 0);
            // menu: a tela abre de dentro do menu (o cartão chama a função com a seção); args: os argumentos da função.
            if (menu) menuBack(2, menu)();
            if (args) window[abrir](...args);
            else window[abrir](pessoa ? { personId: pessoa } : undefined);
          }, e);
          await s.waitForFunction(({ view: v, pronto }) => document.getElementById(v)?.classList.contains('show') &&
            (pronto ? !!document.querySelector(pronto)?.textContent : !document.querySelector('#' + v + ' [role=status]').textContent), e).catch(async (x) => { throw new Error(e.nome + ' não abriu: ' + x.message + ' · erros: ' + erros.join(' | ') + ' · ' + (await s.evaluate((v) => [...document.querySelectorAll('.view.show')].map((n) => n.id).join() + ' ' + document.getElementById(v)?.innerText.slice(0, 200), e.view))); });
          // escolher: [rótulo do select, texto da opção], como o operador escolhe (change que sobe).
          if (e.escolher) await s.evaluate(({ v, escolher: [rotulo, texto] }) => {
            const sel = document.querySelector('#' + v + ' select[aria-label="' + rotulo + '"]');
            const o = sel && [...sel.options].find((x) => x.text === texto);
            if (!o) throw new Error('opção não achada: ' + rotulo + ' / ' + texto);
            sel.value = o.value; sel.dispatchEvent(new Event('change', { bubbles: true }));
          }, { v: e.view, escolher: e.escolher });
          // digitar: [rótulo do campo, texto], como a pessoa digita (input que sobe).
          if (e.digitar) await s.evaluate(({ v, digitar: [rotulo, texto] }) => {
            const campo = document.querySelector('#' + v + ' input[aria-label="' + rotulo + '"]');
            if (!campo) throw new Error('campo não achado: ' + rotulo);
            campo.value = texto; campo.dispatchEvent(new Event('input', { bubbles: true }));
          }, { v: e.view, digitar: e.digitar });
          for (const rotulo of e.clicar || []) {
            await s.evaluate(({ v, c, rotulo }) => {
              const b = [...document.querySelectorAll('#' + v + ' button, .confirm-layer:not([hidden]) button, #' + (c || v) + ' button')].find((x) => x.getAttribute('aria-label') === rotulo || x.textContent.trim() === rotulo || x.querySelector('small')?.textContent === rotulo);
              if (!b) throw new Error('botão não achado: ' + rotulo);
              b.click();
            }, { v: e.view, c: e.captura, rotulo });
            await s.waitForTimeout(150);
          }
          if (e.janela) await s.locator('dialog[open]').waitFor();
          await s.evaluate(() => { window.scrollTo(0, 0); document.activeElement?.blur?.(); });
          await s.waitForTimeout(250);
          const base = path.join(pasta, `${e.nome}-${largura}-${tema}`);
          await s.screenshot({ path: base + '.png', fullPage: true, animations: 'disabled', caret: 'hide' });
          const html = await s.evaluate((v) => {
            const limpa = (n) => n ? n.outerHTML : '';
            return limpa(document.getElementById(v)) + '\n<!-- janela -->\n' + [...document.querySelectorAll('dialog[open], .confirm-layer:not([hidden])')].map(limpa).join('\n');
          }, e.captura || e.view);
          // O brilho da busca grava a posição da animação no atributo, mesmo parado: fica de fora da comparação.
          fs.writeFileSync(base + '.html', html.replace(/ stroke-dashoffset="[^"]*"/g, ''));
        }
        await ctx.close();
        console.log(`${tema} ${largura}px: ${ESTADOS.length} estados`);
      }
    }
  } finally {
    await navegador.close();
    site.servidor.close();
  }
  if (erros.length) { console.error('Erros de JavaScript:\n' + erros.join('\n')); process.exit(1); }
}

// ---------- Comparação (no próprio navegador, sem dependência nova) ----------
async function compararPar(pagina, a, b) {
  return pagina.evaluate(async ([a, b, limite]) => {
    const img = (src) => new Promise((ok, erro) => { const i = new Image(); i.onload = () => ok(i); i.onerror = erro; i.src = 'data:image/png;base64,' + src; });
    const [ia, ib] = [await img(a), await img(b)];
    const w = Math.max(ia.width, ib.width), h = Math.max(ia.height, ib.height);
    const dados = (i) => { const c = new OffscreenCanvas(w, h), x = c.getContext('2d'); x.drawImage(i, 0, 0); return x.getImageData(0, 0, w, h).data; };
    const [da, db] = [dados(ia), dados(ib)];
    const c = new OffscreenCanvas(w, h), x = c.getContext('2d'), out = x.createImageData(w, h);
    let dif = 0, visivel = 0, maior = 0;
    for (let p = 0; p < da.length; p += 4) {
      const delta = Math.max(Math.abs(da[p] - db[p]), Math.abs(da[p + 1] - db[p + 1]), Math.abs(da[p + 2] - db[p + 2]), Math.abs(da[p + 3] - db[p + 3]));
      if (delta) dif++;
      if (delta > limite) visivel++;
      if (delta > maior) maior = delta;
      out.data[p] = delta ? 255 : 235; out.data[p + 1] = delta ? 0 : 235; out.data[p + 2] = delta ? 0 : 235; out.data[p + 3] = 255;
    }
    x.putImageData(out, 0, 0);
    const jpg = async (i) => { const k = new OffscreenCanvas(i.width, i.height); k.getContext('2d').drawImage(i, 0, 0); return [...new Uint8Array(await (await k.convertToBlob({ type: 'image/jpeg', quality: 0.82 })).arrayBuffer())]; };
    const difPng = dif ? [...new Uint8Array(await (await c.convertToBlob({ type: 'image/png' })).arrayBuffer())] : null;
    return { dif, visivel, maior, total: w * h, tamanhoIgual: ia.width === ib.width && ia.height === ib.height, ja: await jpg(ia), jb: await jpg(ib), difPng };
  }, [a, b, LIMITE]);
}

async function comparar(antes, depois, saida) {
  fs.mkdirSync(saida, { recursive: true });
  const navegador = await abrirNavegador();
  const pagina = await navegador.newPage();
  const linhas = [];
  try {
    for (const arquivo of fs.readdirSync(antes).filter((a) => a.endsWith('.png')).sort()) {
      const nome = arquivo.replace(/\.png$/, '');
      const bArq = path.join(depois, arquivo);
      if (!fs.existsSync(bArq)) { linhas.push({ nome, falta: true }); console.log(`FALTA     ${nome}`); continue; }
      const r = await compararPar(pagina, fs.readFileSync(path.join(antes, arquivo)).toString('base64'), fs.readFileSync(bArq).toString('base64'));
      fs.writeFileSync(path.join(saida, nome + '-antigo.jpg'), Buffer.from(r.ja));
      fs.writeFileSync(path.join(saida, nome + '-novo.jpg'), Buffer.from(r.jb));
      if (r.difPng) fs.writeFileSync(path.join(saida, nome + '-diferenca.png'), Buffer.from(r.difPng));
      const ler = (p) => (fs.existsSync(p) ? ordenarAtributos(fs.readFileSync(p, 'utf8')) : null);
      const htmlIgual = ler(path.join(antes, nome + '.html')) === ler(path.join(depois, nome + '.html'));
      const igual = r.tamanhoIgual && !r.visivel && htmlIgual;
      linhas.push({ nome, ...r, htmlIgual, igual });
      console.log(`${igual ? 'igual    ' : 'DIFERENTE'} ${nome}: ${r.visivel} visíveis · ${r.dif} com qualquer diferença (maior ${r.maior}/255) de ${r.total}${r.tamanhoIgual ? '' : ' · TAMANHO DIFERENTE'} · HTML ${htmlIgual ? 'igual' : 'DIFERENTE'}`);
    }
  } finally {
    await navegador.close();
  }
  const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const fig = (rotulo, src) => `<figure><figcaption>${rotulo}</figcaption><a href="${esc(src)}"><img loading="lazy" src="${esc(src)}" alt="${rotulo}: ${esc(src)}"></a></figure>`;
  const cartoes = linhas.map((l) => l.falta ? `<section><h2>${esc(l.nome)}</h2><p class="ruim">Falta o print novo.</p></section>` : `
<section id="${esc(l.nome)}"><h2>${esc(l.nome)} <span class="${l.igual ? 'bom' : 'ruim'}">${l.igual ? 'idêntico' : 'DIFERENTE'}</span></h2>
<p>${l.visivel} pixels com diferença visível · ${l.dif} com qualquer diferença (maior ${l.maior} de 255) em ${l.total.toLocaleString('pt-BR')}${l.tamanhoIgual ? '' : ' · tamanho diferente'} · HTML da tela ${l.htmlIgual ? 'idêntico' : 'diferente'}</p>
<div class="par">${fig('Antes (JavaScript)', l.nome + '-antigo.jpg')}${fig('Depois (React)', l.nome + '-novo.jpg')}${l.dif ? fig('Onde mudou algum pixel (vermelho)', l.nome + '-diferenca.png') : ''}</div></section>`).join('\n');
  const iguais = linhas.filter((l) => l.igual).length;
  fs.writeFileSync(path.join(saida, 'index.html'), `<!doctype html><html lang="pt-BR"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>DP em React: antes × depois</title>
<style>body{font:15px/1.5 system-ui,sans-serif;margin:0;padding:24px;background:#f4f4f5;color:#18181b}h1{margin:0 0 4px}section{background:#fff;border-radius:12px;padding:16px;margin:16px 0}h2{font-size:16px;margin:0;display:flex;gap:12px;flex-wrap:wrap}p{margin:4px 0 12px}.bom{color:#15803d}.ruim{color:#b91c1c}.par{display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:12px;align-items:start}figure{margin:0}figcaption{font-weight:600;margin-bottom:6px}img{width:100%;border:1px solid #d4d4d8;border-radius:6px}</style>
<h1>Telas do DP em React: antes × depois</h1>
<p><b>${iguais} de ${linhas.length}</b> prints idênticos (tela inteira, 1440/1024/768/390, temas Luz e Sombra): HTML da tela igual e nenhum pixel com diferença visível (acima de ${LIMITE}/255). O Chrome sozinho já varia alguns pixels de serrilhado entre duas rodadas do mesmo código; esses aparecem na contagem "qualquer diferença".</p>
${cartoes}</html>`);
  console.log(`\n${iguais} de ${linhas.length} idênticos. Página: ${path.join(saida, 'index.html')}`);
  process.exit(iguais === linhas.length ? 0 : 1);
}

const args = process.argv.slice(2);
if (args[0] === '--comparar') await comparar(args[1], args[2], args[3] || path.join(args[2], 'comparacao'));
else if (args[0]) await fotografar(args[0]);
else { console.error('Uso: node tests/dp-react-prints.mjs <pasta> | --comparar <antes> <depois> [<saida>]'); process.exit(2); }
