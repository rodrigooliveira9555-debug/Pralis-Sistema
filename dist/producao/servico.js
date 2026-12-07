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
  const PD = () => window.CicluzPatrimonioDominio;
  const proximoNumero = (lista) => lista.reduce((m, x) => Math.max(m, x.numero || 0), 0) + 1;
  const texto = (v) => String(v == null ? '' : v).trim();
  const num = (v) => (v === '' || v == null || Number.isNaN(Number(v)) ? null : Number(v));

  /* =================== Patrimônio =================== */

  /** opcoes.categoriaObrigatoria === false: Cadastro Simples (a categoria é opcional; se vier preenchida, tem de ser válida). */
  function validarBem(b, opcoes = {}) {
    if (!texto(b.nome)) return 'Informe o nome do bem.';
    if (b.categoria ? !D.CATEGORIAS.some((c) => c[0] === b.categoria) : opcoes.categoriaObrigatoria !== false) return 'Escolha a categoria.';
    if (b.valor != null && !(b.valor >= 0)) return 'O valor não pode ser negativo.';
    if (b.medidas && (!(b.medidas.largura > 0) || !(b.medidas.comprimento > 0))) return 'Preencha largura e comprimento, ou deixe os dois em branco.';
    if (b.consumoHora != null && !(b.consumoHora > 0)) return 'O consumo por hora deve ser maior que zero (ou deixe em branco).';
    const np = texto(b.numeroPatrimonio);
    if (np && B.dados.bens.some((x) => x.id !== b.id && texto(x.numeroPatrimonio) === np)) return 'Já existe um bem com o número de patrimônio ' + np + '.';
    const nm = maquinaRepetida(b.id, b.nomeMaquina); if (nm) return nm;
    for (const p of b.pecas) {
      if (!p.nome) return 'Informe o nome da peça (ou remova a linha).';
      if ([p.ultimaTroca, p.proximaTroca].some((d) => d && !dataValida(d))) return 'Data inválida na peça ' + p.nome + '.';
      if (!intervaloValido(p.intervaloMeses)) return 'Na peça ' + p.nome + ', "A cada (meses)" deve ser um número inteiro a partir de 1.';
      if (p.valor != null && !(p.valor >= 0)) return 'Na peça ' + p.nome + ', o valor não pode ser negativo.';
      if (p.foto && !/^data:image\/(jpeg|png|webp);base64,/.test(p.foto)) return 'Na peça ' + p.nome + ', a imagem não é válida.';
      if (p.subgrupoDespesaId && !p.grupoDespesaId) return 'Na peça ' + p.nome + ', escolha o grupo de despesas.';
    }
    if (b.revisao) {
      if ([b.revisao.ultima, b.revisao.proxima].some((d) => d && !dataValida(d))) return 'Data da revisão inválida.';
      if (!intervaloValido(b.revisao.intervaloMeses)) return 'Na revisão, "A cada (meses)" deve ser um número inteiro a partir de 1.';
    }
    // Campos do cadastro (patrimonio-dominio.js): uma mensagem por parte; mostra a primeira. dadosObrigatorios: bloco 1 do cadastro (P-65).
    const regras = window.CicluzFieldRules;
    return PD().validar(b, { bens: B.dados.bens, cnpjValid: regras ? regras.cnpjValid : undefined, hoje: S.hojeIso(), categoriaObrigatoria: opcoes.categoriaObrigatoria !== false, dadosObrigatorios: Boolean(opcoes.dadosObrigatorios) }).find(Boolean) || '';
  }
  const dataValida = (iso) => /^\d{4}-\d{2}-\d{2}$/.test(iso) && !Number.isNaN(Date.parse(iso + 'T12:00:00'));
  const intervaloValido = (n) => n == null || (Number.isInteger(n) && n >= 1);
  const intervalo = (v) => (texto(v) === '' ? null : Number(v));
  /**
   * Deixa o bem no formato salvo. Peças/materiais: [{ id, nome, marca, modelo, fornecedorId, grupoDespesaId,
   * subgrupoDespesaId, valor, foto, ultimaTroca, intervaloMeses, proximaTroca }] (fornecedor do Compras e grupo de
   * DES - Grupos de Despesas pelos ids; valor em reais com 2 casas, como o valor do bem; foto reduzida em data URL);
   * revisão periódica: { ultima, intervaloMeses, proxima } ou null; datas ISO ou '', intervalo inteiro ou null.
   * Com a última data e o intervalo, a próxima é sempre última + N meses (D.proximaData); sem um dos dois,
   * vale a próxima digitada. Áudio: referência { id, type, size, seconds } do arquivo guardado no aparelho,
   * ou null. Linha de peça toda em branco é descartada.
   */
  function prepararBem(entrada) {
    const b = { ...entrada, nome: texto(entrada.nome).toLocaleUpperCase('pt-BR') };
    if (b.energia === 'nenhuma' || !b.energia) { b.energia = 'nenhuma'; b.consumoHora = null; b.consumoGas = null; b.potenciaW = null; }
    if (b.energia === 'solar') b.consumoHora = null; // sem cálculo de geração nem de consumo solar
    b.pecas = (Array.isArray(entrada.pecas) ? entrada.pecas : [])
      .map((p) => {
        const ultimaTroca = texto(p.ultimaTroca);
        const intervaloMeses = intervalo(p.intervaloMeses);
        const valor = num(p.valor);
        return {
          id: p.id || S.novoId('peca'), nome: texto(p.nome).toLocaleUpperCase('pt-BR'), marca: texto(p.marca), modelo: texto(p.modelo),
          fornecedorId: texto(p.fornecedorId), grupoDespesaId: texto(p.grupoDespesaId), subgrupoDespesaId: texto(p.subgrupoDespesaId),
          valor: valor == null ? null : D.centavos(valor), foto: p.foto || null,
          ultimaTroca, intervaloMeses, proximaTroca: D.proximaData(ultimaTroca, intervaloMeses) || texto(p.proximaTroca),
          // Campos do patrimônio completo (17/11/2026), normalizados em patrimonio-dominio.js.
          codigo: p.codigo, tipo: p.tipo, serie: p.serie, quantidade: p.quantidade, unidade: p.unidade, situacao: p.situacao, obs: p.obs, substituidaPor: p.substituidaPor,
        };
      })
      .filter((p) => p.nome || p.marca || p.modelo || p.fornecedorId || p.grupoDespesaId || p.valor != null || p.foto || p.ultimaTroca || p.intervaloMeses != null || p.proximaTroca);
    const rv = entrada.revisao || {};
    const ultima = texto(rv.ultima);
    const meses = intervalo(rv.intervaloMeses);
    const proxima = D.proximaData(ultima, meses) || texto(rv.proxima);
    b.revisao = ultima || meses != null || proxima ? { ultima, intervaloMeses: meses, proxima } : null;
    b.audio = entrada.audio && entrada.audio.id ? { id: entrada.audio.id, type: entrada.audio.type || '', size: entrada.audio.size || 0, seconds: entrada.audio.seconds || 0 } : null;
    const n = PD().normalizar(b);
    // A situação "ativo" do bem (usada pela Produção) acompanha a situação patrimonial: inativo e baixado saem das escolhas.
    if (n.situacaoPatrimonial) n.ativo = !['inativo', 'baixado'].includes(n.situacaoPatrimonial);
    return n;
  }
  /** Mensagem do que impede salvar, ou '' (a tela confere antes de guardar o áudio no aparelho). */
  const conferirBem = (entrada, opcoes) => validarBem(prepararBem(entrada), opcoes);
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
  const chaveMaquina = (v) => texto(v).replace(/\s+/g, ' ').toLocaleUpperCase('pt-BR');
  function maquinaRepetida(id, nome) {
    const k = chaveMaquina(nome); if (!k) return '';
    const outro = B.dados.bens.find((x) => x.id !== id && chaveMaquina(x.nomeMaquina) === k);
    return outro ? 'O nome da máquina ' + texto(nome) + ' já está no bem "' + texto(outro.nome) + '". Cada máquina tem um nome só.' : '';
  }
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
  /* ---------- Tipo do bem: lista editável (27/11/2026) ----------
   * Notebook, Computador, Celular… Cada tipo é { id, nome, ativo }; o bem guarda só o id (vínculo por id). Na primeira vez a lista nasce com
   * PD.TIPOS_INICIAIS (uma vez só: o marcador tiposIniciais fica no documento); depois quem manda é o cadastro. */
  function garantirTiposIniciais() {
    if (B.dados.tiposIniciais || B.dados.tipos.length) return;
    B.transacao((d) => {
      if (d.tiposIniciais || d.tipos.length) return;
      d.tipos = PD().TIPOS_INICIAIS.map((nome) => ({ id: S.novoId('tipo'), nome, ativo: true }));
      d.tiposIniciais = true;
    });
  }
  /* ---------- Grupo do tipo = subgrupo de RET › INVESTIMENTO (P-65, 29/11/2026, Rodrigo) ----------
   * Os grupos do Anexo A do "Formulário de Cadastro de Patrimônio" (Máquinas, Informática, Vitrines / Balcões…) SÃO os subgrupos de RET - Grupos de
   * Retiradas › INVESTIMENTO (ids fixos ret-g0s0…ret-g0s13), cada um com "Usa no patrimônio?": uma lista só, cadastrada lá. Cada tipo guarda o id do
   * subgrupo (grupoId). Na primeira vez entram os tipos do Anexo A (marcador tiposAnexoA), SÓ ACRESCENTANDO: tipo já cadastrado com o mesmo nome
   * (maiúscula e acento não contam) ganha o grupo se ainda não tem; nada é apagado nem renomeado. Depois quem manda é o cadastro. */
  function garantirTiposAnexoA() {
    if (B.dados.tiposAnexoA) return;
    B.transacao((d) => {
      if (d.tiposAnexoA) return;
      const k = PD().chaveNome;
      PD().GRUPOS_INICIAIS.forEach(([grupoId, , , tipos]) => tipos.forEach((t) => {
        const x = d.tipos.find((y) => k(y.nome) === k(t));
        if (x) { if (!x.grupoId) x.grupoId = grupoId; } else d.tipos.push({ id: S.novoId('tipo'), nome: t, ativo: true, grupoId });
      }));
      d.tiposAnexoA = true; d.tiposIniciais = true;
    });
  }
  const nomeSistema = (t) => (typeof formatSystemName === 'function' ? formatSystemName(t) : t);
  /** Subgrupos de RET › INVESTIMENTO ({ id, nome, ativo, usaPatrimonio }), lidos do cadastro de grupos financeiros. */
  const gruposInvestimento = () => {
    const CD = typeof window !== 'undefined' ? window.CicluzComprasDados : null;
    const inv = CD && CD.gruposPatrimonio ? CD.gruposPatrimonio()[0] : null;
    return inv ? inv.subgrupos.map((g) => ({ ...g, nome: nomeSistema(g.nome), ativo: inv.ativo && g.ativo })).sort((a, c) => a.nome.localeCompare(c.nome, 'pt-BR')) : [];
  };
  const grupoAtivo = (g) => Boolean(g) && g.ativo !== false && g.usaPatrimonio !== false;
  /** Grupos para escolher no cadastro do bem: ativos e com "Usa no patrimônio", mais o grupo que o bem já tem. */
  const gruposDoBem = (atual) => gruposInvestimento().filter((g) => grupoAtivo(g) || g.id === atual);
  const nomeDoGrupo = (id) => { const g = id && gruposInvestimento().find((x) => x.id === id); return g ? g.nome : ''; };
  const grupoDoTipo = (tipoId) => { const t = tipoId && B.dados.tipos.find((x) => x.id === tipoId); return t ? t.grupoId || '' : ''; };
  const tiposDoGrupo = (id) => B.dados.tipos.filter((t) => t.grupoId === id).length;
  const todosOsTipos = () => { garantirTiposIniciais(); garantirTiposAnexoA(); return B.dados.tipos.slice().sort((a, c) => a.nome.localeCompare(c.nome, 'pt-BR')); };
  /**
   * Tipos para escolher no cadastro do bem: ativos, de grupo ativo que usa no patrimônio (tipo antigo sem grupo também entra) e, com grupoId, só os
   * daquele grupo; mais o tipo que o bem já tem (mesmo inativo), para não sumir ao editar.
   */
  const tiposDoBem = (atual, grupoId) => {
    const grupos = gruposInvestimento();
    return todosOsTipos().filter((x) => x.id === atual || (x.ativo !== false
      && (grupoId ? x.grupoId === grupoId : !x.grupoId || grupoAtivo(grupos.find((g) => g.id === x.grupoId)))));
  };
  const nomeDoTipo = (id) => { const x = B.dados.tipos.find((y) => y.id === id); return x ? x.nome : ''; };
  const usosDoTipo = (id) => B.dados.bens.filter((b) => b.tipoId === id).length;
  /** Cadastra ou edita um tipo ({ id?, nome, ativo, grupoId }). O vínculo do bem é pelo id, então renomear não mexe nos bens. */
  function salvarTipoDoBem(entrada) {
    garantirTiposIniciais(); garantirTiposAnexoA();
    const nome = texto(entrada.nome);
    const msg = PD().validarTipo({ id: entrada.id, nome }, B.dados.tipos);
    if (msg) return erro(msg);
    if (entrada.id && !B.dados.tipos.some((x) => x.id === entrada.id)) return erro('Este tipo não existe mais.');
    const grupoId = texto(entrada.grupoId);
    if (!grupoId) return erro('Escolha o grupo do tipo.');
    if (!gruposInvestimento().some((g) => g.id === grupoId)) return erro('Este grupo não existe mais em RET - Grupos de Retiradas › Investimento.');
    let id = entrada.id || '';
    const ok = B.transacao((d) => {
      if (id) Object.assign(d.tipos.find((x) => x.id === id), { nome, ativo: entrada.ativo !== false, grupoId });
      else { id = S.novoId('tipo'); d.tipos.push({ id, nome, ativo: entrada.ativo !== false, grupoId }); }
      d.tiposIniciais = true;
    });
    return ok ? { ok: true, id } : naoSalvouBem();
  }
  /** Tipo em uso por algum patrimônio não se apaga: o caminho é inativar (some das escolhas novas e continua nos bens). */
  function excluirTipoDoBem(id) {
    const q = usosDoTipo(id);
    if (q) return erro('Este tipo está em ' + q + (q === 1 ? ' patrimônio' : ' patrimônios') + '. Inative-o em vez de excluir.');
    return B.transacao((d) => { d.tipos = d.tipos.filter((x) => x.id !== id); d.tiposIniciais = true; }) ? { ok: true } : naoSalvouBem();
  }
  /** Onde o bem é usado nas fichas técnicas, para não apagar algo referenciado (o utensílio da Ficha do Produto o servidor confere). */
  function usosDoBem(id) {
    const usos = [];
    P.dados.fichas.forEach((f) => { if (f.etapas.some((e) => (e.recursos || []).some((r) => r.patrimonioId === id))) usos.push('ficha ' + f.nome + ' (' + S.nomeProduto(f.produtoId) + ')'); });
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
  /**
   * Baixa patrimonial: processo à parte, com motivo e data, que só marca o bem como baixado (inativo para a Produção).
   * Não apaga nada, não executa baixa contábil nem lançamento: o histórico e a localização continuam como estavam.
   */
  function baixarBem(id, { motivo, data, observacao }) {
    const P = PD();
    if (!P.MOTIVOS_BAIXA.some(([k]) => k === motivo)) return erro('Escolha o motivo da baixa.');
    if (!P.dataValida(data)) return erro('Informe a data da baixa.');
    if (data > S.hojeIso()) return erro('A data da baixa não pode ser futura.');
    const ok = B.transacao((d) => {
      const x = d.bens.find((b) => b.id === id);
      if (!x) throw new Error('bem');
      x.baixa = { motivo, data, observacao: texto(observacao), registradaEm: S.agoraIso() };
      x.situacaoPatrimonial = 'baixado'; x.ativo = false;
      x.historico = [...(x.historico || []), { em: S.agoraIso(), campos: ['baixa', 'situacaoPatrimonial'] }].slice(-100);
      x.atualizadoEm = S.agoraIso();
    });
    return ok ? { ok: true } : naoSalvouBem();
  }

  /* =================== Produção do produto (configuração extra) ===================
   * MER - Produção do Produto (cozinha, local do estoque, conferência e por unidade) é gravada pela tela nova (/novo/producao-produto)
   * no servidor (PUT /api/fichas/item/:id/producao) e lida aqui por S.config (resumo da Ficha). Não há mais gravação pelo documento. */

  /* ---------- O que a Ficha do Produto diz (regra de pedido) ---------- */
  /** '' se o produto pode ser pedido à produção; senão, o motivo (sem a Etapa 1 ou ficha pendente: RN02; produto base). */
  function motivoSemPedido(produtoId) {
    const r = S.regra(produtoId);
    const m = D.motivoSemPedido(S.nomeProduto(produtoId), r);
    if (m) return m;
    // P-72 resposta 1: o produto base nunca é vendido; a quantidade dele sai da ficha técnica dos produtos finais pedidos.
    if (r.papel === 'base') return S.nomeProduto(produtoId) + ' é produto base: não é pedido à produção; a ordem dele sai junto com o pedido dos produtos que o usam.';
    return '';
  }
  /** Com estoque pelo que a Ficha diz (o "comEstoque" antigo da configuração não é mais lido). */
  const comEstoquePadrao = (produtoId) => D.comEstoqueDaRegra(S.regra(produtoId));
  /** Modelo da unidade: o padrão da Ficha com o que a configuração extra muda por unidade. */
  const modeloDe = (produtoId, unidadeId) => D.modeloDaUnidade(S.config(produtoId), unidadeId, comEstoquePadrao(produtoId));

  /* =================== Fichas técnicas =================== */

  function salvarFicha(entrada) {
    const f = structuredClone(entrada);
    f.nome = texto(f.nome);
    const msg = D.validarFicha(f);
    if (msg) return erro(msg);
    f.etapas.forEach((e) => { if (!e.id) e.id = S.novoId('et'); if (!Array.isArray(e.ingredientes)) e.ingredientes = []; if (!Array.isArray(e.recursos)) e.recursos = []; });
    let id = f.id;
    // Ficha inativa (30/11/2026) não é padrão nem entra em pedido novo; a padrão passa para outra ativa do produto.
    if (f.ativa === false) f.padrao = false;
    const ok = P.transacao((d) => {
      const doProduto = d.fichas.filter((x) => x.produtoId === f.produtoId && x.id !== id);
      if (f.ativa !== false && !doProduto.some((x) => x.padrao && x.ativa !== false)) f.padrao = true;
      if (f.padrao) doProduto.forEach((x) => { x.padrao = false; });
      if (f.ativa === false && !doProduto.some((x) => x.padrao && x.ativa !== false)) { const outra = doProduto.find((x) => x.ativa !== false); if (outra) outra.padrao = true; }
      if (id) Object.assign(d.fichas.find((x) => x.id === id), f, { atualizadoEm: S.agoraIso() });
      else { id = S.novoId('ft'); d.fichas.push({ ativa: true, ...f, id, criadoEm: S.agoraIso() }); }
    });
    return ok ? { ok: true, id } : erro(NAO_SALVOU);
  }
  function duplicarFicha(id) {
    const f = S.ficha(id);
    if (!f) return erro('Ficha não encontrada.');
    const copia = structuredClone(f);
    delete copia.id;
    copia.padrao = false;
    copia.nome = f.nome + ' (cópia)';
    copia.etapas.forEach((e) => { delete e.id; });
    return salvarFicha(copia);
  }
  function definirPadrao(id) {
    return P.transacao((d) => { const f = d.fichas.find((x) => x.id === id); d.fichas.filter((x) => x.produtoId === f.produtoId).forEach((x) => { x.padrao = x.id === id; }); f.ativa = true; }) ? { ok: true } : erro(NAO_SALVOU);
  }
  function excluirFicha(id) {
    // Cadastro não se exclui, se inativa (Rodrigo, 27/11/2026; Zé, 30/11/2026: excluir só sem uso). Ficha que já virou ordem de
    // produção (em andamento ou concluída) fica no histórico: inativa-se.
    const usos = P.dados.ordens.filter((o) => o.fichaId === id).length;
    if (usos) return erro('Esta ficha já foi usada em ' + usos + (usos === 1 ? ' ordem' : ' ordens') + ' de produção: inative-a (Situação › Inativa) em vez de excluir.');
    return P.transacao((d) => {
      const f = d.fichas.find((x) => x.id === id);
      d.fichas = d.fichas.filter((x) => x.id !== id);
      if (f && f.padrao) { const outra = d.fichas.find((x) => x.produtoId === f.produtoId && x.ativa !== false); if (outra) outra.padrao = true; }
    }) ? { ok: true } : erro(NAO_SALVOU);
  }

  /* =================== Agendamento de pedidos de produção =================== */

  function validarAgenda(a) {
    if (!a.produtoIds || !a.produtoIds.length) return 'Marque ao menos um produto.';
    if (!a.inicio || !a.hora) return 'Informe a data e a hora do primeiro pedido.';
    if (!a.janelaDe || !a.janelaAte) return 'Informe a janela de demanda (de … até …).';
    if (a.janelaAte <= a.janelaDe) return 'O fim da janela de demanda deve ser depois do início.';
    if (!a.responsavelId) return 'Escolha quem faz o pedido.';
    if (a.termino && a.termino.tipo === 'data' && a.termino.data && a.termino.data < a.inicio) return 'O término não pode ser antes do início.';
    for (const id of a.produtoIds) {
      // RN02: só o produto com a ficha completa entra no pedido (sem a Etapa 1 ou com a ficha pendente, mostra o motivo).
      const motivo = motivoSemPedido(id);
      if (motivo) return motivo;
      const q = a.quantidades && a.quantidades[id];
      if (q != null) { const m = D.validarQuantidade(q, D.regraDaLoja(S.regra(id))); if (m) return S.nomeProduto(id) + ': ' + m; }
    }
    return '';
  }
  function salvarAgenda(entrada, existente, aPartirDe) {
    const a = { ...entrada };
    const msg = validarAgenda(a);
    if (msg) return erro(msg);
    const mu = validarUnidade(a.unidadeId);
    if (mu) return erro(mu);
    a.unidadeId = texto(a.unidadeId);
    if (!existente && a.inicio < S.hojeIso()) return erro('A data do primeiro pedido não pode estar no passado.');
    const ok = P.transacao((d) => {
      if (!existente) { d.agendas.push({ id: S.novoId('agp'), status: 'ativa', excecoes: {}, criadaEm: S.agoraIso(), ...a }); return; }
      const antiga = d.agendas.find((x) => x.id === existente.id);
      const corte = aPartirDe || S.hojeIso();
      if (corte <= antiga.inicio) { Object.assign(antiga, a); return; }
      antiga.termino = { tipo: 'data', data: CD().isoData(CD().somarDias(CD().lerData(corte), -1)) };
      d.agendas.push({ id: S.novoId('agp'), status: 'ativa', excecoes: {}, criadaEm: S.agoraIso(), serieAnteriorId: antiga.id, ...a, inicio: corte });
    });
    return ok ? { ok: true } : erro(NAO_SALVOU);
  }
  function encerrarAgenda(id) {
    return P.transacao((d) => { d.agendas.find((x) => x.id === id).status = 'encerrada'; }) ? { ok: true } : erro(NAO_SALVOU);
  }
  const dataHora = (iso, hora) => new Date(iso + 'T' + (hora || '00:00') + ':00');
  function proximasDatas(agenda, limite = 6) {
    const feitas = new Set(P.dados.ocorrencias.filter((o) => o.agendaId === agenda.id).map((o) => o.previsto));
    return CD().ocorrencias(agenda, { limite: limite + feitas.size + 2 }).filter((o) => !feitas.has(o.previsto) && dataHora(o.data, o.hora) > new Date()).slice(0, limite);
  }
  function cancelarData(agendaId, previsto) {
    if (P.dados.ocorrencias.some((o) => o.agendaId === agendaId && o.previsto === previsto)) return erro('Esta data já virou pedido.');
    return P.transacao((d) => { d.agendas.find((x) => x.id === agendaId).excecoes[previsto] = { cancelada: true }; }) ? { ok: true } : erro(NAO_SALVOU);
  }

  /**
   * Agendador: quando chega a data e a hora, cria o pedido "para fazer" com os produtos (e as
   * quantidades pré-programadas, se houver). Entrega no mesmo dia ou no seguinte (pedido feito na véspera [19:24]).
   */
  function processarAgendas(forcar) {
    let criados = 0;
    const novos = [];
    const ok = P.transacao((d) => {
      for (const a of d.agendas.filter((x) => x.status === 'ativa')) {
        const feitas = new Set(d.ocorrencias.filter((o) => o.agendaId === a.id).map((o) => o.previsto));
        const vencidas = CD().ocorrencias(a, { ate: S.hojeIso(), limite: 400 }).filter((o) => dataHora(o.data, o.hora) <= new Date());
        if (forcar && forcar.agendaId === a.id) vencidas.push(...CD().ocorrencias(a, { limite: 400 }).filter((o) => o.previsto === forcar.previsto));
        for (const o of vencidas) {
          if (feitas.has(o.previsto)) continue;
          feitas.add(o.previsto);
          const pedidoId = S.novoId('pp');
          const entrega = a.entrega === 'seguinte' ? CD().isoData(CD().somarDias(CD().lerData(o.data), 1)) : o.data;
          d.pedidos.push({
            id: pedidoId, numero: proximoNumero(d.pedidos), origem: 'agendamento', agendaId: a.id, status: 'rascunho',
            dataEntrega: entrega, janelaDe: a.janelaDe, janelaAte: a.janelaAte, responsavelId: a.responsavelId, unidadeId: a.unidadeId || '',
            itens: a.produtoIds.map((produtoId) => ({ produtoId, quantidade: (a.quantidades || {})[produtoId] ?? null })),
            criadoEm: S.agoraIso(), eventos: [],
          });
          d.ocorrencias.push({ id: S.novoId('ocp'), agendaId: a.id, previsto: o.previsto, data: o.data, hora: o.hora, pedidoId, criadaEm: S.agoraIso() });
          novos.push({ pedidoId, numero: d.pedidos.find((x) => x.id === pedidoId).numero, data: o.data, hora: o.hora, responsavelId: a.responsavelId });
          criados++;
        }
      }
    });
    // Chegou na hora: vira tarefa na Agenda do responsável, que leva à tela dos pedidos (P-46).
    if (ok && window.CicluzAgendaRotina) novos.forEach((n) => window.CicluzAgendaRotina.tarefaDoPedidoDeProducao(n));
    return ok ? criados : 0;
  }

  /* =================== Estoque de horário: o pedido do dia (P-76, itens 1 a 3 da P-74) =================== */
  /**
   * Um pedido por estoque de horário e dia, criado a partir da meia-noite (quando a Produção abre no dia), para a janela do estoque, com
   * os produtos da Ficha (modelo "estoque por horário", ficha completa). Automático (pedido fixo diário): vai direto para a produção, com
   * a quantidade fixa de cada produto; se não puder sair sozinho (ex.: mais de uma unidade e nenhuma escolhida), fica "para fazer" com o
   * motivo. Manual: fica "para fazer", com a quantidade fixa já posta (se houver), para o responsável do setor pedir até o horário
   * limite; depois dele a tela avisa, não trava.
   */
  function processarEstoquesHorario() {
    const hoje = S.hojeIso();
    const porEstoque = new Map();
    for (const { r, p } of S.produzidos()) {
      if (r.papel === 'base' || r.modelo !== 'estoque_horario' || motivoSemPedido(p.id)) continue;
      for (const e of r.estoquesHorario || []) {
        if (e.ativo === false) continue;
        const g = porEstoque.get(e.estoqueId) || { e, itens: [] };
        g.itens.push({ produtoId: p.id, quantidade: e.quantidadePadrao != null ? e.quantidadePadrao : null, horarioLimite: e.horarioLimite || '' });
        porEstoque.set(e.estoqueId, g);
      }
    }
    const empresas = S.empresas();
    const unidadeId = empresas.length === 1 ? empresas[0].id : '';
    const jaTem = (d, e) => d.pedidos.some((x) => x.origem === 'estoque_horario' && x.estoqueHorarioId === e.estoqueId && x.dataEntrega === hoje);
    let criados = 0;
    for (const { e, itens } of porEstoque.values()) {
      if (jaTem(P.dados, e)) continue;
      const limite = itens.map((i) => i.horarioLimite).filter(Boolean).sort()[0] || '';
      const comum = { origem: 'estoque_horario', estoqueHorarioId: e.estoqueId, estoqueHorarioNome: e.nome, horarioLimite: limite, dataEntrega: hoje, janelaDe: e.janelaInicio, janelaAte: e.janelaFim, unidadeId };
      const plano = e.forma === 'automatico' ? planejarItens(itens.filter((i) => i.quantidade > 0).map((i) => ({ produtoId: i.produtoId, quantidade: i.quantidade })), undefined, { unidadeId }) : null;
      let id = null;
      const ok = P.transacao((d) => {
        if (jaTem(d, e)) return;
        id = S.novoId('pp');
        const base = { id, numero: proximoNumero(d.pedidos), ...comum, criadoEm: S.agoraIso() };
        if (plano && !plano.erro) {
          const p = { ...base, status: 'enviado', responsavelId: 'automatico', itens: plano.itens, motor: plano.motor, enviadoEm: S.agoraIso(), eventos: [{ tipo: 'enviado', em: S.agoraIso(), por: 'automatico' }] };
          d.pedidos.push(p);
          criarOrdens(d, p);
        } else {
          d.pedidos.push({ ...base, status: 'rascunho', responsavelId: '', observacao: plano ? 'O pedido automático não saiu sozinho: ' + plano.erro : '', itens: itens.map((i) => ({ produtoId: i.produtoId, quantidade: i.quantidade })), eventos: [] });
        }
      });
      if (ok && id) { criados++; if (plano && !plano.erro) agendaPedidoEnviado(id); }
    }
    enviarEntradasHorario();
    return criados;
  }
  /** Passou do horário limite do pedido manual do estoque de horário? (só avisa; P-76) */
  const horaLocal = (d = new Date()) => String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
  const passouDoLimite = (p) => Boolean(p.origem === 'estoque_horario' && p.status === 'rascunho' && p.horarioLimite && p.dataEntrega === S.hojeIso() && horaLocal() > p.horarioLimite);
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

  /* =================== Pedido de produção =================== */

  /* Estoque livre do produto produzido: saldo do Compras menos o que pedidos em andamento já reservaram
     (o que vai sair do estoque + o que a ordem deles já pôs no estoque e ainda não foi abastecido). */
  const ABERTOS = ['enviado', 'pronto'];
  function reservado(produtoId, excetoPedidoId) {
    const doPedido = P.dados.pedidos.filter((p) => ABERTOS.includes(p.status) && p.id !== excetoPedidoId)
      .reduce((s, p) => s + p.itens.filter((i) => i.produtoId === produtoId).reduce((t, i) => t + (i.doEstoque || 0) + Math.min(i.entrouEstoque || 0, i.produzir || 0), 0), 0);
    // Massa base feita para um pedido (P-71): já está no saldo, mas é daquele pedido até as outras ordens dele a consumirem.
    const daMassa = P.dados.ordens.filter((o) => o.origem === 'massa_base' && o.produtoId === produtoId && o.estoqueLancado && o.status !== 'cancelada' && o.pedidoId !== excetoPedidoId
      && P.dados.ordens.some((x) => x.pedidoId === o.pedidoId && x.origem !== 'massa_base' && x.status !== 'cancelada' && !x.estoqueLancado)).reduce((s, o) => s + o.quantidade, 0);
    return D.arred(doPedido + daMassa);
  }
  const saldo = (produtoId) => Number((S.produto(produtoId) || {}).saldo) || 0;
  const estoqueLivre = (produtoId, excetoPedidoId) => D.arred(saldo(produtoId) - reservado(produtoId, excetoPedidoId));

  /** Unidade do pedido (P-71 F4): obrigatória só quando há empresas cadastradas; tem de existir. */
  function validarUnidade(unidadeId) {
    const empresas = S.empresas();
    if (!empresas.length) return '';
    if (!unidadeId) return 'Escolha a unidade que pede.';
    return empresas.some((e) => e.id === unidadeId) ? '' : 'A unidade escolhida não existe mais em Configurações › Empresa.';
  }
  const empresaPorId = (id) => S.empresas().find((e) => e.id === id) || null;
  /** Prévia do motor igual ao envio: o que vai ser produzido (o total menos o que sai do estoque livre, pelo modelo da unidade). */
  function previaDoMotor(itens, { unidadeId = '', pedidoId } = {}) {
    const aProduzir = (itens || []).filter((i) => i.quantidade > 0 && !motivoSemPedido(i.produtoId)).map((i) => {
      const { produzir } = modeloDe(i.produtoId, unidadeId).comEstoque ? D.aProduzir(i.quantidade, estoqueLivre(i.produtoId, pedidoId), S.regra(i.produtoId)) : { produzir: i.quantidade };
      return produzir > 0 ? { produtoId: i.produtoId, quantidade: produzir } : null;
    }).filter(Boolean);
    return motorDosItens(aProduzir);
  }
  /** Motor de ciclo (P-71 F5) para itens a produzir: [{ produtoId, quantidade }]. Só informação (P-72 resposta 3). */
  const motorDosItens = (itens) => D.motorDeCiclo(itens, { ficha: (id) => S.fichaPadrao(id), regra: S.regra, bem: S.bem, nome: S.nomeProduto });
  /**
   * Valida e planeja: com estoque, sai do livre e só o que falta vira ordem (decisão do Zé, 05/11). Desde a F4 (P-71), o modelo vale por
   * unidade, a cozinha do produto precisa atender a unidade e cada item guarda a regra entre as partes. Desde 02/12/2026 a regra de
   * pedido vem da Ficha do Produto e só sai ordem com a ficha completa (RN02); o motor de ciclo só informa (não trava abaixo do mínimo).
   */
  function planejarItens(itens, pedidoId, { unidadeId = '' } = {}) {
    if (!itens.length) return { erro: 'Ponha a quantidade de ao menos um produto.' };
    const mu = validarUnidade(unidadeId);
    if (mu) return { erro: mu };
    const regras = regrasVinculo();
    const plano = [];
    for (const i of itens) {
      const motivo = motivoSemPedido(i.produtoId);
      if (motivo) return { erro: motivo };
      const r = S.regra(i.produtoId);
      // P-76: a loja pede pela regra dela (no "pede ao estoque", de N em N); o que falta produzir segue a regra da Ficha (aProduzir).
      const m = D.validarQuantidade(i.quantidade, D.regraDaLoja(r));
      if (m) return { erro: S.nomeProduto(i.produtoId) + ': ' + m };
      const c = S.config(i.produtoId) || {};
      const modelo = modeloDe(i.produtoId, unidadeId);
      const lp = c.localProducaoId ? S.localProducao(c.localProducaoId) : null;
      if (!D.cozinhaAtende(lp, unidadeId)) return { erro: S.nomeProduto(i.produtoId) + ': a cozinha ' + lp.nome + ' não atende a unidade ' + S.nomeEmpresa(unidadeId) + ' (MER - Locais de Produção).' };
      const { doEstoque, produzir } = modelo.comEstoque ? D.aProduzir(i.quantidade, estoqueLivre(i.produtoId, pedidoId), r) : { doEstoque: 0, produzir: i.quantidade };
      if (produzir > 0 && !S.fichaPadrao(i.produtoId)) return { erro: S.nomeProduto(i.produtoId) + ' ainda não tem ficha técnica. Cadastre em Saídas · Mercadorias → Cadastros Geral Produção → MER - Ficha Técnica de Produtos.' };
      const tratamento = lp ? D.tratamentoEntre(empresaPorId(lp.empresaId), empresaPorId(unidadeId), regras) : '';
      plano.push({ produtoId: i.produtoId, quantidade: i.quantidade, doEstoque, produzir, comEstoque: modelo.comEstoque, conferencia: modelo.conferencia, localProducaoId: lp ? lp.id : '', tratamento });
    }
    const motor = motorDosItens(plano.filter((x) => x.produzir > 0).map((x) => ({ produtoId: x.produtoId, quantidade: x.produzir })));
    const resumoMotor = motor.grupos.map((g) => ({ nome: g.nome, massaBaseId: g.massaBaseId, kg: g.kg, kgConhecido: g.kgConhecido, batidas: g.batidas, abaixoDoMinimo: g.abaixoDoMinimo }));
    return { itens: plano, motor: resumoMotor };
  }
  /**
   * Massa base junto com o pedido (pendência (i) da P-71, 01/12/2026; P-72 resposta 1, 02/12/2026): o produto BASE nunca é vendido; o
   * pedido que produz produtos com essa massa base (ficha técnica, massaBaseId) gera antes a ordem dela, na quantidade somada pelo motor
   * de ciclo, e a massa entra no estoque (o base trabalha sempre com estoque) reservada para o pedido. Vale sempre para o papel 'base' da
   * Ficha (o antigo interruptor "gerarComPedidos" saiu). Só com a ficha do base COMPLETA (RN02) e a unidade KG ou G (a conta é em peso);
   * sem isso, não gera (a massa sai do estoque, como antes).
   */
  function criarOrdensDaMassa(d, pedido) {
    for (const g of pedido.motor || []) {
      if (!g.massaBaseId || !(g.kg > 0) || g.kgConhecido === false) continue; // falta o peso em alguma ficha: não gera massa a menos
      const r = S.regra(g.massaBaseId);
      const prod = S.produto(g.massaBaseId);
      const temFicha = d.fichas.some((x) => x.produtoId === g.massaBaseId && x.ativa !== false);
      // Unidade de estoque do base; o criado na Ficha antes de 04/12 não a tinha: vale a unidade da Ficha (kg).
      const unidade = String((prod && prod.unidade) || (r && r.unidade === 'kg' ? 'KG' : '')).toUpperCase();
      if (!r || r.papel !== 'base' || D.motivoSemPedido(S.nomeProduto(g.massaBaseId), r) || !prod || !temFicha || !['KG', 'G'].includes(unidade)) continue;
      const quantidade = D.arred(unidade === 'G' ? g.kg * 1000 : g.kg, 3);
      criarOrdem(d, { pedidoId: pedido.id, origem: 'massa_base', produtoId: g.massaBaseId, quantidade, dataEntrega: pedido.dataEntrega, janelaDe: pedido.janelaDe, janelaAte: pedido.janelaAte, unidadeId: pedido.unidadeId });
    }
  }
  function criarOrdens(d, pedido) {
    criarOrdensDaMassa(d, pedido);
    for (const i of pedido.itens) if (i.produzir > 0) criarOrdem(d, { pedidoId: pedido.id, origem: 'pedido', produtoId: i.produtoId, quantidade: i.produzir, dataEntrega: pedido.dataEntrega, janelaDe: pedido.janelaDe, janelaAte: pedido.janelaAte, localProducaoId: i.localProducaoId, unidadeId: pedido.unidadeId, tratamento: i.tratamento });
    // Tudo saiu do estoque: o pedido já está pronto para abastecer.
    if (!d.ordens.some((o) => o.pedidoId === pedido.id && o.status !== 'cancelada')) { pedido.status = 'pronto'; pedido.eventos.push({ tipo: 'pronto', em: S.agoraIso(), obs: 'atendido pelo estoque' }); }
  }
  function criarOrdem(d, { pedidoId, origem, produtoId, quantidade, dataEntrega, janelaDe, janelaAte, aprovadoPor, localProducaoId = '', unidadeId = '', tratamento = '' }) {
    {
      const i = { produtoId, quantidade };
      const f = d.fichas.find((x) => x.produtoId === i.produtoId && x.padrao && x.ativa !== false) || d.fichas.find((x) => x.produtoId === i.produtoId && x.ativa !== false);
      const plano = D.planoDaFicha(f, i.quantidade, S.bem, { formato: D.formatoDaRegra(S.regra(i.produtoId)), bens: S.patrimonio.dados.bens });
      d.ordens.push({
        id: S.novoId('op'), numero: proximoNumero(d.ordens), pedidoId: pedidoId || null, origem, aprovadoPor: aprovadoPor || null, produtoId: i.produtoId, fichaId: f.id,
        quantidade: i.quantidade, dataEntrega, janelaDe, janelaAte, status: 'ativa',
        // Cozinha, unidade que pediu e a regra entre as partes (P-71 F4).
        localProducaoId: localProducaoId || (S.config(i.produtoId) || {}).localProducaoId || '', unidadeId: unidadeId || '', tratamento: tratamento || '',
        // Cópia do plano no momento do envio: editar a ficha depois não mexe em produção em andamento.
        etapas: plano.etapas.map((e) => ({
          etapaId: e.id, numero: e.numero, processo: e.processo, parte: e.parte || '', localId: e.localId || '', instrucao: e.instrucao || '',
          ingredientes: e.ingredientes, kg: e.kg, lotes: e.lotes, tempo: e.tempo, tempoEquipe: e.tempoEquipe,
          recursos: e.recursos.map((r) => ({ patrimonioId: r.patrimonioId || '', cargoKey: r.cargoKey || '', cargoNome: r.cargoNome || '', cargosAlternativos: r.cargosAlternativos || [], nivel: r.nivel || '', acompanhamento: r.acompanhamento, lotes: r.lotes, tempo: r.tempo })),
          inicio: null, fim: null, responsavelId: null,
        })),
        criadaEm: S.agoraIso(),
      });
    }
  }
  /** A loja envia o pedido "para fazer": as quantidades viram ordens de produção. */
  /**
   * Agenda (P-46 item 1): pedido enviado e ainda não pronto vira "Lançar a produção" para quem tem a permissão de
   * lançar; fica pronto → a tarefa conclui; cancelado → a tarefa sai. Atendido todo pelo estoque já nasce pronto.
   */
  const agendaRotina = () => window.CicluzAgendaRotina;
  function agendaPedidoEnviado(pedidoId) {
    const p = P.dados.pedidos.find((x) => x.id === pedidoId);
    if (!p || !agendaRotina()) return;
    if (p.status === 'enviado') agendaRotina().producaoParaLancar({ pedidoId, numero: p.numero, data: p.dataEntrega, hora: p.janelaDe });
  }
  function enviarPedido(pedidoId, itensEntrada, responsavelId, { unidadeId } = {}) {
    const atual = P.dados.pedidos.find((x) => x.id === pedidoId);
    const unidade = unidadeId !== undefined ? texto(unidadeId) : (atual && atual.unidadeId) || '';
    const plano = planejarItens(itensEntrada.filter((i) => i.quantidade != null && Number(i.quantidade) !== 0), pedidoId, { unidadeId: unidade });
    if (plano.erro) return { erro: plano.erro };
    const ok = P.transacao((d) => {
      const p = d.pedidos.find((x) => x.id === pedidoId);
      if (p.status !== 'rascunho') throw new Error('estado');
      p.itens = plano.itens;
      p.unidadeId = unidade; p.motor = plano.motor;
      p.status = 'enviado';
      p.enviadoEm = S.agoraIso();
      p.eventos.push({ tipo: 'enviado', em: S.agoraIso(), por: responsavelId || p.responsavelId });
      criarOrdens(d, p);
    });
    // O pedido foi enviado à produção: a tarefa da Agenda é concluída (P-46) e nasce a de lançar a produção.
    if (ok && agendaRotina()) { agendaRotina().pedidoDeProducaoFeito(pedidoId); agendaPedidoEnviado(pedidoId); }
    return ok ? { ok: true } : erro('Este pedido já foi enviado ou não pôde ser salvo.');
  }
  /** Pedido extra (pelo celular, durante o dia): já vai enviado. Provisório: pedido separado (pergunta 5). */
  function pedidoExtra({ dataEntrega, janelaDe, janelaAte, itens: itensEntrada, responsavelId, observacao, unidadeId = '' }) {
    if (!dataEntrega) return erro('Informe o dia.');
    if (!janelaDe || !janelaAte || janelaAte <= janelaDe) return erro('Informe a janela de demanda (de … até …).');
    if (!responsavelId) return erro('Escolha quem está pedindo.');
    const plano = planejarItens(itensEntrada.filter((i) => i.quantidade != null && Number(i.quantidade) !== 0), undefined, { unidadeId: texto(unidadeId) });
    if (plano.erro) return { erro: plano.erro };
    let id;
    const ok = P.transacao((d) => {
      id = S.novoId('pp');
      const p = { id, numero: proximoNumero(d.pedidos), origem: 'extra', status: 'enviado', dataEntrega, janelaDe, janelaAte, responsavelId, unidadeId: texto(unidadeId), observacao: texto(observacao), itens: plano.itens, motor: plano.motor, criadoEm: S.agoraIso(), enviadoEm: S.agoraIso(), eventos: [{ tipo: 'enviado', em: S.agoraIso(), por: responsavelId }] };
      d.pedidos.push(p);
      criarOrdens(d, p);
    });
    if (ok) agendaPedidoEnviado(id);
    return ok ? { ok: true, id } : erro(NAO_SALVOU);
  }
  function cancelarPedido(pedidoId) {
    const p = P.dados.pedidos.find((x) => x.id === pedidoId);
    if (!p || !['rascunho', 'enviado'].includes(p.status)) return erro('Só dá para cancelar pedido que ainda não ficou pronto.');
    if (P.dados.ordens.some((o) => o.pedidoId === pedidoId && D.situacaoOrdem(o) !== 'aguardando')) return erro('A produção já começou este pedido. Fale com a produção antes de cancelar.');
    const ok = P.transacao((d) => {
      const x = d.pedidos.find((y) => y.id === pedidoId);
      x.status = 'cancelado';
      x.eventos.push({ tipo: 'cancelado', em: S.agoraIso() });
      d.ordens.filter((o) => o.pedidoId === pedidoId).forEach((o) => { o.status = 'cancelada'; });
    });
    if (ok && agendaRotina()) agendaRotina().producaoCancelada(pedidoId);
    return ok ? { ok: true } : erro(NAO_SALVOU);
  }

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
        const ped = x.pedidoId && x.origem !== 'massa_base' && d.pedidos.find((p) => p.id === x.pedidoId);
        const item = ped && ped.itens.find((i) => i.produtoId === x.produtoId);
        if (item && ordemComEstoque(x, d)) item.entrouEstoque = D.arred((item.entrouEstoque || 0) + x.quantidade);
      });
    }
  }

  /* =================== Reposição (P-76, resposta 9: automático, semiautomático ou manual, pela Ficha) =================== */
  function emReposicao(produtoId, d = P.dados) {
    return d.ordens.filter((o) => o.origem === 'reposicao' && o.produtoId === produtoId && o.status !== 'cancelada' && !o.estoqueLancado).reduce((s, o) => s + o.quantidade, 0);
  }
  /**
   * Produtos finais com estoque (Ficha: modelo "estoque") abaixo do mínimo, contando o livre e o que já está em reposição, no modo pedido
   * (D.reposicaoDoModo). Só os que podem ser pedidos (ficha completa, RN02). O produto base não entra: a quantidade dele vem dos pedidos
   * dos finais (P-72 resposta 1). Mínimo e máximo: os do cadastro do produto no Compras (fonte única, P-71).
   */
  function abaixoDoMinimo(modo) {
    return S.produzidos().filter(({ r, p }) => r.papel !== 'base' && D.comEstoqueDaRegra(r) && D.reposicaoDoModo(r) === modo && !motivoSemPedido(p.id) && p.estoqueMin != null && p.estoqueMin !== '').map(({ r, p }) => {
      const livre = D.arred(estoqueLivre(p.id) + emReposicao(p.id));
      return { produtoId: p.id, saldo: saldo(p.id), livre, minimo: Number(p.estoqueMin), maximo: p.estoqueMax == null || p.estoqueMax === '' ? null : Number(p.estoqueMax), quantidade: D.sugestaoReposicao(livre, r, p), setor: r.setorResponsavelNome || '' };
    }).filter((x) => x.quantidade > 0);
  }
  /** Semiautomático (e o produto sem o modo escolhido): a sugestão espera o aval. O manual não tem sugestão. */
  const sugestoesReposicao = () => abaixoDoMinimo('aval');
  /**
   * Automático: abaixo do mínimo, a ordem de reposição sai sozinha, para hoje, na janela sugerida (daqui a 1 hora, por 3 horas). Roda ao
   * abrir os Pedidos e o Mapa de produção e depois do abastecimento (quando o estoque baixa). Outro aparelho que já repôs não repete: o
   * que está em reposição é conferido de novo dentro da gravação.
   */
  function reporAutomatico() {
    const lista = abaixoDoMinimo('automatica').filter((x) => S.fichaPadrao(x.produtoId));
    if (!lista.length) return 0;
    const j = D.janelaSugerida(new Date(), 3);
    let criadas = 0;
    const ok = P.transacao((d) => lista.forEach((x) => {
      if (emReposicao(x.produtoId, d) > emReposicao(x.produtoId)) return;
      criarOrdem(d, { origem: 'reposicao', produtoId: x.produtoId, quantidade: x.quantidade, dataEntrega: S.hojeIso(), janelaDe: j.de, janelaAte: j.ate, aprovadoPor: 'automatico' });
      criadas++;
    }));
    return ok ? criadas : 0;
  }
  function aprovarReposicao({ produtoId, quantidade, dataEntrega, janelaDe, janelaAte, responsavelId }) {
    const motivo = motivoSemPedido(produtoId);
    if (motivo) return erro(motivo);
    if (!comEstoquePadrao(produtoId)) return erro('Este produto não trabalha com estoque (Ficha do Produto: modelo de pedido).');
    const m = D.validarQuantidade(quantidade, S.regra(produtoId));
    if (m) return erro(m);
    if (!S.fichaPadrao(produtoId)) return erro(S.nomeProduto(produtoId) + ' ainda não tem ficha técnica.');
    if (!dataEntrega) return erro('Informe o dia.');
    if (!janelaDe || !janelaAte || janelaAte <= janelaDe) return erro('Informe até quando precisa ficar pronto (de … até …).');
    if (!responsavelId) return erro('Escolha quem aprovou.');
    return P.transacao((d) => { criarOrdem(d, { origem: 'reposicao', produtoId, quantidade, dataEntrega, janelaDe, janelaAte, aprovadoPor: responsavelId }); }) ? { ok: true } : erro(NAO_SALVOU);
  }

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
    }) ? (reporAutomatico(), enviarEntradasHorario(), { ok: true, status: resultado }) : erro(NAO_SALVOU);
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
    }) ? { ok: true } : erro(NAO_SALVOU);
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
    }) ? { ok: true } : erro(NAO_SALVOU);
  }

  /* =================== Custos (C1–C5, aprovadas pelo Zé em 05/11/2026) =================== */
  function salvarParametros(entrada) {
    const p = {};
    for (const [k, rotulo] of [['horasMes', 'As horas por mês'], ['encargosPct', 'Os encargos'], ['precoKwh', 'O preço do kWh'], ['precoGasKg', 'O preço do gás']]) {
      const v = entrada[k];
      if (v == null || v === '') { p[k] = null; continue; }
      if (!(Number(v) >= 0)) return erro(rotulo + ' não pode ser negativo.');
      p[k] = Number(v);
    }
    if (p.horasMes != null && !(p.horasMes > 0)) return erro('As horas por mês devem ser maiores que zero.');
    return P.transacao((d) => { d.parametros = { ...p, atualizadoEm: S.agoraIso() }; }) ? { ok: true } : erro(NAO_SALVOU);
  }
  /* =================== Locais de produção e regra por vínculo (P-71 F2) =================== */
  function salvarLocalProducao(entrada) {
    const empresas = S.empresas();
    const l = {
      id: entrada.id || '', nome: texto(entrada.nome), localId: texto(entrada.localId), empresaId: texto(entrada.empresaId),
      modelo: entrada.modelo, atende: [...new Set((entrada.atende || []).filter(Boolean))], ativo: entrada.ativo !== false,
    };
    const msg = D.validarLocalProducao(l, { existentes: S.locaisProducao(), empresas });
    if (msg) return erro(msg);
    if (l.modelo === 'individual') l.atende = l.empresaId ? [l.empresaId] : [];
    const id = l.id || S.novoId('lp');
    const ok = P.transacao((d) => {
      const atual = d.locaisProducao.find((x) => x.id === id);
      if (atual) Object.assign(atual, l, { id, atualizadoEm: S.agoraIso() });
      else d.locaisProducao.push({ ...l, id, criadoEm: S.agoraIso() });
    });
    return ok ? { ok: true, id } : erro(NAO_SALVOU);
  }
  /** Produtos que dizem que são feitos neste local (configuração da Produção). */
  // Quem usa a cozinha: a Produção do Produto, que vem do servidor no resumo da Ficha.
  const usosDoLocalProducao = (id) => (window.CicluzFichasApi ? window.CicluzFichasApi.regras() : []).filter((r) => r.producao && r.producao.localProducaoId === id).map((r) => S.nomeProduto(r.produtoId));
  /** Excluir só o que ninguém usa; usado, a pessoa inativa (nada se perde). */
  function excluirLocalProducao(id) {
    const usos = usosDoLocalProducao(id);
    if (usos.length) return erro('Este local é usado por ' + usos.length + ' produto(s) (' + usos.slice(0, 3).join(', ') + (usos.length > 3 ? '…' : '') + '). Inative em vez de excluir.');
    return P.transacao((d) => { d.locaisProducao = d.locaisProducao.filter((x) => x.id !== id); }) ? { ok: true } : erro(NAO_SALVOU);
  }
  /** Regras por vínculo: { vinculo: 'transferencia' | 'compra_venda' | '' (a definir) }. Grava todas (o padrão vira escolha da pessoa). */
  function salvarRegrasVinculo(entrada) {
    const regras = {};
    for (const [k, v] of Object.entries(entrada || {})) {
      if (v && !D.TRATAMENTOS_VINCULO.some(([t]) => t === v)) return erro('Tratamento inválido para o vínculo ' + S.nomeVinculo(k) + '.');
      regras[k] = v || '';
    }
    return P.transacao((d) => { d.parametros = { ...(d.parametros || {}), regrasVinculo: regras, regrasAtualizadasEm: S.agoraIso() }; }) ? { ok: true } : erro(NAO_SALVOU);
  }
  const regrasVinculo = () => D.regrasVinculo(S.parametros().regrasVinculo);
  /** Equipe da produção (pendência (h) da P-71): { 'NOME DO CARGO': quantas pessoas }. Vazio = o cronograma não espera por gente. */
  function salvarEquipe(entrada) {
    const equipe = {};
    for (const [k, v] of Object.entries(entrada || {})) {
      if (v == null || v === '') continue;
      const n = Number(v);
      if (!(Number.isInteger(n) && n >= 0 && n <= 200)) return erro('A quantidade de pessoas de ' + k + ' deve ser um número inteiro (0 a 200).');
      if (n > 0) equipe[String(k).trim().toLocaleUpperCase('pt-BR')] = n;
    }
    return P.transacao((d) => { d.parametros = { ...(d.parametros || {}), equipe, equipeAtualizadaEm: S.agoraIso() }; }) ? { ok: true } : erro(NAO_SALVOU);
  }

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

  /** Margem do grupo: a mesma do cadastro de produtos do Compras (tabela fiscal do grupo). */
  function margemGrupo(prod) {
    const F = window.CicluzProdutoFiscal;
    const g = C().gruposMercadoria().find((x) => x.id === prod.grupoId);
    if (!F || !g) return null;
    const s = g.subgrupos.find((x) => x.id === prod.subgrupoId);
    return F.margemPadraoDoGrupo(F.TABELAS_EXEMPLO, F.grupoParaFiscal(F.TABELAS_EXEMPLO, g.nome, s ? s.nome : ''));
  }
  /** Custo da ficha para a quantidade (padrão: a quantidade-base), custo por unidade e valor sugerido. */
  /* ---------- Tabela TACO e nutrição da ficha (P-31) ---------- */
  /** Tabela em uso: a importada, se existir; senão, a oficial que vem no sistema (fonte única para Ingredientes e Fichas). */
  function tacoEmUso() {
    const d = S.taco.dados;
    if (Array.isArray(d.linhas) && d.linhas.length && Array.isArray(d.colunas) && d.colunas.length) return { nome: 'Tabela importada' + (d.nome ? ' (' + d.nome + ')' : ''), importada: true, porcao: '100 g', colunas: d.colunas, linhas: d.linhas };
    return window.CicluzTacoOficial || { nome: 'Tabela TACO não carregada', colunas: [], linhas: [] };
  }
  /** O ingrediente (TACO) de um produto: o ingrediente ativo que lista o produto em produtoIds (Zé, 30/11/2026). */
  const ingredienteDoProduto = (produtoId) => (P.dados.ingredientes || []).find((i) => i.ativo !== false && (i.produtoIds || []).includes(produtoId)) || null;
  /** Gramas de uma linha de ingrediente da ficha: kg/g direto; senão, pela unidade do produto ou pelo conteúdo de uma unidade. */
  function gramasDaLinha(x) {
    const kg = D.emKg(x.quantidade, x.unidade);
    if (kg > 0) return kg * 1000;
    const p = S.produto(x.produtoId);
    const q = D.converter(x.quantidade, x.unidade, p);
    if (q == null || !p) return null;
    const porUnidade = (qtd, un) => (un === 'KG' ? qtd * 1000 : un === 'G' ? qtd : null);
    const direto = porUnidade(q, p.unidade);
    if (direto != null) return direto;
    const conteudo = p.quantidadeIndividual > 0 ? porUnidade(p.quantidadeIndividual, p.unidadeIndividual) : null;
    return conteudo != null ? q * conteudo : null;
  }
  /** Estimativa nutricional por 100 g do produto pronto (só consulta). */
  function nutricaoDaFicha(ficha) {
    const T = window.CicluzTaco;
    if (!T) return { por100g: null, faltas: ['Tabela TACO'], totalG: 0 };
    const itens = T.itensDe(tacoEmUso());
    return D.nutricaoDaFicha(ficha, {
      pesoG: gramasDaLinha,
      valoresDe: (produtoId) => { const ing = ingredienteDoProduto(produtoId); const a = ing && ing.tacoCodigo != null ? T.porCodigo(itens, ing.tacoCodigo) : null; return a ? a.valores : null; },
      nomeDe: (produtoId) => S.nomeProduto(produtoId),
    });
  }

  function custoDaFicha(ficha, qtd) {
    const q = qtd || ficha.quantidadeBase;
    if (!(q > 0)) return null;
    const par = S.parametros();
    const cu = window.CicluzComprasServico.custoUnitario;
    const plano = D.planoDaFicha(ficha, q, S.bem, { formato: D.formatoDaRegra(S.regra(ficha.produtoId)), bens: S.patrimonio.dados.bens });
    const r = D.custoDoPlano(plano, {
      custoIngrediente: (x) => { const prod = S.produto(x.produtoId); const conv = D.converter(x.quantidade, x.unidade, prod); const c = prod ? cu(prod) : 0; return conv == null || !(c > 0) ? null : conv * c; },
      custoMinuto: (rec) => { const cg = S.cargo(rec.cargoKey, rec.cargoNome); return cg ? D.custoMinuto(cg.salario, par) : null; },
      precoEnergia: (tipo) => { const v = tipo === 'gas' ? par.precoGasKg : par.precoKwh; return v > 0 ? v : null; },
    });
    const prod = S.produto(ficha.produtoId) || {};
    const unitario = D.centavos(r.total / q);
    return { ...r, quantidade: q, unitario, sugerido: D.valorSugerido(unitario, prod.margem, margemGrupo(prod)) };
  }

  // Ações programadas da Agenda (P-53): o ato que deu certo conta para a tarefa ligada à tela que espera por ele.
  const contar = (acao, fn, quando = () => true) => (...a) => {
    const r = fn(...a);
    return window.CicluzAgendaRotina && quando(...a) ? window.CicluzAgendaRotina.contarSe(acao, r) : r;
  };

  window.CicluzProducaoServico = {
    motorDosItens, previaDoMotor, motivoSemPedido, cronogramaDoDia,
    salvarLocalProducao: contar('producao:salvar-local', salvarLocalProducao), excluirLocalProducao, usosDoLocalProducao,
    salvarRegrasVinculo: contar('producao:regras-vinculo', salvarRegrasVinculo), regrasVinculo, salvarEquipe: contar('producao:equipe', salvarEquipe),
    salvarParametros: contar('producao:parametros', salvarParametros), custoDaFicha, tacoEmUso, ingredienteDoProduto, nutricaoDaFicha,
    salvarBem, ligarUtensilioAosEquipamentos, conferirBem, nomeDaMaquina, definirNomeMaquina, bensParaEquipamento, excluirBem, alternarBem, baixarBem, usosDoBem, tiposDoBem, todosOsTipos, nomeDoTipo, usosDoTipo, salvarTipoDoBem, excluirTipoDoBem,
    gruposInvestimento, gruposDoBem, nomeDoGrupo, grupoDoTipo, tiposDoGrupo,
    salvarFicha: contar('producao:salvar-ficha', salvarFicha), duplicarFicha, definirPadrao, excluirFicha,
    salvarAgenda: contar('producao:agendar', salvarAgenda), encerrarAgenda, proximasDatas, cancelarData, processarAgendas,
    enviarPedido: contar('producao:enviar-pedido', enviarPedido), pedidoExtra: contar('producao:pedido-extra', pedidoExtra), cancelarPedido,
    marcarEtapa: contar('producao:concluir-etapa', marcarEtapa, (ordemId, numero, acao) => acao === 'concluir'),
    conferenciaDoPedido, abastecer: contar('producao:abastecer', abastecer), conferirNaLoja: contar('producao:conferir-loja', conferirNaLoja), fecharFolha,
    estoqueLivre, lancarEstoque, sugestoesReposicao, reporAutomatico, processarEstoquesHorario, enviarEntradasHorario, passouDoLimite, aprovarReposicao: contar('producao:aprovar-reposicao', aprovarReposicao), itensAConferir,
  };
})();
