/*
 * Vendas dos PDVs (CREARE) — dados. O S2 não guarda venda: pergunta à própria API (/api/vendas-pdv), que
 * consulta o Sistema Pralis ao vivo com os mesmos filtros e a mesma conta do Relatório de Vendas de lá.
 * Ids de PDV, forma de pagamento e turno são os do Sistema Pralis. A tela fica em tela.js.
 */
(function () {
  'use strict';
  const S = window.CicluzSync;

  const hojeIso = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(new Date());
  const somarDias = (iso, dias) => {
    const d = new Date(iso + 'T12:00:00Z');
    d.setUTCDate(d.getUTCDate() + dias);
    return d.toISOString().slice(0, 10);
  };

  const FILTRO_VAZIO = () => ({ dataInicio: hojeIso(), dataFim: hojeIso(), horaInicio: '', horaFim: '', janelaInicio: '', janelaFim: '', pdvId: '', grupoId: '', formaPagamentoId: '', turnoId: '', status: '', produto: '' });

  const estado = {
    filtro: FILTRO_VAZIO(),
    ordem: 'desc',
    pagina: 1,
    porPagina: 50,
    opcoes: { pdvs: [], formasPagamento: [], turnos: [] },
    vendas: { itens: [], total: 0 },
    totais: null,
    canceladas: null,
    porPdv: [],
    carregando: false,
    erro: '',
    atualizadoEm: null,
    configurada: null,
  };

  /** Parâmetros que vão à API (o grupo de vendas já virou PDV + janela diária ao ser escolhido). */
  function params(extra = {}) {
    const f = estado.filtro;
    const p = new URLSearchParams({ dataInicio: f.dataInicio, dataFim: f.dataFim });
    // A janela do grupo de vendas acompanha as datas: é recalculada aqui, com o horário do caixa de cada dia do período.
    const jg = f.grupoId ? janelaDoGrupo(f.grupoId, f.dataInicio, f.dataFim) : null;
    ['horaInicio', 'horaFim', 'janelaInicio', 'janelaFim', 'pdvId', 'formaPagamentoId', 'turnoId', 'status', 'produto'].forEach((k) => { if (jg && (k === 'janelaInicio' || k === 'janelaFim')) return; if (f[k]) p.set(k, f[k]); });
    estado.janelaAplicada = jg || null; // a tela mostra qual janela foi usada
    if (jg) { p.set('janelaInicio', jg.inicio); p.set('janelaFim', jg.fim); }
    Object.entries(extra).forEach(([k, v]) => { if (v === null) p.delete(k); else p.set(k, String(v)); });
    return p;
  }

  const api = (caminho) => S.api(caminho);

  async function situacao() {
    estado.configurada = (await api('/vendas-pdv/situacao')).configurada;
    return estado.configurada;
  }
  async function carregarOpcoes() {
    estado.opcoes = await api('/vendas-pdv/opcoes');
  }

  /**
   * Uma consulta completa: a página da lista, os totais do filtro, as canceladas e o total de cada PDV ativo.
   * Tudo em paralelo; a contagem por PDV usa o mesmo filtro com o PDV trocado (exceto quando já há um PDV escolhido).
   */
  async function consultar() {
    estado.carregando = true;
    estado.erro = '';
    try {
      const f = estado.filtro;
      await resolverPrimeiraVenda(); // a primeira venda do PDV (um dia só) entra na janela do grupo, como na Abertura
      const pdvsAtivos = estado.opcoes.pdvs.filter((p) => p.ativo);
      const [vendas, totais, canceladas, ...porPdv] = await Promise.all([
        api('/vendas-pdv?' + params({ ordem: estado.ordem, page: estado.pagina, pageSize: estado.porPagina })),
        api('/vendas-pdv/totais?' + params()),
        f.status ? Promise.resolve(null) : api('/vendas-pdv/totais?' + params({ status: 'cancelado' })),
        ...(f.pdvId ? [] : pdvsAtivos.map((p) => api('/vendas-pdv/totais?' + params({ pdvId: p.id })).then((t) => ({ pdv: p, totais: t })))),
      ]);
      estado.vendas = vendas;
      estado.totais = totais;
      estado.canceladas = canceladas;
      estado.porPdv = porPdv;
      estado.atualizadoEm = new Date();
    } catch (erro) {
      estado.erro = mensagemErro(erro);
    } finally {
      estado.carregando = false;
    }
  }

  function mensagemErro(erro) {
    if (!erro) return 'Algo deu errado.';
    if (erro.status === 0) return 'Sem conexão com o servidor. Confira a internet e tente de novo.';
    if (erro.status === 401) return 'Sua sessão terminou. Entre de novo.';
    if (erro.status === 403) return 'Você não tem acesso às vendas dos PDVs. Peça ao administrador.';
    if (erro.detalhes && erro.detalhes.length) return erro.detalhes.map((d) => d.mensagem || d.message).filter(Boolean).join(' ') || erro.message;
    return erro.message || 'Algo deu errado.';
  }

  /* ---------- Grupos de Vendas (S2): subgrupo com computador e horário ---------- */

  function hierarquia() {
    try { if (typeof financialGroups !== 'undefined' && financialGroups) return financialGroups; } catch (e) { /* fora do escopo */ }
    try { return JSON.parse(localStorage.getItem('cicluz-financial-hierarchy-v1') || 'null') || {}; } catch (e) { return {}; }
  }

  /** Turno do posto pelo nome do subgrupo ("1M" → M, "3T" → T); '' quando o nome não é de um caixa PDV (sem Horários Empresa para ele). */
  const letraDo = (nome) => { const m = /^[1-9]([MT])$/i.exec(String(nome || '').trim()); return m ? m[1].toUpperCase() : ''; };
  const isoDe = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const feriadoEm = (iso) => { try { return window.CicluzFeriados && window.CicluzFeriados.feriadoEm ? Boolean(window.CicluzFeriados.feriadoEm(iso)) : false; } catch (e) { return false; } };
  const quadroEmpresa = () => { try { const H = window.CicluzHorariosEmpresaDominio; const d = window.CicluzComprasDados && window.CicluzComprasDados.dados; return H && d && d.horariosEmpresa ? H.normalizar(d.horariosEmpresa) : null; } catch (e) { return null; } };
  /** A faixa { abre, fecha } de um subgrupo num dia (Date): horário do caixa, senão Horários Empresa do turno; feriado cadastrado vale a faixa Feriado. */
  function faixaDoSubgrupoNoDia(s, horarios, data) {
    const R = window.CicluzCaixaAberturaRegras; if (!R || !R.faixaDoPosto) return null;
    return R.faixaDoPosto({ horario: s.horarioId ? horarios.get(s.horarioId) || null : null, doc: quadroEmpresa(), letra: letraDo(s.name), data, feriado: feriadoEm(isoDe(data)) });
  }
  const faixaDeHoje = (s, horarios) => faixaDoSubgrupoNoDia(s, horarios, new Date());
  /**
   * A janela diária que vai à API para o período escolhido: do primeiro "abre" ao último "fecha" entre os dias do período (a API aceita UMA janela para todos os dias).
   * Num dia só é exatamente o horário daquele dia (com feriado); em vários dias é a mais larga entre eles. Sem horário em nenhum dia, null (consulta o dia inteiro).
   */
  /** A primeira venda do PDV do grupo escolhido, lida para a data do filtro (só com UM dia): { chave: 'grupo|data', hora: 'HH:MM:SS' } ou vazio. */
  estado.primeiraVenda = { chave: '', hora: '' };
  /** O piso do turno: no turno da TARDE (1T), o fechamento do turno da MANHÃ do mesmo PDV (1M) no dia, em minutos; a primeira venda vale a partir do minuto seguinte (como o caixa anterior na Abertura). */
  function pisoDoTurno(grupoId, dataIso) {
    const RP = window.CicluzCaixaPrimeiraVendaRegras; if (!RP) return null;
    const alvo = (hierarquia().vendas || []).flatMap((g) => (g.children || []).map((s) => ({ g, s }))).find((x) => x.s.id === grupoId); if (!alvo) return null;
    const m = /^([1-9])T$/i.exec(String(alvo.s.name).trim()); if (!m) return null;
    const manha = (alvo.g.children || []).find((s) => String(s.name).trim().toUpperCase() === m[1] + 'M'); if (!manha) return null;
    const HF = window.CicluzHorarioFuncionamento; const horarios = new Map((HF ? HF.itens() : []).map((x) => [x.id, x]));
    const f = faixaDoSubgrupoNoDia(manha, horarios, new Date(dataIso + 'T12:00:00'));
    return f ? RP.min(f.fecha) : null;
  }
  async function resolverPrimeiraVenda() {
    const f = estado.filtro; estado.primeiraVenda = { chave: '', hora: '' };
    if (!f.grupoId || f.dataInicio !== f.dataFim) return; // com vários dias a API só aceita uma janela: vale o horário do caixa
    const g = gruposDeVendas().find((x) => x.id === f.grupoId); const RP = window.CicluzCaixaPrimeiraVendaRegras;
    if (!g || !g.pdv || !RP) return;
    try {
      const q = new URLSearchParams({ pdvNome: g.pdv.nome, data: f.dataInicio });
      const piso = pisoDoTurno(f.grupoId, f.dataInicio);
      const depois = RP.apartirDe(piso); if (depois) q.set('apartirDe', depois);
      const r = await api('/vendas-pdv/primeira?' + q.toString());
      let hora = r && r.dataVenda ? RP.horaDeInstante(r.dataVenda) : '';
      // Nunca antes do minuto seguinte ao fechamento do turno anterior (o mesmo piso da Abertura), mesmo que a rota devolva uma venda mais cedo.
      if (hora && piso !== null && RP.seg(hora) < (piso + 1) * 60) hora = RP.hhmmss((piso + 1) * 60);
      estado.primeiraVenda = { chave: f.grupoId + '|' + f.dataInicio, hora };
    } catch (e) { /* sem a primeira venda (rota fora do ar ou sem permissão): vale o horário do caixa */ }
  }
  function janelaDoGrupo(grupoId, dataInicio, dataFim) {
    const alvo = (hierarquia().vendas || []).flatMap((g) => g.children || []).find((s) => s.id === grupoId); if (!alvo) return null;
    const HF = window.CicluzHorarioFuncionamento; const horarios = new Map((HF ? HF.itens() : []).map((x) => [x.id, x]));
    const ini = new Date(dataInicio + 'T12:00:00'); const fim = new Date(dataFim + 'T12:00:00');
    if (isNaN(ini) || isNaN(fim) || fim < ini) return null;
    let abre = ''; let fecha = '';
    for (let d = ini, n = 0; d <= fim && n < 400; d = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1, 12), n++) {
      const f = faixaDoSubgrupoNoDia(alvo, horarios, d); if (!f) continue;
      if (!abre || f.abre < abre) abre = f.abre; if (!fecha || f.fecha > fecha) fecha = f.fecha;
    }
    if (!abre || !fecha) return null;
    // Um dia só e com primeira venda do PDV: o início é ela (a mesma regra da Abertura); senão, o horário do caixa.
    const RP = window.CicluzCaixaPrimeiraVendaRegras; const pv = estado.primeiraVenda;
    if (RP && dataInicio === dataFim && pv && pv.chave === grupoId + '|' + dataInicio && pv.hora) { const j = RP.janelaDoTurno({ abre, fecha, primeira: pv.hora }); return { inicio: j.inicio, fim: j.fim, daPrimeiraVenda: j.daPrimeiraVenda, primeiraVenda: pv.hora }; }
    return { inicio: abre, fim: fecha, daPrimeiraVenda: false, primeiraVenda: '' };
  }
  /** Subgrupos de caixa que só têm o computador antigo (VND - Computadores) e nenhum bem do Patrimônio: precisam ser ligados a um bem. */
  function subgruposSoComComputador() {
    return (hierarquia().vendas || []).filter((g) => g.active !== false).flatMap((g) => (g.children || []).filter((s) => s.active !== false && s.computerId && !s.patrimonioId).map((s) => g.name + ' › ' + s.name));
  }

  /**
   * Subgrupos de "VND - Grupos de Vendas" que têm computador e horário. O computador do S2 se liga ao PDV do
   * Sistema Pralis pelo NOME do equipamento (é o nome do computador no CREARE, ex.: TNP-PC-CXPDV-1): os dois
   * sistemas não dividem ids. Sem PDV de mesmo nome, o grupo aparece mas avisa.
   */
  function gruposDeVendas() {
    const h = hierarquia();
    const computadores = new Map();
    (h.computadores || []).forEach((g) => (g.children || []).forEach((c) => computadores.set(c.id, c)));
    const pdvPorNome = new Map(estado.opcoes.pdvs.map((p) => [String(p.nome).trim().toUpperCase(), p]));
    const lista = [];
    // Horário (Washington, 01/12/2026): a janela do grupo vem do horário do CAIXA (o cadastro de VND - Horário de Funcionamento ligado ao subgrupo; sem faixa no dia,
    // Horários Empresa do turno M ou T), a mesma regra da Abertura de Caixa, por dia e com feriado. O início e o fim antigos do subgrupo NÃO são mais lidos.
    const HF = window.CicluzHorarioFuncionamento; const horarios = new Map((HF ? HF.itens() : []).map((x) => [x.id, x]));
    const janelaDe = (s) => { const f = faixaDeHoje(s, horarios); return f ? [f.abre, f.fecha] : null; };
    (h.vendas || []).filter((g) => g.active !== false).forEach((g) => (g.children || []).forEach((s) => {
      const jn = janelaDe(s);
      // Equipamento (P-64 E2): o nome da máquina vem do bem do Patrimônio (patrimonioId); o subgrupo antigo usa o computador de VND - Computadores.
      const SV = window.CicluzProducaoServico; const doBem = s.patrimonioId && SV ? SV.nomeDaMaquina(s.patrimonioId) : '';
      if (s.active === false || (!s.patrimonioId && !s.computerId)) return; // sem equipamento não há PDV para ligar; sem horário hoje o grupo aparece e a consulta vai sem janela
      const pc = computadores.get(s.computerId);
      const nomePc = (doBem || (pc ? String(pc.name) : '')).trim().toUpperCase();
      // Nome histórico (P-66): o nome com que as vendas chegam pela API, quando ainda não é o nome atual da máquina.
      const hist = String(s.nomeHistorico || '').trim().toUpperCase();
      const pdv = (nomePc && pdvPorNome.get(nomePc)) || (hist && pdvPorNome.get(hist)) || null;
      lista.push({ id: s.id, nome: g.name + ' › ' + s.name, computador: nomePc || (s.patrimonioId ? 'Equipamento sem nome da máquina' : 'Computador removido'), inicio: jn ? jn[0] : '', fim: jn ? jn[1] : '', horarioId: s.horarioId || '', letra: letraDo(s.name), pdv });
    }));
    return lista;
  }

  /* ---------- Formatação ---------- */

  const moedaFmt = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
  const moeda = (v) => moedaFmt.format(Number(v) || 0);
  const numero = (v) => new Intl.NumberFormat('pt-BR').format(Number(v) || 0);
  const hora = (iso) => (iso ? new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo', hour: '2-digit', minute: '2-digit', second: '2-digit' }).format(new Date(iso)) : '—');
  const dataCurta = (iso) => (iso ? iso.slice(8, 10) + '/' + iso.slice(5, 7) : '—');
  const nomePagamento = (p) => (p.formaPagamentoNome || '').trim() || (p.tipoPagamentoAutomacao || '').trim() || 'Sem forma';
  const ROTULO_STATUS = { aprovado: ['Aprovada', 'positivo'], aguardando_aprovacao: ['Aguardando', 'atencao'], cancelado: ['Cancelada', 'negativo'] };

  function reiniciarFiltro() { const pdvId = estado.filtro.pdvId; estado.filtro = { ...FILTRO_VAZIO(), pdvId }; estado.pagina = 1; }

  /** Abas do topo: os PDVs de caixa da loja (nome terminando em CXPDV-N), em ordem do número e com o NOME REAL da máquina (TNP-PC-CXPDV-1); sem esse padrão, todos os ativos. */
  function abasPdv() {
    const ativos = estado.opcoes.pdvs.filter((p) => p.ativo);
    const caixa = ativos.map((p) => ({ p, n: /CXPDV-?(\d+)$/i.exec(String(p.nome).trim()) })).filter((x) => x.n);
    if (!caixa.length) return ativos.map((p) => ({ id: p.id, rotulo: p.nome, nome: p.nome }));
    return caixa.sort((a, b) => Number(a.n[1]) - Number(b.n[1])).map(({ p, n }) => ({ id: p.id, rotulo: String(p.nome).trim(), nome: p.nome }));
  }

  window.CicluzVendasPdvDados = {
    estado, situacao, carregarOpcoes, consultar, gruposDeVendas, janelaDoGrupo, subgruposSoComComputador, reiniciarFiltro, abasPdv, mensagemErro,
    hojeIso, somarDias, moeda, numero, hora, dataCurta, nomePagamento, ROTULO_STATUS,
  };
})();
