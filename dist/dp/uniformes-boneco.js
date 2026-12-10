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
  // Última ação no boneco ({ zona, tipo: 'mais'|'menos', grupo, antes, em }). Cada escolha redesenha o painel inteiro (uniforms.js),
  // então quem anima é o painel novo: lê isto ao nascer, toca a animação na zona e devolve o foco a ela.
  let toque = null;
  let memoria = { pessoa: null, pct: null }; // % "com esta entrega" do último painel: a barra corre dali, não enche do zero
  let focoNumero = null; // { grupo, n } do botão de número clicado: volta o foco a ele no painel novo
  const semMovimento = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text !== undefined) n.textContent = text; return n; };
  const botao = (texto, fn, cls) => { const b = el('button', cls || 'btn secondary', texto); b.type = 'button'; b.onclick = fn; return b; };
  const dataBR = (iso) => /^\d{4}-\d{2}-\d{2}$/.test(iso || '') ? iso.slice(8, 10) + '/' + iso.slice(5, 7) + '/' + iso.slice(0, 4) : '—';
  const ROTULO_ZONA = { cabeca: 'Cabeça', tronco: 'Camisa', avental: 'Avental', pernas: 'Calça', pes: 'Calçado', outros: 'Outras peças' };
  const pecaCurta = (grupo) => grupo.split(' - ').pop();
  // Aviso para leitor de tela: uma região só, fora do painel (que é recriado a cada escolha) e dentro do diálogo (o resto da página
  // fica inerte com o diálogo aberto). Limpa e escreve de novo para repetir o mesmo texto.
  // A região nasce quando o painel aparece (regiaoDeFala), antes da primeira fala, para o leitor de tela já estar ouvindo.
  function regiaoDeFala(box) {
    const casa = box.closest('dialog') || document.body;
    let r = casa.querySelector(':scope > .boneco-fala');
    if (!r) { r = el('div', 'boneco-fala'); r.setAttribute('role', 'status'); casa.append(r); }
    return r;
  }
  function falar(box, texto) {
    const r = regiaoDeFala(box);
    r.textContent = ''; setTimeout(() => { r.textContent = texto; }, 40);
  }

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
    // Escolher n de uma peça: um tamanho só por peça (os outros tamanhos da mesma peça saem da lista).
    function escolherLinha(linha, id, n) {
      const mudancas = linha.ids.filter((x) => op.selecao.has(x) && x !== id).map((x) => ({ id: x, quantidade: 0 }));
      op.aoEscolher([...mudancas, { id, quantidade: Math.max(n, 0) }]);
    }
    // % do cargo contando o que está sendo lançado agora (o que passa do previsto numa peça não compensa a falta de outra).
    function percentualComEscolha() {
      return sit.previsto ? Math.round((sit.linhas.reduce((n, l) => n + Math.min(l.comEle + escolhido(l), l.previsto), 0) * 100) / sit.previsto) : 0;
    }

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
    // A barra tem duas partes: o que já está com o colaborador (cheia) e o que entra com este lançamento (listrada). No painel redesenhado
    // da mesma pessoa, a listrada sai do valor de antes e corre até o novo (sem encher do zero a cada escolha, pelo boneco ou pelo cartão).
    const comEscolha = percentualComEscolha(), deOnde = memoria.pessoa === op.pessoaId ? memoria.pct : null;
    memoria = { pessoa: op.pessoaId, pct: comEscolha };
    if (comEscolha > sit.percentual) barra.setAttribute('aria-valuetext', sit.percentual + '% entregue; ' + comEscolha + '% com esta entrega');
    const previa = el('span', 'boneco-progresso-escolha'); previa.style.width = (deOnde ?? comEscolha) + '%';
    const cheio = el('span'); cheio.style.width = sit.percentual + '%'; barra.append(previa, cheio);
    if (deOnde !== null) {
      barra.classList.add('is-continua');
      if (deOnde !== comEscolha) requestAnimationFrame(() => { previa.getBoundingClientRect(); previa.style.width = comEscolha + '%'; });
    }
    const pct = el('div', 'boneco-pct'); pct.append(el('strong', null, sit.percentual + '%'), el('span', null, 'entregue' + (comEscolha > sit.percentual ? ' · ' + comEscolha + '% com esta entrega' : '')), barra);
    cab.append(titulo, troca, pct);

    // ---------- Zonas do boneco ----------
    const zonas = {};
    for (const linha of sit.linhas) {
      const z = zonaDe(linha), atual = zonas[z] || { previsto: 0, comEle: 0, mais: 0, nomes: [], grupos: [] };
      atual.previsto += linha.previsto; atual.comEle += linha.comEle; atual.mais += escolhido(linha); atual.nomes.push(pecaCurta(linha.grupo));
      atual.grupos.push(linha.grupo);
      zonas[z] = atual;
    }
    const estados = {};
    for (const [z, v] of Object.entries(zonas)) {
      const estado = v.comEle + v.mais > v.previsto ? 'excedido' : v.comEle + v.mais >= v.previsto ? 'completo' : 'pendente';
      // pecas: os grupos do cargo nesta parte do corpo; o desenho veste a peça de cada grupo (touca, camisa da produção, calça xadrez…).
      estados[z] = { estado, marcador: (v.comEle + v.mais) + '/' + v.previsto, pecas: v.grupos,
        rotulo: ROTULO_ZONA[z] + ': ' + v.nomes.join(', ') + ', ' + v.comEle + ' de ' + v.previsto + ' com o colaborador' + (v.mais ? ', ' + v.mais + ' nesta entrega' : '') +
          (op.podeEntregar ? '. Enter soma 1; Backspace tira 1.' : '. Abrir a peça.') };
    }
    const figura = el('div', 'boneco-figura');
    figura.innerHTML = DESENHO().svg({ modelo, zonas: estados, titulo: 'Boneco ' + (modelo === 'homem' ? 'homem' : 'mulher') + ' com as peças do cargo ' + op.vinculo.jobName });
    const aviso = DESENHO().aviso(DESENHO().vestir(estados));
    if (aviso) figura.append(el('small', 'boneco-exemplo', aviso));

    // ---------- Cartões das peças ----------
    const lista = el('div', 'boneco-pecas');
    for (const linha of sit.linhas) {
      const mais = escolhido(linha), total = linha.comEle + mais, card = el('section', 'boneco-peca');
      card.dataset.zona = zonaDe(linha); card.dataset.grupo = linha.grupo; card.tabIndex = -1;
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
      const escolher = (id, n) => escolherLinha(linha, id, n);
      if (vs.length > 1) {
        const rot = el('label', 'boneco-tamanho'), sel = el('select');
        rot.append(el('span', null, 'Tamanho'), sel); sel.setAttribute('aria-label', 'Tamanho de ' + linha.grupo);
        for (const p of vs) sel.add(new Option(R().tamanhoDe(p.name) || p.name, p.id));
        sel.value = atual;
        sel.onchange = () => { if (mais) escolher(sel.value, mais); else { linhaCtl.dataset.variante = sel.value; } };
        linhaCtl.append(rot);
      }
      const nums = el('div', 'boneco-numeros'); nums.setAttribute('role', 'group'); nums.setAttribute('aria-label', 'Quantas entregar agora de ' + linha.grupo);
      const ate = Math.max(linha.previsto, linha.pendente, 1, mais);
      for (let n = 1; n <= ate; n++) {
        const acima = linha.comEle + n > linha.previsto, b = botao(String(n), () => {
          const id = linhaCtl.dataset.variante || padrao(linha);
          focoNumero = { grupo: linha.grupo, n };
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

    // Clicar na peça do boneco soma 1 (Backspace tira 1). Sem poder entregar (devolução, descarte), só leva ao cartão dela.
    const abrir = (z, focar) => {
      const card = lista.querySelector('[data-zona="' + z + '"]'); if (!card) return;
      card.classList.add('is-foco'); card.scrollIntoView({ block: 'nearest', behavior: semMovimento() ? 'auto' : 'smooth' });
      if (focar) card.focus({ preventScroll: true });
      setTimeout(() => card.classList.remove('is-foco'), 1200);
    };
    const somar = (z, delta) => {
      if (!op.podeEntregar) return abrir(z, true);
      const linhas = sit.linhas.filter((l) => zonaDe(l) === z);
      const alvo = delta > 0 ? linhas.find((l) => l.comEle + escolhido(l) < l.previsto) || linhas[0] : [...linhas].reverse().find((l) => escolhido(l) > 0);
      if (!alvo) return;
      const novo = escolhido(alvo) + delta;
      if (delta > 0 && alvo.comEle + novo > alvo.previsto && !op.podeAutorizar) {
        const msg = 'Máximo ' + alvo.previsto + ' de ' + pecaCurta(alvo.grupo) + ' para o cargo; acima disso, só um administrador autoriza.';
        figura.querySelector('.boneco-balao')?.remove();
        const balao = el('p', 'boneco-balao', msg); balao.setAttribute('aria-hidden', 'true'); figura.append(balao);
        setTimeout(() => balao.remove(), 4500);
        falar(box, msg);
        return animar(box, { zona: z, tipo: 'limite' });
      }
      const card = lista.querySelector('[data-grupo="' + CSS.escape(alvo.grupo) + '"]');
      const id = card?.querySelector('select')?.value || padrao(alvo);
      toque = { zona: z, tipo: delta > 0 ? 'mais' : 'menos', grupo: alvo.grupo, n: Math.max(novo, 0), antes: percentualComEscolha(), em: Date.now() };
      escolherLinha(alvo, id, novo);
      toque = null; // o painel novo já pegou o toque ao nascer; não sobra para outro redesenho
    };
    figura.addEventListener('click', (e) => { const z = e.target.closest('.boneco-zona'); if (z) somar(z.dataset.zona, 1); });
    figura.addEventListener('keydown', (e) => {
      const z = e.target.closest('.boneco-zona'); if (!z) return;
      const delta = e.key === 'Enter' || e.key === ' ' || e.key === '+' ? 1 : e.key === 'Backspace' || e.key === 'Delete' || e.key === '-' ? -1 : 0;
      if (delta) { e.preventDefault(); somar(z.dataset.zona, delta); }
    });

    const corpo = el('div', 'boneco-corpo'); corpo.append(figura, lista);
    box.append(cab, corpo);
    requestAnimationFrame(() => { if (box.isConnected) regiaoDeFala(box); });
    if (toque && Date.now() - toque.em < 2000) { const t = toque; toque = null; requestAnimationFrame(() => animar(box, { ...t, depois: comEscolha })); }
    else if (focoNumero) {
      const f = focoNumero; focoNumero = null;
      requestAnimationFrame(() => [...box.querySelectorAll('.boneco-peca[data-grupo="' + CSS.escape(f.grupo) + '"] .boneco-numero')].find((b) => b.textContent === String(f.n))?.focus());
    }
    const pendentes = sit.linhas.filter((l) => l.pendente > 0 && !escolhido(l));
    if (op.podeEntregar && pendentes.length) box.append(botao('Selecionar pendentes', () => op.aoEscolher(pendentes.map((l) => ({ id: padrao(l), quantidade: l.pendente })))));
    return box;
  }

  /*
   * Movimento de uma ação no boneco (no painel já na tela). 'mais': a zona brilha, o número pula e sobe um "+1"; no boné, ele cai
   * na cabeça. 'limite' (máximo do cargo): a zona pisca em vermelho e o número balança. Ao chegar a 100%, a Lis dá um pulinho e
   * solta folhinhas da Pralis. Com "reduzir movimento", nada se mexe: só o foco, a barra e o aviso para leitor de tela.
   */
  const NS = 'http://www.w3.org/2000/svg';
  function animar(box, t) {
    const svg = box.querySelector('.boneco-svg'); if (!svg) return;
    const zona = svg.querySelector('.boneco-zona[data-zona="' + t.zona + '"]'), marca = svg.querySelector('.boneco-marcador[data-zona="' + t.zona + '"]');
    const card = t.grupo ? box.querySelector('.boneco-peca[data-grupo="' + CSS.escape(t.grupo) + '"]') : null;
    if (t.tipo !== 'limite') {
      if (zona) zona.focus({ preventScroll: true });
      if (card) {
        const n = t.n ?? 0;
        falar(box, card.querySelector('.boneco-peca-conta').textContent + '. Nesta entrega: ' + n + '.' + (t.depois === 100 && t.antes < 100 ? ' Com esta entrega, o uniforme do cargo fica completo.' : ''));
        card.classList.add('is-foco'); setTimeout(() => card.classList.remove('is-foco'), 900);
      }
    }
    if (semMovimento()) return;
    const reiniciar = (n, cls, ms) => { if (!n) return; n.classList.remove(cls); n.getBoundingClientRect(); n.classList.add(cls); setTimeout(() => n.classList.remove(cls), ms); };
    reiniciar(zona, t.tipo === 'limite' ? 'is-negada' : 'is-tocada', 700);
    reiniciar(marca, t.tipo === 'limite' ? 'is-treme' : 'is-pula', 600);
    if (t.tipo !== 'limite' && marca) {
      const r = marca.getBBox(), mais = document.createElementNS(NS, 'text');
      mais.setAttribute('x', String(r.x + r.width / 2)); mais.setAttribute('y', String(r.y - 6)); mais.setAttribute('text-anchor', 'middle');
      mais.setAttribute('class', 'boneco-mais' + (t.tipo === 'menos' ? ' is-menos' : '')); mais.setAttribute('aria-hidden', 'true'); mais.textContent = t.tipo === 'menos' ? '−1' : '+1';
      marca.after(mais); setTimeout(() => mais.remove(), 900);
    }
    if (t.tipo === 'mais' && t.zona === 'cabeca') reiniciar(svg.querySelector('.lis-bone'), 'is-veste', 700);
    if (t.tipo === 'mais' && t.depois === 100 && t.antes < 100) { reiniciar(svg, 'is-festa', 900); folhas(svg); }
  }

  // Folhinhas da Pralis saindo de trás da Lis (a mesma folha do pingo do "i" da logo).
  function folhas(svg) {
    const vb = svg.viewBox.baseVal, cx = vb.width * 0.42, cy = vb.height * 0.3, raio = vb.width * 0.45;
    const C = DESENHO().CORES, cores = [C.laranja, C.marrom, '#15803d', C.laranja, '#f4b860', C.marrom, C.laranja, '#15803d'];
    const grupo = document.createElementNS(NS, 'g'); grupo.setAttribute('aria-hidden', 'true'); grupo.setAttribute('transform', 'translate(' + cx + ' ' + cy + ')');
    cores.forEach((cor, i) => {
      const ang = -Math.PI * (0.08 + 0.84 * i / (cores.length - 1)), f = document.createElementNS(NS, 'path');
      f.setAttribute('d', 'M0 0c3-5 8-6.5 11-6-.8 3.5-4.6 7.3-11 6z'); f.setAttribute('fill', cor); f.setAttribute('class', 'boneco-folha');
      f.style.setProperty('--dx', Math.round(Math.cos(ang) * raio) + 'px'); f.style.setProperty('--dy', Math.round(Math.sin(ang) * raio * 0.8) + 'px');
      f.style.setProperty('--r', (i % 2 ? 1 : -1) * (120 + i * 25) + 'deg'); f.style.setProperty('--s', String(vb.width / 120));
      f.style.animationDelay = i * 30 + 'ms'; grupo.append(f);
    });
    // Na Lis, as folhas nascem atrás dela (antes do corpo no desenho) e aparecem quando passam dos ombros.
    const corpo = svg.querySelector('.lis-corpo');
    if (corpo) svg.insertBefore(grupo, corpo); else svg.append(grupo);
    setTimeout(() => grupo.remove(), 1600);
  }

  window.CicluzUniformBoneco = { painel };
})();
