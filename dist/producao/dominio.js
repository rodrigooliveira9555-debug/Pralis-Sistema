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
  // Processo da etapa: desde 10/12/2026 vem do catálogo único da empresa (tabela tipos_processo, lido do resumo do Patrimônio por
  // CicluzProducaoDados.processos). Os 9 grupos fixos que moravam aqui saíram; a etapa antiga é lida pelo par em
  // patrimonio-dominio.js › PROCESSOS_ANTIGOS / processoDaEtapa (Ficha do Produto — Estrutura e Processos, A1).
  const PARTES = [['massa', 'Massa'], ['recheio', 'Recheio'], ['cobertura', 'Cobertura'], ['ingrediente', 'Ingrediente']];
  // Níveis profissionais: fonte única em servidor/shared/src/producao/quem-executa.ts (no site, CicluzFichaTecnica.NOMES_NIVEL). Desde o
  // Bloco E2 (13/12/2026) a etapa guarda só o nível mínimo; quem faz são os cargos ligados ao produto com nível ≥ ele.
  // Regras do patrimônio (cópia gerada de servidor/shared/src/patrimonio-dominio.ts), carregadas antes deste arquivo.
  const PAT = (typeof module === 'object' && module.exports ? require('./patrimonio-dominio.js') : (typeof self !== 'undefined' ? self : this).CicluzPatrimonioDominio);
  // Todas as categorias do bem (as cinco do cadastro, as 4 decididas pelo Rodrigo [06:50] e as antigas do patrimônio completo).
  const CATEGORIAS = PAT.CATEGORIAS_TODAS;
  const ENERGIAS = [['nenhuma', 'Não consome'], ['eletrica', 'Energia elétrica'], ['gas', 'Gás'], ['solar', 'Energia solar']];
  const UNIDADE_CONSUMO = { eletrica: 'kWh por hora', gas: 'kg de gás por hora' };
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

  // Próxima data (última + N meses) e o aviso de manutenção: regras do patrimônio, escritas uma vez em servidor/shared/src/patrimonio-dominio.ts
  // (cópia gerada producao/patrimonio-dominio.js). Ficam aqui com o mesmo nome para quem já as chama por CicluzProducaoDominio.
  const AVISO_MANUTENCAO_DIAS = PAT.AVISO_MANUTENCAO_DIAS;
  const proximaData = PAT.proximaData;
  const situacaoManutencao = PAT.situacaoManutencao;

  /* ---------- Regra de pedido da Ficha do Produto (passo 5, 02/12/2026) ----------
   * Quem diz como o produto é pedido é a Ficha do Produto (servidor; resumo em producao/fichas-api.js): mínimo, múltiplos, máximo,
   * utensílio padrão e quanto cabe nele. As regras puras da Ficha (conferir a quantidade, arredondar, ciclos, motivo sem pedido) são
   * escritas uma vez, em servidor/shared/src/ficha-regras.ts, e geradas para cá (producao/ficha-regras.js). */
  const fichaRegras = () => (typeof module === 'object' && module.exports ? require('./ficha-regras.js') : self.CicluzFichaRegras);

  /** Quantos cabem num utensílio (formato { colunas, linhas }: o da regra tem colunas = quanto cabe e linhas = 1). */
  const fornada = (f) => (f && f.colunas > 0 && f.linhas > 0 ? f.colunas * f.linhas : 0);
  /**
   * O "formato" que o motor e o plano usam, tirado da regra da Ficha: o utensílio padrão e quanto cabe nele. Sem utensílio padrão ou sem
   * a quantidade, null (o produto não é pedido por utensílio).
   */
  const formatoDaRegra = (r) => (r && r.utensilioPadraoId && r.porUtensilio > 0 ? { utensilioId: r.utensilioPadraoId, colunas: r.porUtensilio, linhas: 1, aceitaMeia: false } : null);
  /** Quantos utensílios a quantidade ocupa (ex.: 54 un em utensílio de 36 = 1,5). */
  const utensilios = (qtd, f) => (fornada(f) ? arred(qtd / fornada(f), 2) : 0);
  /** Mensagem se a quantidade não respeita a regra da Ficha (mínimo, múltiplos, máximo); '' = em ordem. Sem regra, só pede > 0. */
  function validarQuantidade(qtd, regra) {
    if (!(qtd > 0)) return 'Informe uma quantidade maior que zero.';
    return regra ? fichaRegras().conferirQuantidade(qtd, regra) : '';
  }
  /** Mensagem de por que o produto não pode ser pedido à produção ('' = pode): sem a Etapa 1 ou com a ficha pendente (RN02). */
  const motivoSemPedido = (nome, regra) => fichaRegras().motivoSemPedido(nome, regra || null);
  /** O produto trabalha com estoque? Produto base sempre (P-72 resposta 1); o final, quando o modelo de pedido da Ficha é "estoque". */
  const comEstoqueDaRegra = (r) => Boolean(r && (r.papel === 'base' || r.modelo === 'estoque'));
  /** P-76 (call de 04/12): como a loja pede. No "pede ao estoque", de N em N ao estoque (vazio = de 1 em 1); nos outros, pela Ficha. */
  const regraDaLoja = (r) => (r ? fichaRegras().regraDaLoja(r) : r);
  /**
   * P-76 (resposta 9): como sai a reposição do "pede ao estoque" abaixo do mínimo. 'automatica': a ordem sai sozinha; 'aval'
   * (semiautomático): a sugestão espera o aval do responsável do setor; '' (manual): sem sugestão. Sem o modo escolhido, 'aval' (como era).
   */
  const reposicaoDoModo = (r) => (r && r.modoEstoque === 'manual' ? '' : r && r.modoEstoque === 'automatico' ? 'automatica' : 'aval');
  /**
   * Janela de demanda sugerida no pedido extra e na reposição (também na automática): começa daqui a 1 hora e dura horas, sempre
   * dentro do dia (à noite ela antes passava da meia-noite e o "até" ficava igual ao "de", e o pedido não salvava).
   */
  function janelaSugerida(agora, horas) {
    const inicio = Math.min(agora.getHours() + 1, 22);
    const fim = Math.min(inicio + horas, 23);
    const hh = (h) => String(h).padStart(2, '0') + ':00';
    return { de: hh(inicio), ate: hh(fim) };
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
        // C15 (Bloco C): a capacidade gravada na etapa (deste produto) vale antes do ciclo do equipamento.
        // P-97, entrega 4: o tempo independente do pedido conta uma vez (porCiclo false).
        const n = r.porCiclo === false ? 1 : lotes(r.capacidade || capacidadeDoBem(bem, ctx), { kg, quantidade: qtd });
        const tempo = arred((Number(r.tempoMin) || 0) * n, 2);
        return { ...r, bem, lotes: n, tempo, tempoEquipe: tempoEfetivo(tempo, r.acompanhamento) };
      });
      // P-97, entrega 4: o recurso "junto" roda com o anterior: a etapa conta o maior de cada grupo e soma os grupos (a equipe soma tudo).
      let grupo = 0;
      const tempo = arred(recursos.reduce((s, r, i) => {
        if (i > 0 && r.junto) { grupo = Math.max(grupo, r.tempo); return s; }
        const total = s + grupo;
        grupo = r.tempo;
        return total;
      }, 0) + grupo, 2);
      const tempoEquipe = arred(recursos.reduce((s, r) => s + r.tempoEquipe, 0), 2);
      return { ...e, numero: i + 1, ingredientes, kg, recursos, tempo, tempoEquipe, lotes: recursos.reduce((m, r) => Math.max(m, r.lotes), 1) };
    });
    return {
      etapas,
      tempo: arred(etapas.reduce((s, e) => s + e.tempo, 0), 2),
      tempoEquipe: arred(etapas.reduce((s, e) => s + e.tempoEquipe, 0), 2),
    };
  }

  /* ---------- Pedido entre unidades (P-71 F4, 01/12/2026) ----------
   * O produto tem o modelo padrão (com ou sem estoque; conferência) e pode ter um modelo próprio por unidade (porUnidade[empresaId]).
   * O pedido diz qual unidade pede; a cozinha é o local de produção do produto e precisa atender essa unidade. A regra entre a cozinha
   * e a unidade sai do vínculo (regra adotada em 01/12/2026: vale o vínculo da parte que não é a matriz; se as duas forem a mesma
   * unidade, não há tratamento entre partes). O "com estoque" vem só da Ficha (comEstoqueDaRegra): desde a P-76 (07/12/2026) vale o
   * modelo de pedido da Ficha para todas as unidades, e o "pede do estoque?" por unidade (porUnidade[x].comEstoque, ainda guardado) não é
   * mais lido. Por unidade muda só a conferência no recebimento. */
  function modeloDaUnidade(c, unidadeId, comEstoquePadrao) {
    const u = (c && c.porUnidade && unidadeId && c.porUnidade[unidadeId]) || {};
    const propria = CONFERENCIAS.some(([k]) => k === u.conferencia);
    return {
      comEstoque: Boolean(comEstoquePadrao),
      conferencia: propria ? u.conferencia : (c && c.conferencia) || 'nenhuma',
      proprio: propria,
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

  /* ---------- Motor de ciclo (P-71 F5, 01/12/2026; revisto em 02/12/2026) ----------
   * Para os itens a produzir de um pedido: agrupa pela massa base; converte cada produto em massa (quantidade × peso) e em utensílios;
   * soma por massa e confere com a masseira (mín./máx.; acima do máximo, várias batidas) e diz quantos ciclos o pedido ocupa no
   * equipamento da Ficha (somando os produtos que dividem o mesmo equipamento). TUDO É INFORMAÇÃO: pela resposta 3 do Rodrigo à P-72,
   * o motor não sugere completar a fornada e não trava abaixo do mínimo (saíram as sugestões, o "Usar" e o "estou ciente"). A
   * masseira é procurada na ficha da massa base e, se não houver, na ficha do próprio produto.
   * ctx: { ficha(produtoId), regra(produtoId), bem(id), bens, nome(produtoId) }. */
  function masseiraDe(fichas, bem, processos = []) {
    const PD = patrimonioDominio();
    // Primeiro os equipamentos das etapas de misturar (a masseira); só depois qualquer ciclo em peso (um forno antigo com "capacidade em kg" não passa na frente).
    // Misturar = o processo do catálogo que faz par com o grupo antigo "misturar" (a etapa pode ter o id do catálogo ou a chave de antes).
    const misturar = PAT.processoDaEtapa('misturar', processos);
    const ehMisturar = (e) => PAT.processoDaEtapa(e.processo, processos) === misturar;
    const ordenados = (f) => [...(f.etapas || []).filter(ehMisturar), ...(f.etapas || []).filter((e) => !ehMisturar(e))].flatMap((e) => e.recursos || []);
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
  function motorDeCiclo(itens, { ficha = () => null, regra = () => null, bem = () => null, nome = (id) => id, processos = [] } = {}) {
    const grupos = new Map();
    const equipamentos = new Map();
    const FR = fichaRegras();
    for (const i of itens || []) {
      if (!(i.quantidade > 0)) continue;
      const r = regra(i.produtoId);
      // Ciclos no equipamento da Ficha (RN06/RN07): quantidade ÷ (quanto cabe no utensílio × utensílios por ciclo). Produtos com o mesmo
      // equipamento somam (ex.: pão de sal e bisnaga na mesma fornada). Só informação.
      const ciclos = r && r.equipamentoId ? FR.ciclosDoPedido(i.quantidade, r.porUtensilio, r.utensiliosPorCiclo) : null;
      if (ciclos != null) {
        const e = equipamentos.get(r.equipamentoId) || { equipamentoId: r.equipamentoId, equipamento: (bem(r.equipamentoId) || {}).nome || 'Equipamento', ciclos: 0, produtos: [] };
        e.ciclos += ciclos;
        e.produtos.push(i.produtoId);
        equipamentos.set(r.equipamentoId, e);
      }
      const f = ficha(i.produtoId);
      if (!f) continue;
      const formato = formatoDaRegra(r);
      const chave = f.massaBaseId || i.produtoId;
      const g = grupos.get(chave) || { chave, massaBaseId: f.massaBaseId || '', nome: f.massaBaseId ? nome(f.massaBaseId) : nome(i.produtoId), kg: 0, kgConhecido: true, produtos: [], masseira: null };
      const kg = f.pesoUnitarioG > 0 ? arred((i.quantidade * f.pesoUnitarioG) / 1000, 3) : null;
      if (kg == null) g.kgConhecido = false; else g.kg += kg;
      if (!g.masseira) g.masseira = masseiraDe([f.massaBaseId ? ficha(f.massaBaseId) : null, f], bem, processos);
      g.produtos.push({ produtoId: i.produtoId, quantidade: i.quantidade, kg, utensilios: formato ? utensilios(i.quantidade, formato) : null });
      grupos.set(chave, g);
    }
    const lista = [...grupos.values()].map((g) => {
      const kg = arred(g.kg, 3); const m = g.masseira;
      const batidas = m && m.maximo > 0 && g.kgConhecido && kg > 0 ? Math.max(1, Math.ceil(kg / m.maximo - 1e-9)) : null;
      const kgPorBatida = batidas ? arred(kg / batidas, 3) : null;
      // O mínimo vale para cada batida (41 kg numa masseira de 30 a 40 = 2 batidas de 20,5 kg, abaixo do mínimo). Só informa: não trava.
      return { ...g, kg, batidas, kgPorBatida, abaixoDoMinimo: Boolean(m && m.minimo != null && g.kgConhecido && (kgPorBatida != null ? kgPorBatida : kg) < m.minimo) };
    });
    return { grupos: lista, ciclos: [...equipamentos.values()].map((e) => ({ ...e, ciclos: arred(e.ciclos, 3) })) };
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
   * Pessoas (pendência (h) da P-71, 01/12/2026): com a equipe cadastrada ({ 'NOME DO CARGO': quantas pessoas }), cada linha da etapa com
   * acompanhamento ocupa uma pessoa de um dos cargos que podem fazê-la (Bloco E2, abaixo) enquanto a etapa dura; sem pessoa livre, a etapa espera.
   * Cargo fora da equipe cadastrada (ou equipe vazia) não limita, como antes.
   */
  const chaveCargo = (s) => String(s || '').trim().toLocaleUpperCase('pt-BR');
  /*
   * Bloco E2 (Ficha do Produto, 13/12/2026): a etapa não tem mais cargo fixo; quem pode fazer = os cargos ligados ao produto com nível ≥ o
   * mínimo da etapa (cargosAptos, de CicluzFichaTecnica.fichaParaMotor). A ordem gravada antes guarda o cargo e o alternativo dela e continua
   * sendo lida assim (dado salvo, não um segundo caminho: ordem nova só tem cargosAptos).
   */
  const cargosDoRecurso = (r) => (Array.isArray(r.cargosAptos)
    ? r.cargosAptos.map((c) => c.cargoNome)
    : [r.cargoNome, ...((r.cargosAlternativos || []).map((x) => x.cargoNome))]).filter(Boolean);
  function cronograma(ordens, { inicioMin = 0, equipe = {} } = {}) {
    const livre = new Map(); const linhas = []; let fim = inicioMin;
    const pessoas = new Map(Object.entries(equipe || {}).filter(([, n]) => Number(n) > 0).map(([k, n]) => [chaveCargo(k), Array.from({ length: Math.floor(Number(n)) }, () => inicioMin)]));
    const vagas = (r) => cargosDoRecurso(r).map(chaveCargo).filter((k) => pessoas.has(k));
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
        // Para cada linha com cargo controlado, a pessoa (de um dos cargos que podem fazer) que fica livre primeiro.
        const escolhas = (e.recursos || []).filter((r) => Number(r.acompanhamento ?? 1) > 0 && vagas(r).length).map((r) => {
          let melhor = null;
          vagas(r).forEach((k) => pessoas.get(k).forEach((livreEm, i) => { if (!melhor || livreEm < melhor.livreEm) melhor = { k, i, livreEm }; }));
          return melhor;
        });
        escolhas.forEach((x) => { ini = Math.max(ini, x.livreEm); });
        const fimEtapa = ini + (Number(e.tempo) || 0);
        equip.forEach((id) => livre.set(id, fimEtapa));
        escolhas.forEach((x) => { pessoas.get(x.k)[x.i] = fimEtapa; });
        linhas.push({ ordemId: o.id, numero: o.numero, produtoId: o.produtoId, janelaDe: o.janelaDe || '', etapa: e.numero, processo: e.processo, inicioMin: ini, fimMin: fimEtapa, equipamentos: equip, cargos: [...new Set((e.recursos || []).flatMap(cargosDoRecurso).filter(Boolean))] });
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

  /**
   * Produto com estoque: o pedido sai do que está livre; o que faltar vira produção, arredondada pela regra da Ficha (sobe ao mínimo e
   * ao próximo múltiplo, sem passar do máximo: arredondarAoPedido).
   */
  function aProduzir(qtd, livre, regra) {
    const doEstoque = arred(Math.max(0, Math.min(qtd, livre || 0)));
    const falta = arred(qtd - doEstoque);
    const produzir = falta > 0 ? arred(fichaRegras().arredondarAoPedido(falta, regra || null)) : 0;
    return { doEstoque, produzir };
  }

  /**
   * Reposição sugerida quando o estoque livre fica abaixo do mínimo: completa até o máximo (ou o mínimo), arredondada pela regra da Ficha
   * (mínimo, múltiplos e o máximo do pedido). estoque = { estoqueMin, estoqueMax } do produto no Compras (fonte única, P-71).
   */
  function sugestaoReposicao(livre, regra, estoque) {
    const min = estoque && estoque.estoqueMin != null && estoque.estoqueMin !== '' ? Number(estoque.estoqueMin) : null;
    const max = estoque && estoque.estoqueMax != null && estoque.estoqueMax !== '' ? Number(estoque.estoqueMax) : null;
    if (!regra || min == null || !(min > 0) || livre >= min) return 0;
    const alvo = max != null && max > 0 ? max : min;
    const q = fichaRegras().arredondarAoPedido(alvo - livre, regra);
    return q > 0 ? arred(q) : 0;
  }

  /* ---------- Mapa de produção ---------- */

  /**
   * Agrupa as tarefas do mapa. Cada tarefa: { ordemId, produto, processo, setor, janela, ... }.
   * horario = janela de demanda; processo = processo da etapa (modelo "por etapa"); setor = local
   * da etapa; produto = a ordem inteira, de cima a baixo (modelo "por produto") [35:05].
   */
  // processos: o catálogo da empresa ({ id, nome, ativo }); "Por processo" segue a ordem da produção (PAT.ordenarProcessos).
  function agrupar(tarefas, visao, processos = []) {
    const catalogo = PAT.ordenarProcessos(processos);
    const posicao = (id) => { const i = catalogo.findIndex((p) => p.id === id); const j = i >= 0 ? i : PAT.PROCESSOS_INICIAIS.findIndex(([k]) => k === id); return String(j >= 0 ? j : 999).padStart(3, '0'); };
    // [título, ordem]; ordem null = grupo "sem …", que vai para o fim.
    const chave = {
      horario: (t) => [t.janela || 'Sem horário', t.janela || null],
      processo: (t) => (t.processo ? [PAT.nomeDoProcesso(t.processo, processos), posicao(PAT.processoDaEtapa(t.processo, processos))] : ['Sem processo', null]),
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
    PARTES, CATEGORIAS, ENERGIAS, UNIDADE_CONSUMO, CONFERENCIAS, VISOES,
    SITUACOES_PEDIDO, SITUACOES_ORDEM, nomeDe, arred,
    AVISO_MANUTENCAO_DIAS, proximaData, situacaoManutencao,
    fichaRegras, fornada, formatoDaRegra, utensilios, validarQuantidade, motivoSemPedido, comEstoqueDaRegra, regraDaLoja, reposicaoDoModo, janelaSugerida,
    tempoEfetivo, naFaixa, emKg, ingredientesPara, lotes, planoDaFicha,
    converter, aProduzir, sugestaoReposicao, turnoDe,
    agrupar, situacaoOrdem, relatorio, validarFechamento, minutos, pct, capacidadeDoBem,
    modeloDaUnidade, tratamentoEntre, nomeTratamento, cozinhaAtende, motorDeCiclo, textoGrupoMassa, cronograma, horaDosMinutos, minutosDaHora,
    MODELOS_LOCAL, TRATAMENTOS_VINCULO, REGRAS_VINCULO_PADRAO, regrasVinculo, validarLocalProducao, unidadesAtendidas,
  };
});
