/*
 * Produção: o que ainda é do site antigo — o Patrimônio (gravar o bem, o nome da máquina que o Caixa e as Vendas leem, os grupos de
 * investimento) e a regra por vínculo. Cada operação valida, grava numa transação e devolve { ok, ... } ou { erro }.
 *
 * O fluxo da produção (agendamento → pedido → ordens → etapas no mapa → abastecimento → fechamento → relatórios) e o estoque que ele mexe
 * no Compras estão no servidor, com as telas novas (P-97, entregas 6 a 8; servidor/shared/src/producao/*.ts).
 */
(function () {
  'use strict';
  const D = window.CicluzProducaoDominio;
  const S = window.CicluzProducaoDados;
  const B = S.patrimonio;
  const erro = (m) => ({ erro: m });
  const NAO_SALVOU = 'Não foi possível salvar neste navegador.';
  // Patrimônio no servidor: sem conexão o armazém recusa e diz por quê (producao/patrimonio-api.js).
  const naoSalvouBem = () => erro(B.motivoFalha || NAO_SALVOU);
  const PD = () => window.CicluzPatrimonioDominio;
  const texto = (v) => String(v == null ? '' : v).trim();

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

  /* Fichas técnicas: gravadas pela tela nova no servidor (Bloco C, C2, 11/12/2026); aqui só se lê (S.fichas, pela porta fichas-tecnicas-api.js). */

  /* Agendamento de pedidos de produção: no servidor (P-97, entrega 6, parte 3): a tela nova /novo/agenda-producao agenda e o servidor cria
   * os pedidos agendados ao ler os pedidos (producao/agendas.service.ts), com a tarefa na Agenda de quem pede. */

  /* O pedido do dia de cada estoque de horário nasce no servidor (parte 4) e a entrada do abastecido no estoque da janela também (parte 5). */

  /* Pedido, agenda, abastecimento, mapa (etapas, quem fez e a baixa da ordem pronta no estoque do Compras) e relatórios: no servidor e nas
   * telas novas (P-97, entregas 6 a 8; servidor/shared/src/producao/*.ts). O site antigo só lê os pedidos (producao/pedidos-api.js), o que faz
   * nascer os agendados e as tarefas da Agenda ao abrir qualquer página. */
  /* Reposição (automática, semiautomática e a aprovação): no servidor (P-97, entrega 6, parte 4; producao/pedidos-envio.service.ts). */

  /* Abastecimento (a saída para a loja, a conferência na loja e o fechamento com sobra e descarte): no servidor, que grava o pedido e o
   * estoque do Compras juntos (P-97, entrega 6, parte 5; servidor/shared/src/producao/abastecimento.ts). A tela é a nova /novo/abastecimento. */

  /* Custos (C1–C5): os parâmetros saíram daqui em 08/12/2026; a tela nova grava no servidor (MER - Parâmetros de Custo, 0052). */
  /* Locais de produção, regra por vínculo e equipe: saíram daqui em 08/12/2026; a tela nova grava no servidor (MER - Locais de
     Produção, 0055) e a Produção lê pela cópia do aparelho (producao/locais-api.js, por S.locaisProducao e S.parametros). */
  /** Regras por vínculo em uso: { vinculo: 'transferencia' | 'compra_venda' | '' (a definir) }, as gravadas por cima do padrão. */
  const regrasVinculo = () => D.regrasVinculo(S.parametros().regrasVinculo);

  /* Custo, valor de venda e nutrição da ficha técnica: calculados no servidor (/api/producao/fichas-tecnicas/:id/contas; Bloco C, C3). */

  window.CicluzProducaoServico = {
    regrasVinculo,
    salvarBem, ligarUtensilioAosEquipamentos, nomeDaMaquina, definirNomeMaquina, bensParaEquipamento, excluirBem, alternarBem, usosDoBem,
    gruposInvestimento, nomeDoGrupo,
  };
})();
