/*
 * Design System › Modelos de Tela (Rodrigo, 15/12/2026): dois modelos de referência, na cor roxa, montados SÓ com as peças reais do sistema
 * (nada desenhado à parte), para o Rodrigo conferir e, depois de aprovados, virarem a regra do Design System:
 *   1. Modelo de lançamento financeiro: o cartão do valor com a calculadora no topo (o da Nova Transferência) e, embaixo, todo tipo de campo
 *      que um lançamento pode ter: anexar, data, hora, dias com − e +, escolha na linha (uma e várias), lista com bandeira, barras de 2 e 3,
 *      chave Sim/Não, dinheiro, percentual, quantidade, linha só de leitura, Agendar (data com Anteontem a Depois de amanhã, Horário Sim/Não
 *      e Mais horários), repetição com a Personalizada (a mesma da Agenda) e observação
 *      com Ditar texto e Gravar áudio.
 *   2. Modelo de preenchimento: o cartão de etapas com o anel (o do Novo cliente) e as etapas Dados, Contato, Endereço e Revisão, com os
 *      campos de cadastro: situação, barra, cartões de escolha, texto, CPF, data, telefone, e-mail, CEP, UF com bandeira, pílulas de vários.
 * Só leitura: nada é gravado. O Salvar só avisa.
 */
