/*
 * DES - Organograma Multifuncional (Rodrigo, 27/11/2026) — REAL e FONTE ÚNICA desde 29/11/2026 (PROJECT_BRAIN/11, P-62).
 * O organograma NÃO tem cadastro próprio: tudo o que ele mostra é escolha do que já existe, por id.
 *  - Lugares: os itens de DES - Área / Setor (cicluz-location-tree-v1), na hierarquia Área › Setor › Subsetor. "Novo setor" etc. abre a
 *    janela do próprio cadastro; "Tirar do organograma" só esconde o lugar aqui (o cadastro não muda) e "Mostrar" o traz de volta.
 *  - No setor e subsetor (nunca na área): CARGO (do cadastro de Cargos, gravado como posto no lugar, com UM Horário / Escala, contratação e forma
 *    de pagamento), PATRIMÔNIO (o bem tem um lugar só: o localId dele) e PRODUTO (vários lugares: lugarIds do próprio produto).
 *  - Dentro do cargo: a PESSOA (do cadastro de colaboradores: grava nela o cargo, o lugar e o horário do cargo; uma pessoa num lugar só).
 * O mapa mostra só os lugares; tocar no lugar abre Cargos, Patrimônio e Produtos; tocar no cargo abre o horário e as pessoas.
 * Duas visões só: ORGANOGRAMA (de cima para baixo) e BARRA (o horário de cada pessoa no dia escolhido, na régua do Horários Empresa).
 * O Horário / Escala é o cadastro real (cicluz-jornadas-v1, schedules.js); o cartão DES - Horário / Escala usa a mesma lista e a mesma janela daqui.
 * A chave do antigo ambiente de teste (cicluz-teste-organograma-multifuncional-v1) fica guardada e só é lida na conversão única dos horários.
 */
