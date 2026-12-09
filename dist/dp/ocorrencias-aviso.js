/*
 * Aviso de ausência (DP bloco 09a, 09/12/2026) dentro da ocorrência de FALTA, sem tela nova: quando "Foi comunicado?" é Sim, a tela pede
 * quando a pessoa avisou (data e hora), por onde e a entrada prevista do dia, e mostra se o aviso veio no prazo dos Parâmetros do DP
 * (aviso_falta_min). A exceção grave (situação grave e atípica da pessoa ou da família próxima) é marcada pelo gestor, com justificativa.
 * Fora do prazo ou sem aviso, sem exceção: a tela só SUGERE a medida pela falta de aviso; nada é lançado sozinho. A confirmação pelo
 * WhatsApp é só o link wa.me (D-05). Regras: dist/dp/ocorrencias-aviso-regras.js (fonte única com o servidor).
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

  function abrirWhatsApp(pessoaId, data, avisoEm) {
    const p = window.CicluzPeople?.byId?.(pessoaId), G = window.CicluzGP;
    if (!G || !A()) return;
    G.openWhatsApp(p?.whatsapp || '', A().textoDaConfirmacao(data, avisoEm));
  }

  // Campos do formulário. o: { tipo(), comunicado(), data(), pessoa(), button(texto, fn, cls), aoMudar() }
  function criar(o) {
    const DB = window.CicluzDateBR;
    const dia = DB.field('Data do aviso');
    const hora = el('input'); hora.type = 'time'; hora.step = 60; const horaLabel = lbl('Hora do aviso', hora);
    const canal = escolha([['', 'Selecione'], ...Object.entries(A()?.CANAL_ROTULO || {})]); const canalLabel = lbl('Por onde avisou', canal);
    const entrada = el('input'); entrada.type = 'time'; entrada.step = 60; const entradaLabel = lbl('Entrada prevista no dia', entrada);
    const excecao = escolha([['', 'Não'], ['SIM', 'Sim']]); const excecaoLabel = lbl('Exceção grave (situação grave e atípica)?', excecao);
    const just = el('textarea'); just.rows = 3; just.maxLength = 1000; const justLabel = lbl('Justificativa da exceção grave *', just, 'uniforms-wide');
    const nota = el('div', 'uniforms-wide people-alerts occurrences-aviso'); nota.setAttribute('aria-live', 'polite');
    const zap = o.button('Confirmar pelo WhatsApp', () => { const v = valor(); if (v?.em) abrirWhatsApp(o.pessoa(), o.data(), v.em); }, 'btn secondary');
    const zapBox = el('div', 'uniforms-wide people-banner-tools'); zapBox.append(zap);
    const nodes = [dia.label, horaLabel, canalLabel, entradaLabel, excecaoLabel, justLabel, nota, zapBox];

    const ehFalta = () => !!A()?.temAviso(tipoDe(o.tipo()));
    const emTexto = () => (dia.iso() && hora.value ? dia.iso() + 'T' + hora.value.slice(0, 5) : '');
    function valor() {
      if (!ehFalta()) return null;
      const sim = o.comunicado() === 'SIM';
      return { em: sim ? emTexto() : '', canal: sim ? canal.value : '', entrada: entrada.value.slice(0, 5), excecao: excecao.value === 'SIM', justificativa: excecao.value === 'SIM' ? just.value : '' };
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
      zapBox.hidden = !falta || !sim || !v?.em || !o.data();
      nota.replaceChildren();
      if (!falta || !K || !o.comunicado() || !o.data()) { nota.hidden = true; return; }
      const s = situacao({ type: o.tipo(), communicated: o.comunicado(), date: o.data(), aviso: v });
      const b = el('div', 'people-alert'); b.textContent = K.textoDoAviso(s, !!v.excecao, minimo()); nota.append(b); nota.hidden = false;
    }
    function preencher(a) {
      a = a || {};
      dia.set(a.em ? a.em.slice(0, 10) : ''); hora.value = a.em ? a.em.slice(11, 16) : '';
      canal.value = a.canal || ''; entrada.value = a.entrada || ''; excecao.value = a.excecao ? 'SIM' : ''; just.value = a.justificativa || '';
      pintar();
    }
    for (const n of [hora, entrada, just]) n.addEventListener('input', () => { pintar(); o.aoMudar?.(); });
    for (const n of [canal, excecao]) n.addEventListener('change', () => { pintar(); o.aoMudar?.(); });
    dia.node.addEventListener('input', pintar);
    just.addEventListener('focusout', (e) => e.stopPropagation());
    return { nodes, valor, erros, pintar, preencher, limpar: () => preencher(null) };
  }

  window.CicluzOcorrenciasAvisoTela = { criar, situacao, rotuloComunicado, linhasDetalhe, cabeMedida };
})();
