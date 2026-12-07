/*
 * Painel do boneco no lançamento de uniforme (DP bloco 07b, 07/12/2026) — ocupa o lugar do antigo quadro "Referência do cargo".
 * Pedido: ESP §4.3 e conversa de 03/12 §46 (bonequinho, "Boné 1 de 3 — pendente entregar 2", % entregue, histórico) e o Rodrigo
 * (pelo Marco, 07/12): boneco com o uniforme da Pralis, homem ou mulher, clicando na peça e dando o número.
 * As contas são as do servidor (window.CicluzUniformCargo, gerado de servidor/shared/src/dp/uniformes-cargo.ts); o desenho é de
 * dp/uniformes-boneco-desenho.js. Escolher aqui só preenche a lista do lançamento; nada é gravado antes do Salvar.
 */
(function () {
  'use strict';
  const R = () => window.CicluzUniformCargo, DESENHO = () => window.CicluzUniformBonecoDesenho;
  let modelo = 'mulher'; // escolha de quem lança; vale enquanto a tela está aberta
  const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text !== undefined) n.textContent = text; return n; };
  const botao = (texto, fn, cls) => { const b = el('button', cls || 'btn secondary', texto); b.type = 'button'; b.onclick = fn; return b; };
  const dataBR = (iso) => /^\d{4}-\d{2}-\d{2}$/.test(iso || '') ? iso.slice(8, 10) + '/' + iso.slice(5, 7) + '/' + iso.slice(0, 4) : '—';
  const ROTULO_ZONA = { cabeca: 'Cabeça', tronco: 'Camisa', avental: 'Avental', pernas: 'Calça', pes: 'Calçado', outros: 'Outras peças' };
  const pecaCurta = (grupo) => grupo.split(' - ').pop();

  /*
   * painel(op) → elemento. op = { pessoaId, cargoNome, vinculo, movements, pecas:[{id,name,category,active}], skipId,
   *   selecao: Map(uniformId → {quantity}), podeEntregar, podeAutorizar, icone(peca) → path SVG, aoEscolher(mudancas:[{id, quantidade}]) }
   */
  function painel(op) {
    const box = el('div', 'uniforms-reference-box boneco-painel');
    if (!op.vinculo) {
      box.append(el('p', 'profiles-note', op.cargoNome
        ? 'Nenhuma peça vinculada ao cargo ' + op.cargoNome + '. Vincule em Cadastros Geral Colaboradores → DES - Tipos de Uniforme (Vínculo Tipo de Uniforme / Cargo). Sem vínculo, a entrega não tem máximo.'
        : 'Cargo do colaborador não encontrado no cadastro de Cargos; sem uniforme previsto.'));
      return box;
    }
    const pecaPorId = new Map(op.pecas.map((p) => [p.id, p]));
    const sit = R().situacaoDoCargo(op.movements, op.pessoaId, op.vinculo, op.pecas, op.skipId);
    const escolhido = (linha) => linha.ids.reduce((n, id) => n + (Number(op.selecao.get(id)?.quantity) || 0), 0);
    const zonaDe = (linha) => DESENHO().zonaDaCategoria(pecaPorId.get(linha.ids[0])?.category);
    const variantes = (linha) => linha.ids.map((id) => pecaPorId.get(id)).filter((p) => p && (p.active !== false || op.selecao.has(p.id)));
    const padrao = (linha) => linha.ids.find((id) => op.selecao.has(id)) || op.vinculo.items.map((i) => i.uniformId).find((id) => linha.ids.includes(id)) || variantes(linha)[0]?.id;

    // ---------- Cabeçalho: modelo, % entregue ----------
    const cab = el('div', 'boneco-cab');
    const titulo = el('div', 'boneco-titulo');
    titulo.append(el('b', null, 'Uniforme do cargo ' + op.vinculo.jobName), el('small', null, sit.atendido + ' de ' + sit.previsto + ' peças com o colaborador'));
    const troca = el('div', 'boneco-modelo'); troca.setAttribute('role', 'group'); troca.setAttribute('aria-label', 'Modelo do boneco');
    for (const [valor, texto] of [['mulher', 'Mulher'], ['homem', 'Homem']]) {
      const b = botao(texto, () => { modelo = valor; box.replaceWith(painel(op)); }, 'boneco-modelo-opcao');
      b.setAttribute('aria-pressed', String(modelo === valor)); troca.append(b);
    }
    const barra = el('div', 'boneco-progresso'); barra.setAttribute('role', 'progressbar'); barra.setAttribute('aria-valuemin', '0'); barra.setAttribute('aria-valuemax', '100');
    barra.setAttribute('aria-valuenow', String(sit.percentual)); barra.setAttribute('aria-label', 'Uniforme entregue');
    const cheio = el('span'); cheio.style.width = sit.percentual + '%'; barra.append(cheio);
    const pct = el('div', 'boneco-pct'); pct.append(el('strong', null, sit.percentual + '%'), el('span', null, 'entregue'), barra);
    cab.append(titulo, troca, pct);

    // ---------- Zonas do boneco ----------
    const zonas = {};
    for (const linha of sit.linhas) {
      const z = zonaDe(linha), atual = zonas[z] || { previsto: 0, comEle: 0, mais: 0, nomes: [] };
      atual.previsto += linha.previsto; atual.comEle += linha.comEle; atual.mais += escolhido(linha); atual.nomes.push(pecaCurta(linha.grupo));
      zonas[z] = atual;
    }
    const estados = {};
    for (const [z, v] of Object.entries(zonas)) {
      const estado = v.comEle + v.mais > v.previsto ? 'excedido' : v.comEle + v.mais >= v.previsto ? 'completo' : 'pendente';
      estados[z] = { estado, marcador: (v.comEle + v.mais) + '/' + v.previsto,
        rotulo: ROTULO_ZONA[z] + ': ' + v.nomes.join(', ') + ', ' + v.comEle + ' de ' + v.previsto + ' com o colaborador' + (v.mais ? ', ' + v.mais + ' nesta entrega' : '') + '. Abrir a peça.' };
    }
    const figura = el('div', 'boneco-figura');
    figura.innerHTML = DESENHO().svg({ modelo, zonas: estados, titulo: 'Boneco ' + (modelo === 'homem' ? 'homem' : 'mulher') + ' com as peças do cargo ' + op.vinculo.jobName });

    // ---------- Cartões das peças ----------
    const lista = el('div', 'boneco-pecas');
    for (const linha of sit.linhas) {
      const mais = escolhido(linha), total = linha.comEle + mais, card = el('section', 'boneco-peca');
      card.dataset.zona = zonaDe(linha); card.tabIndex = -1;
      card.classList.add(total > linha.previsto ? 'is-excedido' : total >= linha.previsto ? 'is-completo' : 'is-pendente');
      const topo = el('div', 'boneco-peca-topo'), icone = el('span', 'boneco-peca-icone');
      // O ícone do cadastro vem como desenho pronto (<path …/>) ou só como o traço (d); os dois servem.
      const desenho = op.icone(pecaPorId.get(linha.ids[0])) || '';
      icone.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true">' + (desenho.trim().startsWith('<') ? desenho : '<path d="' + desenho + '"/>') + '</svg>';
      const nome = el('div', 'boneco-peca-nome'), curta = pecaCurta(linha.grupo);
      nome.append(el('b', null, linha.grupo),
        el('span', 'boneco-peca-conta', curta + ' ' + linha.comEle + ' de ' + linha.previsto + (linha.pendente ? ' — pendente entregar ' + linha.pendente : ' — completo')),
        el('small', null, linha.ultima ? linha.ultima.quantidade + ' entregue' + (linha.ultima.quantidade > 1 ? 's' : '') + ' em ' + dataBR(linha.ultima.data) : 'Nenhuma entrega ainda'));
      topo.append(icone, nome); card.append(topo);
      if (op.podeEntregar) card.append(controles(linha, mais));
      lista.append(card);
    }

    function controles(linha, mais) {
      const linhaCtl = el('div', 'boneco-peca-ctl'), vs = variantes(linha), atual = padrao(linha);
      const escolher = (id, n) => {
        const mudancas = linha.ids.filter((x) => op.selecao.has(x) && x !== id).map((x) => ({ id: x, quantidade: 0 }));
        op.aoEscolher([...mudancas, { id, quantidade: n }]);
      };
      if (vs.length > 1) {
        const rot = el('label', 'boneco-tamanho'), sel = el('select');
        rot.append(el('span', null, 'Tamanho'), sel); sel.setAttribute('aria-label', 'Tamanho de ' + linha.grupo);
        for (const p of vs) sel.add(new Option(R().tamanhoDe(p.name) || p.name, p.id));
        sel.value = atual;
        sel.onchange = () => { if (mais) escolher(sel.value, mais); else { linhaCtl.dataset.variante = sel.value; } };
        linhaCtl.append(rot);
      }
      const nums = el('div', 'boneco-numeros'); nums.setAttribute('role', 'group'); nums.setAttribute('aria-label', 'Quantas entregar agora de ' + linha.grupo);
      const ate = Math.max(linha.previsto, linha.pendente, 1);
      for (let n = 1; n <= ate; n++) {
        const acima = linha.comEle + n > linha.previsto, b = botao(String(n), () => {
          const id = linhaCtl.dataset.variante || padrao(linha);
          escolher(id, mais === n ? 0 : n);
        }, 'boneco-numero' + (acima ? ' is-acima' : ''));
        b.setAttribute('aria-pressed', String(mais === n));
        b.setAttribute('aria-label', 'Entregar ' + n + (acima ? ' (acima do máximo' + (op.podeAutorizar ? ', pede o motivo)' : ', só um administrador autoriza)') : ''));
        if (acima && !op.podeAutorizar) b.disabled = true;
        nums.append(b);
      }
      linhaCtl.append(el('span', 'boneco-numeros-rotulo', 'Entregar agora'), nums);
      return linhaCtl;
    }

    // Clicar na peça do boneco leva ao cartão dela.
    const abrir = (z) => { const card = lista.querySelector('[data-zona="' + z + '"]'); if (!card) return; card.classList.add('is-foco'); card.scrollIntoView({ block: 'nearest', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); card.focus({ preventScroll: true }); setTimeout(() => card.classList.remove('is-foco'), 1200); };
    figura.addEventListener('click', (e) => { const z = e.target.closest('[data-zona]'); if (z) abrir(z.dataset.zona); });
    figura.addEventListener('keydown', (e) => { const z = e.target.closest('[data-zona]'); if (z && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); abrir(z.dataset.zona); } });

    const corpo = el('div', 'boneco-corpo'); corpo.append(figura, lista);
    box.append(cab, corpo);
    const pendentes = sit.linhas.filter((l) => l.pendente > 0 && !escolhido(l));
    if (op.podeEntregar && pendentes.length) box.append(botao('Selecionar pendentes', () => op.aoEscolher(pendentes.map((l) => ({ id: padrao(l), quantidade: l.pendente })))));
    return box;
  }

  window.CicluzUniformBoneco = { painel };
})();