(function () {
  'use strict';
  const A = window.CicluzAcessos; const U = window.CicluzComprasUI;
  if (!A || !U) return;
  const { el, botao, entrada, seletor } = U;
  const COR = '#7c3aed'; const COR_TEXTO = '#ffffff';
  const T = () => window.CicluzTransferencias;
  const C = () => window.CicluzConsultas || {};
  const R = () => window.CicluzFieldRules || {};
  const mascara = (input, fn) => { if (typeof fn === 'function') input.addEventListener('input', () => { input.value = fn(input.value); }); return input; };
  const hoje = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
  const NADA_GRAVA = 'Modelo do Design System: nada é gravado. Confira os campos e feche.';

  /* Quadro de lista com "Adicionar" (Rodrigo, 19/12/2026), a peça única dos blocos que juntam vários itens um depois do outro: o desenho do "Retorno (-)"
     (o nome, Expandir e + Adicionar). Com itens, o nome vira a contagem e abre e recolhe a lista. Cada item tem, na ponta direita, a setinha que abre os redondos
     Excluir e, quando há como mudar o item (o.aoEditar), Editar (Rodrigo, 20/12/2026, o mesmo par das ações das linhas das listas). Usada pela Conferência (vídeos),
     pela Repetição e pelos Horários do Agendar. o: titulo, rotulo, ariaAdicionar, iconeBotao (opcional: o desenho do botão no lugar do +), singular, plural,
     nomeDoItem(k), textoDoItem(item), desenho, aoAdicionar, aoEditar(item) (opcional), quadro e antes (opcional: a lista entra num quadro que já existe, antes da linha "antes"),
     classeItem (opcional: uma classe a mais em cada item). */
  function quadroDeLista(P, repintar, o) {
    const itens = []; let abertos = false; let nos = [];
    const quadro = o.quadro || P.quadro(o.titulo);
    const linha = P.linhaAdicionar(o.rotulo, 'Adicionar', () => o.aoAdicionar(), () => { abertos = !abertos; desenhar(); });
    linha.botao.setAttribute('aria-label', o.ariaAdicionar);
    if (o.iconeBotao) linha.botao.querySelector('svg').innerHTML = o.iconeBotao;
    if (o.antes) o.antes.before(linha); else quadro.append(linha);
    function desenhar() {
      const n = itens.length; if (!n) abertos = false;
      linha.contar(n, abertos, o.singular, o.plural);
      nos.forEach((x) => x.remove()); nos = []; // só os itens desta lista: o quadro pode ter outra (Agendar: Horários e Repetições)
      // Cada item no padrão dos campos (Rodrigo, 20/12/2026): o ícone fixo à esquerda, o nome em cima (10) e o valor embaixo (14), alinhados à esquerda, e, na ponta direita, a setinha.
      if (abertos) itens.forEach((it, k) => {
        const l = el('div', 'compras-lista-item' + (o.classeItem ? ' ' + o.classeItem : '')); const nome = o.nomeDoItem(k).toLowerCase();
        const ic = el('span', 'compras-lista-item-icone'); ic.setAttribute('aria-hidden', 'true'); ic.innerHTML = U.svg(o.desenho);
        const tx = el('div', 'compras-lista-item-texto'); tx.append(el('strong', '', o.nomeDoItem(k)), el('div', '', o.textoDoItem(it)));
        // A setinha da peça única (P.acoesPelaSeta): primeiro Editar, depois Excluir (Rodrigo, 20/12/2026).
        const ac = P.acoesPelaSeta(nome, { aoExcluir: () => { itens.splice(k, 1); desenhar(); }, aoEditar: o.aoEditar ? () => o.aoEditar(it) : undefined });
        l.append(ic, tx, ac); nos.push(l);
      });
      linha.after(...nos);
      U.iconarLinhas(quadro); linha.querySelectorAll(':scope > .compras-campo-icone').forEach((i) => { i.innerHTML = U.svg(o.desenho); }); // só a linha da lista: o quadro pode ter outras linhas (Agendar)
      if (repintar) repintar();
    }
    desenhar();
    return { quadro, linha, itens, desenhar, adicionar: (...novos) => { itens.push(...novos); abertos = true; desenhar(); return novos[0]; }, remover: (item) => { const i = itens.indexOf(item); if (i >= 0) { itens.splice(i, 1); desenhar(); } } };
  }

  /* Repetição (Rodrigo, 19/12/2026): o bloco só tem a linha "Repetições" com o + Adicionar (a peça quadroDeLista); o + abre a FOLHA "Repetir" (a mesma que sobe
     de baixo da data e da hora, até 2/3 da tela). Em cima da folha, a barra de pílula (24) com as unidades Hora · Dia · Semana · Mês · Ano numa roleta para os
     lados (a do meio é a escolhida); embaixo dela, colunas pequenas lado a lado, uma roleta para cima e para baixo em cada (movimento em cruz), e tocar numa
     coluna a expande. As colunas de cada unidade: Hora e Dia "A cada"; Semana "A cada" e o dia da semana; Mês "A cada" e o dia do mês; Ano "A cada", o mês e o dia.
     Depois o Fim da repetição (Nunca, Em uma data, Vezes). Rodapé: ✕, + (salvar e criar outra) e ✓. */
  const DESENHO_REPETIR = '<path d="m17 2 4 4-4 4"/><path d="M3 11v-1a4 4 0 0 1 4-4h14"/><path d="m7 22-4-4 4-4"/><path d="M21 13v1a4 4 0 0 1-4 4H3"/>';
  const NOMES_DIA = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];
  const NOMES_MES = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];
  const TIPOS_REPETIR = [['hora', 'Hora'], ['dia', 'Dia'], ['semana', 'Semana'], ['mes', 'Mês'], ['ano', 'Ano']];
  const sequencia = (de, ate) => Array.from({ length: ate - de + 1 }, (_, i) => String(de + i));
  // As colunas de cada unidade: [chave, título, valores, textos?]. O primeiro valor de cada coluna é o que vale ao abrir.
  // Hora do dia (Rodrigo, 19/12/2026): nas unidades Dia, Semana, Mês e Ano a repartição Hora é dividida em Hora (— = sem hora marcada, depois 00 a 23) e Min. (de 15 em 15), um bloco só repartido por uma linha, como a Semana do mês e o Dia da semana; a unidade Hora tem a pílula A cada | Hora/Dia com as mesmas duas colunas.
  const H24 = Array.from({ length: 24 }, (_, i) => String(i).padStart(2, '0'));
  const M60 = Array.from({ length: 60 }, (_, i) => String(i).padStart(2, '0'));
  const COLUNAS_HORA = [['hh', 'Hora', H24], ['mm', 'Min.', M60]];
  const RELOGIO = '<circle cx="12" cy="12" r="8"/><path d="M12 8v4l3 2"/>'; const RELOGIO_SEM = RELOGIO + '<path d="M4 4l16 16"/>';
  const COLUNAS_REPETIR = {
    hora: [['cada', 'A cada', sequencia(1, 24)]],
    // Dia (Rodrigo, 19/12/2026): uma pílula A cada | Dia/Sem. | Dia/Mês escolhe o jeito. Dia/Sem.: a semana do mês (vazio, 1ª a 5ª) e o dia (Dom a Sáb); Dia/Mês: o dia, de 1 a 31.
    dia: [['cada', 'A cada', sequencia(1, 365)], ...COLUNAS_HORA],
    semana: [['cada', 'A cada', sequencia(1, 52)], ['dia', 'Dia', ['t'], ['']], ...COLUNAS_HORA],
    mes: [['cada', 'A cada', sequencia(1, 12)], ['dia', 'Dia', sequencia(1, 31)], ...COLUNAS_HORA],
    ano: [['cada', 'A cada', sequencia(1, 10)], ['mes', 'Mês', sequencia(1, 12), NOMES_MES.map((n) => n.slice(0, 3))], ['dia', 'Dia', sequencia(1, 31)], ...COLUNAS_HORA],
  };
  // A coluna Dia (Mês e Ano) tem a própria pílula Dia/Sem. | Dia/Mês (Rodrigo, 19/12/2026): Dia/Sem. vira duas colunas (semana do mês e dia da semana).
  const MODOS_COLUNA_DIA = [['sem', 'Dia/Sem.'], ['mes', 'Dia/Mês']];
  const COLUNAS_DIA_SEMANA = [['ordem', 'Semana', ['0', ...sequencia(1, 5)], ['—', '1ª', '2ª', '3ª', '4ª', '5ª']], ['dsem', 'Dia', sequencia(0, 6), NOMES_DIA.map((n) => n.slice(0, 3))]];
  const diaDaSemanaTxt = (v, comMes) => { const k = Number(v.dsem); const m = k === 0 || k === 6; const nome = NOMES_DIA[k].toLowerCase(); return v.ordem === '0' ? (m ? 'todo ' : 'toda ') + nome : (m ? 'no ' : 'na ') + v.ordem + (m ? 'º ' : 'ª ') + nome + (comMes ? ' do mês' : ''); };
  const MODOS_HORA = [['cada', 'A cada'], ['hd', 'Hora/Dia']];
  const COLUNAS_DA_HORA = { cada: [['cada', 'A cada', sequencia(1, 24)]], hd: [['hh', 'Hora', H24], ['mm', 'Min.', M60]] };
  const MODOS_DIA = [['cada', 'A cada'], ['sem', 'Dia/Sem.'], ['mes', 'Dia/Mês']];
  const COLUNAS_DO_DIA = {
    cada: [['cada', 'A cada', sequencia(1, 365)], ...COLUNAS_HORA],
    sem: [['ordem', 'Semana', ['0', ...sequencia(1, 5)], ['—', '1ª', '2ª', '3ª', '4ª', '5ª']], ['dsem', 'Dia', sequencia(0, 6), NOMES_DIA.map((n) => n.slice(0, 3))], ...COLUNAS_HORA],
    mes: [['dmes', 'Dia', sequencia(1, 31)], ...COLUNAS_HORA],
  };
  const UNIDADE = { hora: ['hora', 'horas'], mes: ['mês', 'meses'], ano: ['ano', 'anos'], semana: ['semana', 'semanas'], dia: ['dia', 'dias'] };
  const aCada = (n, u) => 'A cada ' + n + ' ' + UNIDADE[u][n === '1' ? 0 : 1];
  const DIAS_DO_MES = [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31]; // fevereiro com 29: a repetição de 29/02 existe nos anos bissextos
  // Barra deslizante (Rodrigo, 19/12/2026): o roxo fica parado no meio e só os nomes andam por baixo até encaixar; é o padrão de toda pílula de escolha da folha Repetir
  // e das duas barras da linha "Repetição a cada" (Rodrigo, 20/12/2026). itens: [[valor, texto]]; largura: a de cada nome, em px.
  const barraDeslizante = (itens, rotulo, inicial, aoTrocar, largura) => {
    let escolhido = inicial; let arrasto = null;
    const barra = el('div', 'compras-repetir-unidades'); barra.style.setProperty('--item', largura + 'px'); barra.setAttribute('role', 'radiogroup'); barra.setAttribute('aria-label', rotulo);
    const pista = el('div', 'compras-repetir-pista');
    // Roda sem fim (Rodrigo, 19/12/2026): três cópias lado a lado; depois do último nome volta o primeiro, e ao parar a roda volta para a cópia do meio sem que se note.
    const n = itens.length; const cheia = [0, 1, 2].flatMap((c) => itens.map(([v, texto]) => [v, texto, c]));
    const opcoes = cheia.map(([v, texto, c]) => { const b = el('button', 'compras-repetir-unidade', texto); b.type = 'button'; b.setAttribute('role', 'radio'); b.dataset.valor = v; if (c !== 1) { b.tabIndex = -1; b.setAttribute('aria-hidden', 'true'); } return b; });
    pista.append(...opcoes);
    // A pílula roxa fica parada no meio (como a faixa das colunas); os nomes é que correm por baixo dela: uma cópia branca anda junto com a rolagem.
    const faixaDasUnidades = el('div', 'compras-repetir-faixa'); faixaDasUnidades.setAttribute('aria-hidden', 'true');
    const copiaDasUnidades = el('div', 'compras-repetir-faixa-itens'); copiaDasUnidades.append(...cheia.map(([, texto]) => el('span', null, texto))); faixaDasUnidades.append(copiaDasUnidades);
    barra.append(pista, faixaDasUnidades);
    const marcarUnidade = () => opcoes.forEach((b) => b.setAttribute('aria-checked', String(b.dataset.valor === escolhido)));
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
  };
  function repeticao(P, repintar) {
    // Repetição (Rodrigo, 20/12/2026): a primeira linha é a chave Sim / Não (começa em Não). Com Sim, abre embaixo dela duas barras deslizantes lado a lado,
    // a do número e a da unidade (Hora, Dia, Mês, Ano): o escolhido fica fixo no meio e os nomes rolam para um lado e para o outro ("a cada 2 dias"). Abaixo das
    // barras, a linha "Personalização" com o Adicionar, que abre a folha Repetir; o que ela salva entra na lista, embaixo. Com Não, tudo isso recolhe sem
    // apagar nada (voltar ao Sim mostra o que estava).
    const rapida = { repete: false, unidade: 'dia', cada: '1' };
    const barras = el('div', 'compras-repetir-rapida'); barras.hidden = true;
    const ATE = { hora: 24, dia: 365, mes: 12, ano: 10 }; // os mesmos limites do "A cada" da folha
    let bNum = null;
    const pintarNumero = () => {
      const max = ATE[rapida.unidade]; if (Number(rapida.cada) > max) rapida.cada = String(max);
      const novo = barraDeslizante(sequencia(1, max).map((v) => [v, v]), 'A cada', rapida.cada, (v) => { rapida.cada = v; }, 44);
      if (bNum) bNum.barra.replaceWith(novo.barra); else barras.prepend(novo.barra);
      novo.definir(rapida.cada); bNum = novo; if (!barras.hidden) requestAnimationFrame(() => novo.levar(false));
    };
    const bUnRapida = barraDeslizante([['hora', 'Hora'], ['dia', 'Dia'], ['mes', 'Mês'], ['ano', 'Ano']], 'Repetir por', rapida.unidade, (u) => { rapida.unidade = u; pintarNumero(); }, 88);
    bUnRapida.definir(rapida.unidade); barras.append(bUnRapida.barra); pintarNumero();
    const lista = quadroDeLista(P, repintar, {
      titulo: 'Repetição', rotulo: 'Personalização', ariaAdicionar: 'Adicionar personalização da repetição', classeItem: 'repetir-item',
      singular: 'Personalização', plural: 'Personalizações', desenho: DESENHO_REPETIR,
      nomeDoItem: (k) => 'Repetição ' + (k + 1), textoDoItem: (r) => r.resumo, aoAdicionar: () => abrirFolha(),
    });
    const chave = P.chave('Repetição', false, ['Sim', 'Não'], (v) => {
      rapida.repete = v; barras.hidden = !v; lista.linha.hidden = !v; lista.quadro.classList.toggle('repetir-nao', !v);
      if (v) requestAnimationFrame(() => { bNum.levar(false); bUnRapida.levar(false); });
      if (repintar) repintar();
    });
    chave.classList.add('repetir-chave'); U.iconarLinhas(chave); const icChave = chave.querySelector('.compras-campo-icone'); if (icChave) icChave.innerHTML = U.svg(DESENHO_REPETIR);
    lista.linha.before(chave, barras); lista.linha.hidden = true; lista.quadro.classList.add('repetir-nao');
    let ultimoTipo = 'mes';
    function abrirFolha() {
      // Os valores escolhidos de cada unidade ficam guardados enquanto a folha está aberta: trocar de unidade e voltar não perde nada.
      const valor = {};
      Object.entries(COLUNAS_REPETIR).forEach(([u, cols]) => { valor[u] = { diasSemana: u === 'semana' ? ['1'] : [] }; cols.forEach(([chave, , valores]) => { valor[u][chave] = valores[0]; }); });
      Object.assign(valor.dia, { modo: 'cada', ordem: '0', dsem: '0', dmes: '1' });
      Object.assign(valor.hora, { modo: 'cada', hh: '00', mm: '00' });
      ['dia', 'semana', 'mes', 'ano'].forEach((u) => { valor[u].hh = ''; valor[u].mm = '00'; }); // começam sem horário
      ['mes', 'ano'].forEach((u) => Object.assign(valor[u], { dmodo: 'mes', ordem: '0', dsem: '0' }));
      let unidade = ultimoTipo;
      const folha = el('div', 'compras-folha compras-repetir-folha'); folha.hidden = true;
      folha.style.setProperty('--menu-accent', COR); folha.style.setProperty('--dialog-accent', COR); folha.style.setProperty('--panel-text', COR_TEXTO);
      const caixa = el('div', 'compras-folha-caixa'); caixa.dataset.maisAlta = '1'; // com o Fim aberto a folha pode subir a 4/5 da tela caixa.setAttribute('role', 'dialog'); caixa.setAttribute('aria-modal', 'true'); caixa.setAttribute('aria-label', 'Repetir');
      let criarOutra = false;
      const fechar = (depois) => U.mostrarFolha(folha, false, () => { folha.remove(); if (depois) depois(); });

      // A barra das unidades: pílula de 24, de ponta a ponta (12 da lateral), numa roleta para os lados; a do meio é a escolhida.
      const bUn = barraDeslizante(TIPOS_REPETIR, 'Repetir por', unidade, (u) => { unidade = u; ultimoTipo = u; pintarColunas(); }, 88);
      const barra = bUn.barra;
      const marcarUnidade = () => bUn.definir(unidade);
      const levarUnidadeAoMeio = (suave) => bUn.levar(suave);

      // As colunas da unidade escolhida: roletas para cima e para baixo, pequenas, lado a lado; tocar numa a expande.
      const colunas = el('div', 'compras-aniv-painel compras-repetir-colunas');
      // Lançar horário: C/horário | S/horário, no mesmo desenho do botão Fixo / Solto (círculo com o ícone + escrito), lá em cima, na ponta direita. Só nas unidades Dia, Semana, Mês e Ano.
      const criarChave = (aoTocar) => { const botao = el('button', 'compras-repetir-chave'); botao.type = 'button'; const texto = el('span'); const linha = el('div', 'compras-repetir-linha-chave'); linha.append(botao); botao.onclick = aoTocar; const pintar = (com) => { botao.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true">' + (com ? RELOGIO : RELOGIO_SEM) + '</svg>'; texto.textContent = com ? 'C/horário' : 'S/horário'; botao.append(texto); botao.setAttribute('aria-pressed', String(com)); botao.title = com ? 'Com horário. Tocar para lançar sem horário' : 'Sem horário. Tocar para lançar com horário'; }; return { linha, pintar }; };
      const cUn = criarChave(() => { valor[unidade].hh = valor[unidade].hh === '' ? '00' : ''; valor[unidade].mm = '00'; pintarColunas(); }); const linhaChave = cUn.linha;
      const pintarChave = () => { cUn.pintar(valor[unidade].hh !== ''); linhaChave.hidden = unidade === 'hora'; };
      function pintarColunas() {
        const temDia = unidade === 'mes' || unidade === 'ano'; const porSemana = temDia && valor[unidade].dmodo === 'sem';
        let colunasDaUnidade = unidade === 'hora' ? COLUNAS_DA_HORA[valor.hora.modo] : unidade === 'dia' ? COLUNAS_DO_DIA[valor.dia.modo] : temDia ? COLUNAS_REPETIR[unidade].flatMap((c) => c[0] === 'dia' && porSemana ? COLUNAS_DIA_SEMANA : [c]) : COLUNAS_REPETIR[unidade];
        const semHorario = unidade !== 'hora' && valor[unidade].hh === '';
        if (semHorario) colunasDaUnidade = colunasDaUnidade.filter(([c]) => c !== 'hh' && c !== 'mm');
        const defs = colunasDaUnidade.map(([chave, titulo, valores, textos]) => ({
          titulo, valores, textos, nome: (v) => titulo + ' ' + (textos ? textos[valores.indexOf(v)] : v), pegar: () => valor[unidade][chave], por: (v) => { valor[unidade][chave] = v; },
        }));
        const r = U.roletaDeColunas(defs, { aoMudar: () => { r.marcar(); atualizarFrase(); }, aoEnter: () => salvarEFechar() });
        r.marcar();
        // Na unidade Dia, a pílula A cada | Dia/Sem. | Dia/Mês fica acima das colunas.
        const bDia = (unidade !== 'dia' && unidade !== 'hora') ? null : barraDeslizante(unidade === 'dia' ? MODOS_DIA : MODOS_HORA, unidade === 'dia' ? 'Jeito de repetir por dia' : 'Jeito de repetir por hora', valor[unidade].modo, (k) => { valor[unidade].modo = k; pintarColunas(); }, 88);
        const pilulaDoDia = bDia && bDia.barra; if (bDia) requestAnimationFrame(() => bDia.levar(false));
        // Mês e Ano: a tarja da coluna Dia leva a pílula Dia/Sem. | Dia/Mês (em Dia/Sem. ela cobre as duas colunas).
        if (temDia) {
          const i = colunasDaUnidade.findIndex(([c]) => c === (porSemana ? 'ordem' : 'dia'));
          const bCol = barraDeslizante(MODOS_COLUNA_DIA, 'Dia da semana ou dia do mês', valor[unidade].dmodo, (k) => { valor[unidade].dmodo = k; pintarColunas(); }, 76); const sw = bCol.barra; requestAnimationFrame(() => bCol.levar(false));
          r.cabecalho.children[i].replaceChildren(sw);
          if (porSemana) { r.cabecalho.children[i].style.gridColumn = 'span 2'; r.cabecalho.children[i + 1].style.display = 'none'; }
        }
        // Só Semana do mês + Dia da semana formam um bloco só, repartido por uma linha (Rodrigo, 19/12/2026).
        r.rodas.querySelectorAll('.compras-hora-lista').forEach((l, k) => { const ch = colunasDaUnidade[k][0]; l.classList.toggle('junta-ini', ch === 'ordem' || ch === 'hh'); l.classList.toggle('junta-fim', ch === 'dsem' || ch === 'mm'); });
        // Hora e Min. dividem uma repartição: um título só (Hora) por cima das duas, e os dois pontinhos dentro da faixa roxa, entre a hora e o minuto.
        { const ih = colunasDaUnidade.findIndex(([c]) => c === 'hh'); if (ih >= 0) { r.cabecalho.children[ih].textContent = 'Hora'; r.cabecalho.children[ih].style.gridColumn = 'span 2'; r.cabecalho.children[ih + 1].style.display = 'none'; r.rodas.querySelector(':scope > .compras-hora-faixa').children[ih].classList.add('dois-pontos'); } }
        colunas.replaceChildren(...(pilulaDoDia ? [pilulaDoDia] : []), r.cabecalho, r.rodas);
        pintarChave();
        // Dia da semana: bolinhas D S T Q Q S S, de marcar vários dias (Rodrigo, 19/12/2026); no lugar da roleta daquela coluna.
        colunasDaUnidade.forEach(([chave], i) => {
          if (chave !== 'dia' || unidade !== 'semana') return;
          const caixaDias = el('div', 'compras-repetir-dias'); caixaDias.setAttribute('role', 'group'); caixaDias.setAttribute('aria-label', 'Dias da semana'); caixaDias.style.gridArea = '1 / ' + (i + 1);
          const pintarDias = () => caixaDias.replaceChildren(...NOMES_DIA.map((n, k) => { const marcado = valor[unidade].diasSemana.includes(String(k)); const b = el('button', 'compras-repetir-dia', n.slice(0, 1)); b.type = 'button'; b.title = n; b.setAttribute('aria-label', n); b.setAttribute('aria-pressed', String(marcado)); b.onclick = () => { const d = valor[unidade].diasSemana; const p = d.indexOf(String(k)); if (p >= 0) d.splice(p, 1); else d.push(String(k)); pintarDias(); atualizarFrase(); }; return b; }));
          r.rodas.querySelectorAll(':scope > .compras-hora-lista')[i].style.display = 'none'; pintarDias(); r.rodas.append(caixaDias);
        });
        const listas = [...r.rodas.querySelectorAll(':scope > .compras-hora-lista')]; const faixa = r.rodas.querySelector(':scope > .compras-hora-faixa');
        // As repartições têm sempre o mesmo tamanho: Semana do mês + Dia da semana dividem entre si UMA repartição (meio a meio); tocar numa coluna expande a repartição dela.
        const PARES = [['ordem', 'dsem'], ['hh', 'mm']]; const parDe = (k) => PARES.find((p) => p.includes(colunasDaUnidade[k][0]));
        const doPar = (k) => !!parDe(k);
        const repartDe = (k) => (doPar(k) ? colunasDaUnidade.findIndex(([c]) => c === parDe(k)[0]) : k);
        const expandir = (i) => { const modelo = listas.length > 1 ? listas.map((_, k) => ((doPar(k) ? 0.5 : 1) * (i >= 0 && repartDe(k) === repartDe(i) ? 1.8 : 1)) + 'fr').join(' ') : ''; [r.cabecalho, r.rodas, faixa].forEach((no) => { no.style.gridTemplateColumns = modelo; }); };
        if (listas.some((_, k) => doPar(k))) expandir(-1);
        listas.forEach((l, i) => { l.addEventListener('pointerdown', () => expandir(i)); l.addEventListener('focus', () => expandir(i)); });
        requestAnimationFrame(() => r.posicionar());
        marcarUnidade(); atualizarFrase();
      }

      // O fim da repetição, como era (Nunca, Em uma data, Vezes).
      const fim = P.barra('Fim da repetição', [['nunca', 'Nunca'], ['data', 'Em uma data'], ['vezes', 'Vezes']], 'nunca', () => pintarFim());
      const fimData = P.data('Termina em');
      // O fim em uma data também aceita horário (C/horário | S/horário) com Hora e Min. num bloco só (Rodrigo, 19/12/2026).
      const fimHora = { com: false, hh: '00', mm: '00' };
      // Tocar em "Termina em" expande a data na roleta (Dia, Mês, Ano) aqui mesmo, no lugar do calendário em folha; a roleta da hora encolhe para dar lugar (Rodrigo, 19/12/2026).
      let fimDataAberta = false;
      const hojeISO = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(new Date());
      const alternarData = (e) => { e.stopPropagation(); e.preventDefault(); fimDataAberta = !fimDataAberta; pintarFim(); };
      fimData.no.addEventListener('click', alternarData, true);
      fimData.no.addEventListener('keydown', (e) => { if (e.key === 'ArrowDown') alternarData(e); }, true);
      const cFim = criarChave(() => { fimHora.com = !fimHora.com; pintarFim(); });
      const roletaDaData = () => {
        const [a, m, d] = (fimData.valor() || hojeISO()).split('-'); const est = { a, m: String(Number(m)), d: String(Number(d)) };
        const ano0 = Number(hojeISO().slice(0, 4)); const anos = Array.from({ length: 31 }, (_, i) => String(ano0 + i)); if (!anos.includes(est.a)) anos.push(est.a);
        const grava = () => { const diasNoMes = new Date(Number(est.a), Number(est.m), 0).getDate(); if (Number(est.d) > diasNoMes) est.d = String(diasNoMes); fimData.definir(est.a + '-' + est.m.padStart(2, '0') + '-' + est.d.padStart(2, '0')); };
        const defs = [['d', 'Dia', sequencia(1, 31), null], ['m', 'Mês', sequencia(1, 12), NOMES_MES.map((n) => n.slice(0, 3))], ['a', 'Ano', anos, null]].map(([ch, titulo, valores, textos]) => ({ titulo, valores, textos, nome: (v) => titulo + ' ' + (textos ? textos[valores.indexOf(v)] : v), pegar: () => est[ch], por: (v) => { est[ch] = v; } }));
        const r = U.roletaDeColunas(defs, { aoMudar: () => { grava(); r.marcar(); atualizarFrase(); } }); r.marcar(); if (!fimData.valor()) grava();
        const no = el('div', 'compras-aniv-painel compras-repetir-colunas'); no.append(r.cabecalho, r.rodas); requestAnimationFrame(() => r.posicionar()); return no;
      };
      const roletaDoFim = (compacta) => {
        const defs = [['hh', 'Hora', H24], ['mm', 'Min.', M60]].map(([ch, titulo, valores]) => ({ titulo, valores, nome: (v) => titulo + ' ' + v, pegar: () => fimHora[ch], por: (v) => { fimHora[ch] = v; } }));
        const r = U.roletaDeColunas(defs, { aoMudar: () => { r.marcar(); atualizarFrase(); } }); r.marcar();
        r.cabecalho.children[0].textContent = 'Hora'; r.cabecalho.children[0].style.gridColumn = 'span 2'; r.cabecalho.children[1].style.display = 'none';
        const ls = r.rodas.querySelectorAll('.compras-hora-lista'); ls[0].classList.add('junta-ini'); ls[1].classList.add('junta-fim'); r.rodas.querySelector(':scope > .compras-hora-faixa').children[0].classList.add('dois-pontos');
        const no = el('div', 'compras-aniv-painel compras-repetir-colunas'); no.classList.toggle('compacta', !!compacta); no.append(r.cabecalho, r.rodas); requestAnimationFrame(() => r.posicionar()); return no;
      };
      const vezes = U.roletaNumero({ rotulo: 'Quantas vezes', titulo: 'Quantas vezes', min: 1, max: 365, valor: '12' });
      const linhaVezes = P.linha('Quantas vezes', vezes.input, vezes.painel); linhaVezes.classList.add('compras-aniv');
      // O fim da repetição é um segundo bloco, embaixo, no mesmo padrão do de cima: cabeçalho roxo de 60 (título e frase) e o conteúdo; com data ou vezes ele cresce para cima.
      const corpoFim = el('div', 'compras-repetir-fim-corpo');
      const fraseDoFim = el('div', 'compras-repetir-frase');
      const iconeDoFim = el('span', 'compras-campo-icone'); iconeDoFim.setAttribute('aria-hidden', 'true'); iconeDoFim.innerHTML = U.svg(DESENHO_REPETIR);
      const tituloDoFim = el('strong', 'compras-folha-titulo'); tituloDoFim.append(iconeDoFim, el('span', 'compras-folha-titulo-texto', 'Fim:'));
      const cabDoFim = el('div', 'compras-folha-cab compras-folha-cab-sem-botoes'); cabDoFim.append(tituloDoFim, fraseDoFim);
      const blocoFim = el('div', 'compras-repetir-fim-bloco'); blocoFim.append(cabDoFim, corpoFim);
      function pintarFim() { cFim.pintar(fimHora.com); corpoFim.replaceChildren(fim.no, ...(fim.value === 'data' ? [fimData.no, ...(fimDataAberta ? [roletaDaData()] : []), cFim.linha, ...(fimHora.com ? [roletaDoFim(fimDataAberta)] : [])] : []), ...(fim.value === 'vezes' ? [linhaVezes] : [])); U.iconarLinhas(corpoFim); atualizarFrase(); requestAnimationFrame(() => U.alturaDaFolha(caixa)); }
      corpoFim.addEventListener('change', () => atualizarFrase()); corpoFim.addEventListener('input', () => atualizarFrase());

      const frase = el('div', 'compras-repetir-frase'); frase.setAttribute('aria-live', 'polite');
      const feitas = el('div', 'compras-repetir-feitas');
      const erro = el('p', 'profiles-error compras-repetir-erro'); erro.setAttribute('role', 'alert');
      const resumir = () => {
        const v = valor[unidade]; let txt = aCada(v.cada, unidade);
        const dias = (v.diasSemana || []).map(Number).sort((x, y) => x - y).map((k) => NOMES_DIA[k].toLowerCase()); const dito = dias.length > 1 ? dias.slice(0, -1).join(', ') + ' e ' + dias[dias.length - 1] : dias.join('');
        if (unidade === 'dia') {
          if (v.modo === 'mes') txt = 'No dia ' + v.dmes + ' de cada mês';
          else if (v.modo === 'sem') { const t = diaDaSemanaTxt(v, true); txt = t[0].toUpperCase() + t.slice(1); }
        }
        else if (unidade === 'hora') { if (v.modo === 'hd') txt = 'Todo dia, às ' + v.hh + ':' + v.mm; }
        else if (unidade === 'semana') txt += dito ? ', ' + dito : '';
        else if (unidade === 'mes') txt += v.dmodo === 'sem' ? ', ' + diaDaSemanaTxt(v, false) : ', no dia ' + v.dia;
        else if (unidade === 'ano') txt += v.dmodo === 'sem' ? ', em ' + NOMES_MES[Number(v.mes) - 1].toLowerCase() + ', ' + diaDaSemanaTxt(v, false) : ', em ' + v.dia + ' de ' + NOMES_MES[Number(v.mes) - 1].toLowerCase();
        if (v.hh && unidade !== 'hora') txt += ', às ' + v.hh + ':' + (v.mm || '00');
        return txt;
      };
      const textoDoFim = () => { const f = fim.value; return f === 'data' ? 'até ' + (fimData.valor() ? fimData.input.value : '—') + (fimHora.com ? ', às ' + fimHora.hh + ':' + fimHora.mm : '') : f === 'vezes' ? (vezes.input.value || '12') + ' vezes' : ''; };
      const resumoCompleto = () => resumir() + (textoDoFim() ? ', ' + textoDoFim() : '');
      const validar = () => {
        const v = valor[unidade];
        if (unidade === 'semana' && !v.diasSemana.length) return 'Escolha ao menos um dia da semana.';
        if (unidade === 'ano' && v.dmodo === 'mes' && Number(v.dia) > DIAS_DO_MES[Number(v.mes) - 1]) return NOMES_MES[Number(v.mes) - 1] + ' não tem dia ' + v.dia + '.';
        if (fim.value === 'data' && !fimData.valor()) return 'Diga em que data a repetição termina.';
        return '';
      };
      const atualizarFrase = () => { frase.textContent = resumir() + '.'; const t = textoDoFim(); fraseDoFim.textContent = t ? t.charAt(0).toUpperCase() + t.slice(1) + '.' : 'Nunca termina.'; };
      const salvar = () => { const msg = validar(); erro.textContent = msg; if (msg) return false; const item = lista.adicionar({ resumo: resumoCompleto(), estado: { unidade, valor: JSON.parse(JSON.stringify(valor)), fim: fim.value, data: fimData.valor(), fimHora: { ...fimHora }, vezes: vezes.input.value } }); return item; };
      function salvarEFechar() { if (salvar()) fechar(); }
      function salvarECriar() {
        const item = salvar(); if (!item) return;
        const pilula = el('div', 'compras-repetir-pilula'); pilula.append(el('span', 'compras-repetir-pilula-texto', item.resumo));
        const editar = U.botaoDaFolha('editar', 'Editar esta repetição', '<path d="M4 20h4L19 9l-4-4L4 16zM13 7l4 4"/>', () => carregar(item, pilula));
        const excluir = U.botaoDaFolha('excluir', 'Excluir esta repetição', T().pecas.ICONE.lixeira, () => { lista.remover(item); pilula.remove(); });
        // A setinha abre e fecha o editar e o excluir (Rodrigo, 19/12/2026).
        const seta = U.botaoDaFolha('seta', 'Mostrar editar e excluir', '<path d="m15 6-6 6 6 6"/>', () => { const abrir = editar.hidden; editar.hidden = !abrir; excluir.hidden = !abrir; seta.setAttribute('aria-expanded', String(abrir)); pilula.classList.toggle('aberta', abrir); });
        seta.setAttribute('aria-expanded', 'false'); editar.hidden = true; excluir.hidden = true;
        pilula.append(seta, editar, excluir); feitas.append(pilula); feitas.scrollTop = feitas.scrollHeight;
        requestAnimationFrame(() => U.alturaDaFolha(caixa));
      }
      // Editar: a repetição volta para as roletas (sai da lista, e ao salvar entra de novo com o que foi mudado).
      function carregar(item, pilula) {
        const e = item.estado; if (!e) return;
        Object.keys(e.valor).forEach((u) => { valor[u] = e.valor[u]; }); unidade = e.unidade; ultimoTipo = unidade;
        lista.remover(item); pilula.remove();
        marcarUnidade(); levarUnidadeAoMeio(false); pintarColunas();
        fim.value = e.fim; if (e.fimHora) Object.assign(fimHora, e.fimHora); if (e.data) fimData.definir(e.data); if (e.vezes) vezes.definir(e.vezes); pintarFim(); atualizarFrase();
      }
      const pe = el('div', 'compras-data-pe');
      const iconeTitulo = el('span', 'compras-campo-icone'); iconeTitulo.setAttribute('aria-hidden', 'true'); iconeTitulo.innerHTML = U.svg(DESENHO_REPETIR);
      const cab = U.cabecalhoFolha('Repetir:', { aoFechar: () => fechar(), aoConfirmar: salvarEFechar, rodape: pe, icone: iconeTitulo, centro: frase });
      const criar = el('button', 'compras-folha-botao-texto acao-do-quadro'); criar.type = 'button'; criar.setAttribute('aria-label', 'Salvar e criar outra repetição'); criar.innerHTML = '<span class="bola">' + U.svg('<path d="M12 5v14M5 12h14"/>') + '</span><span class="texto">Salvar e criar</span>'; criar.onclick = salvarECriar; pe.insertBefore(criar, pe.querySelector('.confirmar'));
      const corpo = el('div', 'compras-repetir-corpo'); const selecao = el('div', 'compras-repetir-selecao'); selecao.append(linhaChave, barra, colunas, erro);
      corpo.append(selecao, feitas);
      caixa.append(cab, corpo, blocoFim, pe); pintarFim(); folha.append(caixa);
      folha.addEventListener('pointerdown', (e) => { if (e.target === folha) { e.preventDefault(); fechar(); } });
      folha.addEventListener('keydown', (e) => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); fechar(); } });
      (lista.quadro.closest('dialog') || document.body).append(folha);
      pintarColunas(); marcarUnidade();
      U.mostrarFolha(folha, true);
      requestAnimationFrame(() => requestAnimationFrame(() => levarUnidadeAoMeio(false)));
    }
    return lista.quadro;
  }
  /* Observação: a pergunta e, com Sim, o quadro do Enviar (texto, Ditar texto e Gravar áudio), como na Nova Mercadoria e na Transferência. */
  function observacao(P, form) {
    const msg = U.mensagemEnvio(''); const caixa = msg.campos[0].querySelector('textarea'); caixa.maxLength = 500; caixa.setAttribute('aria-label', 'Observação'); caixa.placeholder = 'Ex.: texto livre do lançamento';
    msg.campos[0].querySelector('.compras-rotulo').textContent = 'Observação';
    let tem = false; const quadro = P.quadro('Observação');
    const chave = P.chave('Tem observação', false, ['Sim', 'Não'], (sim) => { tem = sim; pintar(); if (sim) caixa.focus(); });
    const pintar = () => { P.repor(quadro, chave, ...(tem ? msg.campos : [])); form.dispatchEvent(new Event('focusout')); };
    pintar(); return quadro;
  }

  /* Identificador: ícone e cor (Rodrigo, 20/12/2026). No quadro, a linha com o selo já como foi configurado (ícone ou letras, na cor), o nome e, na ponta, o
     botão "Configurar" (a pílula do "+ Adicionar", com a engrenagem). O Configurar EXPANDE ali mesmo, dentro do quadro (Rodrigo, 20/12/2026; supera a folha
     do mesmo dia): o Tipo (Ícone ou 3 caracteres, a primeira escolha, que decide o resto), a Cor (o código e a grade do sistema na própria tela, com o + para
     Hexadecimal e RGB) e, por último, os ícones (os seis primeiros e "Mais ícones") ou o campo das letras. Cada escolha muda o selo na hora; tocar de novo
     no Configurar recolhe. A Área e Setor não foi tocada. No modelo nada é gravado. */
  const tintaSobre = (hex) => { const c = hex.replace('#', ''); return (parseInt(c.slice(0, 2), 16) * 299 + parseInt(c.slice(2, 4), 16) * 587 + parseInt(c.slice(4, 6), 16) * 114) / 1000 > 150 ? '#171717' : '#fff'; }; // a mesma conta da Área e Setor
  const DESENHO_CONFIGURAR = (typeof icons !== 'undefined' && icons.settings) || '<circle cx="12" cy="12" r="3"/>'; // a engrenagem do sistema (icons.settings)
  function identificador(P, repintar) {
    const icones = window.CicluzBakeryIcons || [];
    const id = { modo: 'icon', cor: '#7c3aed', icone: icones.length ? icones[0].id : '', letras: '' }; let aberto = false; // o identificador (só na tela)
    const alternar = () => { aberto = !aberto; pintar(); };
    const linha = P.linhaAdicionar('Nome do item', 'Configurar', alternar, () => {}); linha.classList.add('account-previa');
    const seta = linha.querySelector('.lancamento-anexo-seta'); seta.hidden = false; seta.onclick = (e) => { e.stopPropagation(); alternar(); }; linha._aoTocar = alternar; // Expandir / Recolher, como nas listas: a setinha, o nome e o Configurar abrem e recolhem
    // O nome é um campo de digitar no lugar do rótulo, no padrão dos campos (Rodrigo, 20/12/2026): vazio, só "Nome do
    // item"; com o cursor ou preenchido, o nome sobe pequeno (10) e o que se digita fica embaixo (14), alinhado à esquerda. Tocar nele não abre o Configurar.
    const nome = el('input', 'identificador-nome'); nome.type = 'text'; nome.placeholder = 'Nome do item'; nome.autocomplete = 'off'; nome.setAttribute('aria-label', 'Nome do item'); nome.dataset.textoLivre = '1';
    const nomeLegenda = el('span', 'identificador-nome-legenda', 'Nome do item'); nomeLegenda.setAttribute('aria-hidden', 'true');
    ['click', 'pointerdown'].forEach((ev) => nome.addEventListener(ev, (e) => e.stopPropagation()));
    { const r = linha.querySelector(':scope > .compras-rotulo'); r.classList.add('identificador-nome-caixa'); r.replaceChildren(nomeLegenda, nome); const marcar = () => r.classList.toggle('tem-valor', nome.value.trim() !== ''); nome.addEventListener('input', marcar); marcar(); }
    linha.botao.setAttribute('aria-label', 'Configurar o identificador'); linha.botao.querySelector('svg').innerHTML = DESENHO_CONFIGURAR;
    const selo = el('span', 'location-icon location-initials compras-campo-icone account-previa-icone'); selo.setAttribute('aria-hidden', 'true');
    linha.querySelectorAll(':scope > .compras-campo-icone').forEach((x) => x.remove()); linha.prepend(selo);
    const tipo = P.barra('Tipo', [['icon', 'Ícone'], ['text', '3 caracteres']], id.modo, (v) => { if (!v) { tipo.value = id.modo; return; } id.modo = v; U.avisoNoCampo(tipo.no, ''); pintar(); }, undefined, true);
    // O Tipo no modelo da Data (Rodrigo, 20/12/2026): o nome em cima com o valor no lugar do DD/MM/AA e a pílula embaixo; o ícone é a etiqueta (a dos Tipos de Venda).
    tipo.no.classList.add('data-com-pilula');
    { const ic = el('span', 'compras-campo-icone'); ic.setAttribute('aria-hidden', 'true'); ic.innerHTML = U.svg(U.iconeDoCampo('Tipo de venda')); tipo.no.querySelectorAll(':scope > .compras-campo-icone').forEach((x) => x.remove()); tipo.no.prepend(ic); } // o Tipo sempre tem um escolhido
    const cor = U.campoCor({ valor: id.cor, rotulo: 'Cor', comCodigo: true, naTela: true }); cor.botao.addEventListener('change', () => { id.cor = cor.botao.value; pintar(); });
    const linhaCor = P.linha('Cor', cor.caixa, cor.faixa); linhaCor.classList.add('compras-campo-barra'); // o nome e o código em cima, a faixa das mais usadas embaixo
    // Personalizar (Rodrigo, 20/12/2026; supera o quadro aberto na tela): uma linha de campo com o Configurar, que abre a folha "Personalizar cor" (a grade, a mistura,
    // a matiz, o Hex e o RGB), como a da data e a da hora; a bolinha de cima também abre. Sem o + na faixa.
    const personalizar = (rotulo, aoTocar) => { const l = P.linhaAdicionar(rotulo, 'Configurar', aoTocar, () => {}); /* o nome inteiro na linha: Personalizar cor, Personalizar ícone (Rodrigo, 20/12/2026) */ l.querySelectorAll('.lancamento-anexo-seta').forEach((x) => x.remove());
      l.botao.setAttribute('aria-label', rotulo); l.botao.querySelector('svg').innerHTML = DESENHO_CONFIGURAR;
      const ic = l.querySelector('.compras-campo-icone'); if (ic) ic.innerHTML = U.svg('<path d="M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12M20 18h0"/><circle cx="16" cy="6" r="2"/><circle cx="10" cy="12" r="2"/><circle cx="18" cy="18" r="2"/>'); return l; }; // os controles de ajuste
    const linhaPers = personalizar('Personalizar cor', () => abrirCor(true)); linhaPers.append(cor.painel);
    const abrirCor = cor.ligarPersonalizar(linhaPers.botao);
    // Os 3 caracteres na própria linha do Tipo, como a data (Rodrigo, 20/12/2026; supera o selo editável do mesmo dia): escolhendo "3 caracteres" na pílula, a
    // linha de cima mostra as letras para digitar à mão (no lugar do DD/MM/AA da data); o selo da primeira linha só mostra o resultado.
    const letras = el('input', 'identificador-letras'); letras.type = 'text'; letras.autocomplete = 'off'; letras.placeholder = 'ABC'; letras.setAttribute('aria-label', 'Caracteres do identificador (até 3)'); letras.dataset.textoLivre = '1';
    tipo.no.querySelector(':scope > .compras-rotulo').after(letras);
    // Os 3 caracteres vêm sugeridos pelo nome da primeira linha (Rodrigo, 20/12/2026), na regra da sigla do sistema (CicluzIdentity.compact, a mesma da Área e
    // Setor e do Organograma: as 3 primeiras letras do nome, sem espaços). Seguem o nome enquanto ninguém digita nos Caracteres; apagar volta à sugestão.
    const sugestao = () => { const v = nome.value.replace(/\s+/g, ''); return (window.CicluzIdentity ? CicluzIdentity.compact(v) : Array.from(v).slice(0, 3).join('')).toLocaleUpperCase('pt-BR'); };
    let letrasDigitadas = false;
    const seguirNome = () => { if (letrasDigitadas) return; letras.value = sugestao(); id.letras = letras.value; };
    letras.addEventListener('input', () => { // até 3: o que passar é cortado e a própria linha avisa (Rodrigo, 20/12/2026)
      const partes = Array.from(letras.value.toLocaleUpperCase('pt-BR')); const passou = partes.length > 3; letras.value = partes.slice(0, 3).join('');
      U.avisoNoCampo(tipo.no, passou ? 'Máximo de 3 caracteres.' : '');
      letrasDigitadas = letras.value.trim() !== ''; if (!letrasDigitadas) seguirNome(); else id.letras = letras.value.trim(); pintar(); });
    nome.addEventListener('input', () => { seguirNome(); pintar(); });
    // Ícone (Rodrigo, 20/12/2026), igual à Cor: na linha, o nome e o escolhido em 36; embaixo, a faixa quadrada de 24 que rola com os mais usados (a contagem
    // do sistema, CicluzIconLibrary.uso) e o "+" na ponta. O + abre todos os ícones (com a lupa que o sistema põe em toda grade) e o "Buscar na internet"
    // (a Biblioteca de ícones do sistema).
    const botaoIcone = (ic) => { const b = el('button', 'account-icon-dot'); b.type = 'button'; b.innerHTML = '<svg viewBox="0 0 24 24">' + ic.path + '</svg>'; b.title = ic.label; b.setAttribute('aria-label', ic.label); b.dataset.id = ic.id; b.onclick = () => { id.icone = ic.id; pintar(); }; return b; };
    const nomeIcone = el('span'); const iconeTopo = el('span', 'identificador-icone-escolhido'); iconeTopo.setAttribute('aria-hidden', 'true');
    const escolhidoIcone = el('span', 'lancamento-linha-valor identificador-escolhido'); escolhidoIcone.append(nomeIcone, iconeTopo);
    const faixaIcone = el('div', 'compras-faixa-rolagem faixa-quadrada identificador-faixa-icones'); faixaIcone.setAttribute('aria-label', 'Ícones mais usados'); const setasIcone = U.faixaComSetas(faixaIcone);
    const todos = el('div', 'account-icon-options'); todos.dataset.searchReady = '1'; // a grade de todos, sem a lupa que o sistema põe nas grades (Rodrigo, 20/12/2026: a busca é a da internet, embaixo)
    icones.forEach((ic) => todos.append(botaoIcone(ic)));
    // Ícones mais usados na folha, como as cores (Rodrigo, 20/12/2026): numa linha que rola, com a setinha no fim; a setinha faz sair a lixeira de 36, a lixeira
    // põe o ✕ em cada um (tocar tira) e vira ✓. No modelo, os tirados ficam só na memória (nada é gravado).
    const usadosIcone = el('div', 'compras-cor-usadas-grade identificador-usados'); const setasUsadosIcone = U.faixaComSetas(usadosIcone); // as setinhas nas pontas, como a faixa da tela (Rodrigo, 21/12/2026)
    const ocultosIcone = new Set(); let gavetaAberta = false; let excluindo = false;
    const setaUsados = el('button', 'compras-cor-usadas-seta'); setaUsados.type = 'button'; setaUsados.innerHTML = U.svg('<path d="m15 6-6 6 6 6"/>');
    const lixeira = el('button', 'compras-cor-acao compras-cor-editar'); lixeira.type = 'button'; lixeira.innerHTML = U.svg('');
    const gavetaUsados = el('div', 'compras-cor-usadas-gaveta'); gavetaUsados.append(lixeira);
    const linhaUsados = el('div', 'compras-cor-usadas-linha'); linhaUsados.append(usadosIcone, gavetaUsados, setaUsados);
    const restaurarIcones = el('button', 'compras-cor-restaurar'); restaurarIcones.type = 'button'; restaurarIcones.append(el('span', null, 'Restaurar os ícones de fábrica')); restaurarIcones.insertAdjacentHTML('beforeend', U.svg('<path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/>'));
    setaUsados.onclick = () => { gavetaAberta = !gavetaAberta; if (!gavetaAberta) excluindo = false; pintarFaixaIcone(); pintar(); };
    lixeira.onclick = () => { excluindo = !excluindo; pintarFaixaIcone(); pintar(); };
    restaurarIcones.onclick = () => { ocultosIcone.clear(); pintarFaixaIcone(); pintar(); };
    // Três blocos (Rodrigo, 20/12/2026), como a folha de cor: Ícones mais usados, Ícones diversos (a biblioteca) e Ícones novos (a busca na internet; o nome, Rodrigo 21/12/2026).
    const blocoIcone = (nomeBloco, ...filhos) => { const b = el('div', 'identificador-bloco'); b.append(el('p', 'identificador-novos-titulo', nomeBloco), ...filhos); return b; };
    const blocoUsadosIcone = blocoIcone('Ícones mais usados', linhaUsados, restaurarIcones); blocoUsadosIcone.classList.add('compras-cor-usadas'); const blocoDiversos = blocoIcone('Ícones diversos', todos);
    const pintarFaixaIcone = () => {
      const uso = (b) => (window.CicluzIconLibrary && window.CicluzIconLibrary.uso ? window.CicluzIconLibrary.uso(b) : [0, 0]);
      const botoes = icones.map(botaoIcone); const ordem = botoes.map((b, k) => [b, uso(b), k]).sort((x, y) => (y[1][0] - x[1][0]) || (y[1][1] - x[1][1]) || (x[2] - y[2])); // mais vezes, depois o mais recente, depois a ordem da lista
      const mais = ordem.filter(([b]) => !ocultosIcone.has(b.dataset.id)).slice(0, 12); setasIcone.repor(mais.map(([b]) => b));
      setasUsadosIcone.repor(mais.map(([b]) => { const ic = icones.find((x) => x.id === b.dataset.id); const n = botaoIcone(ic); // os mesmos da faixa, no alto da folha
        if (excluindo) { n.setAttribute('aria-label', 'Tirar ' + ic.label + ' dos mais usados'); n.onclick = () => { ocultosIcone.add(ic.id); pintarFaixaIcone(); pintar(); }; } return n; }));
      blocoUsadosIcone.classList.toggle('editando', excluindo); linhaUsados.classList.toggle('aberta', gavetaAberta); gavetaUsados.inert = !gavetaAberta;
      setaUsados.setAttribute('aria-expanded', String(gavetaAberta)); setaUsados.setAttribute('aria-label', gavetaAberta ? 'Recolher a lixeira' : 'Mostrar a lixeira dos mais usados'); setaUsados.title = setaUsados.getAttribute('aria-label');
      lixeira.setAttribute('aria-label', excluindo ? 'Pronto: fechar a exclusão' : 'Excluir: tirar ícones dos mais usados'); lixeira.title = excluindo ? 'Pronto' : 'Excluir'; lixeira.setAttribute('aria-pressed', String(excluindo));
      lixeira.querySelector('svg').innerHTML = excluindo ? '<path d="m5 12 4 4L19 6"/>' : '<path d="M4 7h16"/><path d="M10 11v6M14 11v6"/><path d="M6 7l1 13h10l1-13"/><path d="M9 7V4h6v3"/>'; restaurarIcones.hidden = !(excluindo && ocultosIcone.size);
    };
    // Buscar na internet, opção C (Rodrigo, 20/12/2026; supera a busca na tarja): o terceiro bloco, "Ícones novos", com o título no padrão do
    // "Mais usadas", a pílula de busca e o Buscar (botão do padrão, com o globo) de 36; os achados aparecem embaixo. Tocar marca; o Adicionar leva os
    // marcados para a biblioteca (no modelo, só na memória).
    const blocoNet = el('div', 'identificador-net'); blocoNet.hidden = true;
    const buscaNet = el('input', 'identificador-net-busca'); buscaNet.type = 'text'; buscaNet.placeholder = 'Ex.: pão, forno, bolo'; buscaNet.autocomplete = 'off'; buscaNet.enterKeyHint = 'search'; buscaNet.setAttribute('aria-label', 'Buscar ícones na internet'); buscaNet.dataset.textoLivre = '1';
    const caixaNet = el('div', 'identificador-net-caixa'); caixaNet.insertAdjacentHTML('beforeend', U.svg('<circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 5 5"/>')); caixaNet.append(buscaNet);
    const buscarNetBotao = P.linhaAdicionar('Buscar', 'Buscar', () => { clearTimeout(esperaNet); buscarNet(); }, () => {}).botao; buscarNetBotao.setAttribute('aria-label', 'Buscar ícones na internet');
    buscarNetBotao.querySelector('svg').innerHTML = '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/>'; // o globo: a busca é na internet
    const linhaBuscaNet = el('div', 'identificador-net-linha'); linhaBuscaNet.append(caixaNet, buscarNetBotao); // a pílula na linha toda; o Buscar embaixo, à direita, do tamanho do Configurar (Rodrigo, 20/12/2026)
    const blocoNovos = el('div', 'identificador-novos'); blocoNovos.append(el('p', 'identificador-novos-titulo', 'Ícones novos'), linhaBuscaNet, blocoNet);
    const avisoNet = el('p', 'identificador-net-aviso', 'Digite o que procura.'); avisoNet.setAttribute('role', 'status');
    const gradeNet = el('div', 'identificador-net-grade');
    // Achados marcáveis (Rodrigo, 20/12/2026): toca-se em cada um para marcar; o "Adicionar" ao lado da contagem, na mesma altura, leva os marcados para a biblioteca
    // (aqui, no modelo, para a grade dos Outros ícones, só na memória).
    const marcadosNet = new Set(); let achadosNet = [];
    // Acrescentar na biblioteca (Rodrigo, 20/12/2026): o Adicionar (o mesmo botão comprido das linhas) ao lado da contagem, na mesma altura.
    const addNet = P.linhaAdicionar('Acrescentar na biblioteca', 'Adicionar', () => {}, () => {}).botao;
    const rodapeNet = el('div', 'identificador-net-rodape'); rodapeNet.append(avisoNet, addNet);
    const pintarNet = () => {
      gradeNet.querySelectorAll('.account-icon-dot').forEach((b) => b.setAttribute('aria-pressed', String(marcadosNet.has(b.dataset.id))));
      addNet.disabled = !marcadosNet.size; addNet.setAttribute('aria-label', marcadosNet.size ? 'Adicionar ' + marcadosNet.size + ' à biblioteca' : 'Adicionar à biblioteca: marque os ícones');
      if (achadosNet.length) avisoNet.textContent = marcadosNet.size ? marcadosNet.size + (marcadosNet.size === 1 ? ' marcado' : ' marcados') + ' de ' + achadosNet.length + '.' : achadosNet.length + ' encontrados. Marque os que quer.';
    };
    addNet.onclick = () => {
      const novos = achadosNet.filter((ic) => marcadosNet.has(ic.id)); if (!novos.length) return;
      novos.forEach((ic) => { daNet.push(ic); todos.append(botaoIcone(ic)); }); // entram na grade dos Outros ícones (no modelo, nada é gravado)
      achadosNet = achadosNet.filter((ic) => !marcadosNet.has(ic.id)); gradeNet.querySelectorAll('.account-icon-dot').forEach((b) => { if (marcadosNet.has(b.dataset.id)) b.remove(); });
      marcadosNet.clear(); pintarNet(); avisoNet.textContent = novos.length + (novos.length === 1 ? ' adicionado' : ' adicionados') + ' à biblioteca.'; pintar();
    };
    blocoNet.append(gradeNet, rodapeNet);
    const daNet = []; let vezNet = 0; let esperaNet = 0; // os achados escolhidos (só na memória) e a busca da vez
    async function buscarNet() {
      const q = buscaNet.value.trim(); const vez = ++vezNet; gradeNet.replaceChildren(); achadosNet = []; marcadosNet.clear(); blocoNet.hidden = !q; pintarNet(); pintar();
      if (!q) { avisoNet.textContent = 'Digite o que procura.'; return; }
      if (!(window.CicluzIconLibrary && window.CicluzIconLibrary.buscar)) { avisoNet.textContent = 'A busca na internet não está disponível.'; return; }
      avisoNet.textContent = 'Buscando…';
      try {
        const achados = await window.CicluzIconLibrary.buscar(q); if (vez !== vezNet) return;
        if (!achados.length) { avisoNet.textContent = 'Nada encontrado para “' + q + '”. Tente outra palavra.'; return; }
        achadosNet = achados.map((a, k) => ({ id: 'net-' + vez + '-' + k, label: a.label.split(' · ')[0], path: a.path })); /* o nome sem a coleção */
        gradeNet.append(...achadosNet.map((ic) => { const b = botaoIcone(ic); b.onclick = () => { if (marcadosNet.has(ic.id)) marcadosNet.delete(ic.id); else marcadosNet.add(ic.id); pintarNet(); }; return b; }));
        pintarNet(); pintar();
      } catch (e) { if (vez === vezNet) avisoNet.textContent = 'Sem conexão com a internet. Tente de novo.'; }
    }
    buscaNet.addEventListener('input', () => { clearTimeout(esperaNet); esperaNet = setTimeout(buscarNet, 500); });
    buscaNet.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); clearTimeout(esperaNet); buscarNet(); } });
    pintarNet();
    // Personalizar ícone (Rodrigo, 20/12/2026): a folha com todos os ícones e o Buscar na internet; tocar escolhe na hora, o ✓ fecha e o ✕ volta o que estava.
    const corpoIcone = el('div', 'identificador-folha-corpo'); /* sem moldura (Rodrigo, 20/12/2026): os ícones a 12 da borda roxa */ const peIcone = el('div', 'compras-data-pe');
    const painelIcone = el('div', 'compras-escolha-painel identificador-folha-icone'); painelIcone.append(corpoIcone, peIcone);
    const linhaPersIcone = personalizar('Personalizar ícone', () => abrirIcone(true)); linhaPersIcone.append(painelIcone);
    let iconeAntes = ''; let iconeOk = false;
    const abrirIcone = U.flutuante(linhaPersIcone.botao, painelIcone, { rodape: peIcone, titulo: 'Personalizar ícone',
      aoAbrir: () => { iconeAntes = id.icone; iconeOk = false; }, aoConfirmar: () => { iconeOk = true; }, aoFechar: () => { if (!iconeOk && id.icone !== iconeAntes) { id.icone = iconeAntes; pintar(); } } });
    const linhaIcone = P.linha('Ícone', escolhidoIcone, faixaIcone); linhaIcone.classList.add('compras-campo-barra');
    const escolha = el('div', 'identity-pick'); escolha.append(linhaIcone); // identity-pick: o mesmo desenho e a mesma marcação dos ícones do sistema
    pintarFaixaIcone();
    // Cor e Ícone em cartões próprios, colados embaixo do Identificador (Rodrigo, 20/12/2026), como os do Anexar documentos: cada um com a sua borda.
    const quadro = P.quadro('Identificador');
    const cartao = () => el('fieldset', 'compras-fieldset compras-largo lancamento-bloco-colado');
    const quadroCor = cartao(); const quadroIcone = cartao();
    const blocos = el('div', 'lancamento-blocos-colados'); blocos.append(quadro);
    const iguais = (pai, filhos) => filhos.length === pai.children.length && filhos.every((x, k) => pai.children[k] === x);
    const repor = (q, ...l) => { const leg = q.querySelector(':scope > legend'); const filhos = [...(leg ? [leg] : []), ...l]; if (iguais(q, filhos)) return; const atuais = [...q.children]; const n = Math.min(atuais.length, filhos.length); const comeco = atuais.slice(0, n).every((x, k) => x === filhos[k]); if (comeco) { atuais.slice(n).forEach((x) => x.remove()); q.append(...filhos.slice(n)); } else q.replaceChildren(...filhos); U.iconarLinhas(q); }; // o que já está no lugar fica (o campo de busca não perde o cursor) // só troca o que mudou: não tira o foco de quem digita
    function pintar() {
      const texto = id.modo === 'text'; const icone = icones.find((x) => x.id === id.icone) || daNet.find((x) => x.id === id.icone);
      selo.style.background = id.cor; selo.style.color = tintaSobre(id.cor);
      if (texto) selo.textContent = id.letras || '—'; else selo.innerHTML = icone ? '<svg viewBox="0 0 24 24">' + icone.path + '</svg>' : '';
      letras.hidden = !texto; if (document.activeElement !== letras) letras.value = id.letras; tipo.no.classList.toggle('tem-letras', texto && letras.value.trim() !== ''); // com letras, o Tipo sobe e elas ficam embaixo
      [faixaIcone, usadosIcone, todos].forEach((g) => g.querySelectorAll('.account-icon-dot').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.id === id.icone)))); nomeIcone.textContent = icone ? icone.label : ''; iconeTopo.innerHTML = icone ? '<svg viewBox="0 0 24 24">' + icone.path + '</svg>' : '';
      linha.botao.setAttribute('aria-expanded', String(aberto)); seta.setAttribute('aria-expanded', String(aberto)); seta.classList.toggle('aberto', aberto); seta.querySelector('span').textContent = aberto ? 'Recolher' : 'Expandir';
      repor(quadro, linha, ...(aberto ? [tipo.no] : []));
      if (aberto) { if (!texto) repor(quadroIcone, linhaIcone, linhaPersIcone); repor(quadroCor, linhaCor, linhaPers); }
      repor(corpoIcone, blocoUsadosIcone, blocoDiversos, blocoNovos); addNet.hidden = !achadosNet.length;
      const cartoes = [quadro, ...(aberto ? [...(texto ? [] : [quadroIcone]), quadroCor] : [])]; /* o Ícone antes da Cor (Rodrigo, 20/12/2026) */ if (!iguais(blocos, cartoes)) blocos.replaceChildren(...cartoes);
      linha.querySelectorAll(':scope > .compras-campo-icone:not(.account-previa-icone)').forEach((x) => x.remove()); // o selo no lugar do ícone da linha
      if (repintar) repintar();
    }
    pintar();
    return blocos;
  }

  /* Cláusulas do contrato (Rodrigo, 15/12/2026), no desenho dos tipos de contrato: a linha "Cláusulas" com o Adicionar na ponta (como os Lacres) e, para
     cada uma, o título (opcional, com a lixeira) e o texto no quadro do Enviar (Ditar texto e Gravar áudio). O sistema não escreve cláusula nenhuma. */
  function clausulas(P, repintar) {
    const quadro = P.quadro('Cláusulas do contrato'); const itens = []; let abertas = true;
    const nota = el('div', 'lancamento-linha-nota'); nota.append(el('p', null, 'Escreva só o texto aprovado pela empresa. O sistema não cria cláusulas.'));
    const linhaBotao = P.linhaAdicionar('Cláusulas', 'Adicionar', () => { itens.push({ titulo: '', texto: '' }); abertas = true; pintar(itens.length - 1); }, () => { abertas = !abertas; pintar(); });
    linhaBotao.botao.setAttribute('aria-label', 'Adicionar cláusula');
    function pintar(focar) {
      linhaBotao.contar(itens.length, abertas, 'cláusula', 'cláusulas');
      const linhas = !abertas ? [] : itens.flatMap((c, k) => {
        const n = k + 1; const titulo = entrada('text', c.titulo, { maxLength: 120, placeholder: 'Título' }); titulo.dataset.textoLivre = '1'; titulo.oninput = () => { c.titulo = titulo.value; };
        const linhaTitulo = P.campo('Cláusula ' + n, titulo); linhaTitulo.classList.add('lancamento-retorno');
        linhaTitulo.append(P.acoesPelaSeta('cláusula ' + n, { aoExcluir: () => { itens.splice(k, 1); pintar(); } })); // a setinha faz sair a lixeira, como nos retornos (Rodrigo, 20/12/2026)
        const msg = U.mensagemEnvio(''); const caixa = msg.campos[0].querySelector('textarea'); caixa.maxLength = 4000; caixa.value = c.texto; caixa.dataset.textoLivre = '1'; caixa.placeholder = 'Texto da cláusula'; caixa.setAttribute('aria-label', 'Texto da cláusula ' + n); caixa.oninput = () => { c.texto = caixa.value; };
        msg.campos[0].querySelector('.compras-rotulo').textContent = 'Texto da cláusula ' + n;
        if (focar === k) queueMicrotask(() => titulo.focus());
        return [linhaTitulo, ...msg.campos];
      });
      P.repor(quadro, nota, linhaBotao, ...linhas); U.iconarLinhas(quadro); repintar();
    }
    pintar();
    return { quadro, itens };
  }

  /* Cartões de escolha (quadrados, como o Tipo de cliente PF / PJ e a Categoria do fornecedor Produto / Serviço), dentro do quadro. Só a marcação mostra o
     escolhido (Rodrigo, 15/12/2026): o nome não repete o texto; tocar de novo no marcado desmarca. */
  const desenhoDoMenu = (grupo, linha) => { try { const d = typeof iconeLinha !== 'undefined' && iconeLinha[grupo] && iconeLinha[grupo][linha]; if (typeof d === 'function') return { html: '<svg viewBox="0 0 24 24" aria-hidden="true">' + d() + '</svg>' }; } catch (e) { /* menu ainda não carregado */ } return { icone: 'fornecedor' }; };
  function caixaDeCartoes(rotulo, opcoes) {
    const caixa = el('div', 'account-status compras-situacao-quadro compras-tipo-pessoa');
    const nome = el('span', null, rotulo);
    const cartoes = U.cartoesEscolha({ rotulo: rotulo.replace(/\s*\*$/, ''), multiplo: false, desmarcavel: true, opcoes: opcoes.map((o) => ({ cor: 'var(--menu-accent)', ...o })) });
    caixa.append(nome, cartoes);
    return caixa;
  }
  // As contas: as do cadastro CNT - Grupos de Contas, com o ícone de cada uma; sem cadastro, as de exemplo do modelo.
  const contasExemplo = ['Caixa 1', 'Cofre', 'Banco Exemplo', 'Conta Digital Exemplo'].map((nome) => ({ id: nome, nome, detalhe: 'Conta ativa', sigla: 'CNT' }));
  // Só as liberadas para quem entrou: lado 'o' (origem, −) ou 'd' (destino, +), como na Transferência.
  const contasDoModelo = (lado) => () => { const H = window.CicluzHierarquia; const todas = typeof contasAtivas === 'function' ? contasAtivas() : []; const nomes = H && H.filtrarContas ? H.filtrarContas(todas, lado) : todas; return todas.length && T() && T().padrao.itensDeContas ? T().padrao.itensDeContas(nomes) : contasExemplo; };

  /* 1. Lançamento financeiro */
  /* Anexar documentos (Rodrigo, 15/12/2026): só as linhas "Anexar nota" e depois "Anexar pagamento", cada uma com a seta (sempre: mesmo sem foto ela abre os campos para preencher à mão) e a câmera; a foto tirada abre a linha sozinha. O resto fica escondido e aparece preenchido
     pela leitura da foto (a IA):
     - nota: fornecedor, tipo da nota (NF-e, NFC-e, NFS-e ou Outros), data da emissão e o número (Outros não tem número). Sem identificar o documento
       fiscal, o tipo vem Outros;
     - pagamento: fornecedor, vencimento, a forma (Pix, Boleto, Boleto com Pix ou Dinheiro) e o código. Sem identificar boleto nem Pix, vem Dinheiro:
       o vencimento é posto à mão e não há código.
     A leitura ainda não está ligada: no modelo a foto chega como "não identificado" (Outros / Dinheiro) e os campos ficam para preencher. */
  /* Grupos (Rodrigo, 19/12/2026): o bloco "Grupos" do Modelo de Lançamento, com uma linha de escolha por origem: VND - Grupos de Vendas, MER - Grupos de
     Mercadorias, DES - Grupos de Despesas e RET - Grupos de Retiradas. Cada linha abre a lista em níveis (o grupo e, dentro dele, os subgrupos ativos), lida do
     cadastro de cada origem por id (nada é copiado), com a mesma peça das Associações da Bandeira (U.escolhaNaLinha) e o selo do menu da origem. */
  function quadroGrupos(P) {
    const dadosDe = (nome, fn) => { try { const d = window[nome]; return (d && typeof d[fn] === 'function' && d[fn]()) || []; } catch (e) { return []; } };
    const ORIGENS = [
      { sigla: 'VND', titulo: 'Grupos de Vendas', cor: '#eab308', sinal: 'mais', ler: () => dadosDe('CicluzCaixaDados', 'gruposDeVendas').map((g) => ({ id: g.id, nome: g.nome, ativo: true, subgrupos: g.subgrupos.map((x) => ({ id: x.id, nome: x.nome, ativo: true })) })) },
      { sigla: 'CNT', titulo: 'Grupos de Contas', cor: '#f97316', sinal: 'mais_menos', contas: true },
      { sigla: 'DES', titulo: 'Grupos de Despesas', cor: '#ef4444', sinal: 'menos', ler: () => dadosDe('CicluzProducaoDados', 'gruposDespesa') },
      { sigla: 'MER', titulo: 'Grupos de Mercadorias', cor: '#22c55e', sinal: 'menos', ler: () => dadosDe('CicluzComprasDados', 'gruposMercadoria') },
      { sigla: 'RET', titulo: 'Grupos de Retiradas', cor: '#2563eb', sinal: 'menos', ler: () => dadosDe('CicluzComprasDados', 'gruposRetirada') },
    ];
    const linhas = ORIGENS.map((o) => {
      // CNT: o cadastro de contas é uma lista só (sem subgrupos): as contas ativas, com o ícone de cada uma.
      const itens = o.contas ? () => P.itensDeContas(typeof contasAtivas === "function" ? contasAtivas() : []) : () => o.ler().filter((g) => g.ativo).map((g) => {
        const subs = (g.subgrupos || []).filter((x) => x.ativo);
        return { id: g.id, nome: o.sigla + ' - ' + g.nome, detalhe: subs.length === 1 ? '1 subgrupo' : subs.length + ' subgrupos', sigla: o.sigla, cor: o.cor,
          filhos: subs.map((x) => ({ id: g.id + '|' + x.id, nome: x.nome, detalhe: o.sigla + ' - ' + g.nome, sigla: o.sigla, cor: o.cor })) };
      });
      const linha = U.escolhaNaLinha({ rotulo: o.sigla + ' - ' + o.titulo, itens, textoVazio: 'Selecione', vazio: o.contas ? 'Nenhuma conta cadastrada.' : 'Nenhum grupo cadastrado.', rotuloBusca: o.contas ? 'Buscar conta' : 'Buscar grupo ou subgrupo' });
      P.seloDoMenu(linha, o.sinal, o.cor); return linha;
    });
    return P.quadro('Grupos', ...linhas);
  }
  /* Conferência em vídeo (Rodrigo, 19/12/2026): a linha "Filmar produto" no desenho do "Retorno (-)" (a peça quadroDeLista: Expandir e + Adicionar). Cada +
     abre a câmera em vídeo (ou a escolha do arquivo) e soma um vídeo; a pessoa vai anexando vários, um depois do outro. Com vídeos, o nome vira a contagem
     e abre e recolhe a lista; cada vídeo tem a lixeira. No modelo os vídeos ficam só na tela (nada é gravado). */
  const DESENHO_RELOGIO = '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>'; // o reloginho do campo de hora (Horários do Agendar)
  const DESENHO_VIDEO = '<path d="m16 13 5.2 3.5a.5.5 0 0 0 .8-.4V7.9a.5.5 0 0 0-.8-.4L16 11"/><rect x="2" y="6" width="14" height="12" rx="2"/>';
  const DESENHO_CAMERA_MAIS = DESENHO_VIDEO + '<path d="M9 9.2v5.6M6.2 12h5.6"/>'; // a mesma câmera, com um + dentro: só no botão Adicionar (Rodrigo, 19/12/2026)
  function conferenciaEmVideo(P, repintar) {
    const entrada = el('input'); entrada.type = 'file'; entrada.accept = 'video/*'; entrada.setAttribute('capture', 'environment'); entrada.multiple = true; entrada.hidden = true;
    const tamanho = (b) => (b >= 1048576 ? (b / 1048576).toFixed(1).replace('.', ',') + ' MB' : Math.max(1, Math.round(b / 1024)) + ' KB');
    const lista = quadroDeLista(P, repintar, {
      titulo: 'Conferência', rotulo: 'Filmar produto', ariaAdicionar: 'Adicionar vídeo da conferência', iconeBotao: DESENHO_CAMERA_MAIS, singular: 'Vídeo da conferência', plural: 'Vídeos da conferência', desenho: DESENHO_VIDEO,
      nomeDoItem: (k) => 'Vídeo ' + (k + 1), textoDoItem: (v) => v.name + ' · ' + tamanho(v.size), aoAdicionar: () => entrada.click(),
    });
    entrada.addEventListener('change', () => { lista.adicionar(...entrada.files); entrada.value = ''; });
    lista.quadro.append(entrada); return lista.quadro;
  }
  /* Discriminação da conferência (Rodrigo, 19/12/2026): a MESMA peça dos itens da Lançar Mercadoria (lancamentos/itens-da-nota.js), com as mesmas regras:
     Adicionar item abre os campos (produto, grupo, quantidade, valor unitário, total, desconto ou acréscimo do item) e, embaixo, o desconto ou acréscimo da
     nota, em R$ e em %, para todos os itens ou só para os escolhidos. No modelo o estado fica só na tela (nada é gravado). */
  function discriminacaoDaConferencia(P, repintar) {
    const IT = window.CicluzItensDaNota; if (!IT) return [];
    const ICONE = T().pecas.ICONE;
    const estado = { notaAjuste: '', notaValor: '', notaTodos: '', notaItens: new Set(), discriminar: true, itens: [], descontoTipo: '', descontoValor: '', linhaComErro: null };
    const itensBox = el('div', 'compras-etapa lancamento-lista'); const avisoSoma = el('p', 'profiles-error'); avisoSoma.setAttribute('role', 'status'); const totaisLinha = [];
    let bloco = null;
    const previa = () => {
      const c = estado.itens.length ? IT.calcular(estado) : null; const desconto = c ? c.descontoGeralCentavos : 0;
      return { total: c ? Math.max(0, c.totalItensCentavos - desconto) : 0, desconto, juros: 0, linhas: c ? c.itens.map((i) => i.valorTotalCentavos) : [], diferenca: 0 };
    };
    const recalcular = () => { const p = previa(); totaisLinha.forEach((no, i) => { no.value = IT.reais(p.linhas[i] || 0); }); if (bloco) bloco.recalculado(p); };
    const chave = P.chave('Discriminar conferência', true, ['Sim', 'Não'], (sim) => { estado.discriminar = sim; bloco.desenhar(); });
    const quadro = P.quadro('Discriminação da conferência', chave);
    bloco = IT.criar({ estado, P, ICONE, repintar, recalcular, previa, totaisLinha, itensBox, avisoSoma, cadastros: { grupos: [] }, comAtual: (lista) => lista, redesenhar: () => bloco.desenhar(),
      textos: { itens: 'Itens da conferência', totalNota: 'Total da conferência', vazio: 'Nenhum item na conferência.' } });
    bloco.definirQuadro(quadro, chave); bloco.desenhar();
    return [quadro, itensBox];
  }
  function documentos(P, repintar, dataDoLancamento, aoMudarLancamento) {
    const ICONE = T().pecas.ICONE;
    function comFoto(rotulo, aoTirar) {
      const entradaFoto = el('input'); entradaFoto.type = 'file'; entradaFoto.accept = 'image/*'; entradaFoto.setAttribute('capture', 'environment'); entradaFoto.hidden = true;
      const l = P.linhaDeAcao(rotulo, ICONE.foto, rotulo + ': tirar foto', () => entradaFoto.click());
      // O expandir no desenho do "Selecione ⌄" das escolhas (Rodrigo, 15/12/2026): o texto e a setinha, sem o redondo.
      const seta = el('button', 'lancamento-anexo-seta'); seta.type = 'button'; const setaTexto = el('span', null, 'Expandir'); seta.append(setaTexto); seta.insertAdjacentHTML('beforeend', U.svg('<path d="m6 9 6 6 6-6"/>'));
      l.botao.before(seta); l.no.append(entradaFoto);
      const previa = el('div', 'lancamento-anexo-previa'); const peca = { no: l.no, previa, aberto: false, arquivo: null, campos: () => [], conferidos: new Set() };
      // Conferência (Rodrigo, 16/12/2026): a chave C/conf · S/conf (como C/lacre · S/lacre) marca ou desmarca o check de todos os campos de baixo;
      // cada campo tem o seu check redondo de 24, e com todos marcados a chave fica em C/conf sozinha.
      const conf = U.quadroSituacao(rotulo.replace('\u200B', '') + ': conferência', false, { textos: ['C/conf', 'S/conf'], aoMudar: (v) => { peca.conferidos.clear(); if (v) peca.campos().forEach((c) => peca.conferidos.add(c)); pintarChecks(); } });
      // A chave não se liga à mão (Rodrigo, 16/12/2026): ela só vira C/conf quando todos os campos de baixo estão conferidos; até lá fica pendente.
      const botaoConf = conf.querySelector('[role=switch]'); botaoConf.onclick = (e) => { e.preventDefault(); e.stopPropagation(); U.avisar('Confira os campos um por um: a chave fica em C/conf quando todos estiverem conferidos.'); }; botaoConf.setAttribute('aria-readonly', 'true');
      peca.chave = conf; const chaveConf = conf.querySelector('.account-status-row'); chaveConf.classList.add('lancamento-conf'); l.botao.after(chaveConf); // ordem (Rodrigo, 16/12/2026, opção 2): Expandir, a foto, a chave
      const desenhar = () => {
        seta.classList.toggle('aberto', peca.aberto); seta.setAttribute('aria-expanded', String(peca.aberto));
        seta.title = peca.aberto ? 'Recolher' : 'Expandir'; setaTexto.textContent = seta.title; seta.setAttribute('aria-label', rotulo + ': ' + seta.title.toLowerCase());
        previa.replaceChildren();
        if (peca.arquivo) { const img = el('img'); img.src = peca.arquivo.url; img.alt = ''; previa.append(img, el('span', 'lancamento-anexo-nome', peca.arquivo.nome)); }
      };
      seta.onclick = (e) => { e.stopPropagation(); peca.aberto = !peca.aberto; desenhar(); pintar(); };
      entradaFoto.onchange = () => { const f = entradaFoto.files && entradaFoto.files[0]; if (!f) return; if (peca.arquivo) URL.revokeObjectURL(peca.arquivo.url); peca.arquivo = { url: URL.createObjectURL(f), nome: f.name || 'foto' }; peca.aberto = true; entradaFoto.value = ''; desenhar(); aoTirar(); pintar(); };
      desenhar(); return peca;
    }
    // Os checks de conferência: um botão redondo de 24 na ponta de cada campo do anexo (nasce uma vez por linha).
    function pintarChecks() {
      for (const peca of [nota, pagamento]) {
        const campos = peca.campos();
        for (const c of campos) {
          if (!c._conferir) {
            const b = el('button', 'lancamento-conferir'); b.type = 'button';
            const nome = ((c.querySelector('.compras-rotulo, legend, span') || {}).textContent || 'campo').replace(/\s*\*$/, '').trim();
            b.setAttribute('aria-label', 'Conferido: ' + nome); b.title = 'Conferir ' + nome;
            b.onclick = (e) => { e.stopPropagation(); e.preventDefault(); if (peca.conferidos.has(c)) peca.conferidos.delete(c); else peca.conferidos.add(c); pintarChecks(); };
            c._conferir = b; c.classList.add('tem-conferir'); c.append(b);
          }
          c._conferir.setAttribute('aria-pressed', String(peca.conferidos.has(c)));
        }
        peca.chave.ativo = campos.length > 0 && campos.every((c) => peca.conferidos.has(c));
      }
    }
    const lido = (ph = 'Lido da foto') => entrada('text', '', { placeholder: ph });
    const avisoDe = (texto) => { const a = el('div', 'lancamento-linha-nota'); a.append(el('p', null, texto)); return a; };
    const NAO_LIGADA = 'A leitura por IA ainda é só o desenho: o que não foi identificado fica para preencher.';
    // Nota
    let tipoNotaV = '';
    const fornecedorNota = lido(); const emissao = P.data('Data da emissão');
    const tipoNota = P.barra('Tipo nota/\u200BRecebimento', [['nfe', 'NF-e'], ['nfce', 'NFC-e'], ['nfse', 'NFS-e'], ['outros', 'Outros']], '', (v) => { tipoNotaV = v; pintar(); }, undefined, true);
    const linhaNumero = P.campo('Nº da nota', entrada('text', '', { placeholder: 'Lido da foto', inputMode: 'numeric', maxLength: 20 }));
    // Valores (Rodrigo, 16/12/2026): o da nota e o do documento de pagamento; diferentes, aparece o custo (a diferença) e a despesa em que ele entra.
    const dinheiroEm = (rotulo) => { const i = entrada('text', '', { placeholder: 'R$ 0,00', inputMode: 'numeric' }); i.dataset.money = 'true'; i.setAttribute('aria-label', rotulo); i.addEventListener('input', () => pintarDiferenca()); i.addEventListener('change', () => pintarDiferenca()); return i; };
    const centavos = (i) => { const d = String(i.value || '').replace(/\D/g, ''); return d ? Number(d) : null; };
    const reais = (c) => (c < 0 ? '−' : '') + 'R$ ' + (Math.abs(c) / 100).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    const valorNota = dinheiroEm('Valor nota/Recebimento'); const linhaValorNota = P.campo('Valor nota/\u200BRecebimento', valorNota);
    const valorPag = dinheiroEm('Valor doc./Pagamento'); const linhaValorPag = P.campo('Valor doc./\u200BPagamento', valorPag);
    const linhaCusto = P.leitura('Custo (diferença)', 'R$ 0,00');
    // A despesa do custo (Rodrigo, 16/12/2026): o mesmo campo "DES - Grupos de Despesas" das Associações da Bandeira, com o ícone do menu de
    // despesas (o −$ vermelho) e a lista em níveis: o grupo e, dentro dele, os subgrupos ativos (lidos do cadastro, por id).
    const COR_DES = '#ef4444';
    const gruposDespesa = () => ((window.CicluzProducaoDados && window.CicluzProducaoDados.gruposDespesa && window.CicluzProducaoDados.gruposDespesa()) || []).filter((g) => g.ativo).map((g) => {
      const subs = (g.subgrupos || []).filter((s) => s.ativo);
      return { id: g.id, nome: 'DES - ' + g.nome, detalhe: subs.length === 1 ? '1 subgrupo' : subs.length + ' subgrupos', sigla: 'DES', cor: COR_DES,
        filhos: subs.map((s) => ({ id: g.id + '|' + s.id, nome: s.nome, detalhe: 'DES - ' + g.nome, sigla: 'DES', cor: COR_DES })) };
    });
    const despesa = U.escolhaNaLinha({ rotulo: 'DES - Grupos de Despesas *', itens: gruposDespesa, textoVazio: 'Selecione', vazio: 'Nenhum grupo de despesa cadastrado.', rotuloBusca: 'Buscar grupo ou subgrupo' });
    P.seloDoMenu(despesa, 'menos', COR_DES); despesa.classList.add('lancamento-linha-des'); // o −$ vermelho do menu de despesas
    // A diferença só mostra ou esconde as duas linhas (sem redesenhar o bloco: o cursor continua no valor que está sendo digitado).
    function pintarDiferenca() { const n = centavos(valorNota), p = centavos(valorPag); const dif = n != null && p != null ? p - n : 0; linhaCusto.valor.textContent = reais(dif); linhaCusto.hidden = despesa.hidden = dif === 0; if (typeof pagamento !== 'undefined' && pagamento.chave) pintarChecks(); }
    const nota = comFoto('Anexar nota/\u200BRecebimento', () => { tipoNota.value = 'outros'; U.avisar(NAO_LIGADA); });
    // Pagamento (Rodrigo, 16/12/2026): fornecedor, vencimento, forma de pagamento (barra) e o código, nessa ordem, como a nota (fornecedor, emissão,
    // tipo e número). Boleto: o vencimento e o código vêm do próprio boleto. Pix: o código é posto à mão. Dinheiro (nota branca): sem código, e o
    // vencimento só numa sexta-feira, da data do lançamento em diante.
    let formaV = '';
    const fornecedorPag = lido(); const venc = P.data('Vencimento');
    const forma = P.barra('Tipo doc./\u200BPagamento', [['boleto-barras', 'Cód. barra'], ['boleto-pix', 'Cód. Pix'], ['pix', 'Pix'], ['dinheiro', 'Dinheiro']], '', (v) => { formaV = v; regraDoVencimento(); pintar(); }, undefined, true);
    const campoCodigo = entrada('text', '', { placeholder: 'Lido do boleto', inputMode: 'numeric' });
    const linhaCodigo = P.campo('Código', campoCodigo);
    const pagamento = comFoto('Anexar doc./\u200BPagamento', () => { forma.value = 'dinheiro'; formaV = 'dinheiro'; regraDoVencimento(); U.avisar(NAO_LIGADA); });
    const linhaFornNota = P.campo('Fornecedor', fornecedorNota); const linhaFornPag = P.campo('Fornecedor', fornecedorPag);
    function regraDoVencimento() {
      if (formaV !== 'dinheiro') { venc.limitar(null); return; }
      const desde = (dataDoLancamento && dataDoLancamento()) || new Date().toISOString().slice(0, 10);
      venc.limitar((iso) => iso >= desde && new Date(iso + 'T12:00:00Z').getUTCDay() === 5, 'Em dinheiro o vencimento é numa sexta-feira, da data do lançamento em diante.');
    }
    if (aoMudarLancamento) aoMudarLancamento(regraDoVencimento);
    // Dois blocos colados (Rodrigo, 16/12/2026): a nota/recebimento e o doc./pagamento, cada um com a sua borda; ao expandir, o fim de um encosta no começo do outro.
    const quadro = P.quadro('Anexar documentos'); const quadroPag = el('fieldset', 'compras-fieldset compras-largo lancamento-bloco-colado');
    const blocos = el('div', 'lancamento-blocos-colados'); blocos.append(quadro, quadroPag);
    function pintar() {
      const daNota = !nota.aberto ? [] : [...(nota.arquivo ? [nota.previa, avisoDe('Preenchido pela leitura da foto da nota.')] : [avisoDe('Sem foto: preencha à mão ou tire a foto da nota.')]), linhaFornNota, emissao.no, tipoNota.no, ...(tipoNotaV !== 'outros' ? [linhaNumero] : []), linhaValorNota];
      const comCodigo = formaV !== 'dinheiro';
      linhaCodigo.querySelector('.compras-rotulo').textContent = formaV === 'boleto-barras' ? 'Nº do código de barras do boleto' : formaV === 'boleto-pix' ? 'Nº do código Pix do boleto' : formaV === 'pix' ? 'Nº do Pix' : 'Nº do doc.';
      { const ic = linhaCodigo.querySelector('.compras-campo-icone'); if (ic) ic.innerHTML = U.svg(U.iconeDoCampo(linhaCodigo.querySelector('.compras-rotulo').textContent)); } // o ícone acompanha o tipo
      linhaNumero.querySelector('.compras-rotulo').textContent = tipoNotaV === 'nfe' ? 'Nº da NF-e' : tipoNotaV === 'nfce' ? 'Nº da NFC-e' : tipoNotaV === 'nfse' ? 'Nº da NFS-e' : 'Nº da nota';
      campoCodigo.placeholder = formaV === 'pix' ? 'Digite ou cole o número' : 'Lido do boleto';
      const aviso = formaV === 'dinheiro' ? 'Em dinheiro (nota branca): o vencimento é numa sexta-feira, do lançamento em diante, e não há código.'
        : formaV === 'pix' ? 'Pix: o código é posto à mão.'
        : formaV ? 'Boleto: o vencimento e o código vêm do próprio boleto.'
        : pagamento.arquivo ? 'Preenchido pela leitura da foto do pagamento.' : 'Sem foto: preencha à mão ou tire a foto do pagamento.';
      const doPag = !pagamento.aberto ? [] : [...(pagamento.arquivo ? [pagamento.previa] : []), avisoDe(aviso), linhaFornPag, venc.no, forma.no, ...(comCodigo ? [linhaCodigo] : []), linhaValorPag, linhaCusto, despesa];
      P.repor(quadro, nota.no, ...daNota); quadroPag.replaceChildren(pagamento.no, ...doPag.filter(Boolean)); pintarDiferenca();
      nota.campos = () => daNota.filter((c) => !c.hidden && c !== nota.previa && !c.classList.contains('lancamento-linha-nota'));
      pagamento.campos = () => doPag.filter((c) => !c.hidden && c !== pagamento.previa && !c.classList.contains('lancamento-linha-nota'));
      pintarChecks();
      U.iconarLinhas(quadro); U.iconarLinhas(quadroPag); repintar();
    }
    // Pendente: um anexo em uso (aberto, com foto ou com algum check) que ainda tem campo sem conferir. Enquanto houver, o Salvar não salva.
    blocos.pendente = () => { for (const [peca, nome] of [[nota, 'Anexar nota/Recebimento'], [pagamento, 'Anexar doc./Pagamento']]) { const c = peca.campos(); if ((peca.aberto || peca.arquivo || peca.conferidos.size) && !(c.length && c.every((x) => peca.conferidos.has(x)))) return 'Conferência pendente em ' + nome + ': confira todos os campos antes de salvar.'; } return ''; };
    pintar(); return blocos;
  }

  function modeloFinanceiro() {
    let docs = null; // os dois blocos do Anexar documentos (dizem se a conferência está pendente)
    const X = T(); if (!X || !X.padrao) return U.avisar('Modelo indisponível: a tela de Transferências não foi carregada.');
    const P = X.padrao;
    U.dialogo({
      titulo: 'Modelo de lançamento', subtitulo: 'Design System / Modelos de Tela / Lançamento', largo: true, padrao: true,
      classe: 'compras-form-padrao lancamento-tela ds-modelo', cor: COR, corTexto: COR_TEXTO, rotuloSalvar: 'Salvar',
      montar: (form, dlg) => {
        const repintar = () => form.dispatchEvent(new Event('focusout'));
        U.botaoSalvarECriar(dlg, form);
        // Linha de Voltar · Avançar embaixo do rodapé (Rodrigo, 15/12/2026), para mostrar o par de navegação no mesmo tamanho e vão dos outros botões.
        setTimeout(() => {
          const acoes = dlg.querySelector('.compras-dialog-acoes'); if (!acoes) return;
          const seta = (d) => '<svg class="footer-action-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="' + d + '"/></svg>';
          const voltar = botao('Voltar', () => U.avisar(NADA_GRAVA), 'btn ghost footer-cancel-accent form-back-action'); voltar.insertAdjacentHTML('beforeend', seta('m15 5-7 7 7 7'));
          const avancar = botao('Avançar', () => U.avisar(NADA_GRAVA), 'btn footer-save-accent form-next-action'); avancar.insertAdjacentHTML('beforeend', seta('m9 5 7 7-7 7'));
          const linha = el('div', 'actions compras-dialog-acoes compras-modelo-nav'); linha.append(voltar, avancar); acoes.after(linha, U.nota(NADA_GRAVA)); // o aviso do modelo fica embaixo dos botões: o vão do último bloco aos botões é 60 (Rodrigo, 15/12/2026) form.dispatchEvent(new Event('focusout'));
        }, 0);
        if (X.subirAoAbrir) X.subirAoAbrir(form);
        const calc = X.calculadora('Valor do lançamento *');
        const anexos = X.quadroAnexar({ tela: 'modelo' });

        // Datas e horários: data com calendário, data vazia, hora com roleta e dias com − e + (Tempo de aceite).
        const linhaHora = P.hora('Hora').no;
        const aceite = X.pecas.opcaoAceite('Tempo de aceite', { noPadrao: true });
        const dataLanc = P.data('Data do lançamento *', hoje());
        const qDatas = P.quadro('Data/Horário', dataLanc.no, P.data('Vencimento').no, linhaHora, aceite.no);
        // Bloco Data (Rodrigo, 18/12/2026): os três tipos de data. 1) Só a data: o toque na linha abre o preenchimento (calendário).
        // 2) A data com uma pílula embaixo, só "Hoje". 3) A data com a pílula "Hoje · Ontem · Anteontem". Tocar na pílula põe a data; mudar a data acende a pílula que bate.
        const diasAtras = (n) => { const d = new Date(); d.setDate(d.getDate() - n); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
        // A pílula sai de dentro da barra para a linha da data: leva junto o desmarcar (tocar de novo na marcada deixa sem escolha).
        const levarPilula = (barra, linha) => {
          const pilula = barra.no.querySelector('.compras-barra-escolha'); pilula.classList.add('data-pilula');
          pilula.addEventListener('click', (e) => { const b = e.target.closest('.compras-barra-opcao'); if (!b || b.disabled || b.getAttribute('aria-checked') !== 'true') return; e.stopPropagation(); barra.value = ''; }, true);
          linha.append(pilula); linha.classList.add('compras-campo-barra', 'barra-com-valor', 'data-com-pilula');
        };
        const dataComPilula = (rotulo, opcoes, pontas = false) => {
          const data = P.data(rotulo); const ATRAS = { hoje: 0, ontem: 1, anteontem: 2, amanha: -1, depois: -2 }; // Amanhã e Depois de amanhã: dias para a frente (Agendar)
          const barra = P.barra(rotulo, opcoes, '', (v) => { if (v === 'outros') { data.caixa.querySelector('button').click(); return; } data.definir(v ? diasAtras(ATRAS[v]) : ''); }, undefined, true);
          levarPilula(barra, data.no);
          if (pontas) data.no.querySelector('.data-pilula').classList.add('pilula-pontas'); // Agendar: as duas pontas maiores (Rodrigo, 20/12/2026)
          // O botão redondo do calendário fica na linha também com "Lançar" (Rodrigo, 19/12/2026; supera o de 18/12/2026, que o tirava).
          data.input.addEventListener('change', () => { const v = Object.keys(ATRAS).find((k) => opcoes.some(([id]) => id === k) && diasAtras(ATRAS[k]) === data.valor()) || (data.valor() && opcoes.some(([id]) => id === 'outros') ? 'outros' : ''); if (barra.value !== v) barra.value = v; });
          return data.no;
        };
        // 2) Só hoje (Rodrigo, 18/12/2026): sem calendário; a data aparece quando toca na pílula Hoje (tocar de novo tira).
        const soHoje = () => {
          const linha = P.leitura('Data', 'DD/MM/AA'); const vazio = 'DD/MM/AA';
          const barra = P.barra('Data', [['hoje', 'Hoje']], '', (v) => { linha.valor.textContent = v ? new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: '2-digit', year: '2-digit' }).format(new Date()) : vazio; }, undefined, true);
          levarPilula(barra, linha);
          return linha;
        };
        const qSoData = P.quadro('Data', P.data('Data').no, soHoje(), dataComPilula('Data', [['hoje', 'Hoje'], ['ontem', 'Ontem'], ['anteontem', 'Anteontem'], ['outros', 'Lançar']]));

        // Agendar (Rodrigo, 20/12/2026): um bloco só, um embaixo do outro: a data, os horários e a Repetição (a mesma peça, dentro do bloco).
        // Data: a pílula fixa e cinza Anteontem · Ontem · Hoje · Amanhã · Depois de amanhã (tocar marca, tocar de novo desmarca); outro dia pelo calendário da linha.
        const dataAgendar = dataComPilula('Data', [['anteontem', 'Anteontem'], ['ontem', 'Ontem'], ['hoje', 'Hoje'], ['amanha', 'Amanhã'], ['depois', 'Depois de amanhã']], true);
        const qAgendar = repeticao(P, repintar); qAgendar.querySelector(':scope > legend').textContent = 'Agendar';
        const linhaRepeticao = qAgendar.querySelector(':scope > .repetir-chave'); // a data e os horários entram antes da Repetição
        linhaRepeticao.before(dataAgendar);
        // Horários (Rodrigo, 20/12/2026), no funcionamento do Lacre: + Adicionar abre a roleta da hora (a mesma do campo de hora do sistema); a hora escolhida
        // desce para a lista ("Horário 1 · 08:00", "Horário 2"…). Cada horário, o primeiro também, tem a setinha com Excluir e Editar (Editar abre a roleta na hora dele).
        // Sem nenhum horário, o agendamento fica sem hora (não há chave Sim/Não: a lista vazia é o "não"). Hora repetida não entra.
        let editando = null; let mexeu = false; // só entra o que a pessoa escolheu: abrir e fechar sem mexer não cria 00:00
        const roleta = U.campoHora({ rotulo: 'Horário', aoFechar: () => {
          const v = roleta.input.value; const item = editando; editando = null;
          if (!mexeu) return; mexeu = false;
          if (!/^\d\d:\d\d$/.test(v) || roleta.input.validationMessage) return;
          if (horarios.itens.some((h) => h !== item && h.hora === v)) { U.avisar('O horário ' + v + ' já está na lista.'); return; }
          if (item) { item.hora = v; horarios.desenhar(); } else horarios.adicionar({ hora: v });
        } });
        const abrirRoleta = (item) => { editando = item; mexeu = false; roleta.input.value = item ? item.hora : ''; roleta.input.dispatchEvent(new Event('input')); roleta.input.click(); };
        const horarios = quadroDeLista(P, repintar, {
          quadro: qAgendar, antes: linhaRepeticao, rotulo: 'Horários', ariaAdicionar: 'Adicionar horário', singular: 'Horário', plural: 'Horários', desenho: DESENHO_RELOGIO,
          nomeDoItem: (k) => 'Horário ' + (k + 1), textoDoItem: (h) => h.hora, aoAdicionar: () => abrirRoleta(null), aoEditar: (h) => abrirRoleta(h),
        });
        ['pointerdown', 'wheel', 'keydown', 'input'].forEach((ev) => roleta.painel.addEventListener(ev, () => { mexeu = true; }, { passive: true, capture: true }));
        roleta.caixa.hidden = true; horarios.linha.append(roleta.caixa, roleta.painel); // a roleta não tem linha própria: abre pela linha Horários

        // Transferências (Rodrigo, 16/12/2026): origem, destino (ou vários destinos com a chave Múltiplos) e o lacre; o bloco termina aí.
        // Depois, o bloco "Transferências de retorno" (a mesma peça da Nova Transferência).
        const origem = U.escolhaNaLinha({ rotulo: 'CNT Origem (-) *', itens: contasDoModelo('o'), textoVazio: 'Selecione', vazio: 'Nenhuma conta.', rotuloBusca: 'Buscar conta' });
        const destino = U.escolhaNaLinha({ rotulo: 'CNT Destino (+) *', itens: contasDoModelo('d'), textoVazio: 'Selecione', vazio: 'Nenhuma conta.', rotuloBusca: 'Buscar conta' });
        const destinos = U.escolhaNaLinha({ rotulo: 'CNT Destinos (+) *', itens: contasDoModelo('d'), valor: [], textoVazio: 'Escolher', vazio: 'Nenhuma conta.', rotuloBusca: 'Buscar conta', varios: true });
        P.seloDoMenu(origem, 'menos', '#f97316'); P.seloDoMenu(destino, 'mais', '#f97316'); P.seloDoMenu(destinos, 'mais', '#f97316'); // −$ sai, +$ entra (Rodrigo, 16/12/2026)
        let multiplo = false;
        const linhaMultiplo = P.chave('Múltiplos CNT Destinos (+)', false, ['Sim', 'Não'], (v) => { multiplo = v; pintarTransf(); });
        P.seloDoMenu(linhaMultiplo, 'mais', '#f97316'); // o mesmo ícone do destino (Rodrigo, 19/12/2026)
        const lacre = P.lacre('Lacre Destino (+)', { com: false, numero: '' }, (v) => { lacre.pintar(); if (v) lacre.campo.focus(); });
        const qEscolhas = P.quadro('Transferências');
        function pintarTransf() { P.repor(qEscolhas, origem, multiplo ? destinos : destino, linhaMultiplo, lacre); U.iconarLinhas(qEscolhas); repintar(); }
        const qRetornos = P.retornos('Transferência/Retorno', [], () => repintar());
        pintarTransf();

        // Opções (Rodrigo, 15/12/2026): cartões Produto / Serviço (o desenho da Categoria do fornecedor: ícone do menu e a cor da origem, MER verde e DES vermelho)
        // e as barras de 2 e de 3, todos no mesmo padrão: escolhido, o nome encolhe e o escolhido aparece embaixo; tocar de novo desmarca. Depois, as chaves.
        const qOpcoes = P.quadro('Opções',
          caixaDeCartoes('Tipo do documento', [{ id: 'produto', titulo: 'Produto', detalhe: 'Mercadoria', ...desenhoDoMenu('3:Cadastros Geral', 'MER - Fornecedores'), cor: U.corOrigem('mercadorias', U.COR) }, { id: 'servico', titulo: 'Serviço', detalhe: 'Prestação de serviço', ...desenhoDoMenu('2:Cadastros Geral', 'DES - Fornecedores'), cor: U.corOrigem('despesas', '#ef4444') }]),
          P.barra('Desconto ou acréscimo', [['desconto', 'Desconto'], ['acrescimo', 'Acréscimo']], '', null, undefined, true).no,
          P.barra('Situação do pagamento', [['aberto', 'Em aberto'], ['pago', 'Pago'], ['atrasado', 'Atrasado']], '', null, undefined, true).no,
          P.chave('Realizado', false, ['Sim', 'Não']));

        // Valores: dinheiro (máscara R$), percentual, quantidade, texto curto e uma linha só de leitura.
        const dinheiro = entrada('text', '', { placeholder: 'R$ 0,00', inputMode: 'numeric' }); dinheiro.dataset.money = 'true'; dinheiro.setAttribute('aria-label', 'Valor dos juros');
        const pct = entrada('text', '', { placeholder: '0,00%', inputMode: 'decimal' }); if (U.mascaraPercentual) U.mascaraPercentual(pct);
        const qtd = entrada('number', '', { min: 0, placeholder: 'Ex.: 3' });
        const doc = entrada('text', '', { placeholder: 'Ex.: 000123', maxLength: 30 });
        const qValores = P.quadro('Valores', P.campo('Valor dos juros (R$)', dinheiro), P.campo('Percentual', pct), P.campo('Quantidade', qtd), P.campo('Nº do documento', doc), P.leitura('Total com juros', 'R$ 0,00'));

        const qConferencia = conferenciaEmVideo(P, repintar);
        const qDiscConf = discriminacaoDaConferencia(P, repintar);

        const corpo = el('div', 'compras-etapa');
        docs = documentos(P, repintar, () => dataLanc.valor(), (fn) => dataLanc.input.addEventListener('change', fn));
        corpo.append(anexos.no, docs, qDatas, qSoData, qEscolhas, qRetornos, qConferencia, ...qDiscConf, quadroGrupos(P), qOpcoes, qValores, qAgendar, identificador(P, repintar), observacao(P, form));
        form.append(calc.no, corpo);
        return {};
      },
      salvar: () => { const p = docs && docs.pendente(); if (p) return p; U.avisar(NADA_GRAVA); },
    });
  }

  /* 2. Preenchimento em etapas */
  function modeloPreenchimento() {
    const X = T(); if (!X || !X.padrao || !window.CicluzStepper) return U.avisar('Modelo indisponível: as peças do cadastro não foram carregadas.');
    const P = X.padrao;
    const ETAPAS = ['Dados', 'Contato', 'Endereço', 'Contrato', 'Revisão'];
    const dlg = U.dialogo({
      titulo: 'Modelo de preenchimento', subtitulo: 'Design System / Modelos de Tela / Preenchimento em etapas', largo: true, padrao: true,
      classe: 'compras-form-padrao ds-modelo', cor: COR, corTexto: COR_TEXTO, rotuloSalvar: 'Salvar',
      montar: (form, d) => {
        // Etapa 1 · Dados: situação, cartões de escolha, barra, texto, CPF, data, lista.
        const situacao = P.chave('Situação', true, ['Ativo', 'Inativo']);
        const tipoCadastro = caixaDeCartoes('Tipo de cadastro *', [{ id: 'pf', titulo: 'Pessoa física', detalhe: 'Cadastro por CPF', icone: '<path d="M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm-7 8a7 7 0 0 1 14 0"/>' }, { id: 'pj', titulo: 'Pessoa jurídica', detalhe: 'Cadastro por CNPJ', icone: '<path d="M4 21V5l8-2v18M12 9h8v12M8 8v.01M8 12v.01M8 16v.01M16 13v.01M16 17v.01"/>' }].map((o, k) => ({ ...o, marcado: k === 0 })));
        const nome = entrada('text', '', { placeholder: 'Ex.: Maria Exemplo', maxLength: 120 });
        const cpf = mascara(entrada('text', '', { placeholder: '000.000.000-00', inputMode: 'numeric', maxLength: 14 }), R().cpfMask); cpf.setAttribute('aria-label', 'CPF');
        const nasc = P.data('Data de nascimento');
        const genero = seletor([['masculino', 'Masculino'], ['feminino', 'Feminino'], ['nao-informar', 'Prefiro não informar']], '', 'Selecione');
        const etapa1 = el('div', 'compras-etapa compras-largo');
        etapa1.append(P.quadro('Situação', situacao, tipoCadastro),
          P.quadro('Identificação', P.barra('Tipo de pessoa', [['fisica', 'Física'], ['juridica', 'Jurídica']], 'fisica').no, P.campo('Nome completo *', nome), P.campo('CPF *', cpf), nasc.no, P.campo('Gênero', genero)));

        // Etapa 2 · Contato: telefone, e-mail, pílulas de várias escolhas e a chave.
        const PH = window.CicluzPhoneBR;
        const tel = mascara(entrada('tel', '', { placeholder: '(00) 00000-0000', inputMode: 'tel', maxLength: 16 }), PH && PH.mask);
        const email = entrada('email', '', { placeholder: 'nome@exemplo.com', maxLength: 120 });
        const canais = el('div', 'compras-chips'); canais.setAttribute('role', 'group'); canais.setAttribute('aria-label', 'Canais de contato');
        ['WhatsApp', 'E-mail', 'Ligação', 'SMS'].forEach((n, i) => { const b = botao(n, () => { b.classList.toggle('ativo'); b.setAttribute('aria-pressed', String(b.classList.contains('ativo'))); }, 'compras-chip' + (i === 0 ? ' ativo' : '')); b.setAttribute('aria-pressed', String(i === 0)); canais.append(b); });
        const linhaCanais = P.linha('Canais de contato', canais); linhaCanais.classList.add('compras-campo-barra');
        const etapa2 = el('div', 'compras-etapa compras-largo');
        etapa2.append(P.quadro('Contato', P.campo('WhatsApp *', tel), P.campo('E-mail', email), linhaCanais, P.chave('Aceita mensagens', true, ['Sim', 'Não'])));

        // Etapa 3 · Endereço: CEP, texto, número, UF com bandeira.
        const cep = mascara(entrada('text', '', { placeholder: '00000-000', inputMode: 'numeric', maxLength: 9 }), C().cepMask);
        const rua = entrada('text', '', { placeholder: 'Ex.: Rua das Flores', maxLength: 120 });
        const numero = entrada('text', '', { placeholder: 'Ex.: 100', maxLength: 10 });
        const bairro = entrada('text', '', { placeholder: 'Ex.: Centro', maxLength: 80 });
        const cidade = entrada('text', '', { placeholder: 'Ex.: Belo Horizonte', maxLength: 80 });
        const uf = seletor(C().UFS || [['MG', 'MG - Minas Gerais']], '', 'Selecione');
        const etapa3 = el('div', 'compras-etapa compras-largo');
        etapa3.append(P.quadro('Endereço', P.campo('CEP', cep), P.campo('Rua / logradouro', rua), P.campo('Número', numero), P.campo('Bairro', bairro), P.campo('Cidade', cidade), P.campo('UF', uf)));

        // Etapa 4 · Contrato: as cláusulas, como nos tipos de contrato.
        const contrato = clausulas(P, () => form.dispatchEvent(new Event('focusout')));
        const etapaContrato = el('div', 'compras-etapa compras-largo'); etapaContrato.append(contrato.quadro);

        // Etapa 5 · Revisão: cada bloco com as linhas preenchidas e o Editar que leva à etapa.
        const etapa4 = el('div', 'compras-etapa compras-largo');
        const quadros = [etapa1, etapa2, etapa3, etapaContrato, etapa4];
        let atual = 0;
        const pintarRevisao = () => {
          const blocos = [
            ['Dados', 0, [['Situação', situacao.ativo ? 'Ativo' : 'Inativo'], ['Nome completo', nome.value], ['CPF', cpf.value], ['Data de nascimento', nasc.input.value]]],
            ['Contato', 1, [['WhatsApp', tel.value], ['E-mail', email.value]]],
            ['Endereço', 2, [['CEP', cep.value], ['Rua / logradouro', rua.value], ['Número', numero.value], ['Cidade', cidade.value], ['UF', uf.value]]],
            ['Contrato', 3, [['Cláusulas', contrato.itens.length ? contrato.itens.length + (contrato.itens.length === 1 ? ' cláusula' : ' cláusulas') : '']]],
          ];
          etapa4.replaceChildren(...blocos.map(([titulo, k, linhas]) => { const fs0 = el('fieldset', 'compras-fieldset compras-revisao'); fs0.append(el('legend', null, titulo), U.listaDaRevisao(linhas.filter(([, v]) => v))); return U.quadroComEditar(fs0, titulo, () => ir(k)); }));
        };
        const voltar = botao('Voltar', () => ir(atual - 1), 'btn secondary footer-cancel-accent form-back-action');
        voltar.insertAdjacentHTML('beforeend', '<svg class="footer-action-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="m15 5-7 7 7 7"/></svg>');
        const avancar = botao('Avançar', () => ir(atual + 1), 'btn form-next-action');
        const salvarFim = el('button', 'btn', 'Salvar'); salvarFim.type = 'submit';
        const cancelar = botao('Cancelar', () => d.close(), 'btn secondary footer-cancel-accent');
        const nav = el('div', 'compras-form-rodape compras-etapas-nav compras-largo');
        const barra = window.CicluzStepper.create({ layout: 'anel', steps: ETAPAS.map((label) => ({ label })), current: 0, label: 'Etapas do modelo', onSelect: (i) => ir(i), vigiar: form });
        function ir(i) {
          atual = Math.max(0, Math.min(quadros.length - 1, i));
          if (atual === quadros.length - 1) pintarRevisao();
          quadros.forEach((q, k) => { q.style.display = k === atual ? '' : 'none'; });
          barra.set(atual);
          nav.replaceChildren(...[atual > 0 && voltar, cancelar, atual === quadros.length - 1 ? salvarFim : avancar].filter(Boolean));
          form.dispatchEvent(new Event('focusout'));
          U.subirAoTopo(barra.el, form);
        }
        form.append(barra.el, ...quadros, nav, U.nota(NADA_GRAVA)); // o aviso embaixo dos botões (vão de 60 do último bloco aos botões)
        U.topoDoCartao(form);
        ir(0);
        return {};
      },
      salvar: () => { U.avisar(NADA_GRAVA); },
    });
    return dlg;
  }

  // Cada modelo é um cartão do menu Modelos de Tela (Rodrigo, 17/12/2026); a tela com os dois botões saiu.
  A.registrar('ds-modelo-financeiro', modeloFinanceiro);
  A.registrar('ds-modelo-preenchimento', modeloPreenchimento);
  // Modelo de Avaliações (Rodrigo, 17/12/2026): o cartão já existe; o conteúdo espera a definição dele (nada inventado).
  let telaAvaliacoes = null;
  A.registrar('ds-modelo-avaliacoes', () => {
    telaAvaliacoes = telaAvaliacoes || A.criarTela({ id: 'acessos-ds-modelo-avaliacoes', titulo: 'Modelo de Avaliações', tela: 'ds-modelo-avaliacoes' });
    telaAvaliacoes.ativar();
    telaAvaliacoes.body.replaceChildren(U.nota('O Modelo de Avaliações ainda não foi montado: falta definir o que ele mostra.'));
  });
  window.CicluzDsModelos = { modeloFinanceiro, modeloPreenchimento };
})();
