/*
 * VND - Clientes (Entradas › Vendas › Cadastros Geral), 17/11/2026.
 * Quatro modalidades no mesmo registro: Pessoa Física ou Jurídica × Cadastro Simples (uma página) ou Completo (etapas).
 * Os dois controles são o mesmo quadro da "Situação do fornecedor" (interruptor com texto ao lado), exclusivos entre si.
 * Dados: com login, no servidor (/api/clientes, pela ponte window.CicluzClientesServidor do bundle React; P-71 passo 2, 13/12/2026);
 * sem login (revisão local), no documento cicluz-compras-v1 → clientes, como antes. Os campos de cada tipo ficam guardados no
 * registro: trocar de tipo ou de modalidade nunca apaga nada, e salvar só grava o que está em uso.
 * Dados pessoais (CPF, WhatsApp, e-mail, razão social, pessoais, responsável): só quem o administrador liberou os vê (Rodrigo,
 * 13/12/2026); o servidor nem os manda para os outros. Quem cadastra digita, mas depois de gravado não vê nem edita o cliente.
 * Só informação cadastral: nada aqui gera cobrança, pagamento, cobrança recorrente ou sorteio.
 */
(function () {
  'use strict';
  const U = window.CicluzComprasUI; const D = window.CicluzComprasDominio; const S = window.CicluzComprasDados;
  if (!U || !D || !S) return;
  const { el, botao, campo, entrada, seletor } = U;
  const R = () => window.CicluzFieldRules;
  const CAD = () => window.CicluzComprasCadastros;
  // Cor da seção Entradas (a do menu, índice 0) e o texto escuro correspondente.
  const cor = () => (typeof menuColor !== 'undefined' && menuColor[0]) || '#eab308';
  const cores = () => ({ cor: cor(), corTexto: '#785600' });
  const ICO_PESSOA = '<path d="M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM4 21a8 8 0 0 1 16 0"/>';
  /**
   * Modelos de link de cadastro: o modelo vem do link, quem preenche não escolhe. O "Enviar" oferece só dois (18/11/2026, Rodrigo):
   * PF (página única) e PJ (em etapas); os outros dois continuam aqui para um link antigo ainda abrir o formulário dele.
   */
  const MODELOS_LINK = [
    { id: 'pf-simples', titulo: 'Pessoa Física — Simples', icone: ICO_PESSOA, modelo: { tipoPessoa: 'fisica', cadastro: 'simples' } },
    { id: 'pf-completo', titulo: 'Pessoa Física — Completo', icone: ICO_PESSOA, modelo: { tipoPessoa: 'fisica', cadastro: 'completo' } },
    { id: 'pj-simples', titulo: 'Pessoa Jurídica — Simples', icone: U.ICONES.predio, modelo: { tipoPessoa: 'juridica', cadastro: 'simples' } },
    { id: 'pj-completo', titulo: 'Pessoa Jurídica — Completo', icone: U.ICONES.predio, modelo: { tipoPessoa: 'juridica', cadastro: 'completo' } },
  ];
  const mascara = (input, fn) => { input.addEventListener('input', () => { input.value = fn(input.value); }); return input; };
  const texto = (v, extra = {}) => entrada('text', v || '', { maxLength: 120, ...extra });
  const email = (v) => { const i = entrada('email', v || '', { maxLength: 160, inputMode: 'email', autocapitalize: 'off' }); i.dataset.textoLivre = '1'; return i; };
  const mostrar = (no, sim) => { no.style.display = sim ? '' : 'none'; };
  const dataBR = (iso) => (iso ? window.CicluzDateFields.display(iso) : '');
  const nomeDe = (lista, id) => (lista.find(([x]) => x === id) || [])[1] || '';
  const ICONE_PF = '<path d="M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM4 21a8 8 0 0 1 16 0"/>';
  const ICONE_PJ = '<path d="M4 21V5h10v16M14 9h6v12M8 9h2M8 13h2M8 17h2"/>';
  /*
   * Clientes no servidor (com login). O documento cicluz-compras-v1 só é lido para a cópia do aparelho (administrador, idempotente)
   * e fica como estava: a limpeza dele espera o Rodrigo liberar. Nada de cliente é guardado no aparelho no modo servidor.
   */
  const SV = () => (window.CicluzClientesServidor && window.CicluzClientesServidor.conectado() ? window.CicluzClientesServidor : null);
  const doServidor = { lista: null, erro: '', carregando: false, podeCadastrar: false, podeVer: false, soNoAparelho: 0 };
  const OCULTO = 'Oculto (só com autorização do administrador)';
  // Linha da lista do servidor no formato que a tela já usa (nome da PJ no nome fantasia; nunca a razão social).
  const daLista = (x) => ({
    id: x.id, tipoPessoa: x.tipoPessoa, cadastro: x.cadastro, situacao: x.situacao, versao: x.versao, doServidor: true,
    ...(x.tipoPessoa === 'juridica' ? { nomeFantasia: x.nome } : { nome: x.nome }),
    whatsapp: x.whatsappOculto ? 'Oculto' : (x.whatsapp || ''), email: x.emailOculto ? 'Oculto' : (x.email || ''),
    ...(x.recebido ? { statusCadastro: 'recebido' } : {}),
  });
  const clientesDoAparelho = () => (Array.isArray(S.dados.clientes) ? S.dados.clientes : []);
  const clientes = () => (SV() ? (doServidor.lista || []) : clientesDoAparelho());
  /** Para a visualização: os campos que o servidor não mandou aparecem como "Oculto" (nada disso volta ao servidor). */
  function comOcultos(c, ocultos) {
    const x = { ...c };
    (ocultos || []).forEach((k) => {
      if (k === 'endereco') x.endereco = { logradouro: OCULTO };
      else if (k === 'representante') x.representante = { nome: OCULTO };
      else if (k !== 'representacao' && k !== 'financeiro') x[k] = OCULTO;
    });
    return x;
  }
  async function carregarDoServidor() {
    const sv = SV(); if (!sv) return;
    doServidor.carregando = true; doServidor.erro = '';
    try {
      let r = await sv.listar();
      const noAparelho = clientesDoAparelho();
      const faltam = noAparelho.filter((c) => c && c.id && !r.clientes.some((x) => x.id === c.id));
      // Cópia do aparelho: o administrador leva o que o servidor ainda não tem (de novo, se um aparelho cadastrou no documento depois).
      if (sv.ehAdministrador() && noAparelho.length && (faltam.length || (await sv.estadoDaCopia()).situacao !== 'concluida')) {
        await sv.copiarDoAparelho(noAparelho);
        r = await sv.listar();
      }
      doServidor.soNoAparelho = noAparelho.filter((c) => c && c.id && !r.clientes.some((x) => x.id === c.id)).length;
      doServidor.lista = r.clientes.map(daLista); doServidor.podeCadastrar = r.podeCadastrar; doServidor.podeVer = r.podeVerDadosPessoais;
    } catch (e) {
      // Nunca uma lista vazia no lugar do erro (alguém cadastraria de novo e duplicaria).
      doServidor.lista = null; doServidor.erro = (e && e.mensagem) || 'Não foi possível ler os clientes do servidor.';
    }
    doServidor.carregando = false;
    render();
  }

  /** Resumo do contrato em blocos do cliente (o cliente é o contratante; a sua empresa, a contratada), para a visualização e a revisão. */
  function linhasContrato(c) {
    const k = c.contrato || {};
    if (!k.temDocumento) return []; // sem contrato não há o bloco (a resposta aparece em "Dados do responsável legal")
    const p = window.CicluzContratos ? window.CicluzContratos.partesDoContrato(c, 'cliente') : { contratado: {} };
    const n = (lista) => (lista && lista.length ? lista.length + (lista.length === 1 ? ' item' : ' itens') : '');
    const o = k.objeto || {}; const itensObjeto = [[[...(o.produtoGrupoIds || []), ...(o.produtoIds || [])], 'produto ou grupo', 'produtos ou grupos'], [o.despesaIds, 'despesa', 'despesas'], [[...(o.patrimonioGrupoIds || []), ...(o.patrimonioIds || [])], 'patrimônio ou grupo', 'patrimônios ou grupos']].filter(([l]) => l && l.length).map(([l, um, varios]) => l.length + ' ' + (l.length === 1 ? um : varios)).join(', ');
    return [['Tem contrato', 'Sim'], ['Empresa contratada', p.contratado.nome], ['Objeto do contrato', itensObjeto], ['Valor', Number.isInteger(k.valorCentavos) ? D.moeda(k.valorCentavos / 100) : ''],
      ['Forma de pagamento', nomeDe(D.FORMAS_PAGAMENTO_CONTRATO, k.formaPagamento)], ['Início da vigência', k.inicio ? window.CicluzDateFields.display(k.inicio) : ''], ['Término da vigência', k.fim ? window.CicluzDateFields.display(k.fim) : ''],
      ['Reajuste', nomeDe(D.REAJUSTES_CONTRATO, k.reajuste)], ['O que está incluso', n(k.atividadesIncluidas)], ['O que não está incluso', n(k.atividadesExcluidas)], ['Condições de rescisão', k.rescisao ? 'Preenchidas' : ''], ['Tipo de contrato', k.modeloNome]];
  }
  /** Linhas do responsável legal da pessoa jurídica: o cadastro curto ou, com contrato, o completo (os dados que o contrato pede). */
  function linhasLegal(c) {
    const r = c.representante || {}; const tem = Boolean(c.contrato && c.contrato.temDocumento); const E = window.CicluzEmpresa || {};
    const base = [['Terá contrato', tem ? 'Sim' : 'Não'], ['Nome', r.nome], ['WhatsApp', r.whatsapp], ['E-mail', r.email], ['Aniversário', D.aniversarioTexto(r.aniversario)]];
    if (!tem) return [...base, ['Cargo', nomeDe(D.CARGOS_REPRESENTANTE, r.cargo)]];
    return [...base, ['Cargo na empresa', nomeDe(E.CARGOS_EMPRESA || [], r.cargoEmpresa)], ['CPF', r.cpf], ['RG', [r.rg, r.rgOrgao].filter(Boolean).join(' · ')], ['Nacionalidade', r.nacionalidade],
      ['Estado civil', nomeDe(E.ESTADOS_CIVIS || [], r.estadoCivil)], ['Profissão', r.profissao], ['Endereço', window.CicluzContratos ? window.CicluzContratos.enderecoTexto(r.endereco) : ''],
      ['Representante legal dele', r.representacao && r.representacao.precisa ? (r.representacao.representantes || []).map((p) => p.nome).filter(Boolean).join('; ') : '']];
  }
  /** Seções [título, [[rótulo, valor]]] do que está cadastrado, só com o que foi preenchido (visualização e revisão). */
  function secoesCliente(c) {
    const pj = c.tipoPessoa === 'juridica'; const completo = c.cadastro === 'completo'; const e = c.endereco || {};
    const enderecoLinhas = [['CEP', e.cep], ['Rua / logradouro', e.logradouro], ['Número', e.numero], ['Complemento', e.complemento], ['Bairro', e.bairro], ['Cidade', e.cidade], ['UF', e.uf]];
    const contato = (x, extra = []) => [['Nome', x && x.nome], ['WhatsApp', x && x.whatsapp], ['E-mail', x && x.email], ...extra];
    let secoes;
    if (!pj && !completo) secoes = [['Dados do cliente', [['Nome', c.nome], ['WhatsApp', c.whatsapp], ['E-mail', c.email], ['Data de aniversário', D.aniversarioTexto(D.aniversarioCliente(c))], ['Situação', c.situacao === 'inativo' ? 'Inativo' : 'Ativo']]], ['Endereço', enderecoLinhas]];
    else if (!pj) secoes = [
      ['Dados pessoais', [['Nome completo', c.nome], ['CPF', c.cpf], ['WhatsApp', c.whatsapp], ['E-mail', c.email], ['Data de aniversário', D.aniversarioTexto(D.aniversarioCliente(c))], ['Situação', c.situacao === 'inativo' ? 'Inativo' : 'Ativo']]],
      ['Endereço', enderecoLinhas],
      ['Informações complementares', [['Sorteio', 'Em definição']]],
    ];
    else if (!completo) secoes = [['Dados da empresa', [['CNPJ', c.cnpj], ['Razão Social', c.razaoSocial], ['Nome Fantasia', c.nomeFantasia], ['WhatsApp', c.whatsapp], ['E-mail', c.email]]], ['Endereço', enderecoLinhas]];
    else {
      secoes = [
        ['Dados cadastrais', [['CNPJ', c.cnpj], ['Razão Social', c.razaoSocial], ['Nome Fantasia', c.nomeFantasia], ['Regime tributário', nomeDe(D.REGIMES_TRIBUTARIOS, c.regimeTributario)], ['Situação', c.situacao === 'inativo' ? 'Inativo' : 'Ativo']]],
        ['Endereço', enderecoLinhas],
        ['Dados do responsável financeiro', [['Nome', c.contatoNome], ['WhatsApp', c.whatsapp], ['E-mail (financeiro e/ou fiscal)', c.email], ['Aniversário', D.aniversarioTexto(c.contatoAniversario)], ['Cargo na empresa', 'Financeiro']]],
        // Cadastro anterior a 17/11/2026 com um financeiro diferente do contato: continua à vista, para não sumir.
        ...(c.financeiro && c.financeiro.mesmo === false && (c.financeiro.nome || c.financeiro.whatsapp || c.financeiro.email) ? [['Financeiro (cadastro anterior)', contato(c.financeiro)]] : []),
        ['Informações de cobrança', [['Cliente mensal', c.contrato && c.contrato.clienteMensal ? 'Sim' : 'Não'], ...(c.contrato && c.contrato.clienteMensal ? [['Fechamento', 'Do dia 1º ao último dia do mês'], ['Forma de pagamento', 'Boleto'], ['Vencimento', 'Todo dia ' + D.CLIENTE_MENSAL.vencimentoDia]] : [])]],
        ['Quem assina pela empresa', linhasLegal(c)],
        ['Contrato', linhasContrato(c)],
      ];
    }
    // Pessoa física com contrato: os dados completos (os que o contrato pede) e o resumo do contrato.
    if (!pj && c.contrato && c.contrato.temDocumento) {
      const E = window.CicluzEmpresa || {};
      secoes = [
        ['Dados pessoais', [['Nome completo', c.nome], ['CPF', c.cpf], ['RG', [c.rg, c.rgOrgao].filter(Boolean).join(' · ')], ['Nacionalidade', c.nacionalidade], ['Estado civil', nomeDe(E.ESTADOS_CIVIS || [], c.estadoCivil)], ['Profissão', c.profissao],
          ['WhatsApp', c.whatsapp], ['E-mail', c.email], ['Data de aniversário', D.aniversarioTexto(D.aniversarioCliente(c))], ['Situação', c.situacao === 'inativo' ? 'Inativo' : 'Ativo'], ['Terá contrato', 'Sim'],
          ['Representante legal', c.representacao && c.representacao.precisa ? (c.representacao.representantes || []).map((p) => p.nome).filter(Boolean).join('; ') : '']]],
        ['Endereço', enderecoLinhas],
        ['Contrato', linhasContrato(c)],
      ];
    }
    return secoes.map(([t, l]) => [t, l.filter(([, v]) => v)]).filter(([, l]) => l.length);
  }
  const rotuloModalidade = (c) => nomeDe(D.TIPOS_PESSOA_CLIENTE, c.tipoPessoa);
  // aoEditar(titulo): devolve a função que leva à etapa daquele bloco (ou nada). Com ela, o bloco ganha o botão "Editar".
  const dlDe = (secoes, aoEditar) => {
    // compras-etapa: o mesmo espaço entre quadros das outras etapas (12 px).
    const box = el('div', 'compras-largo compras-etapa');
    secoes.forEach(([t, linhas]) => {
      const fs = el('fieldset', 'compras-fieldset compras-revisao'); fs.append(el('legend', null, t), U.listaDaRevisao(linhas));
      const editar = aoEditar && aoEditar(t); box.append(editar ? U.quadroComEditar(fs, t, editar) : fs);
    });
    return box;
  };

  /* ---------------------------------------------------------------- Formulário ---------------------------------------------------------------- */
  /** opcoes: { modelo: { tipoPessoa, cadastro }, previa } — a prévia abre o formulário no modelo escolhido e não salva nada. */
  function editarCliente(c, opcoes = {}) {
    const sv = !opcoes.previa && !opcoes.externo && SV();
    if (sv) {
      if (!doServidor.podeCadastrar) return U.avisar('Você não pode cadastrar nem alterar clientes. Peça a permissão ao administrador.');
      // Da lista vem só o resumo: abre o cadastro inteiro do servidor. Sem a permissão dos dados pessoais, não edita (não os vê).
      if (c && c.doServidor === true) {
        if (!doServidor.podeVer) return U.avisar('Para editar um cliente já gravado, peça ao administrador o acesso aos dados pessoais dos clientes. Ativar e desativar continuam liberados.');
        sv.obter(c.id).then((r) => editarCliente({ ...r.cliente, versao: r.versao }, opcoes), (e) => U.avisar(e.mensagem));
        return;
      }
    }
    let enviado = false; // cadastro enviado pelo link de teste (opcoes.externo): o modelo vem do link e a pessoa não escolhe nada acima do formulário
    U.dialogo({
      titulo: opcoes.previa ? 'Prévia — Novo cliente' : opcoes.externo ? 'Cadastro de cliente' : c ? 'Editar cliente' : 'Novo cliente', aoFechar: () => { if (opcoes.externo && !enviado) window.CicluzConviteLink.sairModoExterno(); }, ...cores(), largo: true, classe: 'compras-form-padrao', rotuloSalvar: 'Salvar Cliente',
      montar: (form, dlg) => {
        const v = c || {}; const e = v.endereco || {};
        // Nome dentro do quadro (Rodrigo, 10/12/2026; por enquanto só neste cadastro): com o campo vazio e sem foco, a linha fica como
        // sempre (nome à esquerda); ao tocar ou com informação, o nome encolhe para a linha de cima e a informação ocupa a linha toda.
        const pintarRotulos = U.rotuloNoCampo(form);
        const C = window.CicluzConsultas;
        const tel = (valor) => mascara(entrada('tel', valor || '', { inputMode: 'numeric', placeholder: '(00) 00000-0000' }), CAD().mascaraTelefone);
        /* Campos (criados uma vez; mudam de lugar conforme a modalidade, então nada digitado se perde) */
        const nome = texto(v.nome);
        const cpf = mascara(entrada('text', v.cpf || '', { inputMode: 'numeric', placeholder: '000.000.000-00', maxLength: 14 }), R().cpfMask);
        // Pessoa física: data de aniversário (dia e mês), não mais a data de nascimento completa (pedido do Rodrigo, 17/11/2026).
        const anivPF = CAD().seletoresAniversario(D.aniversarioCliente(v), { rotulo: 'Data de aniversário *' });
        const whats = tel(v.whatsapp); const mail = email(v.email);
        const cnpj = mascara(entrada('text', v.cnpj || '', { inputMode: 'numeric', placeholder: '00.000.000/0000-00', maxLength: 18 }), R().cnpjMask);
        const razao = texto(v.razaoSocial, { maxLength: 160 }); const fantasia = texto(v.nomeFantasia);
        const regime = seletor(D.REGIMES_TRIBUTARIOS, v.regimeTributario || '', 'Selecione');
        const cep = mascara(entrada('text', e.cep || '', { inputMode: 'numeric', placeholder: '00000-000', maxLength: 9 }), C.cepMask);
        const rua = texto(e.logradouro, { maxLength: 160 }); const numero = texto(e.numero, { maxLength: 20 }); const complemento = texto(e.complemento, { maxLength: 80 });
        const bairro = texto(e.bairro, { maxLength: 80 }); const cidade = texto(e.cidade, { maxLength: 80 }); const uf = seletor(C.UFS, e.uf || '', 'UF');
        const contatoNome = texto(v.contatoNome); const aniv = CAD().seletoresAniversario(v.contatoAniversario || '', { rotulo: 'Aniversário *' });
        const situacao = U.quadroSituacao('Situação do cliente', v.situacao ? v.situacao === 'ativo' : true, { dica: 'Cliente inativo continua cadastrado.' });
        const F = {
          nome: campo('Nome completo *', nome), cpf: campo('CPF *', cpf), nasc: anivPF.no, whats: campo('WhatsApp *', whats), mail: campo('E-mail', mail),
          cnpj: campo('CNPJ *', cnpj), razao: campo('Razão Social *', razao), fantasia: campo('Nome Fantasia', fantasia), regime: campo('Regime tributário', regime), contatoNome: campo('Nome do responsável *', contatoNome),
        };
        const ajudaMail = el('small', 'profiles-note', 'Usamos este e-mail para enviar notas e cobranças.'); F.mail.append(ajudaMail);
        const avisoCnpj = el('p', 'profiles-note compras-largo'); avisoCnpj.setAttribute('role', 'status');
        const avisoCep = el('p', 'profiles-note compras-largo'); avisoCep.setAttribute('role', 'status');
        const e0 = Object.values(e).some((x) => String(x || '').trim());
        // "Preencher endereço" (só nos cadastros simples): desligado, o endereço some e não é exigido; ligado, aparece o que já foi digitado.
        const endSw = U.quadroSituacao('Preencher endereço', e0, { textos: ['Sim', 'Não'], dica: 'Endereço é opcional neste cadastro.', aoMudar: () => pintarEndereco() });
        endSw.classList.add('compras-largo'); endSw.querySelector('.account-status-switch').setAttribute('aria-label', 'Preencher endereço');
        const sEnd = el('fieldset', 'compras-fieldset');
        sEnd.append(el('legend', null, 'Endereço'), endSw, campo('CEP', cep), campo('Rua / logradouro', rua), campo('Número', numero), campo('Complemento', complemento), campo('Bairro', bairro), campo('Cidade', cidade), campo('UF', uf), avisoCep);
        // Buscas já existentes (consultas-publicas.js): só preenchem o que está vazio e nunca trocam o que a pessoa digitou.
        const completar = (pares) => { pares.forEach(([alvo, valor]) => { if (valor && !alvo.value.trim()) alvo.value = valor; }); pintarRotulos(); };
        const falha = { 'nao-encontrado': 'não encontrado', indisponivel: 'consulta indisponível agora' };
        let cepFeito = D.digitos(cep.value); let cnpjFeito = D.digitos(cnpj.value);
        const aoEnter = (buscar) => (ev) => { if (ev.key === 'Enter') { ev.preventDefault(); ev.stopPropagation(); buscar(true); } };
        const buscarCep = async (forcar) => {
          const n = D.digitos(cep.value); if (n.length !== 8 || (n === cepFeito && !forcar)) return;
          const trocouCep = Boolean(cepFeito) || Boolean(forcar); cepFeito = n; // CEP diferente do que estava: o endereço novo substitui o antigo
          avisoCep.textContent = 'Buscando o endereço do CEP…';
          const r = await C.cep(n); if (D.digitos(cep.value) !== n) return;
          if (r.erro) { avisoCep.textContent = 'CEP ' + falha[r.erro] + (r.motivo ? ' (' + r.motivo + ')' : '') + ': preencha o endereço à mão.'; return; }
          const paresCep = [[rua, r.dados.logradouro], [bairro, r.dados.bairro], [cidade, r.dados.cidade], [uf, r.dados.uf]];
          if (trocouCep) paresCep.forEach(([alvo, valor]) => { alvo.value = valor || ''; }); else completar(paresCep);
          avisoCep.textContent = trocouCep ? 'CEP novo: rua, bairro, cidade e UF foram trocados. Confira o número e o complemento.' : 'Endereço do CEP conferido. Confira e informe o número.';
        };
        // Enter no campo busca na hora e troca os dados (pedido do Rodrigo, 17/11/2026), sem salvar o formulário.
        cep.addEventListener('input', () => buscarCep(false)); cep.addEventListener('keydown', aoEnter(buscarCep));
        const buscarCnpj = async (forcar) => {
          const n = D.digitos(cnpj.value); if (n.length !== 14 || (n === cnpjFeito && !forcar) || !R().cnpjValid(n)) return;
          const trocouCnpj = Boolean(cnpjFeito) || Boolean(forcar); cnpjFeito = n; // CNPJ diferente do que estava é outra empresa: os dados dela substituem os antigos
          avisoCnpj.textContent = 'Buscando os dados da empresa pelo CNPJ…';
          const r = await C.cnpj(n); if (D.digitos(cnpj.value) !== n) return;
          if (r.erro) { avisoCnpj.textContent = 'CNPJ ' + falha[r.erro] + (r.motivo ? ' (' + r.motivo + ')' : '') + ': preencha os dados à mão.'; return; }
          const x = r.dados; const en = x.endereco || {};
          const paresCnpj = [[razao, x.razaoSocial], [fantasia, x.nomeFantasia], [cep, en.cep], [rua, en.logradouro], [numero, en.numero], [complemento, en.complemento], [bairro, en.bairro], [cidade, en.cidade], [uf, en.uf]];
          if (trocouCnpj) paresCnpj.forEach(([alvo, valor]) => { alvo.value = valor || ''; }); else completar(paresCnpj);
          cepFeito = D.digitos(cep.value);
          avisoCnpj.textContent = trocouCnpj ? 'CNPJ novo: razão social, nome fantasia e endereço foram trocados pelos dados dele. Confira antes de salvar.' : 'Dados do CNPJ conferidos; só os campos vazios foram preenchidos. Confira antes de salvar.';
        };
        cnpj.addEventListener('input', () => buscarCnpj(false)); cnpj.addEventListener('keydown', aoEnter(buscarCnpj));

        /* Contato do financeiro e do representante: "O mesmo da etapa anterior" no quadro Sim / Não (como em Fornecedores) */
        function contatoBloco(dados, sufixo, anterior, titulo, aoPintar) {
          const s = el('fieldset', 'compras-fieldset'); s.append(el('legend', null, titulo));
          const mesmo = U.quadroSituacao('O mesmo da etapa anterior', Boolean(dados && dados.mesmo), { textos: ['Sim', 'Não'], dica: 'Preenche o nome, o WhatsApp e o e-mail com os da etapa anterior.', aoMudar: () => pintar() });
          mesmo.classList.add('compras-largo');
          mesmo.querySelector('.account-status-switch').setAttribute('aria-label', 'O mesmo da etapa anterior (' + sufixo + ')');
          const n = texto(dados && dados.nome); const w = tel(dados && dados.whatsapp); const m = email(dados && dados.email);
          const pintar = () => {
            const copia = mesmo.ativo;
            if (copia) { const a = anterior(); n.value = a.nome; w.value = a.whatsapp; m.value = a.email; }
            [n, w, m].forEach((i) => { i.readOnly = copia; });
            if (aoPintar) aoPintar(copia);
          };
          s.append(mesmo, campo('Nome do ' + sufixo, n), campo('WhatsApp do ' + sufixo, w), campo('E-mail do ' + sufixo, m));
          return { no: s, mesmo, nome: n, whatsapp: w, email: m, pintar, ler: () => ({ mesmo: mesmo.ativo, nome: n.value.trim(), whatsapp: w.value.trim(), email: m.value.trim() }) };
        }
        // O responsável financeiro é o próprio contato da etapa 2. Só o cadastro antigo com um financeiro diferente
        // (mesmo: false) guarda outra pessoa; ela continua no registro, sem ser sobrescrita.
        const contatoAtual = () => ({ nome: contatoNome.value.trim(), whatsapp: whats.value.trim(), email: mail.value.trim() });
        const finAntigo = v.financeiro && v.financeiro.mesmo === false && (v.financeiro.nome || v.financeiro.whatsapp || v.financeiro.email) ? v.financeiro : null;
        const fin = { ler: () => finAntigo || { mesmo: true, ...contatoAtual() }, pintar: () => {} };
        // Aniversário do responsável legal (18/11/2026, Rodrigo): dia e mês, no mesmo campo do responsável financeiro. Com
        // "O mesmo da etapa anterior" ligado, mostra o da etapa anterior, travado, e é esse que vai para o cadastro.
        const repAniv = CAD().seletoresAniversario((v.representante && v.representante.aniversario) || '', { rotulo: 'Aniversário do assinante' });
        let repAnivProprio = repAniv.input.value;
        const pintarRepAniv = (copia) => {
          if (copia && !repAniv.input.readOnly) repAnivProprio = repAniv.input.value;
          repAniv.input.value = copia ? aniv.input.value : repAnivProprio;
          repAniv.input.readOnly = copia;
          repAniv.no.querySelectorAll('button').forEach((b) => { b.disabled = copia; });
        };
        const rep = contatoBloco(v.representante, 'assinante', () => contatoAtual(), 'Quem assina pela empresa', (copia) => { pintarRepAniv(copia); sincronizarCompleto(copia); });
        rep.no.append(repAniv.no);
        const repCargo = seletor(D.CARGOS_REPRESENTANTE, (v.representante && v.representante.cargo) || '', 'Selecione');
        const repCargoCampo = campo('Cargo na empresa', repCargo); rep.no.append(repCargoCampo);
        /* "Terá contrato?" (18/11/2026, Rodrigo): a primeira pergunta da etapa do responsável legal. Com Não, fica o cadastro curto
           (o mesmo da etapa anterior, ou nome, WhatsApp, e-mail, aniversário e cargo) e o cadastro vai direto para a Revisão. Com Sim,
           o responsável legal é cadastrado por completo — o mesmo bloco dos responsáveis legais de Dados da Empresa (cargo: proprietário,
           sócio-proprietário, diretor não sócio ou procurador; qualificação; endereço; representante legal) —, esses dados entram no
           contrato e o cadastro ganha a etapa Contrato. Campos novos e opcionais em "representante" (cargoEmpresa, cpf, rg…): sem migração. */
        const E = window.CicluzEmpresa;
        const CHAVES_COMPLETO = ['cpf', 'rg', 'rgOrgao', 'genero', 'nacionalidadePais', 'nacionalidade', 'estadoCivil', 'profissao', 'endereco', 'nascimento', 'representacao'];
        const rv = v.representante || {};
        const rc = E && E.responsaveisDe ? E.responsaveisDe({ responsaveis: [{ ...rv, cargo: rv.cargoEmpresa || '' }] })[0] : null;
        const caixaCompleta = el('div', 'compras-etapa compras-largo');
        const tituloCompleto = (cargo) => 'Assinante no contrato' + (nomeDe(E.CARGOS_EMPRESA, cargo) ? ' — ' + nomeDe(E.CARGOS_EMPRESA, cargo) : '');
        const refazerCompleto = () => { if (rc) caixaCompleta.replaceChildren(E.blocoResponsavel(rc, { titulo: tituloCompleto })); };
        const temCt = U.quadroSituacao('Terá contrato?', Boolean(rc && (v.contrato || {}).temDocumento), { textos: ['Sim', 'Não'], dica: 'Com Sim, os dados completos de quem assina são pedidos aqui e entram no contrato, e o cadastro ganha a etapa Contrato.', aoMudar: () => aoMudarContrato() });
        temCt.classList.add('compras-largo'); temCt.querySelector('.account-status-switch').setAttribute('aria-label', 'Terá contrato?');
        rep.no.querySelector('legend').after(temCt);
        const comContrato = () => Boolean(rc) && temCt.ativo;
        const camposCurtos = [...[rep.nome, rep.whatsapp, rep.email].map((i) => i.closest('.compras-campo')), repCargoCampo];
        const trio = [['nome', rep.nome], ['whatsapp', rep.whatsapp], ['email', rep.email]];
        // "O mesmo da etapa anterior" com contrato: o nome, o WhatsApp e o e-mail do bloco completo acompanham os da etapa anterior.
        function sincronizarCompleto(copia) {
          if (!comContrato() || !copia) return;
          const a = contatoAtual(); if (rc.nome === a.nome && rc.whatsapp === a.whatsapp && rc.email === a.email) return;
          Object.assign(rc, a); refazerCompleto();
        }
        function pintarLegal() { const sim = comContrato(); camposCurtos.forEach((no) => mostrar(no, !sim)); mostrar(caixaCompleta, sim); }
        // Trocar a resposta nunca apaga: o que foi digitado num formato passa para o outro quando lá está vazio.
        function aoMudarContrato() {
          if (tipo === 'fisica') { if (rcPF) sincronizarPF(); desenhar(); return; }
          if (comContrato()) { trio.forEach(([k, i]) => { if (!String(rc[k] || '').trim()) rc[k] = i.value.trim(); }); refazerCompleto(); }
          else if (rc && !rep.mesmo.ativo) trio.forEach(([k, i]) => { if (!i.value.trim()) i.value = rc[k] || ''; });
          pintarLegal(); const p = passo; desenhar(); ir(p);
        }
        refazerCompleto(); pintarLegal();
        /* Pessoa física com contrato (18/11/2026, Rodrigo): a mesma pergunta "Terá contrato?", logo depois da Situação. Com Sim, o cadastro
           ganha as etapas Dados do cliente · Contrato · Revisão, e os dados do cliente são pedidos por completo (o mesmo bloco de Dados da
           Empresa, sem o cargo), porque são eles que qualificam o cliente no contrato. No link de cadastro a pergunta não aparece. */
        const rcPF = E && E.responsaveisDe ? E.responsaveisDe({ responsaveis: [{ nome: v.nome, cpf: v.cpf, rg: v.rg, rgOrgao: v.rgOrgao, genero: v.genero, nacionalidadePais: v.nacionalidadePais, nacionalidade: v.nacionalidade, estadoCivil: v.estadoCivil, profissao: v.profissao,
          whatsapp: v.whatsapp, email: v.email, endereco: v.endereco, nascimento: v.nascimento, representacao: v.representacao }] })[0] : null;
        const caixaPF = el('div', 'compras-etapa compras-largo');
        const refazerPF = () => { if (rcPF) caixaPF.replaceChildren(E.blocoResponsavel(rcPF, { semCargo: true, quem: 'cliente', quemLegal: 'cliente', titulo: () => 'Dados do cliente para o contrato' })); };
        const contratoPF = () => tipo === 'fisica' && !opcoes.externo && Boolean(rcPF) && temCt.ativo;
        // Os mesmos dados nos dois formatos (curto e completo): ao trocar, o que está vazio de um lado recebe o que foi digitado no outro.
        function sincronizarPF() {
          const pares = [[rcPF, 'nome', nome], [rcPF, 'cpf', cpf], [rcPF, 'whatsapp', whats], [rcPF, 'email', mail], [rcPF.endereco, 'cep', cep], [rcPF.endereco, 'logradouro', rua], [rcPF.endereco, 'numero', numero],
            [rcPF.endereco, 'complemento', complemento], [rcPF.endereco, 'bairro', bairro], [rcPF.endereco, 'cidade', cidade], [rcPF.endereco, 'uf', uf]];
          if (contratoPF()) { pares.forEach(([alvo, k, i]) => { if (!String(alvo[k] || '').trim()) alvo[k] = i.value.trim(); }); refazerPF(); }
          else pares.forEach(([alvo, k, i]) => { if (!String(i.value || '').trim()) i.value = alvo[k] || ''; });
        }
        refazerPF();
        const lerRepresentante = () => {
          const basico = rep.ler(); const comp = comContrato() ? E.lerResponsavel(rc) : null;
          // Sem contrato agora, o que já estava gravado do cadastro completo fica guardado como está.
          const guardado = Object.fromEntries(['cargoEmpresa', ...CHAVES_COMPLETO].filter((k) => rv[k] !== undefined).map((k) => [k, rv[k]]));
          return { ...guardado, ...basico, ...(comp ? { nome: comp.nome, whatsapp: comp.whatsapp, email: comp.email, cargoEmpresa: comp.cargo, ...Object.fromEntries(CHAVES_COMPLETO.map((k) => [k, comp[k]])) } : {}),
            cargo: repCargo.value, aniversario: rep.mesmo.ativo ? aniv.valor() : repAniv.valor() };
        };

        /* Informações de Pagamento (sempre à vista): forma de pagamento, recorrência, valor e referência ao salário mínimo (mesmos componentes de Fornecedores) */
        const ct = v.contrato || {};
        const fixo = (rotulo, valor) => campo(rotulo, entrada('text', valor, { readOnly: true }));
        // Cliente mensal (18/11/2026, Rodrigo): ao marcar Sim, os três campos aparecem já preenchidos com a regra do cliente mensal, só para leitura.
        const camposMensal = [
          fixo('Fechamento', 'Do dia 1º ao último dia do mês'),
          fixo('Forma de pagamento', (D.FORMAS_PAGAMENTO_CONTRATO.find(([id]) => id === D.CLIENTE_MENSAL.formaPagamento) || [])[1] || ''),
          fixo('Vencimento', 'Todo dia ' + D.CLIENTE_MENSAL.vencimentoDia),
        ];
        const pintarMensal = () => camposMensal.forEach((no) => mostrar(no, mensal.ativo));
        const mensal = U.quadroSituacao('É cliente mensal?', Boolean(ct.clienteMensal), { textos: ['Sim', 'Não'], dica: 'Ao marcar Sim, o fechamento, a forma de pagamento e o vencimento já vêm preenchidos.', aoMudar: () => { pintarMensal(); etapaCt.pintar(); } });
        mensal.classList.add('compras-largo');
        mensal.querySelector('.account-status-switch').setAttribute('aria-label', 'É cliente mensal?');
        // Informações de cobrança (17/11/2026, Rodrigo): só a pergunta "É cliente mensal?". Forma de pagamento, recorrência,
        // valor, salário mínimo, vigência, reajuste e observações saíram da tela; o que já estava gravado em contrato fica
        // guardado como está. Ligar "cliente mensal" grava boleto e vencimento no dia 10, a regra de antes.
        const cDados = el('fieldset', 'compras-fieldset'); cDados.append(el('legend', null, 'Informações de cobrança'), mensal, ...camposMensal); pintarMensal();

        /* Revisão (última etapa do completo) */
        const revisao = el('div', 'compras-largo');

        /* Controles principais */
        const m0 = c ? v : (opcoes.modelo || v);
        let tipo = m0.tipoPessoa === 'juridica' ? 'juridica' : 'fisica';
        // Cliente novo cadastrado aqui dentro (não o link nem a prévia): Pessoa Jurídica abre no cadastro em etapas, com a barra
        // de evolução, como era antes de 17/11/2026 (pedido do Rodrigo); Pessoa Física continua numa página só.
        // Cadastro antigo aberto para editar (18/11/2026, Rodrigo): a Pessoa Jurídica abre sempre no formato atual, em etapas, mesmo a que
        // foi gravada como "Simples", para os campos novos aparecerem e o cadastro ficar no padrão ao salvar. Nada muda no que está gravado enquanto não salvar.
        const porDentro = !opcoes.externo && !opcoes.previa;
        const novoPorDentro = !c && porDentro;
        let cadastro = m0.cadastro === 'completo' || (porDentro && tipo === 'juridica') ? 'completo' : 'simples';
        let passo = 0;
        // (Criado aqui, depois de "tipo" existir: a etapa pergunta o tipo de pessoa ao ser montada.)
        // Etapa Contrato (18/11/2026, Rodrigo): o mesmo contrato em blocos do cadastro de fornecedor (contratos.js). Aqui o cliente é o
        // contratante e a sua empresa é a contratada. A pergunta "Terá contrato?" fica na etapa do responsável legal e grava temDocumento (campo novo e opcional); "tem" segue como era.
        const etapaCt = window.CicluzContratos.etapaContrato({ contrato: ct, papel: 'cliente', lerRegistro: () => registro(), cores, mensal: () => tipo === 'juridica' && mensal.ativo, temExterno: () => (tipo === 'fisica' ? contratoPF() : comContrato()) });
        // Cliente mensal manda na forma de pagamento e no vencimento (boleto, dia 10), como antes; deixou de ser mensal, o dia 10 sai.
        const lerContrato = () => ({
          ...ct, ...etapaCt.ler(), tem: true, clienteMensal: mensal.ativo,
          ...(mensal.ativo ? { formaPagamento: D.CLIENTE_MENSAL.formaPagamento, vencimentoDia: D.CLIENTE_MENSAL.vencimentoDia, vencimentoData: '' } : ct.clienteMensal ? { vencimentoDia: null } : {}),
        });
        // Uma só seção no alto: Pessoa Física e Pessoa Jurídica lado a lado. O seletor Simples | Completo saiu da tela (18/11/2026, Rodrigo):
        // Pessoa Jurídica é sempre em etapas; Pessoa Física abre na modalidade em que foi gravada (nova: uma página só).
        // A escolha só muda a tela depois de pedirTroca/aplicar (que pode pedir confirmação); pintarTopo() redesenha a partir de tipo e cadastro.
        const ICO_PF = '<path d="M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM4 21a8 8 0 0 1 16 0"/>';
        const cartoesTopo = el('div', 'compras-tipo-cartoes'); cartoesTopo.setAttribute('role', 'radiogroup'); cartoesTopo.setAttribute('aria-label', 'Tipo de cliente');
        const topo = ['fisica', 'juridica'].map((id) => {
          const box = el('div', 'compras-tipo-cartao');
          const cab = el('button', 'compras-tipo-cab'); cab.type = 'button'; cab.setAttribute('role', 'radio');
          const ic = el('span', 'compras-linha-icone'); ic.setAttribute('aria-hidden', 'true'); ic.innerHTML = U.svg(id === 'fisica' ? ICO_PF : U.ICONES.predio);
          const tx = el('span', 'compras-cartao-texto'); tx.append(el('strong', null, id === 'fisica' ? 'PF - Pessoa Física' : 'PJ - Pessoa Jurídica'));
          const marca = el('span', 'compras-cartao-marca'); marca.setAttribute('aria-hidden', 'true'); marca.innerHTML = '<svg viewBox="0 0 24 24"><path d="m5 12.5 4.5 4.5L19 7.5"/></svg>';
          cab.append(ic, tx, marca);
          cab.onclick = () => { if (id !== tipo) pedirTroca('tipo', id === 'juridica'); };
          box.append(cab); cartoesTopo.append(box);
          return { id, box, cab };
        });
        function pintarTopo() {
          topo.forEach((t) => {
            const on = t.id === tipo; t.box.dataset.marcado = String(on); t.cab.setAttribute('aria-checked', String(on));
          });
        }
        const tipoSw = { set ativo(_) { pintarTopo(); }, get ativo() { return tipo === 'juridica'; } };
        const tipoBox = el('div', 'account-status compras-situacao-quadro compras-tipo-pessoa'); tipoBox.append(el('span', null, 'Tipo de cliente'), cartoesTopo);
        pintarTopo();
        tipoBox.classList.add('compras-largo');
        const barraBox = el('div', 'compras-largo stepper-caixa');
        const corpo = el('div', 'compras-largo');
        const erroEtapa = el('p', 'profiles-error compras-largo'); erroEtapa.setAttribute('role', 'alert');
        const nav = el('div', 'compras-form-rodape compras-etapas-nav compras-largo');
        let barra = null; let passos = [];

        const temDadosPF = () => [nome, cpf].some((i) => i.value.trim()) || Boolean(anivPF.valor());
        const temDadosPJ = () => [cnpj, razao, fantasia, contatoNome].some((i) => i.value.trim()) || rep.ler().nome;
        /** Trocar de tipo nunca apaga: o que já foi digitado fica guardado. Pede confirmação quando há risco de a pessoa achar que perdeu. */
        function pedirTroca(qual, ligado) {
          const novoTipo = ligado ? 'juridica' : 'fisica'; const novoCad = cadastro;
          const reverter = () => { tipoSw.ativo = !ligado; };
          const risco = tipo === 'fisica' ? temDadosPF() : temDadosPJ();
          if (!risco) { aplicar(novoTipo, novoCad); return; }
          let confirmado = false;
          U.dialogo({
            titulo: 'Trocar o tipo de pessoa?', ...cores(), rotuloSalvar: 'Trocar',
            montar: (f2) => { f2.append(el('p', null, 'Os dados de ' + (tipo === 'fisica' ? 'Pessoa Física' : 'Pessoa Jurídica') + ' ficam guardados no cadastro, mas não aparecem enquanto ele for ' + (novoTipo === 'fisica' ? 'Pessoa Física' : 'Pessoa Jurídica') + '. Nada é apagado.')); },
            salvar: () => { confirmado = true; aplicar(novoTipo, novoCad); },
            aoFechar: () => { if (!confirmado) reverter(); },
          });
        }
        function aplicar(novoTipo, novoCad) { tipo = novoTipo; cadastro = porDentro && novoTipo === 'juridica' ? 'completo' : novoPorDentro ? 'simples' : novoCad; passo = 0; desenhar(); }

        /* Páginas de cada modalidade (os mesmos campos mudam de lugar) */
        const bloco = (...nos) => nos;
        // Pessoa jurídica em etapas: nome fantasia e regime obrigatórios; o " *" entra e sai do rótulo com a modalidade. O endereço, quando é
        // informado, vai sempre completo, com o complemento (29/11/2026, Rodrigo): os campos dele têm " *" em toda modalidade.
        const obrigatorioNaPJ = [F.fantasia, F.regime];
        const doEndereco = [cep, rua, numero, complemento, bairro, cidade, uf].map((i) => i.closest('label'));
        const marcar = (l, sim) => { const r = l && l.querySelector('.compras-rotulo'); if (!r) return; const base = r.textContent.endsWith(' *') ? r.textContent.slice(0, -2) : r.textContent; r.textContent = sim ? base + ' *' : base; };
        function marcarObrigatorios() {
          const sim = tipo === 'juridica' && cadastro === 'completo';
          obrigatorioNaPJ.forEach((l) => marcar(l, sim)); doEndereco.forEach((l) => marcar(l, true));
        }
        function paginas() {
          marcarObrigatorios();
          // Padrão único (18/11/2026, Rodrigo): nada fica solto fora de moldura. O "Tipo de cliente" e a "Situação do cliente" abrem o
          // primeiro quadro (como a categoria e a situação no cadastro de fornecedor); no link de cadastro eles não aparecem.
          // "Terá contrato?": na pessoa física vem depois da Situação; na jurídica, abre a etapa do responsável legal (o mesmo interruptor muda de lugar).
          const sit = opcoes.externo ? [] : [tipoBox, situacao, ...(tipo === 'fisica' && rcPF ? [temCt] : [])];
          if (tipo === 'juridica' && temCt.parentNode !== rep.no) rep.no.querySelector('legend').after(temCt);
          // Cada assunto dentro de um quadro com borda e título (pedido do Rodrigo, 17/11/2026): nenhum campo fica solto.
          const quadro = (legenda, ...nos) => { const q = el('fieldset', 'compras-fieldset'); q.append(el('legend', null, legenda), ...nos); return q; };
          if (contratoPF()) return [bloco(quadro('Dados do cliente', ...sit, F.nasc), caixaPF), bloco(...etapaCt.nos), bloco(revisao)];
          // Cadastro simples: os dados e a Revisão (29/11/2026, Rodrigo), como os outros; no link de cadastro, uma página só.
          const comRevisao = !opcoes.externo && !opcoes.previa;
          if (tipo === 'fisica' && cadastro === 'simples') return [bloco(quadro('Dados pessoais', ...sit, F.nome, F.whats, F.mail, F.nasc), sEnd), ...(comRevisao ? [bloco(revisao)] : [])];
          if (tipo === 'fisica') {
            const comp = el('fieldset', 'compras-fieldset'); comp.append(el('legend', null, 'Sorteio'), el('p', 'profiles-note', 'Sorteio — Em definição'), el('small', 'profiles-note', 'Funcionalidade futura: por enquanto não há número, participação, prêmio nem regra de sorteio.'));
            return [bloco(quadro('Dados pessoais', ...sit, F.nome, F.cpf, F.whats, F.mail, F.nasc)), bloco(sEnd), bloco(comp), bloco(revisao)];
          }
          if (cadastro === 'simples') return [bloco(quadro('Dados da empresa', ...sit, F.cnpj, avisoCnpj, F.razao, F.fantasia, F.whats, F.mail), sEnd), ...(comRevisao ? [bloco(revisao)] : [])];
          // 17/11/2026 (Rodrigo): o contato e o financeiro viram uma etapa só, "Dados do responsável financeiro": o quadro
          // "Dados do responsável" em cima e as Informações de Pagamento embaixo; não existe mais um contato do financeiro à parte.
          const contato = el('fieldset', 'compras-fieldset'); contato.append(el('legend', null, 'Dados do responsável financeiro'), F.contatoNome, F.whats, F.mail, aniv.no, fixo('Cargo na empresa', 'Financeiro'));
          // 18/11/2026 (Rodrigo): as Informações de cobrança ficam embaixo dos dados do responsável financeiro, na mesma etapa; a etapa
          // Contrato traz o contrato em blocos, o mesmo do cadastro de fornecedor.
          return [bloco(quadro('Dados da empresa', ...sit, F.cnpj, avisoCnpj, F.razao, F.fantasia, F.regime), sEnd), bloco(contato, cDados), bloco(rep.no, caixaCompleta), ...(comContrato() ? [bloco(...etapaCt.nos)] : []), bloco(revisao)];
        }
        /** Cadastro lido do formulário: só o tipo e a modalidade em uso (o resto do registro fica como está). */
        // "Preencher endereço" mora dentro do quadro Endereço: desligado, o quadro mostra só a pergunta (compras-so-pergunta, em compras.css).
        function pintarEndereco() { const simples = cadastro === 'simples'; mostrar(endSw, simples); sEnd.classList.toggle('compras-so-pergunta', simples && !endSw.ativo); }
        function ler() {
          const base = { tipoPessoa: tipo, cadastro, ...(opcoes.externo ? {} : { situacao: situacao.ativo ? 'ativo' : 'inativo' }) };
          const endereco = cadastro === 'simples' && !endSw.ativo ? (c && c.endereco ? c.endereco : undefined) : { cep: cep.value.trim(), logradouro: rua.value.trim(), numero: numero.value.trim(), complemento: complemento.value.trim(), bairro: bairro.value.trim(), cidade: cidade.value.trim(), uf: uf.value };
          if (contratoPF()) {
            const p = E.lerResponsavel(rcPF);
            return { ...base, nome: p.nome, cpf: p.cpf, whatsapp: p.whatsapp, email: p.email, endereco: p.endereco, rg: p.rg, rgOrgao: p.rgOrgao, genero: p.genero, nacionalidadePais: p.nacionalidadePais, nacionalidade: p.nacionalidade, estadoCivil: p.estadoCivil, profissao: p.profissao,
              representacao: p.representacao, aniversario: anivPF.valor(), nascimento: p.nascimento || (v.nascimento && v.nascimento.slice(5) === anivPF.valor() ? v.nascimento : undefined), contrato: { ...ct, ...etapaCt.ler() } };
          }
          // Pessoa física que tinha contrato e deixou de ter: só a resposta muda; o contrato preenchido fica guardado.
          if (tipo === 'fisica' && ct.temDocumento && !opcoes.externo) base.contrato = { ...ct, temDocumento: false };
          if (tipo === 'fisica') return { ...base, nome: nome.value.trim(), whatsapp: whats.value.trim(), email: mail.value.trim(), aniversario: anivPF.valor(), nascimento: v.nascimento && v.nascimento.slice(5) === anivPF.valor() ? v.nascimento : undefined, endereco, ...(cadastro === 'completo' ? { cpf: cpf.value.trim() } : {}) };
          if (cadastro === 'simples') return { ...base, cnpj: cnpj.value.trim(), razaoSocial: razao.value.trim(), nomeFantasia: fantasia.value.trim(), whatsapp: whats.value.trim(), email: mail.value.trim(), endereco };
          fin.pintar(); rep.pintar();
          return { ...base, cnpj: cnpj.value.trim(), razaoSocial: razao.value.trim(), nomeFantasia: fantasia.value.trim(), regimeTributario: regime.value, endereco, whatsapp: whats.value.trim(), email: mail.value.trim(),
            contatoNome: contatoNome.value.trim(), contatoAniversario: aniv.valor(), financeiro: fin.ler(), representante: lerRepresentante(), contrato: lerContrato() };
        }
        const registro = () => ({ ...(c || {}), ...ler(), id: c ? c.id : undefined });
        const conferir = () => {
          const faltas = D.validarClienteEtapas(registro(), R(), { clientes: clientes() });
          // Com contrato, o bloco completo do responsável legal é conferido com as mesmas regras de Dados da Empresa (formato de CPF, WhatsApp, CEP…).
          if (tipo === 'juridica' && cadastro === 'completo' && comContrato() && !faltas[2]) faltas[2] = E.validarResponsaveis({ responsaveis: [E.lerResponsavel(rc)] }).split('responsável 1').join('assinante');
          if (contratoPF() && !faltas[0]) faltas[0] = E.validarResponsaveis({ responsaveis: [E.lerResponsavel(rcPF)] }).split('do responsável 1').join('do cliente');
          return faltas;
        };

        const voltar = botao('Voltar', () => ir(passo - 1), 'btn secondary footer-cancel-accent form-back-action');
        voltar.insertAdjacentHTML('beforeend', '<svg class="footer-action-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="m15 5-7 7 7 7"/></svg>');
        // Na prévia do formulário (Enviar › Visualizar formulário) as etapas abrem livres, pela barra ou pelo Avançar: é só para ver (29/11/2026).
        const avancar = botao('Avançar', () => { const falta = opcoes.previa ? '' : conferir()[passo]; if (falta) { erroEtapa.textContent = falta; U.sinalizarObrigatorios(passos[passo]); return; } ir(passo + 1); }, 'btn form-next-action');
        const cancelar = botao('Cancelar', () => dlg.close(), 'btn secondary footer-cancel-accent');
        const salvarFim = el('button', 'btn', 'Salvar'); salvarFim.type = 'submit';
        function desenhar() {
          tipoSw.ativo = tipo === 'juridica'; pintarEndereco();
          // Pessoa jurídica em etapas: o e-mail do responsável é o que recebe notas e cobranças, e é obrigatório (17/11/2026, Rodrigo).
          const pjEtapas = tipo === 'juridica' && cadastro === 'completo';
          const rotE = pjEtapas ? 'E-mail (financeiro e/ou fiscal) *' : tipo === 'fisica' ? 'E-mail *' : 'E-mail';
          F.mail.querySelector('.compras-rotulo').textContent = rotE; mail.setAttribute('aria-label', rotE);
          mostrar(ajudaMail, pjEtapas);
          const pags = paginas();
          passos = pags.map((nos) => { const d = el('div', 'compras-etapa'); d.append(...nos); return d; });
          corpo.replaceChildren(...passos);
          const nomes = D.etapasCliente(tipo, cadastro, { semContrato: !comContrato(), contratoPF: contratoPF(), semRevisao: Boolean(opcoes.externo || opcoes.previa) });
          if (nomes.length) {
            barra = window.CicluzStepper.create({ layout: 'anel', steps: nomes.map((label) => ({ label })), current: 0, label: 'Etapas do cadastro do cliente', podeIr: (i) => Boolean(c) || Boolean(opcoes.previa) || i <= passo || conferir().slice(0, i).every((f) => !f), vigiar: form, onSelect: (i) => ir(i) }); // etapa liberada quando as anteriores estão completas (29/11/2026)
            barraBox.replaceChildren(barra.el); mostrar(barraBox, true); U.topoDoCartao(form);
          } else { barra = null; barraBox.replaceChildren(); mostrar(barraBox, false); } // sem barra, a caixa vazia não ocupa espaço entre os quadros
          ir(0);
        }
        function ir(i) {
          passo = Math.max(0, Math.min(passos.length - 1, i));
          passos.forEach((p, k) => mostrar(p, k === passo));
          if (barra) barra.update(nomes0(), passo);
          erroEtapa.textContent = '';
          if ((tipo === 'juridica' && cadastro === 'completo') || contratoPF()) etapaCt.pintar(); // as partes e o cliente mensal vêm das outras etapas
          const ultima = passo === passos.length - 1; const etapas = passos.length > 1;
          if (etapas && ultima) {
            // Cada bloco da revisão leva à etapa de onde os dados vieram.
            const etapaDoBloco = { 'Dados cadastrais': 0, 'Dados pessoais': 0, 'Dados do cliente': 0, 'Dados da empresa': 0, 'Financeiro (cadastro anterior)': 1, 'Endereço': tipo === 'juridica' || cadastro === 'simples' ? 0 : 1, 'Informações complementares': 2, 'Dados do responsável financeiro': 1, 'Informações de cobrança': 1, 'Quem assina pela empresa': 2, 'Contrato': 3 };
            if (contratoPF()) Object.assign(etapaDoBloco, { 'Endereço': 0, 'Contrato': 1 });
            revisao.replaceChildren(el('p', 'profiles-note', 'Confira os dados antes de salvar. Para corrigir, toque em Editar no bloco.'), dlDe(secoesCliente(registro()), (t) => (t in etapaDoBloco ? () => ir(etapaDoBloco[t]) : null)));
          }
          pintarRotulos();
          U.subirAoTopo(barra ? barra.el : barraBox, form);
          nav.replaceChildren(...(etapas ? [passo > 0 && voltar, cancelar, (c || ultima) && salvarFim, !ultima && avancar] : [cancelar, salvarFim]).filter(Boolean));
        }
        const nomes0 = () => D.etapasCliente(tipo, cadastro, { semContrato: !comContrato(), contratoPF: contratoPF(), semRevisao: Boolean(opcoes.externo || opcoes.previa) }).map((label) => ({ label }));
        form.append(barraBox, corpo, erroEtapa, nav);
        desenhar();
        // Cliente já cadastrado, em etapas, abre na Revisão dos dados, como em Dados da Empresa (18/11/2026, Rodrigo). Novo começa na 1ª etapa; o de uma página só abre no formulário.
        if (c && passos.length > 1) ir(passos.length - 1);
        return { ler, registro, conferir, ir, get datas() { return (tipo === 'juridica' && cadastro === 'completo' && comContrato()) || contratoPF() ? etapaCt.datas() : []; } };
      },
      salvar: (ctx) => {
        if (opcoes.previa) return 'Isto é só uma prévia do formulário: nada é salvo.';
        if (ctx.datas.some((d) => !d.checkValidity())) return 'Confira as datas: use DD/MM/AA.';
        const dados = ctx.ler();
        const faltas = ctx.conferir(); const k = faltas.findIndex(Boolean);
        if (k >= 0) { ctx.ir(k); return faltas[k]; }
        const agora = S.agoraIso();
        if (sv) {
          const pedido = c ? sv.editar(c.id, c.versao, { ...dados, id: c.id }) : sv.criar({ id: S.novoId('cl'), situacao: 'ativo', ...dados, criadoEm: agora, atualizadoEm: agora });
          return pedido.then((r) => {
            doServidor.lista = null; render();
            U.avisar('Cliente salvo.' + (r.avisos && r.avisos.length ? ' ' + r.avisos.join(' ') : ''));
          }, (e) => e.mensagem);
        }
        const ok = S.transacao((d) => {
          if (!Array.isArray(d.clientes)) d.clientes = [];
          if (c) {
            const x = d.clientes.find((y) => y.id === c.id);
            if (!x) throw new Error('cliente');
            if (x.cadastro !== dados.cadastro || x.tipoPessoa !== dados.tipoPessoa) x.historico = [...(x.historico || []), { em: agora, de: (x.tipoPessoa || '') + '/' + (x.cadastro || ''), para: dados.tipoPessoa + '/' + dados.cadastro }];
            Object.assign(x, dados, { atualizadoEm: agora });
          } else d.clientes.push({ id: S.novoId('cl'), situacao: 'ativo', ...dados, ...(opcoes.externo ? { situacao: 'inativo', statusCadastro: 'recebido', origem: 'link-teste' } : {}), criadoEm: agora, atualizadoEm: agora });
        });
        if (!ok) return 'Não foi possível salvar neste navegador.';
        render();
        if (opcoes.externo) { enviado = true; window.CicluzConviteLink.confirmarRecebimento(cores()); return; }
        U.avisar('Cliente salvo.');
      },
    });
  }

  /* ---------------------------------------------------------------- Visualização e situação ---------------------------------------------------------------- */
  function visualizar(c) {
    if (c && c.doServidor === true) {
      SV().obter(c.id).then((r) => visualizar(comOcultos(r.cliente, r.ocultos)), (e) => U.avisar(e.mensagem));
      return;
    }
    U.dialogo({
      titulo: 'Cliente — ' + D.nomeCliente(c), ...cores(), largo: true,
      montar: (form) => {
        form.append(el('p', 'profiles-note compras-largo', rotuloModalidade(c) + (c.situacao === 'inativo' ? ' · Inativo' : '')), dlDe(secoesCliente(c)));
      },
    });
  }
  function alternarSituacao(c) {
    const sv = c && c.doServidor === true && SV();
    // No servidor: relê o cadastro e grava só a situação (sem os dados pessoais: o servidor mantém os guardados).
    const run = sv ? () => sv.obter(c.id).then((r) => sv.editar(c.id, r.versao, { ...r.cliente, situacao: c.situacao === 'inativo' ? 'ativo' : 'inativo' }))
      .then(() => { doServidor.lista = null; render(); }, (e) => e.mensagem) : () => { const ok = S.transacao((d) => { const x = d.clientes.find((y) => y.id === c.id); x.situacao = c.situacao === 'inativo' ? 'ativo' : 'inativo'; x.atualizadoEm = S.agoraIso(); }); if (ok) render(); return ok ? undefined : 'Não foi possível salvar neste navegador.'; };
    if (c.situacao === 'inativo') run();
    else U.confirmar('Desativar cliente', '"' + D.nomeCliente(c) + '" fica inativo, mas continua cadastrado: nada é apagado.', 'Desativar', run, cores());
  }

  /* ---------------------------------------------------------------- Lista (mesmo padrão de DES - Fornecedores) ---------------------------------------------------------------- */
  let tela = null; let busca = '';
  function abrir() {
    if (!tela) {
      const caminho = (typeof sections !== 'undefined' && sections[0] ? sections[0][0] : 'Entradas · Vendas') + ' / Cadastros Geral / VND - Clientes';
      tela = U.criarTela({ id: 'vnd-clientes', titulo: 'VND - Clientes', caminho, icone: 'cadastro', voltar: () => menuBack(0, 'Cadastros Geral')(), ...cores() });
      U.atalho(tela, 'Novo cliente', 'M12 5v14M5 12h14', () => editarCliente(), { criar: true });
      U.topoDoCartao(tela.view); // mesmo cabeçalho do cadastro, só o principal (Rodrigo, 11/12/2026); liga também o padrão de referência
    }
    tela.ativar();
    // Com login, relê do servidor a cada abertura.
    doServidor.lista = null; doServidor.erro = '';
    render();
  }
  function render() {
    if (!tela) return;
    if (SV() && !doServidor.lista) {
      if (!doServidor.carregando && !doServidor.erro) carregarDoServidor();
      tela.body.replaceChildren(U.vazio(doServidor.erro || 'Carregando os clientes…', doServidor.erro ? 'Nada foi gravado. Confira a internet e abra a tela de novo.' : ''));
      return;
    }
    const todos = clientes();
    const lista = todos.filter((c) => U.dobrar([D.nomeCliente(c), c.nome, c.razaoSocial, c.nomeFantasia, c.cpf, c.cnpj, c.whatsapp, c.email].join(' ')).includes(U.dobrar(busca)))
      .sort((a, b) => (a.situacao === b.situacao ? 0 : a.situacao === 'inativo' ? 1 : -1) || D.nomeCliente(a).localeCompare(D.nomeCliente(b), 'pt-BR'));
    const caixa = U.buscaRodape(tela, 'Buscar cliente', (valor) => { busca = valor; if (tela.view.classList.contains('show')) render(); });
    const linhas = el('div', 'compras-lista compras-lista-grade'); U.arrastarParaRolar(linhas);
    const ativos = todos.filter((c) => c.situacao !== 'inativo').length;
    const ponta = U.pontaDaLista(ativos, ativos + (ativos === 1 ? ' cliente ativo' : ' clientes ativos'));
    const sec = U.secao('Clientes', undefined, ponta);
    U.secaoComFaixa(sec); // barra de botões no cartão claro sob o cabeçalho e a tabela em quadro próprio, como o cadastro (Rodrigo, 11/12/2026)
    sec.querySelector('.compras-secao-cab h3').replaceChildren(U.botaoTitulo('Novo Cliente', 'Cadastrar cliente', () => editarCliente()), ...(window.CicluzConviteLink ? [window.CicluzConviteLink.botao({ emFolhas: true, rotuloModelo: 'Tipo de cliente', modelos: MODELOS_LINK.filter((m) => m.id === 'pf-simples' || m.id === 'pj-completo').map((m) => ({ id: m.id, titulo: nomeDe(D.TIPOS_PESSOA_CLIENTE, m.modelo.tipoPessoa) })), visualizar: (id) => editarCliente(null, { modelo: MODELOS_LINK.find((m) => m.id === id).modelo, previa: true }) })] : []));
    sec.append(linhas);
    if (!lista.length) linhas.append(U.vazio(busca ? 'Nenhum cliente encontrado.' : 'Nenhum cliente cadastrado.', busca ? '' : 'Use "Novo Cliente" para cadastrar Pessoa Física ou Jurídica.'));
    else {
      const cab = U.cabecalhoColunas('grade-cliente', [
        { chave: 'nome', rotulo: 'Cliente' }, { chave: 'tipo', rotulo: 'Tipo de cliente', ocultavel: true },
        { chave: 'whatsapp', rotulo: 'WhatsApp', ocultavel: true }, { chave: 'email', rotulo: 'E-mail', ocultavel: true }, { chave: 'estado', rotulo: 'Situação' },
      ], { lista: sec, preferencia: 'cicluz-clientes-colunas' });
      // Os títulos das colunas ficam no cartão de cima, junto dos botões (Rodrigo, 13/12/2026); andam para o lado junto com a lista.
      const colunasNoCartao = el('div', 'compras-colunas-no-cartao'); colunasNoCartao.append(cab);
      sec.querySelector('.compras-secao-cab').append(colunasNoCartao);
      linhas.addEventListener('scroll', () => { colunasNoCartao.scrollLeft = linhas.scrollLeft; }, { passive: true });
      ponta.append(cab.botaoGeral);
      lista.forEach((c) => linhas.append(linhaCliente(c, linhas)));
    }
    // Fixo / Solto na ponta direita do cartão, antes da contagem, o mesmo das etapas, também com a lista vazia (Rodrigo, 13/12/2026).
    if (window.CicluzStepper && CicluzStepper.botaoFixar) { const fixar = CicluzStepper.botaoFixar(sec); ponta.prepend(fixar); requestAnimationFrame(fixar.pintar); }
    const avisoAparelho = SV() && doServidor.soNoAparelho ? doServidor.soNoAparelho + ' cliente(s) cadastrado(s) só neste aparelho ainda não foram para o servidor: peça ao administrador para abrir esta tela. ' : '';
    tela.body.replaceChildren(caixa, U.infoDaLista(sec, avisoAparelho + todos.length + ' cliente(s). Um toque na linha mostra os dados; dois toques abrem o cadastro para editar. Cliente não é excluído: use a seta da linha para desativar.', 'clientes'));
  }
  function linhaCliente(c, linhas) {
    const nomeC = D.nomeCliente(c) || '(sem nome)'; const inativo = c.situacao === 'inativo';
    const row = U.linhaLista({
      icones: [{ icone: c.tipoPessoa === 'juridica' ? ICONE_PJ : ICONE_PF, rotulo: nomeDe(D.TIPOS_PESSOA_CLIENTE, c.tipoPessoa) }], grade: 'grade-cliente',
      colunas: [{ chave: 'nome', conteudo: nomeC }, { chave: 'tipo', conteudo: nomeDe(D.TIPOS_PESSOA_CLIENTE, c.tipoPessoa) },
        { chave: 'whatsapp', conteudo: c.whatsapp }, { chave: 'email', conteudo: c.email }],
      estado: c.statusCadastro === 'recebido' ? 'Recebido' : inativo ? 'Inativo' : 'Ativo',
      acoes: { rotulo: nomeC, lista: linhas, aoEditar: () => editarCliente(c), aoExcluir: () => alternarSituacao(c) },
    });
    if (inativo) row.classList.add('inativo');
    // Tocar na linha mostra os dados; tocar duas vezes abre o cadastro para editar (na Revisão dos dados, quando é em etapas); a seta revela o lápis (editar) e o botão de ativar/desativar no lugar da lixeira.
    const arrow = row.querySelector('.account-action-toggle'); const drawer = row.querySelector('.account-row-actions');
    const off = [...drawer.children].find((b) => /^Excluir/.test(b.getAttribute('aria-label') || ''));
    const rotuloOff = (inativo ? 'Ativar ' : 'Desativar ') + nomeC;
    off.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="' + (inativo ? 'm5 12 4 4L19 6' : 'M5.6 5.6l12.8 12.8M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z') + '"/></svg>';
    off.title = rotuloOff; off.setAttribute('aria-label', rotuloOff);
    const toque = U.umOuDoisToques(() => visualizar(c), () => editarCliente(c));
    row.onclick = (e) => { if (e.target.closest('button')) return; if (!drawer.hidden) { drawer.hidden = true; arrow.setAttribute('aria-expanded', 'false'); return; } toque(); };
    row.onkeydown = (e) => { if (e.target === row && e.key === 'Enter') { e.preventDefault(); visualizar(c); } };
    row.setAttribute('aria-label', 'Visualizar ' + nomeC);
    return row;
  }

  window.CicluzComprasClientes = { abrir, secoesCliente, MODELOS_LINK, abrirExterno: (modelo) => editarCliente(null, { modelo, externo: true }) };
})();
