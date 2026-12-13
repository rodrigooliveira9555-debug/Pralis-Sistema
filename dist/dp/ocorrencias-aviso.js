/*
 * Aviso de ausência (DP bloco 09a, 09/12/2026) dentro da ocorrência de FALTA, sem tela nova: quando "Foi comunicado?" é Sim, a tela pede
 * quando a pessoa avisou (data e hora), por onde e a entrada prevista do dia, e mostra se o aviso veio no prazo dos Parâmetros do DP
 * (aviso_falta_min). A exceção grave (situação grave e atípica da pessoa ou da família próxima) é marcada pelo gestor, com justificativa.
 * Fora do prazo ou sem aviso, sem exceção: a tela só SUGERE a medida pela falta de aviso; nada é lançado sozinho. Regras:
 * dist/dp/ocorrencias-aviso-regras.js (fonte única com o servidor).
 * WhatsApp (D-05; Evolution em TESTE desde 10/12/2026, dist/dp/whatsapp-canal.js): com o canal ligado, "Confirmar pelo WhatsApp" sai
 * pelo servidor com o aviso GRAVADO, e "Usar mensagem recebida" escolhe a mensagem que a pessoa mandou ao chip: a hora do aviso passa
 * a ser a da chegada (o servidor confere e fixa) e o canal, WhatsApp. Desligado, o botão abre o wa.me como antes.
 */
