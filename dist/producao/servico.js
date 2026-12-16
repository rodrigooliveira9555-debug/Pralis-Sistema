/*
 * Produção: operações. Cada uma valida, grava numa transação e devolve { ok, ... } ou { erro }.
 *
 * Fluxo (só TNP): agendamento → (na data) pedido "para fazer" → a loja põe as quantidades e envia →
 * uma ordem de produção por produto, com a ficha padrão → etapas iniciadas e concluídas no mapa →
 * pedido pronto → abastecimento (com ou sem conferência) → fechamento: real, sobra e descarte.
 *
 * Estoque (decisões do Zé, 05/11/2026): usa o saldo do produto no Compras. Produto com estoque: o pedido
 * sai do estoque livre e só o que falta vira ordem; a ordem pronta entra no saldo; o abastecimento sai dele.
 * Toda ordem pronta baixa os ingredientes da ficha. Abaixo do mínimo, a reposição segue o modo da Ficha (P-76): automático (a ordem sai
 * sozinha), semiautomático (sugestão que espera o aval) ou manual (sem sugestão).
 */
(function () {
  'use strict';
  const D = window.CicluzProducaoDominio;
  const S = window.CicluzProducaoDados;
  const CD = () => window.CicluzComprasDominio;
  const P = S.producao;
  const B = S.patrimonio;
  const erro = (m) => ({ erro: m });
  const NAO_SALVOU = 'Não foi possível salvar neste navegador.';
  // Patrimônio no servidor: sem conexão o armazém recusa e diz por quê (producao/patrimonio-api.js).
  const naoSalvouBem = () => erro(B.motivoFalha || NAO_SALVOU);
  // Pedidos de produção no servidor (P-97, entrega 6): sem conexão ou sem permissão, o armazém recusa e diz por quê (producao/pedidos-api.js).
  const naoSalvou = () => erro(P.motivoFalha || NAO_SALVOU);
  const PD = () => window.CicluzPatrimonioDominio;
  const proximoNumero = (lista) => lista.reduce((m, x) => Math.max(m, x.numero || 0), 0) + 1;
  const texto = (v) => String(v == null ? '' : v).trim();
  const num = (v) => (v === '' || v == null || Number.isNaN(Number(v)) ? null : Number(v));

  /* =================== Patrimônio =================== */

  /* As regras de gravar o bem (preparar, conferir, nome da máquina único) moram em servidor/shared/src/patrimonio-dominio.ts, as mesmas que o
   * servidor confere; aqui chegam pela cópia gerada (window.CicluzPatrimonioDominio). */
  /** opcoes.categoriaObrigatoria === false: Cadastro Simples (a categoria é opcional; se vier preenchida, tem de ser válida). */
  function validarBem(b, opcoes = {}) {
    const regras = window.CicluzFieldRules;
    return PD().validarBem(b, { bens: B.dados.bens, cnpjValid: regras ? regras.cnpjValid : undefined, hoje: S.hojeIso(), categoriaObrigatoria: opcoes.categoriaObrigatoria, dadosObrigatorios: opcoes.dadosObrigatorios });
  }
  const prepararBem = (entrada) => PD().prepararBem(entrada, S.novoId);
  function salvarBem(entrada, opcoes) {
    const b = prepararBem(entrada);
    const msg = validarBem(b, opcoes);
    if (msg) return erro(msg);
    let id = b.id;
    const ok = B.transacao((d) => {
      if (id) {
        const antes = d.bens.find((x) => x.id === id);
        // Histórico de alterações do próprio cadastro (o que mudou e quando); só guarda o que existe, sem inventar.
        const campos = PD().mudancas(antes, b);
        const historico = [...(antes.historico || []), ...(campos.length ? [{ em: S.agoraIso(), campos }] : [])].slice(-100);
        Object.assign(antes, b, { historico, atualizadoEm: S.agoraIso() });
      }
      else { id = S.novoId('bem'); d.bens.push({ ativo: true, ...b, id, criadoEm: S.agoraIso() }); }
    });
    return ok ? { ok: true, id } : naoSalvouBem();
  }
  /**
   * UT.03 (documento da Ficha do Produto): o utensílio escolhe em quais equipamentos entra. Grava no MESMO vínculo do PT.04 (utensiliosIds do
   * equipamento): põe o utensílio nos marcados e tira dos desmarcados. Cada equipamento que mudou vai ao servidor pela fila do Patrimônio.
   */
  function ligarUtensilioAosEquipamentos(utensilioId, equipamentoIds) {
    const querem = new Set(equipamentoIds || []);
    const ok = B.transacao((d) => {
      for (const e of d.bens) {
        if (e.id === utensilioId) continue;
        const lista = Array.isArray(e.utensiliosIds) ? e.utensiliosIds : [];
        const tem = lista.includes(utensilioId);
        if (querem.has(e.id) && !tem) Object.assign(e, { utensiliosIds: [...lista, utensilioId], atualizadoEm: S.agoraIso() });
        else if (!querem.has(e.id) && tem) Object.assign(e, { utensiliosIds: lista.filter((x) => x !== utensilioId), atualizadoEm: S.agoraIso() });
      }
    });
    return ok ? { ok: true } : naoSalvouBem();
  }
  /* ---------- Nome da máquina (P-64 E2, 29/11/2026, Rodrigo) ----------
   * O nome configurado no computador (ex.: TNP-PC-CXPDV-1), o mesmo que o histórico de vendas traz em cada venda. Mora SÓ no bem; o subgrupo de
   * VND - Grupos de Vendas guarda o id do bem (patrimonioId) e edita este mesmo campo — a "ponte": mudar lá ou aqui muda o mesmo dado.
   * Dois bens não podem ter o mesmo nome de máquina (maiúscula, minúscula e espaços não contam): a venda não saberia de qual equipamento é. */
  const maquinaRepetida = (id, nome) => PD().maquinaRepetida(B.dados.bens, id, nome);
  const nomeDaMaquina = (id) => { const b = id && B.dados.bens.find((x) => x.id === id); return b ? texto(b.nomeMaquina) : ''; };
  /** Bens para escolher como equipamento: os que não foram baixados nem inativados, mais o já escolhido. */
  const bensParaEquipamento = (atualId) => B.dados.bens.filter((b) => b.id === atualId || (b.ativo !== false && !['baixado', 'inativo'].includes(b.situacaoPatrimonial))).map((b) => ({ id: b.id, nome: texto(b.nome), nomeMaquina: texto(b.nomeMaquina), tipo: b.tipoId ? nomeDoTipo(b.tipoId) : '', ativo: b.ativo !== false && !['baixado', 'inativo'].includes(b.situacaoPatrimonial) }));
  /** Grava só o nome da máquina do bem (a ponte do subgrupo); entra no histórico do bem. Devolve { ok } ou { ok: false, erro }. */
  function definirNomeMaquina(id, nome) {
    const b = B.dados.bens.find((x) => x.id === id); if (!b) return erro('Bem não encontrado no Patrimônio.');
    const novo = texto(nome).replace(/\s+/g, ' ');
    const dom = PD(); if (!novo && dom && b.subgrupoRetId === dom.SUBGRUPO_INFORMATICA) return erro('O nome da máquina é obrigatório para bem de Informática.');
    if (novo === texto(b.nomeMaquina)) return { ok: true };
    const msg = maquinaRepetida(id, novo); if (msg) return erro(msg);
    const ok = B.transacao((d) => { const x = d.bens.find((y) => y.id === id); x.nomeMaquina = novo; x.historico = [...(x.historico || []), { em: S.agoraIso(), campos: ['nomeMaquina'] }].slice(-100); x.atualizadoEm = S.agoraIso(); });
    return ok ? { ok: true } : naoSalvouBem();
  }
  /* ---------- Tipo do bem (RET - Tipos de Patrimônio) ----------
   * Notebook, Masseira, Freezer… O bem guarda só o id do tipo (vínculo por id). Desde a entrega 3 da migração (09/12/2026) os tipos moram
   * no servidor (tabela patrimonio_tipos, tela /novo/tipos-patrimonio); aqui só se lê, pela porta producao/patrimonio-tipos-api.js. Sem
   * cópia no aparelho, vale a lista antiga do documento (cicluz-patrimonio-v1 › tipos), que o servidor copiou com as mesmas sementes.
   * Cada tipo pertence a um grupo = subgrupo de RET › INVESTIMENTO (P-65, 29/11/2026, Rodrigo). */
  const listaDeTipos = () => {
    const api = window.CicluzPatrimonioTiposApi;
    const doServidor = api ? api.guardados() : null;
    return doServidor || B.dados.tipos;
  };
  const nomeSistema = (t) => (typeof formatSystemName === 'function' ? formatSystemName(t) : t);
  /** Subgrupos de RET › INVESTIMENTO ({ id, nome, ativo, usaPatrimonio }), lidos do cadastro de grupos financeiros. */
  const gruposInvestimento = () => {
    const CD = typeof window !== 'undefined' ? window.CicluzComprasDados : null;
    const inv = CD && CD.gruposPatrimonio ? CD.gruposPatrimonio()[0] : null;
    return inv ? inv.subgrupos.map((g) => ({ ...g, nome: nomeSistema(g.nome), ativo: inv.ativo && g.ativo })).sort((a, c) => a.nome.localeCompare(c.nome, 'pt-BR')) : [];
  };
  // gruposDoBem, grupoDoTipo e tiposDoBem (as listas do formulário do bem no site) saíram na parte 6 da migração (09/12/2026): o formulário
  // é a tela nova (servidor/telas/src/paginas/patrimonio/BlocoDados.tsx), com a mesma regra.
  const nomeDoGrupo = (id) => { const g = id && gruposInvestimento().find((x) => x.id === id); return g ? g.nome : ''; };
  const nomeDoTipo = (id) => { const x = listaDeTipos().find((y) => y.id === id); return x ? x.nome : ''; };
  /** Onde o bem é usado nas fichas técnicas, para não apagar algo referenciado (o utensílio da Ficha do Produto o servidor confere). */
  function usosDoBem(id) {
    const usos = [];
    S.fichas().forEach((f) => { if (f.etapas.some((e) => (e.recursos || []).some((r) => r.patrimonioId === id))) usos.push('ficha ' + f.nome + ' (' + S.nomeProduto(f.produtoId) + ')'); });
    return usos;
  }
  function excluirBem(id) {
    const usos = usosDoBem(id);
    if (usos.length) return erro('Este bem é usado em: ' + usos.slice(0, 3).join(', ') + (usos.length > 3 ? '…' : '') + '. Inative-o em vez de excluir.');
    return B.transacao((d) => { d.bens = d.bens.filter((x) => x.id !== id); }) ? { ok: true } : naoSalvouBem();
  }
  function alternarBem(id) {
    return B.transacao((d) => { const x = d.bens.find((b) => b.id === id); x.ativo = x.ativo === false; if (x.situacaoPatrimonial) x.situacaoPatrimonial = x.ativo ? 'ativo' : 'inativo'; }) ? { ok: true } : naoSalvouBem();
  }

  /* =================== Produção do produto (configuração extra) ===================
   * MER - Produção do Produto (cozinha, local do estoque, conferência e por unidade) é gravada pela tela nova (/novo/producao-produto)
   * no servidor (PUT /api/fichas/item/:id/producao) e lida aqui por S.config (resumo da Ficha). Não há mais gravação pelo documento. */

  /* ---------- Estoque em cascata (Bloco D, 0073): a base em níveis encadeados (congelado → resfriado) ----------
   * Regras em servidor/shared/src/estoque-cascata-regras.ts (cópia gerada producao/estoque-cascata-regras.js); níveis e saldo dos níveis de
   * cima pela porta producao/estoque-cascata-api.js. O último nível é o estoque de sempre (o saldo do Compras). A base com cascata trabalha
   * com estoque: o nível 1 abaixo do mínimo pede a ordem de produção (reposição, no modo da Ficha) e a massa não sai mais junto do pedido. */
  const EC = () => window.CicluzEstoqueCascataApi;

  /** Com estoque pelo que a Ficha diz (o "comEstoque" antigo da configuração não é mais lido). */
  const comEstoquePadrao = (produtoId) => D.comEstoqueDaRegra(S.regra(produtoId));

  /* Fichas técnicas: gravadas pela tela nova no servidor (Bloco C, C2, 11/12/2026); aqui só se lê (S.fichas, pela porta fichas-tecnicas-api.js). */

  /* Agendamento de pedidos de produção: no servidor (P-97, entrega 6, parte 3): a tela nova /novo/agenda-producao agenda e o servidor cria
   * os pedidos agendados ao ler os pedidos (producao/agendas.service.ts), com a tarefa na Agenda de quem pede. */

  /* O pedido do dia de cada estoque de horário nasce no servidor (P-97, entrega 6, parte 4). Aqui fica só a entrada do abastecido no estoque da janela. */
  /**
   * O pedido do estoque de horário foi abastecido: o real de cada produto entra no estoque da janela (servidor, /api/estoques-horario/dia).
   * Sem internet, fica marcado para mandar depois; o servidor não repete o mesmo pedido e produto.
   */
  let enviandoHorario = false;
  async function enviarEntradasHorario() {
    const api = window.CicluzSync && window.CicluzSync.api;
    if (!api || enviandoHorario) return;
    const pendentes = P.dados.pedidos.filter((p) => p.origem === 'estoque_horario' && p.abastecidoEm && p.itens.some((i) => i.real > 0 && !i.entradaHorarioEm));
    if (!pendentes.length) return;
    enviandoHorario = true;
    try {
      for (const p of pendentes) {
        for (const i of p.itens.filter((x) => x.real > 0 && !x.entradaHorarioEm)) {
          try {
            await api('/estoques-horario/dia/entrada', { metodo: 'POST', corpo: { data: p.dataEntrega, estoqueId: p.estoqueHorarioId, produtoId: i.produtoId, quantidade: i.real, origemId: p.id } });
            P.transacao((d) => { const x = d.pedidos.find((y) => y.id === p.id); const it = x && x.itens.find((y) => y.produtoId === i.produtoId); if (it) it.entradaHorarioEm = S.agoraIso(); });
          } catch (e) { console.warn('Estoque de horário: a entrada fica para depois', e); return; }
        }
      }
    } finally { enviandoHorario = false; }
  }

  /* Pedido de produção (o envio, o pedido extra, o cancelamento, o estoque livre e a criação das ordens): no servidor (P-97, entrega 6,
   * parte 4; servidor/shared/src/producao/pedido-planejamento.ts). A tela é a nova /novo/pedidos-producao. Aqui ficam o Mapa e o Abastecimento. */
  // Agenda (P-46): a produção lançada conclui a tarefa "Lançar a produção" (marcarEtapa).
  const agendaRotina = () => window.CicluzAgendaRotina;

  /* =================== Mapa: etapas =================== */

  function atualizarPedidoPronto(d, pedidoId) {
    const p = d.pedidos.find((x) => x.id === pedidoId);
    if (!p || p.status !== 'enviado') return;
    const ordens = d.ordens.filter((o) => o.pedidoId === pedidoId && o.status !== 'cancelada');
    if (ordens.length && ordens.every((o) => D.situacaoOrdem(o) === 'pronta')) { p.status = 'pronto'; p.eventos.push({ tipo: 'pronto', em: S.agoraIso() }); }
  }
  function marcarEtapa(ordemId, numero, acao, responsavelId) {
    const o0 = P.dados.ordens.find((x) => x.id === ordemId);
    if (acao === 'desfazer' && o0 && o0.estoqueLancado) return erro('Esta ordem já foi concluída e lançada no estoque: não dá para desfazer.');
    const ok = P.transacao((d) => {
      const o = d.ordens.find((x) => x.id === ordemId);
      const e = o.etapas.find((x) => x.numero === numero);
      if (acao === 'iniciar') { if (e.inicio) throw new Error('já'); e.inicio = S.agoraIso(); e.responsavelId = responsavelId || null; }
      else if (acao === 'concluir') { if (!e.inicio) e.inicio = S.agoraIso(); e.fim = S.agoraIso(); if (responsavelId) e.responsavelId = responsavelId; }
      else if (acao === 'desfazer') { const p = d.pedidos.find((x) => x.id === o.pedidoId); if (p && p.status !== 'enviado') throw new Error('estado'); e.fim = null; e.inicio = null; }
      atualizarPedidoPronto(d, o.pedidoId);
    });
    if (!ok) return erro(acao === 'desfazer' ? 'O pedido já saiu da produção: não dá para desfazer.' : 'Esta etapa já foi marcada.');
    lancarEstoque();
    // A produção do pedido foi toda lançada: a tarefa "Lançar a produção" da Agenda é concluída (P-46 item 1).
    const pedido = o0 && P.dados.pedidos.find((x) => x.id === o0.pedidoId);
    if (pedido && pedido.status === 'pronto' && agendaRotina()) agendaRotina().producaoLancada(pedido.id);
    return { ok: true };
  }

  /* =================== Estoque do Compras =================== */
  // Duas chaves (Compras e Produção) não gravam juntas: primeiro o movimento no Compras, marcado com o id da
  // ordem/pedido; depois a marca na Produção. Se a segunda falhar, a próxima chamada vê o movimento e não repete.
  const C = () => window.CicluzComprasDados;
  function movimento(d, prod, tipo, quantidade, extra) {
    const antes = Number(prod.saldo) || 0;
    prod.saldo = D.arred(antes + quantidade, 4);
    d.movimentos.push({ id: S.novoId('mov'), em: S.agoraIso(), produtoId: prod.id, tipo, entrada: D.arred(quantidade, 4), saldoAnterior: antes, saldoPosterior: prod.saldo, conferente: 'Produção', ...extra });
  }
  /**
   * Ordem pronta: baixa os ingredientes da ficha (consumo da produção) e, se o produto trabalha com estoque,
   * põe a produção no saldo. Ingrediente sem conversão de unidade fica como pendência na ordem.
   */
  /**
   * A ordem mexe no estoque? A de pedido segue o modelo gravado no item (o da unidade, P-71 F4); a de reposição e a de massa base, o que
   * a Ficha diz (o base sempre com estoque); pedido antigo (sem o campo), a Ficha.
   */
  function ordemComEstoque(o, d = P.dados) {
    const ped = o.pedidoId && o.origem !== 'massa_base' ? d.pedidos.find((p) => p.id === o.pedidoId) : null;
    const item = ped && ped.itens.find((i) => i.produtoId === o.produtoId);
    if (item && typeof item.comEstoque === 'boolean') return item.comEstoque;
    return comEstoquePadrao(o.produtoId);
  }
  function lancarEstoque() {
    for (const o of P.dados.ordens.filter((x) => x.status !== 'cancelada' && !x.estoqueLancado && D.situacaoOrdem(x) === 'pronta')) {
      const pendencias = [];
      const jaLancado = C().dados.movimentos.some((m) => m.ordemProducaoId === o.id);
      if (!jaLancado) {
        const ok = C().transacao((d) => {
          const extra = { ordemProducaoId: o.id, ordemNumero: o.numero };
          o.etapas.forEach((e) => (e.ingredientes || []).forEach((x) => {
            const prod = d.produtos.find((p) => p.id === x.produtoId);
            const q = D.converter(x.quantidade, x.unidade, prod);
            if (q == null) { pendencias.push((prod ? prod.descricao : 'Ingrediente') + ': sem conversão de ' + x.unidade + ' para ' + (prod ? prod.unidade : '?')); return; }
            if (q > 0) movimento(d, prod, 'consumo_producao', -q, extra);
          }));
          const feito = d.produtos.find((p) => p.id === o.produtoId);
          if (ordemComEstoque(o) && feito) movimento(d, feito, 'entrada_producao', o.quantidade, extra);
        });
        if (!ok) continue;
      }
      P.transacao((d) => {
        const x = d.ordens.find((y) => y.id === o.id);
        x.estoqueLancado = S.agoraIso();
        if (!jaLancado) x.pendenciasEstoque = pendencias;
        // Bloco D: a reposição da base (só existe com cascata) entra no nível 1 no servidor; marcada aqui, mandada por
        // enviarEntradasCascata (sem internet, depois). Não depende da cópia do aparelho: quem decide se há cascata é o servidor. A massa
        // feita para um pedido é daquele pedido e não passa pelos níveis.
        if (x.origem === 'reposicao' && (S.regra(x.produtoId) || {}).papel === 'base') x.cascataPendente = true;
        const ped = x.pedidoId && x.origem !== 'massa_base' && d.pedidos.find((p) => p.id === x.pedidoId);
        const item = ped && ped.itens.find((i) => i.produtoId === x.produtoId);
        if (item && ordemComEstoque(x, d)) item.entrouEstoque = D.arred((item.entrouEstoque || 0) + x.quantidade);
      });
    }
    enviarEntradasCascata();
  }
  /** Bloco D: a reposição pronta da base com cascata entra no nível 1 no servidor (a mesma ordem não entra duas vezes). */
  let enviandoCascata = false;
  async function enviarEntradasCascata() {
    if (!EC() || enviandoCascata) return;
    const pendentes = P.dados.ordens.filter((o) => o.cascataPendente && !o.entradaCascataEm && o.status !== 'cancelada');
    if (!pendentes.length) return;
    enviandoCascata = true;
    try {
      for (const o of pendentes) {
        let recusou = '';
        try {
          if (!(await EC().entrar(o.produtoId, o.quantidade, o.id))) return;
        } catch (e) {
          // Sem conexão, sessão vencida, sem permissão ou servidor ocupado: fica para depois. Só a recusa da regra (ex.: a cascata foi
          // tirada) é definitiva: não adianta repetir; fica registrado na ordem.
          if (!(e && e.codigo === 'ESTOQUE_CASCATA_INVALIDO')) { console.warn('Estoque em cascata: a entrada fica para depois', e); return; }
          recusou = e.message || 'recusada';
        }
        P.transacao((d) => { const x = d.ordens.find((y) => y.id === o.id); if (x) { x.entradaCascataEm = S.agoraIso(); if (recusou) x.entradaCascataRecusada = recusou; } });
      }
      EC().atualizar();
    } finally { enviandoCascata = false; }
  }

  /* Reposição (automática, semiautomática e a aprovação): no servidor (P-97, entrega 6, parte 4; producao/pedidos-envio.service.ts). */

  /* =================== Abastecimento e fechamento =================== */

  // Conferência e estoque do item: os gravados no pedido (modelo da unidade, P-71 F4); pedido antigo usa os do produto.
  const conferenciaDoPedido = (p) => p.itens.reduce((m, i) => { const c = i.conferencia || (S.config(i.produtoId) || {}).conferencia || 'nenhuma'; return c === '2' || m === '2' ? '2' : c === '1' || m === '1' ? '1' : 'nenhuma'; }, 'nenhuma');

  /**
   * "Conferir só a curva" (decisão do Zé, 05/11: curva ABC). Enquanto o S2 não tem as vendas, a curva A é o
   * mesmo critério da bolinha "Mais vende" do Compras: os 20% do topo em vendas dos últimos 3 meses.
   */
  const curvaA = () => C().bolinhas().vende;
  const itensAConferir = (p) => (p.conferirSo === 'curva' ? p.itens.filter((i) => curvaA().has(i.produtoId)) : p.itens);

  /** Saída da produção: quanto foi de fato (real). Com conferência, alguém confere (todos ou só a curva A). */
  function abastecer(pedidoId, reais, conferenteId, conferirSo = 'todos') {
    const p = P.dados.pedidos.find((x) => x.id === pedidoId);
    if (!p || p.status !== 'pronto') return erro('O pedido ainda não está pronto.');
    const conf = conferenciaDoPedido(p);
    if (conf !== 'nenhuma' && !conferenteId) return erro('Este pedido tem conferência: escolha quem conferiu.');
    for (const i of p.itens) { const v = reais[i.produtoId]; if (!(v >= 0)) return erro('Informe quanto foi de ' + S.nomeProduto(i.produtoId) + ' (pode ser 0).'); }
    // Produto com estoque: o que foi para a loja sai do saldo do Compras (uma vez por pedido e produto).
    const comEstoque = p.itens.filter((i) => (typeof i.comEstoque === 'boolean' ? i.comEstoque : comEstoquePadrao(i.produtoId)) && reais[i.produtoId] > 0
      && !C().dados.movimentos.some((m) => m.tipo === 'saida_abastecimento' && m.producaoPedidoId === p.id && m.produtoId === i.produtoId));
    if (comEstoque.length && !C().transacao((d) => comEstoque.forEach((i) => {
      const prod = d.produtos.find((x) => x.id === i.produtoId);
      if (prod) movimento(d, prod, 'saida_abastecimento', -reais[i.produtoId], { producaoPedidoId: p.id, producaoPedidoNumero: p.numero });
    }))) return erro('Não foi possível baixar o estoque neste navegador.');
    let resultado = '';
    return P.transacao((d) => {
      const x = d.pedidos.find((y) => y.id === pedidoId);
      x.itens.forEach((i) => { i.real = reais[i.produtoId]; });
      x.conferenteId = conferenteId || null;
      x.conferirSo = conf !== 'nenhuma' && conferirSo === 'curva' ? 'curva' : 'todos';
      x.abastecidoEm = S.agoraIso();
      // 2 etapas: a loja confere a chegada; se nada estiver na curva A, não há o que conferir.
      const naLoja = conf === '2' && itensAConferir(x).length > 0;
      if (conf === '2' && !naLoja) x.itens.forEach((i) => { i.recebido = i.real; });
      x.status = naLoja ? 'conferencia_loja' : 'abastecido';
      resultado = x.status;
      x.eventos.push({ tipo: 'abastecido', em: S.agoraIso(), por: conferenteId || null });
    }) ? (enviarEntradasHorario(), { ok: true, status: resultado }) : naoSalvou();
  }
  /** Conferência em 2 etapas: a loja confere o que chegou. */
  function conferirNaLoja(pedidoId, recebidos, conferenteId) {
    const p = P.dados.pedidos.find((x) => x.id === pedidoId);
    if (!p || p.status !== 'conferencia_loja') return erro('Este pedido não espera conferência na loja.');
    if (!conferenteId) return erro('Escolha quem conferiu na loja.');
    if (conferenteId === p.conferenteId) return erro('A conferência na loja deve ser feita por outra pessoa, não por quem conferiu a saída.');
    const conferir = new Set(itensAConferir(p).map((i) => i.produtoId));
    for (const i of p.itens) { const v = recebidos[i.produtoId]; if (conferir.has(i.produtoId) && !(v >= 0)) return erro('Informe quanto chegou de ' + S.nomeProduto(i.produtoId) + '.'); }
    return P.transacao((d) => {
      const x = d.pedidos.find((y) => y.id === pedidoId);
      // Fora da curva (quando a conferência é só da curva A): chegou o que saiu.
      x.itens.forEach((i) => { i.recebido = conferir.has(i.produtoId) ? recebidos[i.produtoId] : i.real; });
      x.conferenteLojaId = conferenteId;
      x.status = 'abastecido';
      x.eventos.push({ tipo: 'conferido_loja', em: S.agoraIso(), por: conferenteId });
    }) ? { ok: true } : naoSalvou();
  }
  /** Fechamento da janela: sobra e descarte (substitui as colunas da folha de produção). */
  function fecharFolha(pedidoId, valores) {
    const p = P.dados.pedidos.find((x) => x.id === pedidoId);
    if (!p || p.status !== 'abastecido') return erro('Só dá para fechar pedido abastecido.');
    const itens = p.itens.map((i) => ({ nome: S.nomeProduto(i.produtoId), real: i.recebido ?? i.real, sobra: num((valores[i.produtoId] || {}).sobra), descarte: num((valores[i.produtoId] || {}).descarte) }));
    const msg = D.validarFechamento(itens);
    if (msg) return erro(msg);
    // Decisão do Zé (05/11): a sobra de produto com estoque volta para o saldo; o descarte só fica registrado.
    const voltam = p.itens.map((i, k) => ({ i, sobra: itens[k].sobra || 0 })).filter(({ i, sobra }) => sobra > 0 && (typeof i.comEstoque === 'boolean' ? i.comEstoque : comEstoquePadrao(i.produtoId))
      && !C().dados.movimentos.some((m) => m.tipo === 'sobra_retorno' && m.producaoPedidoId === p.id && m.produtoId === i.produtoId));
    if (voltam.length && !C().transacao((d) => voltam.forEach(({ i, sobra }) => {
      const prod = d.produtos.find((x) => x.id === i.produtoId);
      if (prod) movimento(d, prod, 'sobra_retorno', sobra, { producaoPedidoId: p.id, producaoPedidoNumero: p.numero });
    }))) return erro('Não foi possível devolver a sobra ao estoque neste navegador.');
    return P.transacao((d) => {
      const x = d.pedidos.find((y) => y.id === pedidoId);
      x.itens.forEach((i, k) => { i.sobra = itens[k].sobra ?? 0; i.descarte = itens[k].descarte ?? 0; });
      x.fechadoEm = S.agoraIso();
    }) ? { ok: true } : naoSalvou();
  }

  /* Custos (C1–C5): os parâmetros saíram daqui em 08/12/2026; a tela nova grava no servidor (MER - Parâmetros de Custo, 0052). */
  /* Locais de produção, regra por vínculo e equipe: saíram daqui em 08/12/2026; a tela nova grava no servidor (MER - Locais de
     Produção, 0055) e a Produção lê pela cópia do aparelho (producao/locais-api.js, por S.locaisProducao e S.parametros). */
  /** Regras por vínculo em uso: { vinculo: 'transferencia' | 'compra_venda' | '' (a definir) }, as gravadas por cima do padrão. */
  const regrasVinculo = () => D.regrasVinculo(S.parametros().regrasVinculo);

  /**
   * Cronograma do dia (P-71 F6): as ordens ativas da data, etapas em sequência e equipamentos um por vez. Hoje começa agora; outro dia
   * começa às 05:00 (início do turno da manhã, decisão do Zé de 06/11/2026).
   */
  function cronogramaDoDia(dia) {
    const ordens = P.dados.ordens.filter((o) => o.dataEntrega === dia && o.status !== 'cancelada' && D.situacaoOrdem(o) !== 'pronta');
    const agora = new Date();
    const inicioMin = dia === S.hojeIso() ? agora.getHours() * 60 + agora.getMinutes() : 300;
    return { ...D.cronograma(ordens, { inicioMin, equipe: S.parametros().equipe || {} }), inicioMin };
  }

  /* Custo, valor de venda e nutrição da ficha técnica: calculados no servidor (/api/producao/fichas-tecnicas/:id/contas; Bloco C, C3). */

  // Ações programadas da Agenda (P-53): o ato que deu certo conta para a tarefa ligada à tela que espera por ele.
  const contar = (acao, fn, quando = () => true) => (...a) => {
    const r = fn(...a);
    return window.CicluzAgendaRotina && quando(...a) ? window.CicluzAgendaRotina.contarSe(acao, r) : r;
  };

  window.CicluzProducaoServico = {
    cronogramaDoDia, regrasVinculo,
    salvarBem, ligarUtensilioAosEquipamentos, nomeDaMaquina, definirNomeMaquina, bensParaEquipamento, excluirBem, alternarBem, usosDoBem,
    gruposInvestimento, nomeDoGrupo,
    marcarEtapa: contar('producao:concluir-etapa', marcarEtapa, (ordemId, numero, acao) => acao === 'concluir'),
    conferenciaDoPedido, abastecer: contar('producao:abastecer', abastecer), conferirNaLoja: contar('producao:conferir-loja', conferirNaLoja), fecharFolha,
    lancarEstoque, enviarEntradasCascata, enviarEntradasHorario, itensAConferir,
  };
})();
