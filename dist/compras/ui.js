/*
 * Compras — utilitários de interface. Reaproveitam o shell do S2 (view > panel > head + content),
 * os atalhos do cabeçalho (addShortcuts), a cor de origem (setViewOriginColor) e os estilos
 * compartilhados de Ficha de Cargos (profiles-*). Cor do módulo: verde Mercadorias.
 */
(function () {
  'use strict';
  const COR = '#22c55e';
  const COR_TEXTO = '#12672e';
  const ICONES = {
    compras: '<path d="M2 3h3l3 13h12l2-10H6M10 21h1m6 0h1"/>',
    estoque: '<path d="M3 6l9-4 9 4v14l-9 3-9-3Z M3 6l9 4 9-4M12 10v13"/>',
    fornecedor: '<path d="M3 21V8l6-4v4l6-4v4l6-4v17ZM7 17h2m4 0h2"/>',
    produto: '<path d="M2 3h3l3 13h12l2-10H6M10 21h1m6 0h1"/>' /* carrinho (19/11/2026, Rodrigo): o produto usa o carrinho em toda tela, inclusive na árvore de escolha */,
    agenda: '<path d="M4 5h16v16H4zM4 10h16M8 3v4m8-4v4M9 15l2 2 4-4"/>',
    lista: '<path d="M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01"/>',
    caminhao: '<path d="M2 6h11v10H2zM13 10h4l4 4v2h-8M6 19a2 2 0 1 0 0-.01M17 19a2 2 0 1 0 0-.01"/>',
    conferencia: '<path d="M6 4h12v17H6zM9 2h6v4H9zM9 13l2 2 4-4"/>',
    cadastro: '<path d="M12 3c4.4 0 8 1.3 8 3v12c0 1.7-3.6 3-8 3s-8-1.3-8-3V6c0-1.7 3.6-3 8-3ZM4 6c0 1.7 3.6 3 8 3s8-1.3 8-3M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3"/>',
    cotacao: '<path d="M12 3v18M7 21h10M3 7h2c2 0 5-1 7-2 2 1 5 2 7 2h2M2 16l3-8 3 8a4.4 4.4 0 0 1-6 0ZM16 16l3-8 3 8a4.4 4.4 0 0 1-6 0Z"/>',
    raio: '<path d="M13 2 4 14h7l-1 8 9-12h-7Z"/>',
    send: '<path d="M21 3 10 14M21 3l-7 18-4-7-7-4Z"/>',
    lancar: '<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/>', // o lápis com o traço: Lançar (Rodrigo, 21/12/2026)
    whatsapp: '<path d="M3 21l1.65-3.8a9 9 0 1 1 3.4 2.9L3 21M9 10a.5.5 0 0 0 1 0V9a.5.5 0 0 0-1 0v1a5 5 0 0 0 5 5h1a.5.5 0 0 0 0-1h-1a.5.5 0 0 0 0 1"/>',
    email: '<path d="M3 6h18v12H3zM3 7l9 6 9-6"/>',
    sms: '<path d="M4 5h16v11H9l-5 4zM8 10h.01M12 10h.01M16 10h.01"/>',
    voltar: '<path d="m15 5-7 7 7 7"/>',
    lixo: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v6M14 11v6"/>',
  };
  const svg = (path) => '<svg viewBox="0 0 24 24" aria-hidden="true">' + path + '</svg>';

  function el(tag, cls, texto) {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (texto !== undefined && texto !== null) n.textContent = texto;
    return n;
  }
  function botao(texto, acao, cls = 'btn secondary') {
    const b = el('button', cls, texto);
    b.type = 'button';
    b.onclick = acao;
    return b;
  }
  const dobrar = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLocaleLowerCase('pt-BR');

  /* ---------- Telas ---------- */

  /**
   * Cria (uma vez) uma tela no padrão do S2 e devolve controles para preenchê-la.
   * caminho: texto do subtítulo; voltar: função do botão Voltar.
   */
  function criarTela({ id, titulo, caminho, icone, voltar, cor = COR, corTexto = COR_TEXTO, classe = '' }) {
    // cor/corTexto/classe: outro módulo (ex.: Agenda) reaproveita a tela na cor do próprio menu.
    const view = el('section', 'view compras-view' + (classe ? ' ' + classe : ''));
    view.id = id;
    const panel = el('div', 'panel');
    const head = el('div', 'head');
    // Mesmo identificador que o header-normalize.js espera; o card que abriu a tela pode sobrescrever.
    const badge = el('span', 'sector-icon config-inherit-icon header-origin-icon');
    badge.setAttribute('aria-hidden', 'true');
    badge.innerHTML = svg(ICONES[icone] || ICONES.compras);
    const heading = el('div');
    const h2 = el('h2', null, titulo);
    // O caminho mostra o nome do submenu como o menu mostra (ex.: "Criar / Lançar" no lugar de "Lançamentos").
    const p = el('p', null, typeof rotuloMenu === 'function' ? rotuloMenu(caminho) : caminho);
    heading.append(h2, p);
    head.append(badge, heading);
    const body = el('div', 'content profiles-content compras-content');
    panel.append(head, body);
    view.append(panel);
    document.querySelector('main').append(view);
    setViewOriginColor(view, cor);
    panel.style.setProperty('--panel-text', corTexto);
    const tela = { view, head, body, h2, p, voltar };
    addShortcuts(id, () => tela.voltar());
    tela.ativar = function (novoTitulo, novoCaminho) {
      const marca = head.querySelector('.sector-icon,.config-inherit-icon');
      if (marca) { marca.innerHTML = svg(ICONES[icone] || ICONES.compras); marca.style.background = ''; }
      if (novoTitulo) h2.textContent = novoTitulo;
      if (novoCaminho) p.textContent = novoCaminho;
      document.querySelectorAll('.view').forEach((x) => x.classList.remove('show'));
      view.classList.add('show');
      const crumb = document.getElementById('crumb');
      if (crumb) crumb.textContent = p.textContent;
      const t = document.getElementById('title');
      if (t) t.textContent = h2.textContent;
      normalizeHeaderActions(view);
      body.scrollTop = 0;
    };
    return tela;
  }

  /** Botão circular extra no cabeçalho (ex.: "Novo"), no padrão dos atalhos do S2. */
  function atalho(tela, rotulo, path, acao, { criar = false } = {}) {
    // criar=true marca a ação de criação da tela (header-add-circle): é ela que o "+" fixo do menu rápido aciona.
    const b = el('button', 'shortcut-circle compras-atalho' + (criar ? ' header-add-circle' : ''));
    b.type = 'button';
    b.title = rotulo;
    b.setAttribute('aria-label', rotulo);
    b.innerHTML = svg('<path d="' + path + '"/>');
    b.onclick = acao;
    tela.head.querySelector('.shortcut-actions').prepend(b);
    return b;
  }

  /* ---------- Blocos de conteúdo ---------- */

  function secao(titulo, contador, acoes) {
    const s = el('section', 'compras-secao');
    const cab = el('div', 'compras-secao-cab');
    const h = el('h3', null, titulo);
    if (contador !== undefined) {
      const c = el('span', 'compras-conta' + (contador ? ' ativa' : ''), String(contador));
      h.append(c);
    }
    cab.append(h);
    if (acoes) cab.append(...[].concat(acoes));
    s.append(cab);
    return s;
  }
  const vazio = (titulo, texto) => {
    const v = el('div', 'compras-vazio');
    v.append(el('b', null, titulo));
    if (texto) v.append(el('p', null, texto));
    return v;
  };
  /** Etiqueta de situação (tons: neutro, info, marca, atencao, positivo, negativo). */
  const situacao = (texto, tom = 'neutro') => el('span', 'compras-situacao tom-' + tom, texto);
  const nota = (texto) => el('p', 'profiles-note', texto);

  /*
   * ÍCONE DE CADA LINHA DE CAMPO (Rodrigo, 28/11/2026 — vale para todo o sistema): no canto esquerdo da linha, só o ícone que representa o nome do
   * campo (sem fundo, na cor da tela). O ícone sai do NOME do campo, por palavra-chave (a primeira regra que casa vale; sem regra, o lápis de
   * "preencher"). campo() já põe o ícone; a janela padrão (dialogo) passa iconarLinhas no que a tela montou por conta própria; quem acrescenta
   * linhas depois chama U.iconarLinhas(no). A NOTA da linha mora dentro dela, embaixo (notaNaLinha).
   */
  const IC = {
    etiqueta: '<path d="M3 12V4h8l10 10-8 8z"/><circle cx="7.5" cy="7.5" r="1.5"/>',
    etiquetaVenda: '<path d="M12.6 2.6a2 2 0 0 0-1.4-.6H4a2 2 0 0 0-2 2v7.2a2 2 0 0 0 .6 1.4l8.7 8.7a2.4 2.4 0 0 0 3.4 0l6.6-6.6a2.4 2.4 0 0 0 0-3.4zM7.5 7.5h.01"/>', // o desenho de telaIcone.tipoVenda (index.html)
    calendario: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',
    relogio: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    cronometro: '<circle cx="12" cy="13" r="8"/><path d="M12 9v4l2 2M9 2h6"/>',
    entrar: '<path d="m10 17 5-5-5-5M15 12H3M14 4h5a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-5"/>',
    sair: '<path d="m14 17 5-5-5-5M19 12H7M10 4H5a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h5"/>',
    talher: '<path d="M7 3v8M5 3v5a2 2 0 0 0 4 0V3M7 11v10M17 21V3c-2 2-3 4-3 8h3"/>',
    troca: '<path d="M7 7h13l-3-3M17 17H4l3 3"/>',
    sol: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.5 1.5M17.5 17.5 19 19M5 19l1.5-1.5M17.5 6.5 19 5"/>',
    bandeira: '<path d="M5 21V4h11l-2 4 2 4H5"/>',
    voltar: '<path d="M9 14 4 9l5-5M4 9h11a5 5 0 0 1 0 10h-3"/>',
    texto: '<path d="M4 6h16M4 10h16M4 14h10M4 18h7"/>',
    documento: '<rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="9" cy="11" r="2"/><path d="M6 16c.5-1.5 1.7-2 3-2s2.5.5 3 2M14 10h4M14 13h3"/>',
    email: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/>',
    telefone: '<path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2"/>',
    local: '<path d="M12 21s-7-6.5-7-12a7 7 0 0 1 14 0c0 5.5-7 12-7 12z"/><circle cx="12" cy="9" r="2.5"/>',
    dinheiro: '<rect x="2" y="6" width="20" height="12" rx="2"/><circle cx="12" cy="12" r="2.5"/><path d="M6 12h.01M18 12h.01"/>',
    real: '<path d="M21 6h-4a3 3 0 0 0 0 6h1a3 3 0 0 1 0 6h-4M4 18V6h3a3 3 0 0 1 0 6H4M8 12l3 6M17 4v2M17 18v2"/>', // o R$ (Rodrigo, 19/12/2026): todo valor em reais leva o cifrão no ícone
    porcento: '<path d="M19 5 5 19"/><circle cx="7" cy="7" r="2.5"/><circle cx="17" cy="17" r="2.5"/>',
    numero: '<path d="M5 9h14M5 15h14M10 4 8 20M16 4l-2 16"/>',
    regua: '<path d="M3 17 17 3l4 4L7 21z"/><path d="m7 13 2 2M10 10l2 2M13 7l2 2"/>',
    codigo: '<path d="M4 6v12M7 6v12M10 6v12M14 6v12M17 6v12M20 6v12"/>',
    qr: '<path d="M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h2v2h-2zM18 14h2M14 18v2M18 18h2v2h-2"/>',
    vinculo: '<path d="M10 13a5 5 0 0 0 7.07 0l3-3a5 5 0 0 0-7.07-7.07l-1.5 1.5"/><path d="M14 11a5 5 0 0 0-7.07 0l-3 3a5 5 0 0 0 7.07 7.07l1.5-1.5"/>',
    identificador: '<rect x="3" y="3.5" width="18" height="17" rx="3.5"/><path d="M8 12h.01M12 12h.01M16 12h.01" stroke-width="3.2"/>',
    pasta: '<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
    caminhao: '<path d="M3 7h11v9H3zM14 10h4l3 3v3h-7"/><circle cx="7" cy="18" r="1.5"/><circle cx="17" cy="18" r="1.5"/>',
    pessoa: '<circle cx="12" cy="8" r="3.5"/><path d="M5 20a7 7 0 0 1 14 0"/>',
    // O bonequinho da lista de cargos (DES - Cargos C/Salários, ícone padrão do cargo).
    cargo: '<circle cx="12" cy="8" r="3"/><path d="M5 20v-2a7 7 0 0 1 14 0v2"/>',
    // A maleta é o ícone do cadastro de cargos (DES - Cargos C/Salários, no menu): o campo Cargo usa o mesmo desenho.
    maleta: '<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M9 7V5a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v2M3 13h18"/>',
    banco: '<path d="M3 10 12 4l9 6M5 10v8M9 10v8M15 10v8M19 10v8M3 20h18"/>',
    // Conta de origem e de destino (Rodrigo, 15/12/2026): a casinha do banco com o − (sai) ou o + (entra) dentro.
    bancoMenos: '<path d="M3 10 12 4l9 6M5 10v8M19 10v8M3 20h18M9 14h6"/>',
    bancoMais: '<path d="M3 10 12 4l9 6M5 10v8M19 10v8M3 20h18M9 14h6M12 11v6"/>',
    cartao: '<rect x="2" y="5" width="20" height="14" rx="2"/><path d="M2 10h20M6 15h4"/>',
    caixa: '<path d="M3 7l9-4 9 4v10l-9 4-9-4z"/><path d="M3 7l9 4 9-4M12 11v10"/>',
    paleta: '<path d="M12 3a9 9 0 1 0 0 18c1.1 0 2-.9 2-2 0-1.2-1-1.6-1-2.7 0-1 .9-1.8 2-1.8h2a4 4 0 0 0 4-4C21 6 17 3 12 3z"/><circle cx="7.5" cy="11" r="1"/><circle cx="10" cy="7" r="1"/><circle cx="15" cy="7" r="1"/>',
    clipe: '<path d="m21 11-8.5 8.5a5 5 0 0 1-7-7L14 4a3.5 3.5 0 0 1 5 5l-8.5 8.5a2 2 0 0 1-3-3L15 7"/>',
    chave: '<rect x="2" y="7" width="20" height="10" rx="5"/><circle cx="16" cy="12" r="3"/>',
    cadeado: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
    loja: '<path d="M3 21V9l9-5 9 5v12M9 21v-6h6v6"/>',
    repetir: '<path d="M17 2l4 4-4 4M3 11V9a3 3 0 0 1 3-3h15M7 22l-4-4 4-4M21 13v2a3 3 0 0 1-3 3H3"/>',
    contrato: '<path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z"/><path d="M14 3v6h6M8 13h8M8 17h5"/>',
    lapis: '<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="m13.5 6.5 4 4"/>',
    // O prédio: a empresa (pessoa jurídica).
    predio: '<path d="M4 21V5a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v16M16 9h2a2 2 0 0 1 2 2v10M2 21h20"/><path d="M8 7h4M8 11h4M8 15h4"/>',
  };
  // O prédio também no cartão "PJ - Pessoa Jurídica" (Rodrigo, 28/11/2026): o mesmo desenho da linha Razão Social.
  ICONES.predio = IC.predio;
  const CAL_X = IC.calendario +'<path d="m10 13 4 4M14 13l-4 4"/>';
  const CAL_V = IC.calendario + '<path d="m9 15 2 2 4-4"/>';
  /** [expressão sobre o nome do campo SEM acento e em minúsculas, desenho]. A ordem importa: as mais específicas primeiro. */
  const ICONES_CAMPO = [
    [/^vincul/, IC.vinculo], // "Vincular a outras bandeiras" (29/11/2026): corrente, antes da regra de bandeira
    [/^nacionalidade|^pais/, IC.bandeira], [/^genero|^sexo/, IC.pessoa], // Nacionalidade (bandeira) e Gênero (29/11/2026)
    // Nome de pessoa = bonequinho; nome de empresa (razão social, nome fantasia) = prédio (Rodrigo, 28/11/2026).
    [/^nome (completo|do (responsavel|vendedor|prestador|financeiro|representante|contato|cliente|colaborador|funcionario|usuario|dependente|atendente|socio)|da (pessoa|mae))/, IC.pessoa],
    // Linha que anexa (Anexar nota, Anexar pagamento...) leva sempre o clipe, antes das regras pelo assunto (Rodrigo, 15/12/2026).
    [/^anexar|^anexo/, IC.clipe],
    [/razao social|nome fantasia|^nome da empresa/, IC.predio],
    [/^nome\b/, IC.etiqueta], [/^data\b/, IC.calendario], [/^tirar/, IC.voltar],
    // Carga (informada, por semana, por dia) é um ícone só; intervalo (duração, início, fim) também (Rodrigo, 28/11/2026).
    [/^carga|carga horaria/, IC.cronometro], [/intervalo|almoco/, IC.talher],
    [/entrada/, IC.entrar], [/saida/, IC.sair], [/horas de trabalho|hora|horario|turno|jornada|duracao/, IC.relogio],
    [/domingo compensado|que compensa|compensa/, IC.troca], [/domingo/, IC.sol], [/feriado/, IC.bandeira],
    [/folga/, CAL_X], [/^dias|dia da semana|dias de trabalho/, CAL_V], [/escala/, IC.calendario],
    [/e-?mail/, IC.email], [/telefone|celular|whats/, IC.telefone],
    [/cpf|cnpj|\brg\b|documento|inscricao|\bpis\b|ctps|cbo/, IC.documento],
    [/senha|acesso|permiss|perfil de acesso/, IC.cadeado],
    [/data|nascimento|aniversario|vencimento|validade|vigencia|admissao|demissao|periodo|competencia|prazo|\bmes\b|\bano\b|^dia\b/, IC.calendario],
    [/endereco|\brua\b|cep|bairro|cidade|municipio|\buf\b|complemento|logradouro|\blocal\b|sublocal/, IC.local],
    [/^(?!.*(%|percent)).*(valor|total|\(r\$\)|\br\$)/, IC.real], // valor ou total em reais (valor dos juros, total com juros...) leva o cifrão, antes da regra do porcento (Rodrigo, 19/12/2026)
    [/%|percent|taxa|margem|comissao|aliquota|juros|desconto/, IC.porcento],
    // Forma de pagamento (Rodrigo, 15/12/2026): a etiqueta do "VND - Tipos de Venda", antes da regra do dinheiro.
    [/^tipo (d[ae] )?(nota|pagamento|doc)/, IC.pasta],
    // O código do pagamento (Rodrigo, 16/12/2026): barras no boleto, o quadrado do QR no código Pix, números no Pix digitado.
    [/^n\S* do codigo pix/, IC.qr], [/^n\S* do codigo de barras/, IC.codigo], [/^n\S* do (pix|doc)/, IC.numero], [/^despesa\b/, IC.pasta], // Tipo da nota e Tipo de pagamento: o mesmo ícone (Rodrigo, 16/12/2026)
    [/forma de pagamento|meio de pagamento|tipo de venda/, IC.etiquetaVenda],
    [/valor|preco|custo|salario|total|r\$|pagamento|tarifa|troco|saldo|dinheiro|moeda|parcela/, IC.real],
    [/cartao|bandeira|operadora|maquininha/, IC.cartao],
    [/^lacre/, IC.cadeado], // "Lacre Destino (+)" continua com o cadeado
    [/\borigem\b/, IC.bancoMenos], [/\bdestinos?\b/, IC.bancoMais], // antes da regra do banco
    [/banco|\bcontas?\b|agencia|\bpix\b|cofre/, IC.banco],
    [/retorno/, IC.voltar], [/lacre/, IC.cadeado], [/tempo de aceite|aceite/, IC.relogio],
    [/fornecedor|transportadora|frete|entrega/, IC.caminhao],
    [/cargo/, IC.cargo], [/funcao|setor|area|departamento|contratacao/, IC.maleta],
    [/cliente|colaborador|pessoa|responsavel|funcionario|usuario|contato|dependente|filia|mae|pai\b|conjuge|vendedor|atendente/, IC.pessoa],
    [/empresa/, IC.predio], [/loja|filial|estabelecimento/, IC.loja],
    [/contrato|termo|modelo/, IC.contrato],
    [/quantidade|qtd|estoque|minimo|maximo|numero|\bn[ºo]\b|vezes|limite/, IC.numero],
    [/unidade|medida|peso|\bkg\b|litro|volume|tamanho|rendimento/, IC.regua],
    // Identificador / sigla (Rodrigo, 28/11/2026): o quadradinho da sigla com três pontinhos — os até 3 caracteres que vão dentro dele.
    [/identificador|sigla|abreviacao/, IC.identificador],
    [/codigo|sku|barras|\bean\b|referencia/, IC.codigo],
    [/produto|item|insumo|mercadoria|materia|ingrediente/, IC.caixa],
    [/categoria|grupo|subgrupo|tipo|classe|familia|origem|natureza/, IC.pasta],
    [/\bcor\b|cores/, IC.paleta],
    [/icone|foto|imagem|anexo|anexar|arquivo/, IC.clipe],
    [/situacao|status|ativo|ativa/, IC.chave],
    [/frequencia|repet|recorr|periodicidade/, IC.repetir],
    [/observa|descri|comentario|nota|motivo|detalhe|texto|mensagem|historico|justific/, IC.texto],
    [/nome|apelido|titulo|razao social|fantasia|identificacao/, IC.etiqueta],
  ];
  /** O desenho do ícone para o nome de um campo. */
  const iconeDoCampo = (rotulo) => { const t = dobrar(String(rotulo || '').replace(/\*/g, '').trim()); const achado = ICONES_CAMPO.find(([re]) => re.test(t)); return achado ? achado[1] : IC.lapis; };
  const novoIconeDoCampo = (rotulo) => { const i = el('span', 'compras-campo-icone'); i.setAttribute('aria-hidden', 'true'); i.innerHTML = svg(iconeDoCampo(rotulo)); return i; };
  /** Põe o ícone nas linhas de campo de um pedaço da tela que ainda não têm (uma vez só; o nome do campo pode mudar depois, o ícone fica fora dele). */
  function iconarLinhas(raiz) {
    if (!raiz || !raiz.querySelectorAll) return;
    // A própria raiz também conta (linha montada fora do quadro, iconada antes de entrar nele).
    [...(raiz.matches && raiz.matches('.compras-campo') ? [raiz] : []), ...raiz.querySelectorAll('.compras-campo')].forEach((l) => {
      if (l.parentElement && l.parentElement.matches('.form-fields[data-quadro]')) return; // linha antiga: tratada abaixo
      const r = l.querySelector(':scope > .compras-rotulo'); if (!r || l.querySelector(':scope > .compras-campo-icone')) return;
      l.insertBefore(novoIconeDoCampo(r.textContent), r);
    });
    // Linha com chave (interruptor) e linha de situação / escolha do quadro: o mesmo ícone, pelo nome do campo.
    raiz.querySelectorAll('.compras-fieldset > .compras-interruptor').forEach((l) => {
      const r = l.querySelector(':scope > span'); if (!r || l.querySelector(':scope > .compras-campo-icone')) return;
      l.insertBefore(novoIconeDoCampo(r.textContent), r);
    });
    raiz.querySelectorAll('.compras-fieldset > .account-status > span:first-child').forEach((r) => { if (!r.querySelector('.compras-campo-icone')) r.prepend(novoIconeDoCampo(r.textContent)); });
    raiz.querySelectorAll('.transferencia-linha:not(.transferencia-folha-op)').forEach((l) => {
      const r = l.querySelector(':scope > .transferencia-linha-rotulo'); if (!r || l.querySelector(':scope > .compras-campo-icone')) return;
      l.insertBefore(novoIconeDoCampo(l.dataset.iconeDe || r.textContent), r);
    });
    // Telas antigas (quadro .form-fields[data-quadro]): o nome, texto solto na linha, vira .compras-rotulo (o mesmo que padronizarCampos faz nas janelas
    // antigas) para ter o recuo do ícone. O ícone entra no FIM da linha e o CSS o põe à esquerda: o código antigo que troca o nome pelo primeiro nó da
    // linha (firstChild.textContent) continua mexendo só no nome.
    raiz.querySelectorAll('.form-fields[data-quadro] > label').forEach((l) => {
      if (l.querySelector(':scope > .compras-campo-icone')) return;
      let r = l.querySelector(':scope > .compras-rotulo');
      if (!r) { const tx = [...l.childNodes].find((n) => n.nodeType === 3 && n.textContent.trim()); if (!tx) return; r = el('span', 'compras-rotulo', tx.textContent.trim()); tx.replaceWith(r); l.classList.add('compras-campo'); }
      l.append(novoIconeDoCampo(r.textContent));
    });
  }
  // As telas antigas que já vêm prontas na página (ex.: cadastro do colaborador, cargo) ganham os ícones quando a página termina de carregar.
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => iconarLinhas(document.body)); else iconarLinhas(document.body);
  /** A nota de uma linha fica DENTRO da linha, embaixo (o nome e o valor continuam alinhados no meio da linha de cima). */
  function notaNaLinha(linhaEl, ...notas) { linhaEl.classList.add('compras-linha-com-nota'); notas.forEach((n) => { n.classList.add('compras-nota-linha'); linhaEl.append(n); }); return linhaEl; }
  /*
   * CAMPO DE COR (Rodrigo, 28/11/2026 — conteúdo do seletor de cor do Google Planilhas, no NOSSO desenho: quadro branco de borda cinza, partes separadas
   * por linha). Na linha do formulário, só a bolinha com a cor escolhida; tocar abre o painel flutuante com:
   *   a GRADE de bolinhas (cinzas, cores vivas e 6 tons de cada) · PADRÃO · CORES
   *   PERSONALIZADAS (as já criadas neste aparelho, o "+" e o conta-gotas, quando o navegador tem).
   * O "+" troca o painel pelo SELETOR PERSONALIZADO: área de saturação × brilho, barra de matiz, prévia, conta-gotas, Hexadecimal, Vermelho, Verde,
   * Azul, Cancelar e OK. Tocar numa cor só marca o "certo" nela (o painel fica aberto; fecha tocando fora). O "+" e o conta-gotas têm o tamanho das bolinhas. Devolve { caixa, painel, botao }; botao.value é a cor (#rrggbb).
   */
  const GRADE_CORES = [
    ['#000000', '#434343', '#666666', '#999999', '#b7b7b7', '#cccccc', '#d9d9d9', '#efefef', '#f3f3f3', '#ffffff'],
    ['#980000', '#ff0000', '#ff9900', '#ffff00', '#00ff00', '#00ffff', '#4a86e8', '#0000ff', '#9900ff', '#ff00ff'],
    ['#e6b8af', '#f4cccc', '#fce5cd', '#fff2cc', '#d9ead3', '#d0e0e3', '#c9daf8', '#cfe2f3', '#d9d2e9', '#ead1dc'],
    ['#dd7e6b', '#ea9999', '#f9cb9c', '#ffe599', '#b6d7a8', '#a2c4c9', '#a4c2f4', '#9fc5e8', '#b4a7d6', '#d5a6bd'],
    ['#cc4125', '#e06666', '#f6b26b', '#ffd966', '#93c47d', '#76a5af', '#6d9eeb', '#6fa8dc', '#8e7cc3', '#c27ba0'],
    ['#a61c00', '#cc0000', '#e69138', '#f1c232', '#6aa84f', '#45818e', '#3c78d8', '#3d85c6', '#674ea7', '#a64d79'],
    ['#85200c', '#990000', '#b45f06', '#bf9000', '#38761d', '#134f5c', '#1155cc', '#0b5394', '#351c75', '#741b47'],
    ['#5b0f00', '#660000', '#783f04', '#7f6000', '#274e13', '#0c343d', '#1c4587', '#073763', '#20124d', '#4c1130'],
  ];
  const CORES_PADRAO = ['#000000', '#ffffff', '#4285f4', '#ea4335', '#fbbc04', '#34a853', '#ff6d01', '#46bdc6'];
  /** Cores personalizadas deste aparelho (conveniência; se o armazenamento falhar, a lista só fica vazia). */
  const CHAVE_CORES_PERSONALIZADAS = 'cicluz-cores-personalizadas';
  const lerCoresPersonalizadas = () => { try { const v = JSON.parse(localStorage.getItem(CHAVE_CORES_PERSONALIZADAS) || '[]'); return Array.isArray(v) ? v.filter((c) => /^#[0-9a-f]{6}$/i.test(c)).slice(0, 10) : []; } catch (e) { return []; } };
  const guardarCorPersonalizada = (c) => { try { const l = [c, ...lerCoresPersonalizadas().filter((x) => x.toLowerCase() !== c.toLowerCase())].slice(0, 10); localStorage.setItem(CHAVE_CORES_PERSONALIZADAS, JSON.stringify(l)); } catch (e) { /* sem armazenamento: segue sem guardar */ } };
  // Tirar das mais usadas (Rodrigo, 20/12/2026): a personalizada sai da própria lista; a de fábrica (CORES_PADRAO) vai para a lista das escondidas, que o
  // "Restaurar as cores de fábrica" esvazia. Chave nova, autorizada pelo Rodrigo: sem ela nada some (lista vazia).
  const CHAVE_CORES_OCULTAS = 'cicluz-cores-ocultas';
  const lerCoresOcultas = () => { try { const v = JSON.parse(localStorage.getItem(CHAVE_CORES_OCULTAS) || '[]'); return Array.isArray(v) ? v.filter((c) => /^#[0-9a-f]{6}$/i.test(c)).map((c) => c.toLowerCase()) : []; } catch (e) { return []; } };
  const tirarDasMaisUsadas = (c) => { try {
    c = c.toLowerCase(); const pessoais = lerCoresPersonalizadas();
    if (pessoais.some((x) => x.toLowerCase() === c)) localStorage.setItem(CHAVE_CORES_PERSONALIZADAS, JSON.stringify(pessoais.filter((x) => x.toLowerCase() !== c)));
    else localStorage.setItem(CHAVE_CORES_OCULTAS, JSON.stringify([...new Set([...lerCoresOcultas(), c])]));
  } catch (e) { /* sem armazenamento: segue sem guardar */ } };
  const restaurarCoresDeFabrica = () => { try { localStorage.removeItem(CHAVE_CORES_OCULTAS); } catch (e) { /* sem armazenamento */ } };
  const corClaraDoPainel = (hex) => { const n = parseInt(hex.slice(1), 16); return (0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) > 186; };
  const rgbDe = (hex) => { const n = parseInt(hex.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; };
  const hexDe = (r, g, b) => '#' + [r, g, b].map((x) => Math.max(0, Math.min(255, Math.round(x))).toString(16).padStart(2, '0')).join('');
  const hsvDe = ([r, g, b]) => { r /= 255; g /= 255; b /= 255; const mx = Math.max(r, g, b); const d = mx - Math.min(r, g, b); let h = 0;
    if (d) h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; return [(h * 60 + 360) % 360, mx ? d / mx : 0, mx]; };
  const rgbDeHsv = (h, s, v) => { const f = (n) => { const k = (n + h / 60) % 6; return v - v * s * Math.max(0, Math.min(k, 4 - k, 1)); }; return [f(5) * 255, f(3) * 255, f(1) * 255]; };
  /** Setinhas nas pontas de uma faixa de rolagem (Rodrigo, 20/12/2026; supera o "+" da ponta): uma setinha em cada ponta, presa
   *  à borda (sempre, só a setinha, sem bolinha), mostra que a faixa anda para os dois lados; tocar rola uma página; a da ponta onde já se está fica apagada. repor(itens) troca os itens. */
  function faixaComSetas(faixa) {
    const seta = (lado) => { const b = el('button', 'compras-faixa-seta ' + lado); b.type = 'button'; b.tabIndex = -1; b.setAttribute('aria-hidden', 'true'); b.innerHTML = svg(lado === 'esq' ? '<path d="m15 6-6 6 6 6"/>' : '<path d="m9 6 6 6-6 6"/>');
      b.onclick = () => { const passo = Math.max(24, faixa.clientWidth - 60) * (lado === 'esq' ? -1 : 1); faixa.scrollBy({ left: passo, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); }; return b; };
    const esq = seta('esq'); const dir = seta('dir');
    const atualizar = () => { /* as setinhas ficam sempre; a da ponta onde já se está (ou as duas, quando tudo cabe) fica apagada */
      esq.classList.toggle('apagada', faixa.scrollLeft <= 2); dir.classList.toggle('apagada', Math.ceil(faixa.scrollLeft + faixa.clientWidth) >= faixa.scrollWidth - 2); };
    faixa.addEventListener('scroll', () => requestAnimationFrame(atualizar), { passive: true });
    if (window.ResizeObserver) new ResizeObserver(() => atualizar()).observe(faixa); // muda de largura ao entrar na tela ou girar o aparelho
    return { repor: (itens) => { faixa.replaceChildren(esq, ...itens, dir); requestAnimationFrame(atualizar); } };
  }
  function campoCor({ valor = '#7c3aed', rotulo = 'Cor', comCodigo = false, naTela = false } = {}) {
    let atual = String(valor || '#7c3aed').toLowerCase();
    const botao = el('button', 'compras-cor-botao'); botao.type = 'button';
    const caixa = el('div', 'compras-cor-campo'); caixa.append(botao);
    // comCodigo (Rodrigo, 20/12/2026): o código da cor (#7C3AED) na mesma linha, antes da bolinha; a bolinha abre a grade, o + e o Hexadecimal/RGB (não precisa da linha "Paleta de cores").
    const codigo = comCodigo ? el('span', 'compras-cor-codigo') : null; if (codigo) { caixa.classList.add('com-codigo'); caixa.prepend(codigo); codigo.addEventListener('click', () => botao.click()); }
    const painel = el('div', 'compras-escolha-painel compras-aniv-painel compras-cor-painel'); painel.setAttribute('role', 'dialog'); painel.setAttribute('aria-label', rotulo + ': escolher a cor');
    // naTela (Rodrigo, 20/12/2026): a faixa das mais usadas (as personalizadas recentes e as do Padrão, numa barra que rola para os lados) fica na tela; a grade
    // e o seletor personalizado (mistura, matiz, Hex e RGB) abrem numa folha à parte, "Personalizar cor", como a da data e a da hora. Quem usa liga a folha ao
    // botão que a abre (ligarPersonalizar); a bolinha de cima também abre.
    if (naTela) { painel.className = 'compras-escolha-painel compras-cor-painel compras-cor-folha'; caixa.classList.add('na-tela'); } // na-tela: a bolinha de cima em 36
    const abrir = naTela ? () => {} : flutuante(botao, painel);
    const bolinha = (cor) => { const b = el('button', 'compras-cor-celula'); b.type = 'button'; b.title = cor; b.setAttribute('aria-label', 'Cor ' + cor); b.style.setProperty('--c', cor); b.dataset.cor = cor; if (corClaraDoPainel(cor)) b.classList.add('clara'); b.onclick = () => escolher(cor, false); return b; };
    const grade = (cores) => { const g = el('div', 'compras-cor-grade'); g.append(...cores.map(bolinha)); return g; };
    const parte = (...nos) => { const p = el('div', 'compras-cor-parte'); p.append(...nos); return p; };
    const titulo = (texto) => el('span', 'compras-cor-titulo', texto);
    const contaGotasBotao = (aoPegar) => { const b = el('button', 'compras-cor-acao'); b.type = 'button'; b.title = 'Pegar uma cor da tela'; b.setAttribute('aria-label', 'Pegar uma cor da tela');
      b.innerHTML = svg('<path d="m2 22 1-1h3l9-9M3 21v-3l9-9"/><path d="m15 6 3.4-3.4a2.1 2.1 0 1 1 3 3L18 9l.4.4a2.1 2.1 0 1 1-3 3l-3.8-3.8a2.1 2.1 0 1 1 3-3l.4.4Z"/>'); // o conta-gotas tradicional (a pipeta com a bolinha), no traço dos outros ícones (Rodrigo, 20/12/2026)
      b.onclick = async () => { try { const r = await new window.EyeDropper().open(); aoPegar(r.sRGBHex.toLowerCase()); } catch (e) { /* cancelou */ } }; return b; };
    // ---- Vista 1: a grade.
    const quadroGrade = el('div', 'compras-cor-quadro');
    const tituloGrade = el('p', 'compras-cor-titulo-painel', 'Cor'); const tituloPers = el('p', 'compras-cor-titulo-painel', 'Cor personalizada');
    const pessoais = el('div', 'compras-cor-grade');
    const mais = el('button', 'compras-cor-acao'); mais.type = 'button'; mais.title = 'Nova cor personalizada'; mais.setAttribute('aria-label', 'Nova cor personalizada'); mais.innerHTML = svg('<path d="M12 6v12M6 12h12"/>');
    mais.onclick = () => mostrar('personalizar');
    const gotasGrade = contaGotasBotao((c) => { guardarCorPersonalizada(c); escolher(c, true); });
    quadroGrade.append(parte(grade(GRADE_CORES.flat())), ...(naTela ? [] : [parte(titulo('Padrão'), grade(CORES_PADRAO)), parte(titulo('Cores personalizadas'), pessoais)])); // na tela o Padrão e as personalizadas já estão na faixa; o + delas virou a linha Personalizar
    // ---- Vista 2: o seletor personalizado (saturação × brilho, matiz, Hexadecimal e RGB).
    let hsv = hsvDe(rgbDe(atual));
    const sv = el('div', 'compras-cor-sv'); const ponto = el('span', 'compras-cor-sv-ponto'); sv.append(ponto);
    const matiz = entrada('range', '0', { min: '0', max: '360', step: '1' }); matiz.className = 'compras-cor-matiz'; matiz.setAttribute('aria-label', 'Matiz');
    const previa = el('span', 'compras-cor-previa');
    const hex = entrada('text', '', { maxLength: 7, autocomplete: 'off', spellcheck: false }); hex.setAttribute('aria-label', 'Hexadecimal');
    const canais = ['Vermelho', 'Verde', 'Azul'].map((n) => { const i = entrada('text', '', { inputMode: 'numeric', maxLength: 3, autocomplete: 'off' }); i.setAttribute('aria-label', n); return i; });
    const campoMini = (rot, inp) => { const l = el('span', 'compras-cor-mini'); l.append(el('span', null, rot), inp); return l; };
    const gotasPers = contaGotasBotao((c) => { hsv = hsvDe(rgbDe(c)); pintarSeletor(); });
    // Cancelar e Salvar: os mesmos botões retangulares das janelas (Cancelar só com a borda e o X; Salvar cheio com o "certo"; mais forte ao passar o mouse).
    // O Salvar daqui é type=button e fica no fim da janela: o atalho do cabeçalho continua achando primeiro o Salvar da própria janela.
    const cancelar = el('button', 'btn ghost standard-form-action footer-cancel-accent acao-com-circulo', 'Cancelar'); cancelar.type = 'button'; cancelar.insertAdjacentHTML('beforeend', '<svg class="footer-action-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18"/></svg>'); cancelar.onclick = () => mostrar('grade');
    const ok = el('button', 'btn standard-form-action footer-save-accent acao-com-circulo', 'Salvar'); ok.type = 'button'; ok.setAttribute('aria-label', 'Salvar esta cor'); ok.insertAdjacentHTML('beforeend', '<svg class="footer-action-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="m5 12 4 4L19 6"/></svg>');
    ok.onclick = () => { const c = hexDe(...rgbDeHsv(...hsv)); guardarCorPersonalizada(c); mostrar('grade'); escolher(c, true); };
    // Opção A (Rodrigo, 20/12/2026): a mistura larga, a matiz em pílula de 24 embaixo, depois a prévia de 36, o conta-gotas e o Hex numa linha e R, G e B na outra,
    // cada campo uma pílula cinza de 36 com o nome pequeno em cima.
    const linhaFerr = el('div', 'compras-cor-ferramentas'); linhaFerr.append(previa, ...(window.EyeDropper ? [gotasPers] : []), campoMini('Hex:', hex));
    const linhaNum = el('div', 'compras-cor-numeros'); // R, G e B (Rodrigo, 20/12/2026): no padrão do botão, a bola de 36 na cor do canal com a letra dentro e o número no corpo da pílula.
    linhaNum.append(...canais.map((c, i) => { const l = el('span', 'compras-cor-mini canal'); const bola = el('span', 'compras-cor-canal canal-' + 'rgb'[i], 'RGB'[i]); bola.setAttribute('aria-hidden', 'true'); l.append(bola, c); return l; }));
    const acoes = el('div', 'compras-cor-acoes'); acoes.append(cancelar, ok);
    const quadroPers = el('div', 'compras-cor-quadro'); quadroPers.append(parte(sv, matiz, linhaFerr, linhaNum), parte(acoes));
    let pintarSeletor = function (origem) {
      const [h, s, v] = hsv; const c = hexDe(...rgbDeHsv(h, s, v));
      sv.style.setProperty('--matiz', 'hsl(' + h + ', 100%, 50%)'); ponto.style.left = (s * 100) + '%'; ponto.style.top = ((1 - v) * 100) + '%';
      if (origem !== 'matiz') matiz.value = String(Math.round(h));
      previa.style.setProperty('--c', c);
      if (origem !== 'hex') hex.value = c;
      if (origem !== 'rgb') rgbDe(c).forEach((x, i) => { canais[i].value = String(x); });
    };
    const pelaPosicao = (e) => { const r = sv.getBoundingClientRect(); const s = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)); const v = 1 - Math.max(0, Math.min(1, (e.clientY - r.top) / r.height)); hsv = [hsv[0], s, v]; pintarSeletor(); };
    sv.addEventListener('pointerdown', (e) => { sv.setPointerCapture(e.pointerId); pelaPosicao(e); });
    sv.addEventListener('pointermove', (e) => { if (sv.hasPointerCapture(e.pointerId)) pelaPosicao(e); });
    matiz.addEventListener('input', () => { hsv = [Number(matiz.value), hsv[1], hsv[2]]; pintarSeletor('matiz'); });
    hex.addEventListener('input', () => { const v = hex.value.trim().replace(/^([^#])/, '#$1'); if (/^#[0-9a-f]{6}$/i.test(v)) { hsv = hsvDe(rgbDe(v.toLowerCase())); pintarSeletor('hex'); } });
    canais.forEach((c) => c.addEventListener('input', () => { const v = canais.map((x) => Math.max(0, Math.min(255, Number(x.value) || 0))); hsv = hsvDe(v); pintarSeletor('rgb'); }));
    function mostrar(vista) {
      if (naTela) return; // na folha a grade e o seletor ficam juntos
      if (vista === 'personalizar') { hsv = hsvDe(rgbDe(atual)); painel.replaceChildren(tituloPers, quadroPers); pintarSeletor(); } else painel.replaceChildren(tituloGrade, quadroGrade);
    }
    let pintar = function () {
      botao.style.setProperty('--c', atual); if (codigo) codigo.textContent = atual.toUpperCase(); botao.title = rotulo + ': ' + atual; botao.setAttribute('aria-label', rotulo + ': ' + atual + ' (tocar para trocar)');
      pessoais.replaceChildren(...lerCoresPersonalizadas().map(bolinha), mais, ...(window.EyeDropper ? [gotasGrade] : []));
      painel.querySelectorAll('.compras-cor-celula').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.cor.toLowerCase() === atual)));
    };
    function escolher(v, fechar) { atual = String(v).toLowerCase(); pintar(); botao.dispatchEvent(new Event('change', { bubbles: true })); if (fechar) { abrir(false); botao.focus(); } }
    // O painel mora na raiz da janela (não dentro da linha do formulário: as regras dos campos da linha pegariam os campos do painel).
    if (!naTela) botao.addEventListener('click', () => { const casa = botao.closest('dialog, .app-screen-shell') || document.body; if (painel.parentElement !== casa) casa.append(painel); if (painel.hidden) mostrar('grade'); abrir(painel.hidden); });
    Object.defineProperty(botao, 'value', { get: () => atual, set: (v) => { atual = String(v).toLowerCase(); pintar(); } });
    let faixa = null; let pintarFaixa = () => {}; let ligarPersonalizar = null;
    if (naTela) {
      faixa = el('div', 'compras-faixa-rolagem compras-cor-faixa'); faixa.setAttribute('aria-label', rotulo + ': as mais usadas'); const setasFaixa = faixaComSetas(faixa);
      // Mais usadas também na folha, embaixo do seletor (Rodrigo, 20/12/2026): as mesmas da faixa da tela; tocar põe a cor no seletor, o ✓ escolhe.
      const gradeUsadas = el('div', 'compras-cor-grade compras-cor-usadas-grade'); const setasUsadas = faixaComSetas(gradeUsadas); /* as setinhas nas pontas, como a faixa da tela (Rodrigo, 21/12/2026) */ const quadroUsadas = el('div', 'compras-cor-quadro compras-cor-usadas');
      // Excluir (Rodrigo, 20/12/2026; a lixeira supera o lápis): a setinha no fim da linha das bolinhas; tocar nela faz sair da lateral escondida a
      // lixeira de 36; a lixeira põe o ✕ em cada bolinha (tocar tira) e vira ✓; a setinha de novo recolhe o botão e fecha a edição.
      let aberta = false; let editando = false;
      const seta = el('button', 'compras-cor-usadas-seta'); seta.type = 'button'; seta.setAttribute('aria-expanded', 'false'); seta.innerHTML = svg('<path d="m15 6-6 6 6 6"/>');
      const editar = el('button', 'compras-cor-acao compras-cor-editar'); editar.type = 'button'; // só o ícone de 36, como o conta-gotas (Rodrigo, 20/12/2026)
      editar.innerHTML = svg('');
      const gaveta = el('div', 'compras-cor-usadas-gaveta'); gaveta.append(editar);
      const linhaUsadas = el('div', 'compras-cor-usadas-linha'); linhaUsadas.append(gradeUsadas, gaveta, seta);
      const restaurar = el('button', 'compras-cor-restaurar'); restaurar.type = 'button'; restaurar.append(el('span', null, 'Restaurar as cores de fábrica')); restaurar.insertAdjacentHTML('beforeend', svg('<path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/>'));
      restaurar.onclick = () => { restaurarCoresDeFabrica(); pintarFaixa(); };
      seta.onclick = () => { aberta = !aberta; if (!aberta) editando = false; pintarFaixa(); };
      editar.onclick = () => { editando = !editando; pintarFaixa(); };
      quadroUsadas.append(parte(titulo('Cores mais usadas'), linhaUsadas, restaurar));
      pintarFaixa = () => { const ocultas = lerCoresOcultas(); const usadas = [...new Set([...lerCoresPersonalizadas(), ...CORES_PADRAO].map((c) => c.toLowerCase()))].filter((c) => !ocultas.includes(c)).slice(0, 12); setasFaixa.repor(usadas.map(bolinha)); faixa.querySelectorAll('.compras-cor-celula').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.cor === atual)));
        setasUsadas.repor(usadas.map((c) => { const b = bolinha(c);
          if (editando) { b.setAttribute('aria-label', 'Tirar ' + c + ' das mais usadas'); b.onclick = () => { tirarDasMaisUsadas(c); pintarFaixa(); }; } else b.onclick = () => { hsv = hsvDe(rgbDe(c)); pintarSeletor(); };
          return b; }));
        quadroUsadas.classList.toggle('editando', editando); linhaUsadas.classList.toggle('aberta', aberta); gaveta.inert = !aberta;
        seta.setAttribute('aria-expanded', String(aberta)); seta.setAttribute('aria-label', aberta ? 'Recolher a lixeira' : 'Mostrar a lixeira das mais usadas'); seta.title = seta.getAttribute('aria-label');
        editar.setAttribute('aria-label', editando ? 'Pronto: fechar a exclusão' : 'Excluir: tirar cores das mais usadas'); editar.title = editando ? 'Pronto' : 'Excluir'; editar.setAttribute('aria-pressed', String(editando)); editar.querySelector('svg').innerHTML = editando ? '<path d="m5 12 4 4L19 6"/>' : '<path d="M4 7h16"/><path d="M10 11v6M14 11v6"/><path d="M6 7l1 13h10l1-13"/><path d="M9 7V4h6v3"/>';
        restaurar.hidden = !(editando && ocultas.length); };
      // A folha: a grade (tocar numa cor só a põe no seletor) e o seletor; o ✓ da barra de baixo escolhe (e guarda como personalizada a que não é da grade), o ✕ só fecha.
      const daGrade = new Set(GRADE_CORES.flat().map((c) => c.toLowerCase()));
      quadroGrade.querySelectorAll('.compras-cor-celula').forEach((b) => { b.onclick = () => { hsv = hsvDe(rgbDe(b.dataset.cor.toLowerCase())); pintarSeletor(); }; });
      const marcarGrade = (c) => painel.querySelectorAll('.compras-cor-folha-corpo .compras-cor-celula').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.cor.toLowerCase() === c)));
      const pintarSeletorTela = pintarSeletor; pintarSeletor = (origem) => { pintarSeletorTela(origem); marcarGrade(hexDe(...rgbDeHsv(...hsv))); };
      quadroPers.replaceChildren(parte(titulo('Cores novas'), sv, matiz, linhaFerr, linhaNum)); // sem Cancelar e Salvar: o ✕ e o ✓ são os da folha
      // Três blocos (Rodrigo, 20/12/2026; supera a ordem com a Personalização no meio): Cores mais usadas, Cores diversas (a grade) e Cores novas
      // (o seletor; o nome do terceiro, Rodrigo 21/12/2026). A folha de ícone segue a mesma ordem: Ícones mais usados, Ícones diversos e Ícones novos.
      quadroGrade.classList.add('compras-cor-paleta'); quadroGrade.firstElementChild.prepend(titulo('Cores diversas')); quadroPers.classList.add('compras-cor-pers');
      const pe = el('div', 'compras-data-pe'); const corpo = el('div', 'compras-cor-folha-corpo'); corpo.append(quadroUsadas, quadroGrade, quadroPers); painel.replaceChildren(corpo, pe);
      ligarPersonalizar = (ancora) => {
        const abrirFolha = flutuante(ancora, painel, { rodape: pe, titulo: rotulo === 'Cor' ? 'Personalizar cor' : 'Personalizar ' + rotulo.toLowerCase(),
          aoAbrir: () => { hsv = hsvDe(rgbDe(atual)); pintarSeletor(); },
          aoConfirmar: () => { const c = hexDe(...rgbDeHsv(...hsv)); if (!daGrade.has(c)) guardarCorPersonalizada(c); escolher(c, false); } });
        botao.addEventListener('click', () => abrirFolha(true));
        return abrirFolha;
      };
    }
    const pintarTudo = pintar; pintar = () => { pintarTudo(); pintarFaixa(); };
    mostrar('grade'); pintar();
    return { caixa, painel, botao, faixa, ligarPersonalizar };
  }
  /*
   * ESCOLHA NA LINHA (Rodrigo, 28/11/2026 — o padrão da Origem / Destino da Nova Transferência para qualquer escolha: grupo, colaborador, cargo...).
   * itemDeEscolha: a linha da lista — seta (apagada quando o item não tem nível abaixo), marcação redonda com o "certo", ícone (desenho ou sigla), nome e,
   *   embaixo, pequeno, o detalhe. papel 'radio' (escolha de um) ou 'checkbox' (vários).
   * escolhaNaLinha: a linha do quadro (nome do campo e, à direita, o escolhido) que se ABRE PARA BAIXO, dentro do próprio quadro, com a lista; tocar num
   *   item escolhe e recolhe; tocar fora (ou Esc) também recolhe. itens: () => [{ id, nome, detalhe, html | sigla }]. linha.value = id escolhido.
   */
  /** Barra fixa no alto da lista que se abriu: o botão redondo de expandir / recolher tudo (cinza; na cor ao passar o mouse) e a busca. Sem níveis na lista,
   *  o botão fica apagado. aoBuscar(termo sem acento, minúsculo); aoAlternar(aberto). */
  function barraDeLista({ rotuloBusca = 'Buscar', aoBuscar, aoAlternar, temNiveis = false, lista }) {
    // A barra é a mesma da janela em árvore (.escolha-barra): presa no alto, com o botão redondo de expandir / recolher.
    const barra = el('div', 'escolha-barra'); let aberto = !temNiveis;
    const alternar = el('button', 'compras-redondo escolha-expandir'); alternar.type = 'button'; alternar.innerHTML = svg('<path d="m5 9 7-6 7 6M5 15l7 6 7-6"/>');
    const pintar = () => { const r = aberto ? 'Recolher tudo' : 'Expandir tudo'; alternar.setAttribute('aria-label', r); alternar.setAttribute('aria-expanded', String(aberto)); alternar.title = r + (temNiveis ? '' : ' (os detalhes de cada item)'); };
    alternar.onclick = () => { aberto = !aberto; pintar(); if (!temNiveis && lista) lista.classList.toggle('sem-detalhe', !aberto); if (aoAlternar) aoAlternar(aberto); };
    // Campo de texto (não 'search'): a caixa fica à vista, sem virar a lupa que se abre.
    const busca = entrada('text', '', { placeholder: rotuloBusca, autocomplete: 'off', maxLength: 80, enterKeyHint: 'search' }); busca.className = 'compras-lista-busca'; busca.setAttribute('aria-label', rotuloBusca);
    busca.addEventListener('input', () => aoBuscar(dobrar(busca.value.trim())));
    busca.addEventListener('keydown', (e) => { if (e.key === 'Enter') e.preventDefault(); });
    barra.append(busca, alternar); pintar(); barra.busca = busca; barra.alternar = alternar;
    return barra;
  }
  /** Barra de baixo da lista na folha (Rodrigo, 19/12/2026), no desenho da barra do menu: ✕ e a lupa à esquerda, expandir e ✓ à direita.
   *  A lupa abre a busca (36, texto 14, contorno cinza) em cima dos botões, dentro da barra; tocar de novo recolhe e limpa a busca.
   *  A barra de cima (busca + expandir) some na folha. Quem usa passa a barra em cabecalhoFolha({ rodape }) e põe ela no fim da caixa. */
  function barraDeBaixoDaLista(barra) {
    const pe = el('div', 'compras-data-pe compras-lista-pe'); const { busca, alternar } = barra;
    const lupa = botaoDaFolha('buscar', 'Buscar', '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>', () => mostrar(busca.hidden));
    const expandir = botaoDaFolha('expandir', '', '<path d="m5 9 7-6 7 6M5 15l7 6 7-6"/>', () => { alternar.click(); copiar(); });
    const copiar = () => { const r = alternar.getAttribute('aria-label') || ''; expandir.title = r; expandir.setAttribute('aria-label', r); expandir.setAttribute('aria-expanded', alternar.getAttribute('aria-expanded') || 'false'); };
    function foraDaBusca(e) { if (!pe.contains(e.target)) mostrar(false); } // tocar fora do bloco fecha (e limpa) a busca
    function mostrar(sim) {
      busca.hidden = !sim; lupa.setAttribute('aria-expanded', String(sim)); pe.classList.toggle('com-busca', sim);
      document.removeEventListener('pointerdown', foraDaBusca, true); if (sim) document.addEventListener('pointerdown', foraDaBusca, true);
      if (sim) busca.focus(); else if (busca.value) { busca.value = ''; busca.dispatchEvent(new Event('input')); }
    }
    busca.hidden = true; lupa.setAttribute('aria-expanded', 'false'); copiar();
    const fechaBusca = botaoDaFolha('fecha-busca', 'Fechar a busca', DESENHO_FECHAR, () => mostrar(false)); // o ✕ no canto direito da busca
    pe.append(lupa, expandir, busca, fechaBusca); barra.hidden = true;
    pe.recolher = () => mostrar(false);
    return pe;
  }
  const MARCA_ESCOLHA = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7.5"/></svg>';
  // Selo vazado (Rodrigo, 28/11/2026, no modelo do ícone do computador): o quadradinho na cor do cadastro e o desenho na cor do fundo da tela (o CSS usa --theme-surface: branco no claro, escuro no escuro).
  const pintarSelo = (icone, cor) => { if (cor) icone.style.setProperty('--menu-accent', cor); };
  function itemDeEscolha({ nome, detalhe = '', html = '', sigla = '', cor = '', marcado = false, papel = 'radio', aoEscolher }) {
    const b = el('button', 'compras-hier-linha transferencia-conta'); b.type = 'button'; b.setAttribute('role', papel); b.setAttribute('aria-checked', String(Boolean(marcado)));
    const seta = el('span', 'compras-hier-seta'); seta.setAttribute('aria-hidden', 'true'); seta.innerHTML = svg('<path d="m9 6 6 6-6 6"/>');
    const marca = el('span', 'transferencia-conta-marca'); marca.innerHTML = MARCA_ESCOLHA;
    const icone = el('span', 'compras-hier-icone'); icone.setAttribute('aria-hidden', 'true'); if (html) icone.innerHTML = html; else icone.append(el('span', 'sigla-text', sigla)); pintarSelo(icone, cor);
    const texto = el('span', 'compras-hier-texto'); texto.append(el('b', null, nome)); if (detalhe) texto.append(el('small', null, detalhe));
    b.append(seta, marca, ...(html || sigla ? [icone] : []), texto);
    if (aoEscolher) b.onclick = aoEscolher;
    return b;
  }
  /**
   * Escolha de UM item que abre na própria linha (o padrão do Cargo, Rodrigo 28/11/2026): a linha mostra o escolhido (selo, nome e detalhe) com a
   * seta; tocar abre embaixo, dentro do quadro, a barra com a busca e o botão redondo de expandir / recolher e a lista com a marca redonda.
   * itens(): [{ id, nome, detalhe, html | sigla, cor, filhos: [...mesma forma], selecionavel (false = só agrupa) }]. Com filhos, a lista é em
   * níveis: a setinha de cada grupo abre os subgrupos, o botão redondo abre / recolhe todos e a busca abre o caminho do que achou.
   * modelo 'transferencia': a linha é a do quadro branco (.transferencia-linha). soControle: só o campo, para ir dentro de uma linha que a tela já
   * monta (a caixa some com display: contents e as peças viram filhos da linha). obrigatorio: reportValidity() abre a lista e avisa.
   * Devolve o nó com .value (o id, ou '') e o evento "change", como um select.
   * varios (Rodrigo, 28/11/2026 — operadoras de uma taxa): marca VÁRIOS itens (marca quadrada de marcar), a lista fica aberta ao marcar e .value é a
   * lista de ids; a linha mostra o escolhido, ou os selos e "N escolhidas".
   */
  /*
   * Toque na linha (Rodrigo, 16/12/2026): tocar em QUALQUER ponto de uma linha de campo (o ícone, o nome, o vazio) faz a ação dela. É o único lugar
   * que decide isso, para todas as telas; as peças só dizem qual é a sua ação. Critério, na ordem:
   *   1. a peça disse (linha._aoTocar): abrir a lista, abrir o calendário / a roleta, a ação da ponta (Foto, Adicionar / Expandir);
   *   2. linha de chave: liga / desliga;
   *   3. linha com um campo de digitar: o cursor vai para o campo;
   *   4. linha com UM botão (ou o marcado com data-principal): aciona o botão.
   * A barra de opções e o Tipo de cadastro não têm ação de linha: as opções já estão à vista e o toque vale nelas. Linha com <select> é da folha de
   * escolha (abre no mousedown, mais abaixo). Tocar num controle (botão, campo, chave, check, lista aberta) é sempre do próprio controle.
   */
  const FORA_DA_LINHA = 'button, a, input, select, textarea, label, [role=button], [role=switch], [role=checkbox], [role=radio], [role=option], [contenteditable=true], .compras-folha, .compras-escolha-painel, .compras-escolha-lista, .compras-barra, .lancamento-previa';
  const visivel = (x) => Boolean(x && x.getClientRects().length) && !x.closest('[hidden]');
  function acaoDaLinha(l) {
    if (typeof l._aoTocar === 'function') return l._aoTocar;
    if (l.matches('.compras-campo-barra, .compras-tipo-pessoa, .lancamento-linha-nota') || l.querySelector('select')) return null;
    const chave = l.querySelector('.account-status-switch');
    if (chave) return chave.disabled ? null : () => chave.click();
    const campo = [...l.querySelectorAll('input:not([type=hidden], [type=file], [type=checkbox], [type=radio]), textarea')].find(visivel);
    if (campo) return campo.disabled ? null : () => campo.focus();
    const principal = l.querySelector('[data-principal]');
    const botoes = [...l.querySelectorAll('button')].filter((b) => visivel(b) && !b.disabled && !b.classList.contains('lancamento-conferir'));
    const alvo = principal && visivel(principal) && !principal.disabled ? principal : botoes.length === 1 ? botoes[0] : null;
    return alvo ? () => alvo.click() : null;
  }
  document.addEventListener('click', (e) => {
    if (e.defaultPrevented || e.button !== 0 || !(e.target instanceof Element) || e.target.closest(FORA_DA_LINHA)) return;
    const l = e.target.closest('.compras-campo, .account-status, .transferencia-linha');
    const acao = l && acaoDaLinha(l);
    if (acao) acao(e);
  });

  function escolhaNaLinha({ rotulo, itens, valor = '', textoVazio = 'Selecione', vazio = 'Nada cadastrado.', rotuloBusca = 'Buscar', modelo = '', obrigatorio = false, soControle = false, varios = false }) {
    let atual = varios ? [...(Array.isArray(valor) ? valor : [])] : (valor || '');
    const marcado = (id) => (varios ? atual.includes(id) : id === atual);
    const transf = modelo === 'transferencia';
    const linha = soControle ? el('div', 'compras-escolha-controle') : el('div', (transf ? 'transferencia-linha compras-escolha-transf' : 'compras-campo') + ' compras-escolha-linha');
    const abre = el('button', 'compras-escolha-abre' + (transf ? ' transferencia-linha-controle' : '')); abre.type = 'button'; abre.setAttribute('aria-expanded', 'false'); abre.setAttribute('aria-label', rotulo.replace(/ *\*$/, ''));
    const resumo = el('span', 'compras-escolha-resumo'); abre.append(resumo); abre.insertAdjacentHTML('beforeend', svg('<path d="m5 9 7 7 7-7"/>'));
    const lista = el('div', 'compras-hier transferencia-contas compras-escolha-lista'); lista.hidden = true; lista.setAttribute('role', varios ? 'group' : 'radiogroup'); lista.setAttribute('aria-label', rotulo.replace(/ *\*$/, ''));
    let termo = '';
    const abertos = new Set();
    // Ao abrir, os marcados vêm primeiro e o resto segue a ordem do cadastro (Rodrigo, 18/12/2026). A ordem é tirada na hora de abrir:
    // marcar ou desmarcar com a lista aberta não muda o lugar das linhas.
    let primeiros = new Set();
    const temPrimeiro = (i) => primeiros.has(i.id) || (i.filhos || []).some(temPrimeiro);
    const todos = () => { const m = []; const ir = (l, pai) => l.forEach((i) => { m.push([i, pai]); ir(i.filhos || [], i); }); ir(itens(), null); return m; };
    const temNiveis = itens().some((i) => (i.filhos || []).length);
    const caixaItens = el('div', 'compras-escolha-itens');
    const barra = barraDeLista({ rotuloBusca, aoBuscar: (tx) => { termo = tx; desenhar(); }, lista, temNiveis, aoAlternar: (aberto) => { abertos.clear(); if (aberto) todos().forEach(([i]) => { if ((i.filhos || []).length) abertos.add(i.id); }); desenhar(); } });
    const aviso = el('small', 'profiles-error compras-escolha-aviso'); aviso.hidden = true; aviso.setAttribute('role', 'alert');
    lista.append(barra, caixaItens);
    if (!soControle) linha.append(el('span', transf ? 'transferencia-linha-rotulo' : 'compras-rotulo', rotulo));
    linha.append(abre, lista, aviso);
    // Um toque em qualquer ponto da linha (o nome, o ícone) abre a lista, como no próprio botão (Rodrigo, 15/12/2026).
    if (!soControle) linha._aoTocar = () => { if (!abre.disabled) abre.click(); }; // o toque na linha (acaoDaLinha) abre a lista
    const seloDe = (it) => { const ic = el('span', 'compras-hier-icone'); ic.setAttribute('aria-hidden', 'true'); if (it.html) ic.innerHTML = it.html; else ic.append(el('span', 'sigla-text', it.sigla || '')); pintarSelo(ic, it.cor); return ic; };
    const pintar = () => {
      if (varios) {
        const esc = todos().map(([i]) => i).filter((i) => atual.includes(i.id));
        if (esc.length > 1) {
          resumo.classList.remove('vazio');
          const tx = el('span', 'compras-hier-texto'); tx.append(el('b', null, esc.length + ' escolhidas'), el('small', null, esc.map((i) => i.nome).join(', ')));
          resumo.replaceChildren(...esc.slice(0, 4).filter((i) => i.html || i.sigla).map(seloDe), tx); return;
        }
      }
      const alvo = varios ? atual[0] || '' : atual;
      const par = todos().find(([i]) => i.id === alvo); const it = par && par[0];
      if (!it) { resumo.replaceChildren(alvo ? 'Escolha não encontrada no cadastro' : textoVazio); resumo.classList.add('vazio'); return; }
      resumo.classList.remove('vazio');
      const ic = seloDe(it);
      const tx = el('span', 'compras-hier-texto'); tx.append(el('b', null, it.nome)); if (it.detalhe) tx.append(el('small', null, it.detalhe));
      resumo.replaceChildren(...(it.html || it.sigla ? [ic] : []), tx);
    };
    const fora = (e) => { if (!linha.contains(e.target)) abrir(false); };
    // No cadastro piloto (Rodrigo, 10/12/2026), a lista abre na FOLHA que sobe de baixo, como a UF: cabeçalho com X, nome e check; a busca parada
    // e só as opções rolam. A folha fica dentro da linha (o toque nela não conta como "fora").
    let folha = null; let peDaFolha = null;
    const naFolha = () => {
      if (!emFolha(linha)) return false;
      if (!folha) {
        const titulo = tituloDaLinha(linha, rotulo);
        const sair = () => { abrir(false); abre.focus(); };
        const caixa = el('div', 'compras-folha-caixa'); caixa.setAttribute('role', 'dialog'); caixa.setAttribute('aria-label', titulo);
        peDaFolha = barraDeBaixoDaLista(barra);
        caixa.append(cabecalhoFolha(titulo, { aoFechar: sair, aoConfirmar: sair, icone: iconeDaLinha(linha), rodape: peDaFolha }), lista, peDaFolha);
        folha = el('div', 'compras-folha'); folha.hidden = true; folha.append(caixa);
        folha.addEventListener('pointerdown', (e) => { if (e.target === folha) { e.preventDefault(); e.stopPropagation(); sair(); engolirToque(); } }); // o fundo só fecha
        linha.append(folha);
      }
      return true;
    };
    function abrir(sim) {
      if (naFolha()) mostrarFolha(folha, sim, () => { lista.hidden = true; });
      if (sim) {
        termo = ''; barra.busca.value = ''; if (peDaFolha) peDaFolha.recolher();
        primeiros = new Set(varios ? atual : atual ? [atual] : []);
        // Abre o caminho até o escolhido (o grupo do subgrupo marcado).
        const pais = new Map(todos().map(([i, p]) => [i.id, p])); let p = varios ? null : pais.get(atual); while (p) { abertos.add(p.id); p = pais.get(p.id); }
        desenhar();
      }
      lista.hidden = !sim && !(folha && folha.classList.contains('saindo')); if (sim) { const rolo = folha && !folha.hidden ? caixaItens : lista; const m = lista.querySelector('[aria-checked=true]'); if (m) rolo.scrollTop = Math.max(0, m.offsetTop - rolo.offsetTop - rolo.clientHeight / 2); }
      abre.setAttribute('aria-expanded', String(sim)); (soControle ? linha.parentElement || linha : linha).classList.toggle('aberto', sim);
      document.removeEventListener('pointerdown', fora, true); if (sim) document.addEventListener('pointerdown', fora, true);
    }
    const alternar = (id) => { if (abertos.has(id)) abertos.delete(id); else abertos.add(id); desenhar(); };
    function desenhar() {
      const casa = (i) => !termo || dobrar(i.nome + ' ' + (i.detalhe || '')).includes(termo) || (i.filhos || []).some(casa);
      const linhas = (i, nivel) => {
        const temF = (i.filhos || []).length > 0; const aberto = temF && (Boolean(termo) || abertos.has(i.id)); const pode = i.selecionavel !== false;
        const b = itemDeEscolha({ ...i, marcado: marcado(i.id), papel: varios ? 'checkbox' : 'radio', aoEscolher: () => { if (!pode) { alternar(i.id); return; } if (varios) { linha.value = marcado(i.id) ? atual.filter((x) => x !== i.id) : [...atual, i.id]; desenhar(); return; } if (marcado(i.id)) { linha.value = ''; desenhar(); return; } /* tocar de novo no escolhido desmarca e a lista fica aberta (Rodrigo, 14/12/2026) */ linha.value = i.id; if (folha && !folha.hidden) { desenhar(); setTimeout(() => { abrir(false); abre.focus(); }, PAUSA_DO_CHECK); return; } abrir(false); abre.focus(); } });
        b.style.setProperty('--nivel', String(nivel)); if (nivel > 0) b.classList.add('subnivel');
        if (temF) {
          b.classList.add('tem-filhos'); const seta = b.querySelector('.compras-hier-seta'); seta.classList.toggle('aberto', aberto);
          // preventDefault: a lista é redesenhada no toque e, no Safari/iPad, o mesmo toque ia para o rótulo em volta (abre/fecha a lista).
          seta.title = (aberto ? 'Recolher ' : 'Expandir ') + i.nome; seta.onclick = (e) => { e.preventDefault(); e.stopPropagation(); alternar(i.id); };
          // Tocar na linha do grupo abre e fecha os subgrupos (Rodrigo, 19/12/2026); escolher o grupo é pela bolinha.
          const escolher = b.onclick; b.onclick = (e) => { if (pode && e.target.closest && e.target.closest('.transferencia-conta-marca')) escolher(e); else { e.preventDefault(); alternar(i.id); } };
        }
        if (!pode) { b.classList.add('so-agrupa'); b.setAttribute('aria-expanded', String(aberto)); }
        return [b, ...(aberto ? i.filhos.filter(casa).sort((a, b) => Number(temPrimeiro(b)) - Number(temPrimeiro(a))).flatMap((f) => linhas(f, nivel + 1)) : [])];
      };
      const l = itens().filter(casa).sort((a, b) => Number(temPrimeiro(b)) - Number(temPrimeiro(a)));
      caixaItens.replaceChildren(...l.flatMap((i) => linhas(i, 0)));
      if (!l.length) caixaItens.append(el('p', 'profiles-note compras-hier-vazio', termo ? 'Nada encontrado.' : vazio));
    }
    abre.onclick = () => abrir(lista.hidden);
    linha.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !lista.hidden) { e.preventDefault(); e.stopPropagation(); abrir(false); abre.focus(); } });
    Object.defineProperty(linha, 'value', { get: () => (varios ? [...atual] : atual), set: (v) => { const novo = varios ? [...(Array.isArray(v) ? v : [])] : v || ''; if (varios ? JSON.stringify(novo) === JSON.stringify(atual) : novo === atual) return; atual = novo; aviso.hidden = true; abre.removeAttribute('aria-invalid'); pintar(); linha.dispatchEvent(new Event('change', { bubbles: true })); } });
    linha.focus = () => abre.focus();
    linha.checkValidity = () => !obrigatorio || (varios ? atual.length > 0 : Boolean(atual));
    linha.reportValidity = () => { if (linha.checkValidity()) return true; aviso.textContent = 'Escolha uma opção da lista.'; aviso.hidden = false; abre.setAttribute('aria-invalid', 'true'); abrir(true); abre.focus(); return false; };
    pintar();
    return linha;
  }
  function campo(rotulo, no, dica) {
    const l = el('label', 'compras-campo');
    l.append(novoIconeDoCampo(rotulo), el('span', 'compras-rotulo', rotulo));
    no.setAttribute('aria-label', rotulo);
    l.append(no);
    if (dica) notaNaLinha(l, el('small', 'profiles-note', dica));
    return l;
  }
  function entrada(tipo = 'text', valor = '', extra = {}) {
    const i = el('input');
    i.type = tipo;
    if (valor !== null && valor !== undefined) i.value = valor;
    Object.assign(i, extra);
    return i;
  }
  /**
   * Barra de escolha (Rodrigo, 13/12/2026): pílula cinza de 30, de ponta a ponta, com as opções lado a lado; a marca na cor da origem anda até a
   * opção tocada. Fica por cima de um <select> (fora da tela) que continua guardando o valor e avisando a troca ("change"), então quem lê o
   * select não muda. curtos: { valor: 'texto na barra' } quando o nome da opção é longo demais (o nome inteiro vai para o leitor de tela).
   */
  function barraDeEscolha(sel, curtos = {}, desenhos = {}) { // desenhos: { valor: path } da própria barra, quando o valor sozinho não diz o ícone (o 'outros' do Lançar)
    const barra = el('div', 'compras-barra-escolha'); barra.setAttribute('role', 'radiogroup');
    const marca = el('span', 'compras-barra-marca'); marca.setAttribute('aria-hidden', 'true');
    const botoes = [...sel.options].filter((o) => o.value !== '').map((o) => {
      const b = opcaoDaBarra(o.value, curtos[o.value] || o.textContent, desenhos[o.value]); b.setAttribute('role', 'radio');
      if (curtos[o.value]) b.setAttribute('aria-label', o.textContent);
      b.onclick = () => { if (sel.value !== o.value) { sel.value = o.value; sel.dispatchEvent(new Event('change')); } pintar(); };
      return b;
    });
    barra.append(marca, ...botoes);
    let roleta = null; let encaixando = false; let daRoleta = false; // daRoleta: a troca veio da própria roleta (ela mesma encaixa; não a puxa de volta)
    const encaixar = () => {
      if (encaixando) return; encaixando = true; const modo = encaixeDaBarra(barra, botoes); encaixando = false; if (!modo) return;
      if (modo !== 'rolando' && roleta) roleta.posta = false; // ao voltar a ser roleta, centra de novo
      if (modo === 'rolando') {
        if (!roleta) { roleta = barraDeslizante([...sel.options].filter((o) => o.value !== '').map((o) => [o.value, curtos[o.value] || o.textContent, desenhos[o.value]]), barra.getAttribute('aria-label') || '', sel.value, (v) => { if (sel.value !== v) { daRoleta = true; sel.value = v; sel.dispatchEvent(new Event('change')); daRoleta = false; } }, 88); barra.append(roleta.barra); }
        const item = barra.style.getPropertyValue('--opcao-padrao'); if (roleta.barra.style.getPropertyValue('--item') !== item || !roleta.posta) { roleta.posta = true; roleta.barra.style.setProperty('--item', item); roleta.definir(sel.value); requestAnimationFrame(() => roleta.levar(false)); } /* só ao entrar na roleta ou quando a largura do nome muda: medir de novo no meio da rolagem puxava a roleta de volta (Rodrigo, 21/12/2026) */
      }
      pintar();
    };
    function pintar() {
      if (roleta) roleta.definir(sel.value);
      botoes.forEach((b) => b.setAttribute('aria-checked', String(b.dataset.valor === sel.value)));
      const b = botoes.find((x) => x.dataset.valor === sel.value); marca.hidden = !b;
      if (b) { barra.style.setProperty('--marca-y', b.offsetTop + 'px'); barra.style.setProperty('--marca-x', b.offsetLeft + 'px'); barra.style.setProperty('--marca-w', b.offsetWidth + 'px'); }
    }
    sel.addEventListener('change', () => { pintar(); if (roleta && !daRoleta && barra.classList.contains('rolando')) roleta.levar(true); }); // só a troca de fora leva ao meio: durante a rolagem isso brigava com o dedo e a roleta balançava (Rodrigo, 21/12/2026)
    if (window.ResizeObserver) new ResizeObserver(encaixar).observe(barra);
    pintar();
    return barra;
  }
  // Barra deslizante (Rodrigo, 19/12/2026): o roxo fica parado no meio e só os nomes andam por baixo até encaixar; é o padrão de toda pílula de escolha da folha Repetir
  // e das duas barras da linha "Repetição a cada" (Rodrigo, 20/12/2026). itens: [[valor, texto]]; largura: a de cada nome, em px.
  function barraDeslizante(itens, rotulo, inicial, aoTrocar, largura) {
    let escolhido = inicial; let arrasto = null;
    const barra = el('div', 'compras-repetir-unidades'); barra.style.setProperty('--item', largura + 'px'); barra.setAttribute('role', 'radiogroup'); barra.setAttribute('aria-label', rotulo);
    const pista = el('div', 'compras-repetir-pista');
    // Roda sem fim (Rodrigo, 19/12/2026): três cópias lado a lado; depois do último nome volta o primeiro, e ao parar a roda volta para a cópia do meio sem que se note.
    const n = itens.length; const cheia = [0, 1, 2].flatMap((c) => itens.map(([v, texto, d]) => [v, texto, c, d])); // d: o desenho próprio da opção (opcional)
    const opcoes = cheia.map(([v, texto, c, d]) => { const b = el('button', 'compras-repetir-unidade'); conteudoDaOpcao(b, v, texto, d); b.type = 'button'; b.setAttribute('role', 'radio'); b.dataset.valor = v; if (c !== 1) { b.tabIndex = -1; b.setAttribute('aria-hidden', 'true'); } return b; });
    pista.append(...opcoes);
    // A pílula roxa fica parada no meio (como a faixa das colunas); os nomes é que correm por baixo dela: uma cópia branca anda junto com a rolagem.
    const faixaDasUnidades = el('div', 'compras-repetir-faixa'); faixaDasUnidades.setAttribute('aria-hidden', 'true');
    const copiaDasUnidades = el('div', 'compras-repetir-faixa-itens'); copiaDasUnidades.append(...cheia.map(([v, texto, , d]) => conteudoDaOpcao(el('span'), v, texto, d))); faixaDasUnidades.append(copiaDasUnidades);
    barra.append(pista, faixaDasUnidades);
    const marcarUnidade = () => { opcoes.forEach((b) => b.setAttribute('aria-checked', String(b.dataset.valor === escolhido))); barra.classList.toggle('sem-escolha', !itens.some(([v]) => v === escolhido)); }; // sem escolha, a pílula do meio some
    const centroDe = (o) => o.offsetLeft + o.offsetWidth / 2;
    const levarUnidadeAoMeio = (suave) => {
      const meio = pista.scrollLeft + pista.clientWidth / 2; const donos = opcoes.filter((o) => o.dataset.valor === escolhido);
      const b = suave ? donos.reduce((m, o) => (Math.abs(centroDe(o) - meio) < Math.abs(centroDe(m) - meio) ? o : m), donos[0]) : donos[1]; // sem animação: sempre a cópia do meio
      if (b) pista.scrollTo({ left: b.offsetLeft - (pista.clientWidth - b.offsetWidth) / 2, behavior: suave ? 'smooth' : 'auto' });
    };
    // Parou nas pontas? Volta para a cópia do meio, o mesmo nome no mesmo lugar.
    let quadroReciclar = 0;
    const reciclar = () => {
      const larg = opcoes[0].offsetWidth; if (!larg || arrasto) return; const i = opcoes.indexOf(maisPerto()); if (i >= n && i < 2 * n) return;
      pista.style.scrollSnapType = 'none'; pista.scrollLeft += (i < n ? n : -n) * larg; requestAnimationFrame(() => { pista.style.scrollSnapType = ''; });
    };
    let ignoraAte = 0; let quadroPista = 0;
    const trocarUnidade = (u, { rolar = false } = {}) => { if (u === escolhido) return; escolhido = u; marcarUnidade(); if (rolar) { ignoraAte = Date.now() + 450; levarUnidadeAoMeio(true); } aoTrocar(u); };
    opcoes.forEach((b) => { b.onclick = () => { if (b.dataset.valor === escolhido) { ignoraAte = Date.now() + 450; levarUnidadeAoMeio(true); } else trocarUnidade(b.dataset.valor, { rolar: true }); }; });
    pista.addEventListener('scroll', () => {
      copiaDasUnidades.style.transform = 'translateX(' + (-pista.scrollLeft) + 'px)';
      clearTimeout(quadroReciclar); quadroReciclar = setTimeout(reciclar, 160);
      if (Date.now() < ignoraAte) return;
      cancelAnimationFrame(quadroPista);
      quadroPista = requestAnimationFrame(() => {
        const meio = pista.scrollLeft + pista.clientWidth / 2;
        const perto = opcoes.reduce((m, o) => (Math.abs(o.offsetLeft + o.offsetWidth / 2 - meio) < Math.abs(m.offsetLeft + m.offsetWidth / 2 - meio) ? o : m), opcoes[0]);
        trocarUnidade(perto.dataset.valor);
      });
    });
    // Arrastar com o mouse com inércia, como nas colunas de cima para baixo (no toque, a rolagem do aparelho já faz isso): ao soltar encaixa na unidade mais perto.
    let inercia = 0; let semClique = false;
    const maisPerto = () => { const meio = pista.scrollLeft + pista.clientWidth / 2; return opcoes.reduce((m, o) => (Math.abs(o.offsetLeft + o.offsetWidth / 2 - meio) < Math.abs(m.offsetLeft + m.offsetWidth / 2 - meio) ? o : m), opcoes[0]); };
    const encaixarUnidade = () => { trocarUnidade(maisPerto().dataset.valor); ignoraAte = Date.now() + 450; levarUnidadeAoMeio(true); setTimeout(() => { pista.style.scrollSnapType = ''; }, 480); };
    pista.addEventListener('pointerdown', (e) => { if (e.pointerType === 'touch' || e.button !== 0) return; cancelAnimationFrame(inercia); arrasto = { x: e.clientX, esq: pista.scrollLeft, ultX: e.clientX, ultT: performance.now(), v: 0, mexeu: false, id: e.pointerId }; });
    pista.addEventListener('pointermove', (e) => {
      if (!arrasto || e.pointerId !== arrasto.id) return;
      const dx = e.clientX - arrasto.x;
      if (!arrasto.mexeu) { if (Math.abs(dx) < 4) return; arrasto.mexeu = true; try { pista.setPointerCapture(e.pointerId); } catch (_) { /* sem captura, o arrasto segue só dentro da barra */ } pista.style.scrollSnapType = 'none'; }
      const t = performance.now(); const dt = Math.max(1, t - arrasto.ultT); arrasto.v = 0.6 * arrasto.v + 0.4 * ((arrasto.ultX - e.clientX) / dt); arrasto.ultX = e.clientX; arrasto.ultT = t;
      pista.scrollLeft = arrasto.esq - dx;
    });
    const soltarPista = (e) => {
      if (!arrasto || e.pointerId !== arrasto.id) return; const a = arrasto; arrasto = null; if (!a.mexeu) return;
      semClique = true; setTimeout(() => { semClique = false; }, 0);
      let v = performance.now() - a.ultT > 80 ? 0 : a.v; let antes = performance.now();
      const passoDaInercia = (agora) => { const dt = Math.min(48, agora - antes); antes = agora; const antesEsq = pista.scrollLeft; pista.scrollLeft = antesEsq + v * dt; v *= Math.exp(-dt / 325); if (Math.abs(v) < 0.03 || pista.scrollLeft === antesEsq) { inercia = 0; encaixarUnidade(); return; } inercia = requestAnimationFrame(passoDaInercia); };
      inercia = requestAnimationFrame(passoDaInercia);
    };
    pista.addEventListener('pointerup', soltarPista); pista.addEventListener('pointercancel', soltarPista);
    pista.addEventListener('click', (e) => { if (semClique) { e.stopPropagation(); e.preventDefault(); } }, true);
    pista.addEventListener('keydown', (e) => {
      const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0; if (!d) return;
      e.preventDefault(); const k = itens.findIndex(([v]) => v === escolhido); trocarUnidade(itens[(k + d + n) % n][0], { rolar: true });
    });
    return { barra, levar: levarUnidadeAoMeio, definir: (v) => { escolhido = v; marcarUnidade(); } };
  }
  /** O conteúdo de uma opção: quando o valor tem desenho (canais de contato, gênero, tipo de pessoa), o ícone vem antes do nome (Rodrigo, 21/12/2026). */
  function conteudoDaOpcao(no, valor, texto, desenho = DESENHOS_DA_BARRA[valor]) {
    no.dataset.texto = texto;
    if (desenho) { no.classList.add('com-icone'); no.innerHTML = svg(desenho); no.append(el('span', null, texto)); } else no.textContent = texto;
    return no;
  }
  function opcaoDaBarra(valor, texto, desenho) { const b = conteudoDaOpcao(el('button', 'compras-barra-opcao'), valor, texto, desenho); b.type = 'button'; b.dataset.valor = valor; b.title = texto; return b; }
  // A largura que o nome pede (o texto, o ícone de 14 com o espaço de 4 e o respiro de 8 de cada lado), medida sem depender do que está na tela.
  const regua = document.createElement('canvas').getContext('2d');
  const larguraNatural = (b) => { const cs = getComputedStyle(b); regua.font = cs.fontWeight + ' ' + cs.fontSize + ' ' + cs.fontFamily; return Math.ceil(regua.measureText(b.dataset.texto || '').width) + (b.classList.contains('com-icone') ? 18 : 0) + 16; };
  /**
   * O encaixe das opções na barra (Rodrigo, 21/12/2026): todas do mesmo tamanho quando cabem; se só uma não cabe, as outras ficam iguais e ela, um pouco
   * maior, vai para a ponta direita; se nem assim cabe, a barra vira a roleta lateral (o escolhido fixo no meio e os nomes rolando para os lados).
   * Devolve 'iguais', 'um-longo' ou 'rolando' (null enquanto a barra não aparece).
   */
  function encaixeDaBarra(barra, botoes) {
    const W = barra.clientWidth; if (!W || !botoes.length) return null; const n = botoes.length;
    const larg = botoes.map(larguraNatural); const maior = Math.max(...larg); let longo = -1; let modo = 'iguais';
    if (maior * n > W) { const i = larg.indexOf(maior); const resto = Math.max(0, ...larg.filter((_, k) => k !== i)); if (n > 2 && resto * (n - 1) + maior <= W) { modo = 'um-longo'; longo = i; } else modo = 'rolando'; }
    const ordem = [...botoes.filter((_, k) => k !== longo), ...(longo >= 0 ? [botoes[longo]] : [])];
    const atual = [...barra.children].filter((x) => botoes.includes(x)); if (ordem.some((b, k) => atual[k] !== b)) barra.append(...ordem); // o maior na ponta; volta ao lugar quando todos cabem
    botoes.forEach((b, k) => b.classList.toggle('opcao-longa', k === longo));
    barra.classList.toggle('um-longo', modo === 'um-longo'); barra.classList.toggle('rolando', modo === 'rolando');
    barra.style.setProperty('--opcao-padrao', Math.min(maior, Math.floor(W * 0.6)) + 'px');
    return modo;
  }
  /**
   * Barra de várias escolhas (Rodrigo, 21/12/2026; supera os chips dos Canais de contato): a mesma barra cinza de ponta a ponta, com o ícone e o nome;
   * cada opção marca e desmarca sozinha e a marcada fica na cor forte. Devolve a linha com .value (a lista dos marcados) e o evento 'change'.
   */
  function campoEmBarraDeVarios(rotulo, opcoes, marcados = []) {
    const l = el('div', 'compras-campo compras-campo-barra'); const barra = el('div', 'compras-barra-escolha barra-24 barra-varios'); barra.setAttribute('role', 'group'); barra.setAttribute('aria-label', rotulo);
    const escolhidos = new Set(marcados);
    const botoes = opcoes.map(([valor, texto]) => { const b = opcaoDaBarra(valor, texto);
      b.onclick = () => { if (escolhidos.has(valor)) escolhidos.delete(valor); else escolhidos.add(valor); pintar(); l.dispatchEvent(new Event('change', { bubbles: true }));
        if (barra.classList.contains('rolando')) barra.scrollTo({ left: b.offsetLeft - (barra.clientWidth - b.offsetWidth) / 2, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); }; return b; });
    const pintar = () => botoes.forEach((b) => b.setAttribute('aria-pressed', String(escolhidos.has(b.dataset.valor))));
    barra.append(...botoes); l.append(novoIconeDoCampo(rotulo), el('span', 'compras-rotulo', rotulo), barra); pintar();
    if (window.ResizeObserver) new ResizeObserver(() => encaixeDaBarra(barra, botoes)).observe(barra); // iguais, um maior na ponta ou, sem caber, rolando para os lados (a tocada vai para o meio)
    Object.defineProperty(l, 'value', { get: () => opcoes.map(([v]) => v).filter((v) => escolhidos.has(v)), set: (v) => { escolhidos.clear(); (v || []).forEach((x) => escolhidos.add(x)); pintar(); } });
    return l;
  }
  /** Linha do cadastro com a barra de escolha: ícone e nome em cima, a barra de ponta a ponta embaixo. */
  function campoEmBarra(rotulo, sel, curtos, desenhos) {
    const l = el('div', 'compras-campo compras-campo-barra'); const barra = barraDeEscolha(sel, curtos, desenhos); barra.setAttribute('aria-label', rotulo);
    l.append(novoIconeDoCampo(rotulo), el('span', 'compras-rotulo', rotulo), barra);
    return l;
  }
  function seletor(opcoes, valor = '', vazioTexto) {
    const s = el('select');
    if (vazioTexto !== undefined) s.add(new Option(vazioTexto, ''));
    // Lista de estados (Rodrigo, 10/12/2026): a sigla, tracinho e o nome por extenso ("SP - São Paulo"); o valor gravado continua só a sigla.
    const deUf = opcoes.length > 0 && opcoes.every((o) => BANDEIRAS_UF[Array.isArray(o) ? o[0] : o]);
    const comSelo = opcoes.length > 0 && opcoes.every((o) => seloDaOpcao(Array.isArray(o) ? o[0] : o));
    opcoes.forEach((o) => s.add(Array.isArray(o) ? new Option(o[1], o[0]) : new Option(deUf && NOMES_UF[o] ? o + ' - ' + NOMES_UF[o] : o, o)));
    s.value = valor == null ? '' : valor;
    if (comSelo) seloNaSelecao(s);
    return s;
  }
  /** O escolhido aparece com o selo (a bandeira da UF) antes do nome, como nas outras escolhas; acompanha a troca pela lista e a feita por código (CEP, CNPJ). */
  function seloNaSelecao(s) {
    const selo = el('span', 'compras-hier-icone compras-selecao-selo'); selo.setAttribute('aria-hidden', 'true');
    const nativo = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value');
    const pintar = () => { const x = seloDaOpcao(nativo.get.call(s)); selo.innerHTML = x ? x.html : ''; selo.hidden = !x; if (x && s.parentElement && selo.nextSibling !== s) s.before(selo); };
    Object.defineProperty(s, 'value', { configurable: true, get: () => nativo.get.call(s), set: (v) => { nativo.set.call(s, v); pintar(); } });
    s.addEventListener('change', pintar);
    queueMicrotask(pintar); // depois de a linha montar o campo
  }
  /** Chips de escolha única (ex.: atalhos de prazo e margem). */
  /**
   * Escolha curta (poucas opções) em botões ovais no lugar da lista que abre para cima e para baixo (Rodrigo, 28/11/2026).
   * O <select> continua no lugar, escondido, guardando o valor: quem já lê select.value e escuta "change" não muda.
   */
  function chipsDoSelect(select) {
    const opcoes = [...select.options].map((o) => [o.value, o.textContent]);
    const box = chips(opcoes, select.value, (v) => { select.value = v; select.dispatchEvent(new Event('change', { bubbles: true })); });
    box.classList.add('chips-do-select');
    // Quem muda o valor por código (ao abrir outro cadastro) chama select.cicluzChips.atualizar(select.value).
    select.cicluzChips = box;
    select.hidden = true; select.after(box);
    return box;
  }
  function chips(opcoes, valor, aoMudar) {
    const box = el('div', 'compras-chips');
    box.setAttribute('role', 'group');
    const render = (atual) => {
      box.replaceChildren(...opcoes.map(([v, t]) => {
        const b = botao(t, () => { render(v); aoMudar(v); }, 'compras-chip' + (String(v) === String(atual) ? ' ativo' : ''));
        b.setAttribute('aria-pressed', String(String(v) === String(atual)));
        return b;
      }));
    };
    render(valor);
    box.atualizar = render;
    return box;
  }
  function busca(placeholder, aoBuscar) {
    const i = entrada('search', '', { placeholder });
    i.setAttribute('aria-label', placeholder);
    i.className = 'compras-busca';
    i.oninput = () => aoBuscar(i.value);
    return i;
  }

  /**
   * Busca de tela que se redesenha a cada filtro. O MESMO campo é reaproveitado entre um desenho e outro (por chave):
   * assim o layout-review.js não o recolhe de novo na lupa e o cursor não se perde a cada letra. A lista é refeita
   * 180 ms depois da última tecla. Devolve o nó para pôr na tela (a caixa da lupa, quando já embrulhado).
   */
  const buscasFixas = new Map();
  function buscaFixa(chave, placeholder, valor, aoBuscar) {
    let b = buscasFixas.get(chave);
    if (!b) {
      const i = busca(placeholder, () => {});
      let espera = null;
      b = { i, aoBuscar };
      i.oninput = () => {
        clearTimeout(espera);
        espera = setTimeout(() => {
          const pos = i.selectionStart;
          b.aoBuscar(i.value);
          // O desenho novo pode ter tirado o campo do lugar: devolve o foco e o cursor.
          if (document.activeElement !== i && i.isConnected) { i.focus(); try { i.setSelectionRange(pos, pos); } catch (e) { /* campo sem seleção */ } }
        }, 180);
      };
      buscasFixas.set(chave, b);
    }
    b.aoBuscar = aoBuscar;
    // Valor mudado por fora (ex.: "Limpar"): acompanha, a não ser enquanto a pessoa digita.
    if (document.activeElement !== b.i && b.i.value !== (valor || '')) b.i.value = valor || '';
    return b.i.closest('.local-search-control') || b.i;
  }

  /** Arrastar com o mouse para rolar a lista para os lados (o toque e o trackpad já rolam sozinhos). */
  function arrastarParaRolar(caixa) {
    let inicio = null;
    let arrastou = false;
    caixa.addEventListener('pointerdown', (e) => {
      if (e.pointerType !== 'mouse' || e.button !== 0 || caixa.scrollWidth <= caixa.clientWidth || e.target.closest('button,input,select,a')) return;
      inicio = { x: e.clientX, rolagem: caixa.scrollLeft };
      arrastou = false;
    });
    caixa.addEventListener('pointermove', (e) => {
      if (!inicio) return;
      const dx = e.clientX - inicio.x;
      if (!arrastou && Math.abs(dx) < 6) return;
      arrastou = true;
      caixa.classList.add('arrastando');
      caixa.scrollLeft = inicio.rolagem - dx;
    });
    const soltar = () => { inicio = null; caixa.classList.remove('arrastando'); };
    caixa.addEventListener('pointerup', soltar);
    caixa.addEventListener('pointerleave', soltar);
    // Depois de arrastar, o clique que sobra não abre a edição da linha.
    caixa.addEventListener('click', (e) => { if (arrastou) { e.stopPropagation(); e.preventDefault(); arrastou = false; } }, true);
  }

  /**
   * Título da lista dentro de um botão retangular no padrão do sistema (texto à esquerda, círculo com "+" à direita, na
   * cor do menu de onde se veio): tocar abre o cadastro de um item novo. rotuloAcao vira a dica e o texto do leitor de
   * tela (ex.: "Cadastrar fornecedor"). O .footer-action-icon próprio faz o layout-review.js manter o "+".
   */
  function botaoTitulo(titulo, rotuloAcao, acao, desenho = '<path d="M12 5v14M5 12h14"/>') {
    const b = el('button', 'btn compras-titulo-botao', titulo);
    b.type = 'button';
    b.title = rotuloAcao;
    b.setAttribute('aria-label', rotuloAcao);
    // desenho: o que vai no círculo (o "+" por padrão; ex.: o aviãozinho de enviar).
    b.insertAdjacentHTML('beforeend', '<svg class="footer-action-icon" viewBox="0 0 24 24" aria-hidden="true">' + desenho + '</svg>');
    b.onclick = acao;
    return b;
  }

  /**
   * Ponta direita do cabeçalho branco de uma lista: a quantidade dentro de um círculo (só informação: contorno e fundo
   * claro na cor do menu, sem foco nem clique; vira pílula com 2 ou 3 dígitos). Ao lado dela pode entrar uma bolinha
   * (ex.: o "‹ ›" de ocultar/mostrar colunas). descricao: texto para o leitor de tela (ex.: "7 fornecedores ativos").
   */
  /**
   * Explicação da lista DENTRO do quadro (Rodrigo, 26/11/2026): o texto que ficava solto acima da lista empurrava o quadro para baixo, e o
   * quadro tem de ficar paralelo ao cabeçalho (o mesmo espaço em cima e nas laterais). Agora o texto é a PRIMEIRA linha do quadro: círculo
   * com o ponto de exclamação, o texto e, na ponta direita, o botão redondo de fechar. Fechar tira a linha e põe um botão redondo com a
   * exclamação na linha do cabeçalho da lista, como o PRIMEIRO ícone do lado esquerdo, antes do botão Novo (Rodrigo, 26/11/2026);
   * tocar nele traz a linha de volta, em cima.
   * A escolha fica guardada neste aparelho por tela (chave: o nome que a tela passa), na preferência cicluz-info-oculta; sem
   * localStorage, a linha simplesmente começa aberta. Devolve a seção.
   */
  const INFO_OCULTA = 'cicluz-info-oculta';
  const EXCLAMACAO = '<circle cx="12" cy="12" r="9"/><path d="M12 7.5v5.5M12 16.5v.01"/>';
  function infoDaLista(sec, texto, chave) {
    if (!sec || !texto) return sec;
    const lidas = () => { try { const v = JSON.parse(localStorage.getItem(INFO_OCULTA) || '[]'); return Array.isArray(v) ? v : []; } catch (e) { return []; } };
    const guardar = (oculta) => { try { const v = new Set(lidas()); if (oculta) v.add(chave); else v.delete(chave); localStorage.setItem(INFO_OCULTA, JSON.stringify([...v])); } catch (e) { /* só preferência */ } };
    const linha = el('div', 'compras-info-linha'); linha.setAttribute('role', 'note');
    const icone = el('span', 'compras-info-icone'); icone.setAttribute('aria-hidden', 'true'); icone.innerHTML = svg(EXCLAMACAO);
    const fechar = el('button', 'shortcut-circle compras-redondo compras-info-fechar'); fechar.type = 'button';
    fechar.title = 'Ocultar explicação'; fechar.setAttribute('aria-label', 'Ocultar explicação'); fechar.innerHTML = svg('<path d="M6 6l12 12M18 6 6 18"/>');
    linha.append(icone, el('p', 'compras-info-texto', texto), fechar);
    const abrir = el('button', 'shortcut-circle compras-redondo compras-info-abrir'); abrir.type = 'button';
    abrir.title = 'Mostrar explicação'; abrir.setAttribute('aria-label', 'Mostrar explicação'); abrir.innerHTML = svg(EXCLAMACAO);
    const cab = sec.querySelector(':scope > .compras-secao-cab');
    // Lugar do botão: o início do lado esquerdo do cabeçalho (o h3, que agrupa o botão Novo), ou o próprio cabeçalho quando não há h3.
    const inicio = cab && (cab.querySelector(':scope > h3') || cab);
    // Só um dos dois existe na tela: a linha aberta ou o botão no cabeçalho (o outro sai da página).
    // Na seção em faixa (lista no padrão do cadastro), a linha abre dentro do cartão dos botões, acima deles (Rodrigo, 11/12/2026).
    const pintar = (oculta) => { if (oculta && inicio) { linha.remove(); inicio.prepend(abrir); } else { abrir.remove(); (sec.classList.contains('secao-faixa') && cab ? cab : sec).prepend(linha); } };
    fechar.onclick = () => { pintar(true); guardar(true); abrir.focus(); };
    abrir.onclick = () => { pintar(false); guardar(false); fechar.focus(); };
    pintar(lidas().includes(chave));
    return sec;
  }
  /**
   * Lista no padrão do Design System (a de VND - Clientes): o cartão claro sob o cabeçalho com os botões da lista (ou o título, quando não há
   * botão) e a quantidade no círculo da ponta; o que vem depois do cabeçalho da seção fica no quadro da lista. A tela chama U.topoDoCartao(view)
   * uma vez e põe esta seção primeiro no corpo (o cartão encosta no cabeçalho). botoes: U.botaoTitulo(...).
   */
  /**
   * Seção com o cartão claro grudado no topo (secao-faixa). Fonte única (13/12/2026): além da classe, a área que rola reserva em cima a altura
   * do cartão (scroll-padding-top), para que um botão levado até a vista (pelo teclado, por um aviso ou por um teste) não fique escondido
   * embaixo do cartão, onde o toque não chega. A reserva acompanha a altura do cartão (que muda com o aviso aberto ou fechado).
   */
  function secaoComFaixa(sec) {
    sec.classList.add('secao-faixa');
    if (sec.dataset.reservaFaixa || !window.ResizeObserver) return sec;
    sec.dataset.reservaFaixa = '1';
    const medir = () => {
      const cab = sec.querySelector(':scope > .compras-secao-cab'); if (!cab || !sec.isConnected) return;
      let rola = sec.parentElement; while (rola && !/(auto|scroll)/.test(getComputedStyle(rola).overflowY)) rola = rola.parentElement;
      if (!rola) return;
      const topo = (parseFloat(getComputedStyle(cab).top) || 0) + (parseFloat(getComputedStyle(rola).paddingTop) || 0);
      rola.style.scrollPaddingTop = Math.max(0, Math.round(topo + cab.offsetHeight + 12)) + 'px';
    };
    const obs = new ResizeObserver(medir);
    const ligar = () => { const cab = sec.querySelector(':scope > .compras-secao-cab'); if (cab) obs.observe(cab); obs.observe(sec); };
    // A seção costuma ser montada antes de entrar na tela: espera até 5 s por ela.
    const esperar = (n) => { if (sec.isConnected) ligar(); else if (n < 50) setTimeout(() => esperar(n + 1), 100); };
    esperar(0);
    return sec;
  }
  function faixaDaLista(sec, { botoes = [], quantidade, descricao } = {}) {
    secaoComFaixa(sec);
    const cab = sec.querySelector(':scope > .compras-secao-cab'); const h3 = cab.querySelector(':scope > h3');
    const conta = h3.querySelector(':scope > .compras-conta'); if (conta) conta.remove();
    if (botoes.length) h3.replaceChildren(...botoes);
    if (quantidade !== undefined) cab.append(pontaDaLista(quantidade, descricao || String(quantidade)));
    return sec;
  }
  function pontaDaLista(quantidade, descricao) {
    const g = el('span', 'compras-secao-ponta');
    const c = el('span', 'compras-contagem', String(quantidade));
    c.setAttribute('role', 'img');
    c.setAttribute('aria-label', descricao);
    c.title = descricao;
    g.append(c);
    return g;
  }

  /**
   * Cabeçalho das colunas de uma lista em grade (mesma classe de grade das linhas). Coluna com ocultavel: true ganha,
   * ao lado do título, a mesma setinha do fim das linhas; ali ela encolhe a coluna (fica só a setinha, para reabrir)
   * ou expande. lista: o elemento da lista, que recebe a classe oculta-<chave>; preferencia: chave do localStorage
   * onde a escolha fica guardada por aparelho (lista das colunas ocultas; não é dado do cadastro).
   * O cabeçalho devolvido traz em .botaoGeral a bolinha "‹ ›" que oculta ou mostra todas as colunas de uma vez (para a
   * ponta direita do cabeçalho da lista); ela acompanha as setinhas: todas abertas, todas ocultas ou misto.
   */
  function cabecalhoColunas(grade, colunas, { lista, preferencia } = {}) {
    const r = el('div', 'compras-linha em-colunas compras-linha-cabecalho ' + grade);
    r.append(el('span', 'compras-linha-icones'));
    let ocultas = [];
    try { const v = JSON.parse(localStorage.getItem(preferencia) || '[]'); if (Array.isArray(v)) ocultas = v; } catch (e) { /* sem preferência salva */ }
    const ocultaveis = lista ? colunas.filter((c) => c.ocultavel).map((c) => c.chave) : [];
    // Preferência antiga com coluna que não é mais ocultável (ex.: o nome) é ignorada.
    ocultas = ocultas.filter((c) => ocultaveis.includes(c));
    const pintores = [];
    const guardar = () => { try { localStorage.setItem(preferencia, JSON.stringify(ocultas)); } catch (err) { /* vale só nesta visita */ } };
    const geral = el('button', 'shortcut-circle compras-redondo compras-colunas-geral');
    geral.type = 'button';
    geral.innerHTML = svg('<path d="m9 5-6 7 6 7M15 5l6 7-6 7"/>');
    const pintarGeral = () => {
      const fechadas = ocultaveis.filter((c) => ocultas.includes(c)).length;
      const algumaAberta = fechadas < ocultaveis.length;
      // Com alguma coluna aberta (todas ou misto), o toque oculta todas; com todas ocultas, mostra todas.
      geral.setAttribute('aria-expanded', String(algumaAberta));
      geral.dataset.estado = fechadas === 0 ? 'abertas' : algumaAberta ? 'misto' : 'ocultas';
      const dica = algumaAberta ? 'Ocultar todas as colunas' : 'Mostrar todas as colunas';
      geral.title = dica;
      geral.setAttribute('aria-label', dica);
    };
    geral.onclick = () => {
      const algumaAberta = ocultaveis.some((c) => !ocultas.includes(c));
      ocultas = algumaAberta ? [...new Set([...ocultas, ...ocultaveis])] : ocultas.filter((c) => !ocultaveis.includes(c));
      guardar();
      pintores.forEach((p) => p());
      pintarGeral();
      if (lista) lista.scrollLeft = 0;
    };
    colunas.forEach(({ chave, rotulo, ocultavel }) => {
      const c = el('span', 'compras-celula c-' + chave);
      if (rotulo) c.append(el('span', 'compras-coluna-titulo', rotulo));
      if (ocultavel && lista) {
        // Mesmo desenho da seta das linhas (createFinancialActions), mas com classe própria: a seta das linhas fecha
        // todas as .account-action-toggle da lista ao abrir uma, e isso trocaria o estado das colunas.
        const b = el('button', 'compras-coluna-seta');
        b.type = 'button';
        b.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m9 5 7 7-7 7"/></svg>';
        const pintar = () => {
          const oculta = ocultas.includes(chave);
          lista.classList.toggle('oculta-' + chave, oculta);
          b.setAttribute('aria-expanded', String(!oculta));
          const dica = (oculta ? 'Mostrar' : 'Ocultar') + ' coluna ' + rotulo;
          b.title = dica;
          b.setAttribute('aria-label', dica);
        };
        b.onclick = (e) => {
          e.stopPropagation();
          ocultas = ocultas.includes(chave) ? ocultas.filter((x) => x !== chave) : [...ocultas, chave];
          guardar();
          pintar();
          pintarGeral();
        };
        pintores.push(pintar);
        pintar();
        c.append(b);
      }
      r.append(c);
    });
    pintarGeral();
    if (ocultaveis.length) r.botaoGeral = geral;
    return r;
  }

  /**
   * Busca da tela pela lupa do rodapé fixo (people-header-pilot.js), como na Ficha de Cargos: o campo fica numa
   * caixa .profiles-search que o rodapé adota, e um botão "Buscar" no cabeçalho (que o rodapé aciona pela lupa)
   * abre e fecha. Fechar limpa a busca. Criada uma vez por tela; devolve a caixa para entrar no corpo a cada desenho.
   */
  function buscaRodape(tela, rotulo, aoBuscar) {
    if (!tela.buscaRodape) {
      const caixa = el('div', 'profiles-search');
      caixa.hidden = true;
      const i = entrada('search', '', { placeholder: rotulo });
      i.setAttribute('aria-label', rotulo);
      caixa.append(i);
      const b = { caixa, i, aoBuscar };
      let espera = null;
      i.oninput = () => { clearTimeout(espera); espera = setTimeout(() => b.aoBuscar(i.value), 180); };
      const botaoBusca = atalho(tela, 'Buscar', 'M10.5 4a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13ZM16 16l5 5', () => {
        caixa.hidden = !caixa.hidden;
        if (caixa.hidden) { if (i.value) { i.value = ''; b.aoBuscar(''); } } else i.focus();
      });
      botaoBusca.classList.add('header-search-circle');
      tela.buscaRodape = b;
    }
    tela.buscaRodape.aoBuscar = aoBuscar;
    return tela.buscaRodape.caixa;
  }

  /** Tabela simples com rolagem horizontal própria. colunas: [[rotulo, (linha)=>Node|string, cls]] */
  function tabela(colunas, linhas, { aoClicar, vazioTexto = 'Nada para mostrar.', classeLinha } = {}) {
    const box = el('div', 'compras-tabela-box');
    if (!linhas.length) { box.append(vazio(vazioTexto)); return box; }
    const t = el('table', 'compras-tabela');
    const thead = el('thead');
    const tr = el('tr');
    colunas.forEach(([rotulo, , cls]) => { const th = el('th', cls || null, rotulo); th.scope = 'col'; tr.append(th); });
    thead.append(tr);
    const tbody = el('tbody');
    linhas.forEach((linha) => {
      const r = el('tr', classeLinha ? classeLinha(linha) : null);
      colunas.forEach(([, valor, cls]) => {
        const td = el('td', cls || null);
        const v = valor(linha);
        if (v instanceof Node) td.append(v); else td.textContent = v == null ? '' : v;
        r.append(td);
      });
      if (aoClicar) {
        r.tabIndex = 0;
        r.classList.add('clicavel');
        r.onclick = (e) => { if (!e.target.closest('button,input,select,a')) aoClicar(linha); };
        r.onkeydown = (e) => { if (e.key === 'Enter') aoClicar(linha); };
      }
      tbody.append(r);
    });
    t.append(thead, tbody);
    box.append(t);
    return box;
  }

  /**
   * Linha de lista no padrão das listas do S2 (moldura única, divisor fino).
   * acoes: { rotulo, lista, aoEditar, aoExcluir } põe à direita a setinha dos cadastros de grupos
   * (createFinancialActions, de financial-components.js): tocar na seta revela Editar e Excluir; tocar
   * na linha edita. Com acoes a linha não é um <button>, para não haver botão dentro de botão.
   * icones: [{ icone | html, cor, rotulo }] no lugar de icone, quando a linha tem um ou mais ícones com cor própria
   * (ex.: fornecedor de Produto em verde e de Serviço em vermelho); o rótulo vira a dica e o texto do leitor de tela.
   * colunas + grade: no lugar de titulo/detalhe/direita, a linha vira uma grade de colunas fixas, igual em todas as
   * linhas (as larguras ficam no CSS, na classe passada em grade). colunas = [{ chave, conteudo }], conteudo texto,
   * nó ou lista de nós; célula sem conteúdo fica vazia. Na tela estreita as células empilham sob o nome.
   * estado: texto pequeno à direita, antes da seta (ex.: "Ativo"), como nos cadastros de grupos.
   */
  /** Cor de uma origem do menu (mercadorias, despesas, retiradas…): a mesma fonte dos cartões do menu (groupConfig, de groups.js). */
  const corOrigem = (chave, padrao) => { try { return (typeof groupConfig !== 'undefined' && groupConfig[chave] && groupConfig[chave].color) || padrao; } catch (e) { return padrao; } };
  /**
   * Campo de percentual que mostra o "%" enquanto a pessoa digita (18/11/2026, Rodrigo): só números e uma vírgula, com o símbolo
   * sempre no fim e o cursor antes dele. Para ler o número, use lerPercentual(input).
   */
  function mascaraPercentual(input) {
    const pintar = () => {
      const limpo = String(input.value).replace(/[^\d,]/g, '').replace(/,(?=.*,)/g, '');
      input.value = limpo ? limpo + '%' : '';
      if (limpo && document.activeElement === input) { try { input.setSelectionRange(limpo.length, limpo.length); } catch (e) { /* campo sem seleção */ } }
    };
    input.addEventListener('input', pintar); pintar();
    return input;
  }
  const lerPercentual = (input) => String(input.value).replace('%', '').trim();
  /** Caixa de marcar com rótulo (e dica opcional). O input fica em .input. */
  function interruptor(rotulo, marcado, dica) {
    const l = el('label', 'compras-interruptor');
    const c = entrada('checkbox');
    c.checked = Boolean(marcado);
    l.append(c, el('span', null, rotulo));
    if (dica) l.append(el('small', 'profiles-note', dica));
    l.input = c;
    return l;
  }
  /**
   * Janela de escolha (peça única: vínculos do fornecedor e objeto do contrato): busca, lista de caixas de marcar (com níveis) e
   * Confirmar. itens: [{ id, rotulo, busca, nivel, travado, dica }]. marcados: Set de ids. aoConfirmar(Set).
   */
  function seletorDeItens({ titulo, rotuloBusca, itens, marcados, aoConfirmar, limite = 80, cor, corTexto }) {
    const escolha = new Set(marcados);
    dialogo({
      titulo, ...(cor ? { cor, corTexto } : {}), rotuloSalvar: 'Confirmar',
      montar: (fm) => {
        const campoBusca = entrada('text', '', { placeholder: rotuloBusca, maxLength: 80, autocomplete: 'off' });
        campoBusca.setAttribute('aria-label', rotuloBusca);
        campoBusca.addEventListener('keydown', (e) => { if (e.key === 'Enter') e.preventDefault(); });
        const resumo = el('p', 'profiles-note');
        resumo.setAttribute('role', 'status');
        const lista = el('div', 'compras-vinculos-lista');
        const contar = (achados) => {
          resumo.textContent = (escolha.size === 1 ? '1 marcado' : escolha.size + ' marcados') + '.' + (achados > limite ? ' Mostrando ' + limite + ' de ' + achados + ': use a busca.' : '');
        };
        const desenhar = () => {
          const termo = dobrar(campoBusca.value.trim());
          const achados = itens.filter((i) => !termo || dobrar(i.busca || i.rotulo).includes(termo));
          lista.replaceChildren(...achados.slice(0, limite).map((i) => {
            const l = interruptor(i.rotulo, Boolean(i.travado) || escolha.has(i.id), i.dica || '');
            if (i.nivel) l.classList.add('compras-vinculo-nivel');
            l.input.disabled = Boolean(i.travado);
            l.input.onchange = () => { if (l.input.checked) escolha.add(i.id); else escolha.delete(i.id); contar(achados.length); };
            return l;
          }));
          if (!achados.length) lista.append(el('p', 'profiles-note', termo ? 'Nada encontrado.' : 'Nada cadastrado.'));
          contar(achados.length);
        };
        campoBusca.addEventListener('input', desenhar);
        const box = el('div', 'compras-campo compras-largo');
        box.append(campoBusca, resumo, lista);
        fm.append(box);
        desenhar();
      },
      salvar: () => { aoConfirmar(escolha); },
    });
  }
  /**
   * Um toque faz uma coisa; dois toques seguidos, outra (18/11/2026, Rodrigo: na lista, um toque mostra os dados e dois toques abrem
   * o cadastro para editar). O toque único espera um instante pelo segundo, para não abrir uma janela e logo outra por cima.
   * Serve para mouse e para o dedo (não depende do evento de duplo clique do navegador).
   */
  function umOuDoisToques(um, dois, espera = 300) {
    let t = null;
    return () => { if (t) { clearTimeout(t); t = null; dois(); return; } t = setTimeout(() => { t = null; um(); }, espera); };
  }
  function linhaLista({ icone, icones, titulo, detalhe, colunas, grade, estado, direita, aoClicar, acoes }) {
    const r = el(aoClicar && !acoes ? 'button' : 'div', 'compras-linha');
    if (aoClicar && !acoes) { r.type = 'button'; r.onclick = aoClicar; }
    if (icone) { const i = el('span', 'compras-linha-icone'); i.innerHTML = svg(ICONES[icone] || icone); r.append(i); }
    if (icones && icones.length) {
      const grupo = el('span', 'compras-linha-icones');
      icones.forEach((x) => {
        const i = el('span', 'compras-linha-icone');
        // html: desenho pronto (ex.: o símbolo da origem, moneyMark); senão, um ícone do Compras pelo nome.
        i.innerHTML = x.html || svg(ICONES[x.icone] || x.icone);
        if (x.cor) i.style.setProperty('--menu-accent', x.cor);
        if (x.rotulo) { i.title = x.rotulo; i.setAttribute('role', 'img'); i.setAttribute('aria-label', x.rotulo); }
        grupo.append(i);
      });
      r.append(grupo);
    }
    if (colunas) {
      r.classList.add('em-colunas', grade);
      colunas.forEach(({ chave, conteudo }) => {
        const c = el('span', 'compras-celula c-' + chave);
        const itens = [].concat(conteudo == null ? [] : conteudo).filter((x) => x !== '' && x != null);
        // Nome em texto vai numa caixinha própria (c-nome-texto, até 2 linhas): a célula centraliza o nome na altura da linha, como o ícone e a situação.
        if (chave === 'nome' && itens.length && itens.every((x) => typeof x === 'string')) c.append(el('span', 'c-nome-texto', itens.join(' ')));
        else c.append(...itens);
        r.append(c);
      });
    } else {
      const meio = el('span', 'compras-linha-texto');
      meio.append(el('b', null, titulo));
      if (detalhe) meio.append(el('small', null, detalhe));
      r.append(meio);
      if (direita) { const d = el('span', 'compras-linha-direita'); d.append(...[].concat(direita)); r.append(d); }
    }
    if (estado) r.append(el('span', 'account-list-state', estado));
    if (acoes) {
      // account-list-row: é a classe que o fechamento "tocar fora" do componente procura.
      r.classList.add('com-acoes', 'account-list-row');
      r.tabIndex = 0;
      const { arrow, actions } = createFinancialActions({ label: acoes.rotulo, container: acoes.lista, onEdit: acoes.aoEditar, onDelete: acoes.aoExcluir });
      r.append(arrow, actions);
      r.onclick = (e) => {
        if (e.target.closest('button')) return;
        if (!actions.hidden) { actions.hidden = true; arrow.setAttribute('aria-expanded', 'false'); return; }
        acoes.aoEditar();
      };
      r.onkeydown = (e) => { if (e.target === r && e.key === 'Enter') { e.preventDefault(); acoes.aoEditar(); } };
    }
    return r;
  }

  /** Bolinhas de ranking (verde = mais vende, amarela = mais compramos, azul = mais lucro). */
  function bolinhasDe(produtoId, b) {
    const box = el('span', 'compras-bolinhas');
    [['vende', 'Mais vende'], ['compra', 'Mais compramos'], ['lucro', 'Mais lucro']].forEach(([k, t]) => {
      if (b[k].has(produtoId)) { const s = el('span', 'compras-bolinha b-' + k); s.title = t; s.setAttribute('aria-label', t); box.append(s); }
    });
    return box;
  }
  function legendaBolinhas() {
    const box = el('span', 'compras-legenda');
    [['vende', 'Mais vende'], ['compra', 'Mais compramos'], ['lucro', 'Mais lucro']].forEach(([k, t]) => {
      const i = el('span', 'compras-legenda-item');
      i.append(el('span', 'compras-bolinha b-' + k), document.createTextNode(t));
      box.append(i);
    });
    box.title = 'Top 20% dos últimos 3 meses';
    return box;
  }

  /* ---------- Diálogos ---------- */

  /**
   * Diálogo modal no padrão do S2. montar(form) devolve o contexto; salvar(ctx) devolve
   * mensagem de erro (string) ou nada para fechar. Sem `salvar`, mostra só "Fechar".
   */
  /**
   * Padrão único de moldura (18/11/2026, Rodrigo): em toda janela, campo que ficaria solto direto no formulário entra num
   * quadro com nome. Junta cada sequência de campos soltos (e o que estiver entre eles: notas, avisos) num fieldset; o que
   * já está num quadro, numa etapa ou na barra de etapas não é tocado. O nome vem da opção "quadro" ou do título da janela
   * sem o verbo ("Editar unidade" → "Unidade"). Janela só de texto (confirmação, aviso) fica como está.
   */
  const CAMPO_SOLTO = 'label.compras-campo, .compras-campo, .account-status, label.compras-interruptor, .compras-interruptor, .compras-cartoes';
  const FORA_DO_QUADRO = 'fieldset, .stepper-wrap, .compras-etapa, .compras-etapas-nav, .compras-dialog-acoes, .profiles-error';
  function nomeDoQuadro(titulo) {
    const resto = String(titulo || '').replace(/^Prévia\s*[—-]\s*/i, '').replace(/^(Novo|Nova|Editar|Cadastro|Cadastrar|Registrar|Alterar|Lançar|Adicionar|Incluir)\s+/i, '').trim();
    return resto ? resto.charAt(0).toLocaleUpperCase('pt-BR') + resto.slice(1) : 'Dados';
  }
  function enquadrarSoltos(form, nome) {
    const grupos = []; let atual = [];
    [...form.children].forEach((n) => { if (n.matches(FORA_DO_QUADRO)) { grupos.push(atual); atual = []; } else atual.push(n); });
    grupos.push(atual);
    grupos.forEach((nos) => {
      const a = nos.findIndex((n) => n.matches(CAMPO_SOLTO)); if (a < 0) return;
      let b = nos.length - 1; while (!nos[b].matches(CAMPO_SOLTO)) b -= 1;
      const quadro = el('fieldset', 'compras-fieldset compras-quadro-auto compras-largo');
      quadro.append(el('legend', null, nome));
      nos[a].before(quadro);
      quadro.append(...nos.slice(a, b + 1));
    });
  }
  let ultimoToque = null; let ultimoToqueEm = 0;
  document.addEventListener('pointerdown', (e) => { ultimoToque = e.target; ultimoToqueEm = Date.now(); }, true);
  function origemDaFolha() {
    const a = document.activeElement;
    if (emFolha(a)) return a;
    return ultimoToque && ultimoToque.isConnected && Date.now() - ultimoToqueEm < 1500 && emFolha(ultimoToque) ? ultimoToque : null;
  }
  function dialogo({ titulo, subtitulo, montar, salvar, rotuloSalvar = 'Salvar', largo = false, aoFechar, cor = COR, corTexto = COR_TEXTO, classe = '', quadro, padrao = false }) {
    // Aberta a partir do cadastro piloto (Rodrigo, 10/12/2026: "estoura igual os outros"), a janela vira a FOLHA que sobe de baixo, dentro da
    // janela de onde veio: cabeçalho com X (= Cancelar/Fechar), o nome e o check (= Salvar). Fora do piloto, nada muda.
    const origem = origemDaFolha();
    // Só vira folha dentro de janela ABERTA: quem fecha a janela e abre outra em seguida (ex.: Pedido urgente com os pendentes) abre a nova solta.
    const casa = origem && origem.closest('dialog[open]');
    const comoFolha = Boolean(casa);
    const d = comoFolha ? el('div', 'compras-folha compras-dialogo-folha' + (classe ? ' ' + classe : '')) : el('dialog', 'location-dialog profiles-dialog compras-dialog' + (largo ? ' largo' : '') + (classe ? ' ' + classe : ''));
    d.style.setProperty('--menu-accent', cor);
    d.style.setProperty('--dialog-accent', cor);
    d.style.setProperty('--panel-text', corTexto);
    const caixa = comoFolha ? el('div', 'compras-folha-caixa') : d;
    if (comoFolha) {
      caixa.setAttribute('role', 'dialog'); caixa.setAttribute('aria-modal', 'true'); caixa.setAttribute('aria-label', titulo);
      d.close = () => { if (d.isConnected) d.dispatchEvent(new Event('close')); };
      d.addEventListener('pointerdown', (e) => { if (e.target === d) { e.preventDefault(); d.close(); } });
      d.addEventListener('keydown', (e) => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); d.close(); } });
      d.append(caixa);
    } else {
      const h = el('h2', null, titulo);
      d.append(h);
      // Padrão das telas de edição: o título sempre vem com o caminho de navegação logo abaixo (como no Cadastro da conta).
      const caminho = subtitulo || (document.getElementById('crumb') || {}).textContent || '';
      if (caminho) d.append(el('p', 'compras-dialog-sub', typeof rotuloMenu === 'function' ? rotuloMenu(caminho) : caminho));
    }
    const form = el('form', 'account-editor compras-form');
    const erro = el('p', 'profiles-error');
    erro.setAttribute('role', 'alert');
    const ctx = montar(form, d) || {};
    iconarLinhas(form);
    enquadrarSoltos(form, quadro || nomeDoQuadro(titulo));
    // padrao: a janela no padrão do Design System (cadastro do cliente): nome dentro do quadro e o cabeçalho de ponta a ponta.
    // Quem muda um valor por código chama ctx.pintarRotulos() (a própria janela já repinta ao digitar/escolher).
    if (padrao && !comoFolha) { const pintar = rotuloNoCampo(form); if (ctx && typeof ctx === 'object') ctx.pintarRotulos = pintar; topoDoCartao(form); }
    const acoes = el('div', 'actions compras-dialog-acoes');
    // Design System (Rodrigo, 19/11/2026 — supera, para as janelas simples, a decisão de 04/11 de esconder a linha): toda janela mostra
    // Cancelar · Salvar por extenso, à direita, fora do quadro (Fechar quando não há o que salvar). O ✓ e o ✕ da barra de baixo continuam
    // funcionando (a barra procura um botão "Salvar…"). Só a janela que já tem a sua própria navegação por etapas
    // (.compras-etapas-nav: Voltar · Avançar · Salvar) mantém esta linha fora da vista, para não haver dois botões de salvar.
    const temEtapas = Boolean(form.querySelector('.compras-etapas-nav'));
    if (temEtapas) acoes.classList.add('compras-dialog-acoes-rodape');
    acoes.append(botao(salvar ? 'Cancelar' : 'Fechar', () => d.close(), 'btn ghost'));
    if (salvar) {
      const s = el('button', 'btn', temEtapas ? (/^Salvar(\s|$)/i.test(rotuloSalvar) ? rotuloSalvar : 'Salvar · ' + rotuloSalvar) : 'Salvar');
      s.type = 'submit'; if (!temEtapas && !/^Salvar(\s|$)/i.test(rotuloSalvar)) s.title = rotuloSalvar;
      acoes.append(s);
    }
    if (comoFolha) { acoes.hidden = true; caixa.append(cabecalhoFolha(titulo, { aoFechar: () => d.close(), aoConfirmar: () => form.requestSubmit() })); }
    form.append(erro, acoes);
    // salvar pode devolver uma promessa (ex.: guardar um áudio antes de gravar o cadastro);
    // enquanto ela não termina, um segundo toque no ✓ não salva de novo.
    let salvando = false;
    form.onsubmit = async (e) => {
      e.preventDefault();
      if (!salvar) return d.close();
      if (salvando) return;
      salvando = true;
      let msg;
      // Se salvar responde depois (servidor), mostra "Salvando…" e trava o botão até a resposta. Salvar na hora: nada muda.
      const enviar = form.querySelector('button[type=submit]');
      const espera = setTimeout(() => { erro.textContent = 'Salvando…'; if (enviar) enviar.disabled = true; form.setAttribute('aria-busy', 'true'); }, 0);
      try { msg = await salvar(ctx); } catch (err) { console.warn(err); msg = 'Não foi possível salvar. Tente de novo.'; } finally {
        salvando = false;
        clearTimeout(espera);
        if (erro.textContent === 'Salvando…') erro.textContent = '';
        if (enviar) enviar.disabled = false;
        form.removeAttribute('aria-busy');
      }
      if (msg) { erro.textContent = msg; sinalizarObrigatorios(form); return; }
      d.close();
    };
    caixa.append(form);
    (comoFolha ? casa : document.body).append(d);
    d.addEventListener('close', () => { d.remove(); if (aoFechar) aoFechar(); });
    if (!comoFolha) d.showModal();
    const foco = form.querySelector('input:not([type=checkbox]):not([readonly]),select,textarea');
    if (foco) focarNaFolha(foco);
    // O rodapé é montado pelo shell logo depois de abrir: o ✓ ganha o nome da ação como dica.
    if (salvar) setTimeout(() => { const ok = d.querySelector('.people-save-control'); if (ok) { ok.title = rotuloSalvar; ok.setAttribute('aria-label', rotuloSalvar); } }, 120);
    return d;
  }

  /**
   * Sinaliza os campos obrigatórios vazios (pedido do Rodrigo, 17/11/2026): quando Avançar ou Salvar não passa, cada
   * campo obrigatório vazio que está à vista dentro de "raiz" ganha o contorno na cor do menu e, embaixo, uma linha com
   * o ícone de exclamação ("Preencha este campo." / "Selecione uma opção."). Todos de uma vez; a tela rola até o
   * primeiro; o aviso de cada campo some quando ele é preenchido. O nome do campo não muda de cor: só a moldura. Obrigatório é o campo cujo
   * rótulo termina em " *". Devolve quantos campos foram sinalizados.
   */
  const ICONE_AVISO = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 7.5v5.5M12 16.5v.01"/></svg>';
  function limparSinal(campo) {
    campo.classList.remove('campo-pendente');
    campo.querySelectorAll(':scope > .campo-aviso').forEach((a) => a.remove());
  }
  /** Aviso de um campo (peça única: o mesmo do "Preencha este campo."): texto vazio tira o aviso. Ex.: aniversário só com o dia. */
  function avisoNoCampo(campo, texto) {
    limparSinal(campo);
    if (!texto) return null;
    const aviso = el('small', 'campo-aviso'); aviso.setAttribute('role', 'alert'); aviso.innerHTML = ICONE_AVISO; aviso.append(el('span', null, texto));
    campo.classList.add('campo-pendente'); campo.append(aviso);
    return aviso;
  }
  function sinalizarObrigatorios(raiz) {
    if (!raiz) return 0;
    raiz.querySelectorAll('.campo-pendente').forEach(limparSinal);
    const pendentes = [];
    raiz.querySelectorAll('.compras-campo').forEach((campo) => {
      const rotulo = campo.querySelector(':scope > .compras-rotulo');
      if (!rotulo || !rotulo.textContent.trim().endsWith('*') || campo.offsetParent === null) return;
      const entradas = [...campo.querySelectorAll('input:not([type=hidden]):not([type=checkbox]):not([type=radio]):not([type=file]), select, textarea')];
      if (!entradas.length || entradas.some((i) => String(i.value || '').trim())) return;
      const alvo = entradas.find((i) => i.offsetParent !== null) || entradas[0];
      avisoNoCampo(campo, alvo.tagName === 'SELECT' ? 'Selecione uma opção.' : 'Preencha este campo.');
      const aoMexer = () => { if (entradas.some((i) => String(i.value || '').trim())) { limparSinal(campo); entradas.forEach((i) => { i.removeEventListener('input', aoMexer); i.removeEventListener('change', aoMexer); }); } };
      entradas.forEach((i) => { i.addEventListener('input', aoMexer); i.addEventListener('change', aoMexer); });
      pendentes.push(alvo);
    });
    // Só rola até o primeiro: com o cursor dentro, o campo mostraria a moldura de foco (cinza) em vez da cor do aviso.
    if (pendentes[0]) pendentes[0].scrollIntoView({ block: 'center' });
    // Campo preenchido sem digitação (busca do CNPJ ou do CEP) não dispara evento: enquanto houver aviso à vista, confere
    // a cada meio segundo e tira o aviso do que já foi preenchido; para sozinho quando não sobra nenhum.
    clearInterval(raiz.vigiaObrigatorios);
    raiz.vigiaObrigatorios = setInterval(() => {
      const comAviso = [...raiz.querySelectorAll('.campo-pendente')];
      if (!raiz.isConnected || !comAviso.length) { clearInterval(raiz.vigiaObrigatorios); return; }
      comAviso.forEach((campo) => { if ([...campo.querySelectorAll('input:not([type=hidden]), select, textarea')].some((i) => String(i.value || '').trim())) limparSinal(campo); });
    }, 500);
    return pendentes.length;
  }

  /**
   * Troca de etapa sempre recomeça do alto (pedido do Rodrigo, 17/11/2026): leva a barra de etapas para o topo da área
   * que rola, para a etapa seguinte começar logo abaixo do cabeçalho. Não faz nada enquanto o formulário está sendo montado.
   */
  function subirAoTopo(no, form) {
    if (no && (!form || form.isConnected) && no.isConnected) no.scrollIntoView({ block: 'start' });
  }
  /**
   * Lê o que está preenchido e à vista numa etapa, para a Revisão: devolve [[rótulo, valor]…] na ordem da tela. Entende os
   * campos (.compras-campo), o quadro com interruptor (Situação, "Tem contrato?"…) e os cartões de escolha. Campo escondido
   * (display none, hidden ou quadro desligado) e campo vazio ficam de fora. A etapa pode estar oculta na hora da leitura.
   */
  function linhasDaEtapa(etapa) {
    const oculto = (no) => {
      for (let x = no; x && x !== etapa; x = x.parentElement) {
        if (x.hidden || (x.style && x.style.display === 'none')) return true;
        if (x.parentElement && x.parentElement.classList.contains('compras-so-pergunta') && x.tagName !== 'LEGEND' && !x.classList.contains('compras-situacao-quadro')) return true;
      }
      return false;
    };
    const limpo = (t) => { const s = String(t || '').trim(); return s.endsWith(' *') ? s.slice(0, -2) : s; };
    const linhas = [];
    etapa.querySelectorAll('.compras-cartoes, .account-status, .compras-campo, label.compras-interruptor').forEach((no) => {
      if (oculto(no)) return;
      if (no.classList.contains('compras-cartoes')) {
        const caixa = no.closest('.account-status');
        const rotulo = limpo(no.getAttribute('aria-label') || (caixa && caixa.querySelector(':scope > span') || {}).textContent);
        const marcados = [...no.querySelectorAll('[aria-pressed="true"], [aria-checked="true"]')].map((b) => (b.querySelector('strong') || b).textContent.trim());
        if (rotulo && marcados.length) linhas.push([rotulo, marcados.join(', ')]);
        return;
      }
      if (no.classList.contains('account-status')) {
        const chave = no.querySelector(':scope > .account-status-row > .account-status-switch, :scope .account-status-switch');
        if (!chave || no.querySelector('.compras-cartoes')) return;
        const texto = [...chave.parentElement.children].find((x) => x !== chave);
        linhas.push([limpo((no.querySelector(':scope > span') || {}).textContent), texto ? texto.textContent.trim() : chave.getAttribute('aria-checked') === 'true' ? 'Sim' : 'Não']);
        return;
      }
      if (no.parentElement.closest('.compras-campo')) return; // campo dentro de campo: já lido pelo de fora
      const entrada1 = no.querySelector('input:not([type=hidden]):not([type=file]), select, textarea');
      if (!entrada1) return;
      const rotulo = limpo((no.querySelector('.compras-rotulo') || no.querySelector('span') || {}).textContent);
      let valor;
      if (entrada1.type === 'checkbox') valor = entrada1.checked ? 'Sim' : '';
      else if (entrada1.tagName === 'SELECT') valor = entrada1.selectedOptions[0] && entrada1.value !== '' ? entrada1.selectedOptions[0].textContent : '';
      else valor = entrada1.value.trim();
      if (rotulo && valor) linhas.push([rotulo, valor]);
    });
    return linhas;
  }
  /**
   * Monta a Revisão de um cadastro em etapas (padrão único): um quadro por etapa, com os dados no quadro branco e o "Editar"
   * do bloco embaixo, FORA do quadro. etapas: nós das etapas; nomes: títulos; ir(k): leva à etapa k. Devolve os blocos (quadro + Editar).
   */
  /**
   * Lista de dados da Revisão (peça única, Rodrigo 11/12/2026): cada dado é uma linha no padrão do campo preenchido do formulário: o ícone do
   * campo, o nome pequeno em cima e a informação embaixo, com a divisória das outras linhas. linhas: [[nome, valor], ...]. Devolve o <dl>.
   */
  /**
   * Topo do cartão de etapas (Rodrigo, 11/12/2026; PILOTO no cadastro de cliente): no cabeçalho da janela, um círculo de Voltar à esquerda e um de
   * Mais atalhos (3 pontos) à direita. Não são caminhos novos: cada um aciona o botão de mesmo nome da barra de baixo. O cabeçalho é montado pela
   * casca da tela (people-header-pilot.js) depois que a janela abre, por isso espera ele aparecer.
   */
  // Topo no padrão do cadastro de cliente (Rodrigo, 11/12/2026): serve à janela de cadastro e à tela de lista; recebe qualquer elemento de dentro dela.
  /** Verdadeiro quando o texto branco lê melhor que o cinza do cabeçalho sobre a cor #rrggbb (contraste WCAG). */
  function corEscura(hex) {
    const m = /^#?([0-9a-f]{6})$/i.exec(String(hex).trim()); if (!m) return false;
    const lin = (c) => { c /= 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };
    const n = parseInt(m[1], 16); const L = 0.2126 * lin(n >> 16) + 0.7152 * lin((n >> 8) & 255) + 0.0722 * lin(n & 255);
    return 1.05 / (L + 0.05) > (L + 0.05) / (0.118 + 0.05); // 0,118: luminância do cinza do nome no cabeçalho (rgb 96 96 102)
  }
  /** Tira o cabeçalho do padrão de uma janela compartilhada (#sector-view), para a próxima tela que a usar voltar ao cabeçalho dela. */
  function desfazerTopoDoCartao(janela) {
    const cab = janela && janela.querySelector(':scope > .panel > .head');
    if (!cab) return;
    cab.classList.remove('cabecalho-cartao', 'cabecalho-cartao-cor-escura');
    janela.classList.remove('padrao-piloto'); // a próxima tela da janela compartilhada liga o padrão de novo pelo topoDoCartao (ou o menu, pelo openSection)
  }
  function topoDoCartao(form) {
    let tentativas = 0;
    const montar = () => {
      const janela = form.closest('dialog, .view'); const cab = janela && janela.querySelector(':scope > .panel > .head');
      if (!cab) { if (++tentativas < 60) requestAnimationFrame(montar); return; }
      // Padrão de referência (Rodrigo, 13/12/2026: Cadastros Geral, VND - Clientes e Novo cliente viram a referência definitiva): toda janela
      // que usa este topo entra no escopo .padrao-piloto de compras.css (letra, quadro, linhas, cartão de botões). Fonte única: nenhuma tela liga à mão.
      // A janela "linha por linha" (.transferencia-tela: Caixa, Feriados, Horários, Perfis…) é o outro padrão documentado e fica como está até o
      // Rodrigo decidir se ela também passa ao desenho do Novo cliente (pendência do relatório de 13/12/2026).
      if (!janela.classList.contains('transferencia-tela')) janela.classList.add('padrao-piloto');
      if (cab.classList.contains('cabecalho-cartao')) return;
      cab.classList.add('cabecalho-cartao');
      // Letra do cabeçalho pelo contraste com a cor da tela (WCAG): escura no amarelo, verde e vermelho; branca no roxo e no azul.
      if (corEscura(getComputedStyle(janela).getPropertyValue('--menu-accent'))) cab.classList.add('cabecalho-cartao-cor-escura');
      // Sem botões no cabeçalho (Rodrigo, 12/12/2026): o ícone da origem e o nome ficam à esquerda, a 12 da borda. Voltar fica só na barra de baixo;
      // o encolher deu lugar ao Fixo / Solto do cartão das etapas.
    };
    montar();
  }
  function listaDaRevisao(linhas, vazio = 'Sem dados preenchidos nesta etapa') {
    const dl = el('dl', 'profiles-info compras-revisao-lista');
    const itens = linhas.length ? linhas : [[vazio, '—']];
    itens.forEach(([r, v]) => { const item = el('div', 'compras-revisao-item'); item.append(novoIconeDoCampo(r), el('dt', null, r), el('dd', null, v == null || v === '' ? '—' : String(v))); dl.append(item); });
    return dl;
  }
  function revisaoDasEtapas(etapas, nomes, ir) {
    return etapas.map((etapa, k) => {
      const quadro = el('fieldset', 'compras-fieldset compras-revisao');
      quadro.append(el('legend', null, (k + 1) + ' · ' + nomes[k]), listaDaRevisao(linhasDaEtapa(etapa)));
      return quadroComEditar(quadro, nomes[k], () => ir(k));
    });
  }
  /** Botão retangular "Editar" de um bloco da Revisão (o botão padrão do sistema): leva à etapa do bloco. Use quadroComEditar para pô-lo no lugar. */
  function botaoEditarBloco(titulo, acao) {
    // Botão de dentro do quadro (acao-do-quadro, 29/11/2026, Rodrigo): cinza; ao passar o mouse, na cor do cabeçalho.
    // Do tamanho do Salvar e do Cancelar, à direita do bloco (Zé, 21/12/2026): o texto no span.acao-texto, como nos botões do rodapé.
    const b = el('button', 'btn acao-com-circulo acao-do-quadro compras-revisao-editar'); b.append(el('span', 'acao-texto', 'Editar'));
    b.type = 'button'; b.setAttribute('aria-label', 'Editar ' + titulo);
    b.insertAdjacentHTML('beforeend', '<svg class="footer-action-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20h4L19 9l-4-4L4 16zM13 7l4 4"/></svg>'); // o lápis já vem aqui
    b.onclick = acao;
    return b;
  }

  /** O quadro da Revisão com o "Editar" embaixo, à direita, do tamanho do Salvar e do Cancelar (Zé, 21/12/2026; antes, encostado à esquerda: Rodrigo, 28/11/2026). */
  /**
   * ASSOCIAÇÕES (Rodrigo, 28/11/2026): bloco à parte, com o título "Associações" e o quadro de borda cinza padrão, para as linhas que ligam o cadastro a
   * outro (Grupo de Despesa, Grupo de Contas). Cada linha no MESMO estilo da lista do cadastro ("DES - Grupos de Despesas"): o selo quadrado cheio com a
   * sigla (.sigla-text) e o nome do cadastro; a linha inteira no tom forte claro da cor da origem.
   * linhas: { no, cor, sigla, nome, obrigatorio }. Devolve { titulo, quadro } para a tela pôr embaixo do quadro principal.
   */
  /** Selo de um cadastro (Rodrigo, 29/11/2026): o MESMO desenho do cadastro no menu (iconeLinha, em index.html) — ex.: a maquininha de
   *  "VND - Tipos de Operadoras Cartões", a bandeira de "VND - Tipos de Bandeiras Cartões"; cadastro que no menu usa a sigla fica com a sigla. */
  function seloDoCadastro(selo, nome, sigla) {
    let desenho = null;
    try { if (typeof iconeLinha !== 'undefined') for (const m of Object.values(iconeLinha)) if (typeof m[nome] === 'function') { desenho = m[nome]; break; } } catch (e) { desenho = null; }
    if (desenho) selo.innerHTML = svg(desenho()); else selo.replaceChildren(el('span', 'sigla-text', sigla || ''));
  }
  function blocoAssociacoes(...linhas) {
    const titulo = el('h4', 'transferencia-secao-titulo compras-associacoes-titulo', 'Associações');
    const quadro = el('div', 'transferencia-quadro compras-associacoes');
    linhas.forEach(({ no, cor, sigla, nome, obrigatorio }) => {
      no.classList.add('compras-associacao'); no.style.setProperty('--assoc-cor', cor);
      const rotulo = no.querySelector(':scope > .transferencia-linha-rotulo'); if (rotulo && nome) rotulo.textContent = nome + (obrigatorio ? ' *' : '');
      let selo = no.querySelector(':scope > .compras-campo-icone'); if (!selo) { selo = el('span', 'compras-campo-icone'); selo.setAttribute('aria-hidden', 'true'); no.insertBefore(selo, rotulo); }
      seloDoCadastro(selo, nome, sigla);
      quadro.append(no);
    });
    return { titulo, quadro };
  }
  // O Editar fica DENTRO do quadro, na última linha (29/11/2026, Rodrigo — supera o botão embaixo do quadro, no cinza).
  function quadroComEditar(quadro, titulo, acao) {
    const bloco = el('div', 'compras-revisao-bloco compras-largo');
    const rodape = el('div', 'compras-form-rodape compras-revisao-rodape compras-acoes-do-bloco'); rodape.append(botaoEditarBloco(titulo, acao));
    quadro.append(rodape); bloco.append(quadro);
    return bloco;
  }

  /** Confirmação local (sem janela nativa), como pede o padrão do S2. */
  function confirmar(titulo, texto, rotulo, acao, { cor = COR, corTexto = COR_TEXTO, classe = '' } = {}) {
    dialogo({
      titulo, cor, corTexto, classe,
      montar: (form) => { form.append(el('p', null, texto)); },
      // A ação pode responder depois (gravar no servidor): a janela espera, e o erro aparece nela.
      salvar: async () => { const r = await acao(); return typeof r === 'string' ? r : undefined; },
      rotuloSalvar: rotulo,
    });
  }

  /** Mensagem curta de retorno (equivalente ao snackbar do S1). */
  function avisar(texto) {
    let a = document.getElementById('compras-aviso');
    if (!a) {
      a = el('div', 'compras-aviso');
      a.id = 'compras-aviso';
      a.setAttribute('role', 'status');
      document.body.append(a);
    }
    a.textContent = texto;
    a.classList.add('show');
    clearTimeout(a._t);
    a._t = setTimeout(() => a.classList.remove('show'), 3500);
  }

  /**
   * Quadro "Situação do(a) <coisa>" (regra do Rodrigo, 15/11/2026): o ativo/inativo de todo cadastro é este quadro
   * com interruptor e o texto Ativo/Inativo ao lado, na cor do menu de origem. É o mesmo interruptor dos cadastros
   * financeiros (.account-status / .account-status-switch de Grupos, Bandeiras e Contas), não uma caixa de marcar.
   * Devolve o quadro; quadro.ativo lê (e escreve) o estado. feminino troca o texto para Ativa/Inativa.
   */
  function quadroSituacao(titulo, ativo, { dica = '', feminino = false, aoMudar, textos } = {}) {
    const quadro = el('div', 'account-status compras-situacao-quadro');
    const linha = el('div', 'account-status-row');
    const chave = el('button', 'account-status-switch');
    chave.type = 'button';
    chave.setAttribute('role', 'switch');
    chave.setAttribute('aria-label', titulo);
    chave.append(el('span'));
    const texto = el('span', 'account-status-text');
    let ligado = Boolean(ativo);
    const pintar = () => {
      chave.setAttribute('aria-checked', String(ligado));
      // textos: [ligado, desligado] para perguntas de sim ou não (ex.: "Tem contrato?" → Sim / Não).
      texto.textContent = textos ? textos[ligado ? 0 : 1] : ligado ? (feminino ? 'Ativa' : 'Ativo') : (feminino ? 'Inativa' : 'Inativo');
    };
    chave.onclick = () => { ligado = !ligado; pintar(); if (aoMudar) aoMudar(ligado); };
    pintar();
    linha.append(chave, texto);
    // O ícone da linha já nasce no título (a linha pode entrar no quadro depois que a tela passou iconarLinhas).
    const nome = el('span', null, titulo); nome.prepend(novoIconeDoCampo(titulo));
    quadro.append(nome, linha);
    if (dica) quadro.append(el('small', 'profiles-note', dica));
    Object.defineProperty(quadro, 'ativo', { get: () => ligado, set: (v) => { ligado = Boolean(v); pintar(); } });
    return quadro;
  }

  /**
   * Janelinha flutuante presa a um botão (a do Prazo de resposta do Enviar e a do "Acrescentar opção"): fica por cima
   * da tela (fixa), logo abaixo do botão, ou acima quando não cabe embaixo. Fecha no Esc (sem fechar a janela de
   * trás) e tocando fora. Devolve abrir(sim). O ouvinte de "tocar fora" só existe enquanto está aberta.
   */
  /**
   * Roleta de colunas (hora e minuto; dia e mês do aniversário): cada coluna rola e encaixa, a escolhida é sempre a do MEIO, sob uma faixa parada
   * na cor do cabeçalho; dentro da faixa anda uma cópia dos itens, no ritmo da lista (nenhuma célula troca de cor enquanto rola, então não pisca).
   * defs: [{ titulo, valores: ['01', …], textos?: [...], nome(v), pegar(), por(v), aoTocar?() → true se já tratou }]; opções: aoMudar(), aoEnter().
   * Devolve { cabecalho, rodas, posicionar(), marcar() }.
   */
  /**
   * Digitar dentro da folha de hora e de data (Rodrigo, 13/12/2026): no topo do painel, um campo com a mesma máscara do campo da linha
   * (HH:MM ou DD/MM/AA, os dois pontos e as barras entram sozinhos). O que se digita vai para o campo da linha (que já sabe ler) e a roleta
   * ou o calendário acompanham; Enter aceita e fecha quando o valor está completo. No computador o cursor já abre nele; no celular, um toque.
   * Devolve { no, sincronizar() (copia o campo da linha para cá), focar() }.
   */
  function digitarNoPainel(input, { rotulo, placeholder, maxLength, completo, aoEnter }) {
    const campo = entrada('text', '', { inputMode: 'numeric', placeholder, maxLength, autocomplete: 'off' });
    campo.setAttribute('aria-label', rotulo + ': digitar'); campo.className = 'compras-digitar-campo'; campo.dataset.textoLivre = '1';
    const no = el('div', 'compras-digitar'); no.append(campo);
    campo.addEventListener('input', () => { input.value = campo.value; input.dispatchEvent(new Event('input', { bubbles: true })); campo.value = input.value; });
    campo.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); if (completo()) aoEnter(); else campo.setAttribute('aria-invalid', 'true'); } });
    campo.addEventListener('input', () => campo.removeAttribute('aria-invalid'));
    return {
      no,
      // forcar (Rodrigo, 19/12/2026): a roleta escreve na tarja mesmo com o cursor no campo (abrir a folha já põe o cursor nele).
      sincronizar: (forcar) => { if (forcar || document.activeElement !== campo) campo.value = input.value; },
      focar: () => { campo.value = input.value; if (window.matchMedia && matchMedia('(hover: hover) and (pointer: fine)').matches) setTimeout(() => { campo.focus(); campo.select(); }, 60); },
    };
  }
  const GANHO = 1.3; // sensibilidade do arrasto com o mouse nas roletas
  function roletaDeColunas(defs, { aoMudar = () => {}, aoEnter = () => {} } = {}) {
    const colunas = defs.map((d) => {
      const texto = (v, i) => (d.textos ? d.textos[i] : v);
      const lista = el('div', 'compras-grade-escolha compras-hora-lista'); lista.tabIndex = 0;
      lista.setAttribute('role', 'group'); lista.setAttribute('aria-label', d.titulo + ' (use as setas para cima e para baixo)');
      const celulas = d.valores.map((v, i) => { const b = el('button', 'compras-grade-celula', texto(v, i)); b.type = 'button'; b.tabIndex = -1; b.setAttribute('aria-label', d.nome(v)); return b; });
      lista.append(...celulas);
      const itens = el('div', 'compras-hora-faixa-itens'); itens.append(...d.valores.map((v, i) => el('span', null, texto(v, i))));
      const janela = el('div', 'compras-hora-janela'); janela.append(itens);
      return { ...d, lista, celulas, janela, itens };
    });
    const cabecalho = el('div', 'compras-hora-cabecalho'); cabecalho.append(...colunas.map((c) => el('span', 'compras-rotulo', c.titulo)));
    const faixa = el('div', 'compras-hora-faixa'); faixa.setAttribute('aria-hidden', 'true'); faixa.append(...colunas.map((c) => c.janela));
    const rodas = el('div', 'compras-hora-rodas'); rodas.append(...colunas.map((c) => c.lista), faixa);
    [cabecalho, rodas].forEach((no) => no.style.setProperty('--colunas', String(colunas.length))); // 2 (hora, aniversário) ou 3 (dia, mês e ano)
    // Rolagem feita por nós (abrir, tocar, setas) não pode escolher de novo: ignora os eventos de rolagem por um instante.
    let ignoraAte = 0;
    const passo = (c) => (c.celulas[1].offsetTop - c.celulas[0].offsetTop) || 42;
    const sincronizar = (c) => { c.itens.style.transform = 'translateY(' + (-c.lista.scrollTop) + 'px)'; };
    const levarAoMeio = (c, i, suave) => { ignoraAte = Date.now() + (suave ? 450 : 150); c.lista.scrollTo({ top: i * passo(c), behavior: suave ? 'smooth' : 'auto' }); if (!suave) sincronizar(c); };
    const indice = (c) => Math.max(0, c.valores.indexOf(c.pegar()));
    const posicionar = () => colunas.forEach((c) => levarAoMeio(c, indice(c), false));
    const marcar = () => colunas.forEach((c) => { c.lista.dataset.valor = c.pegar(); });
    colunas.forEach((c) => {
      let quadro = 0;
      c.lista.addEventListener('scroll', () => {
        sincronizar(c);
        if (Date.now() < ignoraAte) return;
        cancelAnimationFrame(quadro);
        quadro = requestAnimationFrame(() => {
          const i = Math.max(0, Math.min(c.celulas.length - 1, Math.round(c.lista.scrollTop / passo(c))));
          if (c.valores[i] !== c.pegar()) { c.por(c.valores[i]); aoMudar(); }
        });
      });
      c.celulas.forEach((b, i) => { b.onclick = () => { c.por(c.valores[i]); aoMudar(); if (c.aoTocar && c.aoTocar()) return; levarAoMeio(c, i, true); }; });
      c.lista.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') { e.preventDefault(); aoEnter(); return; }
        const d = e.key === 'ArrowDown' ? 1 : e.key === 'ArrowUp' ? -1 : 0;
        if (!d) return;
        e.preventDefault();
        const atual = c.valores.indexOf(c.pegar());
        const i = Math.max(0, Math.min(c.celulas.length - 1, (atual < 0 ? (d > 0 ? 0 : c.celulas.length - 1) : atual + d)));
        c.por(c.valores[i]); aoMudar(); levarAoMeio(c, i, true);
      });
      /* Arrastar com o mouse (ou a caneta) com inércia (Rodrigo, 19/12/2026): puxa a coluna mais sensível (ganho de 1,3), e ao soltar ela segue sozinha e vai
         perdendo velocidade até parar, encaixando no número mais perto. No toque o próprio aparelho já faz isso (a rolagem nativa), agora sem a parada
         obrigatória em cada número (scroll-snap-stop). */
      let arrasto = null; let inercia = 0; let semClique = false;
      const parar = () => { cancelAnimationFrame(inercia); inercia = 0; };
      const encaixar = () => {
        const i = Math.max(0, Math.min(c.celulas.length - 1, Math.round(c.lista.scrollTop / passo(c))));
        if (c.valores[i] !== c.pegar()) { c.por(c.valores[i]); aoMudar(); }
        levarAoMeio(c, i, true); setTimeout(() => { c.lista.style.scrollSnapType = ''; c.lista.classList.remove('arrastando'); }, 480);
      };
      c.lista.addEventListener('pointerdown', (e) => {
        if (e.pointerType === 'touch' || e.button !== 0) return;
        parar(); arrasto = { y: e.clientY, topo: c.lista.scrollTop, ultY: e.clientY, ultT: performance.now(), v: 0, mexeu: false, id: e.pointerId };
      });
      c.lista.addEventListener('pointermove', (e) => {
        if (!arrasto || e.pointerId !== arrasto.id) return;
        const dy = e.clientY - arrasto.y;
        if (!arrasto.mexeu) { if (Math.abs(dy) < 4) return; arrasto.mexeu = true; try { c.lista.setPointerCapture(e.pointerId); } catch (_) { /* sem captura, o arrasto segue só dentro da coluna */ } c.lista.style.scrollSnapType = 'none'; c.lista.classList.add('arrastando'); }
        const agora = performance.now(); const dt = Math.max(1, agora - arrasto.ultT);
        arrasto.v = 0.6 * arrasto.v + 0.4 * ((arrasto.ultY - e.clientY) * GANHO / dt); arrasto.ultY = e.clientY; arrasto.ultT = agora;
        c.lista.scrollTop = arrasto.topo - dy * GANHO;
      });
      const soltar = (e) => {
        if (!arrasto || e.pointerId !== arrasto.id) return;
        const a = arrasto; arrasto = null;
        if (!a.mexeu) return;
        semClique = true; setTimeout(() => { semClique = false; }, 0);
        let v = performance.now() - a.ultT > 80 ? 0 : a.v; let antes = performance.now();
        const passoDaInercia = (agora) => {
          const dt = Math.min(48, agora - antes); antes = agora;
          const topo = c.lista.scrollTop; c.lista.scrollTop = topo + v * dt; v *= Math.exp(-dt / 325);
          if (Math.abs(v) < 0.03 || c.lista.scrollTop === topo) { inercia = 0; encaixar(); return; }
          inercia = requestAnimationFrame(passoDaInercia);
        };
        inercia = requestAnimationFrame(passoDaInercia);
      };
      c.lista.addEventListener('pointerup', soltar); c.lista.addEventListener('pointercancel', soltar);
      c.lista.addEventListener('click', (e) => { if (semClique) { e.stopPropagation(); e.preventDefault(); } }, true);
      c.lista.addEventListener('wheel', parar, { passive: true });
    });
    return { cabecalho, rodas, posicionar, marcar };
  }

  /**
   * Campo de hora (24/11/2026, Washington): o MESMO desenho do campo de aniversário (dia e mês). Um campo com a máscara HH:MM para digitar e o botão
   * redondo do relógio; tocar no campo ou no botão abre um painel flutuante (flutuante) com DUAS COLUNAS em forma de ROLETA, as 24 horas e os 60 minutos, em células de
   * cantos arredondados. UMA faixa cheia na cor do menu, contínua, atravessa as duas colunas e fica PARADA no meio; os números rolam por baixo dela (uma cópia em branco anda
   * junto, sem trocar a cor de célula nenhuma, então não pisca); rolar ou arrastar qualquer coluna encaixa um número na faixa e o campo atualiza na hora
   * (a hora que estava vazia vira 00, como o minuto). Tocar numa hora a leva ao meio; tocar num minuto leva, escolhe e fecha; setas para cima e para baixo mudam o valor; Esc fecha.
   * Qualquer minuto se escolhe na coluna ou se digita no campo. Devolve { caixa, painel, input }: quem usa põe a caixa na tela e o painel ao lado dela.
   * input.value é "HH:MM" (ou vazio); hora incompleta ou fora de 00:00 a 23:59 deixa o campo inválido (setCustomValidity).
   */
  function campoHora({ valor = '', rotulo = 'Hora', horas = 24, maximo = '', aoFechar = null } = {}) {
    // horas/maximo: o mesmo campo serve para DURAÇÃO (ex.: carga da semana de 00:00 a 44:00, horas = 45, maximo = '44:00'); aí não há "Agora".
    const duracao = horas !== 24 || Boolean(maximo);
    const valida = (t) => /^\d\d:[0-5]\d$/.test(t) && Number(t.slice(0, 2)) < horas && (!maximo || t <= maximo);
    const pad = (n) => String(n).padStart(2, '0');
    let hora = ''; let minuto = '';
    if (valida(valor)) { hora = valor.slice(0, 2); minuto = valor.slice(3); }
    const input = entrada('text', hora ? hora + ':' + minuto : '', { inputMode: 'numeric', placeholder: 'HH:MM', maxLength: 5, autocomplete: 'off' });
    input.setAttribute('aria-label', rotulo);
    input.dataset.textoLivre = '1';
    const botao = el('button', 'shortcut-circle compras-redondo');
    botao.type = 'button'; botao.title = 'Escolher a hora'; botao.setAttribute('aria-label', rotulo + ': escolher a hora');
    botao.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>';
    const caixa = el('div', 'compras-aniv-campo compras-hora-campo'); caixa.append(input, botao);
    const painel = el('div', 'compras-escolha-painel compras-aniv-painel compras-hora-painel');
    painel.setAttribute('role', 'dialog'); painel.setAttribute('aria-label', rotulo + ': hora e minuto');
    const valores = (n) => Array.from({ length: n }, (_, k) => pad(k));
    const roleta = roletaDeColunas([
      { titulo: 'Hora', valores: valores(horas), nome: (v) => 'Hora ' + v, pegar: () => hora, por: (v) => { hora = v; if (!minuto) minuto = '00'; } },
      { titulo: 'Minuto', valores: valores(60), nome: (v) => 'Minuto ' + v, pegar: () => minuto, por: (v) => { minuto = v; if (!hora) hora = '00'; }, aoTocar: () => { if (hora) { fechar(); return true; } return false; } },
    ], { aoMudar: () => marcar(), aoEnter: () => fechar() });
    const digitar = digitarNoPainel(input, { rotulo, placeholder: 'HH:MM', maxLength: 5, completo: () => valida(input.value), aoEnter: () => fechar() });
    painel.append(digitar.no, roleta.cabecalho, roleta.rodas);
    // Barra de baixo no padrão da folha da data (Rodrigo, 19/12/2026): ✕ e Limpar à esquerda, Agora e ✓ à direita, redondos de 36.
    const pe = el('div', 'compras-data-pe');
    const abrirPainel = flutuante(caixa, painel, { rodape: pe, cabecalhoCentro: digitar.no, aoAbrir: () => digitar.focar(), aoFechar });
    const validar = () => input.setCustomValidity(!input.value || valida(input.value) ? '' : 'Informe no formato HH:MM, de 00:00 a ' + (maximo || pad(horas - 1) + ':59') + '.');
    function marcar(escreve = true) {
      // Na duração com máximo (ex.: 44:00), a roleta não passa do máximo.
      if (escreve && maximo && hora && minuto && hora + ':' + minuto > maximo) { hora = maximo.slice(0, 2); minuto = maximo.slice(3); }
      if (escreve) input.value = hora && minuto ? hora + ':' + minuto : '';
      validar();
      roleta.marcar();
      digitar.sincronizar(escreve);
    }
    const posicionar = () => roleta.posicionar();
    const abrir = (sim) => { abrirPainel(sim); if (sim) posicionar(); };
    function fechar() { abrir(false); input.focus(); input.dispatchEvent(new Event('change', { bubbles: true })); }
    // Limpar esvazia o campo e Agora põe a hora e o minuto de agora (os mesmos desenhos da folha da data: a borracha; o relógio no lugar do calendário).
    pe.append(botaoDaFolha('limpar', 'Limpar', DESENHO_LIMPAR, () => { hora = ''; minuto = ''; marcar(); posicionar(); fechar(); }));
    if (!duracao) pe.append(botaoDaFolha('agora', 'Agora', '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>', () => { const n = new Date(); hora = pad(n.getHours()); minuto = pad(n.getMinutes()); marcar(); posicionar(); fechar(); }));
    painel.append(pe);
    input.addEventListener('input', () => {
      const d = input.value.replace(/\D/g, '').slice(0, 4);
      input.value = d.length > 2 ? d.slice(0, 2) + ':' + d.slice(2) : d;
      hora = d.length >= 2 ? d.slice(0, 2) : ''; minuto = d.length === 4 ? d.slice(2) : '';
      marcar(false);
      if (!painel.hidden) posicionar();
    });
    input.addEventListener('click', () => abrir(true));
    input.addEventListener('keydown', (e) => { if (e.key === 'ArrowDown') { e.preventDefault(); abrir(true); } });
    botao.addEventListener('click', () => abrir(painel.hidden));
    marcar();
    return { caixa, painel, input };
  }

  /*
   * BANDEIRINHAS DOS ESTADOS (Rodrigo, 28/11/2026): na escolha da UF, o selo quadrado de canto redondo leva a bandeira do estado, desenhada aqui de forma
   * simplificada (as cores e a divisão principal de cada bandeira, sem brasão nem letreiro, que não se leem em 26 px). Nada vem de fora (funciona sem internet).
   */
  const NOMES_UF = { AC: 'Acre', AL: 'Alagoas', AP: 'Amapá', AM: 'Amazonas', BA: 'Bahia', CE: 'Ceará', DF: 'Distrito Federal', ES: 'Espírito Santo', GO: 'Goiás', MA: 'Maranhão', MT: 'Mato Grosso', MS: 'Mato Grosso do Sul', MG: 'Minas Gerais', PA: 'Pará', PB: 'Paraíba', PR: 'Paraná', PE: 'Pernambuco', PI: 'Piauí', RJ: 'Rio de Janeiro', RN: 'Rio Grande do Norte', RS: 'Rio Grande do Sul', RO: 'Rondônia', RR: 'Roraima', SC: 'Santa Catarina', SP: 'São Paulo', SE: 'Sergipe', TO: 'Tocantins' };
  const BANDEIRAS_UF = (() => {
    const G = '#009c3b'; const Y = '#ffdf00'; const B = '#1f3f99'; const R = '#d52b1e'; const W = '#fff'; const K = '#1a1a1a';
    const r = (x, y, w, h, c) => '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" fill="' + c + '"/>';
    const p = (d, c) => '<path d="' + d + '" fill="' + c + '"/>';
    const ci = (x, y, raio, c) => '<circle cx="' + x + '" cy="' + y + '" r="' + raio + '" fill="' + c + '"/>';
    const est = (x, y, raio, c) => '<polygon fill="' + c + '" points="' + Array.from({ length: 10 }, (_, i) => { const a = -Math.PI / 2 + i * Math.PI / 5; const d = i % 2 ? raio * 0.42 : raio; return (x + d * Math.cos(a)).toFixed(2) + ',' + (y + d * Math.sin(a)).toFixed(2); }).join(' ') + '"/>';
    const listras = (cores, n) => Array.from({ length: n }, (_, i) => r(0, (24 / n) * i, 24, 24 / n + 0.05, cores[i % cores.length])).join('');
    const pontos = (c) => ci(3.5, 3.5, 1, c) + ci(8.5, 3.5, 1, c) + ci(6, 7, 1, c) + ci(3.5, 10, 1, c) + ci(8.5, 10, 1, c);
    const faixaSobe = 'M17 0H24V7L7 24H0V17Z'; // diagonal do canto de baixo à esquerda ao de cima à direita
    return {
      AC: p('M0 0H24L0 24Z', Y) + p('M24 0V24H0Z', G) + est(6, 6, 4, R),
      AL: r(0, 0, 8, 24, R) + r(8, 0, 8, 24, W) + r(16, 0, 8, 24, B),
      AP: r(0, 0, 24, 24, B) + r(0, 12, 24, 4, G) + r(0, 16, 24, 4, W) + r(0, 20, 24, 4, Y),
      AM: r(0, 0, 24, 24, W) + r(0, 9, 24, 6, R) + r(0, 0, 12, 9, B) + ci(3.5, 3, 0.9, W) + ci(8.5, 3, 0.9, W) + ci(6, 6, 0.9, W),
      BA: listras([W, B], 4) + r(0, 0, 11, 12, R) + p('M5.5 2.5 9 9.5H2Z', W),
      CE: r(0, 0, 24, 24, G) + p('M12 3 22 12 12 21 2 12Z', Y) + ci(12, 12, 4, W),
      DF: r(0, 0, 24, 24, W) + r(7, 7, 10, 10, G) + r(11, 8.5, 2, 7, Y) + r(8.5, 11, 7, 2, Y),
      ES: r(0, 0, 24, 8, B) + r(0, 8, 24, 8, W) + r(0, 16, 24, 8, '#e8a0b4'),
      GO: listras([G, Y], 8) + r(0, 0, 12, 12, B) + pontos(W),
      MA: listras([R, W, K, W], 8) + r(0, 0, 12, 12, B) + est(6, 6, 3.6, W),
      MT: r(0, 0, 24, 24, B) + p('M12 3 22 12 12 21 2 12Z', W) + ci(12, 12, 4.2, G) + est(12, 12, 2.8, Y),
      MS: p('M0 0H24L0 24Z', W) + p('M24 0V24H0Z', G) + p(faixaSobe, B) + est(19, 4.5, 2.6, Y),
      MG: r(0, 0, 24, 24, W) + p('M12 5 19.5 18H4.5Z', R),
      PA: r(0, 0, 24, 24, R) + p(faixaSobe, W) + est(12, 12, 3.4, B),
      PB: r(0, 0, 8, 24, K) + r(8, 0, 16, 24, R),
      PR: r(0, 0, 24, 24, G) + p('M0 0H7L24 17V24H17L0 7Z', W) + ci(12, 12, 4.2, B),
      PE: r(0, 0, 24, 14, B) + r(0, 14, 24, 10, W) + est(12, 6.5, 3.4, Y) + r(11, 15.5, 2, 7, R) + r(8.5, 17.5, 7, 2, R),
      PI: listras([G, Y], 6) + r(0, 0, 12, 12, B) + est(6, 6, 3.6, W),
      RJ: r(0, 0, 12, 12, W) + r(12, 0, 12, 12, B) + r(0, 12, 12, 12, B) + r(12, 12, 12, 12, W),
      RN: r(0, 0, 24, 12, W) + r(0, 12, 24, 12, G),
      RS: p('M0 0H24L0 24Z', G) + p('M24 0V24H0Z', Y) + p(faixaSobe, R),
      RO: r(0, 0, 24, 12, B) + r(0, 12, 24, 12, Y) + p('M0 24 12 12 24 24Z', G) + est(12, 6, 3.4, W),
      RR: r(0, 0, 24, 11, B) + r(0, 11, 24, 3, W) + r(0, 14, 24, 10, G) + r(0, 12, 24, 1.2, R) + est(12, 5.5, 3.4, Y),
      SC: r(0, 0, 24, 24, R) + r(0, 8, 24, 8, W) + p('M12 6 19 12 12 18 5 12Z', G),
      SP: listras([K, W], 13) + r(0, 0, 11, 11, R) + ci(5.5, 5.5, 3, W) + ci(5.5, 5.5, 1.4, B),
      SE: listras([G, Y], 4) + r(0, 0, 12, 12, B) + pontos(W),
      TO: p('M0 0H24L0 24Z', B) + p('M24 0V24H0Z', Y) + p('M15 0H24V9L9 24H0V15Z', W) + ci(12, 12, 3, Y),
    };
  })();
  /** O selo de uma opção de seleção: a bandeira do estado quando a lista é de UF. */
  // Gênero (Rodrigo, 15/12/2026): o símbolo no mesmo quadro e tamanho da bandeira do estado, na cor do cabeçalho; "prefiro não informar" é a exclamação.
  const SELOS_GENERO = { masculino: '<circle cx="10" cy="14" r="5"/><path d="M13.6 10.4 20 4m-5 0h5v5"/>', feminino: '<circle cx="12" cy="9" r="5"/><path d="M12 14v7m-3.5-3.5h7"/>', 'nao-informar': '<path d="M12 5v9m0 4.5v.5"/>' };
  // Desenhos das opções das barras (Rodrigo, 21/12/2026), pelo valor: os canais de contato e o gênero (o mesmo símbolo do selo).
  const DESENHOS_DA_BARRA = { whatsapp: ICONES.whatsapp, email: IC.email, ligacao: IC.telefone, sms: ICONES.sms, pago: '<path d="m5 12 5 5L20 7"/>',
    acrescimo: '<path d="m3 17 6-6 4 4 8-8"/><path d="M14 7h7v7"/><path d="M18 16v6M15 19h6"/>', desconto: '<path d="m3 7 6 6 4-4 8 8"/><path d="M21 10v7h-7"/><path d="M15 4h6"/>', // a curva para cima com o +, para baixo com o − (Rodrigo, 21/12/2026)
    // Escolhas do Rodrigo (21/12/2026): Hoje o alvo, Em aberto o cadeado aberto, Atrasado o triângulo de alerta; ontem e amanhã uma flecha, anteontem e depois de amanhã a flecha dobrada.
    hoje: '<circle cx="12" cy="12" r="1"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="9"/>', aberto: '<rect x="5" y="11" width="14" height="10" rx="2"/><circle cx="12" cy="16" r="1"/><path d="M8 11V7a4 4 0 0 1 8 0"/>',
    atrasado: '<path d="M12 9v4M12 17h.01"/><path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0Z"/>',
    ontem: '<path d="M5 12h14M5 12l6 6M5 12l6-6"/>', amanha: '<path d="M19 12H5M19 12l-6 6M19 12l-6-6"/>',
    // Todos os itens / Selecionar itens (Rodrigo, 21/12/2026, par 1): a lista com todos marcados e a lista com os itens soltos para escolher.
    todos: '<path d="m3.5 5.5 1.5 1.5 2.5-2.5M3.5 11.5l1.5 1.5 2.5-2.5M3.5 17.5l1.5 1.5 2.5-2.5M11 6h9M11 12h9M11 18h9"/>', alguns: '<rect x="3" y="4" width="6" height="6" rx="1"/><rect x="3" y="14" width="6" height="6" rx="1"/><path d="M13 5h8M13 9h5M13 15h8M13 19h5"/>',
    agora: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>', // Hoje - Agora (Rodrigo, 22/12/2026): o relógio
    anteontem: '<path d="M3 7h18M6 10 3 7l3-3M3 17h18M6 20l-3-3 3-3"/>', depois: '<path d="M21 7H3M18 10l3-3-3-3M21 17H3M18 20l3-3-3-3"/>',
    fisica: '<path d="M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm-7 8a7 7 0 0 1 14 0"/>', juridica: '<path d="M4 21V5l8-2v18M12 9h8v12M8 8v.01M8 12v.01M8 16v.01M16 13v.01M16 17v.01"/>', ...SELOS_GENERO }; // pessoa física e jurídica: os desenhos dos cartões de cadastro
  const seloDaOpcao = (valor) => (SELOS_GENERO[valor] ? { html: '<svg class="selo-genero" viewBox="0 0 24 24" aria-hidden="true">' + SELOS_GENERO[valor] + '</svg>' } : BANDEIRAS_UF[valor] ? { html: '<svg class="bandeira-uf" viewBox="0 0 24 24" aria-hidden="true">' + BANDEIRAS_UF[valor] + '<rect x=".5" y=".5" width="23" height="23" rx="5.7" fill="none" stroke="#000" stroke-opacity=".18"/></svg>' } : null);
  /**
   * SELEÇÃO NA LINHA (Rodrigo, 28/11/2026 — supera a SELEÇÃO EM PAINEL de 26/11/2026, a lista flutuante na borda do quadro): nos formulários, tocar num
   * campo de seleção (<select>) abre a lista PARA BAIXO, dentro da própria linha, no padrão do grupo de produtos (U.escolhaNaLinha): a barra com a busca e o
   * botão redondo de expandir / recolher, e as opções com a marca redonda. Tocar numa opção escolhe e recolhe; tocar fora, de novo no campo ou Esc recolhe.
   * O <select> continua guardando o valor (quem lê select.value e escuta "change" não muda). Instalado uma vez, por delegação de eventos. Lista de UF
   * ganha a bandeirinha de cada estado no selo. Fora de formulário (busca, filtros da barra) e com data-nativo no select, continua a lista do navegador.
   */
  /**
   * Painel que sobe de baixo (Rodrigo, 10/12/2026; PILOTO só no cadastro de cliente, .padrao-cadastro): a escolha (lista, dia e mês)
   * abre num bloco à parte, na largura inteira da tela, que sai de baixo e sobe só a altura que precisa. No cabeçalho, Fechar à esquerda e
   * o check à direita, as duas bolinhas cinza que ficam na cor do cabeçalho ao passar o mouse. Fora do piloto, nada muda.
   */
  const ESCOPO_FOLHA = '.padrao-cadastro';
  // Subida da folha sem tremer (Rodrigo, 11/12/2026): a animação nasce parada (CSS) e só é solta dois quadros depois, quando o desenho da lista
  // já terminou; ao acabar, a marca sai, para a próxima abertura esperar de novo. Vale para toda folha, num lugar só.
  // MENU SECUNDÁRIO (Rodrigo, 11/12/2026): a folha que expande para preencher tem só 3 alturas — metade, 2/3 ou 3/4 da tela (nunca a tela inteira).
  // Fica a menor em que o conteúdo cabe; o que passar de 3/4 rola por dentro. Aberta, ela não encolhe: trocar o modo (grade x roleta) mantém a
  // altura ou sobe para a próxima, sem ficar se mexendo para cada tamanho de conteúdo.
  const ALTURAS_DA_FOLHA = [['metade', 1 / 2], ['dois-tercos', 2 / 3], ['tres-quartos', 3 / 4]];
  function alturaDaFolha(caixa, doZero = false) {
    if (!caixa) return;
    const antes = doZero ? -1 : ALTURAS_DA_FOLHA.findIndex(([nome]) => nome === caixa.dataset.altura);
    caixa.style.height = 'auto'; caixa.style.minHeight = '0'; caixa.style.maxHeight = 'none'; // só para medir o tamanho natural
    const precisa = caixa.scrollHeight;
    caixa.style.height = ''; caixa.style.minHeight = ''; caixa.style.maxHeight = '';
    const tela = (window.visualViewport && window.visualViewport.height) || window.innerHeight;
    let i = ALTURAS_DA_FOLHA.findIndex(([, parte]) => parte * tela >= precisa);
    // Folha que precisa mostrar tudo (Mês e Ano da data, Rodrigo, 19/12/2026): passa de 3/4 e sobe até caber, nunca acima de 60 do alto da tela.
    if (i < 0 && caixa.dataset.ateCaber) { caixa.dataset.altura = 'conteudo'; return; }
    if (i < 0 && caixa.dataset.maisAlta) { caixa.dataset.altura = 'quatro-quintos'; return; } // folha que pode passar de 3/4 (Repetir, 19/12/2026)
    if (i < 0) i = ALTURAS_DA_FOLHA.length - 1;
    caixa.dataset.altura = ALTURAS_DA_FOLHA[Math.max(i, antes)][0];
  }
  document.addEventListener('animationstart', (e) => {
    const caixa = e.target;
    if (e.animationName !== 'compras-folha-sobe' || caixa.dataset.solta) return;
    alturaDaFolha(caixa, true);
    requestAnimationFrame(() => requestAnimationFrame(() => { caixa.dataset.solta = '1'; }));
  });
  document.addEventListener('animationend', (e) => { if (e.animationName === 'compras-folha-sobe') delete e.target.dataset.solta; });
  /**
   * Cursor numa folha que está subindo (Rodrigo, 13/12/2026: "abre tremendo"). Pôr o foco no meio da subida faz o navegador (sobretudo o Safari
   * do iPad e do iPhone) rolar a tela para mostrar o campo, e a folha pula. Fonte única: espera a subida acabar e foca sem rolar nada.
   */
  function focarNaFolha(alvo) {
    if (!alvo) return;
    const caixa = alvo.closest('.compras-folha-caixa');
    const ir = () => { if (alvo.isConnected) alvo.focus({ preventScroll: true }); };
    const subindo = caixa && caixa.getAnimations && caixa.getAnimations().some((a) => a.animationName === 'compras-folha-sobe' && a.playState !== 'finished');
    if (!subindo) { ir(); return; }
    let feito = false; const uma = () => { if (!feito) { feito = true; ir(); } };
    caixa.addEventListener('animationend', uma, { once: true });
    setTimeout(uma, 700); // se a subida não terminar (aba escondida), foca assim mesmo
  }
  /* Folha que sai fluida (Rodrigo, 19/12/2026): fechar não some de uma vez; a folha desce sumindo (classe saindo, 240 ms) e só então fica hidden. Fonte única do abrir e fechar das folhas
     (a escolha em lista e o painel de data e hora); sim = true cancela uma saída em andamento. aoFim roda quando a folha acabou de sair. */
  const SAIDA_DA_FOLHA = 240;
  function mostrarFolha(folha, sim, aoFim) {
    clearTimeout(folha._saida);
    if (sim) { folha.classList.remove('saindo'); folha.hidden = false; return; }
    if (folha.hidden || folha.classList.contains('saindo')) return;
    if (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) { folha.hidden = true; if (aoFim) aoFim(); return; }
    folha.classList.add('saindo');
    folha._saida = setTimeout(() => { folha.classList.remove('saindo'); folha.hidden = true; if (aoFim) aoFim(); }, SAIDA_DA_FOLHA + 20);
  }
  const PAUSA_DO_CHECK = 280; // ms que o escolhido fica à vista, marcado, antes de a folha fechar
  const emFolha = (no) => Boolean(no && no.closest && no.closest(ESCOPO_FOLHA));
  const tituloDaLinha = (no, reserva) => { const l = no && no.closest('.compras-campo, .transferencia-linha, label'); const r = l && l.querySelector(':scope > .compras-rotulo, :scope > .transferencia-linha-rotulo'); return String((r && r.textContent) || reserva || '').replace(/ *\*$/, ''); };
  // Ícone da linha que abriu a folha (o mesmo da coluna da esquerda do quadro), para o título da folha (Rodrigo, 19/12/2026).
  const iconeDaLinha = (no) => { const l = no && no.closest('.compras-campo, .transferencia-linha, label'); const i = l && l.querySelector(':scope > .compras-campo-icone'); return i ? i.cloneNode(true) : null; };
  // Botão redondo da folha (✕, ✓ e os da barra de baixo): o mesmo desenho e o mesmo passar do mouse em todo lugar.
  const botaoDaFolha = (classe, rotulo, desenho, acao) => { const b = el('button', 'compras-folha-botao ' + classe); b.type = 'button'; b.title = rotulo; b.setAttribute('aria-label', rotulo); b.innerHTML = svg(desenho); b.onclick = acao; return b; };
  const DESENHO_FECHAR = '<path d="M6 6l12 12M18 6 6 18"/>'; const DESENHO_LIMPAR = '<path d="m7 21-4.3-4.3c-1-1-1-2.5 0-3.4l9.6-9.6c1-1 2.5-1 3.4 0l5.6 5.6c1 1 1 2.5 0 3.4L13 21"/><path d="M22 21H7"/><path d="m5 11 9 9"/>'; const DESENHO_CONFIRMAR = '<path d="m5 12 5 5 9-10"/>';
  // rodape (Rodrigo, 19/12/2026, folha da data): o ✕ e o ✓ descem para a barra de baixo (o elemento dado), ✕ no começo e ✓ no fim; o cabeçalho fica
  // só com o nome e o extra (a troca grade / roleta).
  // Título (Rodrigo, 19/12/2026): em 16, encostado à esquerda, com o ícone da linha antes do nome, a 12 da borda e a 12 do nome.
  function cabecalhoFolha(titulo, { aoFechar, aoConfirmar, extra = null, rodape = null, icone = null, centro = null }) {
    const cab = el('div', 'compras-folha-cab' + (rodape ? ' compras-folha-cab-sem-botoes' : ''));
    const nome = el('strong', 'compras-folha-titulo'); if (icone) nome.append(icone); nome.append(el('span', 'compras-folha-titulo-texto', titulo));
    if (rodape) {
      rodape.prepend(botaoDaFolha('fechar', 'Fechar', DESENHO_FECHAR, aoFechar));
      if (aoConfirmar) rodape.append(botaoDaFolha('confirmar', 'Confirmar', DESENHO_CONFIRMAR, aoConfirmar));
      cab.append(nome, ...(centro ? [centro] : []), ...(extra ? [extra] : [])); // centro: a data ou a hora digitada, no meio da tarja (Rodrigo, 19/12/2026)
      return cab;
    }
    cab.append(botaoDaFolha('fechar', 'Fechar', DESENHO_FECHAR, aoFechar), nome, ...(extra ? [extra] : []), ...(aoConfirmar ? [botaoDaFolha('confirmar', 'Confirmar', DESENHO_CONFIRMAR, aoConfirmar)] : []));
    return cab;
  }
  /**
   * Dois modelos de escolher data na folha (Rodrigo, 10/12/2026): tocar na grade (ícone do calendário com o "certo") ou arrastar a roleta (ícone
   * da faixa com as setas). A última escolha vale para as outras datas que abrirem na folha e fica guardada NESTE aparelho (Rodrigo, 10/12/2026:
   * preferência de uso, não dado da empresa), em localStorage['cicluz-preferencia-modo-data-v1'] = 'grade' | 'roleta'. Não entra na
   * sincronização; sem a chave (ou com valor estranho) vale a grade.
   */
  const CHAVE_MODO_DATA = 'cicluz-preferencia-modo-data-v1';
  let modoData = (() => { try { return localStorage.getItem(CHAVE_MODO_DATA) === 'roleta' ? 'roleta' : 'grade'; } catch (_) { return 'grade'; } })();
  const guardarModoData = () => { try { localStorage.setItem(CHAVE_MODO_DATA, modoData); } catch (_) { /* aparelho sem espaço ou bloqueado: vale só nesta sessão */ } };
  const ICONE_MODO = {
    grade: '<rect x="3" y="5" width="18" height="16" rx="2.5"/><path d="M3 10h18M8 3v4M16 3v4"/><path d="m10 15 1.5 1.5 3-3"/>',
    roleta: '<rect x="4" y="9.5" width="16" height="5" rx="2.5"/><path d="m9 6 3-3 3 3M9 18l3 3 3-3"/>', // a pílula com uma setinha para cima e uma para baixo (Rodrigo, 19/12/2026)
  };
  function botoesModoData(aoTrocar) {
    const grupo = el('div', 'compras-folha-modos'); grupo.setAttribute('role', 'group'); grupo.setAttribute('aria-label', 'Modelo de escolher a data');
    const botoes = [['grade', 'Tocar na grade'], ['roleta', 'Arrastar a roleta']].map(([m, rotulo]) => {
      const b = el('button', 'compras-folha-modo'); b.type = 'button'; b.title = rotulo; b.setAttribute('aria-label', rotulo); b.innerHTML = svg(ICONE_MODO[m]);
      b.onclick = () => { modoData = modoData === m ? (m === 'grade' ? 'roleta' : 'grade') : m; guardarModoData(); pintar(); aoTrocar(modoData); const cx = b.closest('.compras-folha-caixa'); if (cx) requestAnimationFrame(() => alturaDaFolha(cx)); }; b.dataset.modo = m; return b;
    });
    const pintar = () => botoes.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.modo === modoData)));
    grupo.append(...botoes); grupo.pintar = pintar; pintar();
    return grupo;
  }
  function instalarSelecaoNaLinha() {
    if (window.__selecaoNaLinha) return; window.__selecaoNaLinha = true;
    const ESCOPO = '.compras-dialog, .transferencia-tela, .ds-corpo, .form-fields[data-quadro], .compras-enviar-folha, .compras-enviar-painel'; // Enviar (folhas do piloto e painel flutuante): a mesma lista, nunca a do navegador (Rodrigo, 11/12/2026)
    const pode = (sel) => sel && sel.matches && sel.matches('select') && !sel.disabled && !sel.multiple && !(sel.size > 1) && !sel.hasAttribute('data-nativo') && sel.closest(ESCOPO);
    // A opção vazia que só diz "Selecione" / "UF" não vira item da lista (como no grupo de produtos); a vazia com nome próprio ("Não conferir") vira.
    const soConvite = (o) => !o.value && (/^\s*(selecione|escolha)/i.test(o.text) || /^\s*(uf|—|-)?\s*$/i.test(o.text));
    let aberta = null;
    function fechar(focar) {
      if (!aberta) return; const { sel, controle, linha } = aberta; aberta = null;
      controle.remove(); linha.classList.remove('aberto'); document.removeEventListener('pointerdown', fora, true);
      if (focar) sel.focus();
    }
    function fora(e) { if (aberta && !aberta.linha.contains(e.target)) fechar(false); }
    function abrirPara(sel) {
      if (aberta && aberta.sel === sel) { fechar(true); return; }
      fechar(false);
      const linha = sel.closest('.compras-campo, .transferencia-linha, label') || sel.parentElement;
      const rotulo = sel.getAttribute('aria-label') || 'Opções';
      const controle = el('span', 'compras-escolha-controle compras-selecao-controle');
      const lista = el('div', 'compras-hier transferencia-contas compras-escolha-lista'); lista.setAttribute('role', 'radiogroup'); lista.setAttribute('aria-label', rotulo);
      const caixaItens = el('div', 'compras-escolha-itens');
      let termo = '';
      // Na folha (piloto do cadastro de cliente, Rodrigo 10/12/2026): o escolhido aparece marcado, na cor do cabeçalho, por um instante e só então a folha fecha.
      let fechando = false;
      const escolher = (o) => { if (fechando) return; sel.value = o.value; sel.dispatchEvent(new Event('input', { bubbles: true })); sel.dispatchEvent(new Event('change', { bubbles: true })); if (controle.classList.contains('compras-folha')) { fechando = true; desenhar(); setTimeout(() => { if (aberta && aberta.sel === sel) fechar(true); }, PAUSA_DO_CHECK); } else fechar(true); };
      function desenhar() {
        const opcoes = [...sel.options].filter((o) => !o.hidden && !soConvite(o) && (!termo || dobrar(o.text).includes(termo)));
        caixaItens.replaceChildren(...opcoes.map((o) => { const b = itemDeEscolha({ nome: o.text || '—', ...(seloDaOpcao(o.value) || {}), marcado: o.value === sel.value, aoEscolher: () => escolher(o) }); b.disabled = o.disabled; return b; }));
        if (!opcoes.length) caixaItens.append(el('p', 'profiles-note compras-hier-vazio', termo ? 'Nada encontrado.' : 'Nada cadastrado.'));
      }
      const barra = barraDeLista({ rotuloBusca: 'Buscar', aoBuscar: (tx) => { termo = tx; desenhar(); }, lista, temNiveis: false });
      lista.append(barra, caixaItens);
      if (emFolha(linha)) {
        const caixa = el('div', 'compras-folha-caixa'); caixa.setAttribute('role', 'dialog'); caixa.setAttribute('aria-label', tituloDaLinha(sel, rotulo));
        const pe = barraDeBaixoDaLista(barra);
        caixa.append(cabecalhoFolha(tituloDaLinha(sel, rotulo), { aoFechar: () => fechar(true), aoConfirmar: () => fechar(true), icone: iconeDaLinha(sel), rodape: pe }), lista, pe);
        controle.classList.add('compras-folha'); controle.append(caixa);
        controle.addEventListener('pointerdown', (e) => { if (e.target === controle) { e.preventDefault(); e.stopPropagation(); fechar(false); engolirToque(); } }); // o fundo escuro só fecha
      } else controle.append(lista);
      lista.addEventListener('keydown', (e) => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); fechar(true); } });
      desenhar(); linha.append(controle); linha.classList.add('aberto');
      aberta = { sel, controle, linha };
      const m = lista.querySelector('[aria-checked=true]'); if (m) lista.scrollTop = Math.max(0, m.offsetTop - lista.clientHeight / 2);
      document.addEventListener('pointerdown', fora, true);
    }
    // Um toque abre (Rodrigo, 15/12/2026): no select ou em qualquer outro ponto da linha dele (o nome, o ícone, o vazio), fora de outro controle.
    const selDaLinha = (alvo) => { if (!alvo.closest || alvo.closest('input, textarea, button, a, .compras-folha, .compras-escolha-painel')) return null; const l = alvo.closest('.compras-fieldset > .compras-campo'); return l && l.querySelector(':scope > select'); };
    document.addEventListener('mousedown', (e) => { const sel = (e.target.closest && e.target.closest('select')) || selDaLinha(e.target); if (e.button === 0 && pode(sel)) { e.preventDefault(); abrirPara(sel); } }, true);
    document.addEventListener('keydown', (e) => {
      const sel = e.target;
      if (aberta && aberta.sel === sel && e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); fechar(true); return; }
      if (pode(sel) && (e.key === 'Enter' || e.key === ' ' || (e.key === 'ArrowDown' && e.altKey))) { e.preventDefault(); abrirPara(sel); }
    }, true);
  }
  instalarSelecaoNaLinha();
  /**
   * Roleta de UM número inteiro (26/11/2026, Rodrigo: dias do tempo de aceite): o mesmo painel do campo de hora, com uma coluna só.
   * Tocar no campo abre a lista; ela rola e encaixa, o número do MEIO (na faixa cheia) é o escolhido; também vale digitar, as setas e tocar num número.
   * Devolve { input, painel, valor(), definir(n) }: o input dispara "input" e "change" quando o número muda; o chamador põe o painel na tela.
   */
  function roletaNumero({ rotulo = 'Número', titulo = rotulo, min = 1, max = 365, valor = '' } = {}) {
    const total = max - min + 1;
    let atual = Number(valor) >= min && Number(valor) <= max ? Number(valor) : null;
    const input = entrada('text', atual === null ? '' : String(atual), { inputMode: 'numeric', maxLength: String(max).length, autocomplete: 'off' });
    input.setAttribute('aria-label', rotulo);
    const painel = el('div', 'compras-escolha-painel compras-aniv-painel compras-hora-painel compras-roleta-uma');
    painel.setAttribute('role', 'dialog'); painel.setAttribute('aria-label', rotulo + ': escolher');
    const lista = el('div', 'compras-grade-escolha compras-hora-lista'); lista.tabIndex = 0;
    lista.setAttribute('role', 'group'); lista.setAttribute('aria-label', titulo + ' (use as setas para cima e para baixo)');
    const celulas = Array.from({ length: total }, (_, i) => { const b = el('button', 'compras-grade-celula', String(min + i)); b.type = 'button'; b.tabIndex = -1; b.setAttribute('aria-label', rotulo + ' ' + (min + i)); return b; });
    lista.append(...celulas);
    const itens = el('div', 'compras-hora-faixa-itens'); itens.append(...Array.from({ length: total }, (_, i) => el('span', null, String(min + i))));
    const janela = el('div', 'compras-hora-janela'); janela.append(itens);
    const faixa = el('div', 'compras-hora-faixa'); faixa.setAttribute('aria-hidden', 'true'); faixa.append(janela);
    const rodas = el('div', 'compras-hora-rodas'); rodas.append(lista, faixa);
    const cabecalho = el('div', 'compras-hora-cabecalho'); cabecalho.append(el('span', 'compras-rotulo', titulo));
    painel.append(cabecalho, rodas);
    const abrirPainel = flutuante(input, painel);
    let ignoraAte = 0;
    const passo = () => (celulas[1].offsetTop - celulas[0].offsetTop) || 42;
    const sincronizar = () => { itens.style.transform = 'translateY(' + (-lista.scrollTop) + 'px)'; };
    // Com o painel fechado não há o que rolar (a lista está escondida); distâncias longas vão direto, sem animação, para a rolagem não "escolher" números pelo caminho.
    const levarAoMeio = (i, suave) => { if (painel.hidden) return; const longe = Math.abs(i * passo() - lista.scrollTop) > passo() * 12; const anima = suave && !longe; ignoraAte = Date.now() + (anima ? 450 : 150); lista.scrollTo({ top: i * passo(), behavior: anima ? 'smooth' : 'auto' }); if (!anima) sincronizar(); };
    const posicionar = () => levarAoMeio(atual === null ? 0 : atual - min, false);
    const avisar = () => { input.dispatchEvent(new Event('input')); input.dispatchEvent(new Event('change', { bubbles: true })); };
    function definir(n, { escreve = true, rolar = true } = {}) {
      const v = Math.min(max, Math.max(min, Math.round(Number(n))));
      if (!Number.isFinite(v)) return;
      atual = v; if (escreve) input.value = String(v);
      if (rolar) levarAoMeio(v - min, true);
    }
    const abrir = (sim) => { abrirPainel(sim); if (sim) { if (atual === null) definir(min, { rolar: false }); posicionar(); } };
    function fechar() { abrir(false); input.focus(); }
    const pe = el('div', 'compras-data-pe'); const ok = el('button', 'compras-chip', 'Fechar'); ok.type = 'button'; ok.onclick = fechar; pe.append(ok); painel.append(pe);
    let quadro = 0;
    lista.addEventListener('scroll', () => {
      sincronizar();
      if (painel.hidden || Date.now() < ignoraAte) return;
      cancelAnimationFrame(quadro);
      quadro = requestAnimationFrame(() => {
        const i = Math.max(0, Math.min(total - 1, Math.round(lista.scrollTop / passo())));
        if (min + i !== atual) { atual = min + i; input.value = String(atual); avisar(); }
      });
    });
    celulas.forEach((b, i) => { b.onclick = () => { definir(min + i, { rolar: false }); avisar(); fechar(); }; });
    lista.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') { e.preventDefault(); fechar(); return; }
      const d = e.key === 'ArrowDown' ? 1 : e.key === 'ArrowUp' ? -1 : 0;
      if (!d) return;
      e.preventDefault(); definir((atual === null ? min - d : atual) + d); avisar();
    });
    input.addEventListener('input', (e) => {
      if (!e.isTrusted) return;
      input.value = input.value.replace(/\D/g, '').slice(0, String(max).length);
      atual = input.value && Number(input.value) >= min && Number(input.value) <= max ? Number(input.value) : null;
      if (!painel.hidden && atual !== null) posicionar();
    });
    input.addEventListener('click', () => abrir(true));
    input.addEventListener('keydown', (e) => { if (e.key === 'ArrowDown' && painel.hidden) { e.preventDefault(); abrir(true); } });
    return { input, painel, valor: () => atual, definir: (n) => { definir(n); avisar(); } };
  }

  // Engole o resto de um toque (mousedown, mouseup, click; no iPad eles vêm depois do toque) para ele não agir no que fica embaixo.
  function engolirToque() {
    const parar = (e) => { e.preventDefault(); e.stopPropagation(); };
    const tipos = ['mousedown', 'mouseup', 'click'];
    tipos.forEach((t) => document.addEventListener(t, parar, true));
    const soltar = () => tipos.forEach((t) => document.removeEventListener(t, parar, true));
    document.addEventListener('pointerup', () => setTimeout(soltar, 400), { capture: true, once: true });
    setTimeout(soltar, 1500);
  }
  function flutuante(ancora, painel, { foco, cabecalhoExtra = null, aoAbrir = null, aoFechar = null, rodape = null, cabecalhoCentro = null, titulo: tituloProprio = null, aoConfirmar = null } = {}) {
    painel.hidden = true;
    ancora.setAttribute('aria-haspopup', 'dialog');
    ancora.setAttribute('aria-expanded', 'false');
    // Toque fora (Rodrigo, 19/12/2026): só fecha. O mesmo toque não chega ao que está no fundo (nem foco, nem clique num campo).
    const soFechar = (e) => { e.preventDefault(); e.stopPropagation(); abrir(false); engolirToque(); };
    const fora = (e) => { if (!painel.isConnected || !(painel.contains(e.target) || ancora.contains(e.target))) soFechar(e); };
    let medidor = null;
    let folha = null; // decide na 1ª abertura (aí a âncora já está na tela)
    function vestirFolha() {
      if (folha !== null) return folha;
      folha = emFolha(ancora); if (!folha) return false;
      const titulo = tituloProprio || tituloDaLinha(ancora, painel.getAttribute('aria-label')); // titulo: o nome da folha quando não é o da linha (ex.: Personalizar cor)
      const caixa = el('div', 'compras-folha-caixa ' + [...painel.classList].filter((c) => c !== 'compras-escolha-painel').join(' '));
      const sair = () => { abrir(false); ancora.focus(); };
      caixa.append(cabecalhoFolha(titulo, { aoFechar: sair, aoConfirmar: aoConfirmar ? () => { aoConfirmar(); sair(); } : sair, extra: cabecalhoExtra, rodape, icone: iconeDaLinha(ancora), centro: cabecalhoCentro }), ...painel.childNodes);
      painel.className = 'compras-escolha-painel compras-folha'; painel.append(caixa);
      painel.addEventListener('pointerdown', (e) => { if (e.target === painel) soFechar(e); }); // o fundo escuro só fecha
      return true;
    }
    // Posição do painel: para baixo se couber; senão para cima; se não couber em nenhum lado (ex.: o calendário aberto no mês e ano), usa o lado com mais espaço e rola por dentro.
    // A barra de baixo (ou a do topo) conta como borda da tela: o painel nunca fica escondido embaixo dela.
    function posicionar() {
      if (painel.hidden || folha) return; // a folha é posta pelo CSS: embaixo, na largura toda
      // Padrão único (Rodrigo, 26/11/2026): quando o campo mora numa linha do quadro (.transferencia-linha), o painel se alinha à LINHA inteira — a borda direita dele é a borda direita do quadro e a face de cima fica sempre 6 px abaixo da linha. Fora de linhas, vale o próprio campo.
      const linhaDoCampo = ancora.closest('.transferencia-linha, .compras-fieldset > .compras-campo, .form-fields[data-quadro] > label'); const r = (linhaDoCampo || ancora).getBoundingClientRect();
      // A borda direita do painel é a borda de fora do quadro que guarda a linha.
      const quadroDaLinha = linhaDoCampo && linhaDoCampo.closest('.transferencia-quadro, .compras-fieldset, .form-fields[data-quadro]'); const direita = (quadroDaLinha || linhaDoCampo || ancora).getBoundingClientRect().right;
      let topo = 8; let base = window.innerHeight - 8;
      const casca = ancora.closest('.app-screen-shell'); const barra = casca && casca.querySelector('.people-bottom-header');
      if (barra) { const b = barra.getBoundingClientRect(); if (b.height) { if (b.top > window.innerHeight / 2) base = Math.min(base, b.top - 8); else topo = Math.max(topo, b.bottom + 8); } }
      const natural = painel.scrollHeight + (painel.offsetHeight - painel.clientHeight);
      const abaixo = base - (r.bottom + 6); const acima = r.top - 6 - topo;
      let y; let altura = natural;
      // Altura padrão (Rodrigo escolheu a opção B, 26/11/2026): na Nova Transferência TODOS os painéis (data, hora, dias, anexos) começam na mesma altura da tela — 6 px abaixo do quadro laranja do valor, que fica fixo no topo — e rolam por dentro se passarem da barra de baixo.
      const quadroFixo = ancora.closest('.transferencia-tela') && ancora.closest('.transferencia-tela').querySelector('.transferencia-valor-cab');
      // Nas demais telas (Rodrigo, 26/11/2026, opção B): 6 px abaixo do cabeçalho da tela (ou 14 px do alto, com o cabeçalho oculto).
      let topoPadrao = quadroFixo ? Math.round(quadroFixo.getBoundingClientRect().bottom + 6) : 0;
      if (!topoPadrao) { const casca = ancora.closest('.app-screen-shell'); if (casca) { const cab = casca.querySelector(':scope > .panel > .head'); const rc = cab ? cab.getBoundingClientRect() : null; topoPadrao = rc && rc.height > 0 ? Math.round(rc.bottom + 6) : Math.round(casca.getBoundingClientRect().top + 14); } }
      if (topoPadrao && base - topoPadrao >= 160) { y = topoPadrao; altura = Math.min(natural, base - topoPadrao); }
      else if (natural <= abaixo) y = r.bottom + 6;
      else if (natural <= acima) y = r.top - 6 - natural;
      else if (abaixo >= acima) { altura = Math.max(120, abaixo); y = r.bottom + 6; }
      else { altura = Math.max(120, acima); y = r.top - 6 - altura; }
      painel.style.maxHeight = altura < natural ? Math.round(altura) + 'px' : '';
      painel.style.overflowY = altura < natural ? 'auto' : '';
      painel.style.top = Math.max(topo, Math.round(y)) + 'px';
      // Padrão (Rodrigo, 25/11/2026): o painel abre sempre alinhado ao canto direito do campo.
      painel.style.left = Math.max(8, Math.min(Math.round(direita - painel.offsetWidth), window.innerWidth - painel.offsetWidth - 8)) + 'px';
    }
    function abrir(sim) {
      const estava = ancora.getAttribute('aria-expanded') === 'true';
      if (painel.classList.contains('compras-folha')) mostrarFolha(painel, sim); else painel.hidden = !sim;
      ancora.setAttribute('aria-expanded', String(sim));
      document.removeEventListener('pointerdown', fora, true);
      window.removeEventListener('resize', posicionar);
      if (medidor) { medidor.disconnect(); medidor = null; }
      if (!sim) { if (estava && aoFechar) aoFechar(); return; } // aoFechar: fechou por qualquer caminho (✓, ✕, toque fora, Esc), ex.: os Horários do Agendar
      vestirFolha();
      if (cabecalhoExtra && cabecalhoExtra.pintar) cabecalhoExtra.pintar();
      if (aoAbrir) aoAbrir();
      document.addEventListener('pointerdown', fora, true);
      window.addEventListener('resize', posicionar);
      posicionar();
      // Se o conteúdo muda de altura com o painel aberto (calendário → mês e ano), reposiciona.
      if (typeof ResizeObserver === 'function') { let ultimaAltura = painel.scrollHeight; medidor = new ResizeObserver(() => { if (painel.scrollHeight !== ultimaAltura) { ultimaAltura = painel.scrollHeight; posicionar(); } }); medidor.observe(painel); [...painel.children].forEach((c) => medidor.observe(c)); }
      if (foco) focarNaFolha(foco);
    }
    painel.addEventListener('keydown', (e) => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); abrir(false); ancora.focus(); } });
    return abrir;
  }

  /**
   * Seleção por cartões (desenho escolhido pelo Rodrigo, 15/11/2026): para escolha de poucas opções com ícone, no
   * lugar de caixinhas de marcar. Cada cartão é um botão inteiro (aria-pressed): ícone no quadrado de cantos
   * arredondados, título e uma linha de detalhe, e um círculo de marcação à direita (cheio, com o "certo", quando
   * marcado: a cor não é a única indicação). A cor é a de cada opção, não a da tela.
   * opcoes: [{ id, titulo, detalhe, icone | html, cor, marcado }]; multiplo: pode marcar mais de uma (botões com
   * aria-pressed). Escolha única (multiplo: false): grupo de rádio (role=radiogroup, cartões role=radio com
   * aria-checked); marcar um desmarca os outros e tocar no marcado não desmarca.
   * Devolve o grupo; grupo.marcados() lista os ids marcados.
   */
  // desmarcavel (Rodrigo, 15/12/2026): na escolha única, tocar de novo no cartão marcado desmarca (Tipo do documento: Produto ou Serviço).
  function cartoesEscolha({ rotulo, opcoes, multiplo = true, aoMudar, desmarcavel = false }) {
    const grupo = el('div', 'compras-cartoes');
    grupo.setAttribute('role', multiplo ? 'group' : 'radiogroup');
    if (rotulo) grupo.setAttribute('aria-label', rotulo);
    const estado = multiplo ? 'aria-pressed' : 'aria-checked';
    const itens = opcoes.map((o) => {
      const b = el('button', 'compras-cartao-escolha');
      b.type = 'button';
      if (o.cor) b.style.setProperty('--cartao-cor', o.cor);
      const i = el('span', 'compras-linha-icone');
      i.setAttribute('aria-hidden', 'true');
      i.innerHTML = o.html || svg(ICONES[o.icone] || o.icone);
      const texto = el('span', 'compras-cartao-texto');
      texto.append(el('strong', null, o.titulo));
      if (o.detalhe) texto.append(el('small', null, o.detalhe));
      const marca = el('span', 'compras-cartao-marca');
      marca.setAttribute('aria-hidden', 'true');
      marca.innerHTML = '<svg viewBox="0 0 24 24"><path d="m5 12.5 4.5 4.5L19 7.5"/></svg>';
      b.append(i, texto, marca);
      if (!multiplo) b.setAttribute('role', 'radio');
      b.setAttribute(estado, String(Boolean(o.marcado)));
      b.onclick = () => {
        const ligar = multiplo || desmarcavel ? b.getAttribute(estado) !== 'true' : true;
        if (!multiplo) itens.forEach((x) => x.b.setAttribute(estado, 'false'));
        b.setAttribute(estado, String(ligar));
        if (aoMudar) aoMudar(grupo.marcados());
      };
      // Rádio pelo teclado: as setas passam de um cartão para o outro e já marcam.
      if (!multiplo) b.onkeydown = (e) => {
        const passo = ['ArrowRight', 'ArrowDown'].includes(e.key) ? 1 : ['ArrowLeft', 'ArrowUp'].includes(e.key) ? -1 : 0;
        if (!passo) return;
        e.preventDefault();
        const alvo = itens[(itens.findIndex((x) => x.b === b) + passo + itens.length) % itens.length].b;
        alvo.focus(); alvo.click();
      };
      grupo.append(b);
      return { id: o.id, b };
    });
    grupo.marcados = () => itens.filter((x) => x.b.getAttribute(estado) === 'true').map((x) => x.id);
    /** Marca por código (só escolha única), sem disparar aoMudar: serve para a tela desfazer ou refletir uma troca. */
    grupo.definir = (id) => itens.forEach((x) => x.b.setAttribute(estado, String(x.id === id)));
    return grupo;
  }

  /**
   * Botão retangular "Enviar" (aviãozinho) do cabeçalho de uma lista e o painel que ele abre — padrão único (18/11/2026,
   * Rodrigo), usado por Fornecedores, Clientes e Patrimônios: uma coluna branca estreita com a seta de fechar e as bolinhas
   * dos canais (WhatsApp, e-mail, SMS) e, ao lado, os campos do envio. O painel fica por cima da tela, preso ao botão.
   * dica: texto do botão para o leitor de tela; campos: nós antes do "Tipo de envio"; depois: nós depois dele;
   * aoCanal(id): chamado quando a pessoa toca num canal.
   */
  const CANAIS_ENVIO = [['whatsapp', 'WhatsApp'], ['email', 'E-mail'], ['sms', 'SMS']];
  /* Prazo de resposta do Enviar (o mesmo em Fornecedores, Clientes e Patrimônios). O prazo padrão é preferência deste aparelho
     (não é dado de cadastro): vem com o último prazo em dias úteis escolhido (3 enquanto ninguém trocar); "data e hora" vale só
     para aquele envio. A chave é a que Fornecedores já usava, para a preferência gravada continuar valendo. */
  const PRAZOS_RESPOSTA = [['1', '1 dia útil'], ['3', '3 dias úteis'], ['5', '5 dias úteis'], ['7', '7 dias úteis'], ['data', 'Escolher data e hora']];
  const CHAVE_PRAZO_RESPOSTA = 'cicluz-fornecedores-prazo-convite';
  /** Mensagem do Enviar: vem escrita e pode ser ajustada antes de enviar. Devolve { campo, texto() } (texto vazio volta ao padrão). */
  const MENSAGEM_ENVIO = 'Olá! Segue o link para preenchimento do seu cadastro. Por favor, confira as informações antes de enviar.';
  /**
   * Mensagem do Enviar com três jeitos (Rodrigo, 13/12/2026): digitar no quadro; "Ditar texto" (a fala vira texto no quadro, pelo
   * reconhecimento de voz do próprio navegador, que manda a voz ao Google ou à Apple); "Gravar áudio" (vai junto, pela tela de compartilhar
   * do aparelho: compartilharComAudio). Devolve { campos: [linha, botões], texto(), audio() → { blob, segundos } | null }.
   */
  function mensagemEnvio(padrao = MENSAGEM_ENVIO) {
    const caixa = el('textarea'); caixa.rows = 4; caixa.maxLength = 400; caixa.value = padrao; caixa.setAttribute('aria-label', 'Mensagem'); caixa.dataset.textoLivre = '1'; // texto como foi escrito: sem trocar para maiúscula a primeira letra de cada palavra
    const linha = campo('Mensagem', caixa);
    const aviso = el('small', 'profiles-note compras-mensagem-aviso'); aviso.setAttribute('role', 'status');
    const acoes = el('div', 'compras-mensagem-acoes');
    const pilula = (rotulo, desenho, acao) => {
      const b = el('button', 'btn acao-com-circulo compras-mensagem-botao'); b.type = 'button'; const nome = el('span', 'acao-texto', rotulo); b.append(nome);
      b.insertAdjacentHTML('beforeend', '<svg class="footer-action-icon" viewBox="0 0 24 24" aria-hidden="true">' + desenho + '</svg>');
      b.onclick = (e) => { e.preventDefault(); acao(); };
      b.nome = (x) => { nome.textContent = x; };
      return b;
    };
    const MIC = '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/>';
    const ONDA = '<path d="M3 10v4M7.5 6v12M12 3v18M16.5 7v10M21 10v4"/>'; // as barrinhas altas e baixas do som: Gravar áudio (Rodrigo, 20/12/2026; o Ditar texto ficou com o microfone)
    const PARAR = '<rect x="7" y="7" width="10" height="10" rx="2"/>';
    // Ditar: cada trecho reconhecido entra no fim do texto.
    const Reconhecer = window.SpeechRecognition || window.webkitSpeechRecognition;
    let ditado = null;
    const bDitar = pilula('Ditar texto', MIC, () => {
      if (ditado) { ditado.stop(); return; }
      if (!Reconhecer) { aviso.textContent = 'Este navegador não transforma voz em texto. Use o Chrome ou o Safari, ou digite.'; return; }
      const r = new Reconhecer(); r.lang = 'pt-BR'; r.continuous = true; r.interimResults = false;
      r.onresult = (e) => { for (let i = e.resultIndex; i < e.results.length; i++) if (e.results[i].isFinal) { caixa.value = (caixa.value.trimEnd() + ' ' + e.results[i][0].transcript.trim()).trim().slice(0, caixa.maxLength); caixa.dispatchEvent(new Event('input', { bubbles: true })); } };
      r.onerror = (e) => { aviso.textContent = e.error === 'not-allowed' ? 'Sem permissão para o microfone. Libere no navegador ou digite.' : 'O ditado parou. Toque de novo para continuar.'; };
      r.onend = () => { ditado = null; bDitar.nome('Ditar texto'); bDitar.classList.remove('gravando'); };
      try { r.start(); ditado = r; bDitar.nome('Parar ditado'); bDitar.classList.add('gravando'); aviso.textContent = 'Fale: o texto entra no fim da mensagem.'; } catch (e) { aviso.textContent = 'Não foi possível começar o ditado.'; }
    });
    // Gravar: o áudio fica só na tela até o envio (não é guardado).
    const G = window.CicluzAudioNota && window.CicluzAudioNota.gravador ? window.CicluzAudioNota.gravador() : null;
    let audio = null; let relogio = 0; let tocador = null;
    const tempo = (n) => Math.floor(n / 60) + ':' + String(n % 60).padStart(2, '0');
    const pronto = el('div', 'compras-mensagem-audio'); pronto.hidden = true;
    const bOuvir = el('button', 'compras-mensagem-audio-botao'); bOuvir.type = 'button'; bOuvir.setAttribute('aria-label', 'Ouvir o áudio');
    const PLAY = '<path d="M8 5v14l11-7z"/>'; bOuvir.innerHTML = svg(PLAY);
    const nomeAudio = el('span', 'compras-mensagem-audio-nome');
    const bTirar = el('button', 'compras-mensagem-audio-botao'); bTirar.type = 'button'; bTirar.setAttribute('aria-label', 'Tirar o áudio'); bTirar.innerHTML = svg('<path d="M6 6l12 12M18 6 6 18"/>');
    pronto.append(bOuvir, nomeAudio, bTirar);
    const pararTocar = () => { if (tocador) { tocador.pause(); URL.revokeObjectURL(tocador.src); tocador = null; } bOuvir.innerHTML = svg(PLAY); bOuvir.setAttribute('aria-label', 'Ouvir o áudio'); };
    bOuvir.onclick = (e) => {
      e.preventDefault(); if (!audio) return;
      if (tocador) { pararTocar(); return; }
      tocador = new Audio(URL.createObjectURL(audio.blob)); tocador.onended = pararTocar; tocador.play().catch(pararTocar);
      bOuvir.innerHTML = svg(PARAR); bOuvir.setAttribute('aria-label', 'Parar');
    };
    bTirar.onclick = (e) => { e.preventDefault(); pararTocar(); audio = null; pronto.hidden = true; aviso.textContent = 'Áudio tirado.'; };
    const bGravar = pilula('Gravar áudio', ONDA, async () => {
      if (G && G.gravando()) {
        clearInterval(relogio); const r = await G.parar(); bGravar.nome('Gravar áudio'); bGravar.classList.remove('gravando');
        if (!r) return;
        pararTocar(); audio = r; nomeAudio.textContent = 'Áudio ' + tempo(r.segundos); pronto.hidden = false;
        aviso.textContent = 'O áudio vai junto: no celular, ao enviar, abre a tela de compartilhar para você escolher o contato.';
        return;
      }
      if (!G || !G.suporta) { aviso.textContent = 'Gravação de áudio indisponível neste navegador.'; return; }
      try { await G.iniciar(); } catch (e) { aviso.textContent = 'Não foi possível acessar o microfone. Verifique a permissão do navegador.'; return; }
      bGravar.classList.add('gravando'); bGravar.nome('Parar ' + tempo(0)); aviso.textContent = 'Gravando… toque de novo para parar.';
      relogio = setInterval(() => bGravar.nome('Parar ' + tempo(G.segundos())), 500);
    });
    acoes.append(bDitar, bGravar);
    // Logo abaixo da linha da mensagem, dentro do mesmo quadro (a linha da mensagem tem montagem própria e não recebe mais peças).
    const extras = el('div', 'compras-mensagem-extras'); extras.append(acoes, pronto, aviso);
    return { campos: [linha, extras], texto: () => caixa.value.trim() || padrao, audio: () => audio };
  }
  /**
   * Envio com áudio (Rodrigo, 13/12/2026: "compartilhar do celular"): o link do WhatsApp, do e-mail e do SMS só leva texto, então o áudio vai
   * pela tela de compartilhar do aparelho, com o texto junto (o contato é escolhido lá). Devolve 'compartilhado' | 'cancelado' |
   * 'precisa-toque' (o aparelho pediu um toque novo: quem chamou mostra o botão "Compartilhar com o áudio") | 'baixado' (computador, que não
   * compartilha arquivo: o áudio é baixado para anexar à mão). abrirCanal(): no computador, abre o canal com o texto ANTES de baixar (baixar
   * gasta a liberação do toque e o navegador barraria a janela do canal).
   */
  async function compartilharComAudio(texto, audio, abrirCanal = () => {}) {
    const tipo = audio.blob.type || 'audio/webm';
    const arq = new File([audio.blob], 'mensagem-de-audio.' + (/mp4|m4a|aac/.test(tipo) ? 'm4a' : /ogg/.test(tipo) ? 'ogg' : 'webm'), { type: tipo });
    if (navigator.canShare && navigator.share && navigator.canShare({ files: [arq] })) {
      try { await navigator.share({ files: [arq], text: texto }); return 'compartilhado'; } catch (e) { return e && e.name === 'AbortError' ? 'cancelado' : 'precisa-toque'; }
    }
    abrirCanal();
    const a = el('a'); a.href = URL.createObjectURL(arq); a.download = arq.name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
    return 'baixado';
  }
  /** Campos do prazo. Devolve { campos, ler(), frase() }: ler() dá { tipo, dias } ou { tipo, data, hora }; frase() é o prazo por extenso, para a mensagem. */
  function prazoResposta() {
    let padrao = '3';
    try { const v = localStorage.getItem(CHAVE_PRAZO_RESPOSTA); if (PRAZOS_RESPOSTA.some(([id]) => id === v && id !== 'data')) padrao = v; } catch (e) { /* sem preferência salva */ }
    const prazo = seletor(PRAZOS_RESPOSTA, padrao);
    // Data e hora com as peças do sistema (campoData e campoHora: DD/MM/AA e HH:MM, com o calendário e a roleta), como nos cadastros (Rodrigo, 10/12/2026).
    const linhaDe = (rotulo, d, classe) => { const no = el('div', 'compras-campo ' + classe); no.append(novoIconeDoCampo(rotulo), el('span', 'compras-rotulo', rotulo), d.caixa, d.painel); return no; };
    const data = window.CicluzComprasUI.campoData({ rotulo: 'Responder até (data)' }); const hora = campoHora({ rotulo: 'Hora' });
    const dataCampo = linhaDe('Responder até (data)', data, 'compras-aniv'); const horaCampo = linhaDe('Hora', hora, 'compras-hora-linha');
    const pintar = () => { const livre = prazo.value === 'data'; dataCampo.style.display = livre ? '' : 'none'; horaCampo.style.display = livre ? '' : 'none'; };
    prazo.onchange = () => { pintar(); if (prazo.value !== 'data') { try { localStorage.setItem(CHAVE_PRAZO_RESPOSTA, prazo.value); } catch (e) { /* vale só nesta visita */ } } };
    pintar();
    const ler = () => (prazo.value === 'data' ? { tipo: 'data', data: data.valor(), hora: hora.input.value } : { tipo: 'dias-uteis', dias: Number(prazo.value) });
    const frase = () => {
      if (prazo.value !== 'data') return 'Prazo para resposta: ' + prazo.selectedOptions[0].textContent + '.';
      const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(data.valor() || '');
      const dia = m ? m[3] + '/' + m[2] + '/' + m[1] : '';
      return dia ? 'Prazo para resposta: até ' + dia + (hora.input.value ? ' às ' + hora.input.value : '') + '.' : '';
    };
    // Prazo em barra (Rodrigo, 13/12/2026): os nomes curtos cabem até no celular; o "dias úteis" vai no nome da linha.
    return { campos: [campoEmBarra('Prazo de resposta (dias úteis)', prazo, { 1: '1 dia', 3: '3 dias', 5: '5 dias', 7: '7 dias', data: 'Data e hora' }), dataCampo, horaCampo], ler, frase };
  }
  /**
   * Enviar em duas folhas (cadastro piloto de VND - Clientes, Rodrigo 10/12/2026): o botão abre a folha que sobe de baixo com o TIPO DE ENVIO
   * (WhatsApp, e-mail ou SMS, cada um uma linha com a marca redonda); escolher um abre a segunda folha, por cima, com as outras informações
   * (os campos e as ações de quem chamou). Na segunda: X volta para a primeira e o check envia pelo canal escolhido e fecha as duas.
   */
  /**
   * Padrão do cadastro (Rodrigo, 10/12/2026; piloto no cliente, levado aos outros cadastros em 11/12/2026): nome dentro do quadro: com o campo vazio e sem foco a linha fica como sempre (nome à esquerda); ao tocar ou
   * com informação, o nome encolhe para cima e a informação ocupa a linha toda. Põe a classe na raiz e devolve pintar() (chamar depois de
   * preencher por código).
   */
  /**
   * Pílula com o círculo à esquerda e o texto (Foto, Adicionar item, 3 retornos…), sozinha: a largura é a do texto ARREDONDADA PARA CIMA em passos
   * de 18 (meio da altura de 36), com o mínimo de 90 = 2,5 × 36 (Rodrigo, 15/12/2026). O CSS não arredonda largura de conteúdo: aqui se mede o
   * círculo, o vão, o texto, a folga e a borda (sem mexer no estilo para medir) e a conta vai para a variável --pilula-largura, que o CSS usa como
   * mínimo. Roda junto da repintura dos campos (abrir a janela, digitar, redesenhar); os grupos de largura igual ficam de fora.
   */
  function larguraDasPilulas(raiz) {
    raiz.querySelectorAll('.btn.acao-com-circulo:is(.acao-do-quadro, .compras-mensagem-botao):not(:is(.botoes-iguais, .compras-mensagem-acoes) > *)').forEach((b) => {
      const ic = b.querySelector(':scope > .footer-action-icon'); const tx = b.querySelector(':scope > span') || [...b.childNodes].find((x) => x.nodeType === 3 && x.textContent.trim()); if (!ic || !tx || !b.offsetParent) return;
      const c = getComputedStyle(b); const n = (v) => parseFloat(v) || 0;
      const fim = tx.nodeType === 3 ? (() => { const g = document.createRange(); g.selectNodeContents(tx); return g.getBoundingClientRect().right; })() : tx.getBoundingClientRect().right;
      const natural = fim - b.getBoundingClientRect().left + n(c.paddingRight) + n(c.borderRightWidth); // o texto começa sempre no mesmo ponto (círculo + vão): da borda esquerda ao fim do texto, mais a folga e a borda
      const alvo = Math.max(90, Math.ceil((natural - 0.5) / 18) * 18) + 'px';
      if (b.style.getPropertyValue('--pilula-largura') !== alvo) b.style.setProperty('--pilula-largura', alvo);
    });
  }
  /**
   * "Salvar e criar" (Rodrigo, 14/12/2026): Cancelar · Salvar na primeira linha e o Salvar e criar, com o +, sozinho embaixo. antes(): o que marcar
   * antes de enviar (ex.: abrir outra em branco depois de salvar). Uma peça só para todas as telas de lançamento e os modelos.
   */
  function botaoSalvarECriar(dlg, form, antes) {
    setTimeout(() => {
      const acoes = dlg.querySelector('.compras-dialog-acoes'); const salvarBtn = acoes && acoes.querySelector('button[type=submit]'); if (!salvarBtn) return;
      const b = botao('Salvar e criar', () => { if (antes) antes(); form.requestSubmit(); }, 'btn secondary acao-salvar-criar');
      b.insertAdjacentHTML('beforeend', '<svg class="footer-action-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>');
      salvarBtn.after(b); form.dispatchEvent(new Event('focusout'));
    }, 0);
  }
  /**
   * Botões do rodapé e o Foto do mesmo tamanho (Rodrigo, 15/12/2026): Cancelar, Salvar, Salvar e criar (e Voltar · Avançar nas etapas), o Foto do
   * Anexar e o Ditar texto · Gravar áudio da mensagem ficam todos com a MESMA largura, a do maior nome (círculo de 36, 12, o texto, 12) arredondada para cima em passos de 18 (meio de 36),
   * no mínimo 108 (3 x 36). A conta vai para --acao-largura do formulário, que o rodapé e o Foto usam; o texto fica no meio do espaço ao lado do círculo
   * (o nome solto vira <span> para poder centralizar).
   */
  function larguraDosBotoes(raiz) {
    const tela = raiz.closest('dialog, .view, #sector-view') || raiz;
    const bs = [...tela.querySelectorAll(':is(.compras-dialog-acoes, .compras-etapas-nav, .compras-mensagem-acoes) > .btn.acao-com-circulo, .btn.lancamento-foto')].filter((b) => b.offsetParent);
    if (!bs.length) return;
    const textoDe = (b) => {
      let n = b.querySelector(':scope > span.acao-texto, :scope > span:not([class])');
      if (!n) { const tx = [...b.childNodes].find((x) => x.nodeType === 3 && x.textContent.trim()); if (!tx) return 0; n = el('span', 'acao-texto', tx.textContent.trim()); tx.replaceWith(n); }
      n.classList.add('acao-texto'); const g = document.createRange(); g.selectNodeContents(n); return g.getBoundingClientRect().width;
    };
    const maior = Math.max(...bs.map((b) => { const c = getComputedStyle(b); return 36 + 12 + textoDe(b) + 12 + (parseFloat(c.borderLeftWidth) || 0) + (parseFloat(c.borderRightWidth) || 0); }));
    const alvo = Math.max(108, Math.ceil((maior - 0.5) / 18) * 18) + 'px';
    // na própria raiz (o formulário), que fica abaixo da caixa do padrão que dá os 126 de partida
    raiz.dataset.botoesIguais = ''; bs.forEach((b) => { if (b.parentElement.style.getPropertyValue('--acao-largura')) b.parentElement.style.removeProperty('--acao-largura'); }); // a conta antiga (layout-review) não vale aqui
    if (raiz.style.getPropertyValue('--acao-largura') !== alvo) raiz.style.setProperty('--acao-largura', alvo);
  }
  function rotuloNoCampo(raiz) {
    raiz.classList.add('padrao-cadastro');
    // Linha com chave: o toque em qualquer parte dela liga / desliga — agora é o toque na linha de todo o sistema (acaoDaLinha).
    const pintar = () => { larguraDosBotoes(raiz); larguraDasPilulas(raiz); pintarCampos(); };
    const pintarCampos = () => raiz.querySelectorAll('.compras-fieldset > .compras-campo').forEach((l) => {
      // Linha com a barra de escolha: o nome fica sempre em cima e a barra embaixo (o <select> escondido dela não "abre" a linha).
      if (l.classList.contains('compras-campo-barra')) { l.classList.remove('campo-aberto'); return; }
      // Linha de escolha com lista (conta, fornecedor): quem diz se está preenchida é o próprio resumo, não a busca da lista. Sem isto a linha ganhava e perdia
      // o 'campo-aberto' conforme o cursor entrava e saía da busca, e o bloco tremia a cada toque (Rodrigo, 14/12/2026).
      if (l.classList.contains('compras-escolha-linha')) { l.classList.remove('campo-aberto'); return; }
      // Linha de ação (Anexar…) e linha de lista com Adicionar (Horários, Repetições…): nunca abre; o arquivo escondido, a chave de conferência e a roleta escondida
      // dos Horários do Agendar não são o valor da linha.
      if (l.matches('.lancamento-linha-acao, .lancamento-lista-linha')) { l.classList.remove('campo-aberto'); return; }
      const x = l.querySelector('input:not([type=checkbox], [type=radio], [type=hidden]), select, textarea');
      l.classList.toggle('campo-aberto', Boolean(x) && (l.contains(document.activeElement) || String(x.value || '').trim() !== ''));
    });
    ['input', 'change', 'focusin', 'focusout'].forEach((ev) => raiz.addEventListener(ev, () => setTimeout(pintar)));
    pintar();
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => pintar()); // a largura das pílulas depende da letra carregada
    return pintar;
  }
  function enviarEmFolhas({ dica, campos, depois, aoCanal }) {
    const caixa = el('span', 'compras-enviar');
    let canal = '';
    const nomeDoCanal = (id) => (CANAIS_ENVIO.find((c) => c[0] === id) || [])[1] || '';
    const montarFolha = (titulo, opcoes, corpo, aoSair) => {
      const f = el('div', 'compras-folha compras-enviar-folha'); f.hidden = true;
      const cx = el('div', 'compras-folha-caixa'); cx.setAttribute('role', 'dialog'); cx.setAttribute('aria-modal', 'true'); cx.setAttribute('aria-label', titulo);
      const cab = cabecalhoFolha(titulo, opcoes); cx.append(cab, corpo); f.append(cx);
      f.addEventListener('pointerdown', (e) => { if (e.target === f) { e.preventDefault(); aoSair(); } });
      f.addEventListener('keydown', (e) => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); aoSair(); } });
      f.titulo = cab.querySelector('.compras-folha-titulo');
      return f;
    };
    const itens = el('div', 'compras-enviar-canais-folha'); itens.setAttribute('role', 'group'); itens.setAttribute('aria-label', 'Tipo de envio');
    // As outras informações no padrão das linhas do cadastro (ícone, nome dentro do quadro, data e hora nas folhas), sem a faixa colorida à esquerda.
    const detalhes = el('div', 'compras-form compras-enviar-detalhes'); const quadro = el('fieldset', 'compras-fieldset compras-sem-faixa');
    quadro.append(el('legend', null, 'Informações do envio'), ...campos); detalhes.append(quadro, ...depois); iconarLinhas(quadro); rotuloNoCampo(detalhes);
    const fecharTudo = () => { canais.hidden = true; outras.hidden = true; b.focus(); };
    // Tipo de envio em botões (Rodrigo, 13/12/2026): no largo, o botão do Novo Cliente (círculo cinza à esquerda e o nome); no estreito, só o
    // círculo com o nome embaixo. Tocar já escolhe e abre a segunda folha (sem o check).
    const pintarCanais = () => itens.replaceChildren(...CANAIS_ENVIO.map(([id, nome]) => {
      const x = el('button', 'btn acao-com-circulo compras-enviar-canal', nome); x.type = 'button'; x.setAttribute('aria-pressed', String(canal === id));
      x.insertAdjacentHTML('beforeend', '<svg class="footer-action-icon" viewBox="0 0 24 24" aria-hidden="true">' + ICONES[id] + '</svg>');
      x.onclick = () => { canal = id; pintarCanais(); abrirOutras(); };
      return x;
    }));
    const abrirOutras = () => { if (!canal) return; outras.titulo.textContent = 'Enviar por ' + nomeDoCanal(canal); outras.querySelector('.compras-folha-caixa').setAttribute('aria-label', 'Enviar por ' + nomeDoCanal(canal)); outras.hidden = false; focarNaFolha([...detalhes.querySelectorAll('[aria-checked=true], select, input, textarea')].find((x) => x.getClientRects().length && !x.disabled) || outras.querySelector('.compras-folha-botao')); /* o primeiro visível: o seletor da barra fica escondido */ };
    const canais = montarFolha(dica, { aoFechar: fecharTudo }, itens, fecharTudo);
    const voltar = () => { outras.hidden = true; (itens.querySelector('[aria-pressed=true]') || itens.firstChild).focus(); };
    const outras = montarFolha('Enviar', { aoFechar: voltar, aoConfirmar: () => { aoCanal(canal); fecharTudo(); } }, detalhes, voltar);
    const b = botaoTitulo('Enviar', dica, () => { canal = ''; pintarCanais(); outras.hidden = true; canais.hidden = false; focarNaFolha(itens.firstChild); }, ICONES.send);
    caixa.append(b, canais, outras);
    return caixa;
  }
  function botaoEnviar({ dica, campos = [], depois = [], aoCanal, emFolhas = false }) {
    if (emFolhas) return enviarEmFolhas({ dica, campos, depois, aoCanal });
    const caixa = el('span', 'compras-enviar');
    const painel = el('div', 'compras-enviar-painel');
    painel.setAttribute('role', 'dialog'); painel.setAttribute('aria-label', dica);
    const b = botaoTitulo('Enviar', dica, () => abrir(painel.hidden), ICONES.send);
    const bolinha = (rotulo, desenho, acao, classe = '') => {
      const x = el('button', 'shortcut-circle compras-redondo ' + classe);
      x.type = 'button'; x.title = rotulo; x.setAttribute('aria-label', rotulo); x.innerHTML = svg(desenho); x.onclick = acao;
      return x;
    };
    const canais = el('div', 'compras-enviar-canais'); canais.setAttribute('role', 'group'); canais.setAttribute('aria-label', 'Tipo de envio');
    const fechar = bolinha('Fechar', ICONES.voltar, () => { abrir(false); b.focus(); }, 'compras-enviar-fechar');
    canais.append(fechar, ...CANAIS_ENVIO.map(([id, nomeCanal]) => bolinha('Enviar por ' + nomeCanal, ICONES[id], () => aoCanal(id))));
    const lado = el('div', 'compras-enviar-prazo');
    const tipo = el('div', 'compras-campo');
    tipo.append(el('span', 'compras-rotulo', 'Tipo de envio'), el('small', 'profiles-note', 'Toque em WhatsApp, e-mail ou SMS, nos ícones ao lado.'));
    lado.append(...campos, tipo, ...depois);
    painel.append(canais, lado);
    const abrir = flutuante(b, painel, { foco: fechar });
    caixa.append(b, painel);
    return caixa;
  }
  /**
   * Remover um item dentro do cadastro (linha de conversão, promoção): botão redondo VERMELHO com a lixeira (23/11/2026, Zé), o padrão
   * de excluir do sistema. Redondo de propósito: a regra geral que pinta os botões retangulares das janelas na cor da tela não o pega.
   */
  function botaoRemover(rotulo, acao) {
    const b = el('button', 'shortcut-circle compras-redondo perigo compras-remover'); b.type = 'button'; b.title = rotulo; b.setAttribute('aria-label', rotulo);
    b.innerHTML = svg(ICONES.lixo); b.onclick = acao;
    return b;
  }
  /*
   * AÇÕES DE UMA LISTA DE QUADROS REPETIDOS (Rodrigo, 28/11/2026 — máquinas, custos, vigências, faixas, cargos, dias com horário diferente):
   * embaixo do quadro de cada item, FORA dele, dois botões retangulares do MESMO tamanho, um ao lado do outro, no modelo do Cancelar · Salvar:
   * "Excluir …" vazado (borda e lixeira, à esquerda) e, só no último item, "Adicionar …" cheio (o "+", à direita), na cor do cabeçalho.
   * Lista vazia: só o Adicionar, no rodapé da lista (acoes.vazio). Excluir pede um segundo toque. Sem "adicionar" (ex.: custos, que têm
   * botões de tipo), só o Excluir. Supera a linha "Tirar …" com a lixeira redonda dentro do quadro.
   * acoesDaLista({ adicionar: 'Adicionar máquina', aoAdicionar, excluir: 'Excluir máquina' }) → { vazio, item({ aoExcluir, podeExcluir }), pintar }.
   * item() devolve o rodapé do item: a tela o põe logo depois do quadro. podeExcluir: true / false / função (lida a cada pintura).
   */
  function botaoExcluirItem(rotulo, acao) {
    const b = el('button', 'btn acao-com-circulo acao-do-quadro acao-apagar compras-excluir-item'); b.type = 'button';
    const texto = el('span', null, rotulo); b.append(texto); b.setAttribute('aria-label', rotulo);
    b.insertAdjacentHTML('beforeend', '<svg class="footer-action-icon" viewBox="0 0 24 24" aria-hidden="true">' + ICONES.lixo + '</svg>');
    let confirmando = false;
    b.onclick = () => { if (!confirmando) { confirmando = true; texto.textContent = 'Toque de novo'; b.setAttribute('aria-label', rotulo + ': toque de novo para confirmar'); return; } acao(); };
    return b;
  }
  function botaoAdicionarItem(rotulo, acao) {
    // Botão de dentro do quadro (acao-do-quadro): cinza; ao passar o mouse, na cor do cabeçalho (29/11/2026, Rodrigo).
    const b = el('button', 'btn acao-com-circulo acao-do-quadro compras-adicionar-item'); b.type = 'button'; b.setAttribute('aria-label', rotulo); b.append(el('span', null, rotulo));
    b.insertAdjacentHTML('beforeend', '<svg class="footer-action-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>');
    b.onclick = acao;
    return b;
  }
  function acoesDaLista({ adicionar = '', aoAdicionar, excluir = 'Excluir', podeAdicionar }) {
    const itens = [];
    const vazio = el('div', 'compras-form-rodape compras-item-acoes so-adicionar');
    const pode = (it) => (typeof it.podeExcluir === 'function' ? it.podeExcluir() : it.podeExcluir);
    // Cada botão vai numa caixinha própria (display: contents): o layout-review.js não os junta como o par Cancelar · Salvar (que é flex à direita) e a grade os põe nas colunas.
    // podeAdicionar(): falso apaga o Adicionar (ex.: todos os dias já têm horário diferente).
    const novoAdicionar = () => { const b = botaoAdicionarItem(adicionar, aoAdicionar); b.disabled = Boolean(podeAdicionar && !podeAdicionar()); return b; };
    const caixa = (b) => { if (!b) return null; const c = el('span', 'compras-item-acao'); c.append(b); return c; };
    function pintar() {
      itens.forEach((it, k) => it.rodape.replaceChildren(...[
        pode(it) && caixa(botaoExcluirItem(it.rotulo, () => { const i = itens.indexOf(it); if (i >= 0) itens.splice(i, 1); it.rodape.remove(); it.aoExcluir(); pintar(); })),
        adicionar && k === itens.length - 1 && caixa(novoAdicionar()),
      ].filter(Boolean)));
      vazio.replaceChildren(...(adicionar && !itens.length ? [caixa(novoAdicionar())] : []));
      vazio.hidden = !vazio.childElementCount;
    }
    pintar(); // lista que nasce vazia já mostra o Adicionar
    return {
      vazio, pintar,
      item({ aoExcluir, podeExcluir = true, rotulo = excluir }) {
        const it = { rodape: el('div', 'compras-form-rodape compras-item-acoes'), aoExcluir, podeExcluir, rotulo };
        itens.push(it); pintar(); return it.rodape;
      },
    };
  }

  /* =============== Janela de escolha em árvore (peça única) =============== */
  /**
   * Janela de escolha em árvore, no mesmo desenho da lista de origem (19/11/2026, Rodrigo): cada linha tem a seta de abrir, a caixa de
   * marcar (quadrada, de cantos arredondados), o ícone com a sigla da origem (DES, MER, RET), o nome, a contagem e a situação. Serve a
   * qualquer cadastro em níveis — grupo › subgrupo › item. Morava em contratos.js; desde 23/11/2026 é a peça única do sistema.
   * nos: () => [{ id, nome, ativo, conta, folha, selecionavel (padrão: sim), sigla e cor (opcionais: as do ramo, no lugar das gerais),
 *   semEstado (não mostra "Ativo"/"Inativo"), filhos: [...] }]. A sigla do ramo também vale na busca. marcados: Set de ids. bloqueados: Map id → motivo.
   * Padrão (vários): marcar um nível marca tudo abaixo; ao confirmar grava só o nível mais alto marcado.
   * unico: escolha de UM nó (o grupo, o subgrupo ou o item), sem cascata; a árvore abre já mostrando o escolhido.
   */
  function seletorArvore({ titulo, cores, sigla, iconeFolha, rotuloBusca = 'Buscar', vazio = 'Nada cadastrado.', nos, marcados, bloqueados = new Map(), aoConfirmar, unico = false }) {
    const escolha = new Set(marcados); const abertos = new Set();
    const pais = new Map(); const porId = new Map();
    const mapear = (lista, pai) => lista.forEach((n) => { porId.set(n.id, n); if (pai) pais.set(n.id, pai.id); mapear(n.filhos || [], n); });
    mapear(nos(), null);
    const marcavel = (n) => n.selecionavel !== false && n.ativo !== false && !bloqueados.has(n.id);
    const descer = (n, fn) => (n.filhos || []).forEach((f) => { fn(f); descer(f, fn); });
    if (unico) for (const id of escolha) { let p = pais.get(id); while (p) { abertos.add(p); p = pais.get(p); } }
    else for (const id of [...escolha]) { const n = porId.get(id); if (n) descer(n, (f) => { if (marcavel(f)) escolha.add(f.id); }); }
    const compacta = () => (unico ? new Set(escolha) : new Set([...escolha].filter((id) => { let p = pais.get(id); while (p) { if (escolha.has(p)) return false; p = pais.get(p); } return true; })));
    const formatar = (n) => (typeof formatSystemName === 'function' ? formatSystemName(String(n || '')) : String(n || ''));
    const plural = (n) => n + (n === 1 ? ' item' : ' itens');
    const c0 = typeof cores === 'function' ? cores() : cores || {};
    dialogo({
      titulo, ...c0, largo: true, classe: 'compras-hier-dialogo', rotuloSalvar: 'Confirmar',
      montar: (form, janela) => {
        const busca = entrada('text', '', { placeholder: rotuloBusca, maxLength: 80, autocomplete: 'off' }); busca.setAttribute('aria-label', rotuloBusca);
        busca.addEventListener('keydown', (e) => { if (e.key === 'Enter') e.preventDefault(); });
        const resumo = el('small', 'profiles-note'); resumo.setAttribute('role', 'status'); const arvore = el('div', 'compras-hier'); arvore.setAttribute('role', 'tree');
        const contar = () => { const q = compacta().size; resumo.textContent = (q === 1 ? '1 selecionado' : q + ' selecionados') + '.'; };
        // Expandir / recolher tudo é UM botão só, redondo, na cor do cabeçalho: um toque expande tudo, o seguinte recolhe.
        const barra = el('div', 'escolha-barra'); let tudoAberto = false;
        const alternarTudo = el('button', 'compras-redondo escolha-expandir'); alternarTudo.type = 'button'; alternarTudo.innerHTML = svg('<path d="m5 9 7-6 7 6M5 15l7 6 7-6"/>');
        const pintarAlternar = () => { const r = tudoAberto ? 'Recolher tudo' : 'Expandir tudo'; alternarTudo.title = r; alternarTudo.setAttribute('aria-label', r); alternarTudo.setAttribute('aria-expanded', String(tudoAberto)); };
        alternarTudo.onclick = () => { tudoAberto = !tudoAberto; abertos.clear(); if (tudoAberto) porId.forEach((n, id) => { if ((n.filhos || []).length) abertos.add(id); }); pintarAlternar(); desenhar(); };
        pintarAlternar();
        // Na folha (cadastro piloto), como na lista da UF: a busca e o botão de expandir na MESMA linha, parados em cima; embaixo, o quadro branco
        // das opções, que é o único que rola (a contagem fica no alto dele).
        const naFolha = Boolean(janela && janela.classList.contains('compras-dialogo-folha'));
        const topo = el('div', 'escolha-barra compras-hier-topo');
        if (naFolha) { busca.classList.add('compras-lista-busca'); topo.append(busca, alternarTudo); barra.append(resumo); } else barra.append(resumo, alternarTudo);
        const casa = (no, caminho, termo) => !termo || dobrar(caminho + ' ' + (no.sigla || '') + ' ' + no.nome).includes(termo) || (no.filhos || []).some((f) => casa(f, caminho + ' ' + no.nome, termo));
        const linha = (no, nivel, caminho, termo) => {
          const filhos = (no.filhos || []).filter((f) => casa(f, caminho + ' ' + no.nome, termo)); const aberto = Boolean(termo) || abertos.has(no.id);
          const l = el('div', 'compras-hier-linha'); l.setAttribute('role', 'treeitem'); l.style.setProperty('--nivel', String(nivel));
          const seta = el('button', 'compras-hier-seta' + (aberto ? ' aberto' : '')); seta.type = 'button'; seta.innerHTML = svg('<path d="m9 6 6 6-6 6"/>'); seta.disabled = !(no.filhos || []).length;
          seta.setAttribute('aria-label', (aberto ? 'Recolher ' : 'Expandir ') + no.nome); seta.setAttribute('aria-expanded', String(aberto));
          seta.onclick = () => { if (abertos.has(no.id)) abertos.delete(no.id); else abertos.add(no.id); desenhar(); };
          const ativo = no.ativo !== false; const travado = bloqueados.has(no.id);
          // Escolha de um só: a marcação redonda com check; vários: a caixa.
          const c = entrada('checkbox'); c.className = unico ? 'compras-selecao-bolinha' : 'compras-hier-caixa'; c.checked = escolha.has(no.id) || travado; c.disabled = travado || (!ativo && !escolha.has(no.id));
          c.setAttribute('aria-label', 'Selecionar ' + no.nome);
          c.onchange = () => {
            if (unico) { escolha.clear(); if (c.checked) escolha.add(no.id); desenhar(); return; }
            if (c.checked) { escolha.add(no.id); descer(no, (f) => { if (marcavel(f)) escolha.add(f.id); }); } else { escolha.delete(no.id); descer(no, (f) => { if (!bloqueados.has(f.id)) escolha.delete(f.id); }); let p = pais.get(no.id); while (p) { escolha.delete(p); p = pais.get(p); } }
            desenhar();
          };
          if (no.selecionavel === false) { c.disabled = true; c.style.visibility = 'hidden'; }
          const ic = el('span', 'compras-hier-icone'); ic.setAttribute('aria-hidden', 'true'); if (no.cor) ic.style.setProperty('--menu-accent', no.cor); /* selo vazado: o quadradinho na cor da origem, o desenho na cor do fundo da tela */ if (no.folha && iconeFolha) ic.innerHTML = svg(iconeFolha); else ic.append(el('span', 'sigla-text', no.sigla || sigla)); // grupo e subgrupo levam a sigla da origem; o item final leva o ícone dele
          const tx = el('span', 'compras-hier-texto'); tx.append(el('b', null, no.folha ? no.nome : (no.sigla || sigla) + ' ' + formatar(no.nome)));
          const conta = no.conta != null ? no.conta : (no.filhos ? plural(no.filhos.length) : ''); if (conta) tx.append(el('small', null, conta));
          if (travado) tx.append(el('small', null, bloqueados.get(no.id)));
          l.append(seta, c, ic, tx, el('span', 'compras-hier-estado', no.semEstado ? '' : ativo ? 'Ativo' : 'Inativo'));
          return [l, ...(aberto ? filhos.flatMap((f) => linha(f, nivel + 1, caminho + ' ' + no.nome, termo)) : [])];
        };
        const desenhar = () => {
          const termo = dobrar(busca.value.trim()); const lista = nos().filter((n) => casa(n, '', termo));
          arvore.replaceChildren(barra, ...lista.flatMap((n) => linha(n, 0, '', termo)));
          if (!lista.length) arvore.append(el('p', 'profiles-note compras-hier-vazio', termo ? 'Nada encontrado.' : vazio));
          contar();
        };
        busca.addEventListener('input', desenhar);
        // A busca e a árvore ficam uma embaixo da outra, no quadro todo (não é uma linha de campo: a linha dividia a largura entre as duas).
        const box = el('div', 'compras-largo compras-hier-corpo'); box.append(naFolha ? topo : busca, arvore); form.append(box); desenhar();
      },
      salvar: () => aoConfirmar(compacta()),
    });
  }
  /**
   * Campo de escolha única em árvore (23/11/2026, Zé: no lugar dos seletores comuns de grupo e subgrupo). Parece um campo, mostra o
   * que foi escolhido e, ao tocar, abre a janela em árvore (seletorArvore, modo único). É um botão com .value (o id do nó, ou '') que
   * dispara "change" quando a escolha muda. obrigatorio: Confirmar sem nada marcado é recusado.
   * janela(atual, escolher) e texto(valor): para árvores com janela própria (áreas e setores: CicluzLocationTree.janelaUnica);
   * texto devolve o que o campo mostra, ou '' quando o valor não existe mais.
   */
  function campoArvore({ rotulo, titulo, sigla, cores, iconeFolha, rotuloBusca, vazio, nos, valor = '', textoVazio = 'Selecione', obrigatorio = false, janela, texto: textoDe }) {
    if (!janela && !textoDe) {
      // Grupos e subgrupos (mercadorias, produtos…): a lista em níveis abre na própria linha, como o Cargo (Rodrigo, 28/11/2026), e não mais na janela.
      const fmt = (n) => (typeof formatSystemName === 'function' ? formatSystemName(String(n || '')) : String(n || ''));
      const corBase = (typeof cores === 'function' ? cores() : cores || {}).cor || '';
      const converter = (lista) => lista.map((n) => ({
        id: n.id, nome: n.folha ? n.nome : fmt(n.nome),
        detalhe: [n.conta != null ? n.conta : n.filhos ? (n.filhos.length === 1 ? '1 item' : n.filhos.length + ' itens') : '', n.ativo === false ? 'Inativo' : ''].filter(Boolean).join(' · '),
        sigla: n.sigla || sigla || '', html: n.folha && iconeFolha ? iconeFolha : '', cor: n.cor || corBase,
        selecionavel: n.selecionavel !== false && n.ativo !== false, filhos: n.filhos && n.filhos.length ? converter(n.filhos) : undefined,
      }));
      const c = escolhaNaLinha({ rotulo, itens: () => converter(nos()), valor, textoVazio, vazio, rotuloBusca: rotuloBusca || 'Buscar', obrigatorio, soControle: true });
      Object.defineProperty(c, 'title', { get: () => { const r = c.querySelector('.compras-escolha-resumo b'); return r ? r.textContent : ''; } });
      return c;
    }
    const b = el('button', 'compras-arvore-campo'); b.type = 'button'; b.setAttribute('aria-haspopup', 'dialog'); b.setAttribute('aria-label', rotulo);
    const texto = el('span', 'compras-arvore-texto'); b.append(texto); b.insertAdjacentHTML('beforeend', svg('<path d="m5 9 7 7 7-7"/>'));
    let atual = valor || '';
    const achar = (lista, id) => { for (const n of lista) { if (n.id === id) return n; const f = achar(n.filhos || [], id); if (f) return f; } return null; };
    const formatar = (n) => (typeof formatSystemName === 'function' ? formatSystemName(String(n || '')) : String(n || ''));
    const pintar = () => {
      const n = atual && !textoDe ? achar(nos(), atual) : null;
      const t = textoDe ? (atual ? textoDe(atual) : '') : n ? (n.folha ? n.nome : formatar(n.nome)) : '';
      texto.textContent = t || (atual ? 'Escolha não encontrada no cadastro' : textoVazio);
      b.classList.toggle('vazio', !t); b.title = texto.textContent;
    };
    const escolher = (novo) => {
      if (!novo && obrigatorio) return 'Marque uma opção para confirmar.';
      if (novo !== atual) { atual = novo; pintar(); b.dispatchEvent(new Event('change', { bubbles: true })); }
      return undefined;
    };
    Object.defineProperty(b, 'value', { get: () => atual, set: (v) => { atual = v || ''; pintar(); } });
    b.addEventListener('click', () => (janela ? janela(atual, escolher) : seletorArvore({
      titulo, cores, sigla, iconeFolha, rotuloBusca, vazio, nos, unico: true, marcados: new Set(atual ? [atual] : []),
      aoConfirmar: (escolha) => escolher([...escolha][0] || ''),
    })));
    pintar();
    return b;
  }
  /**
   * Campo de UM local da árvore Área › Setor › Subsetor (23/11/2026, Zé): o mesmo campo do grupo, abrindo a janela de áreas, setores e
   * locais (CicluzLocationTree.janelaUnica). .value = id do nó, ou "txt:nome" para o texto antigo sem nó (aparece com o aviso).
   * Para quem grava o NOME (área do produto, filtros): campoLocal.nomeGravado(campo) devolve o nome a gravar.
   */
  function campoLocal({ rotulo, titulo, valor = '', textoVazio = 'Selecione' }) {
    const LT = window.CicluzLocationTree;
    return campoArvore({
      rotulo, valor, textoVazio,
      janela: (atual, escolher) => LT.janelaUnica({ titulo: titulo || rotulo, atual: atual.startsWith('txt:') ? '' : atual, aoEscolher: escolher }),
      texto: (v) => (v.startsWith('txt:') ? v.slice(4) + ' (sem vínculo na árvore)' : LT.caminhoDe(v)),
    });
  }
  /** Valor inicial de um campoLocal a partir de um NOME gravado: o nó com esse nome ou, sem nó, o texto antigo. */
  campoLocal.doNome = (nome) => (nome ? window.CicluzLocationTree.idPorNome(nome) || 'txt:' + nome : '');
  /** Nome a gravar a partir do campo (o do nó ou o texto antigo). */
  campoLocal.nomeGravado = (campo) => (campo.value.startsWith('txt:') ? campo.value.slice(4) : window.CicluzLocationTree.nomeDe(campo.value));
  /**
   * Árvore dos grupos de mercadorias do cadastro do S2 (MER - Grupos de Mercadorias) para o campoArvore: grupo (id "g") › subgrupo
   * (id "g|s"). Inativos só entram se forem o valor atual. produtos (opcional): lista de produtos que viram as folhas (id "prd:id");
   * os que não têm grupo do cadastro ficam em "Produtos sem grupo". soProdutos: só o produto é marcável e os ramos sem produto somem.
   */
  function arvoreGruposMercadoria(grupos, { atual = '', produtos = null, soProdutos = false } = {}) {
    const [ga, sa] = String(atual).split('|');
    const folha = (p) => ({ id: 'prd:' + p.id, nome: p.descricao, ativo: p.status !== 'inativo', folha: true, conta: 'Produto' });
    const nProd = (q) => (q === 1 ? '1 produto' : q + ' produtos');
    const arvore = grupos.filter((g) => g.ativo || g.id === ga).map((g) => {
      const subs = g.subgrupos.filter((s) => (g.ativo && s.ativo) || (g.id === ga && s.id === sa)).map((s) => {
        const itens = produtos ? produtos.filter((p) => p.grupoId === g.id && p.subgrupoId === s.id).map(folha) : null;
        return { id: g.id + '|' + s.id, nome: g.nome + ' › ' + s.nome, ativo: g.ativo && s.ativo, selecionavel: !soProdutos, ...(itens ? { filhos: itens, conta: nProd(itens.length) } : { conta: 'Subgrupo' }) };
      });
      const diretos = produtos ? produtos.filter((p) => p.grupoId === g.id && !g.subgrupos.some((s) => s.id === p.subgrupoId)).map(folha) : [];
      const contaG = (g.subgrupos.length === 1 ? '1 subgrupo' : g.subgrupos.length + ' subgrupos') + (produtos ? ' · ' + nProd(produtos.filter((p) => p.grupoId === g.id).length) : '');
      return { id: g.id, nome: g.nome, ativo: g.ativo, selecionavel: !soProdutos, conta: contaG, filhos: [...subs.filter((s) => !soProdutos || s.filhos.length), ...diretos] };
    });
    if (!produtos) return arvore;
    const semGrupo = produtos.filter((p) => !grupos.some((g) => g.id === p.grupoId)).map(folha);
    if (semGrupo.length) arvore.push({ id: 'sem-grupo', nome: 'Produtos sem grupo', ativo: true, selecionavel: false, conta: nProd(semGrupo.length), filhos: semGrupo });
    return soProdutos ? arvore.filter((g) => g.filhos.length) : arvore;
  }

  /**
   * Abre um endereço em outra aba (WhatsApp, página do fornecedor) por um link comum. Fonte única do Compras: no index.html o
   * window.open é sombreado pela function open() do script antigo (abre o modal com o endereço como título), então não serve.
   */
  function abrirFora(url) { const a = el('a'); a.href = url; a.target = '_blank'; a.rel = 'noopener noreferrer'; document.body.append(a); a.click(); a.remove(); }
  /**
   * Abre uma tela nova (React, /novo/...) a partir de um cartão do site. O "Voltar" de lá (?volta=) leva à página de cartões do grupo
   * (#/menu/grupo): quando o cartão é tocado, o endereço do site já é o da própria tela (#/menu/grupo/tela), e voltar para ele abria a
   * tela nova de novo, num vai e volta sem fim (achado em 08/12/2026). Fonte única para Compras e Produção.
   */
  function abrirTelaNova(caminho) {
    const partes = location.hash.split('/');
    const hash = partes.length > 3 ? partes.slice(0, 3).join('/') : location.hash;
    const site = location.pathname + location.search + hash;
    // O "voltar" do navegador também cai na página de cartões (replaceState não dispara a troca de tela do site).
    if (hash !== location.hash) history.replaceState(history.state, '', site);
    location.assign(caminho + (caminho.includes('?') ? '&' : '?') + 'volta=' + encodeURIComponent(site));
  }
  window.CicluzComprasUI = {
    botaoSalvarECriar,
    topoDoCartao,
    desfazerTopoDoCartao,
    avisoNoCampo,
    listaDaRevisao,
    rotuloNoCampo,
    seletorArvore, campoArvore, campoLocal, arvoreGruposMercadoria, botaoRemover,
    COR, COR_TEXTO, ICONES, svg, el, botao, dobrar, buscaRodape, cabecalhoColunas, arrastarParaRolar, botaoTitulo, pontaDaLista,
    PAUSA_DO_CHECK, DESENHO_LIMPAR, compartilharComAudio, digitarNoPainel, criarTela, atalho, secao, vazio, situacao, nota, campo, campoEmBarra, campoEmBarraDeVarios, barraDeEscolha, barraDeslizante, entrada, seletor, chips, busca, buscaFixa,
    tabela, linhaLista, infoDaLista, faixaDaLista, secaoComFaixa, umOuDoisToques, chipsDoSelect, faixaComSetas, interruptor, seletorDeItens, corOrigem, botaoAdicionarItem, mascaraPercentual, lerPercentual, bolinhasDe, legendaBolinhas, campoHora, roletaNumero, roletaDeColunas, botoesModoData, botaoDaFolha, alturaDaFolha, cabecalhoFolha, mostrarFolha, focarNaFolha, modoData: () => modoData, iconarLinhas, notaNaLinha, iconeDoCampo, campoCor, itemDeEscolha, escolhaNaLinha, barraDeLista, dialogo, confirmar, avisar, sinalizarObrigatorios, subirAoTopo, botaoEditarBloco, quadroComEditar, blocoAssociacoes, seloDoCadastro, acoesDaLista, linhasDaEtapa, revisaoDasEtapas, quadroSituacao, cartoesEscolha, flutuante, botaoEnviar, prazoResposta, mensagemEnvio, MENSAGEM_ENVIO, abrirFora, abrirTelaNova,
  };
})();
