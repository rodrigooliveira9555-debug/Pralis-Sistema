/*
 * Demonstração da Produção Inteligente (P-71) para apresentar ao Rodrigo — SÓ NA REVISÃO LOCAL (npm run demo).
 * Não está em dist/ nem no site publicado: o servidor local (tests/servidor.mjs) injeta este arquivo no index.html quando o
 * endereço tem ?demo=producao. Grava DADOS FICTÍCIOS no navegador do notebook (localhost), pelos mesmos serviços das telas.
 * Roda uma vez (marca cicluz-demo-producao-v1); para recomeçar do zero: http://localhost:8000/demo-producao.html?refazer=1
 */
(function () {
  'use strict';
  const MARCA = 'cicluz-demo-producao-v1';
  const PESSOAS = [{ id: 'demo-ana', nome: 'Ana (demonstração)' }, { id: 'demo-bruno', nome: 'Bruno (demonstração)' }, { id: 'demo-carla', nome: 'Carla (demonstração)' }];
  const pronto = () => window.CicluzProducaoServico && window.CicluzComprasDados && window.CicluzProducaoDados && window.CicluzLocationTree && window.CicluzEmpresa && window.CicluzAgendaDados && window.CicluzComprasUI && window.CicluzProdutoForm && window.PedidosTeste;

  function esperar(n = 0) {
    if (pronto()) return iniciar();
    if (n > 200) return console.warn('Demonstração: o sistema não terminou de carregar.');
    setTimeout(() => esperar(n + 1), 100);
  }

  function iniciar() {
    // Sem servidor não há Pessoas com Acesso: na demonstração, três pessoas fictícias pedem, aprovam e conferem.
    window.CicluzAgendaDados.pessoas = () => PESSOAS;
    let feito = false;
    try { feito = Boolean(localStorage.getItem(MARCA)); } catch (e) { feito = false; }
    if (feito) return;
    try { semear(); localStorage.setItem(MARCA, new Date().toISOString()); window.CicluzComprasUI.avisar('Dados de demonstração carregados (fictícios, só neste notebook).'); }
    catch (e) { console.error('Demonstração: falhou ao carregar os dados', e); window.CicluzComprasUI.avisar('Não foi possível carregar a demonstração: ' + e.message); }
  }

  const exigir = (r, oque) => { if (!r || r.erro) throw new Error(oque + ': ' + (r && r.erro)); return r; };

  function semear() {
    const C = window.CicluzComprasDados; const S = window.CicluzProducaoDados; const SV = window.CicluzProducaoServico;
    const hoje = S.hojeIso();
    const sub = (grupo) => { try { const g = (financialGroups.mercadorias || []).find((x) => x.id === grupo); return g && g.children && g.children[0] ? g.children[0].id : ''; } catch (e) { return ''; } };
    const canais = window.CicluzProdutoForm.canaisDeVenda();

    /* 1) Empresas (unidades) e produtos — fictícios. */
    C.transacao((d) => {
      d.empresas = [
        { id: 'emp-demo-matriz', vinculo: 'matriz', nomeFantasia: 'Padaria Modelo — Matriz', razaoSocial: 'Padaria Modelo Ltda (demonstração)', situacao: 'ativa' },
        { id: 'emp-demo-filial', vinculo: 'filial', nomeFantasia: 'Padaria Modelo — Filial Centro', razaoSocial: 'Padaria Modelo Ltda (demonstração)', situacao: 'ativa' },
        { id: 'emp-demo-franquia', vinculo: 'franquia', nomeFantasia: 'Franquia Bairro Novo', razaoSocial: 'Bairro Novo Pães Ltda (demonstração)', situacao: 'ativa' },
      ];
      const produto = (x) => d.produtos.push(C.normalizarProduto({ tipo: 'revenda', status: 'ativo', liberadoCompra: false, saldo: 0, ...x }));
      produto({ id: 'p-demo-massa', descricao: 'MASSA PÃO DE SAL (DEMO)', nomeCatalogo: 'MASSA PÃO DE SAL (DEMO)', grupoId: 'g11', subgrupoId: sub('g11'), unidade: 'KG' });
      produto({ id: 'p-demo-pao', descricao: 'PÃO DE SAL (DEMO)', nomeCatalogo: 'PÃO DE SAL (DEMO)', grupoId: 'g10', subgrupoId: sub('g10'), unidade: 'UN', quantidadeIndividual: 65, unidadeIndividual: 'G',
        estoqueMin: 120, estoqueMax: 480, saldo: 60, custo: 0.38, qtdEmbalagem: 1, precoVenda: 0.95, auto: false,
        precosCanal: Object.fromEntries(canais.slice(0, 3).map((c, i) => [c.id, [0.95, 1.30, 1.10][i]])) });
      produto({ id: 'p-demo-bisnaga', descricao: 'BISNAGA DE QUEIJO (DEMO)', nomeCatalogo: 'BISNAGA DE QUEIJO (DEMO)', grupoId: 'g10', subgrupoId: sub('g10'), unidade: 'UN', quantidadeIndividual: 65, unidadeIndividual: 'G', custo: 0.55, qtdEmbalagem: 1, precoVenda: 1.60, auto: false });
    });

    /* 2) Patrimônio: assadeiras (com equivalência) e máquinas com os ciclos da especificação. */
    const a35 = exigir(SV.salvarBem({ nome: 'Assadeira 35x70 (demo)', categoria: 'UTS', medidas: { largura: 35, comprimento: 70 } }), 'assadeira 35x70').id;
    const a60 = exigir(SV.salvarBem({ nome: 'Assadeira 60x70 (demo)', categoria: 'UTS', medidas: { largura: 60, comprimento: 70 }, equivalencias: [{ utensilioId: a35, quantidade: 2 }] }), 'assadeira 60x70').id;
    const maquina = (nome, ciclos, extra = {}) => exigir(SV.salvarBem({ nome, categoria: 'MAC', usadoNaProducao: true, ciclos, ...extra }), nome).id;
    const masseira = maquina('Masseira 40 kg (demo)', [{ tipo: 'discreto', unidade: 'KG', minimo: 3, maximo: 40, tempoMin: 12, tempoPor: 'ciclo' }], { energia: 'eletrica', potenciaW: 3000 });
    const forno = maquina('Forno turbo (demo)', [{ tipo: 'discreto', unidade: 'UTS', utensilioId: a60, minimo: 0.5, maximo: 8, tempoMin: 25, tempoPor: 'ciclo' }], { utensiliosIds: [a60, a35] });
    const divisora = maquina('Divisora (demo)', [{ tipo: 'discreto', unidade: 'UN', maximo: 30, tempoMin: 2, tempoPor: 'ciclo', pesoPecaMinG: 20, pesoPecaMaxG: 100 }]);
    const modeladora = maquina('Modeladora (demo)', [{ tipo: 'continuo', unidade: 'UN', maximo: 60, tempoMin: 1 }]);

    /* 3) Cozinha que atende as três unidades; regra por vínculo fica no padrão. */
    const localId = window.CicluzLocationTree.idPorNome('Operação de Loja') || (S.locais()[0] || {}).id || '';
    // Locais de produção: moram no servidor desde 08/12/2026 (tela nova); a demonstração, sem servidor, grava a cópia do aparelho.
    const cozinha = 'lp-demo-central';
    const LOCAIS = window.CicluzLocaisProducaoApi.CHAVE;
    localStorage.setItem(LOCAIS, JSON.stringify({ em: S.agoraIso(), empresaId: null, regras: {}, equipe: {}, locais: [{ id: cozinha, nome: 'Cozinha Central (demo)', localId, empresaId: 'emp-demo-matriz', modelo: 'unificada', atende: ['emp-demo-matriz', 'emp-demo-filial', 'emp-demo-franquia'], ativo: true }] }));

    /*
     * 4) Ficha do Produto (Etapa 1). Sem servidor na revisão local, a regra de pedido entra no resumo guardado no aparelho, no mesmo formato
     * que producao/fichas-api.js grava a partir de /api/fichas/resumo: massa (produto base, gerada com o pedido), pão (assadeira 60x70 com 30,
     * pedido de 30 em 30, do estoque) e bisnaga (35x70 com 15, de 15 em 15, direto da produção). Forno de 8 assadeiras 60x70 (16 de 35x70).
     * A ficha técnica de cada um vem no passo 5, então a situação já entra "completa" (no servidor, ela é calculada).
     */
    const regra = (x) => ({ situacaoFicha: 'completa', montagem: false, baseDoEstoque: null, baseProdutoId: null, unidade: 'un', minimo: null, multiplo: false, maximo: null,
      utensilioPadraoId: null, porUtensilio: null, utensiliosPorCiclo: null, capacidadeHora: null, modelo: null, modoEstoque: null, versaoProducao: null, estoquesHorario: [], ...x });
    // MER - Produção do Produto (no servidor, tabela produtos_producao; chega no resumo): a cozinha, a conferência e o que muda por unidade.
    const producao = (conferencia, porUnidade = {}) => ({ producao: { localProducaoId: cozinha, localEstoqueId: null, conferencia, porUnidade } });
    localStorage.setItem(window.CicluzFichasApi.CHAVE, JSON.stringify({ em: new Date().toISOString(), regras: [
      regra({ produtoId: 'p-demo-massa', nome: 'MASSA PÃO DE SAL (DEMO)', papel: 'base', unidade: 'kg', equipamentoId: masseira, ...producao('nenhuma') }),
      regra({ produtoId: 'p-demo-pao', nome: 'PÃO DE SAL (DEMO)', papel: 'final', equipamentoId: forno, minimo: 30, multiplo: true, utensilioPadraoId: a60, porUtensilio: 30, utensiliosPorCiclo: 8, modelo: 'estoque', ...producao('1', { 'emp-demo-franquia': { comEstoque: false, conferencia: '2' } }) }),
      regra({ produtoId: 'p-demo-bisnaga', nome: 'BISNAGA DE QUEIJO (DEMO)', papel: 'final', equipamentoId: forno, minimo: 15, multiplo: true, utensilioPadraoId: a35, porUtensilio: 15, utensiliosPorCiclo: 16, modelo: 'direto', ...producao('nenhuma') }),
    ] }));

    /* 5) Fichas: massa base, pão e bisnaga (mesma massa), com cargos, níveis e o equipamento principal. */
    const cargo = (re) => S.cargos().find((c) => re.test(c.nome)) || null;
    const padeiro = cargo(/^padeiro$/i); const ajudante = cargo(/^ajudante$/i);
    const quem = (c, nivel, alt) => ({ cargoKey: c ? c.key : '', cargoNome: c ? c.nome : '', nivel, cargosAlternativos: alt ? [{ cargoKey: alt.key, cargoNome: alt.nome }] : [] });
    // A ficha técnica mora no servidor desde a Ficha Técnica nova (Bloco C, C2); a demonstração, sem servidor, grava a cópia do aparelho
    // (producao/fichas-tecnicas-api.js), convertida pela mesma regra da cópia do servidor.
    const fichasDemo = [];
    const fichaDemo = (f) => { fichasDemo.push({ id: 'ft-demo-' + fichasDemo.length, ...f }); return { ok: true }; };
    exigir(fichaDemo({ produtoId: 'p-demo-massa', nome: 'Massa do pão de sal', padrao: true, quantidadeBase: 40, rendimentoBruto: 40, rendimentoLiquido: 40, etapas: [
      { processo: 'pre-pesar', ingredientes: [{ produtoId: 'p-farinha', quantidade: 25, unidade: 'KG' }], recursos: [{ patrimonioId: '', tempoMin: 10, acompanhamento: 1, ...quem(ajudante, 'iniciante') }] },
      { processo: 'misturar', ingredientes: [], recursos: [{ patrimonioId: masseira, tempoMin: 12, acompanhamento: 1, principal: true, ...quem(padeiro, 'intermediario') }] },
    ] }), 'ficha da massa');
    exigir(fichaDemo({ produtoId: 'p-demo-pao', nome: 'Do zero', padrao: true, quantidadeBase: 240, pesoUnitarioG: 65, massaBaseId: 'p-demo-massa', porcaoG: 50, rendimentoBruto: 15.6, rendimentoLiquido: 13.8, etapas: [
      { processo: 'misturar', parte: 'massa', ingredientes: [{ produtoId: 'p-demo-massa', quantidade: 15.6, unidade: 'KG' }], recursos: [
        { patrimonioId: divisora, tempoMin: 1, acompanhamento: 1, ...quem(ajudante, 'iniciante') },
        { patrimonioId: modeladora, tempoMin: 15, acompanhamento: 1, ...quem(padeiro, 'intermediario', ajudante) }] },
      { processo: 'armazenar', ingredientes: [], recursos: [{ patrimonioId: '', tempoMin: 60, acompanhamento: 0 }] },
      { processo: 'assar', ingredientes: [], recursos: [{ patrimonioId: forno, tempoMin: 25, acompanhamento: 0.2, principal: true, ...quem(padeiro, 'intermediario') }] },
    ] }), 'ficha do pão');
    exigir(fichaDemo({ produtoId: 'p-demo-bisnaga', nome: 'Bisnaga de queijo', padrao: true, quantidadeBase: 30, pesoUnitarioG: 65, massaBaseId: 'p-demo-massa', etapas: [
      { processo: 'misturar', parte: 'massa', ingredientes: [{ produtoId: 'p-demo-massa', quantidade: 1.95, unidade: 'KG' }], recursos: [{ patrimonioId: modeladora, tempoMin: 5, acompanhamento: 1, ...quem(padeiro, 'intermediario', ajudante) }] },
      { processo: 'assar', ingredientes: [], recursos: [{ patrimonioId: forno, tempoMin: 25, acompanhamento: 0.2, principal: true, ...quem(padeiro, 'intermediario') }] },
    ] }), 'ficha da bisnaga');
    const FT = window.CicluzFichaTecnica;
    const fichasTecnicas = fichasDemo.map((a) => {
      const f = FT.fichaDeAntes(a, { catalogo: S.processos(), produtoExiste: () => true, bemExiste: () => true, localExiste: () => true });
      f.etapas = FT.sincronizarAutomaticas(f.etapas, f.estrutura, (id) => ({ id, nome: S.nomeProduto(id), base: id === 'p-demo-massa' }), (t) => f.id + '-' + t);
      return { ...f, versao: 1 };
    });
    localStorage.setItem(window.CicluzFichasTecnicasApi.CHAVE, JSON.stringify({ em: S.agoraIso(), empresaId: null, fichas: fichasTecnicas }));

    /* 6) Equipe (o custo e a nutrição da ficha são calculados no servidor, Bloco C, C3; a demonstração local não os mostra). */
    const equipe = {}; if (padeiro) equipe[padeiro.nome.toLocaleUpperCase('pt-BR')] = 1; if (ajudante) equipe[ajudante.nome.toLocaleUpperCase('pt-BR')] = 2;
    localStorage.setItem(LOCAIS, JSON.stringify({ ...JSON.parse(localStorage.getItem(LOCAIS)), equipe }));

    /* 7) Pedidos: um agendado da Filial "para fazer" (para enviar ao vivo) e um extra da Franquia já na produção. */
    // A Agenda de Produção é tela nova (React) e o pedido agendado nasce no servidor (P-97, entrega 6, parte 3). A demonstração local (sem
    // servidor) põe o agendamento e o pedido "para fazer" que ele gera direto, no mesmo formato.
    const amanha = window.CicluzComprasDominio.isoData(window.CicluzComprasDominio.somarDias(new Date(), 1));
    exigir(S.producao.transacao((d) => {
      d.agendas.push({ id: 'agp-demo', status: 'ativa', produtoIds: ['p-demo-pao', 'p-demo-bisnaga'], quantidades: { 'p-demo-pao': 240, 'p-demo-bisnaga': 30 }, inicio: hoje, hora: '00:00', regra: { tipo: 'diaria' }, termino: { tipo: 'nunca' }, excecoes: {},
        janelaDe: '06:00', janelaAte: '08:00', entrega: 'seguinte', responsavelId: 'demo-ana', unidadeId: 'emp-demo-filial' });
      d.ocorrencias.push({ id: 'ocp-demo', agendaId: 'agp-demo', previsto: hoje, data: hoje, hora: '00:00', pedidoId: 'pp-demo-agenda' });
      d.pedidos.push({ id: 'pp-demo-agenda', numero: 1, origem: 'agendamento', agendaId: 'agp-demo', status: 'rascunho', dataEntrega: amanha, janelaDe: '06:00', janelaAte: '08:00',
        responsavelId: 'demo-ana', unidadeId: 'emp-demo-filial', itens: [{ produtoId: 'p-demo-pao', quantidade: 240 }, { produtoId: 'p-demo-bisnaga', quantidade: 30 }], criadoEm: S.agoraIso(), eventos: [] });
    }) ? { ok: true } : { erro: 'não salvou' }, 'agendamento');
    const hora = (h) => String(Math.min(23, h)).padStart(2, '0') + ':00';
    const agora = new Date().getHours();
    // Janela de 2 horas que cabe no dia mesmo à noite (depois das 21h, de 21:00 às 23:00).
    // O pedido extra é do servidor (P-97, entrega 6, parte 4); sem servidor aqui, o mesmo planejamento no navegador (tests/servidor.mjs).
    exigir(window.PedidosTeste.pedidoExtra({ dataEntrega: hoje, janelaDe: hora(Math.min(agora + 2, 21)), janelaAte: hora(Math.min(agora + 4, 23)), itens: [{ produtoId: 'p-demo-pao', quantidade: 480 }], responsavelId: 'demo-bruno', unidadeId: 'emp-demo-franquia', observacao: 'Pedido de demonstração' }), 'pedido extra');
  }

  if (document.readyState === 'complete') esperar(); else window.addEventListener('load', () => esperar());
})();
