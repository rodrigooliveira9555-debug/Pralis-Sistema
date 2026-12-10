/*
 * Atestado pendente (DP bloco 09b, 09/12/2026) dentro da ocorrência de FALTA, sem tela nova: quando a pessoa diz que vai trazer
 * atestado, a tela pede quando ela foi avisada do prazo (ciência) e por onde, e depois quando entregou. O prazo é do servidor: ciência +
 * "Prazo para entregar atestado" dos Parâmetros do DP (atestado_prazo_h, 48 h até o Rodrigo definir na D-06), fixado na ciência.
 * Vencido sem atestado: a tela só avisa que a falta segue sem justificativa; nada muda sozinho. O lembrete pelo WhatsApp tem texto
 * neutro (D-05): com o WhatsApp da empresa ligado (Evolution, TESTE desde 10/12/2026, dist/dp/whatsapp-canal.js) sai pelo servidor com o
 * prazo GRAVADO; desligado, abre o wa.me como antes. Regras: dist/dp/ocorrencias-aviso-regras.js (fonte única com o servidor).
 */
(function () {
  'use strict';
  const K = () => window.CicluzOcorrenciasAviso;
  const RG = () => window.CicluzOcorrenciasRegras;
  const horas = () => window.CicluzOccurrenceCatalog?.estado()?.atestadoPrazoH ?? 48;
  function el(tag, cls, text) { const n = document.createElement(tag); if (cls) n.className = cls; if (text !== undefined) n.textContent = text; return n; }
  function lbl(nome, node, cls) { const l = el('label', cls, nome); node.setAttribute('aria-label', nome.replace(/\s*\*$/, '')); l.append(node); return l; }
  function escolha(opcoes) { const s = el('select'); for (const [v, t] of opcoes) s.add(new Option(t, v)); return s; }
  const tipoDe = (rotulo) => RG()?.tipoDoRotulo(rotulo) || '';
  const dois = (n) => String(n).padStart(2, '0');
  // Agora na hora local da loja (o navegador da loja), no formato do servidor.
  function agora() { const d = new Date(); return d.getFullYear() + '-' + dois(d.getMonth() + 1) + '-' + dois(d.getDate()) + 'T' + dois(d.getHours()) + ':' + dois(d.getMinutes()); }
  const ativa = (r) => !/^Cancelad/.test(r.status || '');

  // Situação de uma ocorrência gravada: null = sem pendência de atestado.
  function estado(r) {
    const a = r.atestado || {};
    return K() && a.prazo ? K().situacaoDoAtestado({ atestadoPrazoEm: a.prazo, atestadoEntregueEm: a.entregue || null }, agora()) : null;
  }
  const rotulo = (r) => { const e = ativa(r) && estado(r); return e ? K().ROTULO_ATESTADO[e] : ''; };
  // Frase para o topo da lista: quantos atestados estão pendentes e quantos venceram (só ocorrências ativas).
  function resumo(lista) {
    let pendentes = 0, vencidos = 0;
    for (const r of lista || []) { if (!ativa(r)) continue; const e = estado(r); if (e === 'pendente') pendentes++; if (e === 'vencido') vencidos++; }
    if (!pendentes && !vencidos) return '';
    const partes = [];
    if (pendentes) partes.push(pendentes + (pendentes === 1 ? ' atestado pendente' : ' atestados pendentes'));
    if (vencidos) partes.push(vencidos + (vencidos === 1 ? ' atestado com prazo vencido' : ' atestados com prazo vencido'));
    return partes.join(', ') + '.';
  }
  function linhasDetalhe(r) {
    const a = r.atestado || {}, e = estado(r);
    if (!e) return [];
    const linhas = [['Ciência do prazo do atestado', K().quandoTexto(a.ciencia) + ' · ' + (K().CANAL_ROTULO[a.canal] || a.canal)]];
    // Cancelada: guarda o que foi registrado, sem dizer que a falta segue sem justificativa.
    linhas.push(['Atestado', ativa(r) ? K().textoDoAtestado(e, a.prazo) : 'Prazo até ' + K().quandoTexto(a.prazo) + ' (ocorrência cancelada).']);
    if (a.entregue) linhas.push(['Atestado entregue em', K().quandoTexto(a.entregue)]);
    return linhas;
  }
  const podeLembrar = (r) => ativa(r) && (estado(r) === 'pendente' || estado(r) === 'vencido');
  const W = () => window.CicluzWhatsappCanal;
  // O lembrete de uma ocorrência gravada (id) com o prazo gravado.
  function alvo(id, pessoaId, data, prazo) {
    if (!K() || !prazo) return null;
    return { id: id || '', finalidade: 'atestado_lembrete', numero: window.CicluzPeople?.byId?.(pessoaId)?.whatsapp || '', texto: K().textoDoLembrete(data, prazo) };
  }
  // Um botão "Lembrar pelo WhatsApp" com a nota do resultado. a(): o alvo do momento.
  function botaoLembrar(button, a) {
    const nota = el('small', 'profiles-note'); nota.hidden = true;
    const c = W()?.usar(nota, a);
    const b = button('Lembrar pelo WhatsApp', () => {
      if (c) return c.clicar(b);
      const x = a(); if (x) window.CicluzGP?.openWhatsApp(x.numero, x.texto);
    }, 'btn secondary');
    W()?.carregar();
    return { b, nota, limpar: () => c?.limpar(b) };
  }
  // Para "Detalhes da ocorrência": [botão, nota].
  function lembrete(r, button) {
    const z = botaoLembrar(button, () => alvo(r.id, r.collaboratorId, r.date, r.atestado?.prazo));
    return [z.b, z.nota];
  }

  // Campos do formulário. o: { id() (ocorrência gravada ou vazio), tipo(), data(), pessoa(), button(texto, fn, cls), aoMudar() }
  function criar(o) {
    const DB = window.CicluzDateBR;
    const vai = escolha([['', 'Não'], ['SIM', 'Sim']]); const vaiLabel = lbl('Vai entregar atestado?', vai);
    const cDia = DB.field('Ciência do prazo em');
    const cHora = el('input'); cHora.type = 'time'; cHora.step = 60; const cHoraLabel = lbl('Hora da ciência', cHora);
    const canal = escolha([['', 'Selecione'], ...Object.entries(K()?.CANAL_ROTULO || {})]); const canalLabel = lbl('Por onde foi avisada', canal);
    const eDia = DB.field('Atestado entregue em');
    const eHora = el('input'); eHora.type = 'time'; eHora.step = 60; const eHoraLabel = lbl('Hora da entrega', eHora);
    const nota = el('div', 'uniforms-wide people-alerts occurrences-atestado'); nota.setAttribute('aria-live', 'polite');
    let gravado = { ciencia: '', prazo: '' };
    const z = botaoLembrar(o.button, () => alvo(o.id?.(), o.pessoa(), o.data(), prazoAtual()));
    const zapBox = el('div', 'uniforms-wide people-banner-tools'); zapBox.append(z.b, z.nota);
    const nodes = [vaiLabel, cDia.label, cHoraLabel, canalLabel, eDia.label, eHoraLabel, nota, zapBox];

    const ehFalta = () => !!K()?.temAviso(tipoDe(o.tipo()));
    const junta = (dia, hora) => (dia.iso() && hora.value ? dia.iso() + 'T' + hora.value.slice(0, 5) : '');
    function valor() {
      if (!ehFalta() || vai.value !== 'SIM') return { ciencia: '', canal: '', entregue: '' };
      return { ciencia: junta(cDia, cHora), canal: canal.value, entregue: junta(eDia, eHora) };
    }
    // O prazo que vale: o gravado, se a ciência não mudou; senão, a prévia com o parâmetro de hoje (o servidor confirma ao gravar).
    function prazoAtual() {
      const v = valor();
      if (!v.ciencia || !K()) return '';
      return v.ciencia === gravado.ciencia && gravado.prazo ? gravado.prazo : K().prazoDoAtestado(v.ciencia, horas());
    }
    function erros() {
      if (!ehFalta() || vai.value !== 'SIM') return [];
      const e = [];
      if (!!cDia.iso() !== !!cHora.value) e.push('Informe a data e a hora da ciência do prazo (as duas juntas).');
      if (!!eDia.iso() !== !!eHora.value) e.push('Informe a data e a hora da entrega do atestado (as duas juntas).');
      const v = valor();
      if (!v.ciencia && !canal.value) e.push('Informe quando a pessoa foi avisada do prazo do atestado e por onde.');
      if (K()) e.push(...K().errosDoAtestado({ tipo: tipoDe(o.tipo()), data: o.data() || undefined, atestadoCienciaEm: v.ciencia || null, atestadoCienciaCanal: v.canal || null, atestadoEntregueEm: v.entregue || null }));
      return [...new Set(e)];
    }
    function pintar() {
      const falta = ehFalta(), sim = falta && vai.value === 'SIM';
      vaiLabel.hidden = !falta;
      cDia.label.hidden = cHoraLabel.hidden = canalLabel.hidden = eDia.label.hidden = eHoraLabel.hidden = !sim;
      nota.replaceChildren();
      const prazo = sim ? prazoAtual() : '';
      const e = prazo && K() ? K().situacaoDoAtestado({ atestadoPrazoEm: prazo, atestadoEntregueEm: valor().entregue || null }, agora()) : null;
      // O lembrete só sai com o prazo já gravado (o da prévia pode mudar ao salvar, com o parâmetro do dia da ciência).
      zapBox.hidden = !(e === 'pendente' || e === 'vencido') || !o.data() || prazo !== gravado.prazo;
      if (!sim && gravado.ciencia) {
        const b = el('div', 'people-alert'); b.textContent = 'Ao salvar, o atestado pendente registrado nesta ocorrência será apagado.';
        nota.append(b); nota.hidden = false; return;
      }
      if (!e) { nota.hidden = true; return; }
      const b = el('div', 'people-alert');
      b.textContent = K().textoDoAtestado(e, prazo) + (prazo === gravado.prazo ? '' : ' Prazo de ' + horas() + ' h a partir da ciência, Parâmetros do DP.');
      nota.append(b); nota.hidden = false;
    }
    function preencher(a) {
      a = a || {};
      gravado = { ciencia: a.ciencia || '', prazo: a.prazo || '' };
      vai.value = a.ciencia ? 'SIM' : '';
      cDia.set(a.ciencia ? a.ciencia.slice(0, 10) : ''); cHora.value = a.ciencia ? a.ciencia.slice(11, 16) : '';
      canal.value = a.canal || '';
      eDia.set(a.entregue ? a.entregue.slice(0, 10) : ''); eHora.value = a.entregue ? a.entregue.slice(11, 16) : '';
      z.limpar();
      pintar();
    }
    for (const n of [cHora, eHora]) n.addEventListener('input', () => { pintar(); o.aoMudar?.(); });
    for (const n of [vai, canal]) n.addEventListener('change', () => { pintar(); o.aoMudar?.(); });
    for (const d of [cDia, eDia]) d.node.addEventListener('input', pintar);
    return { nodes, valor, erros, pintar, preencher, limpar: () => preencher(null) };
  }

  window.CicluzOcorrenciasAtestadoTela = { criar, estado, rotulo, resumo, linhasDetalhe, podeLembrar, lembrete };
})();
