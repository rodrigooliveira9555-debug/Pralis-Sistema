/*
 * Saídas › Lançamentos: DES - Despesas, MER - Mercadorias e RET - Retiradas (24/11/2026, pedido do Washington).
 * Uma janela de lançamento para CADA categoria. Desde 14/12/2026 (Rodrigo, "Lançamentos no padrão de referência", DESIGN_SYSTEM.md) as três seguem o
 * Novo cliente: o valor num cartão branco colado na faixa do cabeçalho, com a calculadora da Nova Transferência dentro (a conta é a mesma, em centavos);
 * logo abaixo o quadro "Anexar" com o botão Foto (Despesa e Mercadoria; a Retirada nunca teve fotos); depois um quadro compras-fieldset por assunto,
 * com o nome dentro do campo, chave em pílula, escolha curta em barra e data na folha de baixo. As peças vêm de window.CicluzTransferencias
 * (calculadora, quadroAnexar, padrao) e de compras/ui.js. Os campos são os do "+ NOVO → Saídas" do sistema principal (PROJECT_BRAIN/16); a Retirada é a
 * versão enxuta (sem documento fiscal, pagamento, vencimento nem discriminação).
 * Dados: API do servidor (/api/lancamentos/...), não o localStorage. A conta de dinheiro é a do servidor (regras.js, gerado de
 * servidor/shared/src/lancamentos): o que a tela mostra é o que o servidor grava.
 * CAMPOS SÓ DE TELA (25/11/2026, pedido do Washington; PROJECT_BRAIN/11 P-47): o credor Fornecedor e o Sócio, as duas fotos e o bloco "Discriminar
 * com a Octad Lumi". A tela mostra, avisa que não grava e o Salvar repete o aviso quando algum deles foi preenchido. O credor COLABORADOR da Despesa
 * é gravado desde 15/12/2026 (migration 0087, P-98 item 5): é o que a DES - Despesas Colaboradores lista (dp/despesas-colaboradores.js).
 * Linhas que aparecem e somem (data do pagamento, itens, recorrência) entram e saem do quadro; nenhuma usa o atributo hidden (a linha tem display:flex).
 */
