/*
 * Transferências › Lançamentos › CNT - Transferências (25/11/2026, pedido do Washington): o formulário "Nova Transferência", refeito pelo esboço
 * dele (1ª fase, só estes campos): Valor (calculadora), Data, Origem / Saída, Destino / Entrada, Múltiplo destino e Transferência com lacre (+).
 * DESENHO (Rodrigo, 14/12/2026, "Lançamentos no padrão de referência", DESIGN_SYSTEM.md): a janela segue o Novo cliente. O valor é um cartão branco
 * colado na faixa do cabeçalho (o cartão de etapas, .stepper-anel) e a calculadora abre dentro dele; embaixo, quadros compras-fieldset com o nome
 * dentro do campo, chave em pílula, escolha curta em barra, data e contas na folha de baixo e rodapé padrão. O quadro "Anexar" vem logo depois do
 * valor, com o botão Foto na linha do título. As peças novas saem daqui para os três lançamentos de Saídas: calculadora, quadroAnexar e padrao.
 * As peças antigas (pecas: linha, quadro, secao, chave...) continuam servindo as outras telas que ainda usam a classe transferencia-tela.
 * LEITURA POR IA: não existe (PROJECT_BRAIN/11, P-66 e P-94). aoAnexarFoto é o único gancho: hoje só mostra um aviso neutro.
 *
 * Regras desta tela (pedido do Washington):
 *  - Valor: uma calculadora de teclas (0 a 9, + − × ÷ e "=") no lugar do campo de digitar. Os números entram como centavos (digitar 1, 0, 0, 0, 0 = 100,00).
 *    Cada valor (que pode ser × ou ÷ por um número inteiro) é de Notas ou de Moedas: tocar numa das duas escolhas já soma o valor ao acumulado; "+", "−" e "=" fecham o valor
 *    como Notas (sem escolha, é nota); o "=" está sempre ligado e fecha a conta. No fim fica só o TOTAL, sem distinguir nota de moeda (por dentro a tela guarda a soma de cada tipo, para quando a gravação existir).
 *  - Múltiplo destino = Sim: a caixa de Destino some e entra, na própria tela (sem abrir janela), a lista de TODAS as contas ativas (menos a de
 *    origem) com o ícone, para marcar várias.
 *  - Transferência com lacre: o "+" acrescenta uma linha de lacre embaixo do destino. O 1º clique cria a "Transferência final"; cada clique
 *    seguinte cria a "2ª", "3ª", "4ª transferência" ACIMA da final (a final sempre fica por último). Máximo de 4 (as quatro do esboço).
 *
 * TELA EM CONSTRUÇÃO: o CICLUZ ainda não tem servidor de transferências (PROJECT_BRAIN/11, P-48), então o Salvar só CONFERE o preenchimento
 * e avisa que não gravou. As contas vêm de /api/contas (ativas). Ficaram fora desta fase (saíram da tela, não estão escondidas):
 * transferência sem lacre, agendamento, tempo de confirmação.
 */