(function () {
  'use strict';
  const U = window.CicluzComprasUI;
  if (!U) return;
  const { el, botao, campo, entrada } = U;
  const KEY = 'cicluz-teste-organograma-multifuncional-v1';
  const cor = () => (typeof menuColor !== 'undefined' && menuColor[2]) || '#ef4444';
  const COR_TEXTO = '#9c1c1c';
  const DIAS = [['1', 'Seg', 'Segunda-feira'], ['2', 'Ter', 'Terça-feira'], ['3', 'Qua', 'Quarta-feira'], ['4', 'Qui', 'Quinta-feira'], ['5', 'Sex', 'Sexta-feira'], ['6', 'Sáb', 'Sábado'], ['0', 'Dom', 'Domingo']];
  const ORDEM = DIAS.map((d) => d[0]);
  const HORA = /^([01]\d|2[0-3]):[0-5]\d$/;
  const ICONE_CARGO = '<circle cx="12" cy="8" r="3.5"/><path d="M5 20v-1a6 6 0 0 1 14 0v1"/>';
  const ICONE_LOJA = '<path d="M3 21V9l9-5 9 5v12M9 21v-6h6v6"/>';
  const LAPIS = '<path d="M4 20h4L19 9l-4-4L4 16v4zM13.5 6.5l4 4"/>';

  const novoId = (p) => p + '-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  const compactar = (v) => (window.CicluzIdentity ? CicluzIdentity.compact(v) : Array.from(String(v || '').trim()).slice(0, 3).join('')).toLocaleUpperCase('pt-BR');
  const siglaDoNome = (nome) => compactar(String(nome || '').replace(/\s+/g, ''));
  const mesmoNome = (a, b) => U.dobrar(a).trim() === U.dobrar(b).trim();
  const limpar = (t) => String(t || '').trim().replace(/\s+/g, ' ');
  /** Cargos do cadastro real (DES - Cargos C/Salários), só para LER: id e nome. */
  function cargosReais() {
    try { return (window.CicluzHierarquia ? CicluzHierarquia.cargos() : []).slice().sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR')); } catch (e) { return []; }
  }

  /** O cargo como está no cadastro (DES - Cargos C/Salários): ícone e salário, só para mostrar. */
  function dadosDoCargo(id) { try { const x = (typeof jobsCurrent === 'function' ? jobsCurrent() : []).find((e) => String(e.id) === String(id)); return x ? x.j : null; } catch (e) { return null; } }
  /** O desenho de dentro do ícone do cargo no cadastro (para pôr num <svg> do mapa). */
  function desenhoDoCargo(c) {
    const icones = typeof jobIcons !== 'undefined' ? jobIcons : null; const j = c && c.cargoId ? dadosDoCargo(c.cargoId) : null;
    if (!icones || !j || j.identityMode === 'text') return ICONE_CARGO;
    return String(icones[j.icon] || icones.inherit || '').replace(/^\s*<svg[^>]*>/, '').replace(/<\/svg>\s*$/, '') || ICONE_CARGO;
  }
  /** Embaixo do nome do cargo: salário, CBO e o ano de referência do salário, como estão no cadastro. */
  const detalheDoCargo = (j) => (j ? [j.valor ? 'R$ ' + j.valor : '', j.cbo ? 'CBO ' + j.cbo : 'CBO a conferir', j.ano ? 'ref. ' + j.ano : ''].filter(Boolean).join(' · ') : '');
  function iconeDoCargo(j) {
    const icones = typeof jobIcons !== 'undefined' ? jobIcons : null;
    if (j && j.identityMode === 'text' && window.CicluzIdentity) return '<span class="sigla-text">' + String(CicluzIdentity.compact(j.sigla || '')).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])) + '</span>';
    return icones ? (j && icones[j.icon]) || icones.inherit : U.svg(ICONE_CARGO);
  }

  /* ---------- Horário / Escala: textos ---------- */
  function textoDosDias(dias) {
    const set = new Set(dias); const semana = ORDEM.filter((d) => set.has(d)); const partes = []; let i = 0;
    const nome = (d) => DIAS.find((x) => x[0] === d)[1];
    while (i < semana.length) {
      let j = i;
      while (j + 1 < semana.length && ORDEM.indexOf(semana[j + 1]) === ORDEM.indexOf(semana[j]) + 1) j++;
      if (j - i >= 2) partes.push(nome(semana[i]) + ' a ' + nome(semana[j])); else for (let k = i; k <= j; k++) partes.push(nome(semana[k]));
      i = j + 1;
    }
    return partes.join(', ') || '—';
  }
  const textoDoHorario = (h) => (h.escala ? h.escala + ' · ' : '') + (h.escala === '12x36' ? 'um dia sim, um dia não' : textoDosDias(h.dias)) + ' · ' + h.entrada + '–' + h.saida +
    (h.intervaloInicio ? ' · intervalo ' + h.intervaloInicio + ' (' + duracaoTexto(Number(h.intervaloMin || 0)) + ')' : '') +
    (h.porDia && Object.keys(h.porDia).length ? ' · horário próprio: ' + textoDosDias(Object.keys(h.porDia)) : '') + (h.cargaSemanal ? ' · ' + String(h.cargaSemanal).replace('.', ',') + 'h/semana' : '') +
    (h.domingo ? ' · domingo ' + (h.domingo.compensado ? 'compensado na ' + ((DIAS.find((x) => x[0] === h.domingo.diaCompensa) || [])[1] || '?') : 'sem compensação') + ', folga ' + (h.domingo.folgaDomingos || []).map((k) => k + 'º').join(' e ') + ' domingo do mês' : '') +
    (h.feriado && h.feriado.trabalha !== null && h.feriado.trabalha !== undefined ? ' · feriado: ' + (h.feriado.trabalha ? 'trabalha' + (h.feriado.compensado ? ', compensado' : ', sem compensação') : 'folga') : '');

  /* ---------- Horários do exemplo (viraram horários reais em 28/11/2026, ids fixos; entram só na conversão única dos horários) ---------- */
  const HR_EXEMPLO = { M: 'hr-exemplo-manha', I: 'hr-exemplo-intermediario', T: 'hr-exemplo-tarde' };
  /** Os três horários do exemplo (Manhã, Intermediário e Tarde), no formato do Horário / Escala. */
  function horariosDeExemplo() {
    const horario = (id, ent, sai, ii) => { const x = { id, nome: '', sigla: '', nomeModo: 'montado', escala: '5x2', dias: ['1', '2', '3', '4', '5'], cargaSemanal: 42, entrada: ent, saida: sai, intervaloInicio: ii, intervaloMin: 60, porDia: {} }; x.nome = nomeMontado(x); x.sigla = siglaDoNome(x.nome); return x; };
    return [horario(HR_EXEMPLO.M, '06:00', '15:24', '10:00'), horario(HR_EXEMPLO.I, '10:00', '19:24', '14:00'), horario(HR_EXEMPLO.T, '12:00', '21:24', '16:00')];
  }
  /* Horário / Escala é o cadastro VERDADEIRO (Rodrigo, 28/11/2026: "tornar o novo o real"). Mora em cicluz-jornadas-v1 (schedules.js), no campo
   * `modelo` de cada horário; os campos antigos (padrao e o horário de cada dia da semana) são refeitos a cada gravação para o Ponto, a Escala
   * Individual, o Lançamento de Horário / Escala, o Contrato e os Cargos continuarem lendo do mesmo cadastro. */
  const J = () => window.CicluzJornada;
  const todosHorarios = () => ((J() && J().get().jornadas) || []).filter((j) => j.modelo).map((j) => ({ ...j.modelo, id: j.id, ativo: j.active !== false }));
  const horarioPorId = (id) => todosHorarios().find((h) => h.id === id);

  /* Contratação e forma de pagamento do cargo no módulo (Rodrigo, 27/11/2026). Colaborador (CLT): Mensalista, Horista, Tempo parcial ou
   * Intermitente. Prestador de serviço (sem CLT): por hora, dia, mês ou serviço. A tela só mostra as CONTAS de horas (nenhum valor em dinheiro):
   * mensal = horas por semana × 5 (o ×5 já inclui o descanso semanal remunerado: 44h → 220h, 40h → 200h). Avisos (não impedem salvar):
   * CLT acima de 44h por semana (Constituição, art. 7º); tempo parcial acima de 30h por semana (CLT, art. 58-A); prestador com horário fixo pode
   * virar vínculo de emprego (CLT, art. 3º). */
  const CONTRATACOES = [['clt', 'Colaborador (CLT)'], ['prestador', 'Prestador de serviço']];
  const PAGAMENTOS = { clt: [['mensalista', 'Mensalista'], ['horista', 'Horista'], ['parcial', 'Tempo parcial'], ['intermitente', 'Intermitente']], prestador: [['hora', 'Por hora'], ['dia', 'Por dia'], ['mes', 'Por mês'], ['servico', 'Por serviço']] };
  const nomePagamento = (c) => { const p = (PAGAMENTOS[c.contratacao || 'clt'] || []).find((x) => x[0] === c.pagamento); return p ? p[1] + (c.contratacao === 'prestador' ? ' (prestador)' : ' (CLT)') : ''; };
  const horasTexto = (h) => String(Math.round(h * 10) / 10).replace('.', ',') + 'h';
  /** As contas e os avisos de um cargo, para cada horário / escala marcado. Devolve { linhas: [texto], avisos: [texto] }. */
  function contasDoCargo(contratacao, pagamento, horarios) {
    const linhas = []; const avisos = [];
    if (contratacao === 'prestador') {
      horarios.forEach((h) => linhas.push(h.nome + ': ' + duracaoTexto(liquido(h)) + ' por dia · ' + horasTexto(h.cargaSemanal) + ' por semana'));
      avisos.push('Prestador de serviço não segue a CLT. Cuidado: horário fixo, subordinação e trabalho todo dia podem caracterizar vínculo de emprego (CLT, art. 3º).');
      return { linhas, avisos };
    }
    if (pagamento === 'intermitente') {
      linhas.push('Intermitente: recebe pelas horas de cada convocação (CLT, art. 452-A). O horário / escala serve de referência.');
      return { linhas, avisos };
    }
    horarios.forEach((h) => {
      const sem = Number(h.cargaSemanal || 0);
      if (pagamento === 'horista') linhas.push(h.nome + ': ' + duracaoTexto(liquido(h)) + ' por dia · ' + horasTexto(sem) + ' por semana · recebe as horas trabalhadas + ' + duracaoTexto(Math.round(sem * 60 / 6)) + ' de descanso semanal (DSR) por domingo e feriado: a semana ÷ 6 dias úteis, a mesma conta do × 5 do mensalista (Lei 605/49)');
      else linhas.push(h.nome + ': ' + horasTexto(sem) + ' por semana × 5 = ' + horasTexto(sem * 5) + ' por mês' + (h.escala === '12x36' ? ' (no 12x36 o divisor pode variar conforme a convenção coletiva)' : ''));
      if (pagamento === 'parcial' && sem > 30) avisos.push(h.nome + ': tempo parcial vai até 30h por semana (CLT, art. 58-A); este horário tem ' + horasTexto(sem) + '.');
      if (pagamento !== 'parcial' && sem > 44) avisos.push(h.nome + ': ' + horasTexto(sem) + ' por semana passa do limite de 44h da CLT.');
    });
    return { linhas, avisos };
  }


  /* ---------- Os cadastros de verdade (só por id) ---------- */
  const LT = () => window.CicluzLocationTree;
  const CD = () => window.CicluzComprasDados;
  const PRD = () => window.CicluzProducaoDados;
  const PES = () => window.CicluzPeople;
  const NAO_SALVOU = 'Não foi possível salvar neste aparelho. Nada foi alterado.';
  /** Lugares ativos do cadastro, na ordem dele. */
  const lugaresAtivos = () => (LT() && LT().lugares ? LT().lugares() : []).filter((l) => !l.inativo);
  const nomeNivel = (nivel) => ['Área', 'Setor', 'Subsetor', 'Subsetor'][nivel - 1] || '';
  const COM_VINCULO = (l) => l && l.tipo === 'setor'; // na área não entra cargo, patrimônio nem produto (P-72: o tipo vem do cadastro)
  /* POR HORÁRIO (Rodrigo, 01/12/2026 — PROJECT_BRAIN/11, P-72): Setor › Horário › Cargos (› Pessoas) / Patrimônio / Produtos. Primeiro o horário no setor,
     depois o cargo, o bem ou o produto no horário. Horários do setor = os ligados (l.horarios) e os dos cargos dele, só os que existem no cadastro.
     O bem e o produto continuam com o lugar deles (bem.localId, produto.lugarIds): o que mudou de lugar lá não aparece aqui. Sem horário = fora do desenho. */
  const horariosDoLugar = (l) => { const hs = [...l.horarios]; l.postos.forEach((p) => { if (p.horarioId && !hs.includes(p.horarioId)) hs.push(p.horarioId); }); return hs.filter((h) => horarioPorId(h)); };
  const bensNoHorario = (l, hid, d) => { const doLugar = d.bens.get(l.id) || []; return (l.bensPorHorario[hid] || []).map((id) => doLugar.find((b) => String(b.id) === id)).filter(Boolean); };
  const produtosNoHorario = (l, hid, d) => { const doLugar = d.produtos.get(l.id) || []; return (l.produtosPorHorario[hid] || []).map((id) => doLugar.find((p) => String(p.id) === id)).filter(Boolean); };
  /** O que está no setor e não aparece no organograma por não ter horário (Rodrigo: "some, mas avise quantos"). */
  function foraDoDesenho(l, d) {
    const hs = new Set(horariosDoLugar(l)); const em = (m) => new Set(Object.entries(m).filter(([h]) => hs.has(h)).flatMap(([, ids]) => ids));
    const bens = em(l.bensPorHorario); const prods = em(l.produtosPorHorario);
    return { cargos: l.postos.filter((p) => !hs.has(p.horarioId)).length, bens: (d.bens.get(l.id) || []).filter((b) => !bens.has(String(b.id))).length, produtos: (d.produtos.get(l.id) || []).filter((p) => !prods.has(String(p.id))).length };
  }
  const textoFora = (f) => [f.cargos && f.cargos + (f.cargos === 1 ? ' cargo' : ' cargos'), f.bens && f.bens + (f.bens === 1 ? ' bem' : ' bens'), f.produtos && f.produtos + (f.produtos === 1 ? ' produto' : ' produtos')].filter(Boolean).join(', ');
  /** Grava horários e vínculos do setor, partindo do que está gravado e mudando só o que "mudar" devolve. */
  function gravarVinculos(l, mudar) {
    const atual = LT().lugares().find((x) => x.id === l.id); if (!atual) return false;
    const v = mudar({ horarios: [...atual.horarios], bensPorHorario: structuredClone(atual.bensPorHorario), produtosPorHorario: structuredClone(atual.produtosPorHorario) });
    return LT().definirVinculosPorHorario(l.id, v);
  }
  const nomeDoProduto = (p) => p.nomeCatalogo || p.descricao || 'Produto';
  const nomeDoCargo = (id) => { const c = cargosReais().find((x) => String(x.id) === String(id)); return c ? c.nome : 'Cargo fora do cadastro'; };
  /** Tudo o que o organograma lê numa passada (lugares, produtos por lugar, bens por lugar, pessoas por posto). */
  function lerTudo() {
    const todos = lugaresAtivos();
    const porId = new Map(todos.map((l) => [l.id, l]));
    const visivel = (l) => { let x = l; while (x) { if (x.fora) return false; x = x.paiId ? porId.get(x.paiId) : null; } return true; };
    const produtos = new Map(); const bens = new Map();
    try {
      const S = CD(); const nos = window.CicluzProdutoImportacao.nosDaArvore(S.arvoreLocais());
      S.dados.produtos.filter((p) => p.status !== 'inativo').forEach((p) => S.lugaresDoProduto(p, nos).forEach((id) => { if (!produtos.has(id)) produtos.set(id, []); produtos.get(id).push(p); }));
    } catch (e) { /* sem Compras: sem produtos */ }
    try { PRD().patrimonio.dados.bens.filter((b) => b.ativo !== false && b.localId).forEach((b) => { if (!bens.has(b.localId)) bens.set(b.localId, []); bens.get(b.localId).push(b); }); } catch (e) { /* sem Patrimônio */ }
    let pessoas = [];
    try { pessoas = PES().selectable().filter((p) => p.active); } catch (e) { pessoas = []; }
    return { todos, porId, visivel, produtos, bens, pessoas };
  }
  const horarioAtualDe = (pid) => { try { const l = J().current(pid, 'jornada'); return l ? l.modelId : ''; } catch (e) { return ''; } };
  /** Pessoas do posto: do cadastro de colaboradores, com o cargo do posto e o lugar; com dois postos do mesmo cargo no lugar, decide o horário dela. */
  function pessoasDoPosto(lugar, posto, pessoas) {
    const doLugar = pessoas.filter((p) => String(p.jobKey) === String(posto.cargoId) && (p.orgUnitIds || []).includes(lugar.id));
    const mesmos = lugar.postos.filter((x) => String(x.cargoId) === String(posto.cargoId));
    if (mesmos.length < 2) return doLugar;
    return doLugar.filter((p) => { const h = horarioAtualDe(p.id); return (mesmos.find((x) => x.horarioId && x.horarioId === h) || mesmos[0]).id === posto.id; });
  }

  /* ---------- Tela (Rodrigo, 27/11/2026; só Organograma e Barra desde 29/11/2026) ----------
   * Organograma de cima para baixo (posições do motor do mapa da Agenda, CicluzAgendaMapaLayout, estrutura "organograma"). Tocar num lugar seleciona e
   * abre (ou fecha) Cargos, Patrimônio e Produtos dele; tocar num grupo abre os itens; tocar num cargo abre o horário e as pessoas. O que se pode fazer
   * com o tópico selecionado fica na faixa acima do desenho. Teclado: Enter = abrir/fechar, F2 = editar. */
  const NS = 'http://www.w3.org/2000/svg';
  const PREF = 'cicluz-organograma-visao';
  const VISOES = [['organograma', 'Organograma'], ['barra', 'Barra']];
  let prefs = { visao: 'organograma', zoom: 1, dia: '' };
  try { const p = JSON.parse(localStorage.getItem(PREF) || '{}'); prefs = { ...prefs, ...(p && typeof p === 'object' ? p : {}) }; } catch (e) { /* padrão */ }
  if (!VISOES.some((v) => v[0] === prefs.visao)) prefs.visao = 'organograma';
  const guardarPrefs = () => { try { localStorage.setItem(PREF, JSON.stringify(prefs)); } catch (e) { /* só nesta visita */ } };
  let tela = null; const abertos = new Set(); let selecionado = 'raiz';
  /** Lugares (e a Loja) recolhidos por inteiro: nada embaixo deles aparece, nem os lugares de baixo (Rodrigo, 01/12/2026). Só nesta visita, como abertos. */
  const recolhidos = new Set();
  /** Lugares escondidos um a um pelo ciclo do toque (01/12/2026): o setor some e a área irmã dele continua ("área com área" fica por último). */
  const ocultosNoCiclo = new Set();
  /** Deixa o lugar à vista (a Loja e os de cima dele deixam de estar recolhidos) e, com abrir, abre os grupos dele. */
  function mostrarLugar(lugarId, abrir = true) {
    const porId = new Map(lugaresAtivos().map((x) => [x.id, x])); recolhidos.delete('raiz');
    for (let x = porId.get(lugarId); x; x = x.paiId ? porId.get(x.paiId) : null) { recolhidos.delete('l:' + x.id); ocultosNoCiclo.delete('l:' + x.id); }
    if (abrir) abertos.add('l:' + lugarId);
  }
  /* Posição arrastada (29/11/2026): só o desenho muda, o cadastro não. { id do tópico: [dx, dy] } somado à arrumação automática; o tópico leva
     junto tudo o que está embaixo dele. Chave nova e própria deste aparelho; "Arrumar sozinho" apaga. */
  const POS = 'cicluz-organograma-posicoes-v1';
  let posicoes = {};
  try { const p = JSON.parse(localStorage.getItem(POS) || '{}'); if (p && typeof p === 'object' && !Array.isArray(p)) posicoes = p; } catch (e) { /* sem posições */ }
  const guardarPosicoes = () => { try { if (Object.keys(posicoes).length) localStorage.setItem(POS, JSON.stringify(posicoes)); else localStorage.removeItem(POS); } catch (e) { /* só nesta visita */ } };
  /* Ordem arrastada na mesma linha (30/11/2026): { id do tópico de cima: [ids dos lugares de baixo, na ordem] }. Também só o desenho deste aparelho. */
  const CHAVE_ORDEM = 'cicluz-organograma-ordem-v1';
  let ordem = {};
  try { const p = JSON.parse(localStorage.getItem(CHAVE_ORDEM) || '{}'); if (p && typeof p === 'object' && !Array.isArray(p)) ordem = p; } catch (e) { /* ordem do cadastro */ }
  /* Forma dos blocos de baixo (Rodrigo, 01/12/2026): { id do tópico: 'lado' | 'lista-esq' | 'lista-dir', '*': padrão do organograma }. Só o desenho
     deste aparelho, como a ordem e as posições; "Arrumar sozinho" apaga. */
  const CHAVE_FORMAS = 'cicluz-organograma-formas-v1';
  let formas = {};
  try { const p = JSON.parse(localStorage.getItem(CHAVE_FORMAS) || '{}'); if (p && typeof p === 'object' && !Array.isArray(p)) formas = p; } catch (e) { /* lado a lado */ }
  if (formas['*']) { if (!formas.raiz) formas.raiz = formas['*']; delete formas['*']; } // "todo o organograma" = a Loja para baixo (01/12/2026)
  const guardarFormas = () => { try { if (Object.keys(formas).length) localStorage.setItem(CHAVE_FORMAS, JSON.stringify(formas)); else localStorage.removeItem(CHAVE_FORMAS); } catch (e) { /* só nesta visita */ } };
  const FORMAS = [['lado', 'De cima para baixo, lado a lado', '<path d="M12 3v5M6 8h12M6 8v4M18 8v4"/><rect x="3" y="13" width="6" height="6" rx="1.5"/><rect x="15" y="13" width="6" height="6" rx="1.5"/>'],
    ['lista-esq', 'De cima para baixo, em lista, linha pela esquerda', '<path d="M5 3v15M5 9h5M5 18h5"/><rect x="10" y="6" width="10" height="6" rx="1.5"/><rect x="10" y="15" width="10" height="6" rx="1.5"/>'],
    ['lista-dir', 'De cima para baixo, em lista, linha pela direita', '<path d="M19 3v15M19 9h-5M19 18h-5"/><rect x="4" y="6" width="10" height="6" rx="1.5"/><rect x="4" y="15" width="10" height="6" rx="1.5"/>'],
    ['direita', 'Para a direita (hierarquia na horizontal)', '<rect x="2" y="9" width="6" height="6" rx="1.5"/><path d="M8 12h4M12 6v12M12 6h3M12 18h3"/><rect x="15" y="3" width="7" height="6" rx="1.5"/><rect x="15" y="15" width="7" height="6" rx="1.5"/>'],
    ['esquerda', 'Para a esquerda (hierarquia na horizontal)', '<rect x="16" y="9" width="6" height="6" rx="1.5"/><path d="M16 12h-4M12 6v12M12 6H9M12 18H9"/><rect x="2" y="3" width="7" height="6" rx="1.5"/><rect x="2" y="15" width="7" height="6" rx="1.5"/>']];
  /* A forma vale do bloco escolhido PARA BAIXO, em toda a hierarquia (Rodrigo, 01/12/2026): cada tópico usa a sua, ou a do mais próximo acima que
     tem uma, ou o padrão. Escolher num bloco tira as escolhas dos de baixo dele (passa a valer a dele em tudo). Calculado a cada desenho em n._forma. */
  function herdarFormas(arvore) { (function ver(n, deCima) { n._formaDeCima = deCima; n._forma = formas[n.id] || deCima; n.filhos.forEach((c) => ver(c, n._forma)); })(arvore, 'lado'); }
  const descendentesDe = (n, out = []) => { n.filhos.forEach((c) => { out.push(c.id); descendentesDe(c, out); }); return out; };
  /** Menu das formas, aberto no botão do canto do bloco (ou no do topo, id '*'): escolher muda só como ficam os blocos de baixo daquele. */
  /** no: o tópico selecionado; a escolha vale dele para baixo (a Loja = o organograma inteiro). */
  function menuDeFormas(no, ancora) {
    const id = no.id; const nome = no.nome;
    document.querySelectorAll('.org-forma-menu').forEach((m) => m.remove());
    const m = el('div', 'org-forma-menu'); m.style.setProperty('--menu-accent', cor()); m.setAttribute('role', 'menu'); m.setAttribute('aria-label', 'Forma de ' + nome + ' para baixo');
    m.append(el('small', null, 'De ' + nome + ' para baixo'));
    const atual = no._forma;
    const fechar = () => { m.remove(); document.removeEventListener('pointerdown', fora, true); document.removeEventListener('keydown', tecla, true); };
    const fora = (e) => { if (!m.contains(e.target)) fechar(); }; const tecla = (e) => { if (e.key === 'Escape') { e.preventDefault(); fechar(); } };
    FORMAS.forEach(([v, rotulo, desenho]) => {
      const b = el('button', 'org-forma-opcao' + (v === atual ? ' ativo' : '')); b.type = 'button'; b.setAttribute('role', 'menuitemradio'); b.setAttribute('aria-checked', String(v === atual));
      b.innerHTML = U.svg(desenho); b.append(el('span', null, rotulo));
      b.onclick = () => {
        descendentesDe(no).forEach((k) => delete formas[k]); if (v === no._formaDeCima) delete formas[id]; else formas[id] = v; // dali para baixo, só nesta hierarquia
        guardarFormas(); fechar(); render(); focarDesenho();
      };
      m.append(b);
    });
    document.body.append(m);
    const r = ancora.getBoundingClientRect(); const largura = m.offsetWidth; const altura = m.offsetHeight;
    m.style.left = Math.max(8, Math.min(innerWidth - largura - 8, r.left + r.width / 2 - largura / 2)) + 'px';
    m.style.top = (r.bottom + altura + 8 > innerHeight ? Math.max(8, r.top - altura - 6) : r.bottom + 6) + 'px';
    setTimeout(() => { document.addEventListener('pointerdown', fora, true); document.addEventListener('keydown', tecla, true); m.querySelector('.ativo')?.focus(); }, 0);
  }
  const guardarOrdem = () => { try { if (Object.keys(ordem).length) localStorage.setItem(CHAVE_ORDEM, JSON.stringify(ordem)); else localStorage.removeItem(CHAVE_ORDEM); } catch (e) { /* só nesta visita */ } };
  const caminho = () => (typeof menuCrumb === 'function' ? menuCrumb(2, 'Cadastros Geral Colaboradores', 'DES - Organograma Multifuncional') : 'Saídas · Despesas / Cadastros Geral Colaboradores / DES - Organograma Multifuncional');
  const ICONE_RELOGIO = '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>';
  const ICONE_BEM = '<path d="M3 8l9-5 9 5v8l-9 5-9-5z"/><path d="M3 8l9 5 9-5M12 13v8"/>';
  const ICONE_PRODUTO = '<path d="M6 7h12l-1 13H7z"/><path d="M9 7a3 3 0 0 1 6 0"/>';
  const ICONE_PESSOA = '<circle cx="12" cy="8" r="3.5"/><path d="M5 20v-1a6 6 0 0 1 14 0v1"/>';
  const ICONE_TIRAR = '<path d="M5 12h14"/>';
  const ICONE_OLHO = '<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>';
  const FONTE = 'Montserrat, Arial, sans-serif';
  const tela2d = document.createElement('canvas').getContext('2d');
  const medir = (fonte) => (t) => { tela2d.font = fonte; return tela2d.measureText(t).width; };
  const L = () => window.CicluzAgendaMapaLayout;

  function abrir() {
    if (!tela) {
      tela = U.criarTela({ id: 'des-organograma-multifuncional', titulo: 'DES - Organograma Multifuncional', caminho: caminho(), icone: 'cadastro', voltar: () => menuBack(2, 'Cadastros Geral Colaboradores')(), cor: cor(), corTexto: COR_TEXTO });
      U.atalho(tela, 'Nova área', 'M12 5v14M5 12h14', () => novoLugar(null), { criar: true });
      // Abre mostrando só a Loja e as áreas (Rodrigo, 01/12/2026): cada toque desce um nível; com tudo aberto, o toque seguinte recolhe tudo.
      lugaresAtivos().filter((l) => !l.paiId && !l.fora).forEach((l) => recolhidos.add('l:' + l.id));
    }
    tela.ativar();
    render();
  }

  /** A árvore do desenho: Loja › lugares; no lugar aberto, os grupos (Cargos, Patrimônio, Produtos) antes dos lugares de baixo. */
  function arvoreDoMapa(d) {
    const tamanho = (n) => {
      const raiz = n.tipo === 'loja'; const fonte = (raiz ? '700 15px ' : '600 13px ') + FONTE;
      n.linhas = L().quebrar(n.nome, 170, medir(fonte), 2);
      const larguraTexto = Math.max(...n.linhas.map(medir(fonte)), medir('500 11px ' + FONTE)(n.meta), 30);
      n.w = Math.ceil(10 + 28 + 9 + Math.min(larguraTexto, 190) + 12);
      n.h = Math.max(raiz ? 50 : 44, 10 + n.linhas.length * 16 + 14 + 8);
      return n;
    };
    const visiveis = (paiId) => d.todos.filter((l) => l.paiId === paiId && !l.fora);
    const item = (x) => tamanho({ filhos: [], ...x });
    /** Grupo Cargos / Patrimônio / Produtos: dentro de um horário do setor (horarioId) ou, na área, "Cargos a mover". */
    const grupo = (l, qual, nome, icone, itens, horarioId) => {
      const id = 'g:' + l.id + ':' + (horarioId ? horarioId + ':' : '') + qual;
      return tamanho({ id, tipo: 'grupo', qual, lugar: l, horarioId, nome: nome + ' (' + itens.length + ')', icone, temFilhos: itens.length > 0, meta: abertos.has(id) ? 'Toque para fechar' : (itens.length ? 'Toque para ver' : 'Nenhum ainda'), filhos: abertos.has(id) ? itens : [] });
    };
    const posto = (l, p) => {
      const id = 'p:' + p.id; const gente = pessoasDoPosto(l, p, d.pessoas);
      const filhos = !abertos.has(id) ? [] : (gente.length ? gente.map((x) => item({ id: 'u:' + p.id + ':' + x.id, tipo: 'pessoa', nome: x.name, ref: x, posto: p, lugar: l, horarioId: p.horarioId, icone: ICONE_PESSOA, meta: 'Colaborador' }))
        : [item({ id: 'v:' + p.id, tipo: 'vaga', nome: 'Sem pessoa', posto: p, lugar: l, horarioId: p.horarioId, icone: ICONE_PESSOA, meta: 'Use Vincular pessoa' })]);
      return tamanho({ id, tipo: 'posto', ref: p, lugar: l, horarioId: p.horarioId, nome: nomeDoCargo(p.cargoId), icone: ICONE_CARGO, temFilhos: true,
        meta: gente.length + (gente.length === 1 ? ' pessoa' : ' pessoas') + (nomePagamento(p) ? ' · ' + nomePagamento(p) : ''), filhos });
    };
    /** Horário / escala ligado ao setor: embaixo dele, os cargos, o patrimônio e os produtos daquele horário. */
    const turno = (l, hid) => {
      const h = horarioPorId(hid); const id = 'h:' + l.id + ':' + hid;
      const postos = l.postos.filter((p) => p.horarioId === hid); const bens = bensNoHorario(l, hid, d); const prods = produtosNoHorario(l, hid, d);
      const filhos = !abertos.has(id) ? [] : [
        grupo(l, 'cargos', 'Cargos', ICONE_CARGO, postos.map((p) => posto(l, p)), hid),
        grupo(l, 'patrimonio', 'Patrimônio', ICONE_BEM, bens.map((b) => item({ id: 'b:' + hid + ':' + b.id, tipo: 'bem', nome: b.nome || 'Bem', ref: b, lugar: l, horarioId: hid, icone: ICONE_BEM, meta: b.numeroPatrimonio ? 'Patrimônio ' + b.numeroPatrimonio : 'Patrimônio' })), hid),
        grupo(l, 'produtos', 'Produtos', ICONE_PRODUTO, prods.map((p) => item({ id: 'm:' + l.id + ':' + hid + ':' + p.id, tipo: 'produto', nome: nomeDoProduto(p), ref: p, lugar: l, horarioId: hid, icone: ICONE_PRODUTO, meta: p.codigoInterno ? 'Código ' + p.codigoInterno : 'Produto' })), hid),
      ];
      const conta = [postos.length && postos.length + (postos.length === 1 ? ' cargo' : ' cargos'), bens.length && bens.length + (bens.length === 1 ? ' bem' : ' bens'), prods.length && prods.length + (prods.length === 1 ? ' produto' : ' produtos')].filter(Boolean).join(' · ');
      return tamanho({ id, tipo: 'horario', ref: h, lugar: l, horarioId: hid, nome: h.nome, icone: ICONE_RELOGIO, temFilhos: true, meta: 'Horário / Escala' + (conta ? ' · ' + conta : ''), filhos });
    };
    const lugar = (l) => {
      const fs = visiveis(l.id); const mostra = fs.filter((x) => !ocultosNoCiclo.has('l:' + x.id)); const grupos = []; const hs = COM_VINCULO(l) ? horariosDoLugar(l) : [];
      if (abertos.has('l:' + l.id)) {
        if (COM_VINCULO(l)) grupos.push(...hs.map((h) => turno(l, h)));
        else if (l.cargoIds.length) {
          grupos.push(grupo(l, 'mover', 'Cargos a mover', ICONE_CARGO, l.cargoIds.map((c) => item({ id: 'a:' + l.id + ':' + c, tipo: 'mover', nome: nomeDoCargo(c), cargoId: c, lugar: l, icone: ICONE_CARGO, meta: 'Mover para um setor' }))));
        }
      }
      const fa = fs.filter((x) => x.tipo === 'area').length; const fsets = fs.length - fa;
      const resumo = [fa && fa + (fa === 1 ? ' área' : ' áreas'), fsets && fsets + ' ' + (l.tipo === 'area' ? (fsets === 1 ? 'setor' : 'setores') : (fsets === 1 ? 'subsetor' : 'subsetores')),
        hs.length && hs.length + (hs.length === 1 ? ' horário' : ' horários')].filter(Boolean).join(' · ');
      const temFilhos = (COM_VINCULO(l) && hs.length > 0) || (!COM_VINCULO(l) && l.cargoIds.length > 0);
      return tamanho({ id: 'l:' + l.id, tipo: 'lugar', ref: l, nome: l.nome, sigla: l.sigla, temFilhos, temAbaixo: temFilhos || fs.length > 0, meta: nomeNivel(l.nivel) + (resumo ? ' · ' + resumo : ''), temEscondidos: mostra.length < fs.length, filhos: recolhidos.has('l:' + l.id) ? [] : [...grupos, ...mostra.map(lugar)] });
    };
    const areas = visiveis(null);
    return tamanho({ id: 'raiz', tipo: 'loja', nome: 'Loja', temAbaixo: areas.length > 0, meta: areas.length + (areas.length === 1 ? ' área' : ' áreas'), temEscondidos: areas.some((x) => ocultosNoCiclo.has('l:' + x.id)), filhos: recolhidos.has('raiz') ? [] : areas.filter((x) => !ocultosNoCiclo.has('l:' + x.id)).map(lugar) });
  }

  function render() {
    if (!tela) return;
    const d = lerTudo();
    const sec = U.secao('Organograma da loja');
    const corpo = el('div', 'org-mapa-corpo');
    const barra = el('div', 'org-mapa-barra');
    const visao = U.chips(VISOES, prefs.visao, (v) => { prefs.visao = v; guardarPrefs(); render(); });
    visao.setAttribute('aria-label', 'Visão');
    barra.append(visao);
    if (!L() || !LT()) {
      corpo.append(U.vazio('O organograma não carregou.', 'Recarregue a página.'));
    } else if (prefs.visao === 'barra') {
      corpo.append(barra, barras(d));
    } else {
      const arvore = arvoreDoMapa(d); herdarFormas(arvore);
      const todos = new Map(); (function ver(n) { todos.set(n.id, n); n.filhos.forEach(ver); })(arvore);
      if (!todos.has(selecionado)) selecionado = 'raiz';
      const zoom = (z) => { prefs.zoom = Math.min(2, Math.max(0.4, Math.round(z * 10) / 10)); guardarPrefs(); render(); };
      const zoomBox = el('div', 'org-mapa-zoom'); zoomBox.append(redondo('Diminuir o organograma', '<path d="M5 12h14"/>', () => zoom(prefs.zoom - 0.1)), el('span', 'org-mapa-zoom-valor', Math.round(prefs.zoom * 100) + '%'), redondo('Aumentar o organograma', '<path d="M12 5v14M5 12h14"/>', () => zoom(prefs.zoom + 0.1)));
      const geral = el('div', 'org-mapa-geral');
      const planoLoja = planoDaSetinha(arvore);
      if (planoLoja) geral.append(redondo(rotuloSetinha(planoLoja) + ' em todo o organograma (cada toque abre mais um nível; com tudo aberto, cada toque fecha um nível, de baixo para cima, até esconder tudo, e recomeça)', SETAS_CICLO, () => passoDaSetinha(arvore)));
      if (Object.keys(posicoes).length || Object.keys(ordem).length || Object.keys(formas).length) geral.append(redondo('Arrumar sozinho (desfaz o que foi arrastado)', '<path d="M4 4v6h6"/><path d="M4 10a8 8 0 1 1 2 6"/>', arrumarSozinho));
      barra.append(geral, zoomBox);
      corpo.append(barra, barraDoTopico(todos.get(selecionado), d), desenhar(arvore, todos, d));
    }
    sec.append(corpo);
    const texto = 'Tudo vem dos cadastros: aqui só se escolhe e liga. Toque no bloco para expandir mais um nível (com tudo aberto, cada toque fecha um nível, de baixo para cima); o + na borda cria um lugar ao lado ou dentro; dois toques abrem o cadastro; segure e arraste para mudar de ordem, soltar no desenho ou passar para outra linha (outro setor ou área). A Barra mostra o horário de cada pessoa no dia.';
    tela.body.replaceChildren(U.infoDaLista(sec, texto, 'organograma-multifuncional'));
    const area = tela.body.querySelector('.org-mapa-area'); const alvo = area && area.querySelector('.org-mapa-no.selecionado');
    if (alvo) { const a = area.getBoundingClientRect(); const b = alvo.getBoundingClientRect(); if (b.left < a.left || b.right > a.right) area.scrollLeft += b.left - a.left - (a.width - b.width) / 2; }
  }
  function arrumarSozinho() {
    U.confirmar('Arrumar o organograma sozinho?', 'Os tópicos arrastados voltam para a arrumação automática e para a ordem do cadastro, e os blocos de baixo voltam a ficar lado a lado. Nada muda nos cadastros.', 'Arrumar', () => { posicoes = {}; guardarPosicoes(); ordem = {}; guardarOrdem(); formas = {}; guardarFormas(); render(); return null; }, { cor: cor(), corTexto: COR_TEXTO });
  }
  function redondo(rotulo, desenho, acao) { const b = el('button', 'shortcut-circle compras-redondo'); b.type = 'button'; b.title = rotulo; b.setAttribute('aria-label', rotulo); b.innerHTML = U.svg(desenho); b.onclick = acao; return b; }

  /** O que dá para fazer com o tópico selecionado: [rótulo, ação, desenho do ícone (redondo) ou nada (botão com texto)]. */
  function acoesDe(t, d) {
    const l = t.lugar || (t.tipo === 'lugar' ? t.ref : null);
    switch (t.tipo) {
      case 'loja': return escondidos(null, d);
      case 'lugar': return [
        ['Editar ' + nomeNivel(l.nivel).toLowerCase(), () => LT().editarLugar({ id: l.id, aoSalvar: () => render(), excluir: { legenda: 'Excluir do organograma', rotulo: 'Tirar ' + l.nome + ' e tudo abaixo dele', acao: () => tirarDoOrganograma(l) } }), LAPIS],
        ...(l.nivel < 4 ? escondidos(l.id, d) : []),
        ...(COM_VINCULO(l) ? [['Vincular horário', () => vincularHorario(l)]] : []),
      ];
      case 'grupo': return t.qual === 'cargos' ? [['Vincular cargo', () => editarPosto(l, null, t.horarioId)]] : t.qual === 'patrimonio' ? [['Vincular patrimônio', () => vincularBens(l, d, t.horarioId)]] : t.qual === 'produtos' ? [['Vincular produto', () => vincularProdutos(l, d, t.horarioId)]] : [];
      case 'posto': return [['Editar cargo', () => editarPosto(l, t.ref), LAPIS], ['Vincular pessoa', () => vincularPessoa(l, t.ref, d)]];
      case 'horario': return [['Editar horário', () => editarHorario(t.ref), LAPIS], ['Vincular cargo', () => editarPosto(l, null, t.horarioId)], ['Vincular patrimônio', () => vincularBens(l, d, t.horarioId)], ['Vincular produto', () => vincularProdutos(l, d, t.horarioId)], ['Tirar ' + t.nome + ' de ' + l.nome, () => tirarHorario(l, t.horarioId, d), ICONE_TIRAR]];
      case 'vaga': return [['Vincular pessoa', () => vincularPessoa(l, t.posto, d)]];
      case 'pessoa': return [['Tirar ' + t.nome + ' deste lugar', () => tirarPessoa(l, t.ref), ICONE_TIRAR]];
      case 'bem': return [['Tirar ' + t.nome + ' deste horário', () => tirarDoHorario(l, t.horarioId, 'bem', t.ref.id, t.nome), ICONE_TIRAR]];
      case 'produto': return [['Tirar ' + t.nome + ' deste horário', () => tirarDoHorario(l, t.horarioId, 'produto', t.ref.id, t.nome), ICONE_TIRAR]];
      case 'mover': return [['Mover para um setor', () => moverCargoDaArea(l, t.cargoId, d)]];
      default: return [];
    }
  }
  /** Lugares do cadastro que estão fora do organograma, abaixo de paiId: "Mostrar …" traz de volta. */
  function escondidos(paiId, d) {
    const fora = d.todos.filter((x) => x.paiId === paiId && x.fora);
    if (!fora.length) return [];
    const nivel = fora[0].nivel; // pelo tipo do próprio lugar escondido (dentro de área pode ser área ou setor, P-72)
    return [['Mostrar ' + (fora.length === 1 ? nomeNivel(nivel).toLowerCase() + ' escondid' + (nivel === 1 ? 'a' : 'o') : fora.length + ' escondidos'), () => mostrarEscondidos(fora, nivel), ICONE_OLHO]];
  }
  const podeAbrir = (t) => ['lugar', 'horario', 'grupo', 'posto'].includes(t.tipo);

  function barraDoTopico(t, d) {
    const barra = el('div', 'org-mapa-topico'); barra.setAttribute('role', 'toolbar'); barra.setAttribute('aria-label', 'Tópico selecionado: ' + t.nome);
    const nome = el('div', 'org-mapa-topico-nome'); nome.append(el('small', null, 'Selecionado'), el('b', null, t.nome));
    if (t.tipo === 'lugar' && !COM_VINCULO(t.ref)) nome.append(el('small', 'org-mapa-topico-dica', 'Na área entram áreas e setores; horário, cargo, patrimônio e produto entram no setor ou subsetor.'));
    if (t.tipo === 'lugar' && COM_VINCULO(t.ref)) { const fora = textoFora(foraDoDesenho(t.ref, d)); nome.append(el('small', 'org-mapa-topico-dica', fora ? 'Fora do organograma por estar sem horário: ' + fora + '. Ligue a um horário para aparecer.' : 'Primeiro o horário; depois, nele, o cargo, o patrimônio e o produto.')); }
    const acoes = el('div', 'org-mapa-topico-acoes');
    acoesDe(t, d).forEach(([rotulo, acao, desenho]) => acoes.append(desenho ? redondo(rotulo, desenho, acao) : U.botaoTitulo(rotulo, rotulo, acao)));
    // Forma (Rodrigo, 01/12/2026): vale do SELECIONADO para baixo, só naquela hierarquia; com a Loja selecionada, vale para o organograma inteiro.
    if (t.filhos.length || t._forma !== 'lado' || t.tipo === 'loja') { const fm = FORMAS.find((x) => x[0] === t._forma) || FORMAS[0]; const bf = redondo('Forma de ' + t.nome + ' para baixo (hoje: ' + fm[1].toLowerCase() + ')', fm[2], () => menuDeFormas(t, bf)); acoes.prepend(bf); }
    barra.append(nome, acoes);
    return barra;
  }

  /** Ciclo do toque (Rodrigo, 01/12/2026, versão vigente): cada toque no bloco ABRE mais um nível embaixo dele (lugares, áreas de dentro, horários,
   *  grupos, cargos, até as pessoas) até tudo aberto; depois cada toque FECHA um nível, de baixo para cima, até não sobrar nada embaixo do bloco
   *  (nem os lugares de baixo), e o ciclo recomeça. O botão cinza do topo faz o mesmo com o organograma inteiro. Devolve null quando não há o que abrir
   *  nem fechar. Recolhido, o lugar não mostra nem os lugares de baixo; ao abrir de novo, aparece só o nível de baixo (os lugares de baixo vêm recolhidos). */
  const direcao = new Map(); /* para onde vai o próximo toque de cada bloco: abrir ou fechar */
  function planoDaSetinha(t) {
    const nos = []; (function ver(n, nv) { nos.push([n, nv]); n.filhos.forEach((f) => ver(f, nv + 1)); })(t, 0);
    const fechado = (n) => (recolhidos.has(n.id) && n.temAbaixo) || (podeAbrir(n) && n.temFilhos && !abertos.has(n.id)) || (!recolhidos.has(n.id) && n.temEscondidos);
    const fechados = nos.filter((x) => fechado(x[0]));
    let dir = direcao.get(t.id) || 'abrir';
    if (dir === 'abrir' && !fechados.length) dir = 'fechar'; else if (dir === 'fechar' && nos.length < 2) dir = 'abrir';
    if (dir === 'abrir') { if (!fechados.length) return null; const nv = Math.min(...fechados.map((x) => x[1])); return { dir, alvos: fechados.filter((x) => x[1] === nv).map((x) => x[0]) }; }
    if (nos.length < 2) return null;
    /* Fecha (Rodrigo, 01/12/2026): primeiro o que é da própria área tocada (setores, horários, cargos…), de baixo para cima; depois o das áreas de dentro,
       uma camada de área por vez; sobra "área com área" e só então as áreas de dentro recolhem, também de baixo para cima. camada = quantas áreas
       há entre o bloco tocado e o tópico; os alvos são os tópicos que somem neste toque. */
    const eArea = (n) => n.tipo === 'lugar' && n.ref.tipo === 'area';
    const camada = new Map([[t.id, 0]]); const pai = new Map();
    (function ver(n) { n.filhos.forEach((f) => { pai.set(f.id, n); camada.set(f.id, camada.get(n.id) + (n !== t && eArea(n) ? 1 : 0)); ver(f); }); })(t);
    const abaixo = nos.filter((x) => x[1] > 0); const comuns = abaixo.filter((x) => !eArea(x[0]));
    const grupo = comuns.length ? (() => { const c = Math.min(...comuns.map((x) => camada.get(x[0].id))); return comuns.filter((x) => camada.get(x[0].id) === c); })() : abaixo;
    const fundo = Math.max(...grupo.map((x) => x[1]));
    return { dir, alvos: grupo.filter((x) => x[1] === fundo).map((x) => x[0]), pai };
  }
  function passoDaSetinha(t) {
    const plano = planoDaSetinha(t); if (!plano) return;
    // some o tópico: o lugar é escondido sozinho (os irmãos de outro tipo ficam); o resto (horário, grupo, cargo, pessoa…) some fechando o de cima
    if (plano.dir === 'fechar') plano.alvos.forEach((n) => { if (n.tipo === 'lugar') ocultosNoCiclo.add(n.id); else { const p = plano.pai.get(n.id); if (p) abertos.delete(p.id); } });
    else plano.alvos.forEach((n) => {
      if (!recolhidos.has(n.id) && n.temEscondidos) { const paiId = n.tipo === 'loja' ? null : n.ref.id; lugaresAtivos().filter((x) => x.paiId === paiId).forEach((x) => ocultosNoCiclo.delete('l:' + x.id)); }
      if (recolhidos.has(n.id)) {
        recolhidos.delete(n.id);
        const paiId = n.tipo === 'loja' ? null : n.ref.id;
        lugaresAtivos().filter((x) => x.paiId === paiId && !x.fora).forEach((x) => { recolhidos.add('l:' + x.id); ocultosNoCiclo.delete('l:' + x.id); });
      }
      if (podeAbrir(n) && n.temFilhos) abertos.add(n.id);
    });
    direcao.set(t.id, plano.dir); render(); focarDesenho();
  }
  /* Setas (30/11/2026): seta para baixo só expande, seta para cima só recolhe; as duas setas juntas (botão do topo) fazem o ciclo inteiro. */
  const SETAS_CICLO = '<path d="m7 9 5-5 5 5"/><path d="m7 15 5 5 5-5"/>';
  const rotuloSetinha = (plano) => (plano.dir === 'abrir' ? 'Expandir mais um nível' : 'Recolher um nível');
  /** "+" delicado na borda do bloco (aparece com o mouse em cima e no bloco selecionado): à direita, um lugar novo ao lado (mesmo nível, mesmo
   *  pai); embaixo, um lugar novo dentro. Abre o próprio cadastro DES - Área / Setor. */
  const podeCriarDentro = (t) => t.tipo === 'loja' || (t.tipo === 'lugar' && t.ref.nivel < 4);
  const podeCriarAoLado = (t) => t.tipo === 'lugar';
  const criarDentro = (t) => novoLugar(t.tipo === 'loja' ? null : t.ref);
  const criarAoLado = (t, d) => novoLugar(t.ref.paiId ? d.porId.get(t.ref.paiId) : null, t.ref.tipo); // ao lado: do mesmo tipo (área ao lado de área)
  const rotuloDentro = (t) => (t.tipo === 'loja' ? 'Nova área' : t.ref.tipo === 'area' ? 'Nova área ou setor dentro de ' + t.nome : 'Novo ' + nomeNivel(t.ref.nivel + 1).toLowerCase() + ' dentro de ' + t.nome);
  const rotuloAoLado = (t) => (t.ref.nivel === 1 ? 'Nova área ao lado de ' : 'Novo ' + nomeNivel(t.ref.nivel).toLowerCase() + ' ao lado de ') + t.nome;
  const MAIS = '<path d="M12 7v10M7 12h10"/>';
  /** Letra sobre a cor do lugar (área com as cores invertidas): escura nas cores claras, branca nas escuras. */
  const tintaSobre = (hex) => { const c = String(hex || '').replace('#', ''); if (c.length !== 6) return '#fff'; return (parseInt(c.slice(0, 2), 16) * 299 + parseInt(c.slice(2, 4), 16) * 587 + parseInt(c.slice(4, 6), 16) * 114) / 1000 > 150 ? '#171717' : '#fff'; };

  function desenhar(arvore, todos, d) {
    // Ordem arrastada: só entre os lugares do mesmo tópico de cima; os grupos (Cargos, Patrimônio, Produtos) continuam antes deles.
    (function ordenar(n) {
      const o = ordem[n.id];
      if (Array.isArray(o)) {
        const ix = new Map(o.map((id, i) => [id, i])); const lugares = n.filhos.filter((f) => f.tipo === 'lugar');
        const pesoDe = new Map(lugares.map((f, i) => [f.id, ix.has(f.id) ? ix.get(f.id) : o.length + i]));
        n.filhos = [...n.filhos.filter((f) => f.tipo !== 'lugar'), ...lugares.sort((a, b) => pesoDe.get(a.id) - pesoDe.get(b.id))];
      }
      n.filhos.forEach(ordenar);
    })(arvore);
    const pos = L().calcular(arvore, 'organograma', { recolhidos: new Set(), hgap: 44, vgap: 12, forma: (n) => n._forma });
    const M = 16; const R = Math.min(20, Math.max(12, 12 / prefs.zoom)); /* área de toque do "+" com 24 px na tela no zoom pequeno; o desenho do botão é menor (delicado) */
    const area = el('div', 'org-mapa-area'); area.tabIndex = 0; area.setAttribute('role', 'tree');
    area.setAttribute('aria-label', 'Organograma da loja. Enter: expandir mais um nível (com tudo aberto, fecha um nível, de baixo para cima); +: novo lugar dentro; menos: tirar do organograma; F2: editar. Segure e arraste um bloco para mudar de ordem ou passar para outra linha.');
    const s = (tag, at = {}) => { const e = document.createElementNS(NS, tag); Object.entries(at).forEach(([k, v]) => e.setAttribute(k, v)); return e; };
    // Posição: a automática mais o que foi arrastado no tópico e nos de cima dele.
    const pai = new Map(); (function ver(n) { n.filhos.forEach((f) => { pai.set(f.id, n.id); ver(f); }); })(arvore);
    const desloc = (id) => { let x = 0, y = 0; for (let k = id; k; k = pai.get(k)) { const v = posicoes[k]; if (Array.isArray(v)) { x += +v[0] || 0; y += +v[1] || 0; } } return [x, y]; };
    const onde = new Map(); pos.nos.forEach((p) => { const [x, y] = desloc(p.no.id); onde.set(p.no.id, { p, x: p.x + x, y: p.y + y }); });
    /* Ramo solto nunca fica por cima (30/11/2026): cada tópico arrastado para fora, do mais alto para o mais baixo, é empurrado com tudo o que
       tem embaixo para o lugar livre mais perto. Recalcula a cada desenho: se outro ramo crescer, ele sai da frente de novo. */
    const subDe = (n, set = new Set()) => { if (onde.has(n.id)) set.add(n.id); n.filhos.forEach((f) => subDe(f, set)); return set; };
    const profundidade = (id) => { let k = 0; for (let x = pai.get(id); x; x = pai.get(x)) k++; return k; };
    const ajuste = new Map();
    const FOLGA = 14;
    Object.keys(posicoes).filter((id) => onde.has(id)).sort((a, b) => profundidade(a) - profundidade(b)).forEach((id) => {
      const sub = subDe(todos.get(id)); const outros = [];
      onde.forEach((o, k) => { if (!sub.has(k)) outros.push([o.x - FOLGA, o.y - FOLGA, o.x + o.p.w + FOLGA, o.y + o.p.h + FOLGA + R]); });
      let bx0 = Infinity, by0 = Infinity, bx1 = -Infinity, by1 = -Infinity;
      sub.forEach((k) => { const o = onde.get(k); bx0 = Math.min(bx0, o.x); by0 = Math.min(by0, o.y); bx1 = Math.max(bx1, o.x + o.p.w); by1 = Math.max(by1, o.y + o.p.h); });
      const livre = (sx, sy) => outros.every((r) => bx1 + sx <= r[0] || bx0 + sx >= r[2] || by1 + sy <= r[1] || by0 + sy >= r[3]);
      let achou = [0, 0];
      busca: for (let k = 0; k <= 400; k++) {
        for (const [sx, sy] of k ? [[0, k * 8], [k * 8, 0], [-k * 8, 0], [0, -k * 8], [k * 8, k * 8], [-k * 8, k * 8]] : [[0, 0]]) if (livre(sx, sy)) { achou = [sx, sy]; break busca; }
      }
      if (achou[0] || achou[1]) { ajuste.set(id, achou); sub.forEach((k) => { const o = onde.get(k); o.x += achou[0]; o.y += achou[1]; }); }
    });
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    onde.forEach(({ p, x, y }) => { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x + p.w); y1 = Math.max(y1, y + p.h + 2 * R); });
    if (!onde.size) { x0 = y0 = 0; x1 = y1 = 1; }
    const W = x1 - x0 + M * 2; const H = y1 - y0 + M * 2;
    const svg = s('svg', { viewBox: (x0 - M) + ' ' + (y0 - M) + ' ' + W + ' ' + H, width: Math.round(W * prefs.zoom), height: Math.round(H * prefs.zoom), class: 'org-mapa-svg' });
    const camadaLig = s('g'); const camadaNos = s('g'); svg.append(camadaLig, camadaNos);
    const linhas = []; const grupos = new Map();
    const caminhoDa = (l, extra) => {
      const a = onde.get(l.de), b = onde.get(l.para); const ea = extra(l.de), eb = extra(l.para);
      if (l.tipo === 'horiz') { // hierarquia na horizontal: sai da lateral do de cima e entra pela lateral do de baixo, em cotovelo
        const dir = l.lado === 'dir'; const xa = a.x + ea[0] + (dir ? a.p.w : 0), ya = a.y + ea[1] + a.p.h / 2, xb = b.x + eb[0] + (dir ? 0 : b.p.w), yb = b.y + eb[1] + b.p.h / 2; const mx = (xa + xb) / 2;
        return `M${xa} ${ya}H${mx}V${yb}H${xb}`;
      }
      if (l.tipo === 'lista') { // em lista: o tronco desce do canto do de cima e entra pela lateral de cada um
        const dir = l.lado === 'dir'; const xa = a.x + ea[0] + (dir ? a.p.w - Math.min(18, a.p.w / 2) : Math.min(18, a.p.w / 2)); const yb = b.y + eb[1] + b.p.h / 2;
        return `M${xa} ${a.y + ea[1] + a.p.h}V${yb}H${b.x + eb[0] + (dir ? b.p.w : 0)}`;
      }
      const xa = a.x + ea[0] + a.p.w / 2, ya = a.y + ea[1] + a.p.h, xb = b.x + eb[0] + b.p.w / 2, yb = b.y + eb[1]; const my = (ya + yb) / 2;
      return `M${xa} ${ya}V${my}H${xb}V${yb}`;
    };
    const semExtra = () => [0, 0];
    pos.ligacoes.forEach((l) => {
      const filho = todos.get(l.para);
      const linha = s('path', { d: caminhoDa(l, semExtra), class: 'org-mapa-ligacao' });
      const dono = filho && (filho.tipo === 'lugar' ? filho.ref : filho.lugar);
      if (dono) linha.style.setProperty('--no-cor', dono.cor);
      camadaLig.append(linha); linhas.push({ l, linha });
    });
    const botaoNoTopico = (cx, cy, rotulo, desenho, acao) => {
      const b = s('g', { class: 'org-mapa-mais', transform: `translate(${cx} ${cy})`, role: 'button', 'aria-label': rotulo });
      const dica = s('title'); dica.textContent = rotulo; b.append(dica, s('circle', { class: 'org-mapa-mais-alvo', r: R }), s('circle', { class: 'org-mapa-mais-anel', r: Math.round(R * 0.6) }));
      const li = Math.round(R * 0.95); const ic = s('svg', { x: -li / 2, y: -li / 2, width: li, height: li, viewBox: '0 0 24 24', class: 'org-mapa-mais-icone' }); ic.innerHTML = desenho; b.append(ic);
      b.addEventListener('pointerdown', (e) => e.stopPropagation());
      b.addEventListener('click', (e) => { e.stopPropagation(); acao(); });
      return b;
    };
    pos.nos.forEach((p) => {
      const t = p.no; const o = onde.get(t.id);
      const g = s('g', { class: 'org-mapa-no tipo-' + t.tipo + (t.tipo === 'lugar' && t.ref.nivel === 1 ? ' area' : '') + (t.id === selecionado ? ' selecionado' : '') + (podeAbrir(t) && abertos.has(t.id) && !recolhidos.has(t.id) ? ' aberto' : ''), transform: `translate(${o.x} ${o.y})`, role: 'treeitem', 'aria-label': t.nome + ', ' + t.meta, 'data-id': t.id });
      if (podeAbrir(t) || t.temAbaixo) g.setAttribute('aria-expanded', String(t.filhos.length > 0));
      if (t.tipo === 'lugar') { g.style.setProperty('--no-cor', t.ref.cor); g.style.setProperty('--no-tinta', tintaSobre(t.ref.cor)); }
      const dicaMouse = s('title'); dicaMouse.textContent = t.nome + ' — ' + t.meta; g.append(dicaMouse);
      g.append(s('rect', { class: 'org-mapa-caixa', width: p.w, height: p.h, rx: 10 }));
      const lado = 28; const ix = 10; const iy = (p.h - lado) / 2;
      g.append(s('rect', { class: 'org-mapa-id', x: ix, y: iy, width: lado, height: lado, rx: 7 }));
      if (t.tipo === 'lugar') { const tx = s('text', { class: 'org-mapa-sigla', x: ix + lado / 2, y: iy + lado / 2 + 4, 'text-anchor': 'middle' }); tx.textContent = t.sigla || '?'; g.append(tx); } else {
        const ic = s('svg', { x: ix + (lado - 16) / 2, y: iy + (lado - 16) / 2, width: 16, height: 16, viewBox: '0 0 24 24', class: 'org-mapa-icone' });
        ic.innerHTML = t.tipo === 'loja' ? ICONE_LOJA : t.tipo === 'posto' ? desenhoDoCargo(t.ref) : t.icone; g.append(ic);
      }
      const xt = ix + 28 + 9; const alturaTexto = t.linhas.length * 16 + 14; let y = (p.h - alturaTexto) / 2 + 12;
      t.linhas.forEach((ln) => { const tx = s('text', { class: 'org-mapa-nome', x: xt, y }); tx.textContent = ln; g.append(tx); y += 16; });
      const meta = s('text', { class: 'org-mapa-meta', x: xt, y: y + 1 }); meta.textContent = L().quebrar(t.meta, 186, medir('500 11px ' + FONTE), 1)[0] || ''; g.append(meta);
      // "+" delicado na borda: à direita (lugar ao lado) e embaixo (lugar dentro).
      if (podeCriarAoLado(t)) g.append(botaoNoTopico(p.w + 3, p.h / 2, rotuloAoLado(t), MAIS, () => criarAoLado(t, d)));
      if (podeCriarDentro(t)) g.append(botaoNoTopico(p.w / 2, p.h + 3, rotuloDentro(t), MAIS, () => criarDentro(t)));
      if (t.filhos.length > 1 || (t.filhos.length && t._forma !== 'lado')) { const fm = FORMAS.find((x) => x[0] === t._forma); const bf = botaoNoTopico(p.w - 2, 2, 'Forma de ' + t.nome + ' para baixo (hoje: ' + fm[1].toLowerCase() + ')', fm[2], () => menuDeFormas(t, bf)); bf.classList.add('org-mapa-forma'); g.append(bf); }
      // Um toque expande (espera um instante para o duplo clique, que abre o cadastro, onde se exclui).
      let espera = null;
      g.addEventListener('click', () => { if (arrastou) { arrastou = false; return; } clearTimeout(espera); espera = setTimeout(() => tocar(t), 240); });
      g.addEventListener('dblclick', (e) => { e.preventDefault(); clearTimeout(espera); const a = acoesDe(t, d).find((x) => x[2] === LAPIS); if (a) a[1](); });
      if (t.tipo !== 'loja') g.addEventListener('pointerdown', (e) => pegar(e, t, g));
      camadaNos.append(g); grupos.set(t.id, { g, o });
    });

    /* Segurar e arrastar: o mouse arrasta depois de 6 px; no dedo, segurar 0,35 s sem mexer e então arrastar (mexer antes disso rola o quadro). */
    let arrastou = false;
    function pegar(e, t, g) {
      if (e.button !== 0) return;
      e.stopPropagation();
      const toque = e.pointerType === 'touch'; const ini = { x: e.clientX, y: e.clientY, sl: area.scrollLeft }; let ultimoY = e.clientY;
      const rolaPagina = (() => { for (let n = area.parentElement; n; n = n.parentElement) { const oy = getComputedStyle(n).overflowY; if ((oy === 'auto' || oy === 'scroll') && n.scrollHeight > n.clientHeight) return n; } return document.scrollingElement; })();
      let modo = toque ? 'esperando' : 'pronto'; let dx = 0, dy = 0;
      const sub = new Set(); (function ver(n) { sub.add(n.id); n.filhos.forEach(ver); })(t);
      const timer = toque ? setTimeout(() => { if (modo === 'esperando') { modo = 'pronto'; g.classList.add('segurado'); } }, 350) : null;
      const extra = (id) => (sub.has(id) ? [dx, dy] : [0, 0]);
      /* Como no mapa mental: perto da linha dos irmãos ele corre na mesma linha e troca de ordem (uma barrinha mostra onde entra);
         puxado para fora da linha vira um ramo solto, que ao soltar vai para o lugar livre mais perto.
         Outra linha (Rodrigo, 01/12/2026): o lugar solto no meio de outro bloco (Loja, área, setor) entra dentro dele; solto entre os blocos de
         outra linha entra naquela linha, no ponto da barrinha — nos dois casos passa a pertencer ao novo tópico de cima NO CADASTRO, com tudo o
         que tem embaixo, depois da confirmação. O cargo solto em cima de outro setor (ou de algo dele) passa para lá com as pessoas dele. */
      const o = onde.get(t.id); const meu = Array.isArray(posicoes[t.id]) ? posicoes[t.id] : [0, 0]; const aj = ajuste.get(t.id) || [0, 0];
      /* O destino é a PONTA do mouse / dedo (01/12/2026), não o centro do bloco: pegar o bloco pela beirada não muda para onde ele vai. */
      const r0 = g.getBoundingClientRect(); const pega = [(e.clientX - r0.left) / prefs.zoom, (e.clientY - r0.top) / prefs.zoom];
      const linhaY = o.y - (+meu[1] || 0) - aj[1];
      const todosIrmaos = t.tipo === 'lugar' && pai.has(t.id) ? todos.get(pai.get(t.id)).filhos.filter((f) => f.tipo === 'lugar' && f.id !== t.id) : [];
      const irmaos = todosIrmaos.filter((f) => onde.has(f.id) && !posicoes[f.id]); /* os que estão na linha (os soltos não contam para a ordem visível) */
      let naLinha = false; let entra = 0; let destino = null; let realce = null;
      /* A linha dele mesmo só vale entre os irmãos (01/12/2026): todos os setores ficam na mesma altura do desenho; passando dos irmãos, é a linha de outro tópico. */
      const minhaFaixa = [o, ...irmaos.map((f) => onde.get(f.id))].reduce((a, q) => [Math.min(a[0], q.x - 40), Math.max(a[1], q.x + q.p.w + 40)], [Infinity, -Infinity]);
      const naMinhaLinha = (px, py) => irmaos.length > 0 && Math.abs(py - linhaY - o.p.h / 2) < o.p.h * 0.8 && px >= minhaFaixa[0] && px <= minhaFaixa[1];
      const marca = s('rect', { class: 'org-mapa-encaixe', width: 4, height: o.p.h, rx: 2, y: linhaY });
      const lugaresDoCadastro = LT().lugares();
      const alturaDe = (id) => 1 + Math.max(0, ...lugaresDoCadastro.filter((x) => x.paiId === id).map((x) => alturaDe(x.id)));
      /** Por que o lugar t não pode entrar no tópico n (Loja ou lugar); '' quando pode. */
      const motivoLugar = (n) => {
        // P-72: área vai para a Loja ou para dentro de área, sem limite; setor só dentro de área ou de setor, até Setor › Subsetor › Subsetor
        if (t.ref.tipo === 'area') return n.tipo === 'loja' || n.ref.tipo === 'area' ? '' : 'Área não entra em setor: solte numa área ou na Loja.';
        if (n.tipo === 'loja') return 'Setor fica sempre dentro de uma área.';
        const nivel = n.ref.tipo === 'area' ? 2 : n.ref.nivel + 1;
        return nivel + alturaDe(t.ref.id) - 1 > 4 ? 'Passaria de Setor › Subsetor › Subsetor.' : '';
      };
      const lugarDoNo = (n) => (n.tipo === 'lugar' ? n.ref : n.lugar);
      const dentroDe = (n, cx, cy, folga) => { const q = onde.get(n.id); return cx >= q.x + q.p.w * folga && cx <= q.x + q.p.w * (1 - folga) && cy >= q.y && cy <= q.y + q.p.h; };
      /** Para onde o tópico arrastado iria se soltasse agora (ponta do mouse / dedo em cx, cy, no desenho). */
      const acharDestino = (cx, cy) => {
        const candidatos = [...todos.values()].filter((n) => !sub.has(n.id) && onde.has(n.id));
        if (t.tipo === 'posto') {
          const n = candidatos.find((x) => lugarDoNo(x) && dentroDe(x, cx, cy, 0)); const l = n && lugarDoNo(n);
          if (!l || (l.id === t.lugar.id && n.horarioId === t.horarioId)) return null;
          if (!COM_VINCULO(l)) return { tipo: 'cargo', no: n, lugar: l, motivo: 'Na área não entra cargo: solte num horário de um setor ou subsetor.' };
          return { tipo: 'cargo', no: n, lugar: l, horarioId: n.horarioId, motivo: n.horarioId ? '' : 'O cargo entra num horário: solte em cima de um horário do setor (P-72).' };
        }
        if (t.tipo !== 'lugar') return null;
        // Em cima do bloco (menos uma beiradinha de 8%) = entra DENTRO dele; nos vãos entre os blocos = entra na linha. Com o zoom pequeno o bloco fica estreito: a área de "dentro" tem que ser quase o bloco todo (01/12/2026).
        const dentro = candidatos.find((x) => (x.tipo === 'lugar' || x.tipo === 'loja') && dentroDe(x, cx, cy, 0.08));
        if (dentro) return dentro.id === pai.get(t.id) ? null : { tipo: 'dentro', no: dentro, motivo: motivoLugar(dentro) };
        let melhor = null;
        candidatos.filter((n) => (n.tipo === 'lugar' || n.tipo === 'loja') && n.id !== pai.get(t.id)).forEach((n) => {
          const fila = n.filhos.filter((f) => f.tipo === 'lugar' && onde.has(f.id) && !posicoes[f.id] && !sub.has(f.id)); if (!fila.length) return;
          const ys = onde.get(fila[0].id).y; const dist = Math.abs(cy - ys - o.p.h / 2);
          const xs = fila.map((f) => onde.get(f.id)); const x0 = Math.min(...xs.map((q) => q.x)) - 40; const x1 = Math.max(...xs.map((q) => q.x + q.p.w)) + 40;
          if (dist < o.p.h * 0.8 && cx >= x0 && cx <= x1 && (!melhor || dist < melhor.dist)) melhor = { tipo: 'linha', no: n, fila, dist, y: ys };
        });
        if (!melhor) return null;
        melhor.entra = melhor.fila.filter((f) => { const q = onde.get(f.id); return q.x + q.p.w / 2 < cx; }).length;
        melhor.motivo = motivoLugar(melhor.no);
        return melhor;
      };
      const pintarRealce = (id) => {
        if (realce === id) return; if (realce && grupos.get(realce)) grupos.get(realce).g.classList.remove('destino');
        realce = id; if (id && grupos.get(id)) grupos.get(id).g.classList.add('destino');
      };
      const barraEntre = (fila, i, y) => {
        const antes = fila[i - 1] && onde.get(fila[i - 1].id); const depois = fila[i] && onde.get(fila[i].id);
        const xm = antes && depois ? (antes.x + antes.p.w + depois.x) / 2 : antes ? antes.x + antes.p.w + 10 : depois.x - 10;
        marca.setAttribute('x', xm - 2); marca.setAttribute('y', y); if (!marca.parentNode) camadaLig.append(marca);
      };
      const mover = (ev) => {
        if (ev.pointerId !== e.pointerId) return;
        const mx = ev.clientX - ini.x, my = ev.clientY - ini.y;
        if (modo === 'esperando') { if (Math.hypot(mx, my) > 8) { modo = 'rolando'; clearTimeout(timer); } else return; }
        if (modo === 'rolando') { area.scrollLeft = ini.sl - mx; if (rolaPagina) rolaPagina.scrollTop -= ev.clientY - ultimoY; ultimoY = ev.clientY; return; }
        if (modo === 'pronto') { if (Math.hypot(mx, my) < 6) return; modo = 'arrastando'; area.classList.add('arrastando-topico'); sub.forEach((id) => { const x = grupos.get(id); if (x) camadaNos.append(x.g); }); }
        ev.preventDefault();
        dx = Math.round(mx / prefs.zoom); dy = Math.round(my / prefs.zoom);
        const centro = o.x + dx + pega[0]; const altura = o.y + dy + pega[1]; // a ponta do mouse / dedo, no desenho
        destino = acharDestino(centro, altura);
        if (destino && destino.tipo === 'linha' && naMinhaLinha(centro, altura)) destino = null; /* entre os irmãos, a linha dele mesmo ganha */
        naLinha = !destino && naMinhaLinha(centro, altura);
        if (naLinha) {
          dy = linhaY - o.y;
          entra = irmaos.filter((f) => { const q = onde.get(f.id); return q.x + q.p.w / 2 < centro; }).length;
          barraEntre(irmaos, entra, linhaY);
        } else if (destino && destino.tipo === 'linha' && !destino.motivo) {
          dy = destino.y - o.y; barraEntre(destino.fila, destino.entra, destino.y);
        } else if (marca.parentNode) marca.remove();
        pintarRealce(destino && !destino.motivo ? destino.no.id : null);
        sub.forEach((id) => { const x = grupos.get(id); if (x) x.g.setAttribute('transform', `translate(${x.o.x + dx} ${x.o.y + dy})`); });
        linhas.forEach(({ l, linha }) => { if (sub.has(l.de) || sub.has(l.para)) linha.setAttribute('d', caminhoDa(l, extra)); });
      };
      const soltar = (ev) => {
        if (ev.pointerId !== e.pointerId) return;
        clearTimeout(timer); window.removeEventListener('pointermove', mover); window.removeEventListener('pointerup', soltar); window.removeEventListener('pointercancel', soltar);
        g.classList.remove('segurado'); area.classList.remove('arrastando-topico'); marca.remove(); pintarRealce(null);
        if (modo === 'rolando') { arrastou = true; return; }
        if (modo !== 'arrastando' || ev.type === 'pointercancel') { if (modo === 'arrastando') render(); return; }
        arrastou = true;
        if (destino) {
          selecionado = t.id; render();
          if (destino.motivo) U.avisar(destino.motivo);
          else if (destino.tipo === 'cargo') passarCargo(t.lugar, t.ref, destino.lugar, destino.horarioId, d);
          else passarLugar(t, destino.no, destino.tipo === 'linha' ? destino.fila[destino.entra] : null, d);
          return;
        }
        if (naLinha) {
          const lista = todosIrmaos.map((f) => f.id); const ref = irmaos[entra]; lista.splice(ref ? lista.indexOf(ref.id) : lista.length, 0, t.id);
          ordem[pai.get(t.id)] = lista; guardarOrdem(); delete posicoes[t.id]; guardarPosicoes();
        } else {
          posicoes[t.id] = [(+meu[0] || 0) + aj[0] + dx, (+meu[1] || 0) + aj[1] + dy]; guardarPosicoes();
        }
        selecionado = t.id; render(); focarDesenho();
      };
      window.addEventListener('pointermove', mover, { passive: false }); window.addEventListener('pointerup', soltar); window.addEventListener('pointercancel', soltar);
    }

    area.addEventListener('pointerdown', () => { arrastou = false; }, true);
    area.append(svg);
    U.arrastarParaRolar(area);
    area.addEventListener('keydown', (e) => {
      const t = todos.get(selecionado); if (!t) return;
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); tocar(t); }
      else if (e.key === '+' && podeCriarDentro(t)) { e.preventDefault(); criarDentro(t); }
      else if (e.key === '-' && t.tipo === 'lugar') { e.preventDefault(); tirarDoOrganograma(t.ref); }
      else if (e.key === 'F2') { const a = acoesDe(t, d).find((x) => x[2] === LAPIS); if (a) { e.preventDefault(); a[1](); } }
    });
    return area;
  }
  function focarDesenho() { const area = tela && tela.body.querySelector('.org-mapa-area'); if (area) area.focus({ preventScroll: true }); }
  /** Tocar: seleciona e dá um passo do ciclo (abre um nível; com tudo aberto, fecha um nível de baixo para cima). */
  function tocar(t) { selecionado = t.id; if (planoDaSetinha(t)) passoDaSetinha(t); else { render(); focarDesenho(); } }

  /** Soltou, já muda (Rodrigo, 01/12/2026 — supera a janela de confirmação, que parecia erro): o lugar passa para o novo tópico de cima no cadastro,
   *  com tudo o que tem embaixo, e o aviso embaixo traz "Desfazer" (8 s), que devolve ao pai e à posição de antes, com a ordem e o desenho de antes. */
  function passarLugar(t, para, antes, d) {
    const l = t.ref; const novoPaiId = para.tipo === 'loja' ? null : para.ref.id;
    const virar = l.tipo === 'area' ? 'área' + (novoPaiId ? ' dentro de ' + para.nome : ' da loja') : (para.ref.tipo === 'area' ? 'setor de ' : 'subsetor de ') + para.nome;
    const irmaosAntes = LT().lugares().filter((x) => x.paiId === l.paiId); const depoisDele = irmaosAntes[irmaosAntes.findIndex((x) => x.id === l.id) + 1];
    const desenhoAntes = { ordem: structuredClone(ordem), posicoes: structuredClone(posicoes) };
    const r = LT().moverLugar(l.id, novoPaiId, antes ? antes.ref.id : null);
    if (!r.ok) { U.avisar(r.motivo); return; }
    const de = l.paiId ? 'l:' + l.paiId : 'raiz'; const chave = novoPaiId ? 'l:' + novoPaiId : 'raiz';
    if (Array.isArray(ordem[de])) ordem[de] = ordem[de].filter((id) => id !== t.id);
    if (Array.isArray(ordem[chave])) { const lista = ordem[chave].filter((id) => id !== t.id); const i = antes ? lista.indexOf(antes.id) : -1; lista.splice(i < 0 ? lista.length : i, 0, t.id); ordem[chave] = lista; }
    guardarOrdem(); delete posicoes[t.id]; guardarPosicoes();
    mostrarLugar(l.id, false); selecionado = t.id; render();
    U.avisar(l.nome + ' agora é ' + virar + '.', { rotulo: 'Desfazer', fazer: () => {
      const v = LT().moverLugar(l.id, l.paiId, depoisDele ? depoisDele.id : null);
      if (!v.ok) { U.avisar('Não deu para desfazer: ' + v.motivo); return; }
      ordem = desenhoAntes.ordem; guardarOrdem(); posicoes = desenhoAntes.posicoes; guardarPosicoes();
      mostrarLugar(l.id, false); selecionado = t.id; render(); U.avisar(l.nome + ' voltou para onde estava.');
    } });
  }
  /** Cargo arrastado para um horário (do mesmo setor ou de outro; P-72: o cargo fica sempre num horário): o posto (mesmo id, contratação, pagamento)
   *  passa a ser daquele setor e daquele horário; as pessoas dele vão junto (o lugar delas troca e, se o horário mudou, o horário delas passa a ser
   *  o novo a partir de hoje, como em Vincular pessoa). Se alguma gravação falhar, volta o que já tinha gravado.
   *  Soltou, já muda, com "Desfazer" no aviso (01/12/2026); só pergunta antes quando muda o horário de pessoas, porque isso vira lançamento de horário. */
  function passarCargo(de, posto, para, hid, d) {
    const gente = pessoasDoPosto(de, posto, d.pessoas); const nome = nomeDoCargo(posto.cargoId); const h = horarioPorId(hid); const onde = (h ? h.nome + ' · ' : '') + para.nome;
    const outroLugar = de.id !== para.id; const outroHorario = posto.horarioId !== hid;
    if (LT().postosDe(para.id).some((x) => x.id !== posto.id && String(x.cargoId) === String(posto.cargoId) && x.horarioId === hid)) { U.avisar(nome + ' com este horário já está em ' + para.nome + '.'); return; }
    const pessoas = gente.length === 1 ? gente[0].name : gente.length + ' pessoas';
    const pergunta = 'O cargo ' + (outroLugar ? 'sai de ' + de.nome + ' e entra em ' + onde : 'passa para o horário ' + (h ? h.nome : '')) + '.'
      + (gente.length ? ' ' + pessoas + (gente.length === 1 ? ' vai junto' : ' vão junto') + (outroLugar ? ' (o lugar no cadastro passa a ser ' + para.nome + ')' : '') + (outroHorario ? ', com o horário ' + (h ? h.nome : 'novo') + ' a partir de hoje' : '') + '.' : '');
    const pessoasAntes = new Map(gente.map((p) => [p.id, [...(p.orgUnitIds || [])]]));
    const fazer = () => {
      const postosDe = LT().postosDe(de.id); const postosPara = LT().postosDe(para.id); const novo = { ...posto, horarioId: hid };
      if (outroLugar) {
        if (!LT().definirPostos(para.id, [...postosPara, novo])) return NAO_SALVOU;
        if (!LT().definirPostos(de.id, postosDe.filter((x) => x.id !== posto.id))) { LT().definirPostos(para.id, postosPara); return NAO_SALVOU; }
      } else if (!LT().definirPostos(de.id, postosDe.map((x) => (x.id === posto.id ? novo : x)))) return NAO_SALVOU;
      const ids = new Set(gente.map((p) => p.id));
      if (outroLugar && ids.size && !PES().transact((dd) => dd.people.forEach((x) => { if (ids.has(x.id)) x.orgUnitIds = [...new Set((x.orgUnitIds || []).map((id) => (id === de.id ? para.id : id)))]; }))) {
        LT().definirPostos(de.id, postosDe); LT().definirPostos(para.id, postosPara); return NAO_SALVOU;
      }
      gravarVinculos(para, (v) => ({ ...v, horarios: v.horarios.includes(hid) ? v.horarios : [...v.horarios, hid] }));
      const semHorario = outroHorario ? gente.filter((p) => horarioAtualDe(p.id) !== hid && !(J().vincularHorario && J().vincularHorario(p.id, hid))) : [];
      mostrarNoHorario(para, hid, 'cargos'); abertos.add('p:' + posto.id); selecionado = 'p:' + posto.id;
      U.avisar(nome + ' agora é de ' + onde + (gente.length ? ', com ' + pessoas : '') + '.' + (semHorario.length ? ' O horário de ' + semHorario.map((p) => p.name).join(', ') + ' não foi gravado: ligue em DES - Lançamento de Horário / Escala.' : ''),
        outroHorario && gente.length ? undefined : { rotulo: 'Desfazer', fazer: () => {
          if (!LT().definirPostos(de.id, postosDe) || (outroLugar && !LT().definirPostos(para.id, postosPara))) { U.avisar('Não deu para desfazer: ' + NAO_SALVOU); return; }
          if (outroLugar && pessoasAntes.size) PES().transact((dd) => dd.people.forEach((x) => { if (pessoasAntes.has(x.id)) x.orgUnitIds = pessoasAntes.get(x.id); }));
          mostrarNoHorario(de, posto.horarioId, 'cargos'); selecionado = 'p:' + posto.id; render(); U.avisar(nome + ' voltou para ' + de.nome + '.');
        } });
      render(); return null;
    };
    if (outroHorario && gente.length) U.confirmar('Passar ' + nome + ' para ' + onde + '?', pergunta, 'Passar', fazer, { cor: cor(), corTexto: COR_TEXTO });
    else { const e = fazer(); if (e) U.avisar(e); }
  }

  /* ---------- Lugares: do cadastro DES - Área / Setor ---------- */
  /** Novo lugar no cadastro DES - Área / Setor. Dentro de área a janela pergunta Área ou Setor (tipo = o que vem marcado). */
  function novoLugar(pai, tipo) {
    LT().editarLugar({ paiId: pai ? pai.id : null, tipo, aoSalvar: (id) => { if (pai) mostrarLugar(pai.id); else recolhidos.delete('raiz'); selecionado = 'l:' + id; render(); } });
  }
  function tirarDoOrganograma(l) {
    U.confirmar('Tirar ' + l.nome + ' do organograma?', 'Some só deste desenho, com o que está abaixo dele. O cadastro DES - Área / Setor e os vínculos (cargos, patrimônio, produtos, pessoas) não mudam; "Mostrar" no tópico de cima traz de volta.', 'Tirar', () => {
      if (!LT().definirNoOrganograma(l.id, false)) return NAO_SALVOU;
      selecionado = l.paiId ? 'l:' + l.paiId : 'raiz'; U.avisar(l.nome + ' saiu do organograma.'); render(); return null;
    }, { cor: cor(), corTexto: COR_TEXTO });
  }
  function mostrarEscondidos(fora, nivel) {
    U.seletorArvore({ titulo: 'Mostrar no organograma', cores: { cor: cor(), corTexto: COR_TEXTO }, rotuloBusca: 'Buscar ' + nomeNivel(nivel).toLowerCase(), vazio: 'Nada escondido.',
      nos: () => fora.map((x) => ({ id: x.id, nome: x.nome, ativo: true, folha: true, sigla: x.sigla, cor: x.cor, semEstado: true })), marcados: new Set(),
      aoConfirmar: (ids) => { const falhou = [...ids].filter((id) => !LT().definirNoOrganograma(id, true)); if (falhou.length) U.avisar(NAO_SALVOU); render(); } });
  }

  /* ---------- Cargo no lugar (posto): do cadastro de Cargos, com UM horário / escala ---------- */
  /** Cargo no lugar (posto). hid: o horário de onde se abriu (já vem marcado). opcoes.cargoId: cargo já escolhido; opcoes.aoSalvar: depois de gravar. */
  function editarPosto(l, posto, hid, opcoes = {}) {
    const reais = cargosReais();
    U.dialogo({
      titulo: (posto ? 'Cargo' : 'Vincular cargo') + ' em ' + l.nome, cor: cor(), corTexto: COR_TEXTO,
      montar: (form) => {
        const q = el('fieldset', 'compras-fieldset org-cargo-bloco'); q.append(el('legend', null, 'Cargo'));
        const itens = () => reais.map((r) => { const j = dadosDoCargo(r.id); return { id: String(r.id), nome: r.nome, html: iconeDoCargo(j), detalhe: detalheDoCargo(j) }; });
        const seletor = U.escolhaNaLinha({ rotulo: 'Cargo *', itens, valor: posto ? String(posto.cargoId) : String(opcoes.cargoId || ''), textoVazio: reais.length ? 'Selecione um cargo' : 'Nenhum cargo cadastrado', vazio: 'Nenhum cargo cadastrado em DES - Cargos C/Salários.' });
        const marcados = new Set(posto && posto.horarioId ? [posto.horarioId] : hid ? [hid] : []);
        const horarios = el('div', 'compras-vinculos-lista'); horarios.setAttribute('role', 'group'); horarios.setAttribute('aria-label', 'Horário / escala do cargo');
        const st = { contratacao: posto && posto.contratacao ? posto.contratacao : 'clt', pagamento: posto && posto.pagamento ? posto.pagamento : 'mensalista' };
        const contas = el('div', 'org-contas'); contas.setAttribute('role', 'status');
        const atualizarContas = () => {
          const r = contasDoCargo(st.contratacao, st.pagamento, todosHorarios().filter((h) => marcados.has(h.id)));
          contas.replaceChildren(...r.linhas.map((x) => el('small', 'profiles-note', x)), ...r.avisos.map((x) => el('small', 'profiles-note org-aviso', x)));
          if (!r.linhas.length && !r.avisos.length) contas.append(el('small', 'profiles-note', 'Marque o horário / escala para ver as horas.'));
        };
        const pintarHorarios = () => {
          const lista = todosHorarios().filter((h) => h.ativo || marcados.has(h.id));
          horarios.replaceChildren(...lista.map((h) => {
            const x = U.interruptor(h.nome, marcados.has(h.id), textoDoHorario(h)); x.input.classList.add('compras-selecao-bolinha');
            x.input.onchange = () => { marcados.clear(); marcados.add(h.id); pintarHorarios(); }; // escolha única: tocar no marcado não desmarca
            return x;
          }));
          if (!lista.length) horarios.append(U.nota('Nenhum horário / escala cadastrado. Use "Novo Horário / Escala".'));
          atualizarContas();
        };
        pintarHorarios();
        const novoHorario = U.botaoTitulo('Novo Horário / Escala', 'Criar horário / escala para este cargo', () => editarHorario(null, (h) => { marcados.clear(); marcados.add(h.id); pintarHorarios(); }));
        const rodapeH = el('div', 'compras-form-rodape'); rodapeH.append(novoHorario);
        const pagamentoBox = el('div', 'org-pagamento');
        const pintarPagamento = () => { const ch = U.chips(PAGAMENTOS[st.contratacao], st.pagamento, (v) => { st.pagamento = v; atualizarContas(); }); ch.setAttribute('aria-label', 'Forma de pagamento'); pagamentoBox.replaceChildren(ch); atualizarContas(); };
        const contratacao = U.chips(CONTRATACOES, st.contratacao, (v) => { st.contratacao = v; st.pagamento = PAGAMENTOS[v][0][0]; pintarPagamento(); });
        contratacao.setAttribute('aria-label', 'Contratação');
        const linha = (rotulo, no) => { const x = el('div', 'compras-campo compras-largo org-linha-horarios'); x.append(el('span', 'compras-rotulo', rotulo), no); return x; };
        const listaH = el('div', 'org-horarios'); listaH.append(horarios);
        pintarPagamento();
        q.append(U.notaNaLinha(seletor, el('small', 'profiles-note', 'A lista vem de DES - Cargos C/Salários; cargo novo se cria lá.')), linha('Horário / Escala *', listaH), linha('Contratação *', contratacao), linha('Forma de pagamento *', pagamentoBox), linha('Horas', contas));
        form.append(q, rodapeH, U.nota('Cada cargo tem um horário / escala. Para outro turno, vincule o cargo de novo com o outro horário.'));
        U.iconarLinhas(q);
        if (posto) {
          const qx = el('fieldset', 'compras-fieldset'); qx.append(el('legend', null, 'Tirar deste lugar'));
          const lx = el('div', 'compras-campo'); lx.append(el('span', 'compras-rotulo', 'Tirar o cargo de ' + l.nome), U.botaoRemover('Tirar ' + nomeDoCargo(posto.cargoId) + ' de ' + l.nome, () => tirarPosto(l, posto, form.closest('dialog'))));
          qx.append(lx); form.append(qx);
        }
        return { seletor, marcados, st };
      },
      salvar: (c) => {
        const cargoId = c.seletor.value;
        if (!cargoId || !reais.some((r) => String(r.id) === cargoId)) { c.seletor.focus(); return 'Escolha o cargo.'; }
        const horarioId = [...c.marcados][0] || '';
        if (!horarioId || !horarioPorId(horarioId)) return 'Escolha o horário / escala do cargo.';
        const atuais = LT().postosDe(l.id);
        if (atuais.some((x) => x.id !== (posto && posto.id) && String(x.cargoId) === cargoId && x.horarioId === horarioId)) return nomeDoCargo(cargoId) + ' com este horário já está em ' + l.nome + '.';
        const novo = { id: posto ? posto.id : '', cargoId, horarioId, contratacao: c.st.contratacao, pagamento: c.st.pagamento };
        const lista = posto ? atuais.map((x) => (x.id === posto.id ? novo : x)) : [...atuais, novo];
        if (!LT().definirPostos(l.id, lista)) return NAO_SALVOU;
        gravarVinculos(l, (v) => ({ ...v, horarios: v.horarios.includes(horarioId) ? v.horarios : [...v.horarios, horarioId] })); // o horário fica ligado ao setor
        mostrarNoHorario(l, horarioId, 'cargos'); if (opcoes.aoSalvar) opcoes.aoSalvar();
        U.avisar((posto ? 'Alterado: ' : 'Vinculado: ') + nomeDoCargo(cargoId) + ' em ' + l.nome + '.');
        render();
      },
    });
  }
  function tirarPosto(l, posto, janela) {
    const gente = pessoasDoPosto(l, posto, lerTudo().pessoas);
    U.confirmar('Tirar ' + nomeDoCargo(posto.cargoId) + ' de ' + l.nome + '?', 'O cargo sai deste lugar.' + (gente.length ? ' ' + gente.length + (gente.length === 1 ? ' pessoa continua' : ' pessoas continuam') + ' com o cargo e o lugar no cadastro dela — ligue-as a outro cargo depois.' : ''), 'Tirar', () => {
      if (!LT().definirPostos(l.id, LT().postosDe(l.id).filter((x) => x.id !== posto.id))) return NAO_SALVOU;
      if (janela) janela.close();
      selecionado = 'l:' + l.id; U.avisar(nomeDoCargo(posto.cargoId) + ' saiu de ' + l.nome + '.'); render(); return null;
    }, { cor: cor(), corTexto: COR_TEXTO });
  }
  /** Cargo que estava ligado direto na ÁREA (antes do organograma real): vai para um setor ou subsetor dela, já com o horário (P-72: cargo só no horário). */
  function moverCargoDaArea(area, cargoId, d) {
    const abaixo = []; const juntar = (paiId) => d.todos.filter((x) => x.paiId === paiId).forEach((x) => { abaixo.push(x); juntar(x.id); }); juntar(area.id);
    if (!abaixo.some(COM_VINCULO)) { U.avisar('Cadastre um setor em ' + area.nome + ' primeiro.'); return; }
    const montar = (paiId) => abaixo.filter((x) => x.paiId === paiId).map((x) => ({ id: x.id, nome: x.nome, ativo: true, sigla: x.sigla, cor: x.cor, semEstado: true, filhos: montar(x.id) }));
    U.seletorArvore({ titulo: 'Mover ' + nomeDoCargo(cargoId) + ' para', cores: { cor: cor(), corTexto: COR_TEXTO }, rotuloBusca: 'Buscar lugar', vazio: 'Nenhum setor.', unico: true,
      nos: () => montar(area.id), marcados: new Set(),
      aoConfirmar: (ids) => {
        const destino = d.porId.get([...ids][0]); if (!destino) return;
        if (!COM_VINCULO(destino)) { U.avisar('Escolha um setor ou subsetor: ' + destino.nome + ' é área.'); return; }
        // a janela do cargo, com o cargo escolhido: só sai da área depois de gravar com o horário
        editarPosto(destino, null, '', { cargoId, aoSalvar: () => { if (!LT().definirCargosDaArea(area.id, LT().cargosDaArea(area.id).filter((x) => String(x) !== String(cargoId)))) U.avisar('O cargo entrou em ' + destino.nome + ', mas continua também na lista da área: ' + NAO_SALVOU); } });
      } });
  }

  /* ---------- Pessoa no cargo: do cadastro de colaboradores (grava nela o cargo, o lugar e o horário) ---------- */
  function vincularPessoa(l, posto, d) {
    const ja = new Set(pessoasDoPosto(l, posto, d.pessoas).map((p) => p.id));
    const ondeEsta = (p) => { const lugar = (p.orgUnitIds || []).map((id) => d.porId.get(id)).filter(Boolean).map((x) => x.nome).join(', '); return [p.jobKey ? nomeDoCargo(p.jobKey) : 'Sem cargo', lugar].filter(Boolean).join(' · '); };
    U.seletorArvore({ titulo: 'Vincular pessoa em ' + nomeDoCargo(posto.cargoId) + ' (' + l.nome + ')', cores: { cor: cor(), corTexto: COR_TEXTO }, rotuloBusca: 'Buscar colaborador', iconeFolha: U.svg(ICONE_PESSOA), vazio: 'Nenhum colaborador ativo no cadastro.', unico: true,
      nos: () => d.pessoas.filter((p) => !ja.has(p.id)).sort((a, b) => a.name.localeCompare(b.name, 'pt-BR')).map((p) => ({ id: p.id, nome: p.name, ativo: true, folha: true, semEstado: true, conta: ondeEsta(p) })),
      marcados: new Set(),
      aoConfirmar: (ids) => {
        const p = d.pessoas.find((x) => x.id === [...ids][0]); if (!p) return;
        const outroLugar = (p.orgUnitIds || []).some((id) => id !== l.id); const outroCargo = p.jobKey && String(p.jobKey) !== String(posto.cargoId);
        const gravar = () => {
          const nome = nomeDoCargo(posto.cargoId);
          if (!PES().transact((dd) => { const x = dd.people.find((y) => y.id === p.id); if (!x) throw new Error('pessoa'); x.jobKey = String(posto.cargoId); x.jobName = nome; x.orgUnitIds = [l.id]; })) return NAO_SALVOU;
          let aviso = '';
          if (posto.horarioId && horarioAtualDe(p.id) !== posto.horarioId && !(J().vincularHorario && J().vincularHorario(p.id, posto.horarioId))) aviso = ' O horário não foi gravado: ligue em DES - Lançamento de Horário / Escala.';
          abertos.add('p:' + posto.id); U.avisar(p.name + ' em ' + nome + ' (' + l.nome + ').' + aviso); render(); return null;
        };
        if (outroLugar || outroCargo) U.confirmar('Trocar ' + p.name + ' de lugar?', 'Hoje: ' + ondeEsta(p) + '. Passa a: ' + nomeDoCargo(posto.cargoId) + ' · ' + l.nome + (posto.horarioId ? ', com o horário do cargo a partir de hoje' : '') + '. Uma pessoa fica num lugar só.', 'Trocar', gravar, { cor: cor(), corTexto: COR_TEXTO });
        else { const e = gravar(); if (e) U.avisar(e); }
      } });
  }
  function tirarPessoa(l, p) {
    U.confirmar('Tirar ' + p.name + ' de ' + l.nome + '?', 'O lugar sai do cadastro dela; o cargo e o histórico de horários continuam.', 'Tirar', () => {
      if (!PES().transact((dd) => { const x = dd.people.find((y) => y.id === p.id); if (x) x.orgUnitIds = (x.orgUnitIds || []).filter((id) => id !== l.id); })) return NAO_SALVOU;
      selecionado = 'l:' + l.id; U.avisar(p.name + ' saiu de ' + l.nome + '.'); render(); return null;
    }, { cor: cor(), corTexto: COR_TEXTO });
  }

  /* ---------- Horário no setor (P-72, 01/12/2026): primeiro o horário; nele entram cargo, patrimônio e produto ---------- */
  /** Deixa à vista o horário do setor e o grupo (cargos, patrimonio ou produtos) dentro dele. */
  function mostrarNoHorario(l, hid, qual) { mostrarLugar(l.id); abertos.add('h:' + l.id + ':' + hid); if (qual) abertos.add('g:' + l.id + ':' + hid + ':' + qual); selecionado = 'h:' + l.id + ':' + hid; }
  function vincularHorario(l) {
    const ja = new Set(horariosDoLugar(l)); const marcados = new Set();
    U.dialogo({
      titulo: 'Vincular horário em ' + l.nome, cor: cor(), corTexto: COR_TEXTO,
      montar: (form) => {
        const q = el('fieldset', 'compras-fieldset'); q.append(el('legend', null, 'Horário / Escala'));
        const lista = el('div', 'compras-vinculos-lista'); lista.setAttribute('role', 'group'); lista.setAttribute('aria-label', 'Horários / escalas para ' + l.nome);
        const pintar = () => {
          const hs = todosHorarios().filter((h) => h.ativo && !ja.has(h.id));
          lista.replaceChildren(...hs.map((h) => { const x = U.interruptor(h.nome, marcados.has(h.id), textoDoHorario(h)); x.input.onchange = () => { if (x.input.checked) marcados.add(h.id); else marcados.delete(h.id); }; return x; }));
          if (!hs.length) lista.append(U.nota(ja.size ? 'Todos os horários / escalas ativos já estão em ' + l.nome + '. Use "Novo Horário / Escala".' : 'Nenhum horário / escala cadastrado. Use "Novo Horário / Escala".'));
        };
        pintar(); q.append(lista);
        const rodape = el('div', 'compras-form-rodape'); rodape.append(U.botaoTitulo('Novo Horário / Escala', 'Criar horário / escala', () => editarHorario(null, (h) => { marcados.add(h.id); pintar(); })));
        form.append(q, rodape, U.nota('Depois, no horário, vincule o cargo, o patrimônio e o produto. Um setor pode ter vários horários.'));
      },
      salvar: () => {
        if (!marcados.size) return 'Marque pelo menos um horário / escala.';
        if (!gravarVinculos(l, (v) => ({ ...v, horarios: [...v.horarios, ...marcados] }))) return NAO_SALVOU;
        const primeiro = [...marcados][0]; mostrarNoHorario(l, primeiro);
        U.avisar(marcados.size === 1 ? horarioPorId(primeiro).nome + ' em ' + l.nome + '.' : marcados.size + ' horários em ' + l.nome + '.'); render();
      },
    });
  }
  /** Tira o horário do setor só quando ele está vazio: os cargos, o patrimônio e os produtos dele saem antes (nada some sem querer). */
  function tirarHorario(l, hid, d) {
    const h = horarioPorId(hid); const nome = h ? h.nome : 'o horário';
    const n = l.postos.filter((p) => p.horarioId === hid).length + bensNoHorario(l, hid, d).length + produtosNoHorario(l, hid, d).length;
    if (n) { U.avisar('Tire antes os cargos, o patrimônio e os produtos de ' + nome + ' em ' + l.nome + '.'); return; }
    U.confirmar('Tirar ' + nome + ' de ' + l.nome + '?', 'O horário / escala continua no cadastro; só deixa de estar neste setor.', 'Tirar', () => {
      if (!gravarVinculos(l, (v) => { const b = { ...v.bensPorHorario }; const p = { ...v.produtosPorHorario }; delete b[hid]; delete p[hid]; return { horarios: v.horarios.filter((x) => x !== hid), bensPorHorario: b, produtosPorHorario: p }; })) return NAO_SALVOU;
      selecionado = 'l:' + l.id; U.avisar(nome + ' saiu de ' + l.nome + '.'); render(); return null;
    }, { cor: cor(), corTexto: COR_TEXTO });
  }
  /** Tira o bem ou o produto SÓ deste horário: ele continua no setor (e nos outros horários onde estiver). */
  function tirarDoHorario(l, hid, qual, id, nome) {
    const campo = qual === 'bem' ? 'bensPorHorario' : 'produtosPorHorario'; const h = horarioPorId(hid);
    U.confirmar('Tirar ' + nome + ' de ' + (h ? h.nome : 'este horário') + '?', (qual === 'bem' ? 'O bem continua em ' : 'O produto continua em ') + l.nome + ' e nos outros horários onde estiver.', 'Tirar', () => {
      if (!gravarVinculos(l, (v) => ({ ...v, [campo]: { ...v[campo], [hid]: (v[campo][hid] || []).filter((x) => x !== String(id)) } }))) return NAO_SALVOU;
      selecionado = 'g:' + l.id + ':' + hid + ':' + (qual === 'bem' ? 'patrimonio' : 'produtos'); U.avisar(nome + ' saiu do horário.'); render(); return null;
    }, { cor: cor(), corTexto: COR_TEXTO });
  }

  /* ---------- Patrimônio: o bem tem um lugar só (localId do próprio bem); no setor, entra em um ou mais horários ---------- */
  function vincularBens(l, d, hid) {
    const noHorario = new Set(bensNoHorario(l, hid, d).map((b) => String(b.id)));
    let lista = []; try { lista = PRD().patrimonio.dados.bens.filter((b) => b.ativo !== false && !noHorario.has(String(b.id))); } catch (e) { lista = []; }
    const h = horarioPorId(hid); const onde = (h ? h.nome + ' · ' : '') + l.nome;
    U.seletorArvore({ titulo: 'Vincular patrimônio em ' + onde, cores: { cor: cor(), corTexto: COR_TEXTO }, rotuloBusca: 'Buscar bem', iconeFolha: U.svg(ICONE_BEM), vazio: 'Nenhum bem ativo fora deste horário em RET - Patrimônios.',
      nos: () => lista.slice().sort((a, b) => String(a.nome).localeCompare(String(b.nome), 'pt-BR')).map((b) => ({ id: b.id, nome: b.nome || 'Bem', ativo: true, folha: true, semEstado: true, conta: b.localId === l.id ? 'Já em ' + l.nome + ', em outro horário ou sem horário' : b.localId && d.porId.get(b.localId) ? 'Hoje em ' + d.porId.get(b.localId).nome : 'Sem lugar' })),
      marcados: new Set(),
      aoConfirmar: (ids) => {
        const escolhidos = lista.filter((b) => ids.has(b.id)); if (!escolhidos.length) return;
        const movidos = escolhidos.filter((b) => b.localId && b.localId !== l.id); const semLugar = escolhidos.filter((b) => b.localId !== l.id);
        const gravar = () => {
          const antes = LT().lugares().find((x) => x.id === l.id);
          if (!gravarVinculos(l, (v) => ({ ...v, horarios: v.horarios.includes(hid) ? v.horarios : [...v.horarios, hid], bensPorHorario: { ...v.bensPorHorario, [hid]: [...(v.bensPorHorario[hid] || []), ...escolhidos.map((b) => String(b.id))] } }))) return NAO_SALVOU;
          const fora = new Set(semLugar.map((b) => b.id));
          if (fora.size && !PRD().patrimonio.transacao((dd) => { dd.bens.filter((b) => fora.has(b.id)).forEach((b) => { b.localId = l.id; b.atualizadoEm = new Date().toISOString(); }); })) {
            LT().definirVinculosPorHorario(l.id, antes); return NAO_SALVOU;
          }
          mostrarNoHorario(l, hid, 'patrimonio'); U.avisar(escolhidos.length + (escolhidos.length === 1 ? ' bem em ' : ' bens em ') + onde + '.'); render(); return null;
        };
        if (movidos.length) U.confirmar('Mudar o lugar de ' + movidos.length + (movidos.length === 1 ? ' bem?' : ' bens?'), 'O bem tem um lugar só: ' + movidos.map((b) => b.nome + ' sai de ' + ((d.porId.get(b.localId) || {}).nome || 'onde estava')).join('; ') + '.', 'Mudar', gravar, { cor: cor(), corTexto: COR_TEXTO });
        else { const e = gravar(); if (e) U.avisar(e); }
      } });
  }

  /* ---------- Produtos: vários lugares (lugarIds do próprio produto, no cadastro de Produtos); no setor, entra em um ou mais horários ---------- */
  /** Grava os lugares de um produto. O catálogo fica no servidor: grava lá, com a versão aberta (como o cadastro do produto). */
  function gravarLugaresDoProduto(p, ids) {
    const S = CD(); const P = window.CicluzProdutos;
    if (!S.emModoServidor() || !P || !P.conectado()) return Promise.reject(new Error(S.emModoServidor() ? 'Sem conexão com o servidor: o cadastro de produtos só grava conectado.' : 'Os produtos ainda estão sendo levados para o servidor. Peça ao administrador para abrir o S2 e tente de novo.'));
    return P.editar({ ...p, lugarIds: ids });
  }
  function vincularProdutos(l, d, hid) {
    const noHorario = new Set(produtosNoHorario(l, hid, d).map((p) => String(p.id))); const h = horarioPorId(hid); const onde = (h ? h.nome + ' · ' : '') + l.nome;
    let lista = []; try { const S = CD(); const nos = window.CicluzProdutoImportacao.nosDaArvore(S.arvoreLocais()); lista = S.dados.produtos.filter((p) => p.status !== 'inativo' && !noHorario.has(String(p.id))).map((p) => ({ p, lugares: S.lugaresDoProduto(p, nos) })); } catch (e) { lista = []; }
    U.seletorArvore({ titulo: 'Vincular produto em ' + onde, cores: { cor: cor(), corTexto: COR_TEXTO }, rotuloBusca: 'Buscar produto', iconeFolha: U.svg(ICONE_PRODUTO), vazio: 'Nenhum produto ativo fora deste horário.',
      nos: () => lista.slice().sort((a, b) => nomeDoProduto(a.p).localeCompare(nomeDoProduto(b.p), 'pt-BR')).map(({ p, lugares }) => ({ id: p.id, nome: nomeDoProduto(p), ativo: true, folha: true, semEstado: true, conta: lugares.length ? lugares.map((id) => (d.porId.get(id) || {}).nome).filter(Boolean).join(', ') : 'Sem lugar' })),
      marcados: new Set(),
      aoConfirmar: (ids) => {
        const escolhidos = lista.filter((x) => ids.has(x.p.id)); if (!escolhidos.length) return;
        // quem ainda não está no setor entra nele primeiro (no servidor); só o que ficou no setor entra no horário
        Promise.allSettled(escolhidos.map((x) => (x.lugares.includes(l.id) ? Promise.resolve() : gravarLugaresDoProduto(x.p, [...x.lugares, l.id])).then(() => x.p.id))).then((r) => {
          const ok = r.filter((x) => x.status === 'fulfilled').map((x) => String(x.value)); const erro = r.find((x) => x.status === 'rejected');
          const gravou = ok.length && gravarVinculos(l, (v) => ({ ...v, horarios: v.horarios.includes(hid) ? v.horarios : [...v.horarios, hid], produtosPorHorario: { ...v.produtosPorHorario, [hid]: [...(v.produtosPorHorario[hid] || []), ...ok] } }));
          mostrarNoHorario(l, hid, 'produtos');
          U.avisar((gravou ? ok.length + (ok.length === 1 ? ' produto em ' : ' produtos em ') + onde + '.' : ok.length ? 'Entraram no setor, mas não no horário: ' + NAO_SALVOU : '') + (erro ? ' Não gravou: ' + (erro.reason && erro.reason.message || 'erro') : ''));
          render();
        });
      } });
  }

  /* ---------- BARRA (Rodrigo, 29/11/2026) ----------
   * Na horizontal, as horas; a régua é o horário de FUNCIONAMENTO da loja no dia escolhido (Horários Empresa). Na vertical, lugar › cargo › pessoa:
   * cada pessoa é uma linha com a barra AMARELA do trabalho dela no dia; o ALMOÇO é um trecho mais fino e discreto, com o vão à vista. Dia de folga, cargo
   * sem horário ou sem pessoa: a barra fica vazia (só o contorno). Quem passa da meia-noite vira dois pedaços. */
  const DIAS_BARRA = [...DIAS.map(([k, curto]) => [k, curto]), ['feriado', 'Fer']];
  function diaDeHoje() { return String(new Date().getDay()); }
  function funcionamentoDo(dia) {
    try {
      const H = window.CicluzHorariosEmpresaDominio; const doc = H ? H.normalizar(CD().dados.horariosEmpresa) : null;
      const f = doc && doc.dias[dia] && doc.dias[dia].f;
      return f && HORA.test(f.abre) && HORA.test(f.fecha) ? f : null;
    } catch (e) { return null; }
  }
  /** O trabalho de um horário no dia: { entrada, saida, almoco: [ini, fim] | null } ou null (folga). No 12x36 o dia certo é da Escala Individual: mostra o plantão. */
  function trabalhoNoDia(h, dia) {
    if (!h || !HORA.test(h.entrada) || !HORA.test(h.saida)) return null;
    if (dia === 'feriado') { if (!(h.feriado && h.feriado.trabalha)) return null; } else if (h.escala !== '12x36' && !(h.dias || []).includes(dia)) return null;
    const x = dia === 'feriado' ? h : doDia(h, dia);
    const tem = x.intervaloInicio && Number(x.intervaloMin);
    return { entrada: x.entrada, saida: x.saida, almoco: tem ? [x.intervaloInicio, horaMais(x.intervaloInicio, Number(x.intervaloMin))] : null };
  }
  function barras(d) {
    if (!prefs.dia || !DIAS_BARRA.some((x) => x[0] === prefs.dia)) prefs.dia = diaDeHoje();
    const dia = prefs.dia;
    const caixaToda = el('div', 'org-barras-tudo');
    const dias = U.chips(DIAS_BARRA, dia, (v) => { prefs.dia = v; guardarPrefs(); render(); });
    dias.setAttribute('aria-label', 'Dia da semana');
    const loja = funcionamentoDo(dia);
    const nomeDia = dia === 'feriado' ? 'Feriado' : DIAS.find((x) => x[0] === dia)[2];
    caixaToda.append(dias, el('small', 'profiles-note org-barras-legenda', loja ? 'Loja aberta de ' + loja.abre + ' às ' + loja.fecha + ' (' + nomeDia + ', Horários Empresa).' : 'Sem horário de funcionamento para ' + nomeDia + ' em Horários Empresa.'));
    // Linhas: lugar (título) › cargo › pessoa, só os lugares que aparecem no organograma e têm cargo.
    const linhas = [];
    const andar = (paiId) => d.todos.filter((x) => x.paiId === paiId && d.visivel(x)).forEach((l) => {
      if (COM_VINCULO(l) && l.postos.length) {
        linhas.push({ tipo: 'lugar', l });
        l.postos.forEach((p) => {
          const h = p.horarioId ? horarioPorId(p.horarioId) : null; const gente = pessoasDoPosto(l, p, d.pessoas);
          (gente.length ? gente : [null]).forEach((pessoa) => linhas.push({ tipo: 'pessoa', l, p, h, pessoa, t: trabalhoNoDia(h, dia) }));
        });
      }
      andar(l.id);
    });
    andar(null);
    const min = (x) => minDe(x);
    let ini = loja ? min(loja.abre) : 24 * 60; let fim = loja ? (min(loja.fecha) > min(loja.abre) ? min(loja.fecha) : 1440) : 0;
    linhas.forEach((x) => { if (!x.t) return; const e = min(x.t.entrada); const s = min(x.t.saida); if (s <= e) { ini = 0; fim = 1440; } else { ini = Math.min(ini, e); fim = Math.max(fim, s); } });
    if (ini >= fim) { ini = 6 * 60; fim = 22 * 60; }
    ini = Math.floor(ini / 60) * 60; fim = Math.ceil(fim / 60) * 60; const total = fim - ini;
    const pct = (m) => ((m - ini) / total * 100) + '%';
    const caixa = el('div', 'org-barras'); caixa.setAttribute('role', 'table'); caixa.setAttribute('aria-label', 'Horário de cada pessoa — ' + nomeDia);
    const passo = total > 12 * 60 ? 120 : 60; caixa.style.setProperty('--passo', (passo / total * 100) + '%');
    const escala = el('div', 'org-barras-linha org-barras-escala'); escala.setAttribute('role', 'row');
    const trilhoEscala = el('div', 'org-barras-trilho');
    for (let m = ini; m <= fim; m += passo) { const tk = el('span', 'org-barras-hora', String(Math.floor(m / 60) % 24).padStart(2, '0') + 'h'); tk.style.setProperty('--pos', pct(m)); trilhoEscala.append(tk); }
    escala.append(el('div', 'org-barras-rotulo', ''), trilhoEscala); caixa.append(escala);
    if (!linhas.length) caixa.append(U.vazio('Nenhum cargo nos lugares do organograma.', 'Vincule um cargo com horário num setor ou subsetor.'));
    const faixaLoja = (trilho) => { if (!loja) return; const a = min(loja.abre); const b = min(loja.fecha) > a ? min(loja.fecha) : 1440; const f = el('span', 'org-barras-loja'); f.style.setProperty('--ini', pct(a)); f.style.setProperty('--tam', ((b - a) / total * 100) + '%'); f.setAttribute('aria-hidden', 'true'); trilho.append(f); };
    const pedaco = (trilho, cls, a, b, texto) => {
      const partes = b > a ? [[a, b]] : [[a, 1440], [0, b]];
      partes.forEach(([x, y]) => { const s = el('span', cls, texto || ''); s.style.setProperty('--ini', pct(Math.max(x, ini))); s.style.setProperty('--tam', ((Math.min(y, fim) - Math.max(x, ini)) / total * 100) + '%'); trilho.append(s); });
    };
    linhas.forEach((x) => {
      if (x.tipo === 'lugar') { const cab = el('div', 'org-barras-area'); cab.setAttribute('role', 'row'); const id = el('span', 'org-barras-id', x.l.sigla || '?'); id.setAttribute('aria-hidden', 'true'); id.style.setProperty('--no-cor', x.l.cor); cab.append(id, el('b', null, x.l.nome), el('small', null, nomeNivel(x.l.nivel))); caixa.append(cab); return; }
      const linha = el('div', 'org-barras-linha'); linha.setAttribute('role', 'row'); linha.tabIndex = 0;
      const nomeCargo = nomeDoCargo(x.p.cargoId);
      const rot = el('div', 'org-barras-rotulo'); rot.append(el('b', null, x.pessoa ? x.pessoa.name : 'Sem pessoa'), el('small', null, nomeCargo));
      const trilho = el('div', 'org-barras-trilho'); faixaLoja(trilho);
      let resumo;
      if (!x.h) { pedaco(trilho, 'org-barras-vazia', ini, fim, 'Sem horário'); resumo = 'sem horário / escala'; }
      else if (!x.t) { pedaco(trilho, 'org-barras-vazia', ini, fim, 'Folga'); resumo = 'folga'; }
      else {
        const e = min(x.t.entrada); const s = min(x.t.saida);
        if (x.t.almoco) {
          const a0 = min(x.t.almoco[0]); const a1 = min(x.t.almoco[1]);
          pedaco(trilho, 'org-barras-barra' + (x.pessoa ? '' : ' sem-pessoa'), e, a0, x.t.entrada); pedaco(trilho, 'org-barras-almoco', a0, a1); pedaco(trilho, 'org-barras-barra' + (x.pessoa ? '' : ' sem-pessoa'), a1, s, x.t.saida);
        } else pedaco(trilho, 'org-barras-barra' + (x.pessoa ? '' : ' sem-pessoa'), e, s, x.t.entrada + '–' + x.t.saida);
        resumo = x.t.entrada + ' às ' + x.t.saida + (x.t.almoco ? ', almoço ' + x.t.almoco[0] + ' às ' + x.t.almoco[1] : '') + (x.h.escala === '12x36' ? ' (12x36: o dia do plantão é o da Escala Individual)' : '');
      }
      linha.title = (x.pessoa ? x.pessoa.name : 'Sem pessoa') + ' — ' + nomeCargo + ' — ' + resumo;
      linha.setAttribute('aria-label', linha.title);
      linha.append(rot, trilho);
      const abrirCargo = () => { prefs.visao = 'organograma'; guardarPrefs(); if (x.p.horarioId) mostrarNoHorario(x.l, x.p.horarioId, 'cargos'); else mostrarLugar(x.l.id); abertos.add('p:' + x.p.id); selecionado = 'p:' + x.p.id; render(); };
      linha.onclick = abrirCargo; linha.onkeydown = (ev) => { if (ev.key === 'Enter') { ev.preventDefault(); abrirCargo(); } };
      caixa.append(linha);
    });
    const rolar = el('div', 'org-barras-area-rolagem'); rolar.append(caixa);
    caixaToda.append(rolar);
    return caixaToda;
  }

  /* ---------- Horário / Escala (o cadastro real — lista única de todo o sistema) — estrutura do Rodrigo, 27/11/2026 ----------
   * Ordem da janela: 1) nome MONTADO pelo sistema (escala · entrada às saída · carga) ou PERSONALIZADO; 2) escala (5x2, 4x3 ou 12x36 — a 6x1 saiu: está fora da
   * nova lei trabalhista, Rodrigo 27/11/2026); 3) os dias de trabalho, na quantidade que a escala pede (no 12x36 é um dia sim, um dia não, sem dias da semana);
   * 4) a carga horária por semana, na roleta de horas (arrastar ou digitar), no máximo 42:00 (Rodrigo, 27/11/2026); 5) duração do intervalo (sem, 30 min, 1h, 1h30, 2h), entrada e início
   * do intervalo — as horas do dia, o fim do intervalo e a SAÍDA são calculados: horas do dia = carga ÷ dias de trabalho (no 12x36, ÷ 3,5 plantões por semana);
   * saída = entrada + horas do dia + intervalo; 6) dias com horário diferente, só entre os dias de trabalho da escala, cada um com as próprias horas no dia —
   * o que sobra da carga se divide pelos outros dias.
   * REGRA: da entrada ao início do intervalo e do fim do intervalo à saída, no máximo 6 horas seguidas; sem intervalo, a jornada inteira no máximo 6 horas. */
  const ESCALAS = [['5x2', '5x2', 5], ['4x3', '4x3', 4], ['12x36', '12x36', null]];
  const ESCALA_FORA = { '6x1': 'A escala 6x1 não vale mais (nova lei trabalhista): escolha outra escala.' };
  const DURACOES = [['0', 'Sem intervalo'], ['30', '30 min'], ['60', '1 hora'], ['90', '1h30'], ['120', '2 horas']];
  /** Carga máxima por semana no cadastro (Rodrigo, 27/11/2026): 42 horas. O aviso de 44h da CLT continua nos avisos. */
  const CARGA_MAX = 42;
  const SEIS_HORAS = 360;
  const minDe = (t) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3));
  const vao = (a, b) => (minDe(b) - minDe(a) + 1440) % 1440;
  const horaMais = (t, m) => { const x = (minDe(t) + m) % 1440; return String(Math.floor(x / 60)).padStart(2, '0') + ':' + String(x % 60).padStart(2, '0'); };
  const duracaoTexto = (m) => { const h = Math.floor(m / 60); const r = Math.round(m % 60); return h ? h + 'h' + (r ? String(r).padStart(2, '0') : '') : r + ' min'; };
  /** Duração em HH:MM (a carga da semana passa de 24 horas, por isso não é hora do relógio). */
  const DURACAO = /^\d\d:[0-5]\d$/;
  const hhmm = (m) => { const x = Math.max(0, Math.round(m)); return String(Math.floor(x / 60)).padStart(2, '0') + ':' + String(x % 60).padStart(2, '0'); };
  const minutosDe = (t) => (DURACAO.test(t) ? minDe(t) : 0);
  /** Minutos trabalhados num dia (sem o intervalo). */
  const liquido = (x) => vao(x.entrada, x.saida) - (x.intervaloInicio ? Number(x.intervaloMin || 0) : 0);
  /** O horário de um dia: o próprio do dia (personalizado) ou o de todos os dias. */
  const doDia = (h, d) => (h.porDia && h.porDia[d]) || h;
  /** Carga da semana em minutos (no 12x36, a média: 3,5 plantões por semana). */
  const cargaCalculada = (h) => (h.escala === '12x36' ? liquido(h) * 3.5 : h.dias.reduce((t, d) => t + liquido(doDia(h, d)), 0));
  /** Nome montado: escala · entrada às saída · carga da semana. */
  const nomeMontado = (v) => [v.escala || '', HORA.test(v.entrada) && HORA.test(v.saida) ? v.entrada + ' às ' + v.saida +
      (v.intervaloInicio && HORA.test(v.intervaloInicio) ? ' (almoço ' + v.intervaloInicio + ' às ' + horaMais(v.intervaloInicio, Number(v.intervaloMin || 0)) + ')' : '') : '',
    v.escala !== '12x36' && v.dias && v.dias.length ? ORDEM.filter((d) => v.dias.includes(d)).map((d) => DIAS.find((x) => x[0] === d)[1]).join(', ') : '',
    v.porDia && Object.keys(v.porDia).length ? textoDosDias(Object.keys(v.porDia)) + ' diferente' : '',
    v.cargaSemanal ? duracaoTexto(Math.round(v.cargaSemanal * 60)) : ''].filter(Boolean).join(' · ');
  /** Confere um horário (o de todos os dias ou o de um dia). Devolve a mensagem do problema ou ''. */
  function conferirJornada(x, qual) {
    if (!HORA.test(x.entrada)) return qual + 'informe a hora de entrada (HH:MM).';
    if (!HORA.test(x.saida)) return qual + 'informe as horas de trabalho para calcular a saída.';
    if (x.entrada === x.saida) return qual + 'entrada e saída não podem ser iguais.';
    const total = vao(x.entrada, x.saida);
    if (!x.intervaloInicio) return total > SEIS_HORAS ? qual + 'são ' + duracaoTexto(total) + ' seguidas. Acima de 6 horas é preciso ter intervalo.' : '';
    if (!HORA.test(x.intervaloInicio)) return qual + 'informe o início do intervalo (HH:MM).';
    const antes = vao(x.entrada, x.intervaloInicio); const dur = Number(x.intervaloMin || 0);
    if (!dur) return qual + 'escolha a duração do intervalo.';
    if (antes <= 0 || antes + dur >= total) return qual + 'o intervalo precisa ficar entre a entrada e a saída (' + x.saida + ').';
    const depois = total - antes - dur;
    if (antes > SEIS_HORAS) return qual + 'da entrada (' + x.entrada + ') ao início do intervalo (' + x.intervaloInicio + ') são ' + duracaoTexto(antes) + ': o máximo é 6 horas.';
    if (depois > SEIS_HORAS) return qual + 'do fim do intervalo (' + horaMais(x.intervaloInicio, dur) + ') à saída (' + x.saida + ') são ' + duracaoTexto(depois) + ': o máximo é 6 horas.';
    return '';
  }
  /** Horários gravados antes desta estrutura (fim do intervalo, sem escala, sem modo do nome) passam a ter os campos novos. Nada se perde:
   *  a escala 6x1 gravada continua gravada (aparece como fora da lei até alguém escolher outra). */
  function normalizarHorario(h) {
    if (!h.escala) { const e = ESCALAS.find((x) => x[2] === (h.dias || []).length); h.escala = e ? e[0] : (h.dias || []).length === 6 ? '6x1' : ''; }
    if (h.intervaloInicio && !h.intervaloMin && h.intervaloFim) h.intervaloMin = vao(h.intervaloInicio, h.intervaloFim);
    delete h.intervaloFim;
    if (!h.porDia) h.porDia = {};
    if (!h.nomeModo) h.nomeModo = 'personalizado';
    if (!h.cargaSemanal) h.cargaSemanal = Math.round(cargaCalculada(h) / 6) / 10;
    return h;
  }

  /** Avisos da CLT para o horário (só aviso; a convenção coletiva da categoria pode prever outra coisa — ex.: o intervalo de 30 minutos). */
  function avisosCLT(v) {
    const r = []; const nome = (d) => DIAS.find((x) => x[0] === d)[2];
    if (ESCALA_FORA[v.escala]) r.push(ESCALA_FORA[v.escala]);
    if (!HORA.test(v.entrada) || !HORA.test(v.saida)) return r;
    // O mesmo aviso em vários dias vira uma linha só, com os dias juntos (ex.: "Seg a Sex: …").
    const porTexto = new Map(); const juntar = (d, t) => { if (!porTexto.has(t)) porTexto.set(t, []); if (d) porTexto.get(t).push(d); };
    const dias = v.escala === '12x36' ? [null] : v.dias;
    dias.forEach((d) => {
      const x = d ? doDia(v, d) : v; if (!HORA.test(x.entrada) || !HORA.test(x.saida)) return;
      const total = vao(x.entrada, x.saida); const l = liquido(x);
      if (v.escala !== '12x36' && l > 10 * 60) juntar(d, duracaoTexto(l) + ' de trabalho no dia passa de 10h, o máximo da CLT mesmo com compensação de horas (art. 59).');
      else if (v.escala !== '12x36' && l > 8 * 60) juntar(d, duracaoTexto(l) + ' de trabalho no dia passa das 8h: precisa de acordo de compensação de horas (art. 59, §2º); sem acordo, o que passa é hora extra.');
      if (!x.intervaloInicio && total > 4 * 60 && total <= 6 * 60) juntar(d, 'jornada de 4h a 6h: a CLT pede 15 minutos de intervalo (art. 71).');
    });
    porTexto.forEach((ds, t) => r.push(ds.length ? textoDosDias(ds) + ': ' + t : t.charAt(0).toUpperCase() + t.slice(1)));
    // Descanso entre um dia e outro: no mínimo 11 horas (CLT, art. 66).
    if (v.escala !== '12x36') {
      v.dias.forEach((d) => {
        const prox = ORDEM[(ORDEM.indexOf(d) + 1) % 7]; if (!v.dias.includes(prox)) return;
        const a = doDia(v, d); const b = doDia(v, prox); if (!HORA.test(a.entrada) || !HORA.test(a.saida) || !HORA.test(b.entrada)) return;
        const fim = minDe(a.entrada) + vao(a.entrada, a.saida); const descanso = 1440 + minDe(b.entrada) - fim;
        if (descanso < 11 * 60) r.push('Entre ' + nome(d) + ' e ' + nome(prox) + ' o descanso é de ' + duracaoTexto(descanso) + ': a CLT pede no mínimo 11h (art. 66).');
      });
      const semana = cargaCalculada(v); if (semana > 44 * 60 + 5) r.push('São ' + duracaoTexto(semana) + ' por semana: passa do limite de 44h da CLT.');
    }
    return r;
  }

  function editarHorario(h, aoCriar) {
    U.dialogo({
      titulo: h ? 'Editar horário / escala' : 'Novo horário / escala',
      cor: cor(), corTexto: COR_TEXTO,
      montar: (form) => {
        // No topo: o que revisar (horário que veio do cadastro antigo) e quantos colaboradores usam este horário.
        if (h && h.revisar && h.revisar.length) form.append(U.nota('Revisar (veio do cadastro antigo): ' + h.revisar.join(' ')));
        const vinculados = h && J() ? J().vinculados(h.id) : 0;
        if (vinculados) form.append(U.nota('Vinculado a ' + vinculados + (vinculados === 1 ? ' colaborador' : ' colaboradores') + ': o que mudar vale para todos a partir de agora; o histórico guarda o anterior. O intervalo individual de cada um não muda.'));
        const linha = (rotulo, ...nos) => { const l = el('div', 'compras-campo'); l.append(el('span', 'compras-rotulo', rotulo), ...nos); return l; };
        // Linha de botões de escolha: na tela estreita os botões descem para baixo do nome do campo (não empilham um por linha).
        const linhaChips = (rotulo, ...nos) => { const l = linha(rotulo, ...nos); l.classList.add('org-linha-horarios'); return l; };
        const ver = (no, sim) => { no.style.display = sim ? '' : 'none'; };
        const st = {
          escala: h ? (ESCALAS.some((e) => e[0] === h.escala) ? h.escala : '') : '5x2',
          dias: new Set(h ? h.dias : ORDEM.slice(0, 5)),
        };
        // 1) Nome (montado ou personalizado)  2) Escala  3) Dias  4) Carga semanal
        const q = el('fieldset', 'compras-fieldset'); q.append(el('legend', null, 'Escala'));
        // O nome não se digita: é o texto montado, que quebra em mais de uma linha (um campo de uma linha só cortava o fim).
        const nome = el('output', 'compras-valor org-nome-montado'); nome.value = h ? h.nome : '';
        const notaNome = el('small', 'profiles-note org-carga-calculada');
        const escala = U.chips(ESCALAS.map((e) => [e[0], e[1]]), st.escala, (v) => { st.escala = v; const n = ESCALAS.find((e) => e[0] === v)[2]; if (n && st.dias.size !== n) st.dias = new Set(ORDEM.slice(0, n)); if (fora) fora.remove(); pintar(); });
        escala.setAttribute('aria-label', 'Escala');
        const fora = h && ESCALA_FORA[h.escala] ? el('small', 'profiles-note org-carga-calculada org-aviso', ESCALA_FORA[h.escala]) : null;
        const grupo = el('div', 'compras-chips compras-dias-grade'); grupo.setAttribute('role', 'group'); grupo.setAttribute('aria-label', 'Dias de trabalho');
        const linhaDias = linhaChips('Dias de trabalho *', grupo);
        const folga = el('span', 'compras-valor'); const linhaFolga = linha('Dias de folga', folga);
        const nota12 = U.nota('12x36: trabalha 12 horas e folga 36, ou seja, um dia sim e um dia não. Os dias da semana mudam de uma semana para outra, por isso não se marcam aqui.');
        // A carga é uma duração na mesma roleta do campo de hora (arrasta ou digita, horas e minutos). Informa-se POR SEMANA (até 42:00) ou POR DIA
        // (Rodrigo, 27/11/2026): a outra é calculada — por semana = por dia × dias de trabalho (+ as horas dos dias diferentes; no 12x36, × 3,5).
        st.cargaModo = h && h.cargaModo === 'dia' ? 'dia' : 'semana';
        const cargaInicial = h ? Math.min(CARGA_MAX * 60, Math.round(Number(h.cargaSemanal || 0) * 60)) : CARGA_MAX * 60;
        const carga = U.campoHora({ rotulo: 'Carga horária por semana', valor: cargaInicial ? hhmm(cargaInicial) : '', horas: CARGA_MAX + 1, maximo: hhmm(CARGA_MAX * 60) });
        const diaInicial = h && HORA.test(h.entrada) && HORA.test(h.saida) ? liquido(h) : 480;
        const cargaDia = U.campoHora({ rotulo: 'Carga horária por dia', valor: hhmm(diaInicial), horas: 24, maximo: '23:59' });
        const definirCarga = (c, m) => { c.input.value = hhmm(m).replace(':', ''); c.input.dispatchEvent(new Event('input', { bubbles: true })); };
        const cargaModo = U.chips([['semana', 'Por semana'], ['dia', 'Por dia']], st.cargaModo, (v) => {
          if (v === st.cargaModo) return;
          // Ao trocar, a carga do outro jeito já vem preenchida com a conta de agora.
          if (v === 'dia') definirCarga(cargaDia, Math.round(minutosPadrao()) || 480); else definirCarga(carga, Math.min(CARGA_MAX * 60, Math.round(semanaMin())));
          st.cargaModo = v; pintar();
        });
        cargaModo.setAttribute('aria-label', 'Carga informada por semana ou por dia');
        const linhaSemana = linhaChips('Carga horária por semana *', carga.caixa, carga.painel);
        const linhaDia = linhaChips('Carga horária por dia *', cargaDia.caixa, cargaDia.painel);
        const calculada = el('small', 'profiles-note org-carga-calculada compras-nota-linha'); calculada.setAttribute('role', 'status');
        const linhaEscala = linhaChips('Escala *', escala); if (fora) U.notaNaLinha(linhaEscala, fora);
        U.notaNaLinha(linhaSemana); U.notaNaLinha(linhaDia);
        q.append(U.notaNaLinha(linhaChips('Nome (montado)', nome), notaNome), linhaEscala, linhaDias, linhaFolga, nota12,
          linhaChips('Carga informada', cargaModo), linhaSemana, linhaDia);
        // 5) Horário: duração do intervalo, entrada e início do intervalo; o resto é conta.
        const qh = el('fieldset', 'compras-fieldset'); qh.append(el('legend', null, 'Horário'));
        /** Um quadro de jornada. Com horasProprias (dia diferente), as horas do dia se escolhem; no horário geral, vêm da carga. */
        const quadroJornada = (x, rotulo, horasProprias) => {
          const durIni = String(x ? (x.intervaloInicio ? Number(x.intervaloMin || 0) : (h || x.entrada ? 0 : 60)) : 60);
          let dur = durIni;
          const duracao = U.chips(DURACOES.some((d) => d[0] === durIni) ? DURACOES : [...DURACOES, [durIni, duracaoTexto(Number(durIni))]], durIni, (v) => { dur = v; });
          duracao.setAttribute('aria-label', 'Duração do intervalo' + rotulo);
          const ent = U.campoHora({ rotulo: 'Entrada' + rotulo, valor: x ? x.entrada : '' });
          const ii = U.campoHora({ rotulo: 'Início do intervalo' + rotulo, valor: x ? x.intervaloInicio || '' : '' });
          const linhaII = linhaChips('Início do intervalo *', ii.caixa, ii.painel);
          const janela = el('small', 'profiles-note org-carga-calculada');
          const definirHora = (c, hora) => { c.input.value = hora.replace(':', ''); c.input.dispatchEvent(new Event('input', { bubbles: true })); };
          const minIni = x && HORA.test(x.entrada) && HORA.test(x.saida) ? liquido(x) : 0;
          const horas = horasProprias ? U.campoHora({ rotulo: 'Horas de trabalho no dia' + rotulo, valor: minIni > 0 ? hhmm(minIni) : '', horas: 24, maximo: '23:59' }) : null;
          const diaTxt = el('span', 'compras-valor'); const fim = el('span', 'compras-valor'); const sai = el('span', 'compras-valor');
          const linhaFim = linha('Fim do intervalo', fim);
          const nos = [linhaChips('Duração do intervalo', duracao), linhaChips('Entrada *', ent.caixa, ent.painel), U.notaNaLinha(linhaII, janela),
            horas ? linha('Horas de trabalho no dia *', horas.caixa, horas.painel) : linha('Horas de trabalho no dia', diaTxt), linhaFim, linha('Saída', sai)];
          const j = {
            nos, ii,
            dur: () => Number(dur),
            minutosDia: () => (horas ? minutosDe(horas.input.value) : 0),
            /** O horário do dia com a saída calculada: entrada + minutos de trabalho + intervalo. */
            valor: (min) => {
              const d = Number(dur); const e = ent.input.value; const i = d ? ii.input.value : '';
              return { entrada: e, saida: HORA.test(e) && min > 0 && min + d < 1440 ? horaMais(e, Math.round(min) + d) : '', intervaloInicio: i, intervaloMin: i ? d : 0 };
            },
            pintar: (min) => {
              // Mais de 6 horas de trabalho no dia: intervalo obrigatório (CLT, art. 71); "Sem intervalo" não pode ser escolhido.
              const obriga = min > SEIS_HORAS;
              if (obriga && Number(dur) === 0) { dur = '60'; duracao.atualizar(dur); }
              const sem = duracao.querySelector('button');
              if (sem) { sem.disabled = obriga; sem.title = obriga ? 'Acima de 6 horas de trabalho o intervalo é obrigatório' : ''; }
              const d = Number(dur); const e = ent.input.value;
              janela.textContent = '';
              if (d && HORA.test(e) && min > 0) {
                const ini = Math.max(1, min - SEIS_HORAS); const fimJ = Math.min(SEIS_HORAS, min - 1);
                if (ini <= fimJ) {
                  const txt = ii.input.value;
                  if (!txt) definirHora(ii, horaMais(e, Math.min(fimJ, Math.max(ini, 240))));
                  else if (HORA.test(txt)) { const antes = vao(e, txt); const alvo = Math.min(fimJ, Math.max(ini, antes)); if (alvo !== antes) definirHora(ii, horaMais(e, alvo)); }
                  janela.textContent = 'O início do intervalo fica entre ' + horaMais(e, ini) + ' e ' + horaMais(e, fimJ) + ': no máximo 6h da entrada até o intervalo e 6h do fim do intervalo até a saída.';
                } else janela.textContent = 'Com ' + duracaoTexto(min) + ' de trabalho no dia não cabe: com um intervalo, o máximo é 6h antes e 6h depois dele (12h).';
              }
              const v = j.valor(min);
              ver(linhaII, d > 0); ver(linhaFim, d > 0); ver(janela, Boolean(janela.textContent));
              diaTxt.textContent = min > 0 ? duracaoTexto(min) : '—';
              fim.textContent = v.intervaloInicio && HORA.test(v.intervaloInicio) ? horaMais(v.intervaloInicio, d) : '—';
              sai.textContent = v.saida || '—';
            },
            foco: () => ent.input.focus(),
          };
          return j;
        };
        const padrao = quadroJornada(h, '', false);
        qh.append(...padrao.nos);
        // 6) Dias com horário diferente: o horário acima vale para todos os dias de trabalho; só o dia que muda ganha um quadro, com as próprias horas
        //    (um quadro pode valer para mais de um dia). Só aparecem os dias de trabalho da escala.
        const qp = el('fieldset', 'compras-fieldset'); qp.append(el('legend', null, 'Dias com horário diferente'));
        const resumoExc = el('small', 'profiles-note org-carga-calculada org-resumo-exc'); qp.append(resumoExc);
        const excBox = el('div', 'compras-etapa'); const excecoes = [];
        // Dias de trabalho que ainda não têm horário diferente (o Adicionar sugere o último deles e fica apagado sem nenhum).
        const livres = () => ORDEM.filter((d) => st.dias.has(d) && !excecoes.some((x) => x.dias.has(d)));
        const acoesExc = U.acoesDaLista({ adicionar: 'Adicionar dia diferente', excluir: 'Excluir dia diferente', podeAdicionar: () => livres().length > 0, aoAdicionar: () => { const l = livres(); const e = novaExcecao(l.length ? [l[l.length - 1]] : []); pintar(); e.f.scrollIntoView({ block: 'nearest' }); } });
        const novaExcecao = (diasIniciais, x) => {
          const dias = new Set(diasIniciais);
          const f = el('fieldset', 'compras-fieldset org-excecao'); const leg = el('legend'); f.append(leg);
          const chipsDias = el('div', 'compras-chips compras-dias-grade'); chipsDias.setAttribute('role', 'group');
          const jornada = quadroJornada(x || padrao.valor(Math.round(minutosPadrao())), ' — horário diferente', true);
          f.append(linhaChips('Dias *', chipsDias), ...jornada.nos);
          // Embaixo: Excluir (o dia volta ao horário de todos os dias) e, no último, Adicionar (U.acoesDaLista).
          const acoesF = acoesExc.item({ aoExcluir: () => { excecoes.splice(excecoes.indexOf(e), 1); f.remove(); pintar(); } });
          U.iconarLinhas(f);
          const e = { dias, f, leg, chipsDias, jornada };
          excecoes.push(e); excBox.append(f, acoesF);
          return e;
        };
        const diasComExcecao = () => excecoes.flatMap((e) => [...e.dias].filter((d) => st.dias.has(d)).map((d) => ({ d, min: e.jornada.minutosDia() })));
        /** Minutos de trabalho de cada dia do horário geral: a carga menos as horas dos dias diferentes, dividida pelos outros dias (no 12x36, ÷ 3,5). */
        function minutosPadrao() {
          if (st.cargaModo === 'dia') return minutosDe(cargaDia.input.value);
          const total = minutosDe(carga.input.value);
          if (st.escala === '12x36') return total / 3.5;
          const exc = diasComExcecao(); const resto = st.dias.size - exc.length;
          return resto > 0 ? (total - exc.reduce((t, x) => t + x.min, 0)) / resto : 0;
        }
        /** Carga da semana em minutos: a informada (por semana) ou a conta (por dia × dias do horário geral + horas dos dias diferentes; no 12x36, × 3,5). */
        function semanaMin() {
          if (st.cargaModo === 'semana') return minutosDe(carga.input.value);
          const dia = minutosDe(cargaDia.input.value);
          if (st.escala === '12x36') return dia * 3.5;
          const exc = diasComExcecao(); return dia * Math.max(0, st.dias.size - exc.length) + exc.reduce((t, x) => t + x.min, 0);
        }
        // Abre com os dias personalizados já gravados, juntando os dias que têm o mesmo horário.
        Object.values(Object.entries(h ? h.porDia || {} : {}).reduce((g, [d, x]) => { const k = JSON.stringify(x); (g[k] = g[k] || { x, dias: [] }).dias.push(d); return g; }, {})).forEach((g) => novaExcecao(g.dias, g.x));
        const rodapeExc = acoesExc.vazio;
        qp.append(excBox);
        // Domingo e feriado (Rodrigo, 28/11/2026). DOMINGO (só quando o domingo é dia de trabalho, fora do 12x36): é compensado? em que dia da semana
        // (um dos dias de folga)? quantos domingos de folga no mês (1 ou 2) e quais (1º, 2º, 3º, 4º)? No domingo de folga ele trabalha o dia que
        // compensaria: nessa semana não há compensação. FERIADO: trabalha? se trabalha, é compensado com folga em outro dia?
        const dom0 = h && h.domingo ? h.domingo : {};
        st.dom = { compensado: typeof dom0.compensado === 'boolean' ? dom0.compensado : null, diaCompensa: dom0.diaCompensa || '', folgaQtd: dom0.folgaQtd || 1, folgaDomingos: new Set(dom0.folgaDomingos || []) };
        const fer0 = h && h.feriado ? h.feriado : {};
        st.fer = { trabalha: typeof fer0.trabalha === 'boolean' ? fer0.trabalha : null, compensado: typeof fer0.compensado === 'boolean' ? fer0.compensado : null };
        const qd = el('fieldset', 'compras-fieldset'); qd.append(el('legend', null, 'Domingo e feriado'));
        const grupoChips = (rotulo) => { const g = el('div', 'compras-chips'); g.setAttribute('role', 'group'); g.setAttribute('aria-label', rotulo); return g; };
        const compChips = grupoChips('Domingo compensado'); const diaCompChips = grupoChips('Dia que compensa o domingo');
        const qtdChips = grupoChips('Domingos de folga no mês'); const qualChips = grupoChips('Qual domingo do mês folga');
        const ferChips = grupoChips('Trabalha nos feriados'); const ferCompChips = grupoChips('Feriado compensado');
        const linhaComp = linhaChips('Domingo compensado? *', compChips); const linhaDiaComp = linhaChips('Dia que compensa *', diaCompChips);
        const linhaQtd = linhaChips('Domingos de folga no mês *', qtdChips); const linhaQual = linhaChips('Qual domingo folga *', qualChips);
        const notaDom = el('small', 'profiles-note org-carga-calculada'); const avisoDom = el('small', 'profiles-note org-carga-calculada org-aviso');
        const linhaFer = linhaChips('Trabalha nos feriados? *', ferChips); const linhaFerComp = linhaChips('Feriado compensado? *', ferCompChips);
        const notaFer = el('small', 'profiles-note org-carga-calculada org-aviso');
        qd.append(linhaComp, linhaDiaComp, linhaQtd, U.notaNaLinha(linhaQual, notaDom, avisoDom), linhaFer, U.notaNaLinha(linhaFerComp, notaFer));
        const chip = (texto, ativo, acao, travado, dica) => { const b = botao(texto, acao, 'compras-chip' + (ativo ? ' ativo' : '')); b.setAttribute('aria-pressed', String(ativo)); b.disabled = Boolean(travado); if (dica) b.title = dica; return b; };
        const ORDINAL = ['1º', '2º', '3º', '4º'];
        const simNao = (valor, por) => [chip('Sim', valor === true, () => { por(true); pintar(); }), chip('Não', valor === false, () => { por(false); pintar(); })];
        function pintarDomingoFeriado() {
          const temDom = st.dias.has('0') && st.escala !== '12x36';
          [linhaComp, linhaQtd, linhaQual, notaDom, avisoDom].forEach((x) => ver(x, temDom));
          ver(linhaDiaComp, temDom && st.dom.compensado === true);
          if (temDom) {
            // O dia que compensa é um dos dias de folga da semana (é o dia que ele passa a trabalhar na semana do domingo de folga).
            const folgas = ORDEM.filter((d) => d !== '0' && !st.dias.has(d));
            if (st.dom.diaCompensa && !folgas.includes(st.dom.diaCompensa)) st.dom.diaCompensa = '';
            compChips.replaceChildren(...simNao(st.dom.compensado, (v) => { st.dom.compensado = v; }));
            diaCompChips.replaceChildren(...(folgas.length ? folgas.map((d) => { const [, curto, longo] = DIAS.find((x) => x[0] === d); const b = chip(curto, st.dom.diaCompensa === d, () => { st.dom.diaCompensa = d; pintar(); }); b.setAttribute('aria-label', longo); b.title = longo; return b; }) : [el('span', 'compras-valor', 'Nenhum dia de folga na semana')]));
            qtdChips.replaceChildren(...[1, 2].map((q) => chip(q + ' por mês', st.dom.folgaQtd === q, () => { st.dom.folgaQtd = q; while (st.dom.folgaDomingos.size > q) st.dom.folgaDomingos.delete(Math.max(...st.dom.folgaDomingos)); pintar(); })));
            qualChips.replaceChildren(...[1, 2, 3, 4].map((k) => {
              const on = st.dom.folgaDomingos.has(k); const cheio = !on && st.dom.folgaDomingos.size >= st.dom.folgaQtd;
              return chip(ORDINAL[k - 1], on, () => { if (on) st.dom.folgaDomingos.delete(k); else if (!cheio) st.dom.folgaDomingos.add(k); pintar(); }, cheio, cheio ? 'Já estão marcados ' + st.dom.folgaQtd + ': desmarque um para trocar' : ORDINAL[k - 1] + ' domingo do mês');
            }));
            linhaQual.querySelector('.compras-rotulo').textContent = 'Qual domingo folga * (' + st.dom.folgaDomingos.size + ' de ' + st.dom.folgaQtd + ')';
            const ks = [...st.dom.folgaDomingos].sort(); const fd = ks.map((k) => ORDINAL[k - 1]).join(' e ');
            const nomeDia = st.dom.diaCompensa ? DIAS.find((x) => x[0] === st.dom.diaCompensa)[2].toLowerCase() : '';
            let txt = '';
            if (st.dom.compensado === true) txt = nomeDia ? 'Na semana em que trabalha o domingo, folga na ' + nomeDia + '.' + (fd ? ' No ' + fd + ' domingo do mês folga o domingo e trabalha a ' + nomeDia + ': nessa semana não há compensação.' : '') : 'Escolha o dia de folga da semana que compensa o domingo.';
            else if (st.dom.compensado === false) txt = 'Domingo sem compensação.' + (fd ? ' Folga o ' + fd + ' domingo do mês.' : '');
            // 5º domingo (meses com 5): trabalha normalmente (Rodrigo, 28/11/2026).
            if (txt && fd) txt += ' O 5º domingo, nos meses que têm, é trabalhado normalmente' + (st.dom.compensado && nomeDia ? ' (com a folga na ' + nomeDia + ').' : '.');
            notaDom.textContent = txt; ver(notaDom, Boolean(txt));
            // Comércio: pelo menos 1 domingo de folga a cada 3 semanas (Lei 10.101/2000, art. 6º, parágrafo único). O pior caso é o mês com 5 domingos.
            const avisosDom = [];
            if (ks.length) {
              const saltos = ks.slice(1).map((k, i) => k - ks[i]); saltos.push(5 - ks[ks.length - 1] + ks[0]);
              const maior = Math.max(...saltos);
              if (maior > 3) avisosDom.push('No comércio, a lei pede pelo menos 1 domingo de folga a cada 3 semanas (Lei 10.101/2000, art. 6º): assim ele pode ficar até ' + maior + ' semanas sem folgar no domingo. Confira a convenção coletiva.');
            }
            if (st.dom.compensado === false) avisosDom.push('Domingo trabalhado sem outra folga na semana no lugar dele é pago em dobro (Súmula 146 do TST).');
            avisoDom.textContent = avisosDom.join(' '); ver(avisoDom, Boolean(avisoDom.textContent));
          }
          ferChips.replaceChildren(...simNao(st.fer.trabalha, (v) => { st.fer.trabalha = v; }));
          ver(linhaFerComp, st.fer.trabalha === true);
          ferCompChips.replaceChildren(...simNao(st.fer.compensado, (v) => { st.fer.compensado = v; }));
          const af = [];
          if (st.fer.trabalha === true) af.push('No comércio, trabalhar em feriado precisa de autorização na convenção coletiva e respeitar a lei do município (Lei 10.101/2000, art. 6º-A).');
          if (st.fer.trabalha === true && st.fer.compensado === false) af.push('Feriado trabalhado sem folga em outro dia é pago em dobro (Lei 605/49, art. 9º).');
          notaFer.textContent = af.join(' '); ver(notaFer, Boolean(notaFer.textContent));
        }
        /** O que vai gravado de domingo e feriado. */
        const domingoFeriado = () => ({
          domingo: st.dias.has('0') && st.escala !== '12x36' ? { compensado: st.dom.compensado, diaCompensa: st.dom.compensado ? st.dom.diaCompensa : '', folgaQtd: st.dom.folgaQtd, folgaDomingos: [...st.dom.folgaDomingos].sort() } : null,
          feriado: { trabalha: st.fer.trabalha, compensado: st.fer.trabalha ? st.fer.compensado : null },
        });
        const avisos = el('div', 'org-contas'); avisos.setAttribute('role', 'status');
        form.append(q, qd, qh, qp, rodapeExc, avisos);
        function pintar() {
          const esc = ESCALAS.find((e) => e[0] === st.escala); const n = esc ? esc[2] : 0; const doze = st.escala === '12x36';
          pintarDomingoFeriado();
          grupo.replaceChildren(...DIAS.map(([chave, curto, longo]) => {
            const cheio = Boolean(n) && !st.dias.has(chave) && st.dias.size >= n;
            const b = botao(curto, () => { if (st.dias.has(chave)) st.dias.delete(chave); else if (!cheio) st.dias.add(chave); pintar(); }, 'compras-chip' + (st.dias.has(chave) ? ' ativo' : ''));
            b.disabled = cheio; b.title = cheio ? 'Na escala ' + st.escala + ' são ' + n + ' dias: desmarque um dia para trocar' : longo; b.setAttribute('aria-label', longo); b.setAttribute('aria-pressed', String(st.dias.has(chave))); return b;
          }));
          ver(linhaSemana, st.cargaModo === 'semana'); ver(linhaDia, st.cargaModo === 'dia');
          (st.cargaModo === 'dia' ? linhaDia : linhaSemana).append(calculada);
          ver(linhaDias, !doze); ver(linhaFolga, !doze); ver(nota12, doze); ver(qp, !doze); ver(rodapeExc, !doze);
          // Cada quadro de dia diferente: só os dias de trabalho da escala; um dia não fica em dois quadros.
          excecoes.forEach((e, i) => {
            [...e.dias].forEach((d) => { if (!st.dias.has(d)) e.dias.delete(d); });
            e.leg.textContent = 'Horário diferente ' + (i + 1) + (e.dias.size ? ': ' + textoDosDias([...e.dias]) : '');
            e.chipsDias.setAttribute('aria-label', 'Dias do horário diferente ' + (i + 1));
            e.chipsDias.replaceChildren(...DIAS.filter(([d]) => st.dias.has(d)).map(([d, curto, longo]) => {
              const usado = excecoes.some((o) => o !== e && o.dias.has(d));
              const b = botao(curto, () => { if (e.dias.has(d)) e.dias.delete(d); else e.dias.add(d); pintar(); }, 'compras-chip' + (e.dias.has(d) ? ' ativo' : ''));
              b.title = usado ? longo + ' já tem outro horário diferente' : longo; b.disabled = usado; b.setAttribute('aria-label', longo); b.setAttribute('aria-pressed', String(e.dias.has(d))); return b;
            }));
          });
          acoesExc.pintar(); // o Adicionar fica apagado quando todos os dias de trabalho já têm horário diferente
          const comExc = excecoes.flatMap((e) => [...e.dias]);
          resumoExc.textContent = comExc.length ? 'O horário acima vale para ' + (textoDosDias(ORDEM.filter((d) => st.dias.has(d) && !comExc.includes(d))) || 'nenhum dia') + '; os dias abaixo têm horário e horas próprios, e o resto da carga se divide pelos outros dias.' : 'O horário acima vale para todos os dias de trabalho (' + textoDosDias(ORDEM.filter((d) => st.dias.has(d))) + '). Se algum deles for diferente (ex.: sábado só de manhã), use "Dia com horário diferente" só para ele.';
          linhaDias.querySelector('.compras-rotulo').textContent = 'Dias de trabalho * (' + st.dias.size + (n ? ' de ' + n : '') + ')';
          folga.textContent = textoDosDias(ORDEM.filter((d) => !st.dias.has(d)));
          recalcular();
        }
        function atual() {
          const mp = Math.round(minutosPadrao());
          const base = padrao.valor(mp); const porDia = {};
          if (st.escala !== '12x36') excecoes.forEach((e) => { const v = e.jornada.valor(e.jornada.minutosDia()); if (JSON.stringify(v) !== JSON.stringify(base)) e.dias.forEach((d) => { if (st.dias.has(d)) porDia[d] = v; }); });
          const v = { escala: st.escala, dias: st.escala === '12x36' ? [] : ORDEM.filter((d) => st.dias.has(d)), ...base, porDia, ...domingoFeriado(), cargaModo: st.cargaModo, cargaSemanal: Math.round(semanaMin() / 60 * 100) / 100 };
          return v;
        }
        function recalcular() {
          const v = atual(); const mp = Math.round(minutosPadrao()); const total = Math.round(semanaMin()); const porDia = st.cargaModo === 'dia';
          padrao.pintar(mp);
          excecoes.forEach((e) => e.jornada.pintar(e.jornada.minutosDia()));
          const exc = diasComExcecao(); const resto = st.dias.size - exc.length; const somaExc = exc.reduce((t, x) => t + x.min, 0);
          let texto = ''; let aviso = false;
          if (porDia) {
            if (!mp) texto = 'Informe a carga por dia: a da semana e a saída saem dela.';
            else if (st.escala === '12x36') texto = 'Carga por semana: ' + duracaoTexto(mp) + ' × 3,5 plantões, em média = ' + duracaoTexto(total) + '.';
            else if (!st.dias.size) texto = 'Marque os dias de trabalho.';
            else texto = 'Carga por semana: ' + duracaoTexto(mp) + ' × ' + resto + (resto === 1 ? ' dia' : ' dias') + (exc.length ? ' + ' + duracaoTexto(somaExc) + ' dos dias diferentes' : '') + ' = ' + duracaoTexto(total) + '.';
            if (total > CARGA_MAX * 60) { aviso = true; texto += ' Passa do máximo de ' + CARGA_MAX + 'h por semana.'; }
          } else if (!total) texto = 'Informe a carga por semana: as horas de cada dia e a saída saem dela.';
          else if (st.escala === '12x36') texto = 'Horas de trabalho no plantão: ' + duracaoTexto(mp) + ' (' + duracaoTexto(total) + ' ÷ 3,5 plantões por semana, em média).';
          else if (!st.dias.size) texto = 'Marque os dias de trabalho.';
          else if (resto <= 0) { aviso = somaExc !== total; texto = 'Todos os dias têm horário diferente: somam ' + duracaoTexto(somaExc) + (aviso ? ', e a carga informada é ' + duracaoTexto(total) + '.' : '.'); }
          else if (mp <= 0) { aviso = true; texto = 'As horas dos dias diferentes (' + duracaoTexto(somaExc) + ') já ocupam a carga da semana (' + duracaoTexto(total) + ').'; }
          else texto = 'Horas de trabalho por dia: ' + duracaoTexto(mp) + ' (' + (exc.length ? duracaoTexto(total) + ' − ' + duracaoTexto(somaExc) + ' dos dias diferentes' : duracaoTexto(total)) + ' ÷ ' + resto + (resto === 1 ? ' dia' : ' dias') + ').';
          calculada.textContent = 'Até ' + hhmm(CARGA_MAX * 60) + ' por semana (horas e minutos). ' + texto; calculada.classList.toggle('org-aviso', aviso);
          // O quadro pode ter acabado de ajustar o início do intervalo: o nome e os avisos usam o horário já ajustado.
          const vf = atual();
          nome.value = nomeMontado(vf);
          notaNome.textContent = 'O nome se monta sozinho: escala · entrada às saída (almoço) · dias de trabalho · carga da semana.';
          avisos.replaceChildren(...avisosCLT(vf).map((x) => el('small', 'profiles-note org-aviso', x)));
        }
        form.addEventListener('input', recalcular); form.addEventListener('change', recalcular); form.addEventListener('click', () => setTimeout(recalcular, 0));
        pintar();
        setTimeout(() => (st.cargaModo === 'dia' ? cargaDia : carga).input.focus(), 0);
        return { nome, atual, padrao, excecoes, st, cargaMin: () => Math.round(semanaMin()), minutosPadrao, diasComExcecao };
      },
      salvar: (c) => {
        const v = c.atual();
        if (!v.escala) return 'Escolha a escala (5x2, 4x3 ou 12x36).';
        const n = ESCALAS.find((e) => e[0] === v.escala)[2];
        if (n && v.dias.length !== n) return 'Na escala ' + v.escala + ' a pessoa trabalha ' + n + ' dias: marque ' + n + ' dias (marcados: ' + v.dias.length + ').';
        if (v.domingo) {
          if (v.domingo.compensado === null) return 'Trabalha no domingo: diga se o domingo é compensado.';
          if (v.domingo.compensado && !v.domingo.diaCompensa) return 'Escolha o dia de folga da semana que compensa o domingo.';
          if (v.domingo.folgaDomingos.length !== v.domingo.folgaQtd) return 'Marque qual domingo do mês ele folga (' + v.domingo.folgaQtd + (v.domingo.folgaQtd === 1 ? ' domingo' : ' domingos') + ').';
        }
        if (v.feriado.trabalha === null) return 'Diga se trabalha nos feriados.';
        if (v.feriado.trabalha && v.feriado.compensado === null) return 'Diga se o feriado trabalhado é compensado com folga em outro dia.';
        const total = c.cargaMin(); const porDia = c.st.cargaModo === 'dia';
        if (porDia && !(c.minutosPadrao() > 0)) return 'Informe a carga horária por dia.';
        if (!(total > 0)) return 'Informe a carga horária por semana (até ' + hhmm(CARGA_MAX * 60) + ').';
        if (total > CARGA_MAX * 60) return (porDia ? 'Com essa carga por dia, a semana dá ' + duracaoTexto(total) + ': ' : '') + 'a carga horária por semana vai até ' + CARGA_MAX + ' horas.';
        const vazio = c.excecoes.find((e) => !e.dias.size); if (vazio) { vazio.f.scrollIntoView({ block: 'nearest' }); return 'Um horário diferente está sem dia marcado: marque o dia ou tire o quadro.'; }
        if (v.escala !== '12x36') {
          const exc = c.diasComExcecao();
          if (exc.length >= v.dias.length) return 'Todos os dias estão com horário diferente: deixe ao menos um dia no horário geral.';
          const semHoras = c.excecoes.find((e) => !e.jornada.minutosDia()); if (semHoras) { semHoras.f.scrollIntoView({ block: 'nearest' }); return 'Informe as horas de trabalho do dia diferente.'; }
          if (Math.round(c.minutosPadrao()) <= 0) return 'As horas dos dias diferentes já ocupam a carga da semana: diminua as horas deles ou aumente a carga.';
        }
        if (c.padrao.dur() && !c.padrao.ii.input.value) { c.padrao.ii.input.focus(); return 'Informe o início do intervalo.'; }
        const erroPadrao = conferirJornada(v, n ? 'Horário de todos os dias: ' : '');
        if (erroPadrao) { c.padrao.foco(); return erroPadrao; }
        const semInicio = c.excecoes.find((e) => e.jornada.dur() && !e.jornada.ii.input.value); if (semInicio) { semInicio.jornada.ii.input.focus(); return 'Informe o início do intervalo do dia diferente.'; }
        for (const d of Object.keys(v.porDia)) { const e = conferirJornada(v.porDia[d], DIAS.find((x) => x[0] === d)[2] + ': '); if (e) return e; }
        const nome = limpar(c.nome.value);
        if (nome.length < 2) return 'Preencha a escala, a carga e a entrada para montar o nome.';
        if (todosHorarios().some((x) => x.id !== (h && h.id) && mesmoNome(x.nome, nome))) { c.nome.focus(); return 'Já existe um horário / escala igual ("' + nome + '"). Escolha esse na lista.'; }
        const item = { id: h ? h.id : novoId('hr'), nome, nomeModo: 'montado', sigla: siglaDoNome(nome), ...v };
        if (!J() || !J().salvarModelo(item, paraJornada(item))) return 'Não foi possível salvar neste aparelho. Nada foi alterado.';
        U.avisar('Horário / escala ' + (h ? 'atualizado.' : 'criado.'));
        if (aoCriar) aoCriar(item);
        render();
      },
    });
  }

  /* ---------- Horário / Escala real: conversão, lista do cartão e troca de situação ---------- */
  /** Horário / Escala no formato do organograma → os campos antigos que o Ponto, a Escala Individual, o Contrato e os Cargos leem. */
  function paraJornada(m) {
    const h = (x) => { const tem = x.intervaloInicio && Number(x.intervaloMin); return { start: x.entrada, end: x.saida, breakStart: tem ? x.intervaloInicio : '', breakEnd: tem ? horaMais(x.intervaloInicio, Number(x.intervaloMin)) : '' }; };
    // 12x36 não tem dia fixo da semana: os 7 dias valem como possíveis; quem trabalha em cada dia o DP marca na Escala Individual.
    const ds = m.escala === '12x36' ? ORDEM : m.dias;
    const dias = {}; ds.forEach((d) => { dias[d] = h(doDia(m, d)); });
    return { name: m.nome, type: m.escala === '12x36' ? 'Revezamento' : 'Dias fixos da semana', padrao: h(m), dias };
  }
  /** O que não cabe nas regras novas: o horário é convertido e fica marcado para revisar (Rodrigo, 28/11/2026). */
  function motivosParaRevisar(m, tipoAntigo) {
    const r = [];
    if (tipoAntigo && tipoAntigo !== 'Dias fixos da semana') r.push('No cadastro antigo o tipo era "' + tipoAntigo + '": escolha a escala.');
    else if (ESCALA_FORA[m.escala]) r.push(ESCALA_FORA[m.escala]);
    else if (!m.escala) r.push('São ' + m.dias.length + ' dias de trabalho: escolha a escala (5x2, 4x3 ou 12x36).');
    if (m.cargaSemanal > CARGA_MAX) r.push('A carga é de ' + duracaoTexto(Math.round(m.cargaSemanal * 60)) + ' por semana: o máximo é ' + CARGA_MAX + ' horas.');
    const e = conferirJornada(m, 'Horário de todos os dias: ');
    if (e) r.push(e);
    Object.keys(m.porDia || {}).forEach((d) => { const x = conferirJornada(m.porDia[d], DIAS.find((y) => y[0] === d)[2] + ': '); if (x) r.push(x); });
    return r;
  }
  /** Horário / Escala gravado no formato antigo (padrão + horário de cada dia da semana) → formato do organograma. */
  function deJornada(j) {
    const base = (x) => { const tem = !!(x && x.breakStart && x.breakEnd); return { entrada: (x && x.start) || '', saida: (x && x.end) || '', intervaloInicio: tem ? x.breakStart : '', intervaloMin: tem ? vao(x.breakStart, x.breakEnd) : 0 }; };
    const ds = ORDEM.filter((d) => j.dias && j.dias[d]);
    const fixo = !j.type || j.type === 'Dias fixos da semana';
    const e = ESCALAS.find((x) => x[2] === ds.length);
    const m = { escala: fixo ? (e ? e[0] : ds.length === 6 ? '6x1' : '') : '', dias: ds, ...base(j.padrao), porDia: {}, nomeModo: 'montado' };
    const padrao = JSON.stringify(base(j.padrao));
    ds.forEach((d) => { const x = base(j.dias[d]); if (JSON.stringify(x) !== padrao) m.porDia[d] = x; });
    m.cargaSemanal = Math.round(cargaCalculada(m) / 6) / 10;
    m.nome = nomeMontado(m); m.sigla = siglaDoNome(m.nome); m.nomeAntigo = j.name || '';
    m.revisar = motivosParaRevisar(m, j.type);
    return m;
  }
  /** Horários que entram no cadastro real na conversão: os que o teste já tinha (mesmos ids, que os cargos do teste usam) ou os três do exemplo. */
  function horariosParaImportar() {
    try {
      const s = JSON.parse(localStorage.getItem(KEY) || 'null');
      if (s && Array.isArray(s.horarios) && s.horarios.length) {
        return s.horarios.map((h) => {
          // O nome é sempre o montado (Rodrigo, 27/11/2026); o que estava escrito fica em nomeAntigo.
          const x = normalizarHorario({ ...h }); const nome = nomeMontado(x);
          if (nome !== x.nome) x.nomeAntigo = x.nome;
          Object.assign(x, { nome, nomeModo: 'montado', sigla: siglaDoNome(nome) });
          x.revisar = motivosParaRevisar(x);
          return x;
        });
      }
    } catch (e) { /* teste ilegível: entram os do exemplo */ }
    return horariosDeExemplo();
  }
  function alternarSituacao(h, aoMudar) {
    const n = J().vinculados(h.id);
    const trocar = () => {
      if (!J().alternarAtivo(h.id)) return 'Não foi possível salvar neste aparelho. Nada foi alterado.';
      U.avisar('Horário / escala ' + (h.ativo ? 'desativado.' : 'ativado.'));
      if (aoMudar) aoMudar();
      return null;
    };
    if (h.ativo) U.confirmar('Desativar horário / escala?', '"' + h.nome + '" não poderá ser escolhido em novos vínculos.' + (n ? ' Os ' + n + ' colaborador(es) já vinculados continuam com ele até receberem outro.' : ''), 'Desativar', trocar, { cor: cor(), corTexto: COR_TEXTO });
    else trocar();
  }
  /** A lista do cartão DES - Horário / Escala: o mesmo cadastro e a mesma janela do organograma. */
  function listaDeHorarios(aoMudar) {
    const lista = todosHorarios().sort((a, b) => (b.ativo - a.ativo) || a.nome.localeCompare(b.nome, 'pt-BR'));
    const sec = U.secao('Horários / Escalas', undefined, U.pontaDaLista(lista.length, lista.length + (lista.length === 1 ? ' horário / escala cadastrado' : ' horários / escalas cadastrados')));
    sec.querySelector('.compras-secao-cab h3').replaceChildren(U.botaoTitulo('Novo Horário / Escala', 'Criar horário / escala', () => editarHorario(null, aoMudar)));
    const linhas = el('div', 'compras-lista');
    if (!lista.length) linhas.append(U.vazio('Nenhum horário / escala cadastrado.', 'Use "Novo Horário / Escala" para criar.'));
    lista.forEach((h) => {
      const n = J().vinculados(h.id);
      const detalhe = [textoDoHorario(h), n + (n === 1 ? ' colaborador' : ' colaboradores')];
      if (h.revisar && h.revisar.length) detalhe.unshift('Revisar');
      const row = U.linhaLista({ icone: ICONE_RELOGIO, titulo: h.nome, detalhe: detalhe.join(' · '), direita: el('span', 'account-list-state', h.ativo ? 'Ativo' : 'Inativo'),
        acoes: { rotulo: h.nome, lista: linhas, aoEditar: () => editarHorario(horarioPorId(h.id), aoMudar), aoExcluir: () => alternarSituacao(h, aoMudar) } });
      // O botão de tirar da lista é o de situação (Desativar / Reativar), o mesmo dos outros cadastros: horário não se apaga.
      if (window.CicluzUniformUI) CicluzUniformUI.botaoSituacao(row, h.ativo, h.nome);
      if (!h.ativo) row.classList.add('inativo');
      linhas.append(row);
    });
    sec.append(linhas);
    return sec;
  }
  // Conversão única dos horários já gravados: cópia de segurança antes; schedules.js guarda a marca de feito.
  if (J() && J().adotarHorarioNovo) J().adotarHorarioNovo({ deJornada, paraJornada, novos: horariosParaImportar });

  window.CicluzOrganogramaMultifuncional = { abrir, textoDosDias, listaDeHorarios, editarHorario, CHAVE: KEY };
})();