(function () {
  'use strict';
  const U = window.CicluzComprasUI; const R = window.CicluzLancamentosRegras; const D = window.CicluzComprasDominio; const Sync = window.CicluzSync;
  if (!U || !R || !D || !Sync) return;
  const { el, botao, entrada, seletor } = U;

  const CATEGORIAS = {
    despesas: { indice: 2, titulo: 'DES - Despesas', singular: 'Despesa', caminho: 'Saídas · Despesas / Lançamentos / DES - Despesas', corTexto: '#9c1c1c' },
    mercadorias: { indice: 3, titulo: 'MER - Mercadorias', singular: 'Mercadoria', caminho: 'Saídas · Mercadorias / Lançamentos / MER - Mercadorias', corTexto: '#12672e' },
    retiradas: { indice: 4, titulo: 'RET - Retiradas', singular: 'Retirada', caminho: 'Saídas · Retiradas / Lançamentos / RET - Retiradas', corTexto: '#174ca1' },
  };
  // Cor da origem (a mesma do menu da tela inicial).
  const corDe = (cat) => (typeof menuColor !== 'undefined' && menuColor[CATEGORIAS[cat].indice]) || '#7c3aed';
  const pode = (chave) => Boolean(window.CicluzSessao && window.CicluzSessao.perfil && (window.CicluzSessao.perfil.permissoes || []).includes(chave));
  const TIPOS = [['valor', 'R$'], ['percentual', '%']];
  // Tipos de credor de cada categoria (principal: utils/credor-categoria.ts). Despesa: credor opcional; Mercadoria e Retirada: obrigatório no principal.
  const CREDORES = {
    despesas: [['fornecedor', 'Fornecedor'], ['colaborador', 'Colaborador']],
    mercadorias: [['fornecedor', 'Fornecedor']],
    retiradas: [['fornecedor', 'Fornecedor'], ['socio', 'Sócio ou Gestor']],
  };
  const porNome = (a, b) => a[1].localeCompare(b[1], 'pt-BR');
  // Fornecedor: cadastro de Compras (por id). Colaborador: cadastro de pessoas deste aparelho (por id). Sócio ou Gestor: o cadastro ainda não existe (P-47).
  function listaDeCredores(tipo) {
    try {
      if (tipo === 'fornecedor') return window.CicluzComprasDados.dados.fornecedores.filter((f) => f.situacao !== 'inativo').map((f) => [f.id, f.nome]).sort(porNome);
      if (tipo === 'colaborador') return window.CicluzPeople.selectable().filter((p) => p.active !== false).map((p) => [p.id, p.name]).sort(porNome);
    } catch (e) { /* sem o cadastro neste aparelho */ }
    return [];
  }
  const AVISO_NAO_GRAVA = {
    despesas: 'O credor Colaborador é gravado. Fornecedor, fotos e leitura por IA ainda não (em construção); o resto do lançamento é salvo normalmente.',
    mercadorias: 'Fornecedor, fotos e leitura por IA ainda não são gravados (em construção). O resto do lançamento é salvo normalmente.',
    retiradas: 'O credor ainda não é gravado (em construção). O resto do lançamento é salvo normalmente.',
  };
  // Só o Colaborador da Despesa vai para o servidor (0087), e só quem tem acesso ao DP liga a despesa a alguém e vê de quem ela é (Marco,
  // 15/12/2026; a mesma regra do servidor: administrador, pessoas_visualizar ou pessoas_editar).
  const podeDp = () => Boolean(window.CicluzSessao && window.CicluzSessao.perfil && (window.CicluzSessao.perfil.papel === 'administrador' || pode('pessoas_visualizar') || pode('pessoas_editar')));
  const credorGravado = (cat, tipo) => cat === 'despesas' && tipo === 'colaborador' && podeDp();
  const FREQUENCIAS = [['dia', 'Todo dia'], ['semana', 'Toda semana'], ['quinzena', 'A cada 15 dias'], ['mes', 'Todo mês'], ['trimestre', 'A cada 3 meses'], ['ano', 'Todo ano']];
  const DIAS = [[1, 'Sg', 'Segunda'], [2, 'Te', 'Terça'], [3, 'Qa', 'Quarta'], [4, 'Qi', 'Quinta'], [5, 'Sx', 'Sexta'], [6, 'Sa', 'Sábado']];
  const casas = (tipo) => (tipo === 'percentual' ? 4 : 2); // R$ = 2; % = 4 (como no principal)
  const reais = (centavos) => D.moeda(centavos / 100);

  /* ---------------------------------------------------------------- API ---------------------------------------------------------------- */
  const mensagemDe = (e) => {
    if (e && e.codigo === 'VALIDATION_ERROR' && Array.isArray(e.detalhes) && e.detalhes.length) return e.detalhes.map((d) => d.mensagem).join(' · ');
    return (e && e.message) || 'Não foi possível salvar. Tente de novo.';
  };
  async function carregarCadastros(cat) {
    const [g, c] = await Promise.all([Sync.api('/financeiro/grupos?colecao=' + cat), Sync.api('/contas')]);
    const pais = new Map(g.grupos.filter((x) => !x.paiId).map((x) => [x.itemId, x.nome]));
    return {
      grupos: g.grupos.filter((x) => x.ativo).map((x) => [x.itemId, x.paiId ? (pais.get(x.paiId) || '') + ' › ' + x.nome : x.nome]),
      contas: c.contas.filter((x) => x.situacao === 'ATIVA').map((x) => [x.nome, x.nome]),
    };
  }

  /* ---------------------------------------------------------------- Entrada ---------------------------------------------------------------- */
  // O cartão (DES, MER ou RET) abre direto o formulário da categoria (pedido do Washington, 24/11/2026): sem lista no meio.
  // opcoes.credor ({ tipo, id }): a janela já abre com o credor escolhido (a "Nova despesa" da DES - Despesas Colaboradores).
  function abrir(cat, opcoes) {
    if (!CATEGORIAS[cat]) return console.warn('Lançamentos: categoria não encontrada', cat);
    return abrirFormulario(cat, null, opcoes || {});
  }
  // Abre um lançamento já gravado (para a lista ou o relatório que vier a chamar).
  async function editar(cat, id) {
    try { const l = await Sync.api('/lancamentos/item/' + id); abrirFormulario(cat, l); } catch (e) { U.avisar((e && e.message) || 'Não foi possível abrir o lançamento.'); }
  }

  /* ---------------------------------------------------------------- Janela de edição ---------------------------------------------------------------- */
  // ajuste e totalInformado (Nova Mercadoria em blocos): '' | 'desconto' | 'acrescimo' e o valor total do item já com o desconto ou o acréscimo; só de tela, viram o desconto no total (R$) ao gravar.
  const novoItem = () => ({ descricao: '', quantidade: '1', valorUnitario: '', descontoTipo: '', descontoValor: '', descontoTotalTipo: '', descontoTotalValor: '', grupoId: '', ajuste: '', totalInformado: '' });
  const itemDeApi = (i) => ({
    descricao: i.descricao, quantidade: R.apiParaDinheiro(i.quantidade), valorUnitario: R.apiParaDinheiro(i.valorUnitario),
    descontoTipo: i.descontoTipo || '', descontoValor: R.apiParaDinheiro(i.descontoValor), descontoTotalTipo: i.descontoTotalTipo || '',
    descontoTotalValor: R.apiParaDinheiro(i.descontoTotalValor), grupoId: i.grupoId || '', ajuste: i.descontoTipo || i.descontoTotalTipo ? 'desconto' : '', totalInformado: '',
  });
  const itensParaApi = (itens) => itens.map((i) => ({
    descricao: i.descricao.trim(), quantidade: R.numeroParaApi(i.quantidade, 3), valorUnitario: R.numeroParaApi(i.valorUnitario, 4) ?? '0',
    descontoTipo: i.descontoTipo || null, descontoValor: i.descontoTipo ? R.numeroParaApi(i.descontoValor, casas(i.descontoTipo)) : null,
    descontoTotalTipo: i.descontoTotalTipo || null, descontoTotalValor: i.descontoTotalTipo ? R.numeroParaApi(i.descontoTotalValor, casas(i.descontoTotalTipo)) : null,
    grupoId: i.grupoId || null,
  }));

  async function abrirFormulario(cat, lanc, opcoes = {}) {
    // As peças do lançamento (cartão do valor, quadro Anexar e as linhas do padrão) moram na tela de Transferências (carrega depois desta, por isso só aqui são lidas).
    const T = window.CicluzTransferencias;
    if (!T || !T.padrao) return U.avisar('A tela não carregou por completo. Recarregue a página.');
    const P = T.padrao; const ICONE = T.pecas.ICONE;
    let cadastros;
    try { cadastros = await carregarCadastros(cat); } catch (e) { return U.avisar((e && e.message) || 'Não foi possível carregar contas e grupos.'); }
    const C = CATEGORIAS[cat]; const criando = !lanc; const retirada = cat === 'retiradas';
    // Nova Mercadoria em 4 blocos (Rodrigo, 14/12/2026): Anexar, Pagamento, Fornecedor e Produtos. As outras categorias seguem como estavam.
    const emBlocos = cat === 'mercadorias';
    const TIPOS_DOC = [['produto', 'Produto'], ['ambos', 'Prod. + Serviço']]; // na Mercadoria só estas duas (Rodrigo, 14/12/2026); a Despesa terá Serviço e Serviço + Produto
    const texto2 = (centavos) => Math.floor(centavos / 100) + ',' + String(centavos % 100).padStart(2, '0'); const pct = (parte, todo) => (todo > 0 ? (parte / todo * 100).toFixed(2).replace('.', ',') + '%' : '—');
    const centavosDe = (txt) => { const v = R.dinheiroParaApi(String(txt || '').replace(/[^\d.,]/g, '')); return v ? R.paraCentavos(v) : null; }; /* o campo de dinheiro escreve "R$ 110,00": o R$ e o espaço saem antes da leitura */ const FORMAS = [['avista', 'À vista'], ['prazo', 'A prazo']];
    // O campo de dinheiro escreve o "R$ 0,00" DEPOIS de quem ouve a digitação: a leitura espera a máscara terminar (senão lê "R$ 0,011" e acusa valor inválido).
    const depoisDaMascara = (fn) => () => setTimeout(fn, 0);
    const barraSolta = (sel, nome) => { const b = U.barraDeEscolha(sel); b.classList.add('barra-24'); b.setAttribute('aria-label', nome); return b; };
    // Barra de 24 na frente do nome (Rodrigo, 14/12/2026): escolhido, o nome encolhe e a escolha aparece embaixo dele (como no campo preenchido);
    // tocar de novo na opção marcada desmarca (desmarca = true): o nome volta a ficar grande e a barra toda cinza.
    const barraNaLinha = (linha, sel, desmarca) => {
      linha.classList.add('barra-na-linha'); const escolhido = el('span', 'compras-barra-valor'); escolhido.setAttribute('aria-hidden', 'true'); linha.querySelector('.compras-rotulo').after(escolhido);
      const pintar = () => { const o = sel.options[sel.selectedIndex]; escolhido.textContent = o ? o.textContent : ''; linha.classList.toggle('tem-valor', !!o); };
      sel.addEventListener('change', pintar); pintar();
      if (desmarca) linha.addEventListener('click', (e) => { const b = e.target.closest('.compras-barra-opcao'); if (!b || b.disabled || b.getAttribute('aria-checked') !== 'true') return; e.stopPropagation(); sel.selectedIndex = -1; sel.dispatchEvent(new Event('change')); }, true);
      return linha;
    };
    const hoje = R.diaNegocio(new Date());
    const pago0 = Boolean(lanc && lanc.dataPagamento);
    const somenteLeitura = pago0 && !pode('lancamentos_editar_pago');
    const itens = (lanc && lanc.itens ? lanc.itens : []).map(itemDeApi);
    const estado = { notaAjuste: lanc && lanc.descontoGeralTipo ? 'desconto' : '', notaValor: '', notaTodos: lanc && lanc.descontoGeralTipo ? 'todos' : '', notaItens: new Set(), discriminar: itens.length > 0, itens, descontoTipo: (lanc && lanc.descontoGeralTipo) || '', descontoValor: lanc ? R.apiParaDinheiro(lanc.descontoGeralValor) : '', linhaComErro: null };
    let reabrir = false; let criarNova = false;
    let anexar = null; let fotoA = null; let fotoB = null; let credorEscolhido = null; let tipoDoCredor = () => ''; let divergencia = () => '';
    // Registro antigo com conta ou grupo que saiu da lista: continua aparecendo para não perder o vínculo.
    const comAtual = (lista, v) => (v && !lista.some(([x]) => x === v) ? [...lista, [v, v]] : lista);
    // Escolha de arquivo: a linha mostra o nome do arquivo e, na ponta, o redondo que abre o seletor. O input escondido vai no quadro, fora da linha.
    function linhaDeArquivo(rotulo) {
      const input = entrada('file'); input.accept = 'image/*,application/pdf,.xml'; input.hidden = true;
      const l = P.linhaDeAcao(rotulo, ICONE.clipe, rotulo + ': escolher o arquivo', () => input.click());
      l.resumo.textContent = 'Nenhum arquivo';
      input.addEventListener('change', () => { l.resumo.textContent = input.files.length ? input.files[0].name : 'Nenhum arquivo'; });
      return { no: l.no, input };
    }

    U.dialogo({
      titulo: (criando ? 'Nova ' : 'Editar ') + C.singular, subtitulo: C.caminho + (lanc && lanc.recorrenciaOrdem ? ' · ocorrência ' + lanc.recorrenciaOrdem + ' da série' : ''),
      largo: true, padrao: true, classe: 'compras-form-padrao lancamento-tela', cor: corDe(cat), corTexto: C.corTexto, rotuloSalvar: 'Salvar',
      aoFechar: () => { if (reabrir) abrirFormulario(cat, null, opcoes); }, // "Salvar e criar": a próxima nasce com o mesmo credor pronto (Despesas Colaboradores)
      montar: (form, dlg) => {
        // As linhas que entram depois (data do pagamento, itens, recorrência) pedem a repintura do nome dentro do campo (U.rotuloNoCampo ouve o formulário).
        const repintar = () => form.dispatchEvent(new Event('focusout'));
        T.subirAoAbrir(form); // a linha que abre para baixo sobe até 1/5 da área (peça comum das quatro telas de lançamento)

        /* Valor: a calculadora no cartão branco colado na faixa (a mesma da Nova Transferência). Mostra o total (valor + juros − desconto geral) embaixo do valor. */
        const resumoValor = el('p', 'lancamento-valor-resumo'); resumoValor.setAttribute('role', 'status');
        // Valor de cima diferente da soma dos itens (Rodrigo, 14/12/2026): no pé do cartão, a diferença e o botão "Aplicar o valor dos itens" (um toque e o valor passa a ser a soma).
        const aplicarTexto = el('span', 'lancamento-aplicar-texto'); const aplicarBtn = el('button', 'btn acao-com-circulo acao-do-quadro lancamento-aplicar-botao'); aplicarBtn.type = 'button'; aplicarBtn.append(el('span', null, 'Aplicar o valor dos itens')); aplicarBtn.insertAdjacentHTML('beforeend', '<svg class="footer-action-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="m5 12 5 5 9-10"/></svg>');
        const aplicarBox = el('div', 'lancamento-aplicar'); aplicarBox.hidden = true; aplicarBox.setAttribute('role', 'status'); aplicarBox.append(aplicarTexto, aplicarBtn);
        aplicarBtn.onclick = () => { const p = previa(); calc.definir(calc.centavos() + p.diferenca); };
        const calc = T.calculadora('Valor da ' + C.singular.toLowerCase() + ' *', { inicial: lanc ? R.paraCentavos(lanc.valorOriginal) : 0, aoMudar: () => recalcular(), extra: [resumoValor], depois: [aplicarBox] });
        // O valor segue para a conta e para o servidor pelo MESMO caminho de antes (o texto "1234,56" lido por R.dinheiroParaApi): a calculadora só troca o jeito de digitar.
        const valor = { get value() { const c = calc.centavos(); return c > 0 ? Math.floor(c / 100) + ',' + String(c % 100).padStart(2, '0') : ''; } };

        /* Campos */
        // Nos blocos: a chave "Juros / Encargos" (Sim / Não) e, com Sim, a escolha R$ ou %. Para quem lê (.value), sem juros continua ''.
        let jurosLigado = Boolean(lanc && lanc.jurosTipo);
        // Nos blocos o juros vem do VALOR TOTAL PAGO (Rodrigo, 14/12/2026): juros = total pago − valor; grava como juros em R$. A tela mostra o valor e a porcentagem.
        const totalPago = entrada('text', '', { inputMode: 'decimal', placeholder: '0,00' });
        const jurosTipo = emBlocos ? { no: null, get value() { return jurosLigado && jurosValor.value ? 'valor' : ''; }, addEventListener: () => {} }
          : P.barra('Tipo do juros', TIPOS, (lanc && lanc.jurosTipo) || '', null, 'Sem juros', true);
        const jurosCalculado = P.leitura('Juros / encargos', ''); const linhaTotalPago = P.campo('Valor total pago (R$)', totalPago);
        let erroJuros = '';
        const jurosValor = entrada('text', lanc && lanc.jurosTipo ? R.apiParaDinheiro(lanc.jurosValorInformado) : '', { inputMode: 'decimal', placeholder: '0,00' });
        const dataRef = P.data('Data Lançamento *', (lanc && lanc.dataReferencia) || hoje);
        const docData = P.data('Data do documento fiscal', (lanc && lanc.dataDocumentoFiscal) || '');
        const docNumero = entrada('text', (lanc && lanc.numeroDocumentoFiscal) || '', { maxLength: 60 });
        const grupo = seletor(comAtual(cadastros.grupos, lanc && lanc.grupoId), (lanc && lanc.grupoId) || '', 'Sem grupo');
        const conta = seletor(comAtual(cadastros.contas, lanc && lanc.contaNome), (lanc && lanc.contaNome) || '', 'Sem conta');
        const obs = entrada('text', (lanc && lanc.observacao) || '', { maxLength: 500, placeholder: 'Ex.: conta de luz de novembro' });
        const venc = P.data('Vencimento *', (lanc && lanc.dataVencimento) || hoje);
        const dataPag = P.data('Data', (lanc && lanc.dataPagamento) || '');
        const linhaJurosValor = P.campo('Juros (R$)', jurosValor);

        /* Prévia: a mesma conta do servidor */
        const avisoSoma = el('p', 'profiles-error'); avisoSoma.setAttribute('role', 'status');
        const totaisLinha = [];
        const discriminando = () => !retirada && estado.discriminar && estado.itens.length > 0;
        const descontoGeralApi = () => (estado.descontoTipo ? R.numeroParaApi(estado.descontoValor, casas(estado.descontoTipo)) : null);
        function previa() {
          const v = R.dinheiroParaApi(valor.value) || '0';
          const calculo = discriminando() ? R.calcularDiscriminacao({ itens: itensParaApi(estado.itens).map((i) => ({ ...i, quantidade: i.quantidade ?? 1 })), descontoGeralTipo: estado.descontoTipo || null, descontoGeralValor: descontoGeralApi() }) : null;
          const juros = R.jurosCentavos({ valorOriginal: v, jurosTipo: jurosTipo.value || null, jurosValorInformado: jurosTipo.value ? R.numeroParaApi(jurosValor.value, casas(jurosTipo.value)) : null });
          const desconto = calculo ? calculo.descontoGeralCentavos : 0;
          const valorC = R.paraCentavos(v);
          return { total: Math.max(0, valorC + juros - desconto), desconto, juros, linhas: calculo ? calculo.itens.map((i) => i.valorTotalCentavos) : [], diferenca: calculo ? calculo.totalItensCentavos - valorC : 0 };
        }
        let itemAberto = null; let itemNovo = false; let rascunho = null; // o item que está aberto na lista (Nova Mercadoria em blocos)
        let aoRecalcular = null; // a lista dos itens e o desconto da nota (Nova Mercadoria em blocos) acompanham cada conta
        function recalcular() {
          if (emBlocos) {
            // total pago − valor = juros (em R$); menor que o valor não é juros: avisa e não deixa salvar.
            const v = calc.centavos(); const t = jurosLigado ? centavosDe(totalPago.value) : null; const j = t === null ? 0 : t - v;
            jurosValor.value = j > 0 ? texto2(j) : ''; erroJuros = jurosLigado && totalPago.value.trim() && (t === null || j < 0) ? (t === null ? 'Valor total pago inválido. Use 1.234,56.' : 'O valor total pago é menor que o valor da mercadoria.') : '';
            jurosCalculado.valor.textContent = erroJuros || (j > 0 ? reais(j) + ' · ' + pct(j, v) : '—');
          }
          const p = previa();
          const como = p.desconto ? 'valor + juros − desconto geral (' + reais(p.desconto) + ')' : jurosTipo.value ? 'valor + juros' : '';
          resumoValor.textContent = p.total ? 'Total ' + reais(p.total) + (como ? ' · ' + como : '') : '';
          totaisLinha.forEach((no, i) => { no.value = reais(p.linhas[i] || 0); });
          if (aoRecalcular) aoRecalcular(p);
          // D5: a soma dos itens (sem o desconto geral) tem de bater com o Valor.
          avisoSoma.textContent = discriminando() && p.diferenca !== 0 ? 'A soma dos itens ' + (p.diferenca > 0 ? 'excede' : 'não alcança') + ' o valor em ' + reais(Math.abs(p.diferenca)) + '. Só dá para salvar quando bater.' : '';
          const falta = emBlocos && discriminando() && p.diferenca !== 0 && itemAberto === null && p.linhas.length > 0;
          aplicarBox.hidden = !falta; if (falta) aplicarTexto.textContent = 'Itens somam ' + reais(calc.centavos() + p.diferenca) + ' · diferença de ' + reais(Math.abs(p.diferenca));
        }
        const pintarJuros = () => {
          const texto = jurosTipo.value === 'percentual' ? 'Juros (%)' : 'Juros (R$)';
          linhaJurosValor.querySelector('.compras-rotulo').textContent = texto; jurosValor.setAttribute('aria-label', texto); jurosValor.disabled = !jurosTipo.value;
        };
        jurosValor.addEventListener('input', recalcular); totalPago.addEventListener('input', depoisDaMascara(recalcular)); totalPago.addEventListener('change', recalcular);
        if (emBlocos && lanc && lanc.jurosTipo) { const j0 = R.jurosCentavos({ valorOriginal: lanc.valorOriginal, jurosTipo: lanc.jurosTipo, jurosValorInformado: lanc.jurosValorInformado }); totalPago.value = texto2(R.paraCentavos(lanc.valorOriginal) + j0); }
        jurosTipo.addEventListener('change', () => { pintarJuros(); recalcular(); });
        pintarJuros();

        /* Quadros */
        const gJuros = emBlocos ? null : P.quadro('Juros', jurosTipo.no, linhaJurosValor);
        const gDatas = P.quadro('Datas', dataRef.no, ...(retirada ? [] : [docData.no, P.campo('Nº do documento fiscal', docNumero)]));
        const gClass = P.quadro('Classificação', retirada ? P.campo('Grupo', grupo) : null, P.campo('Conta', conta), P.campo('Observação *', obs));
        /* Credor: o Colaborador da Despesa grava (0087); Fornecedor e Sócio, só tela */
        // Sem o DP o servidor não diz de quem é a despesa (credorId vem vazio): a tela avisa e não manda o credor (o gravado fica).
        const credorOculto = Boolean(lanc && lanc.credorTipo && !lanc.credorId);
        const credorInicial = (lanc && lanc.credorTipo ? { tipo: lanc.credorTipo, id: lanc.credorId, nome: lanc.credorNome } : opcoes.credor) || null;
        const tipoInicial = credorInicial && CREDORES[cat].some(([v]) => v === credorInicial.tipo) ? credorInicial.tipo : CREDORES[cat][0][0];
        const estadoCredor = { tipo: tipoInicial };
        tipoDoCredor = () => estadoCredor.tipo;
        const credor = seletor([], '', '—');
        const notaCredor = U.nota('');
        const pintarCredor = () => {
          let lista = listaDeCredores(estadoCredor.tipo);
          // O gravado (ou o que veio pronto) aparece mesmo fora da lista deste aparelho (ex.: desligado), para não perder o vínculo.
          const doInicial = credorInicial && credorInicial.tipo === estadoCredor.tipo ? credorInicial : null;
          if (doInicial && doInicial.id && !lista.some(([v]) => v === doInicial.id)) lista = [...lista, [doInicial.id, doInicial.nome || doInicial.id]];
          credor.replaceChildren(new Option('—', ''), ...lista.map(([v, t]) => new Option(t, v))); credor.value = doInicial ? doInicial.id || '' : '';
          notaCredor.textContent = lista.length ? '' : estadoCredor.tipo === 'socio' ? 'O cadastro de Sócios e Gestores ainda não existe.' : 'Nenhum cadastro encontrado neste aparelho.';
          if (credorOculto && estadoCredor.tipo === 'colaborador') notaCredor.textContent = 'Despesa de um colaborador: só quem tem acesso ao DP vê quem é.';
          notaCredor.hidden = !notaCredor.textContent;
        };
        // Nos blocos, o tipo do documento (Produto, Serviço, Prod. + Serviço) é UMA escolha só, mostrada em duas barras: a do Anexar e a do Fornecedor.
        // Só tela, como o credor (ainda não grava).
        const tipoDoc = seletor(TIPOS_DOC, ''); tipoDoc.selectedIndex = -1; const forma = seletor(FORMAS, ''); forma.selectedIndex = -1;
        const tipoCredor = emBlocos ? { no: (() => { const b = barraSolta(tipoDoc, 'Tipo'); b.classList.add('barra-tipo-doc'); return barraNaLinha(P.linha('Tipo', b), tipoDoc, true); })() }
          : P.barra('Tipo', CREDORES[cat], estadoCredor.tipo, (v) => { estadoCredor.tipo = v; pintarCredor(); repintar(); }, undefined, true);
        const gCredor = P.quadro(emBlocos ? 'Fornecedor' : 'Credor', tipoCredor.no, P.campo('Nome', credor), notaCredor);
        pintarCredor();
        const corpo = el('div', 'compras-etapa');
        let gDatasBlocos = null; let obsBlocos = null;
        if (emBlocos) {
          // Datas: o segundo bloco, depois do Anexar. O número do documento fiscal só aparece com "Tem número fiscal" em Sim.
          const linhaNumero = P.campo('Nº do documento fiscal', docNumero); let temNumero = Boolean(lanc && lanc.numeroDocumentoFiscal);
          gDatasBlocos = P.quadro('Datas');
          const swNumero = P.chave('Tem número fiscal', temNumero, ['Sim', 'Não'], (sim) => { temNumero = sim; if (!sim) docNumero.value = ''; pintarDatas(); });
          const pintarDatas = () => { P.repor(gDatasBlocos, dataRef.no, docData.no, swNumero, temNumero ? linhaNumero : null); repintar(); };
          pintarDatas();
          // Observação (Rodrigo, 14/12/2026): primeiro a pergunta "Tem observação"; com Sim, o quadro do Enviar (texto, Ditar texto e Gravar áudio: U.mensagemEnvio).
          // O áudio é só de tela (ainda não grava). O servidor ainda EXIGE a observação: com Não, o Salvar avisa.
          const obsMsg = U.mensagemEnvio(''); const obsCaixa = obsMsg.campos[0].querySelector('textarea'); obsCaixa.value = (lanc && lanc.observacao) || ''; obsCaixa.maxLength = 500; obsCaixa.setAttribute('aria-label', 'Observação'); obsCaixa.placeholder = 'Ex.: conta de luz de novembro';
          obsMsg.campos[0].querySelector('.compras-rotulo').textContent = 'Observação';
          let temObs = Boolean(lanc && lanc.observacao); const gObs = P.quadro('Observação');
          const swObs = P.chave('Tem observação', temObs, ['Sim', 'Não'], (sim) => { temObs = sim; pintarObs(); });
          const pintarObs = () => { P.repor(gObs, swObs, ...(temObs ? obsMsg.campos : [])); repintar(); };
          pintarObs(); obsBlocos = { get value() { return temObs ? obsCaixa.value : ''; } };
          corpo.append(gDatasBlocos, gCredor, gObs);
          // Cor pelo tipo do documento (Rodrigo, 14/12/2026): Produto na cor de Mercadorias, Serviço na de Despesas, Prod. + Serviço mesclado (as duas, encontrando-se no meio).
          dlg.style.setProperty('--lanc-produto', corDe('mercadorias')); dlg.style.setProperty('--lanc-servico', corDe('despesas'));
          form.insertAdjacentHTML('afterbegin', '<svg class="lancamento-mescla-def" width="0" height="0" aria-hidden="true"><defs><linearGradient id="lancamento-mescla" x1="0" y1="0" x2="0" y2="1"><stop offset="0.35" style="stop-color: var(--lanc-produto)"/><stop offset="0.65" style="stop-color: var(--lanc-servico)"/></linearGradient></defs></svg>');
          tipoDoc.addEventListener('change', () => [gCredor, anexar && anexar.no].filter(Boolean).forEach((q) => { q.classList.toggle('tipo-servico', tipoDoc.value === 'servico'); q.classList.toggle('tipo-ambos', tipoDoc.value === 'ambos'); }));
        }
        else corpo.append(gJuros, gDatas, gCredor, gClass);

        if (!retirada) {
          /* Anexar: o primeiro quadro, logo depois do cartão do valor (Rodrigo, 14/12/2026), com o botão Foto na linha do título. As duas escolhas
             de arquivo que a tela já tinha continuam nele. Tudo só de tela: ainda não grava nem envia o arquivo (P-47). */
          if (emBlocos) {
            // Dois tópicos no mesmo quadro: o documento de conferência (com o tipo na frente) e o documento do pagamento (com à vista / a prazo); cada um com o seu Foto.
            const barraDoc = barraSolta(tipoDoc, 'Tipo do documento'); barraDoc.classList.add('barra-tipo-doc');
            anexar = T.quadroAnexar({ so: [], tela: cat, rotulo: 'Anexar doc conferência', naLinha: barraDoc });
            const anexarPag = T.quadroAnexar({ so: [], tela: cat, rotulo: 'Anexar doc pagamento', naLinha: barraSolta(forma, 'Forma de pagamento') });
            anexar.no.append(...[...anexarPag.no.children].filter((n) => n.tagName !== 'LEGEND'));
            const [linhaDoc, linhaPag] = anexar.no.querySelectorAll('.lancamento-anexar-linha'); barraNaLinha(linhaDoc, tipoDoc, true); barraNaLinha(linhaPag, forma, true);
          } else {
            fotoA = linhaDeArquivo('Recibo / Boleto / Nota'); fotoB = linhaDeArquivo('Nota / interno');
            anexar = T.quadroAnexar({ so: [], linhas: [fotoA.no, fotoA.input, fotoB.no, fotoB.input], tela: cat });
          }
          corpo.prepend(anexar.no);

          /* Pagamento: a data do pagamento só entra no quadro quando "Realizado" é Sim */
          const gPag = P.quadro('Pagamento');
          const sw = P.chave('Realizado', pago0, ['Sim', 'Não'], (sim) => { dataPag.definir(sim ? (dataPag.valor() || hoje) : ''); pintarPag(sim); });
          // Revisão local (a pré-visualização sem servidor, usuário "local"): a chave fica livre para conferir a tela; com login, vale a permissão de cada pessoa (o servidor confere de novo ao gravar).
          const revisaoLocal = Boolean(window.CicluzSessao && window.CicluzSessao.perfil && window.CicluzSessao.perfil.usuarioId === 'local');
          const semPermissao = !pode('lancamentos_pagar') && !(emBlocos && revisaoLocal);
          const notaPag = semPermissao && !emBlocos ? U.nota('Você não tem permissão para registrar pagamento.') : null;
          // Avisos do bloco (Rodrigo, 14/12/2026): em vez de textos soltos no pé, um botão redondo com a exclamação; tocar abre os textos, tocar de novo fecha.
          let avisosAbertos = false;
          const avisosDoBloco = (textos, grave) => {
            if (!textos.length) return null;
            const no = el('div', 'lancamento-avisos' + (grave ? ' grave' : '')); const b = el('button', 'shortcut-circle compras-redondo lancamento-avisos-botao'); b.type = 'button';
            b.innerHTML = U.svg('<circle cx="12" cy="12" r="9"/><path d="M12 7.5v5.5M12 16.5v.01"/>'); const caixa = el('div', 'lancamento-avisos-textos'); caixa.setAttribute('role', 'status'); textos.forEach((t) => caixa.append(el('p', null, t)));
            const pintar = () => { caixa.hidden = !avisosAbertos; b.setAttribute('aria-expanded', String(avisosAbertos)); b.setAttribute('aria-label', (avisosAbertos ? 'Fechar' : 'Ver') + ' ' + textos.length + (textos.length > 1 ? ' avisos' : ' aviso')); b.title = b.getAttribute('aria-label'); };
            b.onclick = () => { avisosAbertos = !avisosAbertos; pintar(); }; pintar(); no.append(b, caixa); return no;
          };
          // Nos blocos: Realizado; a data do pagamento (Sim) OU o vencimento (Não); a Conta; e Juros / Encargos (Sim abre R$ ou %, o valor e, no %, o juros calculado).
          let realizado = pago0;
          const linhaConta = emBlocos ? P.campo('Conta', conta) : null;
          const jurosSw = emBlocos ? P.chave('Juros / Encargos', jurosLigado, ['Sim', 'Não'], (sim) => { jurosLigado = sim; pintarJuros(); recalcular(); pintarPag(realizado); }) : null;
          if (emBlocos) dataPag.no.querySelector('.compras-rotulo').textContent = 'Data do pagamento';
          // À vista pede o pagamento Realizado (Rodrigo, 14/12/2026): não preenche sozinho; avisa a divergência e não deixa salvar.
          const notaForma = el('p', 'profiles-error'); notaForma.setAttribute('role', 'status');
          const divergencia0 = () => (emBlocos && forma.value === 'avista' && !realizado ? 'O documento está À vista, mas o pagamento não está como Realizado. Marque Realizado em Sim (ou troque para A prazo).' : '') || erroJuros;
          divergencia = () => divergenciaBase();
          const pintarPag = (sim) => {
            realizado = sim;
            if (emBlocos) P.repor(gPag, sw, sim ? dataPag.no : venc.no, linhaConta, jurosSw, ...(jurosLigado ? [linhaTotalPago, jurosCalculado] : []),
              avisosDoBloco([...(forma.value === 'avista' && !sim ? ['O documento está À vista, mas o pagamento não está como Realizado.'] : []), ...(semPermissao ? ['Você não tem permissão para registrar pagamento.'] : [])], forma.value === 'avista' && !sim));
            else P.repor(gPag, sw, sim ? dataPag.no : null, venc.no, notaPag);
            notaForma.textContent = emBlocos && forma.value === 'avista' && !sim ? 'O documento está À vista, mas o pagamento não está como Realizado.' : ''; notaForma.hidden = !notaForma.textContent;
            repintar();
          };
          pintarPag(pago0);
          if (semPermissao) sw.querySelector('.account-status-switch').disabled = true;
          forma.addEventListener('change', () => pintarPag(realizado));

          /* Discriminação dos itens: cada linha é um quadro; embaixo dele, fora, o Excluir e (no último) o Adicionar: a lista de quadros repetidos do sistema (U.acoesDaLista) */
          const itensBox = el('div', 'compras-etapa lancamento-lista');
          const desenharAntigo = () => {
            totaisLinha.length = 0; itensBox.replaceChildren(); itensBox.style.display = estado.discriminar ? '' : 'none';
            if (!estado.discriminar) return recalcular();
            const acoes = U.acoesDaLista({ adicionar: 'Adicionar item', excluir: 'Excluir item', aoAdicionar: () => { estado.itens.push(novoItem()); desenhar(); } });
            estado.itens.forEach((it, n) => {
              const rotulo = 'Linha ' + (n + 1); const comErro = estado.linhaComErro === n + 1;
              const ligar = (no, campoDoItem) => { no.addEventListener('input', () => { it[campoDoItem] = no.value; recalcular(); }); no.addEventListener('change', () => { it[campoDoItem] = no.value; recalcular(); }); return no; };
              const texto = (campoDoItem, extra = {}) => ligar(entrada('text', it[campoDoItem], extra), campoDoItem);
              const tipo = (campoDoItem, nome) => ligar(P.barra(nome, TIPOS, it[campoDoItem], null, 'Sem desconto', true), campoDoItem).no;
              const totalLinha = entrada('text', '', { readOnly: true }); totaisLinha.push(totalLinha);
              const q = P.quadro(rotulo + (comErro ? ' · provável erro' : ''),
                P.campo(emBlocos ? 'Produto *' : 'Descrição *', texto('descricao', { maxLength: 200 })), P.campo('Quantidade', texto('quantidade', { inputMode: 'decimal' })),
                P.campo('Valor unitário (R$)', texto('valorUnitario', { inputMode: 'decimal', placeholder: '0,00' })),
                tipo('descontoTipo', 'Tipo do desconto unitário'), P.campo('Valor do desconto unitário', texto('descontoValor', { inputMode: 'decimal' })),
                tipo('descontoTotalTipo', 'Tipo do desconto no total'), P.campo('Valor do desconto no total', texto('descontoTotalValor', { inputMode: 'decimal' })),
                P.campo('Grupo', ligar(seletor(comAtual(cadastros.grupos, it.grupoId), it.grupoId, 'Sem grupo'), 'grupoId')), P.campo('Total da linha', totalLinha));
              itensBox.append(q, acoes.item({ aoExcluir: () => { estado.itens.splice(n, 1); desenhar(); } }));
            });
            const geralTipo = P.barra('Tipo do desconto', TIPOS, estado.descontoTipo, null, 'Sem desconto', true); const geralValor = entrada('text', estado.descontoValor, { inputMode: 'decimal' });
            geralTipo.addEventListener('change', () => { estado.descontoTipo = geralTipo.value; geralValor.disabled = !geralTipo.value; recalcular(); });
            geralValor.addEventListener('input', () => { estado.descontoValor = geralValor.value; recalcular(); }); geralValor.disabled = !estado.descontoTipo;
            itensBox.append(acoes.vazio, P.quadro('Vale presente / desconto no total', geralTipo.no, P.campo('Valor do desconto', geralValor)), avisoSoma);
            U.iconarLinhas(itensBox); repintar();
            recalcular();
          };
          // Nos blocos (Rodrigo, 14/12/2026): o item em edição mora DENTRO do bloco Produtos, com o Excluir e o Adicionar; embaixo, a lista compacta
          // de todos os itens (linha de 30, letra 12): tocar numa linha traz o item para a edição. Depois dela, o Desconto da nota.
          let atual = 0; let gDiscRef = null; let discSwRef = null; let erroNota = () => '';
          const divergenciaBase = () => divergencia0() || (estado.discriminar ? erroNota() : '');
          const botaoDoQuadro = (texto, desenho, acao, extra = '') => { const b = el('button', 'btn acao-com-circulo acao-do-quadro ' + extra); b.type = 'button'; b.append(el('span', null, texto)); b.insertAdjacentHTML('beforeend', '<svg class="footer-action-icon" viewBox="0 0 24 24" aria-hidden="true">' + desenho + '</svg>'); b.onclick = acao; return b; };
          const DES = { maisMenos: '<path d="M12 4v8M8 8h8M8 18h8"/>', valorOuPct: '<path d="M14.5 3.5 9.5 20.5M7.6 7.6C7.1 6.6 6.2 6 5.1 6 3.800 6 3 6.800 3 7.800c0 2.500 4.600 1.300 4.600 3.900 0 1.100-.9 1.900-2.300 1.900-1.200 0-2.100-.5-2.600-1.500M5.200 4.500v10.600M21.500 12.500l-5 7"/><circle cx="16.200" cy="13.200" r="1.300"/><circle cx="21" cy="18.800" r="1.300"/>', seta: '<path d="m6 9 6 6 6-6"/>' };
          const iconeDaLinha = (linha, desenho) => { const i = linha && linha.querySelector(':scope > .compras-campo-icone'); if (i) i.innerHTML = U.svg(desenho); };
          const desenharBlocos = () => {
            totaisLinha.length = 0; itensBox.replaceChildren(); itensBox.style.display = estado.discriminar ? '' : 'none';
            P.repor(gDiscRef, discSwRef);
            if (!estado.discriminar) { repintar(); return recalcular(); }
            // Itens da nota (Rodrigo, 14/12/2026): só a lista; "Adicionar item" e tocar numa linha abrem os campos PARA BAIXO, dentro da lista, como o campo de data.
            // Salvar recolhe; Salvar e criar recolhe e abre outro em branco; Cancelar desfaz (o item novo sai, o que já existia volta ao que era).
            if (estado.linhaComErro) { itemAberto = estado.linhaComErro - 1; itemNovo = false; rascunho = null; }
            if (itemAberto !== null && !estado.itens[itemAberto]) itemAberto = null;
            const aberto = itemAberto; const it = aberto === null ? null : estado.itens[aberto];
            const abrirItem = (n) => { rascunho = { ...estado.itens[n] }; itemNovo = false; itemAberto = n; estado.linhaComErro = null; desenhar(); };
            const novoNaLista = () => { estado.itens.push(novoItem()); itemAberto = estado.itens.length - 1; itemNovo = true; rascunho = null; estado.linhaComErro = null; desenhar(); };
            const gItens = P.quadro('Itens da nota'); gItens.classList.add('lancamento-itens-quadro');
            const novaLista = (extra = '') => { const x = el('div', 'lancamento-itens' + extra); x.setAttribute('role', 'list'); gItens.append(x); return x; };
            let lista = novaLista();
            const cab = el('div', 'lancamento-itens-linha lancamento-itens-cab'); ['Produto', 'Qtd.', 'Desc./Acr.', 'V. uni.', 'V. total', ''].forEach((t) => cab.append(el('span', null, t))); lista.append(cab);
            const celulas = estado.itens.map((item, n) => {
              const linha = el('button', 'lancamento-itens-linha' + (n === aberto ? ' atual' : '') + (estado.linhaComErro === n + 1 ? ' com-erro' : '')); linha.type = 'button'; linha.setAttribute('role', 'listitem'); linha.setAttribute('aria-expanded', String(n === aberto));
              const seta = el('span', 'lancamento-itens-seta'); seta.setAttribute('aria-hidden', 'true'); seta.innerHTML = U.svg(DES.seta);
              const c = [el('span'), el('span'), el('span'), el('span'), el('span')]; linha.append(...c, seta); linha.onclick = () => { if (n === aberto) return fecharItem('salvar'); abrirItem(n); };
              const pintar = () => { c[0].textContent = item.descricao.trim() || (n === aberto && itemNovo ? 'Novo item' : 'Sem nome'); c[1].textContent = item.quantidade || '1'; linha.setAttribute('aria-label', 'Item ' + (n + 1) + ': ' + c[0].textContent + (n === aberto ? ' (aberto: tocar recolhe)' : ' (tocar abre para editar)')); };
              pintar(); if (aberto === null || n <= aberto) lista.append(linha);
              return { total: c[4], ajuste: c[2], unitario: c[3], pintar, linha };
            });
            estado.itens.forEach(() => totaisLinha.push({ set value(v) { /* a lista é pintada inteira em aoRecalcular */ } }));
            let fecharItem = () => {};
            if (it) {
            const ligar = (no, campoDoItem) => { const ao = () => { it[campoDoItem] = no.value; celulas[aberto].pintar(); sincronizar(); recalcular(); }; no.addEventListener('input', depoisDaMascara(ao)); no.addEventListener('change', ao); return no; };
            const texto = (campoDoItem, extra = {}) => ligar(entrada('text', it[campoDoItem], extra), campoDoItem);
            // Valor total do produto = quantidade × valor unitário (a mesma conta do servidor, sem desconto). Desconto ou acréscimo: informa-se o valor total
            // do item JÁ com o desconto (ou o acréscimo) e a tela mostra a diferença em R$ e em %. O desconto vira "desconto no total em R$" ao gravar.
            const bruto = () => { try { return R.calcularDiscriminacao({ itens: [{ ...itensParaApi([{ ...it, descontoTipo: '', descontoTotalTipo: '' }])[0], quantidade: R.numeroParaApi(it.quantidade, 3) ?? 1 }], descontoGeralTipo: null, descontoGeralValor: null }).itens[0].valorTotalCentavos; } catch (e) { return 0; } };
            const totalBruto = P.leitura('Valor total do produto', ''); const diferenca = P.leitura('Desconto', ''); const unitarioFinal = P.leitura('Valor unitário com desconto', '');
            const informado = entrada('text', it.totalInformado, { inputMode: 'decimal', placeholder: '0,00' }); const linhaInformado = P.campo('Valor total com desconto (R$)', informado);
            const ajusteSel = seletor([['desconto', 'Desconto'], ['acrescimo', 'Acréscimo']], it.ajuste); if (!it.ajuste) ajusteSel.selectedIndex = -1;
            const linhaAjuste = barraNaLinha(P.linha('Desconto ou acréscimo', barraSolta(ajusteSel, 'Desconto ou acréscimo')), ajusteSel, true);
            const sincronizar = () => {
              const b = bruto(); const t = centavosDe(it.totalInformado); const d = it.ajuste && t !== null ? (it.ajuste === 'desconto' ? b - t : t - b) : 0;
              if (it.ajuste === 'desconto' && d > 0) { it.descontoTipo = ''; it.descontoValor = ''; it.descontoTotalTipo = 'valor'; it.descontoTotalValor = texto2(d); }
              else if (it.ajuste !== 'desconto' || it.totalInformado.trim() || !it.descontoTotalTipo) { it.descontoTipo = ''; it.descontoValor = ''; it.descontoTotalTipo = ''; it.descontoTotalValor = ''; }
              const nome = it.ajuste === 'acrescimo' ? 'acréscimo' : 'desconto';
              totalBruto.valor.textContent = reais(b); linhaInformado.querySelector('.compras-rotulo').textContent = 'Valor total com ' + nome + ' (R$)'; informado.setAttribute('aria-label', 'Valor total com ' + nome + ' (R$)');
              diferenca.querySelector('.compras-rotulo').textContent = it.ajuste === 'acrescimo' ? 'Acréscimo' : 'Desconto';
              const q = Number(R.numeroParaApi(it.quantidade, 3) ?? 1) || 1; unitarioFinal.querySelector('.compras-rotulo').textContent = 'Valor unitário com ' + nome;
              unitarioFinal.valor.textContent = it.ajuste && t !== null && d >= 0 ? reais(Math.round(t / q)) : '—';
              diferenca.valor.textContent = !it.ajuste || t === null ? '—' : d < 0 ? (it.ajuste === 'desconto' ? 'O valor com desconto é maior que o total do produto.' : 'O valor com acréscimo é menor que o total do produto.') : reais(d) + ' · ' + pct(d, b);
            };
            // Registro antigo com desconto (unitário ou no total): mostra o total já descontado como o valor informado.
            if (it.ajuste === 'desconto' && !it.totalInformado) { try { it.totalInformado = texto2(R.calcularDiscriminacao({ itens: [{ ...itensParaApi([it])[0], quantidade: R.numeroParaApi(it.quantidade, 3) ?? 1 }], descontoGeralTipo: null, descontoGeralValor: null }).itens[0].valorTotalCentavos); informado.value = it.totalInformado; } catch (e) { /* fica em branco */ } }
            const aoInformar = () => { it.totalInformado = informado.value; sincronizar(); recalcular(); }; informado.addEventListener('input', depoisDaMascara(aoInformar)); informado.addEventListener('change', aoInformar);
            ajusteSel.addEventListener('change', () => { it.ajuste = ajusteSel.value; if (!it.ajuste) { it.totalInformado = ''; } sincronizar(); desenhar(); });
            const produto = texto('descricao', { maxLength: 200 });
            fecharItem = (como) => {
              if (como === 'cancelar') { if (itemNovo) estado.itens.splice(aberto, 1); else if (rascunho) estado.itens[aberto] = rascunho; }
              else if (!it.descricao.trim()) { produto.setAttribute('aria-invalid', 'true'); produto.focus(); return; }
              itemAberto = null; itemNovo = false; rascunho = null; estado.linhaComErro = null;
              if (como === 'criar') return novoNaLista();
              desenhar();
            };
            // Linha de cima do item aberto: qual item é e, na ponta, o redondo de excluir (o único caminho para excluir um item).
            const topo = P.leitura(itemNovo ? 'Novo item' : 'Item ' + (aberto + 1) + ' de ' + estado.itens.length + (estado.linhaComErro === aberto + 1 ? ' · provável erro' : ''), ''); topo.classList.add('lancamento-item-topo');
            const excluir = el('button', 'shortcut-circle compras-redondo perigo lancamento-item-excluir'); excluir.type = 'button'; excluir.title = 'Excluir item'; excluir.setAttribute('aria-label', 'Excluir item'); excluir.innerHTML = U.svg(ICONE.lixeira);
            excluir.onclick = () => { estado.itens.splice(aberto, 1); itemAberto = null; itemNovo = false; rascunho = null; estado.linhaComErro = null; desenhar(); }; topo.append(excluir);
            const acoesItem = el('div', 'compras-campo lancamento-item-acoes'); const caixa = el('div', 'lancamento-anexar-botoes botoes-iguais'); acoesItem.append(caixa);
            caixa.append(botaoDoQuadro('Salvar e criar', '<path d="M12 5v14M5 12h14"/>', () => fecharItem('criar'), 'ordem-1'), botaoDoQuadro('Salvar', '<path d="m5 12 4 4L19 6"/>', () => fecharItem('salvar'), 'ordem-2'), botaoDoQuadro('Cancelar', '<path d="m6 6 12 12M18 6 6 18"/>', () => fecharItem('cancelar'), 'ordem-3'));
            const linhasDoItem = [topo, P.campo('Produto *', produto), P.campo('Grupo', ligar(seletor(comAtual(cadastros.grupos, it.grupoId), it.grupoId, 'Sem grupo'), 'grupoId')),
              P.campo('Quantidade', texto('quantidade', { inputMode: 'decimal' })), P.campo('Valor unitário (R$)', texto('valorUnitario', { inputMode: 'decimal', placeholder: '0,00' })),
              totalBruto, linhaAjuste, ...(it.ajuste ? [linhaInformado, diferenca, unitarioFinal] : []), acoesItem];
            linhasDoItem.forEach((x) => x.classList.add('lancamento-item-aberto')); gItens.append(...linhasDoItem);
            U.iconarLinhas(gItens); iconeDaLinha(linhaAjuste, DES.maisMenos); iconeDaLinha(linhaInformado, ICONE.dinheiro); iconeDaLinha(diferenca, DES.valorOuPct); iconeDaLinha(unitarioFinal, ICONE.dinheiro);
            sincronizar();
            // As linhas depois do item aberto continuam numa segunda lista, embaixo dos campos.
            lista = novaLista(' continua'); celulas.slice(aberto + 1).forEach((x) => lista.append(x.linha));
            }
            if (!estado.itens.length) { const vazio = el('div', 'lancamento-itens-linha lancamento-itens-vazio'); vazio.append(el('span', null, 'Nenhum item na nota.')); lista.append(vazio); }
            const pe = (nome) => { const li = el('div', 'lancamento-itens-linha lancamento-itens-pe'); const v = el('span'); li.append(el('span', null, nome), el('span'), el('span'), el('span'), v, el('span')); lista.append(li); return v; };
            const peItens = pe('Total dos itens'); const peNota = pe('Total da nota');
            if (aberto === null) { const add = el('div', 'compras-campo lancamento-item-acoes'); const cx = el('div', 'lancamento-anexar-botoes'); cx.append(botaoDoQuadro('Adicionar item', '<path d="M12 5v14M5 12h14"/>', novoNaLista)); add.append(cx); gItens.append(add); }
            // Desconto ou acréscimo da NOTA (Rodrigo, 14/12/2026): escolhe-se desconto ou acréscimo, o valor total dele e se vale para todos os itens ou
            // só para os escolhidos. Regra de três: valor ÷ soma dos itens escolhidos = a mesma porcentagem em cada um deles. O servidor hoje só guarda
            // o desconto em todos os itens (desconto geral em R$); acréscimo e "só alguns itens" são de tela e seguram o salvar (aguardam decisão).
            const notaSel = seletor([['desconto', 'Desconto'], ['acrescimo', 'Acréscimo']], estado.notaAjuste); if (!estado.notaAjuste) notaSel.selectedIndex = -1;
            const ondeSel = seletor([['todos', 'Todos os itens'], ['alguns', 'Selecionar itens']], estado.notaTodos); if (!estado.notaTodos) ondeSel.selectedIndex = -1;
            const nomeNota = estado.notaAjuste === 'acrescimo' ? 'acréscimo' : 'desconto';
            // Informa-se o VALOR TOTAL DA NOTA já com o desconto (ou o acréscimo) (Rodrigo, 14/12/2026); a tela acha a diferença para a soma dos itens e a mostra em R$ e em %.
            const somaDosItens = (p) => p.linhas.reduce((a, t, n) => { const i2 = estado.itens[n]; const inf = i2 && i2.ajuste === 'acrescimo' ? centavosDe(i2.totalInformado) : null; return a + (inf === null ? (t || 0) : inf); }, 0);
            const ajusteDaNota = (p) => { const s = somaDosItens(p); const tot = centavosDe(estado.notaValor); if (!estado.notaAjuste || tot === null) return { v: 0, soma: s, erro: '' }; const v = estado.notaAjuste === 'desconto' ? s - tot : tot - s; return { v: Math.max(0, v), soma: s, erro: v < 0 ? (estado.notaAjuste === 'desconto' ? 'O valor com desconto é maior que a soma dos itens.' : 'O valor com acréscimo é menor que a soma dos itens.') : '' }; };
            if (estado.notaAjuste === 'desconto' && !estado.notaValor && estado.descontoTipo) { try { const p0 = previa(); estado.notaValor = texto2(Math.max(0, somaDosItens(p0) - p0.desconto)); } catch (e) { /* em branco */ } }
            const notaValor = entrada('text', estado.notaValor, { inputMode: 'decimal', placeholder: '0,00' }); const notaPct = P.leitura('Porcentagem em cada item', '—'); const notaDif = P.leitura(estado.notaAjuste === 'acrescimo' ? 'Acréscimo' : 'Desconto', '—');
            const escolha = el('div', 'lancamento-itens lancamento-itens-escolha');
            const marcas = estado.itens.map((item, n) => { const b = el('button', 'lancamento-itens-linha'); b.type = 'button'; b.setAttribute('role', 'checkbox'); const c = [el('span', 'lancamento-itens-marca'), el('span', null, item.descricao.trim() || 'Sem nome'), el('span'), el('span'), el('span')]; b.append(...c); b.hidden = !item.descricao.trim() && !centavosDe(item.valorUnitario); /* só os itens de verdade */
              const pintar = () => { b.setAttribute('aria-checked', String(estado.notaItens.has(n))); }; b.onclick = () => { if (estado.notaItens.has(n)) estado.notaItens.delete(n); else estado.notaItens.add(n); pintar(); recalcular(); }; pintar(); escolha.append(b); return { total: c[4] }; });
            erroNota = () => {
              if (!estado.notaAjuste || !estado.notaValor.trim()) return '';
              if (centavosDe(estado.notaValor) === null) return 'Valor total da nota com ' + nomeNota + ' inválido. Use 1.234,56.';
              { let a = null; try { a = ajusteDaNota(previa()); } catch (e) { a = null; } if (a && a.erro) return a.erro; }
              if (!estado.notaTodos) return 'Diga se o ' + nomeNota + ' da nota vale para todos os itens ou só para alguns.';
              if (estado.notaAjuste === 'acrescimo') return 'O acréscimo da nota ainda não é gravado pelo servidor (aguarda decisão). Tire o acréscimo para salvar.';
              if (estado.notaTodos === 'alguns') return 'O desconto só em alguns itens ainda não é gravado pelo servidor (aguarda decisão). Use "Todos os itens" para salvar.';
              return '';
            };
            const aplicarNota = () => { let v = 0; try { v = ajusteDaNota(previa()).v; } catch (e) { v = 0; } const grava = estado.notaAjuste === 'desconto' && estado.notaTodos === 'todos' && v; estado.descontoTipo = grava ? 'valor' : ''; estado.descontoValor = grava ? texto2(v) : ''; };
            aoRecalcular = (p) => {
              const daNota = ajusteDaNota(p); const v = daNota.v; const sinal = estado.notaAjuste === 'acrescimo' ? 1 : -1;
              notaDif.valor.textContent = daNota.erro || (v ? reais(v) + ' · ' + pct(v, daNota.soma) : '—');
              // Cada linha da lista: o desconto ou acréscimo do item (o dele + a parte dele no da nota, pela regra de três), o V. uni. já com isso (o custo real) e o V. total.
              const comItem = p.linhas.map((t, n) => { const it2 = estado.itens[n]; const inf = it2.ajuste === 'acrescimo' ? centavosDe(it2.totalInformado) : null; return inf === null ? (t || 0) : inf; });
              const dentro = (n) => estado.notaTodos === 'todos' || (estado.notaTodos === 'alguns' && estado.notaItens.has(n)); const baseNota = comItem.reduce((a, b, n) => a + (dentro(n) ? b : 0), 0);
              let soma = 0; let somaFinal = 0;
              comItem.forEach((t, n) => {
                const it2 = estado.itens[n]; let bruto2 = 0; try { bruto2 = R.calcularDiscriminacao({ itens: [{ ...itensParaApi([{ ...it2, descontoTipo: '', descontoTotalTipo: '' }])[0], quantidade: R.numeroParaApi(it2.quantidade, 3) ?? 1 }], descontoGeralTipo: null, descontoGeralValor: null }).itens[0].valorTotalCentavos; } catch (e) { bruto2 = t; }
                const parte = v && baseNota && dentro(n) ? Math.round(v * t / baseNota) * sinal : 0; const final = Math.max(0, t + parte); const dif = final - bruto2; const q = Number(R.numeroParaApi(it2.quantidade, 3) ?? 1) || 1;
                celulas[n].ajuste.textContent = dif ? (dif > 0 ? '+ ' : '− ') + reais(Math.abs(dif)) : '—'; celulas[n].unitario.textContent = reais(Math.round(final / q)); celulas[n].total.textContent = reais(final); soma += t; somaFinal += final;
              });
              peItens.textContent = reais(soma); peNota.textContent = reais(Math.max(0, soma + sinal * v));
              marcas.forEach((m, n) => { m.total.textContent = reais(p.linhas[n] || 0); });
              const base = estado.notaTodos === 'alguns' ? p.linhas.reduce((a, b, n) => a + (estado.notaItens.has(n) ? b : 0), 0) : soma;
              notaPct.valor.textContent = v && base ? pct(v, base) + ' de ' + nomeNota : '—';
            };
            const aoValorDaNota = () => { estado.notaValor = notaValor.value; aplicarNota(); recalcular(); }; notaValor.addEventListener('input', depoisDaMascara(aoValorDaNota)); notaValor.addEventListener('change', aoValorDaNota);
            notaSel.addEventListener('change', () => { estado.notaAjuste = notaSel.value; if (!estado.notaAjuste) { estado.notaValor = ''; estado.notaTodos = ''; estado.notaItens.clear(); } aplicarNota(); desenhar(); });
            ondeSel.addEventListener('change', () => { estado.notaTodos = ondeSel.value; aplicarNota(); desenhar(); });
            aplicarNota();
            const gNota = P.quadro('Desconto ou acréscimo da nota', barraNaLinha(P.linha('Desconto ou acréscimo', barraSolta(notaSel, 'Desconto ou acréscimo da nota')), notaSel, true),
              ...(estado.notaAjuste ? [P.campo('Valor total da nota com ' + nomeNota + ' (R$)', notaValor), notaDif, barraNaLinha(P.linha('Aplicar em', barraSolta(ondeSel, 'Aplicar em')), ondeSel, true), notaPct] : []));
            if (estado.notaAjuste && estado.notaTodos === 'alguns') gNota.append(escolha);
            itensBox.append(gItens, gNota, avisoSoma);
            U.iconarLinhas(itensBox); iconeDaLinha(gNota.querySelector(':scope > .barra-na-linha'), DES.maisMenos); iconeDaLinha(notaValor.closest('.compras-campo'), ICONE.dinheiro); iconeDaLinha(notaDif, DES.valorOuPct); repintar();
            recalcular();
          };
          // Redesenhar troca as linhas do bloco; a tela fica ONDE ESTAVA (Rodrigo, 14/12/2026: marcar Desconto jogava a tela para baixo): guarda a rolagem e o campo em foco e repõe.
          const desenhar = () => {
            const area = dlg.querySelector('.content'); const topo = area ? area.scrollTop : 0; const foco = document.activeElement && form.contains(document.activeElement) ? document.activeElement.getAttribute('aria-label') : null;
            const r = emBlocos ? desenharBlocos() : desenharAntigo();
            if (foco) { const de = [...form.querySelectorAll('[aria-label]')].find((x) => x.getAttribute('aria-label') === foco); if (de && de !== document.activeElement) de.focus({ preventScroll: true }); }
            if (area) area.scrollTop = topo; return r;
          };
          const discSw = P.chave(emBlocos ? 'Discriminar nota' : 'Discriminar itens', estado.discriminar, ['Sim', 'Não'], (sim) => { estado.discriminar = sim; if (sim && !estado.itens.length && !emBlocos) estado.itens.push(novoItem()); desenhar(); });
          const gDisc = emBlocos ? P.quadro('Produtos', discSw) : P.quadro('Discriminação', P.leitura('Discriminar com a Octad Lumi (IA)', 'Em construção'), discSw, U.nota('A IA sugere os itens a partir da foto da nota. Leitura por IA: em construção.'));
          gDiscRef = gDisc; discSwRef = discSw;
          if (emBlocos) { gDatasBlocos.after(gPag); corpo.append(gDisc, itensBox); } // Observação fica depois do Fornecedor; a discriminação vem por último else corpo.append(gPag, gDisc, itensBox);
          desenhar();
        } else recalcular();

        /* Recorrência: só ao criar, e com a permissão */
        const rec = { ligada: false, frequencia: 'mes', repeticoes: '12', dias: [] };
        if (criando && pode('lancamentos_recorrencia')) {
          const freq = seletor(FREQUENCIAS, rec.frequencia); const vezes = entrada('number', rec.repeticoes, { min: 1, max: 366 });
          const diasBox = el('div', 'compras-chips'); diasBox.setAttribute('role', 'group'); diasBox.setAttribute('aria-label', 'Dias da semana');
          DIAS.forEach(([v, rotulo, nome]) => { const b = botao(rotulo, () => { rec.dias = rec.dias.includes(v) ? rec.dias.filter((d) => d !== v) : [...rec.dias, v]; b.classList.toggle('ativo', rec.dias.includes(v)); b.setAttribute('aria-pressed', String(rec.dias.includes(v))); }, 'compras-chip'); b.title = nome; b.setAttribute('aria-label', nome); b.setAttribute('aria-pressed', 'false'); diasBox.append(b); });
          // Dias da semana: escolha de várias opções, em pílulas (as de uma opção só é que vão para a barra); o nome em cima e as pílulas embaixo.
          const linhaDias = P.linha('Dias da semana', diasBox); linhaDias.classList.add('compras-campo-barra');
          const nota = U.nota('Dia, semana, quinzena e mês param em 12 meses. Em Toda semana, sem dias marcados vale o mesmo dia do vencimento.');
          const qRec = P.quadro('Recorrência'); const linhaSw = P.chave('Repetir este lançamento', false, ['Sim', 'Não'], (sim) => { rec.ligada = sim; pintarRec(); });
          const linhaFreq = P.campo('Repetir', freq); const linhaVezes = P.campo('Quantas vezes (com esta)', vezes);
          const pintarRec = () => { P.repor(qRec, linhaSw, ...(rec.ligada ? [linhaFreq, linhaVezes, ...(freq.value === 'semana' ? [linhaDias] : []), nota] : [])); repintar(); };
          freq.addEventListener('change', () => { rec.frequencia = freq.value; pintarRec(); }); vezes.addEventListener('input', () => { rec.repeticoes = vezes.value; });
          corpo.append(qRec); pintarRec();
        } else if (lanc && lanc.recorrenciaId) {
          const q = P.quadro('Recorrência', P.leitura('Ocorrência', lanc.recorrenciaOrdem + ' da série'));
          if (pode('lancamentos_cancelar_serie') && !lanc.dataPagamento) {
            const cancelar = () => U.confirmar('Cancelar a série', 'Apaga as ocorrências futuras ainda não pagas. Continuar?', 'Cancelar a série', async () => {
              try { const r = await Sync.api('/lancamentos/series/' + lanc.recorrenciaId + '/cancelar', { metodo: 'PATCH' }); U.avisar(r.removidas + ' lançamento(s) futuro(s) da série removido(s).'); dlg.close(); } catch (e) { U.avisar(mensagemDe(e)); }
            }, { cor: corDe(cat), corTexto: C.corTexto });
            const l = P.linhaDeAcao('Cancelar a série', ICONE.lixeira, 'Cancelar a série', cancelar); l.resumo.textContent = 'Apaga as futuras não pagas'; l.botao.classList.add('perigo');
            q.append(l.no);
          }
          corpo.append(q);
        }
        corpo.append(U.nota(cat === 'despesas' && !podeDp() ? 'Credor, fotos e leitura por IA não são gravados por aqui: o credor Colaborador é ligado por quem tem acesso ao DP. O resto do lançamento é salvo normalmente.' : AVISO_NAO_GRAVA[cat]));
        form.append(calc.no, corpo);

        if (somenteLeitura) { corpo.querySelectorAll('input,select,textarea,button').forEach((n) => { n.disabled = true; }); calc.travar(); corpo.prepend(U.nota('Lançamento pago: você não tem permissão para alterar.')); }
        recalcular();

        // "Salvar e criar nova": ao lado do Salvar; depois de salvar abre a janela em branco.
        if (criando) setTimeout(() => {
          const acoes = dlg.querySelector('.compras-dialog-acoes'); const salvarBtn = acoes && acoes.querySelector('button[type=submit]');
          if (salvarBtn) { const bCriar = botao('Salvar e criar', () => { criarNova = true; form.requestSubmit(); }, 'btn secondary'); bCriar.insertAdjacentHTML('beforeend', '<svg class="footer-action-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>'); salvarBtn.after(bCriar); } // Cancelar · Salvar · Salvar e criar nova (Rodrigo, 14/12/2026)
        }, 0);
        credorEscolhido = credor; return { cat, calc, valor, jurosTipo, jurosValor, dataRef, docData, docNumero, grupo, conta, obs: obsBlocos || obs, venc, dataPag, rec, divergencia: () => divergencia() };
      },
      salvar: somenteLeitura ? null : async (c) => {
        const querCriarNova = criarNova; criarNova = false;
        const numero = (txt, n) => !String(txt || '').trim() || R.numeroParaApi(txt, n) !== null;
        // O valor vem da calculadora: só vale fechado com "=" (a mesma regra da Nova Transferência).
        const fechado = c.calc.finalizar();
        if (fechado.erro) return fechado.erro;
        if (!R.dinheiroParaApi(c.valor.value)) return 'Informe o valor.';
        if (c.divergencia()) return c.divergencia();
        if (c.jurosTipo.value && !numero(c.jurosValor.value, casas(c.jurosTipo.value))) return c.jurosTipo.value === 'percentual' ? 'Juros inválido. Use até 4 casas.' : 'Juros inválido. Use 1.234,56 (no máximo 2 casas).';
        if (!c.dataRef.valor()) return c.dataRef.input.value ? 'Data do lançamento inválida. Use DD/MM/AA.' : 'Informe a data do lançamento.';
        if (!retirada && !c.venc.valor()) return c.venc.input.value ? 'Vencimento inválido. Use DD/MM/AA.' : 'Informe o vencimento.';
        if (!retirada && c.docData.input.value && !c.docData.valor()) return 'Data do documento fiscal inválida. Use DD/MM/AA.';
        if (!retirada && c.dataPag.input.value && !c.dataPag.valor()) return 'Data do pagamento inválida. Use DD/MM/AA.';
        if (!c.obs.value.trim()) return emBlocos ? 'Informe a observação: marque "Tem observação" em Sim e escreva (o servidor ainda exige).' : 'Informe a observação.';
        const disc = !retirada && estado.discriminar && estado.itens.length > 0;
        if (disc) {
          if (estado.descontoTipo && !numero(estado.descontoValor, casas(estado.descontoTipo))) return 'Desconto geral inválido.';
          for (let n = 0; n < estado.itens.length; n += 1) {
            const i = estado.itens[n]; const txt = 'Linha ' + (n + 1) + ': ';
            if (!i.descricao.trim()) return txt + 'descreva o item.';
            if (emBlocos && i.ajuste === 'acrescimo' && i.totalInformado.trim()) return txt + 'o acréscimo no item ainda não é gravado pelo servidor (aguarda decisão). Tire o acréscimo para salvar.';
            if (!numero(i.quantidade, 3)) return txt + 'quantidade com até 3 casas.';
            if (!R.numeroParaApi(i.valorUnitario, 4)) return txt + 'informe o valor unitário (até 4 casas).';
            if (i.descontoTipo && !numero(i.descontoValor, casas(i.descontoTipo))) return txt + 'desconto unitário inválido.';
            if (i.descontoTotalTipo && !numero(i.descontoTotalValor, casas(i.descontoTotalTipo))) return txt + 'desconto no total inválido.';
          }
          const v = R.dinheiroParaApi(c.valor.value) || '0';
          const calc = R.calcularDiscriminacao({ itens: itensParaApi(estado.itens).map((i) => ({ ...i, quantidade: i.quantidade ?? 1 })), descontoGeralTipo: estado.descontoTipo || null, descontoGeralValor: estado.descontoTipo ? R.numeroParaApi(estado.descontoValor, casas(estado.descontoTipo)) : null });
          if (calc.totalItensCentavos !== R.paraCentavos(v)) return 'A soma dos itens não bate com o valor. Ajuste e salve de novo.';
        }
        const corpo = {
          dataReferencia: c.dataRef.valor() || null,
          // Retirada não tem Vencimento na tela (como no principal): vale a data do lançamento.
          dataVencimento: retirada ? (c.dataRef.valor() || null) : (c.venc.valor() || null),
          dataPagamento: retirada ? ((lanc && lanc.dataPagamento) || null) : (c.dataPag.valor() || null),
          observacao: c.obs.value.trim(),
          valorOriginal: R.dinheiroParaApi(c.valor.value),
          jurosTipo: c.jurosTipo.value || null,
          jurosValorInformado: c.jurosTipo.value ? R.numeroParaApi(c.jurosValor.value, casas(c.jurosTipo.value)) : null,
          contaNome: c.conta.value || null,
          grupoId: retirada ? (c.grupo.value || null) : ((lanc && lanc.grupoId) || null),
          numeroDocumentoFiscal: retirada ? ((lanc && lanc.numeroDocumentoFiscal) || null) : (c.docNumero.value.trim() || null),
          dataDocumentoFiscal: retirada ? ((lanc && lanc.dataDocumentoFiscal) || null) : (c.docData.valor() || null),
          itens: disc ? itensParaApi(estado.itens) : [],
          descontoGeralTipo: disc ? (estado.descontoTipo || null) : null,
          descontoGeralValor: disc && estado.descontoTipo ? R.numeroParaApi(estado.descontoValor, casas(estado.descontoTipo)) : null,
        };
        // Despesa: o Colaborador vai; Fornecedor (ou nenhum) tira o que estava gravado. Mercadoria e Retirada não mandam credor.
        if (cat === 'despesas' && podeDp()) corpo.credor = credorGravado(cat, tipoDoCredor()) && credorEscolhido && credorEscolhido.value ? { tipo: 'colaborador', id: credorEscolhido.value } : null;
        if (!criando) corpo.atualizadoEmBase = lanc.atualizadoEm;
        if (criando && c.rec.ligada) corpo.recorrencia = { frequencia: c.rec.frequencia, repeticoes: Number(c.rec.repeticoes) || 1, diasSemana: c.rec.frequencia === 'semana' ? c.rec.dias : [] };
        try {
          let msg = 'Lançamento atualizado.';
          if (criando) {
            const r = await Sync.api('/lancamentos/' + cat, { metodo: 'POST', corpo });
            msg = r && r.serie ? 'Série criada com ' + r.serie + ' lançamentos' + (r.serieLimitada ? ' (limitada a 12 meses).' : '.') : 'Lançamento salvo.';
          } else await Sync.api('/lancamentos/item/' + lanc.id, { metodo: 'PUT', corpo });
          const usouCampoDeTela = (credorEscolhido && credorEscolhido.value && !credorGravado(cat, tipoDoCredor())) || (fotoA && fotoA.input.files.length) || (fotoB && fotoB.input.files.length) || (anexar && anexar.anexos.length);
          const naoLigou = cat === 'despesas' && tipoDoCredor() === 'colaborador' && !podeDp();
          U.avisar(usouCampoDeTela ? msg + (retirada ? ' O credor ainda não é gravado.' : naoLigou ? ' O colaborador não foi ligado: só quem tem acesso ao DP liga.' : ' Fornecedor e fotos ainda não são gravados.') : msg);
          window.dispatchEvent(new CustomEvent('cicluz-lancamento-salvo', { detail: { cat } })); // a DES - Despesas Colaboradores relê a lista
          reabrir = querCriarNova && criando;
        } catch (e) {
          if (e && e.codigo === 'DISCRIMINACAO_DIVERGENTE' && e.detalhes && e.detalhes.linhaProvavel) estado.linhaComErro = e.detalhes.linhaProvavel;
          return mensagemDe(e);
        }
        return undefined;
      },
    });
  }

  window.CicluzLancamentos = { abrir, editar, categorias: () => Object.keys(CATEGORIAS) };
})();