(function () {
  'use strict';
  const U = window.CicluzComprasUI; const R = window.CicluzLancamentosRegras;
  if (!U || !R) return;
  const { el, botao, campo, entrada, seletor } = U;

  const CAMINHO = 'Transferências · Contas / Locais / Lançamentos / CNT - Transferências';
  const COR_TEXTO = '#9a3412';
  const MAX_DIGITOS = 11;
  const MAX_FATOR = 6; // o número depois de × ou ÷ é uma quantidade inteira
  const LIMITE = 99999999999; // centavos (R$ 999 milhões): trava o × que estouraria
  const cor = () => (typeof menuColor !== 'undefined' && menuColor[1]) || '#f97316';
  const reais = (c) => (c < 0 ? '−' : '') + 'R$ ' + (Math.abs(c) / 100).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

  // Data no padrão do site, com o rótulo e o painel dentro do campo.
  function campoDeData(rotulo, valor = '') {
    const d = U.campoData({ rotulo, valor });
    d.no = el('div', 'compras-campo compras-data'); d.no.append(el('span', 'compras-rotulo', rotulo), d.caixa, d.painel);
    return d;
  }

  async function abrir() {
    // As contas ativas do cadastro CNT - Grupos de Contas (as mesmas do campo Grupo de Contas; Rodrigo, 28/11/2026). Antes vinham do servidor, que só tinha as de demonstração.
    const contas = typeof contasAtivas === 'function' ? contasAtivas() : [];
    if (!contas.length) return U.avisar('Nenhuma conta ativa no cadastro CNT - Grupos de Contas.');
    formulario(contas);
  }

  /**
   * A calculadora do valor. Um TERMO é um valor em dinheiro (digitado em centavos) seguido, se quiser, de × ou ÷ por números inteiros
   * (ex.: R$ 20,00 × 5). Os termos se juntam com + e −. Cada termo fechado vira uma PARCELA { c: centavos com sinal, t: 'notas' | 'moedas' }.
   * Fecham o termo: tocar em Notas ou Moedas (vale o escolhido), "+" ou "−" e "=" (valem Notas: sem escolha, é nota). O "=" fecha a conta toda.
   *
   * DESENHO (Rodrigo, 14/12/2026: "aonde está verde, colocar o branco"): o valor mora num CARTÃO BRANCO, o mesmo cartão de etapas do Novo cliente
   * (classes .stepper-cartao-wrap e .stepper-anel de compras.css: colado na faixa de 60, canto 30, a 12 das laterais, com o Fixo / Solto). A faixa
   * do cabeçalho segue na cor da origem; no cartão o valor é escuro e a cor da origem só entra nos detalhes. Tocar no valor expande, dentro do
   * cartão, Notas e Moedas (opcionais) e o teclado: teclas de 72 × 36 (54 × 36 em tela estreita), 6 entre elas, cinza paradas e na cor da origem
   * ao passar o mouse. A CONTA NÃO MUDOU (centavos, termos, parcelas, soma): só o desenho.
   *
   * opções: inicial = centavos de um lançamento já gravado (entra fechado, sem marca de notas nem de moedas); aoMudar() a cada tecla;
   * extra = nós que a tela põe embaixo do resumo (ex.: o total com juros do lançamento).
   * Devolve { no, tela, finalizar(), centavos(), travar() }: finalizar() dá { erro } ou { total, notas, moedas } em centavos.
   */
  function calculadora(rotulo, { inicial = 0, aoMudar = null, extra = [], depois = [] } = {}) {
    // base: dígitos do valor quando já se apertou × ou ÷ (senão o valor está em atual); fatores: [{ op, n }] já digitados; op: × ou ÷ esperando o número em atual.
    const est = { parcelas: inicial > 0 ? [{ c: inicial, t: '' }] : [], base: null, fatores: [], op: '', atual: '', sinal: 1, fechado: inicial > 0 };
    const inteiro = (s) => (s ? parseInt(s, 10) : 0);
    const soma = () => est.parcelas.reduce((n, p) => n + p.c, 0);
    const por = (t) => est.parcelas.filter((p) => p.t === t).reduce((n, p) => n + p.c, 0);
    const SIMBOLO = { '*': '×', '/': '÷' };
    const nome = rotulo.replace(/ *\*$/, '');
    // O valor é um botão (abre o teclado): o número à esquerda e, na ponta, o redondo da calculadora.
    const tela = el('button', 'lancamento-valor-tela'); tela.type = 'button'; tela.setAttribute('aria-expanded', 'false');
    const numero = el('span', 'lancamento-valor-numero');
    const redondo = el('span', 'lancamento-valor-redondo'); redondo.setAttribute('aria-hidden', 'true'); redondo.innerHTML = U.svg(ICONE.calculadora);
    tela.append(numero, redondo);
    const resumo = el('p', 'lancamento-valor-resumo stepper-cartao-fim'); resumo.setAttribute('role', 'status');
    // Rodapé do cartão no desenho do cartão de etapas (Rodrigo, 15/12/2026): a linha de ponta a ponta e, embaixo, as bolinhas de Notas e Moedas (como o
    // 1 e o 2 das etapas, marcadas quando a conta tem aquele tipo) e, na ponta, a conta feita e o total.
    const bolas = el('ol', 'stepper-cartao-passos lancamento-valor-tipos-bolas'); bolas.setAttribute('aria-label', 'Notas e moedas da conta');
    const rodape = el('div', 'stepper-cartao-rodape lancamento-valor-rodape'); rodape.append(bolas, resumo);
    const aviso = el('small', 'lancamento-calc-aviso'); aviso.setAttribute('role', 'alert');
    const avisar = (t) => { aviso.textContent = t; };
    const tipos = U.chips([['notas', 'Notas'], ['moedas', 'Moedas']], '', (v) => escolherTipo(v));
    // Notas e Moedas no desenho do botão de dentro do quadro (Rodrigo, 14/12/2026): círculo com o ícone à esquerda (a nota e a moeda) e o nome.
    const DESENHO_TIPO = { Notas: ICONE.dinheiro, Moedas: '<circle cx="12" cy="12" r="8.5"/><path d="M14.6 9.6c-.5-.9-1.4-1.4-2.6-1.4-1.5 0-2.5.8-2.5 1.9 0 2.5 5.2 1.3 5.2 4 0 1.1-1.1 1.9-2.7 1.9-1.2 0-2.2-.5-2.7-1.5M12 6.6v10.8"/>' };
    const decorarTipos = () => tipos.querySelectorAll('.compras-chip').forEach((b) => { if (b.querySelector('.lancamento-tipo-circulo')) return; const nomeDoTipo = b.textContent; const c = el('span', 'lancamento-tipo-circulo'); c.setAttribute('aria-hidden', 'true'); c.innerHTML = U.svg(DESENHO_TIPO[nomeDoTipo] || ''); b.textContent = ''; b.append(c, el('span', 'lancamento-tipo-nome', nomeDoTipo)); });
    tipos.classList.add('lancamento-calc-tipos'); tipos.setAttribute('aria-label', 'O valor digitado é de notas ou de moedas (opcional)');

    // O termo que está sendo digitado: { vazio } sem nada, { incompleto } com × ou ÷ sem o número, { erro }, ou { c } (centavos, sem sinal).
    function termo() {
      const dig = est.base !== null ? est.base : est.atual;
      if (!dig) return { vazio: true };
      const fatores = est.op ? (est.atual ? est.fatores.concat([{ op: est.op, n: est.atual }]) : null) : est.fatores;
      if (!fatores) return { incompleto: true };
      let c = inteiro(dig);
      for (const f of fatores) {
        const n = inteiro(f.n);
        if (f.op === '/') { if (!n) return { erro: 'Não é possível dividir por zero.' }; c = Math.round(c / n); } else c *= n;
        if (c > LIMITE) return { erro: 'Valor grande demais.' };
      }
      return { c };
    }
    const limparTermo = () => { est.base = null; est.fatores = []; est.op = ''; est.atual = ''; };
    // Fecha o termo como parcela do tipo dado. Devolve false (com aviso) se não der; true se fechou ou se não havia termo.
    function comprometer(tipo) {
      const t = termo();
      if (t.vazio) return true;
      if (t.incompleto) { avisar('Digite o número depois do ' + SIMBOLO[est.op] + '.'); return false; }
      if (t.erro) { avisar(t.erro); return false; }
      if (!t.c) { avisar('O valor não pode ser zero.'); return false; }
      est.parcelas.push({ c: est.sinal * t.c, t: tipo }); limparTermo(); est.sinal = 1; aviso.textContent = '';
      return true;
    }
    // O que a caixa mostra: o termo em andamento (ex.: "R$ 20,00 × 5"); sem termo, o total já somado.
    function textoDoTermo() {
      const dig = est.base !== null ? est.base : est.atual;
      if (!dig) return '';
      let txt = reais(inteiro(dig));
      est.fatores.forEach((f) => { txt += ' ' + SIMBOLO[f.op] + ' ' + f.n; });
      if (est.op) txt += ' ' + SIMBOLO[est.op] + ' ' + est.atual;
      return txt;
    }
    let pronta = false; // o aoMudar só vale depois de a calculadora estar montada
    const mostrar = () => {
      const txt = textoDoTermo();
      const sinal = est.sinal < 0 ? '− ' : '';
      const visto = txt ? sinal + txt : est.sinal < 0 ? '−' : est.parcelas.length ? reais(soma()) : '';
      numero.textContent = visto || 'R$ 0,00'; tela.classList.toggle('vazio', !visto); tela.setAttribute('aria-label', nome + ': ' + (visto || 'R$ 0,00') + '. Abrir a calculadora');
      const partes = [['notas', 'notas'], ['moedas', 'moedas']].filter(([t]) => por(t) !== 0).map(([t, nome]) => reais(por(t)) + ' ' + nome);
      resumo.textContent = est.parcelas.length ? (partes.length ? partes.join(' + ') + ' = ' : '= ') + reais(soma()) : 'Some notas e moedas na calculadora';
      bolas.replaceChildren(...[['notas', 'Notas'], ['moedas', 'Moedas']].map(([t, nomeT]) => { const li = el('li'); const tem = por(t) !== 0; const b = el('span', 'stepper-cartao-num' + (tem ? ' atual' : '')); b.innerHTML = U.svg(DESENHO_TIPO[nomeT]); b.title = nomeT + (tem ? ': ' + reais(por(t)) : ''); b.setAttribute('aria-label', b.title); li.append(b); return li; }));
      tipos.atualizar(''); decorarTipos();
      if (pronta && aoMudar) aoMudar();
    };
    const digito = (d) => {
      aviso.textContent = '';
      if (est.fechado) est.fechado = false; // digitar depois do "=" reabre a conta e continua
      if (est.atual.length >= (est.op ? MAX_FATOR : MAX_DIGITOS)) return;
      est.atual = (est.atual + d).replace(/^0+/, '');
      mostrar();
    };
    const apagar = () => {
      aviso.textContent = '';
      if (est.fechado) est.fechado = false; // o 1º ⌫ depois do "=" só reabre a conta
      else if (est.atual) est.atual = est.atual.slice(0, -1);
      else if (est.op) { // tira o × ou ÷ e devolve o número anterior para edição
        if (est.fatores.length) { const f = est.fatores.pop(); est.op = f.op; est.atual = f.n; } else { est.atual = est.base; est.base = null; est.op = ''; }
      } else if (est.sinal < 0) est.sinal = 1;
      else if (est.parcelas.length) { const p = est.parcelas.pop(); est.atual = String(Math.abs(p.c)); est.sinal = p.c < 0 ? -1 : 1; }
      mostrar();
    };
    // Tocar em Notas ou Moedas fecha o termo como parcela desse tipo e deixa a caixa pronta para o próximo.
    // Notas e Moedas: com um termo completo, somam o valor como notas ou moedas; em qualquer caso abrem a calculadora (tocar neles já entra nela).
    function escolherTipo(v) {
      if (!est.fechado && termo().c) comprometer(v);
      mostrar();
      mostrarPainel(true);
    }
    // + e −: fecham o termo (como notas, se nada foi escolhido) e dizem se o próximo termo soma ou subtrai.
    const mais = (sinal) => {
      aviso.textContent = '';
      if (est.fechado) est.fechado = false;
      else if (!termo().vazio) { if (!comprometer('notas')) return; }
      else if (!est.parcelas.length) { avisar('Digite um valor antes.'); return; }
      est.sinal = sinal; mostrar();
    };
    // × e ÷: o termo continua, agora com um número inteiro (a quantidade) depois do sinal.
    const vezes = (op) => {
      aviso.textContent = '';
      if (est.fechado) est.fechado = false;
      if (!est.op && est.atual) { est.base = est.atual; est.atual = ''; est.op = op; }
      else if (est.op && est.atual) { est.fatores.push({ op: est.op, n: est.atual }); est.atual = ''; est.op = op; }
      else if (est.op) est.op = op; // trocou de × para ÷ antes de digitar o número
      else { avisar('Digite um valor antes.'); return; }
      mostrar();
    };
    // "=" fecha a conta toda (o termo que está aberto entra como notas). Fica sempre ligado.
    const igual = () => {
      if (est.fechado) return;
      if (!comprometer('notas')) return;
      if (!est.parcelas.length) { avisar('Digite um valor antes.'); return; }
      est.sinal = 1; est.fechado = true; aviso.textContent = ''; mostrar(); mostrarPainel(false);
    };
    const tecla = (texto, acao, classe, rotuloAria) => {
      const b = el('button', 'lancamento-tecla' + (classe ? ' ' + classe : ''), texto); b.type = 'button'; b.onclick = acao;
      if (rotuloAria) { b.title = rotuloAria; b.setAttribute('aria-label', rotuloAria); }
      return b;
    };
    const teclado = el('div', 'lancamento-teclado');
    const d = (n) => tecla(String(n), () => digito(String(n)));
    const op = (texto, acao, nome) => tecla(texto, acao, 'operador', nome);
    teclado.append(d(7), d(8), d(9), op('÷', () => vezes('/'), 'Dividir'), d(4), d(5), d(6), op('×', () => vezes('*'), 'Multiplicar'), d(1), d(2), d(3), op('−', () => mais(-1), 'Subtrair'),
      (() => { const t = tecla('', apagar, 'apagar', 'Apagar'); t.innerHTML = U.svg('<path d="M21 5H9l-6 7 6 7h12a1 1 0 0 0 1-1V6a1 1 0 0 0-1-1ZM12.5 9.5l5 5M17.5 9.5l-5 5"/>'); return t; })(), d(0), tecla('=', igual, 'igual', 'Fechar o total'), op('+', () => mais(1), 'Somar'));
    // A calculadora só aparece quando se toca no valor; fecha ao fechar a conta com "=", no Esc, tocando de novo no valor ou tocando fora.
    const painel = el('div', 'lancamento-calc'); painel.hidden = true; painel.id = 'lancamento-calc-painel';
    painel.append(tipos, el('span', 'lancamento-calc-legenda', 'Toque em Notas ou Moedas para fechar o valor. Sem escolha, conta como Notas.'), teclado, aviso);
    tela.setAttribute('aria-controls', painel.id);
    // Tocar fora do cartão do valor também fecha a calculadora (o que já foi digitado fica como está).
    const fora = (e) => { if (!cartao.isConnected) document.removeEventListener('pointerdown', fora); else if (!cartao.contains(e.target)) mostrarPainel(false); };
    const mostrarPainel = (sim) => { painel.hidden = !sim; tela.setAttribute('aria-expanded', String(sim)); document.removeEventListener('pointerdown', fora); if (sim) document.addEventListener('pointerdown', fora); };
    tela.addEventListener('click', () => mostrarPainel(painel.hidden));
    // Teclado do computador: números, Backspace, + − * / (x também multiplica), N e M (Notas e Moedas) e "=" (ou Enter, que não envia o formulário).
    // Digitar com a calculadora fechada abre. Espaço e Enter (fechada) abrem pelo clique do próprio botão.
    const ATALHOS = { '+': () => mais(1), '-': () => mais(-1), '*': () => vezes('*'), x: () => vezes('*'), X: () => vezes('*'), '/': () => vezes('/'), n: () => escolherTipo('notas'), N: () => escolherTipo('notas'), m: () => escolherTipo('moedas'), M: () => escolherTipo('moedas') };
    tela.addEventListener('keydown', (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key === 'Escape' && !painel.hidden) { mostrarPainel(false); e.preventDefault(); e.stopPropagation(); return; }
      if (e.key === ' ' || (e.key === 'Enter' && painel.hidden)) { mostrarPainel(painel.hidden); e.preventDefault(); return; }
      if (/^[0-9]$/.test(e.key)) { mostrarPainel(true); digito(e.key); }
      else if (e.key === 'Backspace') apagar();
      else if (e.key === '=' || e.key === 'Enter') igual();
      else if (ATALHOS[e.key]) ATALHOS[e.key]();
      else return;
      e.preventDefault();
    });
    // O cartão branco: o selo com o nome do valor e o Fixo / Solto em cima; o valor; o resumo; e, aberto, Notas e Moedas e o teclado.
    const no = el('div', 'stepper-wrap stepper-wrap--etapa stepper-cartao-wrap stepper-anel-wrap lancamento-valor-wrap');
    const cartao = el('div', 'stepper-cartao stepper-anel lancamento-valor'); cartao.setAttribute('role', 'group'); cartao.setAttribute('aria-label', nome);
    const selo = el('span', 'stepper-cartao-selo'); selo.innerHTML = U.svg(ICONE.dinheiro); selo.append(el('span', null, rotulo));
    const fixar = window.CicluzStepper && window.CicluzStepper.botaoFixar ? window.CicluzStepper.botaoFixar(no) : null;
    cartao.append(selo, ...(fixar ? [fixar] : []), tela, ...extra, painel, rodape, ...depois); no.append(cartao);
    if (fixar) { fixar.pintar(); requestAnimationFrame(fixar.pintar); }
    mostrar(); pronta = true;
    return {
      no,
      tela,
      // Troca o valor por um total já fechado (ex.: "Aplicar o valor dos itens"): entra como se fosse digitado e fechado com "=".
      definir(c) { if (tela.disabled || !(c > 0)) return; est.parcelas = [{ c, t: 'notas' }]; limparTermo(); est.sinal = 1; est.fechado = true; aviso.textContent = ''; mostrar(); },
      // Só vale o valor FECHADO com "=" (o que está sendo digitado, sem fechar, não conta).
      finalizar() {
        if (!est.fechado) {
          const aberto = est.atual || est.base !== null || est.parcelas.length;
          if (aberto && !tela.disabled) mostrarPainel(true); // a mensagem pede o "=": o teclado volta à vista (a conta não muda)
          return aberto ? { erro: 'Clique em = para fechar o valor.' } : { total: 0 };
        }
        return { total: soma(), notas: por('notas'), moedas: por('moedas') };
      },
      // O que está à vista, para a prévia da tela: o já somado mais o termo completo que ainda está aberto. Não substitui o finalizar().
      centavos() { const t = termo(); return soma() + (t.c ? est.sinal * t.c : 0); },
      // Lançamento que não pode ser alterado: o valor fica só para ler.
      travar() { tela.disabled = true; mostrarPainel(false); },
    };
  }

  /* Padrão de listas agrupadas (estilo Apple): um título por assunto e, embaixo, um quadro com uma linha por campo (nome à esquerda, valor à direita). */
  const linha = (rotulo, ...controles) => { const l = el('div', 'transferencia-linha'); l.append(el('span', 'transferencia-linha-rotulo', rotulo), ...controles); return l; };
  // Linha com um campo: o nome fica dentro da linha (à esquerda) e tocar nele leva ao campo. É uma div (o rótulo padrão do sistema força espaçamento e fonte).
  const linhaDe = (rotulo, controle) => {
    const l = el('div', 'transferencia-linha'); const nome = el('span', 'transferencia-linha-rotulo', rotulo);
    controle.classList.add('transferencia-linha-controle'); controle.setAttribute('aria-label', rotulo.replace(' *', ''));
    l._aoTocar = () => controle.focus(); // o toque na linha (U, acaoDaLinha) leva ao campo
    l.append(nome, controle); return l;
  };
  // Tocar em QUALQUER ponto da linha (data, hora, dias) abre o painel do campo, não só na caixinha. Se o painel já estava aberto, o toque na linha só o fecha (o fechamento por toque fora acontece antes do clique).
  function abreAoTocarNaLinha(linhaEl, input, painel) {
    let estavaAberto = false;
    linhaEl.addEventListener('pointerdown', (e) => { estavaAberto = !painel.hidden && !painel.contains(e.target); });
    linhaEl._aoTocar = () => { if (estavaAberto) { estavaAberto = false; return; } input.focus(); input.click(); }; // chamado pelo toque na linha (U)
    linhaEl.classList.add('transferencia-linha-abre');
    return linhaEl;
  }
  const quadro = (...linhas) => { const q = el('div', 'transferencia-quadro'); q.append(...linhas); return q; };
  const secao = (titulo, ...filhos) => { const s = el('section', 'transferencia-secao'); s.append(...(titulo ? [el('h4', 'transferencia-secao-titulo', titulo)] : []), ...filhos); return s; };

  /*
   * PEÇAS DO PADRÃO DE REFERÊNCIA (Rodrigo, 14/12/2026: "as bordas, a altura das linhas, o campo de data, no mesmo padrão"). As telas de
   * lançamento (Nova Despesa, Nova Mercadoria, Nova Retirada e Nova Transferência) usam o formulário do Novo cliente: quadro = fieldset
   * .compras-fieldset com o título na legend; linha = .compras-campo com o nome DENTRO do campo (U.rotuloNoCampo); chave em pílula
   * (U.quadroSituacao); escolha curta em barra (U.campoEmBarra); data na folha que sobe de baixo (U.campoData). Nenhuma medida mora aqui: vêm do
   * escopo .padrao-piloto / .padrao-cadastro de compras.css. As linhas são sempre FILHAS DIRETAS do quadro (é o que as regras do padrão casam).
   * As peças antigas logo acima (linha, linhaDe, quadro, secao: "linha por linha") continuam servindo às telas que ainda não passaram ao padrão.
   */
  const padrao = {
    quadro: (titulo, ...linhas) => { const q = el('fieldset', 'compras-fieldset compras-largo'); q.append(el('legend', null, titulo), ...linhas.filter(Boolean)); return q; },
    // Troca as linhas do quadro, guardando o título.
    repor: (q, ...linhas) => { q.replaceChildren(q.querySelector(':scope > legend'), ...linhas.filter(Boolean)); U.iconarLinhas(q); },
    campo: (rotulo, controle, dica) => campo(rotulo, controle, dica),
    linha: (rotulo, ...controles) => { const l = el('div', 'compras-campo'); l.append(el('span', 'compras-rotulo', rotulo), ...controles); U.iconarLinhas(l); return l; },
    // Selo do menu (Rodrigo, 16/12/2026): o sinal e o $ brancos no quadrado da cor da origem, o mesmo desenho do menu principal (−$ despesas,
    // ±$ transferências...). Entra no lugar do ícone da linha: Origem −$ e Destino +$ em laranja, DES - Grupos de Despesas −$ em vermelho.
    seloDoMenu: (linha, sinal, cor) => {
      const SINAL = { mais: 'M6.5 8.5v7M3 12h7', menos: 'M3 12h7', mais_menos: 'M6.5 4v7M3 7.5h7M3 16.5h7' };
      const selo = el('span', 'compras-campo-icone lancamento-selo-menu'); selo.setAttribute('aria-hidden', 'true'); selo.style.setProperty('--selo-cor', cor);
      selo.innerHTML = U.svg('<path d="' + SINAL[sinal] + '"/><path d="M17 3.5v17M20.2 7.2H16a2.6 2.6 0 0 0 0 5.2h2a2.6 2.6 0 0 1 0 5.2H13.4"/>');
      const nome = linha.classList.contains('account-status') ? linha.firstElementChild : null; // a chave: o ícone mora dentro do bloco do nome
      if (nome) { const velhoDaChave = nome.querySelector(':scope > .compras-campo-icone'); if (velhoDaChave) velhoDaChave.remove(); nome.prepend(selo); return linha; }
      const velho = linha.querySelector(':scope > .compras-campo-icone'); if (velho) velho.replaceWith(selo); else linha.insertBefore(selo, linha.querySelector(':scope > .compras-rotulo') || linha.firstChild);
      return linha;
    },
    // As contas do cadastro CNT - Grupos de Contas com o ícone de cada uma (o mesmo da lista do cadastro), por nome como o resto da tela.
    itensDeContas: (nomes) => nomes.map((nome) => { const d = (typeof accountDetails !== 'undefined' && accountDetails[nome]) || {}; let html = '';
      if (typeof paintAccountIcon === 'function') { const s = el('span'); paintAccountIcon(s, d.icon, '#f97316'); html = s.innerHTML; }
      return { id: nome, nome: typeof formatFinancialName === 'function' ? formatFinancialName(nome) : nome, detalhe: 'Conta ativa', ...(html ? { html } : { sigla: 'CNT' }), cor: d.color || '#f97316' }; }),
    // Linha só de leitura: o nome e, na ponta, o texto.
    leitura: (rotulo, texto) => { const v = el('span', 'lancamento-linha-valor', texto); const l = padrao.linha(rotulo, v); l.valor = v; return l; },
    // Data e hora: um toque em qualquer ponto da linha abre a folha (Rodrigo, 15/12/2026), não só o campo.
    data: (rotulo, valor = '') => { const d = U.campoData({ rotulo, valor }); d.no = padrao.linha(rotulo, d.caixa, d.painel); d.no.classList.add('compras-aniv'); abreAoTocarNaLinha(d.no, d.input, d.painel); return d; },
    /* Transferências de retorno (Rodrigo, 16/12/2026), a mesma na Transferência e no modelo: a linha "Retornos" com o Adicionar na ponta; cada toque cria
       "Retorno 1", "Retorno 2"…, cada um com a chave C/lacre · S/lacre (com lacre, o número na própria linha) e a lixeira. O próximo nasce IGUAL ao
       anterior (com ou sem lacre; o primeiro, sem). Se o anterior está com lacre e sem o número, não adiciona: avisa e leva o cursor ao número.
       Havendo retornos, o nome vira a contagem e abre e recolhe a lista; tocar fora do bloco recolhe. lista: [{ com, numero }] (a tela lê dali). */
    /* Ações pela setinha (Rodrigo, 20/12/2026; supera a lixeira sempre à vista), nos retornos, nas cláusulas e nas listas (Horários, Repetições, vídeos):
       a setinha no canto (a 6 da borda) faz sair da lateral escondida os redondos de 36, primeiro Editar (quando há aoEditar) e depois Excluir, cinza; ao
       passar o mouse ou tocar, o Excluir fica vermelho e o Editar na cor do cabeçalho. O texto da linha não sai do lugar. A setinha de novo recolhe.
       nome: o que se edita ou exclui ("retorno 1 (-)"). */
    acoesPelaSeta(nome, { aoExcluir, aoEditar }) {
      const redondo = (classe, titulo, desenho, acao) => { const b = el('button', 'shortcut-circle compras-redondo ' + classe); b.type = 'button'; b.title = titulo; b.setAttribute('aria-label', titulo); b.innerHTML = U.svg(desenho); b.onclick = (e) => { e.stopPropagation(); acao(); }; return b; };
      const gaveta = el('span', 'acoes-seta-gaveta'); gaveta.inert = true;
      if (aoEditar) gaveta.append(redondo('acoes-seta-editar', 'Editar ' + nome, ICONE.editar, aoEditar));
      gaveta.append(redondo('lancamento-retorno-excluir', 'Excluir ' + nome, ICONE.lixeira, aoExcluir));
      const seta = el('button', 'acoes-seta-botao'); seta.type = 'button'; seta.innerHTML = U.svg('<path d="m15 6-6 6 6 6"/>');
      const ponta = el('span', 'acoes-seta-ponta'); ponta.append(gaveta, seta);
      const marcar = (abre) => { ponta.classList.toggle('aberta', abre); gaveta.inert = !abre; seta.setAttribute('aria-expanded', String(abre)); seta.setAttribute('aria-label', (abre ? 'Recolher' : 'Mostrar') + (aoEditar ? ' editar e excluir: ' : ' a lixeira: ') + nome); seta.title = seta.getAttribute('aria-label'); };
      seta.onclick = (e) => { e.stopPropagation(); marcar(!ponta.classList.contains('aberta')); }; marcar(false);
      return ponta;
    },
    retornos(titulo, lista, repintar) {
      // Nome de cada retorno (Rodrigo, 16/12/2026): o último da lista é SEMPRE "Retorno último (-)" (um só também é o último); havendo dois ou mais, o
      // primeiro é "Retorno primeiro (-)" e os do meio levam o número da posição ("Retorno 2 (-)"…).
      // (Rodrigo, 16/12/2026, revisto) sempre o número da posição; o primeiro leva também "primeiro" e o último "último" (um só é o último).
      const nomeDoRetorno = (k, n) => 'Retorno ' + (k + 1) + (k === n - 1 ? ' último' : '') + ' (-)'; // só o último leva o texto (Rodrigo, 16/12/2026)
      const quadro = padrao.quadro(titulo); let abertos = false;
      const adicionar = () => {
        const ult = lista[lista.length - 1];
        if (ult && ult.com && !String(ult.numero || '').trim()) { abertos = true; desenhar(lista.length - 1); U.avisar('Insira o lacre do ' + nomeDoRetorno(lista.length - 1, lista.length) + ' antes de adicionar o próximo.'); return; }
        lista.push({ com: ult ? ult.com : false, numero: '' }); abertos = true; desenhar(lista[lista.length - 1].com ? lista.length - 1 : undefined);
      };
      const linha = padrao.linhaAdicionar('Retorno (-)', 'Adicionar', adicionar, () => { abertos = !abertos; desenhar(); });
      linha.botao.setAttribute('aria-label', 'Adicionar retorno');
      quadro.append(linha);
      document.addEventListener('click', (e) => { if (!abertos || !quadro.isConnected || quadro.contains(e.target) || !e.target.isConnected) return; abertos = false; desenhar(); });
      function desenhar(focar, semRepintar) {
        const n = lista.length; if (!n) abertos = false;
        linha.contar(n, abertos, 'Retorno (-)', 'Retornos (-)');
        if (n) linha.querySelector('.compras-rotulo').textContent = (n === 1 ? 'Retorno ' : 'Retornos ') + n + ' (-)'; // em cima, o mesmo padrão: o nome e depois o número
        quadro.querySelectorAll('.lancamento-retorno').forEach((x) => x.remove());
        let foco = null;
        if (abertos) lista.forEach((r, k) => {
          const rotulo = nomeDoRetorno(k, lista.length);
          const l = padrao.lacre(rotulo, r, (v) => { l.pintar(); if (v) l.campo.focus(); }); l.classList.add('lancamento-retorno');
          if (r.com && focar === k) foco = l.campo;
          l.querySelector('.account-status-row').after(padrao.acoesPelaSeta(rotulo.toLowerCase(), { aoExcluir: () => { lista.splice(k, 1); desenhar(); } }));
          quadro.append(l);
        });
        U.iconarLinhas(quadro); if (repintar && !semRepintar) repintar();
        if (foco) foco.focus();
      }
      quadro.desenhar = desenhar; desenhar(undefined, true); return quadro; // a 1ª pintura não chama a repintura (a tela ainda está montando)
    },
    /* Linha de lacre (Rodrigo, 14/12/2026), a mesma na transferência, em cada retorno e nos modelos: a chave C/lacre · S/lacre e, com lacre, o número na
       PRÓPRIA linha (sem linha nova). Vazio, mostra o exemplo na ponta; com o cursor ou preenchido, o nome encolhe para cima ("… Nº") e o número fica embaixo.
       guarda: { com, numero } (a tela lê dali). */
    lacre(nome, guarda, aoChavear) {
      const l = padrao.chave(nome, guarda.com, ['C/lacre', 'S/lacre'], (v) => { guarda.com = v; aoChavear(v); }); l.classList.add('lancamento-lacre');
      const titulo = l.querySelector('span'); const caixaDaChave = l.querySelector('.account-status-row');
      // O nome numa caixa própria: encolhido em cima do número, corta com reticências antes da chave em vez de passar por baixo dela (celular pequeno).
      const nomeTxt = el('span', 'lancamento-lacre-nome'); nomeTxt.append(titulo.lastChild); titulo.append(nomeTxt);
      const campo = entrada('text', guarda.numero, { placeholder: 'Ex.: 001', maxLength: 100 }); campo.classList.add('lancamento-lacre-numero'); campo.setAttribute('aria-label', (/^Lacre\b/.test(nome) ? 'Nº do lacre' : 'Nº do lacre do ' + nome.toLowerCase()));
      const pintar = () => { nomeTxt.textContent = guarda.com ? (/^Lacre\b/.test(nome) ? nome + ' Nº *' : nome + ' · Lacre Nº *') : nome; l.classList.toggle('tem-valor', guarda.com && campo.value.trim() !== ''); if (guarda.com) { if (!campo.isConnected) caixaDaChave.before(campo); } else campo.remove(); };
      campo.addEventListener('input', () => { guarda.numero = campo.value; pintar(); });
      l.pintar = pintar; l.campo = campo; pintar(); return l;
    },
    /* Linha de lista com "Adicionar" (Rodrigo, 15/12/2026), no desenho do Anexar + Foto: o ícone, o nome ("Retornos", "Lacres") e, na ponta direita da
       MESMA linha, o botão "Adicionar …" do tamanho do rodapé. Havendo itens, o nome vira a contagem ("3 retornos") e tocar nele abre e recolhe a lista. */
    linhaAdicionar(rotulo, textoBotao, aoAdicionar, aoAlternar) {
      const l = el('div', 'compras-campo lancamento-anexar-linha lancamento-lista-linha');
      const nome = el('span', 'compras-rotulo', rotulo);
      const b = el('button', 'btn acao-com-circulo lancamento-foto lancamento-adicionar'); b.type = 'button'; b.append(el('span', null, textoBotao));
      b.insertAdjacentHTML('beforeend', '<svg class="footer-action-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>'); b.onclick = aoAdicionar;
      // Expandir / Recolher (Rodrigo, 16/12/2026), o mesmo do Anexar documentos: o texto e a setinha antes do Adicionar; aparece quando há itens na lista.
      const seta = el('button', 'lancamento-anexo-seta'); seta.type = 'button'; seta.hidden = true; const setaTexto = el('span', null, 'Expandir'); seta.append(setaTexto); seta.insertAdjacentHTML('beforeend', U.svg('<path d="m6 9 6 6 6-6"/>'));
      seta.onclick = (e) => { e.stopPropagation(); alternar(); };
      const botoes = el('div', 'lancamento-anexar-botoes'); botoes.append(seta, b); l.append(nome, botoes); U.iconarLinhas(l);
      let tem = false; const alternar = () => { if (tem) aoAlternar(); };
      // Toque no resto da linha: com itens, expande / recolhe (como o nome); vazia, adiciona.
      l._aoTocar = () => (tem ? alternar() : b.click());
      nome.addEventListener('click', alternar); nome.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); alternar(); } });
      l.contar = (n, aberto, singular, plural) => {
        tem = n > 0; nome.textContent = tem ? n + ' ' + (n === 1 ? singular : plural) : rotulo;
        if (tem) { nome.setAttribute('role', 'button'); nome.tabIndex = 0; nome.setAttribute('aria-expanded', String(aberto)); } else { nome.removeAttribute('role'); nome.removeAttribute('tabindex'); nome.removeAttribute('aria-expanded'); }
        l.classList.toggle('tem-itens', tem); l.classList.toggle('aberto', tem && aberto);
        seta.hidden = !tem; seta.classList.toggle('aberto', tem && aberto); setaTexto.textContent = tem && aberto ? 'Recolher' : 'Expandir'; seta.title = setaTexto.textContent; seta.setAttribute('aria-expanded', String(tem && aberto)); seta.setAttribute('aria-label', rotulo + ': ' + setaTexto.textContent.toLowerCase());
      };
      l.botao = b; return l;
    },
    // Hora no mesmo desenho da data (Rodrigo, 15/12/2026): tocar em qualquer parte da linha abre a roleta embaixo, dentro do bloco, e a linha sobe a 1/5.
    hora: (rotulo, valor = '') => { const h = U.campoHora({ rotulo, valor }); h.no = padrao.linha(rotulo, h.caixa, h.painel); h.no.classList.add('compras-aniv'); abreAoTocarNaLinha(h.no, h.input, h.painel); return h; },
    chave: (titulo, ligada, textos, aoMudar, dica = '') => U.quadroSituacao(titulo, ligada, { textos, aoMudar, dica }),
    // Linha com uma ação na ponta: o nome, um texto curto (resumo) e o botão redondo de 36; tocar em qualquer ponto da linha aciona o botão.
    linhaDeAcao(rotulo, desenho, nomeDaAcao, acao) {
      const b = el('button', 'shortcut-circle compras-redondo'); b.type = 'button'; b.title = nomeDaAcao; b.setAttribute('aria-label', nomeDaAcao); b.innerHTML = U.svg(desenho); if (acao) b.onclick = acao;
      const resumo = el('span', 'lancamento-linha-valor'); const ponta = el('div', 'lancamento-linha-ponta'); ponta.append(resumo, b);
      const l = padrao.linha(rotulo, ponta); l.classList.add('lancamento-linha-acao');
      l._aoTocar = () => { if (!b.disabled) b.click(); }; // o toque na linha (U) aciona o botão da ponta
      return { no: l, botao: b, resumo, ponta };
    },
    // Escolha curta em barra (U.campoEmBarra). A barra não desenha opção de valor vazio; quando a escolha tem o "sem" (Sem juros, Sem desconto), ele
    // entra como opção de verdade e por dentro viaja com a marca SEM: para quem lê (.value), continua ''. Devolve a peça com .no, .value, 'change' e .disabled.
    // comValor (Rodrigo, 14/12/2026): a linha de cima é igual à de um campo comum (60) e a barra, de 24, fica logo abaixo, a 12 das laterais e do fundo.
    // Nesse modo a escolha que tem o "sem" abre sem marca (por dentro continua ''). Só a marcação mostra o escolhido (15/12/2026): o nome não repete
    // o texto da opção. Toda barra desmarca: tocar de novo na marcada deixa a barra toda cinza.
    barra(rotulo, opcoes, valor = '', aoMudar = null, vazioTexto, comValor = false) {
      const SEM = '(sem)'; const temSem = vazioTexto !== undefined;
      const para = (v) => (temSem && (v === '' || v == null) ? SEM : String(v)); const de = (v) => (v === SEM ? '' : v);
      const sel = seletor([...(temSem ? [[SEM, vazioTexto]] : []), ...opcoes], para(valor));
      if (comValor && temSem && (valor === '' || valor == null)) sel.selectedIndex = -1;
      const no = U.campoEmBarra(rotulo, sel, undefined, Object.fromEntries(opcoes.filter((o) => Array.isArray(o) && o[2]).map((o) => [o[0], o[2]]))); no.querySelector('.compras-barra-escolha').classList.add('barra-24'); /* o 3º item da opção é o desenho próprio dela (opcional) */ // toda barra de escolha com 24 de altura (Rodrigo, 15/12/2026)
      if (comValor) no.classList.add('barra-com-valor'); // nome numa linha e a barra embaixo
      // Só a marcação mostra o escolhido (Rodrigo, 15/12/2026): o nome não repete o texto da opção. Toda barra desmarca: tocar de novo na opção marcada
      // deixa a barra toda cinza (sem escolha). O listener na captura chega antes do clique da própria opção.
      no.addEventListener('click', (e) => { const b = e.target.closest('.compras-barra-opcao'); if (!b || b.disabled || b.getAttribute('aria-checked') !== 'true') return; e.stopPropagation(); sel.selectedIndex = -1; sel.dispatchEvent(new Event('change')); }, true);
      const peca = {
        no,
        get value() { return de(sel.value); },
        set value(v) { const n = para(v); if (sel.value !== n) { sel.value = n; sel.dispatchEvent(new Event('change')); } },
        set disabled(sim) { no.querySelectorAll('button').forEach((b) => { b.disabled = sim; }); },
        addEventListener: (ev, fn) => sel.addEventListener(ev, fn),
        setAttribute: () => {},
      };
      if (aoMudar) sel.addEventListener('change', () => aoMudar(peca.value));
      return peca;
    },
  };

  /* Ícones no traço fino do sistema. */
  const ICONE = {
    mic: '<path d="M12 3a3 3 0 0 0-3 3v6a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3ZM5 11a7 7 0 0 0 14 0M12 18v3"/>',
    audio: '<path d="M9 18V6l10-2v12M9 18a3 3 0 1 1-3-3 3 3 0 0 1 3 3Zm10-2a3 3 0 1 1-3-3 3 3 0 0 1 3 3Z"/>',
    video: '<path d="M3 7h12v10H3zM15 11l6-3v8l-6-3"/>',
    imagem: '<path d="M4 5h16v14H4zM4 16l4-4 4 4 3-3 5 5M9 9h.01"/>',
    clipe: '<path d="m21 11-8.5 8.5a5 5 0 0 1-7-7L14 4a3.5 3.5 0 0 1 5 5l-8.5 8.5a2 2 0 0 1-3-3L15 7"/>',
    fechar: '<path d="M6 6l12 12M18 6 6 18"/>',
    baixo: '<path d="m5 9 7 7 7-7"/>',
    lixeira: '<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>',
    editar: '<path d="m4 20 4-.8L19 8l-3-3L5 16zM14.5 6.5l3 3"/>', // o lápis das ações da linha (createFinancialActions), par da lixeira
    texto: '<path d="M5 6h14M5 10h14M5 14h9M5 18h6"/>',
    local: '<path d="M12 21s-6-5.6-6-11a6 6 0 0 1 12 0c0 5.4-6 11-6 11Z"/><circle cx="12" cy="10" r="2.2"/>',
    mais: '<path d="M12 5v14M5 12h14"/>',
    camera: '<path d="M3 7h12v10H3zM15 11l6-3v8l-6-3"/><circle cx="9" cy="12" r="1.6"/>',
    documento: '<path d="M6 3h8l4 4v14H6zM14 3v4h4M9 12h6M9 16h6"/>',
    foto: '<path d="M4 8h3.5l1.5-2.5h6L16.5 8H20v11H4z"/><circle cx="12" cy="13.2" r="3.4"/>',
    calculadora: '<rect x="5" y="3" width="14" height="18" rx="2.5"/><path d="M8.5 7.5h7M8.5 12h.01M12 12h.01M15.5 12h.01M8.5 16h.01M12 16h.01M15.5 16h.01"/>',
    dinheiro: '<rect x="3" y="6" width="18" height="12" rx="2"/><circle cx="12" cy="12" r="2.6"/><path d="M6.5 9.5v.01M17.5 14.5v.01"/>',
  };
  const selo = (nome) => { const s = el('span', 'transferencia-linha-icone'); s.setAttribute('aria-hidden', 'true'); s.innerHTML = U.svg(ICONE[nome]); return s; };
  const tamanho = (b) => (b < 1024 * 1024 ? Math.max(1, Math.round(b / 1024)) + ' KB' : (b / 1024 / 1024).toFixed(1).replace('.', ',') + ' MB');
  const hora24 = (t) => /^([01]\d|2[0-3]):[0-5]\d$/.test(t);

  /** Botão redondo de excluir: cinza em repouso, vermelho ao tocar ou passar (o + em círculo faz o mesmo, na cor do cabeçalho). */
  function botaoExcluir(rotulo, acao, icone = 'lixeira') {
    const b = el('button', 'transferencia-circulo transferencia-circulo-excluir'); b.type = 'button'; b.title = rotulo; b.setAttribute('aria-label', rotulo); b.innerHTML = U.svg(ICONE[icone]); b.onclick = acao;
    return b;
  }
  /** Chave de ligar e desligar com texto ao lado (Sim/Não, Com lacre/Sem lacre). Devolve só a linha da chave, no tamanho da linha do quadro. */
  function chave(titulo, ligada, textos, aoMudar) {
    return U.quadroSituacao(titulo, ligada, { textos, aoMudar }).querySelector('.account-status-row');
  }
  /** Linha que abre algo para baixo: o nome, um resumo e a seta; aria-expanded diz se está aberto. */
  function linhaQueAbre(rotulo, aoToque) {
    const b = el('button', 'transferencia-linha transferencia-linha-acao'); b.type = 'button'; b.setAttribute('aria-expanded', 'false');
    const resumo = el('span', 'transferencia-linha-valor'); const seta = el('span', 'transferencia-seta'); seta.setAttribute('aria-hidden', 'true'); seta.innerHTML = U.svg(ICONE.baixo);
    b.append(el('span', 'transferencia-linha-rotulo', rotulo), resumo, seta); b.onclick = aoToque;
    return { no: b, resumo, abrir: (sim) => { b.setAttribute('aria-expanded', String(sim)); b.classList.toggle('aberto', sim); } };
  }

  /**
   * Tempo de aceite (Sim/Não). Com Sim, abre "Contar em": Dias, Horas ou Dias e horas.
   *  - Dias: um número inteiro (1, 2, 3…) com − e + ao lado; o texto acompanha ("1 dia", "2 dias").
   *  - Horas: o campo de hora hh:mm (com o relógio).
   *  - Dias e horas: os dois juntos ("1 dia e 04:30").
   * Uma linha de resumo diz como ficou. Só diz QUANTO tempo; a regra de quando o aceite vale está em PROJECT_BRAIN/11 (P-51).
   */
  function opcaoAceite(titulo, { noPadrao = false } = {}) { // noPadrao: as linhas no desenho do Novo cliente, filhas diretas do quadro (Nova Transferência)
    const MAX_DIAS = 365;
    const MODOS = [['dias', 'Dias'], ['horas', 'Horas'], ['ambos', 'Dias e horas']];
    const estadoAc = { sim: false, modo: 'dias', dias: '1' };
    const hora = noPadrao ? padrao.hora('Horas (hh:mm)') : U.campoHora({ rotulo: 'Horas (hh:mm)', valor: '' });
    const linhaHora = noPadrao ? hora.no : abreAoTocarNaLinha(linha('Horas (hh:mm)', hora.caixa, hora.painel), hora.input, hora.painel);
    // Dias: − e + ou, tocando no campo, a roleta (o mesmo painel da hora) que rola e mostra a quantidade de dias.
    const roleta = U.roletaNumero({ rotulo: 'Dias', titulo: 'Dias', min: 1, max: MAX_DIAS, valor: '1' });
    const diasInput = roleta.input; diasInput.classList.add('transferencia-dias-input');
    const passo = (rotulo, icone, delta) => { const b = el('button', noPadrao ? 'shortcut-circle compras-redondo' : 'transferencia-circulo'); b.type = 'button'; b.title = rotulo; b.setAttribute('aria-label', rotulo); b.innerHTML = U.svg(icone); b.onclick = () => { roleta.definir((roleta.valor() || 0) + delta); }; b.addEventListener('contextmenu', (e) => e.preventDefault()); return b; }; // toque demorado no − e no + não abre o menu do navegador (Copiar · Selecionar tudo)
    const menos = passo('Menos um dia', '<path d="M5 12h14"/>', -1); const maisUm = passo('Mais um dia', ICONE.mais, 1);
    let linhaDias;
    if (noPadrao) { const caixaDias = el('div', 'lancamento-dias'); caixaDias.append(diasInput, menos, maisUm); linhaDias = padrao.linha('Dias', caixaDias, roleta.painel); linhaDias.classList.add('compras-aniv'); }
    else { linhaDias = linhaDe('Dias', diasInput); linhaDias.append(roleta.painel); abreAoTocarNaLinha(linhaDias, diasInput, roleta.painel); linhaDias.append(menos, maisUm); }
    diasInput.addEventListener('input', () => { estadoAc.dias = diasInput.value; resumir(); });
    hora.input.addEventListener('input', () => resumir()); hora.input.addEventListener('change', () => resumir());
    const resumo = el('p', 'transferencia-aceite-resumo'); resumo.setAttribute('role', 'status');
    const linhaResumo = el('div', noPadrao ? 'lancamento-linha-nota' : 'transferencia-linha transferencia-linha-resumo'); linhaResumo.append(resumo);
    const aoTrocarModo = (v) => { if (estadoAc.modo === v) return; estadoAc.modo = v; desenhar(); };
    // Tocar de novo na opção marcada desmarca (Rodrigo, 14/12/2026): o nome volta ao tamanho normal e as linhas de dias e horas somem; o Salvar pede a escolha.
    const modos = noPadrao ? padrao.barra('Contar em', MODOS, 'dias', aoTrocarModo, undefined, true) : U.chips(MODOS, 'dias', aoTrocarModo);
    const linhaModo = noPadrao ? modos.no : linha('Contar em', modos);
    const aoChavear = (v) => { estadoAc.sim = v; desenhar(); if (v) (estadoAc.modo === 'horas' ? hora.input : diasInput).focus(); };
    const cabeca = noPadrao ? padrao.chave(titulo, false, ['Sim', 'Não'], aoChavear) : linha(titulo, chave(titulo, false, ['Sim', 'Não'], aoChavear));
    const caixa = noPadrao ? cabeca : el('div', 'transferencia-opcao'); if (!noPadrao) caixa.append(cabeca);
    let postas = [];
    const nDias = () => parseInt(estadoAc.dias, 10) || 0;
    const textoDias = () => nDias() + (nDias() === 1 ? ' dia' : ' dias');
    function resumir() {
      const h = hora24(hora.input.value) ? hora.input.value : '';
      const m = estadoAc.modo;
      const partes = [];
      if (m !== 'horas') partes.push(nDias() ? textoDias() : 'informe os dias');
      if (m !== 'dias') partes.push(h || 'informe as horas');
      resumo.textContent = 'Aceite em ' + partes.join(' e ') + '.';
    }
    function desenhar() {
      const m = estadoAc.modo;
      const linhas = estadoAc.sim ? (m ? [linhaModo, ...(m !== 'horas' ? [linhaDias] : []), ...(m !== 'dias' ? [linhaHora] : []), linhaResumo] : [linhaModo]) : [];
      // No padrão as linhas entram logo depois da chave, no próprio quadro; no "linha por linha", dentro da caixa da opção.
      if (noPadrao) { postas.forEach((l) => l.remove()); postas = linhas; cabeca.after(...linhas); } else { caixa.replaceChildren(cabeca, ...linhas); modos.atualizar(m); }
      resumir();
    }
    return {
      no: caixa,
      valor: () => ({ sim: estadoAc.sim, modo: estadoAc.modo, dias: nDias(), hora: hora.input.value }),
      // Devolve o texto do erro (e leva o foco ao campo) ou '' quando está certo.
      conferir() {
        if (!estadoAc.sim) return '';
        const m = estadoAc.modo;
        if (!m) return 'Escolha em que contar o tempo de aceite: dias, horas ou dias e horas.';
        if (m !== 'horas' && (nDias() < 1 || nDias() > MAX_DIAS)) { diasInput.focus(); return 'Informe os dias do tempo de aceite (de 1 a ' + MAX_DIAS + ').'; }
        if (m !== 'dias' && !hora24(hora.input.value)) { hora.input.focus(); return 'Informe as horas do tempo de aceite (hh:mm).'; }
        return '';
      },
    };
  }

  /**
   * Anexos: uma linha ("Anexos", o resumo e o + em círculo cinza) que, ao tocar, abre um painel flutuante no MESMO padrão do calendário e da hora
   * (mesma largura, mesma caixa, fecha tocando fora ou com Esc). O painel tem as opções (Gravar áudio, Gravar vídeo, Anexar áudio, Anexar vídeo,
   * Anexar imagem e Anexar documento), cada uma com o nome à esquerda e o ícone redondo à direita; ao tocar ou passar, o círculo fica laranja.
   * Gravar áudio troca o painel pelo gravador do sistema (audio-nota.js), dentro do próprio anexo; "Anexar gravação" põe o áudio na lista.
   * Gravar vídeo abre a câmera no celular (no computador, o seletor de arquivos). Cada anexo vira uma linha com ícone ou miniatura, nome, tamanho e remover.
   * Tudo fica só na tela por enquanto (a transferência ainda não é gravada).
   */
  function blocoAnexos({ so = null, noPadrao = false, por = null, aoMudar = null } = {}) { // so: só estas opções (ex.: ['imagem', 'documento'] na prova da atividade da Agenda); noPadrao, por e aoMudar: uso do quadroAnexar (linhas no desenho do Novo cliente, postas pelo quadro)
    const anexos = [];
    const lista = el('div', 'transferencia-anexos');
    const resumo = el('span', 'transferencia-linha-valor');
    let abre; let ancora;
    if (noPadrao) {
      // No padrão, a linha "Anexar outros" tem o + redondo de 36 na ponta; a folha das opções sobe de baixo.
      const l = padrao.linhaDeAcao('Anexar outros', ICONE.mais, 'Anexar outros: abrir as opções'); abre = l.no; ancora = l.botao;
    } else {
      // A seta diz que a linha abre outra área (um submenu); lá dentro estão os botões que ativam cada função.
      const seta = el('span', 'transferencia-seta'); seta.setAttribute('aria-hidden', 'true'); seta.innerHTML = U.svg('<path d="m9 5 7 7-7 7"/>');
      abre = el('button', 'transferencia-linha transferencia-linha-acao'); abre.type = 'button';
      abre.append(el('span', 'transferencia-linha-rotulo', 'Anexar'), resumo, seta); ancora = abre;
    }
    // No padrão o áudio grava direto pela opção "Áudio" da folha (gravarNaOpcao, abaixo); o gravador com tela é só do desenho antigo.
    const audio = !noPadrao && window.CicluzAudioNota ? window.CicluzAudioNota.criar({ rotulo: '', classe: 'transferencia-audio', aoSalvar: 'a transferência' }) : null;
    const painel = el('div', 'compras-escolha-painel compras-aniv-painel compras-data-painel transferencia-anexos-painel');
    painel.setAttribute('aria-label', 'Anexar');
    const vistaMenu = el('div', 'transferencia-anexos-vista'); const vistaAudio = el('div', 'transferencia-anexos-vista');
    painel.append(vistaMenu, vistaAudio);
    const abrirPainel = U.flutuante(ancora, painel);
    const resumir = () => { resumo.textContent = anexos.length ? anexos.length + (anexos.length === 1 ? ' anexo' : ' anexos') : 'Nenhum'; if (aoMudar) aoMudar(anexos); };
    function vista(qual) { vistaMenu.hidden = qual !== 'menu'; vistaAudio.hidden = qual !== 'audio'; if (!painel.hidden) abrirPainel(true); }

    function adicionar(item, icone, nomeArquivo, detalhe) {
      const tirar = () => { if (item.url) URL.revokeObjectURL(item.url); if (item.gravacao && audio) audio.limpar(); anexos.splice(anexos.indexOf(item), 1); item.linha.remove(); resumir(); };
      let l;
      if (noPadrao) {
        // Linha do quadro: o ícone do tipo, o nome com o tamanho embaixo e, na ponta, a miniatura (imagem) e o remover redondo do sistema.
        l = el('div', 'compras-campo lancamento-anexo');
        const ic = el('span', 'compras-campo-icone'); ic.setAttribute('aria-hidden', 'true'); ic.innerHTML = U.svg(ICONE[icone]);
        const nome = el('span', 'compras-rotulo', nomeArquivo); nome.append(el('small', null, detalhe));
        const ponta = el('div', 'lancamento-linha-ponta');
        if (icone === 'imagem' && item.url) { const m = el('img', 'lancamento-anexo-img'); m.src = item.url; m.alt = ''; ponta.append(m); }
        ponta.append(U.botaoRemover('Remover ' + nomeArquivo, tirar));
        l.append(ic, nome, ponta);
      } else {
        l = el('div', 'transferencia-linha transferencia-anexo');
        const miniatura = icone === 'imagem' && item.url ? el('img', 'transferencia-anexo-img') : selo(icone);
        if (icone === 'imagem' && item.url) { miniatura.src = item.url; miniatura.alt = ''; }
        const nome = el('span', 'transferencia-anexo-nome', nomeArquivo); nome.append(el('small', null, detalhe));
        l.append(miniatura, nome, botaoExcluir('Remover ' + nomeArquivo, tirar, 'fechar'));
      }
      item.linha = l; anexos.push(item); if (por) por(l); else lista.append(l); resumir();
    }
    // depois(arquivos): chamado quando os arquivos entram (o botão Foto usa para o ponto de encaixe da leitura por IA).
    function escolher(aceita, icone, camera, depois) {
      const entradaArq = el('input'); entradaArq.type = 'file'; entradaArq.accept = aceita; entradaArq.multiple = !camera;
      if (camera) entradaArq.setAttribute('capture', 'environment');
      entradaArq.onchange = () => { const arquivos = [...entradaArq.files]; arquivos.forEach((f) => adicionar({ arquivo: f, url: URL.createObjectURL(f), foto: Boolean(depois) }, icone, f.name, tamanho(f.size))); if (depois && arquivos.length) depois(arquivos); };
      entradaArq.click();
    }

    /* Opção "Áudio" da folha no padrão (Rodrigo, 15/12/2026): tocar começa a gravar e o ícone vira as ondas da voz, mexendo enquanto grava; tocar de
       novo para e põe a gravação na lista. A folha fica aberta durante a gravação. */
    let gravador = null; let relogio = null; let opcaoAudio = null;
    const tempo = (s) => Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
    async function gravarNaOpcao() {
      const nome = opcaoAudio.querySelector('.acao-texto');
      if (gravador && gravador.gravando()) {
        clearInterval(relogio); const r = await gravador.parar();
        opcaoAudio.classList.remove('gravando'); opcaoAudio.setAttribute('aria-pressed', 'false'); nome.textContent = 'Áudio';
        if (r) { adicionar({ gravacao: true, url: URL.createObjectURL(r.blob), blob: r.blob }, 'mic', 'Gravação de áudio', tempo(r.segundos)); abrirPainel(false); }
        return;
      }
      gravador = gravador || (window.CicluzAudioNota && window.CicluzAudioNota.gravador ? window.CicluzAudioNota.gravador() : null);
      if (!gravador || !gravador.suporta) { U.avisar('Gravação de áudio indisponível neste navegador.'); return; }
      try { await gravador.iniciar(); } catch (e) { U.avisar('Não foi possível acessar o microfone. Verifique a permissão do navegador.'); return; }
      opcaoAudio.classList.add('gravando'); opcaoAudio.setAttribute('aria-pressed', 'true');
      const contar = () => { nome.textContent = 'Gravando ' + tempo(gravador.segundos()); }; contar(); relogio = setInterval(contar, 500);
    }
    const ONDAS = '<span class="anexo-ondas" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></span>';
    const DOCUMENTOS = '.pdf,.doc,.docx,.xls,.xlsx,.ods,.odt,.csv,.txt,application/pdf';

    // Vista do menu: as opções. No padrão (Rodrigo, 15/12/2026), sete: Foto (câmera), Imagem (galeria), Vídeo, Áudio (grava direto), Documento, Texto
    // e Localização. Texto e Localização ainda são só o desenho: avisam e não anexam nada. No desenho antigo, as seis de antes.
    const soDesenho = (nome) => () => U.avisar(nome + ': ainda é só o desenho, nada é anexado.');
    const OPCOES = noPadrao ? [
      ['foto', 'Foto', () => escolher('image/*', 'imagem', true)],
      ['imagem', 'Imagem', () => escolher('image/*', 'imagem')],
      ['video', 'Vídeo', () => escolher('video/*', 'video')],
      ['mic', 'Áudio', () => gravarNaOpcao(), true],
      ['documento', 'Documento', () => escolher(DOCUMENTOS, 'documento')],
      ['texto', 'Texto', soDesenho('Texto')],
      ['local', 'Localização', soDesenho('Localização')],
    ].filter(([icone]) => !so || so.includes(icone)) : [
      ['mic', 'Gravar áudio', () => { vista('audio'); }, true],
      ['camera', 'Gravar vídeo', () => escolher('video/*', 'video', true)],
      ['audio', 'Anexar áudio', () => escolher('audio/*', 'audio')],
      ['video', 'Anexar vídeo', () => escolher('video/*', 'video')],
      ['imagem', 'Anexar imagem', () => escolher('image/*', 'imagem')],
      ['documento', 'Anexar documento', () => escolher(DOCUMENTOS, 'documento')],
    ].filter(([icone]) => !so || so.includes(icone));
    const opcao = ([icone, titulo, acao, ficaAberto]) => {
      const aoToque = () => { if (!ficaAberto) abrirPainel(false); acao(); };
      // No padrão (Rodrigo, 15/12/2026): no celular, o ícone redondo com o nome embaixo; na tela maior, a pílula do Foto (círculo à esquerda e o nome).
      if (noPadrao) {
        const b = el('button', 'anexo-opcao'); b.type = 'button'; b.onclick = aoToque;
        const c = el('span', 'anexo-icone'); c.setAttribute('aria-hidden', 'true'); c.innerHTML = U.svg(ICONE[icone]) + (icone === 'mic' ? ONDAS : '');
        b.append(c, el('span', 'acao-texto', titulo));
        if (icone === 'mic') { opcaoAudio = b; b.classList.add('anexo-opcao-audio'); b.setAttribute('aria-pressed', 'false'); }
        return b;
      }
      const b = el('button', 'transferencia-linha transferencia-folha-op'); b.type = 'button';
      const c = el('span', 'transferencia-circulo transferencia-circulo-grande'); c.setAttribute('aria-hidden', 'true'); c.innerHTML = U.svg(ICONE[icone]);
      b.append(el('span', 'transferencia-linha-rotulo', titulo), c);
      b.onclick = aoToque;
      return b;
    };
    if (noPadrao) { const itens = el('div', 'lancamento-acoes anexo-opcoes'); itens.append(...OPCOES.map(opcao)); vistaMenu.append(itens); }
    else vistaMenu.append(el('p', 'transferencia-folha-titulo', 'Anexar'), quadro(...OPCOES.map(opcao)));

    // Vista do gravador: voltar, o gravador do sistema e o botão que põe a gravação na lista.
    const voltar = el('button', 'transferencia-folha-titulo transferencia-anexos-voltar'); voltar.type = 'button'; voltar.textContent = '‹ Anexar'; voltar.onclick = () => vista('menu');
    const anexarGravacao = botao('Anexar gravação', () => {
      if (!audio) return;
      if (audio.gravando()) return U.avisar('Pare a gravação antes de anexar.');
      if (!audio.temNovo()) return U.avisar('Grave um áudio antes de anexar.');
      const antiga = anexos.find((x) => x.gravacao); if (antiga) { antiga.linha.remove(); anexos.splice(anexos.indexOf(antiga), 1); }
      adicionar({ gravacao: true }, 'mic', 'Gravação de áudio', 'gravada agora');
      abrirPainel(false); vista('menu');
    }, 'btn');
    if (!noPadrao) vistaAudio.append(voltar, el('p', 'transferencia-folha-titulo', 'Gravar áudio'), ...(audio ? [audio.no, anexarGravacao] : [el('p', 'profiles-note', 'Gravação indisponível neste navegador.')]));
    vista('menu');
    const aoAbrir = () => { if (painel.hidden) vista('menu'); abrirPainel(painel.hidden); };
    if (noPadrao) ancora.onclick = aoAbrir; else abre.onclick = aoAbrir;
    resumir();
    if (noPadrao) return { abre: OPCOES.length ? abre : null, painel, audio: { gravando: () => Boolean(gravador && gravador.gravando()) }, anexos, escolher };
    const no = el('div', 'transferencia-opcao'); no.append(abre, painel, lista);
    return { no, audio, anexos };
  }

  /**
   * PONTO DE ENCAIXE DA LEITURA POR IA (Rodrigo, 14/12/2026: "quando já anexa a foto, já preenche os campos automáticos: a data do documento, os
   * itens, o nome do fornecedor"). A leitura está DESLIGADA: falta decidir provedor, chave e custo (PROJECT_BRAIN/11, P-66; Configurações ›
   * Leitura por IA, acessos/ia-leitura.js). Esta é a ÚNICA função chamada quando uma foto entra pelo botão Foto. Hoje ela só avisa: não lê,
   * não inventa e não simula preenchimento. Quando a leitura existir, é aqui que ela recebe os arquivos e devolve os campos à tela.
   * contexto: { status (a linha de aviso do quadro, role=status), tela ('despesas' | 'mercadorias' | 'transferencia') }.
   */
  const AVISO_FOTO = 'Foto anexada. O preenchimento automático liga quando a Leitura por IA for configurada.';
  function aoAnexarFoto(arquivos, contexto) {
    if (contexto && contexto.status) contexto.status.textContent = arquivos && arquivos.length ? AVISO_FOTO : '';
  }

  /**
   * Quadro "Anexar" (Rodrigo, 14/12/2026): o PRIMEIRO quadro do lançamento, logo depois do cartão do valor. Na linha do título, na ponta direita,
   * o botão em pílula "Foto" (círculo de 36 com a câmera): abre a câmera do aparelho ou a escolha de imagem e põe a foto na lista de anexos.
   * As outras formas de anexar que a tela já tinha continuam: as linhas que a tela passar (linhas) e as opções de "Outros anexos" (so; [] = nenhuma).
   * Devolve { no, anexos, audio }.
   */
  function quadroAnexar({ so = null, linhas = [], tela = '', rotulo = 'Anexar foto', naLinha = null } = {}) { // rotulo: o nome do tópico; naLinha: peça (barra de escolha) na frente do nome
    const status = el('p', 'profiles-note lancamento-foto-aviso'); status.setAttribute('role', 'status');
    const bloco = blocoAnexos({ so, noPadrao: true, por: (l) => status.before(l), aoMudar: (lista) => { if (!lista.some((a) => a.foto)) status.textContent = ''; } });
    const foto = el('button', 'shortcut-circle compras-redondo lancamento-foto'); foto.type = 'button'; foto.title = 'Abrir a câmera ou escolher uma imagem';
    foto.innerHTML = U.svg(ICONE.foto);
    foto.dataset.principal = ''; // a linha do Anexar foto tem a câmera como ação (a barra da linha, quando há, tem as opções dela)
    foto.onclick = () => bloco.escolher('image/*', 'imagem', true, (arquivos) => aoAnexarFoto(arquivos, { status, tela }));
    // Primeira linha do quadro (Rodrigo, 15/12/2026): o clipe na cor da origem, "Anexar foto" e, na ponta da MESMA linha, só o botão redondo da câmera
    // (36, como o +). A segunda linha é "Anexar outros" com o + (a folha das outras opções): o quadro tem duas linhas.
    const linhaAnexar = el('div', 'compras-campo lancamento-anexar-linha'); const botoes = el('div', 'lancamento-anexar-botoes'); botoes.append(foto);
    const clipe = el('span', 'compras-campo-icone'); clipe.setAttribute('aria-hidden', 'true'); clipe.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true">' + ICONE.clipe + '</svg>';
    linhaAnexar.append(clipe, el('span', 'compras-rotulo', rotulo), ...(naLinha ? [naLinha] : []), botoes); if (naLinha) linhaAnexar.classList.add('com-barra');
    foto.setAttribute('aria-label', rotulo + ': foto');
    const no = padrao.quadro('Anexar', linhaAnexar, ...linhas, bloco.abre, status); no.classList.add('lancamento-anexar');
    if (bloco.abre) bloco.abre.append(bloco.painel); // a folha mora na linha que a abre (como a da data): solta no quadro ela não ia para o pé da tela
    return { no, anexos: bloco.anexos, audio: bloco.audio, foto };
  }

  function formulario(contas) {
    const estado = { multiplo: false, lacre: { com: false, numero: '' }, retornos: [] };
    U.dialogo({
      titulo: 'Nova Transferência', subtitulo: CAMINHO, largo: true, padrao: true, classe: 'compras-form-padrao lancamento-tela', cor: cor(), corTexto: COR_TEXTO, rotuloSalvar: 'Salvar',
      montar: (form, dlg) => {
        /* Valor (calculadora no cartão branco), anexos e data */
        const calc = calculadora('Valor da transferência *');
        const anexos = quadroAnexar({ tela: 'transferencia' });
        const dataTransf = padrao.data('Data Lançamento *', R.diaNegocio(new Date()));

        /* Origem e destino (um só, ou várias contas com Múltiplo destino): a escolha na linha do sistema (U.escolhaNaLinha), que no padrão abre
           na folha que sobe de baixo, com a busca, o ícone CNT, o nome e a situação. */
        const itensDe = (lista) => padrao.itensDeContas(lista);
        // Só as contas liberadas para quem entrou (Rodrigo, 16/12/2026): na Origem as marcadas com − ou ±, no Destino as com + ou ±.
        const doLado = (lista, lado) => (window.CicluzHierarquia && window.CicluzHierarquia.filtrarContas ? window.CicluzHierarquia.filtrarContas(lista, lado) : lista);
        const candidatas = () => contas.filter((n) => n !== origem.value);
        const origem = U.escolhaNaLinha({ rotulo: 'CNT Origem (-) *', itens: () => itensDe(doLado(contas, 'o')), textoVazio: 'Selecione', vazio: 'Nenhuma conta liberada para você. O administrador libera em Acesso por Tela › Cadastros Geral › CNT - Grupos de Contas.', rotuloBusca: 'Buscar conta' });
        const destino = U.escolhaNaLinha({ rotulo: 'CNT Destino (+) *', itens: () => itensDe(doLado(candidatas(), 'd')), textoVazio: 'Selecione', vazio: 'Nenhuma conta liberada para você. O administrador libera em Acesso por Tela › Cadastros Geral › CNT - Grupos de Contas.', rotuloBusca: 'Buscar conta' });
        const variasContas = U.escolhaNaLinha({ rotulo: 'CNT Destinos (+) *', itens: () => itensDe(doLado(candidatas(), 'd')), valor: [], textoVazio: 'Escolher', vazio: 'Nenhuma conta liberada para você. O administrador libera em Acesso por Tela › Cadastros Geral › CNT - Grupos de Contas.', rotuloBusca: 'Buscar conta', varios: true });
        padrao.seloDoMenu(origem, 'menos', '#f97316'); padrao.seloDoMenu(destino, 'mais', '#f97316'); padrao.seloDoMenu(variasContas, 'mais', '#f97316'); // −$ sai, +$ entra
        // A conta de origem não pode ser destino: ao trocar a origem, sai do destino (e das várias) se estava lá.
        origem.addEventListener('change', () => {
          const lista = candidatas();
          if (destino.value && !lista.includes(destino.value)) destino.value = '';
          variasContas.value = variasContas.value.filter((n) => lista.includes(n));
        });

        /* Lacre da transferência normal: Com lacre ou Sem lacre; com lacre, pede o número na própria linha (padrao.lacre). */
        const linhaDeLacre = padrao.lacre;
        const lacreNormal = linhaDeLacre('Lacre Destino (+)', estado.lacre, (v) => { lacreNormal.pintar(); if (v) lacreNumero.focus(); });
        const lacreNumero = lacreNormal.campo;

        /* Transferências de retorno: a peça padrao.retornos (o próximo nasce igual ao anterior; com lacre, só adiciona depois do número). */
        const quadroRetornos = padrao.retornos('Transferência/Retorno', estado.retornos, () => repintar());

        /* Opções: Múltiplo destino e Tempo de aceite */
        const linhaMultiplo = padrao.chave('Múltiplos CNT Destinos (+)', false, ['Sim', 'Não'], (v) => { estado.multiplo = v; mostrar(); }); padrao.seloDoMenu(linhaMultiplo, 'mais', '#f97316'); // o mesmo ícone do destino (Rodrigo, 19/12/2026)
        const aceite = opcaoAceite('Tempo de aceite', { noPadrao: true });
        const quadroTransf = padrao.quadro('Transferência');
        function mostrar() { padrao.repor(quadroTransf, dataTransf.no, origem, estado.multiplo ? variasContas : destino, linhaMultiplo, lacreNormal); repintar(); }

        // Observação no padrão da Nova Mercadoria (Rodrigo, 14/12/2026): a pergunta "Tem observação"; com Sim, o quadro do Enviar (texto, Ditar texto e Gravar áudio). O áudio é só de tela.
        const obsMsg = U.mensagemEnvio(''); const obsCaixa = obsMsg.campos[0].querySelector('textarea'); obsCaixa.maxLength = 500; obsCaixa.setAttribute('aria-label', 'Observação'); obsCaixa.placeholder = 'Ex.: Suprimento CX1 — reforço de troco';
        obsMsg.campos[0].querySelector('.compras-rotulo').textContent = 'Observação';
        let temObs = false; const quadroObs = padrao.quadro('Observação');
        const chaveObs = padrao.chave('Tem observação', false, ['Sim', 'Não'], (sim) => { temObs = sim; pintarObs(); if (sim) obsCaixa.focus(); });
        const pintarObs = () => { padrao.repor(quadroObs, chaveObs, ...(temObs ? obsMsg.campos : [])); U.iconarLinhas(quadroObs); form.dispatchEvent(new Event('focusout')); };
        const obs = { get value() { return temObs ? obsCaixa.value : ''; } };
        // As linhas que entram depois (número do lacre, retornos, tempo de aceite) pedem a repintura do nome dentro do campo.
        const repintar = () => form.dispatchEvent(new Event('focusout'));
        subirAoAbrir(form);
        // Valor em cima (cartão branco colado na faixa); depois, um assunto por quadro: anexar, a transferência, o retorno, as opções e a observação.
        const corpo = el('div', 'compras-etapa');
        corpo.append(anexos.no, quadroTransf, quadroRetornos, padrao.quadro('Opções', aceite.no), quadroObs); pintarObs();
        if (!contas.length) corpo.append(el('p', 'profiles-error', 'Nenhuma conta ativa cadastrada. Cadastre as contas em Transferências › Cadastros Geral.'));
        // O aviso fica embaixo dos botões do rodapé: o vão do último bloco aos botões é 60 (Rodrigo, 15/12/2026).
        const avisoObra = U.nota('Tela em construção: a transferência ainda não é gravada. O Salvar confere o preenchimento.');
        setTimeout(() => { const ac = [...dlg.querySelectorAll('.compras-dialog-acoes')].pop(); if (ac) ac.after(avisoObra); else corpo.append(avisoObra); }, 0);
        form.append(calc.no, corpo);
        mostrar(); quadroRetornos.desenhar();

        U.botaoSalvarECriar(dlg, form); // por ora só confere, como o Salvar
        return { dataTransf, origem, destino, variasContas, calc, estado, obs, lacreNumero, aceite, anexos };
      },
      salvar: async (c) => {
        const e = c.estado;
        if (!c.dataTransf.valor()) return c.dataTransf.input.value ? 'Data da transferência inválida. Use DD/MM/AA.' : 'Informe a data da transferência.';
        if (!c.origem.value || (e.multiplo ? !c.variasContas.value.length : !c.destino.value)) return 'Escolha a origem e o destino.';
        const v = c.calc.finalizar();
        if (v.erro) return v.erro;
        if (!(v.total > 0)) return 'Informe o valor da transferência.';
        const erroAceite = c.aceite.conferir();
        if (erroAceite) return erroAceite;
        if (c.anexos.audio && c.anexos.audio.gravando()) return 'Pare a gravação do áudio antes de salvar.';
        if (e.lacre.com && !e.lacre.numero.trim()) { c.lacreNumero.focus(); return 'Informe o número do lacre da transferência.'; }
        if (e.retornos.some((r) => r.com && !r.numero.trim())) return 'Informe o número do lacre de cada transferência de retorno com lacre.';
        const lacres = [...(e.lacre.com ? [e.lacre.numero] : []), ...e.retornos.filter((r) => r.com).map((r) => r.numero)].map((x) => x.trim().toLowerCase());
        if (new Set(lacres).size !== lacres.length) return 'Os lacres precisam ser diferentes entre si.';
        return 'Conferido, mas NÃO gravado: a gravação das transferências ainda está em construção.';
      },
    });
  }

  /**
   * Data e escolhas que abrem PARA BAIXO, dentro do bloco (Rodrigo, 14/12/2026, nas quatro telas de lançamento): ao abrir, a linha sobe até 1/5 da altura
   * da área (sobram 4/5 para o que abriu). Ao recolher, a tela fica onde está: não volta.
   */
  function subirAoAbrir(form) {
    let aberta = null;
    form.addEventListener('click', () => setTimeout(() => {
      const f = form.querySelector('.compras-folha:not([hidden])'); if (!f) { aberta = null; return; } if (f === aberta) return; aberta = f;
      const linha = f.closest('.compras-campo'); const tela = form.closest('dialog, .view, #sector-view'); const area = tela && tela.querySelector('.content'); if (!linha || !area) return;
      area.scrollTo({ top: area.scrollTop + linha.getBoundingClientRect().top - (area.getBoundingClientRect().top + area.clientHeight / 5), behavior: 'smooth' });
    }, 80));
  }
  window.CicluzTransferencias = { abrir, calculadora, quadroAnexar, padrao, subirAoAbrir, pecas: { linha, linhaDe, quadro, secao, chave, linhaQueAbre, abreAoTocarNaLinha, blocoAnexos, opcaoAceite, campoDeData, botaoExcluir, ICONE } };
})();