(function () {
  'use strict';
  const A = () => window.CicluzOcorrenciasAviso;
  const RG = () => window.CicluzOcorrenciasRegras;
  const minimo = () => window.CicluzOccurrenceCatalog?.estado()?.avisoFaltaMin ?? 30;
  function el(tag, cls, text) { const n = document.createElement(tag); if (cls) n.className = cls; if (text !== undefined) n.textContent = text; return n; }
  function lbl(nome, node, cls) { const l = el('label', cls, nome); node.setAttribute('aria-label', nome.replace(/\s*\*$/, '')); l.append(node); return l; }
  function escolha(opcoes) { const s = el('select'); for (const [v, t] of opcoes) s.add(new Option(t, v)); return s; }
  const tipoDe = (rotulo) => RG()?.tipoDoRotulo(rotulo) || '';

  // Situação do aviso de uma ocorrência gravada (ou do formulário). null = não é falta.
  function situacao(r) {
    const a = r.aviso || {};
    const v = { tipo: tipoDe(r.type), comunicado: r.communicated === 'SIM', avisoEm: a.em || null, avisoCanal: a.canal || null, entradaPrevista: a.entrada || null, excecaoGrave: !!a.excecao, excecaoJustificativa: a.justificativa || null, data: r.date };
    return A() && v.data ? A().situacaoDoAviso(v, minimo()) : null;
  }
  // Coluna "Foi comunicado?" da lista: Sim/Não e, na falta, o prazo do aviso.
  function rotuloComunicado(r) {
    const s = situacao(r);
    if (!s) return r.communicated;
    if (s.estado === 'fora_do_prazo') return r.communicated + ' · fora do prazo';
    if (s.estado === 'no_prazo') return r.communicated + ' · no prazo';
    return r.communicated;
  }
  // Linhas para "Detalhes da ocorrência".
  function linhasDetalhe(r) {
    const s = situacao(r), a = r.aviso || {}, K = A();
    if (!s || !K) return [];
    const linhas = [];
    if (a.em) linhas.push(['Aviso recebido', K.quandoTexto(a.em) + ' · ' + (K.CANAL_ROTULO[a.canal] || a.canal)]);
    if (a.entrada) linhas.push(['Entrada prevista', a.entrada.replace(':', 'h')]);
    linhas.push(['Prazo do aviso', K.textoDoAviso(s, !!a.excecao, minimo())]);
    if (a.excecao) linhas.push(['Exceção grave', a.justificativa || 'Sem justificativa']);
    return linhas;
  }
  // Fora do prazo ou sem aviso, sem exceção: cabe a medida pela falta de aviso (o botão só abre o formulário preenchido). Some quando a
  // pessoa já tem medida ativa na mesma data (não se aplica duas penalidades ao mesmo fato).
  const ativa = (x) => !/^Cancelad/.test(x.status || '');
  const cabeMedida = (r, lista) =>
    !!situacao(r)?.cabeMedida && ativa(r) &&
    !(lista || []).some((x) => x.id !== r.id && x.collaboratorId === r.collaboratorId && x.date === r.date && ativa(x) && RG()?.ehDisciplinar(tipoDe(x.type)));

  const W = () => window.CicluzWhatsappCanal;
  const numeroDe = (pessoaId) => window.CicluzPeople?.byId?.(pessoaId)?.whatsapp || '';

  // Campos do formulário. o: { id() (ocorrência gravada ou vazio), tipo(), comunicado(), data(), pessoa(), button(texto, fn, cls), aoMudar() }
  function criar(o) {
    const DB = window.CicluzDateBR;
    const dia = DB.field('Data do aviso');
    const hora = el('input'); hora.type = 'time'; hora.step = 60; const horaLabel = lbl('Hora do aviso', hora);
    const canal = escolha([['', 'Selecione'], ...Object.entries(A()?.CANAL_ROTULO || {})]); const canalLabel = lbl('Por onde avisou', canal);
    const entrada = el('input'); entrada.type = 'time'; entrada.step = 60; const entradaLabel = lbl('Entrada prevista no dia', entrada);
    const excecao = escolha([['', 'Não'], ['SIM', 'Sim']]); const excecaoLabel = lbl('Exceção grave (situação grave e atípica)?', excecao);
    const just = el('textarea'); just.rows = 3; just.maxLength = 1000; const justLabel = lbl('Justificativa da exceção grave *', just, 'uniforms-wide');
    const nota = el('div', 'uniforms-wide people-alerts occurrences-aviso'); nota.setAttribute('aria-live', 'polite');
    // O aviso gravado (o servidor manda a confirmação com ele) e a mensagem recebida escolhida como aviso.
    let gravado = { em: '' }, mensagemId = '';
    const zapNota = el('small', 'profiles-note'); zapNota.hidden = true;
    const canalZap = W()?.usar(zapNota, () => {
      const v = valor();
      return v?.em ? { id: o.id?.() || '', finalidade: 'aviso_confirmacao', numero: numeroDe(o.pessoa()), texto: A().textoDaConfirmacao(o.data(), v.em) } : null;
    });
    const zap = o.button('Confirmar pelo WhatsApp', () => {
      if (canalZap) return canalZap.clicar(zap);
      const v = valor(); if (v?.em) window.CicluzGP?.openWhatsApp(numeroDe(o.pessoa()), A().textoDaConfirmacao(o.data(), v.em));
    }, 'btn secondary');
    const usarRecebida = o.button('Usar mensagem recebida', () => void listarRecebidas(), 'btn secondary');
    const recebidasBox = el('div', 'uniforms-wide compras-lista occurrences-recebidas'); recebidasBox.setAttribute('aria-label', 'Mensagens recebidas'); recebidasBox.hidden = true;
    const zapBox = el('div', 'uniforms-wide people-banner-tools'); zapBox.append(zap, usarRecebida, zapNota);
    const nodes = [dia.label, horaLabel, canalLabel, entradaLabel, excecaoLabel, justLabel, nota, zapBox, recebidasBox];

    const ehFalta = () => !!A()?.temAviso(tipoDe(o.tipo()));
    const emTexto = () => (dia.iso() && hora.value ? dia.iso() + 'T' + hora.value.slice(0, 5) : '');
    function valor() {
      if (!ehFalta()) return null;
      const sim = o.comunicado() === 'SIM';
      return { em: sim ? emTexto() : '', canal: sim ? canal.value : '', entrada: entrada.value.slice(0, 5), excecao: excecao.value === 'SIM', justificativa: excecao.value === 'SIM' ? just.value : '', mensagemId: sim ? mensagemId : '' };
    }
    // Com a mensagem escolhida, data, hora e canal ficam travados: valem os da chegada.
    function travar(m) {
      mensagemId = m ? m.id : '';
      if (m) { dia.set(m.chegouEm.slice(0, 10)); hora.value = m.chegouEm.slice(11, 16); canal.value = 'whatsapp'; }
      dia.node.disabled = hora.disabled = canal.disabled = !!mensagemId;
      recebidasBox.replaceChildren(); recebidasBox.hidden = true;
      pintar(); o.aoMudar?.();
    }
    async function listarRecebidas() {
      if (mensagemId) return travar(null);
      const C = W();
      if (!C || !o.pessoa() || !o.data()) return;
      usarRecebida.disabled = true;
      const r = await C.recebidas(o.pessoa(), o.data());
      usarRecebida.disabled = false;
      recebidasBox.replaceChildren(); recebidasBox.hidden = false;
      if (r.erro) { recebidasBox.append(el('p', 'compras-alerta-texto', r.erro)); return; }
      if (!r.mensagens.length) { recebidasBox.append(el('p', 'profiles-empty', 'Nenhuma mensagem desta pessoa no WhatsApp da empresa no dia da falta e no anterior.')); return; }
      for (const m of r.mensagens) {
        const linha = el('div', 'compras-linha'), txt = el('span', 'compras-linha-texto');
        // Sem "Dado de saúde" o servidor não manda o texto (pode ter dado de saúde): escolhe-se pela hora.
        txt.append(el('b', null, A().quandoTexto(m.chegouEm)), el('small', null, m.textoOculto ? 'Texto visível só com "Dado de saúde" liberado na conta.' : (m.texto || '(sem texto)')));
        linha.append(txt, o.button('Usar esta', () => travar(m), 'btn ghost'));
        recebidasBox.append(linha);
      }
    }
    function erros() {
      if (!ehFalta() || o.comunicado() !== 'SIM') return [];
      return !!dia.iso() !== !!hora.value ? ['Informe a data e a hora do aviso (as duas juntas).'] : [];
    }
    function pintar() {
      const falta = ehFalta(), sim = o.comunicado() === 'SIM';
      dia.label.hidden = horaLabel.hidden = canalLabel.hidden = !falta || !sim;
      entradaLabel.hidden = excecaoLabel.hidden = !falta;
      justLabel.hidden = !falta || excecao.value !== 'SIM';
      const v = valor(), K = A();
      // Canal ligado: a confirmação sai com o aviso gravado (salvo e sem mudança na hora); a mensagem recebida só com o canal.
      const ligado = !!W()?.ativo(), salvo = !!o.id?.() && !!v?.em && v.em === gravado.em;
      zap.hidden = !v?.em || (ligado && !salvo);
      usarRecebida.hidden = !ligado;
      usarRecebida.textContent = mensagemId ? 'Não usar a mensagem' : 'Usar mensagem recebida';
      if (ligado && v?.em && !salvo) { zapNota.textContent = 'Salve a ocorrência para confirmar pelo WhatsApp da empresa.'; zapNota.hidden = false; zapNota.dataset.salvar = '1'; }
      else if (zapNota.dataset.salvar) { zapNota.textContent = ''; zapNota.hidden = true; delete zapNota.dataset.salvar; }
      zapBox.hidden = !falta || !sim || !o.data() || (zap.hidden && usarRecebida.hidden && zapNota.hidden);
      if (zapBox.hidden) { recebidasBox.replaceChildren(); recebidasBox.hidden = true; }
      nota.replaceChildren();
      if (!falta || !K || !o.comunicado() || !o.data()) { nota.hidden = true; return; }
      const s = situacao({ type: o.tipo(), communicated: o.comunicado(), date: o.data(), aviso: v });
      const b = el('div', 'people-alert'); b.textContent = K.textoDoAviso(s, !!v.excecao, minimo()); nota.append(b); nota.hidden = false;
      if (v.mensagemId) nota.append(el('div', 'people-alert', 'Aviso pela mensagem recebida no WhatsApp da empresa: a hora é a da chegada.'));
    }
    function preencher(a) {
      a = a || {};
      gravado = { em: a.em || '' };
      dia.set(a.em ? a.em.slice(0, 10) : ''); hora.value = a.em ? a.em.slice(11, 16) : '';
      canal.value = a.canal || ''; entrada.value = a.entrada || ''; excecao.value = a.excecao ? 'SIM' : ''; just.value = a.justificativa || '';
      mensagemId = a.mensagemId || '';
      dia.node.disabled = hora.disabled = canal.disabled = !!mensagemId;
      recebidasBox.replaceChildren(); recebidasBox.hidden = true;
      canalZap?.limpar(zap);
      pintar();
      W()?.carregar().then(pintar);
    }
    for (const n of [hora, entrada, just]) n.addEventListener('input', () => { pintar(); o.aoMudar?.(); });
    for (const n of [canal, excecao]) n.addEventListener('change', () => { pintar(); o.aoMudar?.(); });
    dia.node.addEventListener('input', pintar);
    just.addEventListener('focusout', (e) => e.stopPropagation());
    return { nodes, valor, erros, pintar, preencher, limpar: () => preencher(null) };
  }

  window.CicluzOcorrenciasAvisoTela = { criar, situacao, rotuloComunicado, linhasDetalhe, cabeMedida };
})();
