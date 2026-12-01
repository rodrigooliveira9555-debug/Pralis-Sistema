/*
 * Produção: regras puras, sem tela e sem armazenamento (testadas em Node: tests/producao-dominio.cjs).
 * Fonte: reunião com o Rodrigo (05/11/2026) e a planilha "NOVO SISTEMA PRALÍS" (docs/PRODUCAO_ESPECIFICACAO.md).
 * Nada aqui calcula dinheiro: custos esperam a aprovação das fórmulas (especificação, seção 6).
 */
(function (raiz, fabrica) {
  const api = fabrica();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else raiz.CicluzProducaoDominio = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  /* ---------- Listas da planilha (grafia corrigida) ---------- */
  const PROCESSOS = [
    ['receber', 'Receber / conferir / garantir'],
    ['pre-pesar', 'Pré-pesar / separar / adiantar'],
    ['higienizar', 'Higienizar / preparar / organizar'],
    ['picar', 'Picar / cortar / descascar / temperar'],
    ['misturar', 'Misturar / montar / juntar / modelar'],
    ['assar', 'Assar / fritar / cozinhar / refogar'],
    ['finalizar', 'Finalizar / decorar / acabar'],
    ['armazenar', 'Armazenar / resfriar / aquecer'],
    ['embalar', 'Embalar / empacotar / etiquetar'],
  ];
  const PARTES = [['massa', 'Massa'], ['recheio', 'Recheio'], ['cobertura', 'Cobertura'], ['ingrediente', 'Ingrediente']];
  // Lista NIVELPROFISSIONAL da planilha. Decisão do Zé (05/11): a etapa guarda o cargo (cadastro de Cargos) e o nível.
  const NIVEIS = [['ajudante', 'Ajudante'], ['iniciante', 'Profissional iniciante'], ['intermediario', 'Profissional intermediário'], ['avancado', 'Profissional avançado'], ['especialista', 'Especialista']];
  // As 4 categorias decididas pelo Rodrigo [06:50]; em 17/11/2026 ganharam ao lado as do patrimônio completo (só acréscimo: os códigos de hoje não mudam).
  const PAT = (typeof module === 'object' && module.exports ? require('./patrimonio-dominio.js') : (typeof self !== 'undefined' ? self : this).CicluzPatrimonioDominio || { CATEGORIAS_NOVAS: [], CATEGORIAS_PATRIMONIO: [] });
  const NOVAS = PAT.CATEGORIAS_NOVAS;
  // As cinco categorias do cadastro de patrimônios (18/11/2026) vêm primeiro; as antigas ficam para o que já foi cadastrado.
  const CATEGORIAS = [...PAT.CATEGORIAS_PATRIMONIO, ['utensilio', 'Utensílio'], ['maquina', 'Máquina'], ['equipamento', 'Equipamento'], ['mobiliario', 'Mobiliário'], ...NOVAS];
  const ENERGIAS = [['nenhuma', 'Não consome'], ['eletrica', 'Energia elétrica'], ['gas', 'Gás'], ['solar', 'Energia solar']];
  const UNIDADE_CONSUMO = { eletrica: 'kWh por hora', gas: 'kg de gás por hora' };
  const EXATIDOES = [['exato', 'Exato'], ['aproximado', 'Aproximado']];
  const ACOMPANHAMENTOS = [0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1];
  const CONFERENCIAS = [['nenhuma', 'Sem conferência'], ['1', 'Conferência em 1 etapa (saída da produção)'], ['2', 'Conferência em 2 etapas (saída e chegada na loja)']];
  const VISOES = [['horario', 'Por horário'], ['turno', 'Por turno'], ['processo', 'Por processo'], ['setor', 'Por setor'], ['cargo', 'Por cargo'], ['produto', 'Por produto']];
  // Turno pela hora em que a janela começa (decisão do Zé, 06/11/2026): Manhã das 05:00 às 14:00, Tarde das 14:00 às
  // 22:00. Das 22:00 às 05:00 não há turno definido: aparece como "Fora do turno" (não se inventa um terceiro turno).
  const turnoDe = (janelaDe) => (!janelaDe ? '' : janelaDe >= '05:00' && janelaDe < '14:00' ? 'Manhã' : janelaDe >= '14:00' && janelaDe < '22:00' ? 'Tarde' : 'Fora do turno');
  const SITUACOES_PEDIDO = {
    rascunho: ['Para fazer', 'atencao'], enviado: ['Na produção', 'info'], pronto: ['Pronto para abastecer', 'marca'],
    conferencia_loja: ['Conferir na loja', 'atencao'], abastecido: ['Abastecido', 'positivo'], cancelado: ['Cancelado', 'negativo'],
  };
  const nomeDe = (lista, id) => (lista.find((x) => x[0] === id) || [null, ''])[1];

  const EPS = 1e-9;
  const arred = (n, casas = 3) => { const f = 10 ** casas; return Math.round((Number(n) + Number.EPSILON) * f) / f; };

  /* ---------- Manutenção do patrimônio (peças e revisão) ---------- */

  /** Dias de antecedência do aviso "próxima" na lista de bens (provisório, a confirmar com o Rodrigo: P-25). */
  const AVISO_MANUTENCAO_DIAS = 30;
  const doisDigitos = (n) => String(n).padStart(2, '0');
  /**
   * Próxima data = última feita + N meses (decisão do Rodrigo, 15/11/2026). Mês sem o dia
   * (31/01 + 1 mês) cai no último dia do mês. Sem última data ou sem intervalo, devolve ''.
   */
  function proximaData(ultimaIso, meses) {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(ultimaIso || '');
    const n = Number(meses);
    if (!m || !Number.isInteger(n) || n < 1) return '';
    const total = Number(m[1]) * 12 + (Number(m[2]) - 1) + n;
    const ano = Math.floor(total / 12);
    const mes = total % 12;
    const ultimoDia = new Date(Date.UTC(ano, mes + 1, 0)).getUTCDate();
    return ano + '-' + doisDigitos(mes + 1) + '-' + doisDigitos(Math.min(Number(m[3]), ultimoDia));
  }
  /** 'vencida' (antes de hoje), 'proxima' (de hoje até o aviso) ou '' para a data ISO de uma manutenção. */
  function situacaoManutencao(iso, hojeIso, dias = AVISO_MANUTENCAO_DIAS) {
    if (!iso || !hojeIso) return '';
    if (iso < hojeIso) return 'vencida';
    const limite = new Date(hojeIso + 'T12:00:00Z');
    limite.setUTCDate(limite.getUTCDate() + dias);
    return iso <= limite.toISOString().slice(0, 10) ? 'proxima' : '';
  }

  /* ---------- Formato de pedido (utensílio de fornada) ---------- */

  /** Quantos cabem num utensílio inteiro (largura × altura). */
  const fornada = (f) => (f && f.colunas > 0 && f.linhas > 0 ? f.colunas * f.linhas : 0);
  /** Meia fornada: divide a largura, que precisa ser par [15:43]. Sem meia, devolve 0. */
  const meia = (f) => (f && f.aceitaMeia && f.colunas % 2 === 0 ? (f.colunas / 2) * f.linhas : 0);
  /** Menor quantidade pedível: meia, se o utensílio aceita; senão, a fornada inteira. */
  const passo = (f) => meia(f) || fornada(f);

  function validarFormato(f) {
    if (!f) return 'Informe o formato.';
    if (!f.utensilioId) return 'Escolha o utensílio (cadastre em RET - Patrimônios).';
    if (!(Number.isInteger(f.colunas) && f.colunas > 0)) return 'A quantidade na largura deve ser um número inteiro maior que zero.';
    if (!(Number.isInteger(f.linhas) && f.linhas > 0)) return 'A quantidade na altura deve ser um número inteiro maior que zero.';
    if (f.aceitaMeia && f.colunas % 2 !== 0) return 'Para aceitar meia, a quantidade na largura precisa ser par (a meia divide a largura).';
    return '';
  }

  const ehMultiplo = (qtd, p) => p > 0 && qtd > 0 && Math.abs(qtd / p - Math.round(qtd / p)) < 1e-6;
  /** Quantos utensílios a quantidade ocupa (ex.: 54 un em fornada de 36 = 1,5). */
  const utensilios = (qtd, f) => (fornada(f) ? arred(qtd / fornada(f), 2) : 0);
  /** Múltiplos do passo até o teto (lista da planilha, colunas AC–AE). */
  function multiplos(p, ate) {
    if (!(p > 0)) return [];
    const r = [];
    for (let q = p; q <= ate + EPS && r.length < 400; q += p) r.push(arred(q));
    return r;
  }
  function resumoFormato(f, nomeUtensilio, unidade = 'un') {
    if (!fornada(f)) return '';
    const m = meia(f);
    return nomeUtensilio + ' · ' + f.colunas + ' × ' + f.linhas + ' = ' + fornada(f) + ' ' + unidade + (m ? ' · meia ' + m + ' ' + unidade : ' · sem meia');
  }
  /** Mensagem de erro se a quantidade não respeita o passo do produto. */
  function validarQuantidade(qtd, f, unidade = 'un') {
    if (!(qtd > 0)) return 'Informe uma quantidade maior que zero.';
    const p = passo(f);
    if (!p) return '';
    if (!ehMultiplo(qtd, p)) return 'Use múltiplos de ' + p + ' ' + unidade + (meia(f) ? ' (meia fornada)' : ' (fornada inteira)') + '.';
    return '';
  }

  /**
   * Configuração do produto produzido: a produção máxima por pedido, em múltiplos do passo. O estoque mínimo e máximo é um só, o do
   * cadastro do produto no Compras (P-71, Zé 01/12/2026); a reposição arredonda para o passo.
   */
  function validarConfigProduto(c, f) {
    const p = passo(f);
    const v = c.producaoMax;
    if (v == null || v === '') return '';
    if (!(v > 0)) return 'A produção máxima deve ser maior que zero.';
    if (p && !ehMultiplo(v, p)) return 'A produção máxima deve ser múltiplo de ' + p + '.';
    return '';
  }

  /* ---------- Locais de produção e regra por vínculo (Produção Inteligente, P-71 F2, 01/12/2026) ----------
   * Local de produção (ponto B): a cozinha, num nó da árvore de locais, de uma unidade (empresa de Configurações › Empresa). Modelo
   * UNIFICADA atende várias unidades; INDIVIDUAL, só a própria. O local de venda/exposição (ponto A) é o lugar do produto no Compras
   * (lugarIds). A regra por vínculo diz como a produção passa de uma parte à outra: transferência interna ou compra e venda com nota
   * fiscal (só a configuração; nenhum documento é emitido aqui). Padrão pelo exemplo da especificação: matriz e filial = transferência;
   * franquia e loja parceira = compra e venda. "Empresa do mesmo grupo" (o "sócio" da especificação, Zé 01/12) e associado ficam a definir. */
  const MODELOS_LOCAL = [['unificada', 'Unificada (atende várias unidades)'], ['individual', 'Individual (só a própria unidade)']];
  const TRATAMENTOS_VINCULO = [['transferencia', 'Transferência interna'], ['compra_venda', 'Compra e venda (com nota fiscal)']];
  const REGRAS_VINCULO_PADRAO = { matriz: 'transferencia', filial: 'transferencia', franquia: 'compra_venda', parceira: 'compra_venda' };
  /** Regras em uso: as gravadas por cima do padrão; '' = a definir. */
  const regrasVinculo = (salvas) => ({ ...REGRAS_VINCULO_PADRAO, ...(salvas && typeof salvas === 'object' ? salvas : {}) });
  const chaveTexto = (s) => String(s || '').replace(/\s+/g, ' ').trim().normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase('pt-BR');
  /** Mensagem do primeiro problema do local ('' = em ordem). empresas: [{ id }] cadastradas; existentes: os outros locais. */
  function validarLocalProducao(l, { existentes = [], empresas = [] } = {}) {
    const nome = String(l.nome || '').trim();
    if (nome.length < 2) return 'Informe o nome do local de produção (ex.: Cozinha Central).';
    if (existentes.some((x) => x.id !== l.id && chaveTexto(x.nome) === chaveTexto(nome))) return 'Já existe um local de produção com o nome "' + nome + '".';
    if (!l.localId) return 'Escolha onde fica (área ou setor da árvore de locais).';
    if (!MODELOS_LOCAL.some(([k]) => k === l.modelo)) return 'Escolha o modelo: unificada ou individual.';
    if (empresas.length) {
      if (!l.empresaId) return 'Escolha a unidade (empresa) dona da cozinha.';
      if (!empresas.some((e) => e.id === l.empresaId)) return 'A unidade escolhida não existe mais em Configurações › Empresa.';
      if (l.modelo === 'unificada') {
        if (!(l.atende || []).length) return 'Marque as unidades que esta cozinha atende.';
        if ((l.atende || []).some((id) => !empresas.some((e) => e.id === id))) return 'Uma unidade marcada não existe mais em Configurações › Empresa.';
      }
    }
    return '';
  }
  /** Unidades que o local atende: a própria (individual) ou as marcadas (unificada). */
  const unidadesAtendidas = (l) => (!l ? [] : l.modelo === 'individual' ? (l.empresaId ? [l.empresaId] : []) : [...new Set(l.atende || [])]);

  /* ---------- Ficha técnica ---------- */

  const tempoEfetivo = (tempoMin, acompanhamento) => arred((Number(tempoMin) || 0) * (Number(acompanhamento) || 0), 2);
  const naFaixa = (x, qtd) => (x.faixaDe == null || qtd >= x.faixaDe - EPS) && (x.faixaAte == null || qtd <= x.faixaAte + EPS);

  /** Gramas de um ingrediente na unidade dada (só KG e G pesam; o resto não entra na capacidade). */
  const emKg = (quantidade, unidade) => (unidade === 'KG' ? quantidade : unidade === 'G' ? quantidade / 1000 : 0);

  /** Ingredientes da etapa escalados para a quantidade pedida (proporcional à quantidade-base da ficha). */
  function ingredientesPara(etapa, ficha, qtd) {
    const fator = ficha.quantidadeBase > 0 ? qtd / ficha.quantidadeBase : 1;
    return (etapa.ingredientes || []).map((i) => ({ ...i, quantidade: arred(i.quantidade * fator) }));
  }

  /**
   * Lotes: se a carga passa da capacidade do equipamento, o processo se repete [20:26].
   * capacidade {valor, unidade}: KG/G compara com o peso dos ingredientes da etapa; UN com a quantidade.
   */
  function lotes(capacidade, { kg, quantidade }) {
    if (!capacidade || !(capacidade.valor > 0)) return 1;
    const cap = capacidade.unidade === 'G' ? capacidade.valor / 1000 : capacidade.valor;
    const carga = capacidade.unidade === 'KG' || capacidade.unidade === 'G' ? kg : capacidade.unidade === 'UN' ? quantidade : 0;
    if (!(carga > 0)) return 1;
    return Math.max(1, Math.ceil(carga / cap - 1e-9));
  }

  /** Domínio do Patrimônio (fonte única dos ciclos): no Node, pelo require; no navegador, já carregado antes desta página. */
  const patrimonioDominio = () => (typeof module === 'object' && module.exports ? require('./patrimonio-dominio.js') : self.CicluzPatrimonioDominio);
  /**
   * Capacidade que repete o processo (lotes): o primeiro ciclo por batida do bem em peso, volume ou unidade (o ciclo em utensílio e o
   * contínuo entram no motor de ciclo, F5). Bem antigo sem ciclos: a capacidade de antes.
   */
  function capacidadeDoBem(bem, { formato = null, bens = [] } = {}) {
    if (!bem) return null;
    const PD = patrimonioDominio();
    const ciclos = PD ? PD.ciclosDoBem(bem) : [];
    const c = ciclos.find((x) => x.tipo === 'discreto' && ['KG', 'G', 'UN'].includes(x.unidade) && x.maximo > 0);
    if (c) return { valor: c.maximo, unidade: c.unidade };
    // Ciclo em utensílio (forno: 8 assadeiras): vira unidades do produto pela fornada (e pela equivalência das assadeiras), para repetir
    // a fornada quando o pedido não cabe numa só (01/12/2026: 480 pães num forno de 240 = 2 fornadas).
    const u = formato && fornada(formato) ? ciclos.find((x) => x.tipo === 'discreto' && x.unidade === 'UTS' && x.maximo > 0) : null;
    const fator = u && PD ? PD.fatorUtensilio(u.utensilioId, formato.utensilioId, bens) : null;
    return fator ? { valor: Math.floor(u.maximo * fator * fornada(formato) + 1e-9), unidade: 'UN' } : null;
  }

  /**
   * Plano de uma ficha para uma quantidade: por etapa, os ingredientes escalados, os recursos que valem
   * naquela faixa, os lotes e os tempos. patrimonio(id) devolve o bem (para a capacidade).
   */
  function planoDaFicha(ficha, qtd, patrimonio = () => null, ctx = {}) {
    const etapas = (ficha.etapas || []).filter((e) => naFaixa(e, qtd)).map((e, i) => {
      const ingredientes = ingredientesPara(e, ficha, qtd);
      const kg = arred(ingredientes.reduce((s, x) => s + emKg(x.quantidade, x.unidade), 0));
      const recursos = (e.recursos || []).filter((r) => naFaixa(r, qtd)).map((r) => {
        const bem = r.patrimonioId ? patrimonio(r.patrimonioId) : null;
        const n = lotes(capacidadeDoBem(bem, ctx), { kg, quantidade: qtd });
        const tempo = arred((Number(r.tempoMin) || 0) * n, 2);
        return { ...r, bem, lotes: n, tempo, tempoEquipe: tempoEfetivo(tempo, r.acompanhamento) };
      });
      const tempo = arred(recursos.reduce((s, r) => s + r.tempo, 0), 2);
      const tempoEquipe = arred(recursos.reduce((s, r) => s + r.tempoEquipe, 0), 2);
      return { ...e, numero: i + 1, ingredientes, kg, recursos, tempo, tempoEquipe, lotes: recursos.reduce((m, r) => Math.max(m, r.lotes), 1) };
    });
    return {
      etapas,
      tempo: arred(etapas.reduce((s, e) => s + e.tempo, 0), 2),
      tempoEquipe: arred(etapas.reduce((s, e) => s + e.tempoEquipe, 0), 2),
    };
  }

  /** Perda da receita (planilha 1.6): líquido − bruto e líquido ÷ bruto − 1. */
  function perda(bruto, liquido) {
    if (!(bruto > 0) || !(liquido >= 0)) return null;
    return { kg: arred(liquido - bruto), pct: arred(liquido / bruto - 1, 4) };
  }

  function validarFicha(f) {
    if (!f.produtoId) return 'Escolha o produto da ficha.';
    if (!String(f.nome || '').trim()) return 'Dê um nome à ficha (ex.: "Do zero", "Com kit").';
    if (!(f.quantidadeBase > 0)) return 'Informe para quantas unidades são os ingredientes (quantidade-base).';
    if (!f.etapas || !f.etapas.length) return 'A ficha precisa de ao menos uma etapa.';
    for (const [i, e] of f.etapas.entries()) {
      const n = 'Etapa ' + (i + 1) + ': ';
      if (!e.processo) return n + 'escolha o processo.';
      if (e.faixaDe != null && e.faixaAte != null && e.faixaDe > e.faixaAte) return n + 'a faixa "de" não pode ser maior que "até".';
      for (const x of e.ingredientes || []) {
        if (!x.produtoId) return n + 'escolha o ingrediente de cada linha.';
        if (!(x.quantidade > 0)) return n + 'a quantidade de cada ingrediente deve ser maior que zero.';
      }
      for (const r of e.recursos || []) {
        if (!(r.tempoMin >= 0)) return n + 'o tempo não pode ser negativo.';
        if (r.principal && !r.patrimonioId) return n + 'o equipamento principal precisa de um equipamento escolhido.';
        if (!(r.acompanhamento >= 0 && r.acompanhamento <= 1)) return n + 'o acompanhamento vai de 0% a 100%.';
        if (r.faixaDe != null && r.faixaAte != null && r.faixaDe > r.faixaAte) return n + 'a faixa do equipamento está invertida.';
      }
    }
    // Produção Inteligente F3 (P-71, 01/12/2026): massa base, peso por unidade e um só equipamento principal.
    if (f.massaBaseId && f.massaBaseId === f.produtoId) return 'A massa base é outro produto (o intermediário), não o próprio produto.';
    if (f.pesoUnitarioG != null && !(f.pesoUnitarioG > 0)) return 'O peso por unidade deve ser maior que zero (ou deixe em branco).';
    if (f.porcaoG != null && !(f.porcaoG > 0)) return 'A porção da tabela nutricional deve ser maior que zero (ou deixe em branco).';
    if (recursosDa(f).filter((r) => r.principal).length > 1) return 'Marque um só equipamento principal na ficha.';
    return '';
  }

  /* ---------- Ficha inteligente (P-71 F3, 01/12/2026): massa base, peso, equipamento principal e os ciclos ----------
   * A ficha lê os ciclos do equipamento (Patrimônio) e avisa — sem bloquear — o que o motor de ciclo (F5) vai precisar resolver:
   * peso do pedaço fora da faixa da divisora, massa abaixo do mínimo ou acima do máximo da masseira. O equipamento principal (gargalo)
   * diz quantas unidades saem por ciclo; os pedidos serão arredondados nos múltiplos dele (F5). */
  const recursosDa = (f) => (f.etapas || []).flatMap((e) => e.recursos || []);
  const principalDa = (f) => recursosDa(f).find((r) => r.principal && r.patrimonioId) || null;
  /** Massa crua da quantidade-base, em kg (quantidade × peso por unidade). */
  const massaDaBase = (f) => (f.quantidadeBase > 0 && f.pesoUnitarioG > 0 ? arred((f.quantidadeBase * f.pesoUnitarioG) / 1000, 3) : null);
  /**
   * Quantas unidades do produto o equipamento principal faz por ciclo. Ciclo em utensílio: máximo × (unidades por utensílio, do formato
   * do produto), convertendo pela equivalência se o utensílio do ciclo for outro. Ciclo em peso: máximo ÷ peso por unidade. Em unidade: o
   * máximo. Devolve { unidades, ciclo } ou null.
   */
  function capacidadeDoPrincipal(f, { bem = () => null, formato = null, bens = [] } = {}) {
    const r = principalDa(f);
    const b = r ? bem(r.patrimonioId) : null;
    const PD = patrimonioDominio();
    if (!b || !PD) return null;
    for (const c of PD.ciclosDoBem(b)) {
      if (!(c.maximo > 0)) continue;
      if (c.unidade === 'UTS' && formato && fornada(formato)) {
        const fator = PD.fatorUtensilio(c.utensilioId, formato.utensilioId, bens);
        if (fator != null) return { unidades: Math.floor(c.maximo * fator * fornada(formato) + 1e-9), ciclo: c, bem: b };
      }
      if ((c.unidade === 'KG' || c.unidade === 'G') && f.pesoUnitarioG > 0) {
        const g = c.unidade === 'KG' ? c.maximo * 1000 : c.maximo;
        return { unidades: Math.floor(g / f.pesoUnitarioG + 1e-9), ciclo: c, bem: b };
      }
      if (c.unidade === 'UN') return { unidades: Math.floor(c.maximo), ciclo: c, bem: b };
    }
    return null;
  }
  /** Avisos da ficha pelos ciclos dos equipamentos (texto para a pessoa; nada bloqueia). */
  function avisosDaFicha(f, { bem = () => null } = {}) {
    const PD = patrimonioDominio();
    const avisos = [];
    if (!PD) return avisos;
    const massa = massaDaBase(f);
    const vistos = new Set();
    for (const r of recursosDa(f)) {
      const b = r.patrimonioId ? bem(r.patrimonioId) : null;
      if (!b || vistos.has(b.id)) continue;
      vistos.add(b.id);
      for (const c of PD.ciclosDoBem(b)) {
        if (c.unidade === 'UN' && c.pesoPecaMinG != null && c.pesoPecaMaxG != null && f.pesoUnitarioG > 0 && (f.pesoUnitarioG < c.pesoPecaMinG || f.pesoUnitarioG > c.pesoPecaMaxG)) {
          avisos.push(b.nome + ': o peso por unidade (' + f.pesoUnitarioG + ' g) fica fora da faixa do pedaço (' + c.pesoPecaMinG + ' a ' + c.pesoPecaMaxG + ' g).');
        }
        if ((c.unidade === 'KG' || c.unidade === 'G') && massa != null && c.tipo === 'discreto') {
          const k = (v) => (v == null ? null : c.unidade === 'G' ? v / 1000 : v);
          if (k(c.minimo) != null && massa < k(c.minimo)) avisos.push(b.nome + ': a massa da quantidade-base (' + massa + ' kg) fica abaixo do mínimo (' + k(c.minimo) + ' kg); o pedido precisa completar com a mesma massa ou alguém libera com "estou ciente".');
          if (k(c.maximo) != null && massa > k(c.maximo)) avisos.push(b.nome + ': a massa da quantidade-base (' + massa + ' kg) passa do máximo (' + k(c.maximo) + ' kg) e vira ' + Math.ceil(massa / k(c.maximo) - 1e-9) + ' batidas.');
        }
      }
    }
    if (f.massaBaseId && !(f.etapas || []).some((e) => (e.ingredientes || []).some((x) => x.produtoId === f.massaBaseId))) avisos.push('A massa base não está entre os ingredientes: a ordem não vai baixá-la do estoque.');
    return avisos;
  }

  /* ---------- Pedido entre unidades (P-71 F4, 01/12/2026) ----------
   * O produto tem o modelo padrão (com ou sem estoque; conferência) e pode ter um modelo próprio por unidade (porUnidade[empresaId]).
   * O pedido diz qual unidade pede; a cozinha é o local de produção do produto e precisa atender essa unidade. A regra entre a cozinha
   * e a unidade sai do vínculo (regra adotada em 01/12/2026: vale o vínculo da parte que não é a matriz; se as duas forem a mesma
   * unidade, não há tratamento entre partes). */
  function modeloDaUnidade(c, unidadeId) {
    const u = (c && c.porUnidade && unidadeId && c.porUnidade[unidadeId]) || {};
    return {
      comEstoque: typeof u.comEstoque === 'boolean' ? u.comEstoque : Boolean(c && c.comEstoque),
      conferencia: CONFERENCIAS.some(([k]) => k === u.conferencia) ? u.conferencia : (c && c.conferencia) || 'nenhuma',
      proprio: typeof u.comEstoque === 'boolean' || CONFERENCIAS.some(([k]) => k === u.conferencia),
    };
  }
  /** '' (mesma unidade ou sem unidade), 'transferencia', 'compra_venda' ou 'a_definir'. empresas: { id, vinculo }. */
  function tratamentoEntre(empresaCozinha, empresaPedido, regras = {}) {
    if (!empresaCozinha || !empresaPedido || empresaCozinha.id === empresaPedido.id) return '';
    const outra = empresaPedido.vinculo === 'matriz' ? empresaCozinha : empresaPedido;
    return regras[outra.vinculo] || 'a_definir';
  }
  const nomeTratamento = (t) => (t === 'a_definir' ? 'Regra a definir' : nomeDe(TRATAMENTOS_VINCULO, t));
  /** A cozinha atende a unidade? (sem cozinha ou sem unidade: não há o que conferir). */
  // Cozinha cadastrada antes das empresas (sem unidade dona e sem unidades marcadas) conta como ainda não configurada: não bloqueia.
  const cozinhaAtende = (local, unidadeId) => !local || !unidadeId || (!local.empresaId && !(local.atende || []).length) || unidadesAtendidas(local).includes(unidadeId);

  /* ---------- Motor de ciclo (P-71 F5, 01/12/2026) ----------
   * Para os itens a produzir de um pedido: agrupa pela massa base; converte cada produto em massa (quantidade × peso) e em utensílios;
   * soma por massa e confere com a masseira (mín./máx.; acima do máximo, várias batidas); sugere a quantidade ideal pelo equipamento
   * principal (fornadas cheias). Massa abaixo do mínimo da masseira, mesmo somando os produtos da mesma massa, bloqueia o envio até
   * alguém liberar com "estou ciente" (quem e o motivo ficam gravados). A masseira é procurada na ficha da massa base e, se não houver,
   * na ficha do próprio produto. ctx: { ficha(produtoId), config(produtoId), bem(id), bens, nome(produtoId) }. */
  function masseiraDe(fichas, bem) {
    const PD = patrimonioDominio();
    // Primeiro os equipamentos das etapas de misturar (a masseira); só depois qualquer ciclo em peso (um forno antigo com "capacidade em kg" não passa na frente).
    const ordenados = (f) => [...(f.etapas || []).filter((e) => e.processo === 'misturar'), ...(f.etapas || []).filter((e) => e.processo !== 'misturar')].flatMap((e) => e.recursos || []);
    for (const f of fichas) {
      if (!f || !PD) continue;
      for (const r of ordenados(f)) {
        const b = r.patrimonioId ? bem(r.patrimonioId) : null;
        const c = b ? PD.ciclosDoBem(b).find((x) => x.tipo === 'discreto' && (x.unidade === 'KG' || x.unidade === 'G') && x.maximo > 0) : null;
        if (c) { const k = (v) => (v == null ? null : c.unidade === 'G' ? v / 1000 : v); return { nome: b.nome, minimo: k(c.minimo), maximo: k(c.maximo) }; }
      }
    }
    return null;
  }
  function motorDeCiclo(itens, { ficha = () => null, config = () => null, bem = () => null, bens = [], nome = (id) => id } = {}) {
    const grupos = new Map();
    const sugestoes = {};
    const equipamentos = new Map();
    for (const i of itens || []) {
      if (!(i.quantidade > 0)) continue;
      const f = ficha(i.produtoId);
      if (!f) continue;
      const c = config(i.produtoId) || {};
      const chave = f.massaBaseId || i.produtoId;
      const g = grupos.get(chave) || { chave, massaBaseId: f.massaBaseId || '', nome: f.massaBaseId ? nome(f.massaBaseId) : nome(i.produtoId), kg: 0, kgConhecido: true, produtos: [], masseira: null };
      const kg = f.pesoUnitarioG > 0 ? arred((i.quantidade * f.pesoUnitarioG) / 1000, 3) : null;
      if (kg == null) g.kgConhecido = false; else g.kg += kg;
      if (!g.masseira) g.masseira = masseiraDe([f.massaBaseId ? ficha(f.massaBaseId) : null, f], bem);
      g.produtos.push({ produtoId: i.produtoId, quantidade: i.quantidade, kg, utensilios: c.formato && fornada(c.formato) ? utensilios(i.quantidade, c.formato) : null });
      grupos.set(chave, g);
      const cap = capacidadeDoPrincipal(f, { bem, formato: c.formato, bens });
      if (cap && cap.unidades > 0) {
        // Produtos com o mesmo equipamento principal dividem o ciclo (ex.: pão de sal e bisnaga na mesma fornada): soma a ocupação.
        const e = equipamentos.get(cap.bem.id) || { equipamento: cap.bem.nome, ocupacao: 0, produtos: [] };
        e.ocupacao += i.quantidade / cap.unidades;
        e.produtos.push({ produtoId: i.produtoId, quantidade: i.quantidade, porCiclo: cap.unidades, passo: passo(c.formato) });
        equipamentos.set(cap.bem.id, e);
      }
    }
    // Sugestão: ciclos cheios do equipamento principal. Cada produto pode completar a sobra do último ciclo (no passo dele).
    for (const e of equipamentos.values()) {
      const ciclos = Math.max(1, Math.ceil(e.ocupacao - 1e-9));
      const sobra = Math.max(0, ciclos - e.ocupacao);
      for (const x of e.produtos) {
        const cabe = sobra * x.porCiclo;
        // O total ideal fica no passo do produto (múltiplos da assadeira ou da meia), sem passar do que cabe.
        const total = x.passo ? Math.floor((x.quantidade + cabe) / x.passo + 1e-9) * x.passo : Math.floor(x.quantidade + cabe + 1e-9);
        const completar = Math.max(0, arred(total - x.quantidade, 3));
        sugestoes[x.produtoId] = { porCiclo: x.porCiclo, ciclos, ideal: arred(x.quantidade + completar, 3), completar, completo: completar <= 0, equipamento: e.equipamento,
          ocupacao: arred(e.ocupacao, 3), junto: e.produtos.filter((y) => y.produtoId !== x.produtoId).map((y) => y.produtoId) };
      }
    }
    const lista = [...grupos.values()].map((g) => {
      const kg = arred(g.kg, 3); const m = g.masseira;
      const batidas = m && m.maximo > 0 && g.kgConhecido && kg > 0 ? Math.max(1, Math.ceil(kg / m.maximo - 1e-9)) : null;
      const kgPorBatida = batidas ? arred(kg / batidas, 3) : null;
      // O mínimo vale para cada batida (41 kg numa masseira de 30 a 40 = 2 batidas de 20,5 kg, abaixo do mínimo).
      return { ...g, kg, batidas, kgPorBatida, abaixoDoMinimo: Boolean(m && m.minimo != null && g.kgConhecido && (kgPorBatida != null ? kgPorBatida : kg) < m.minimo) };
    });
    const bloqueios = lista.filter((g) => g.abaixoDoMinimo).map((g) => g.nome + ': ' + (g.batidas > 1 ? g.batidas + ' batidas de ' + g.kgPorBatida + ' kg' : g.kg + ' kg de massa') + ', abaixo do mínimo da ' + g.masseira.nome + ' (' + g.masseira.minimo + ' kg).');
    return { grupos: lista, sugestoes, bloqueios };
  }
  /** Texto curto do grupo de massa: "Massa pão de sal: 31,2 kg em 1 batida (até 40 kg)". */
  function textoGrupoMassa(g, numero = (v) => String(v)) {
    if (!g.kgConhecido) return g.nome + ': falta o peso por unidade em alguma ficha.';
    return g.nome + ': ' + numero(g.kg) + ' kg' + (g.batidas ? ' em ' + g.batidas + (g.batidas > 1 ? ' batidas de ' + numero(g.kgPorBatida) + ' kg' : ' batida') + ' (' + g.masseira.nome + (g.masseira.minimo != null ? ' ' + numero(g.masseira.minimo) + ' a ' : ' até ') + numero(g.masseira.maximo) + ' kg)' : '');
  }

  /* ---------- Tempo e cronograma (P-71 F6, 01/12/2026) ----------
   * Etapas em sequência dentro de cada ordem; um equipamento faz uma coisa por vez (a etapa espera o equipamento ficar livre). As
   * ordens entram pela janela de entrega. Pessoas: o cargo de cada etapa aparece, mas a quantidade de pessoas por cargo não está
   * cadastrada, então o cronograma não espera por gente (pendência). Minutos desde a meia-noite do dia. */
  /*
   * Pessoas (pendência (h) da P-71, 01/12/2026): com a equipe cadastrada ({ 'NOME DO CARGO': quantas pessoas }), cada linha da etapa que tem
   * cargo e acompanhamento ocupa uma pessoa desse cargo (ou do cargo alternativo) enquanto a etapa dura; sem pessoa livre, a etapa espera.
   * Cargo fora da equipe cadastrada (ou equipe vazia) não limita, como antes.
   */
  const chaveCargo = (s) => String(s || '').trim().toLocaleUpperCase('pt-BR');
  function cronograma(ordens, { inicioMin = 0, equipe = {} } = {}) {
    const livre = new Map(); const linhas = []; let fim = inicioMin;
    const pessoas = new Map(Object.entries(equipe || {}).filter(([, n]) => Number(n) > 0).map(([k, n]) => [chaveCargo(k), Array.from({ length: Math.floor(Number(n)) }, () => inicioMin)]));
    const vagas = (r) => [r.cargoNome, ...((r.cargosAlternativos || []).map((x) => x.cargoNome))].map(chaveCargo).filter((k) => pessoas.has(k));
    const ehMassa = (o) => (o.origem === 'massa_base' ? 0 : 1);
    const fila = [...(ordens || [])].sort((a, b) => String(a.janelaDe || '').localeCompare(String(b.janelaDe || '')) || ehMassa(a) - ehMassa(b) || (a.numero || 0) - (b.numero || 0));
    // As outras ordens do mesmo pedido começam depois que a massa base dele fica pronta.
    const fimMassa = {};
    for (const o of fila) {
      let t = o.origem !== 'massa_base' && o.pedidoId && fimMassa[o.pedidoId] != null ? Math.max(inicioMin, fimMassa[o.pedidoId]) : inicioMin;
      for (const e of o.etapas || []) {
        if (e.fim) continue; // etapa já concluída não ocupa o cronograma
        const equip = [...new Set((e.recursos || []).map((r) => r.patrimonioId).filter(Boolean))];
        let ini = Math.max(t, ...equip.map((id) => livre.get(id) ?? inicioMin));
        // Para cada linha com cargo controlado, a pessoa (do cargo ou do alternativo) que fica livre primeiro.
        const escolhas = (e.recursos || []).filter((r) => r.cargoNome && Number(r.acompanhamento ?? 1) > 0 && vagas(r).length).map((r) => {
          let melhor = null;
          vagas(r).forEach((k) => pessoas.get(k).forEach((livreEm, i) => { if (!melhor || livreEm < melhor.livreEm) melhor = { k, i, livreEm }; }));
          return melhor;
        });
        escolhas.forEach((x) => { ini = Math.max(ini, x.livreEm); });
        const fimEtapa = ini + (Number(e.tempo) || 0);
        equip.forEach((id) => livre.set(id, fimEtapa));
        escolhas.forEach((x) => { pessoas.get(x.k)[x.i] = fimEtapa; });
        linhas.push({ ordemId: o.id, numero: o.numero, produtoId: o.produtoId, janelaDe: o.janelaDe || '', etapa: e.numero, processo: e.processo, inicioMin: ini, fimMin: fimEtapa, equipamentos: equip, cargos: [...new Set((e.recursos || []).map((r) => r.cargoNome).filter(Boolean))] });
        t = fimEtapa; fim = Math.max(fim, fimEtapa);
      }
      if (o.origem === 'massa_base' && o.pedidoId) fimMassa[o.pedidoId] = Math.max(fimMassa[o.pedidoId] || 0, t);
    }
    const fimPorOrdem = {};
    linhas.forEach((l) => { fimPorOrdem[l.ordemId] = Math.max(fimPorOrdem[l.ordemId] || 0, l.fimMin); });
    return { linhas: linhas.sort((a, b) => a.inicioMin - b.inicioMin || a.numero - b.numero), fimMin: fim, fimPorOrdem };
  }
  /** "HH:MM" de minutos desde a meia-noite (passa de 24 h: "+1d"). */
  const horaDosMinutos = (m) => { const d = Math.floor(m / 1440); const r = Math.round(m - d * 1440); return String(Math.floor(r / 60)).padStart(2, '0') + ':' + String(r % 60).padStart(2, '0') + (d > 0 ? ' (+' + d + 'd)' : ''); };
  const minutosDaHora = (h) => { const m = /^(\d{2}):(\d{2})/.exec(String(h || '')); return m ? Number(m[1]) * 60 + Number(m[2]) : null; };

  /* ---------- Estoque (decisões do Zé, 05/11: usa o saldo do Compras e baixa os ingredientes) ---------- */

  const FATOR = { G: ['KG', 0.001], KG: ['KG', 1], ML: ['LT', 0.001], LT: ['LT', 1], L: ['LT', 1] };
  const base = (qtd, un) => { const f = FATOR[un]; return f ? [qtd * f[1], f[0]] : [qtd, un]; };
  /**
   * Converte a quantidade da ficha (ex.: 60 KG) para a unidade do estoque do produto (ex.: SC de 25 KG = 2,4).
   * Usa a mesma unidade, kg↔g e l↔ml, ou o conteúdo de uma unidade do produto (quantidade individual ou a
   * transformação do receituário). Sem caminho de conversão, devolve null (a baixa fica pendente).
   */
  function converter(qtd, unidade, produto) {
    if (!produto || !(qtd >= 0)) return null;
    if (unidade === produto.unidade) return arred(qtd, 4);
    const [q, b] = base(qtd, unidade);
    if (FATOR[produto.unidade] && FATOR[produto.unidade][0] === b) return arred(q / FATOR[produto.unidade][1], 4);
    const conteudos = [];
    if (produto.quantidadeIndividual > 0 && produto.unidadeIndividual) conteudos.push(base(produto.quantidadeIndividual, produto.unidadeIndividual));
    if (produto.transformacao && produto.transformacao.quantidade > 0) conteudos.push(base(produto.transformacao.quantidade, produto.transformacao.unidade));
    const c = conteudos.find(([v, u]) => u === b && v > 0);
    return c ? arred(q / c[0], 4) : null;
  }

  /** Produto com estoque: o pedido sai do que está livre; o que faltar vira produção, arredondada ao passo. */
  function aProduzir(qtd, livre, formato) {
    const doEstoque = arred(Math.max(0, Math.min(qtd, livre || 0)));
    const falta = arred(qtd - doEstoque);
    const p = passo(formato);
    const produzir = falta > 0 ? (p ? arred(Math.ceil(falta / p - 1e-9) * p) : falta) : 0;
    return { doEstoque, produzir };
  }

  /**
   * Reposição sugerida quando o estoque livre fica abaixo do mínimo: completa até o máximo (ou o mínimo), no passo do utensílio e até a
   * produção máxima. c = configuração da Produção (formato, producaoMax); estoque = { estoqueMin, estoqueMax } do produto no Compras.
   */
  function sugestaoReposicao(livre, c, estoque) {
    const min = estoque && estoque.estoqueMin != null && estoque.estoqueMin !== '' ? Number(estoque.estoqueMin) : null;
    const max = estoque && estoque.estoqueMax != null && estoque.estoqueMax !== '' ? Number(estoque.estoqueMax) : null;
    if (!c || min == null || !(min > 0) || livre >= min) return 0;
    const alvo = max != null && max > 0 ? max : min;
    let q = alvo - livre;
    const p = passo(c.formato);
    if (p) q = Math.ceil(q / p - 1e-9) * p;
    if (c.producaoMax != null && q > c.producaoMax) q = c.producaoMax;
    return q > 0 ? arred(q) : 0;
  }

  /* ---------- Custos (fórmulas C1–C5 aprovadas pelo Zé em 05/11/2026) ---------- */

  const centavos = (v) => Math.round((Number(v) + Number.EPSILON) * 100) / 100;
  /** Custo de um minuto do cargo: salário vigente × (1 + encargos) ÷ (horas por mês × 60). */
  function custoMinuto(salario, { horasMes, encargosPct } = {}) {
    if (!(salario > 0) || !(horasMes > 0)) return null;
    return (salario * (1 + (Number(encargosPct) || 0) / 100)) / (horasMes * 60);
  }
  /**
   * Custo de um plano (planoDaFicha) para a quantidade dele:
   *  C1 ingredientes = Σ quantidade na unidade do estoque × custo da unidade;
   *  C2 mão de obra  = Σ tempo de equipe × custo do minuto do cargo;
   *  C3 energia      = Σ tempo do equipamento (com os processos repetidos) ÷ 60 × consumo por hora × preço;
   *  C4 total        = C1 + C2 + C3.
   * f.custoIngrediente(x) → R$ ou null; f.custoMinuto(recurso) → R$/min ou null; f.precoEnergia(tipo) → R$ ou null.
   * O que não dá para calcular entra em `faltas` (o total fica parcial).
   */
  function custoDoPlano(plano, f) {
    let ingredientes = 0; let maoDeObra = 0; let energia = 0;
    const faltas = new Set();
    plano.etapas.forEach((e) => {
      e.ingredientes.forEach((x) => { const v = f.custoIngrediente(x); if (v == null) faltas.add('custo ou conversão de ingrediente'); else ingredientes += v; });
      e.recursos.forEach((r) => {
        if (r.tempoEquipe > 0) { const m = f.custoMinuto(r); if (m == null) faltas.add('salário do cargo ou horas por mês'); else maoDeObra += r.tempoEquipe * m; }
        const bem = r.bem;
        if (bem && bem.energia && bem.energia !== 'nenhuma' && bem.energia !== 'solar' && r.tempo > 0) {
          const preco = f.precoEnergia(bem.energia);
          if (preco == null) faltas.add(bem.energia === 'gas' ? 'preço do gás' : 'preço do kWh');
          else energia += (r.tempo / 60) * (Number(bem.consumoHora) || 0) * preco;
        }
      });
    });
    return { ingredientes: centavos(ingredientes), maoDeObra: centavos(maoDeObra), energia: centavos(energia), total: centavos(ingredientes + maoDeObra + energia), faltas: [...faltas] };
  }
  /** C5: valor sugerido = custo × (1 + margem) + R$ 0,01 (planilha); margem pontual ou, se vazia, a do grupo. */
  function valorSugerido(custoUnitario, margemPontual, margemGrupo) {
    const m = margemPontual != null && margemPontual !== '' ? Number(margemPontual) : margemGrupo != null ? Number(margemGrupo) : null;
    if (!(custoUnitario > 0) || m == null || Number.isNaN(m)) return null;
    return centavos(custoUnitario * (1 + m) + 0.01);
  }

  /* ---------- Mapa de produção ---------- */

  /**
   * Agrupa as tarefas do mapa. Cada tarefa: { ordemId, produto, processo, setor, janela, ... }.
   * horario = janela de demanda; processo = processo da etapa (modelo "por etapa"); setor = local
   * da etapa; produto = a ordem inteira, de cima a baixo (modelo "por produto") [35:05].
   */
  function agrupar(tarefas, visao) {
    // [título, ordem]; ordem null = grupo "sem …", que vai para o fim.
    const chave = {
      horario: (t) => [t.janela || 'Sem horário', t.janela || null],
      processo: (t) => [nomeDe(PROCESSOS, t.processo) || 'Sem processo', t.processo ? String(PROCESSOS.findIndex((p) => p[0] === t.processo)).padStart(2, '0') : null],
      setor: (t) => [t.setor || 'Sem local', t.setor || null],
      turno: (t) => { const x = turnoDe(t.janelaDe); return [x || 'Sem horário', x === 'Manhã' ? '1' : x === 'Tarde' ? '2' : x === 'Fora do turno' ? '3' : null]; },
      cargo: (t) => [t.cargo || 'Sem cargo definido', t.cargo || null],
      produto: (t) => [t.produto + ' · ' + t.quantidadeTexto, (t.janela || '') + t.ordemId],
    }[visao] || ((t) => [t.janela || '', t.janela || '']);
    const grupos = new Map();
    for (const t of tarefas) {
      const [titulo, ordem] = chave(t);
      if (!grupos.has(titulo)) grupos.set(titulo, { titulo, ordem, tarefas: [] });
      grupos.get(titulo).tarefas.push(t);
    }
    return [...grupos.values()].sort((a, b) => (a.ordem == null) - (b.ordem == null) || String(a.ordem).localeCompare(String(b.ordem), 'pt-BR'));
  }

  /** Situação da ordem a partir das etapas. */
  function situacaoOrdem(o) {
    if (o.status === 'cancelada') return 'cancelada';
    const e = o.etapas || [];
    if (e.length && e.every((x) => x.fim)) return 'pronta';
    if (e.some((x) => x.inicio)) return 'em_producao';
    return 'aguardando';
  }
  const SITUACOES_ORDEM = { aguardando: ['Aguardando', 'neutro'], em_producao: ['Em produção', 'info'], pronta: ['Pronta', 'positivo'], cancelada: ['Cancelada', 'negativo'] };

  /**
   * Relatório por produto no período (pela data de entrega): pedido, produzido (ordens prontas), abastecido
   * (real), sobra e descarte. Pedidos cancelados não entram.
   */
  /**
   * Estimativa nutricional da ficha por 100 g do produto pronto (P-31; Zé 30/11/2026: só consulta, não é rótulo oficial).
   * Soma, linha a linha, os valores da TACO (por 100 g) de cada ingrediente pelo peso dele na ficha e divide pelo peso do
   * produto pronto (rendimento líquido em kg; sem ele, a soma dos ingredientes). pesoG(linha): gramas da linha ou null;
   * valoresDe(produtoId): os valores da TACO do ingrediente ligado ao produto, ou null. O que não dá para contar vai para faltas.
   */
  function nutricaoDaFicha(ficha, { pesoG, valoresDe, nomeDe }) {
    const soma = {};
    const faltas = [];
    let totalG = 0;
    for (const e of (ficha && ficha.etapas) || []) {
      for (const x of e.ingredientes || []) {
        if (!x.produtoId || !(x.quantidade > 0)) continue;
        const g = pesoG(x);
        const v = valoresDe(x.produtoId);
        const nome = nomeDe(x.produtoId);
        if (g == null) { faltas.push('peso de ' + nome); continue; }
        totalG += g;
        if (!v) { faltas.push(nome + ' sem ingrediente da TACO'); continue; }
        for (const [k, val] of Object.entries(v)) if (typeof val === 'number') soma[k] = (soma[k] || 0) + (val * g) / 100;
      }
    }
    const liquidoG = ficha && ficha.rendimentoLiquido > 0 ? ficha.rendimentoLiquido * 1000 : totalG;
    if (!(liquidoG > 0) || !Object.keys(soma).length) return { por100g: null, faltas, totalG: arred(totalG) };
    const por100g = Object.fromEntries(Object.entries(soma).map(([k, v]) => [k, arred((v * 100) / liquidoG, 1)]));
    return { por100g, faltas, totalG: arred(totalG) };
  }

  function relatorio(pedidos, ordens, de, ate) {
    const dentro = (dia) => (!de || dia >= de) && (!ate || dia <= ate);
    const r = new Map();
    const linha = (id) => { if (!r.has(id)) r.set(id, { produtoId: id, pedido: 0, produzido: 0, real: 0, sobra: 0, descarte: 0 }); return r.get(id); };
    pedidos.filter((p) => p.status !== 'cancelado' && p.status !== 'rascunho' && dentro(p.dataEntrega)).forEach((p) => p.itens.forEach((i) => {
      const l = linha(i.produtoId);
      l.pedido += i.quantidade || 0;
      l.real += i.recebido ?? i.real ?? 0;
      l.sobra += i.sobra || 0;
      l.descarte += i.descarte || 0;
    }));
    ordens.filter((o) => o.status !== 'cancelada' && situacaoOrdem(o) === 'pronta' && dentro(o.dataEntrega)).forEach((o) => { linha(o.produtoId).produzido += o.quantidade; });
    return [...r.values()].map((l) => ({ ...l, pedido: arred(l.pedido), produzido: arred(l.produzido), real: arred(l.real), sobra: arred(l.sobra), descarte: arred(l.descarte), desperdicio: l.real > 0 ? arred(l.descarte / l.real, 4) : 0 }));
  }

  /** Fechamento da folha: real, sobra e descarte não podem passar do que existe. */
  function validarFechamento(itens) {
    for (const i of itens) {
      for (const k of ['real', 'sobra', 'descarte']) if (i[k] != null && !(i[k] >= 0)) return 'Os valores não podem ser negativos.';
      if ((i.sobra || 0) + (i.descarte || 0) > (i.real || 0) + EPS) return 'Sobra + descarte não podem passar do que foi produzido (' + i.nome + ').';
    }
    return '';
  }

  const minutos = (m) => {
    const t = Math.round(Number(m) || 0);
    if (t < 60) return t + ' min';
    return Math.floor(t / 60) + ' h' + (t % 60 ? ' ' + String(t % 60).padStart(2, '0') + ' min' : '');
  };
  const pct = (f) => Math.round((Number(f) || 0) * 100) + '%';

  return {
    PROCESSOS, PARTES, NIVEIS, CATEGORIAS, ENERGIAS, UNIDADE_CONSUMO, EXATIDOES, ACOMPANHAMENTOS, CONFERENCIAS, VISOES,
    SITUACOES_PEDIDO, SITUACOES_ORDEM, nomeDe, arred,
    AVISO_MANUTENCAO_DIAS, proximaData, situacaoManutencao,
    fornada, meia, passo, validarFormato, ehMultiplo, utensilios, multiplos, resumoFormato, validarQuantidade, validarConfigProduto,
    tempoEfetivo, naFaixa, emKg, ingredientesPara, lotes, planoDaFicha, perda, validarFicha,
    converter, aProduzir, sugestaoReposicao, turnoDe,
    centavos, custoMinuto, custoDoPlano, valorSugerido,
    agrupar, situacaoOrdem, relatorio, validarFechamento, minutos, pct, nutricaoDaFicha, capacidadeDoBem,
    massaDaBase, capacidadeDoPrincipal, avisosDaFicha,
    modeloDaUnidade, tratamentoEntre, nomeTratamento, cozinhaAtende, motorDeCiclo, textoGrupoMassa, cronograma, horaDosMinutos, minutosDaHora,
    MODELOS_LOCAL, TRATAMENTOS_VINCULO, REGRAS_VINCULO_PADRAO, regrasVinculo, validarLocalProducao, unidadesAtendidas,
  };
});
