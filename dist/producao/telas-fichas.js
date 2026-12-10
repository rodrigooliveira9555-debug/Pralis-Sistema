/*
 * Fichas técnicas (Saídas · Mercadorias → Cadastros Geral Produção). Um produto pode ter várias fichas ("do zero", "com kit",
 * "com partes em estoque") [11:59]; a marcada como padrão é a que a ordem de produção usa.
 * Cada etapa: processo, parte do produto, faixa de quantidade, local, instrução (base do guia futuro),
 * ingredientes (produtos do Compras) e equipamentos/utensílios (Patrimônio) com tempo, acompanhamento
 * e nível profissional. Sem custo: as fórmulas esperam aprovação.
 */
(function () {
  'use strict';
  const D = window.CicluzProducaoDominio;
  const S = window.CicluzProducaoDados;
  const SV = window.CicluzProducaoServico;
  const U = window.CicluzComprasUI;
  const CD = window.CicluzComprasDominio;
  const PD = window.CicluzPatrimonioDominio;
  const M = window.CicluzProducao;
  const { el, botao, entrada, seletor } = U;

  let tela = null;
  let filtroProduto = '';

  function abrir(produtoId) {
    if (!tela) {
      tela = U.criarTela({ id: 'producao-fichas', titulo: 'MER - Ficha Técnica de Produtos', caminho: M.CAMINHO_CAD + 'MER - Ficha Técnica de Produtos', icone: 'ficha', voltar: M.voltarCadastros });
      U.atalho(tela, 'Nova ficha técnica', 'M12 5v14M5 12h14', () => editor(null, filtroProduto), { criar: true });
      document.addEventListener('cicluz-producao-mudou', () => { if (tela.view.classList.contains('show')) render(); });
    }
    filtroProduto = typeof produtoId === 'string' ? produtoId : '';
    tela.ativar();
    render();
  }

  const un = (produtoId) => { const p = S.produto(produtoId); return p && p.unidade ? p.unidade.toLowerCase() : 'un'; };

  function render() {
    const produzidos = S.produzidos();
    const topo = el('div', 'profiles-controls');
    topo.append(U.nota('A ficha diz como fazer: etapas, ingredientes, equipamentos e tempos. O mesmo produto pode ter mais de uma ficha; a padrão é a usada nos pedidos.'));
    const filtros = el('div', 'compras-filtros');
    const sel = seletor(produzidos.map(({ p }) => [p.id, p.descricao]), filtroProduto, 'Todos os produtos');
    sel.setAttribute('aria-label', 'Filtrar por produto');
    sel.onchange = () => { filtroProduto = sel.value; render(); };
    filtros.append(sel);
    const corpo = [topo, filtros];
    if (!produzidos.length) {
      corpo.push(U.vazio('Nenhum produto com a Ficha do Produto.', 'O produto fabricado nasce em Saídas · Mercadorias → Cadastros Geral Produção → MER - Ficha do Produto (Etapa 1); depois a ficha técnica dele é feita aqui.'));
      corpo.push(botao('Abrir a Ficha do Produto', () => M.abrir('ficha-produto'), 'btn'));
      tela.body.replaceChildren(...corpo);
      return;
    }
    produzidos.filter(({ p }) => !filtroProduto || p.id === filtroProduto).sort((a, b) => a.p.descricao.localeCompare(b.p.descricao, 'pt-BR')).forEach(({ p, r }) => {
      const fichas = S.fichasDo(p.id);
      const formato = D.formatoDaRegra(r);
      const sec = U.secao(p.descricao, fichas.length, botao('Nova ficha', () => editor(null, p.id)));
      const lista = el('div', 'compras-lista');
      if (!fichas.length) lista.append(U.vazio('Sem ficha técnica.', 'Sem ficha, o produto não pode ser pedido à produção.'));
      fichas.forEach((f) => {
        const plano = D.planoDaFicha(f, f.quantidadeBase, S.bem, { formato, bens: S.patrimonio.dados.bens });
        const linhaF = (U.linhaLista({
          icone: 'ficha', titulo: f.nome,
          detalhe: f.etapas.length + (f.etapas.length > 1 ? ' etapas' : ' etapa') + ' · para ' + CD.numero(f.quantidadeBase) + ' ' + un(p.id) + ' · tempo ' + D.minutos(plano.tempo) + ' · equipe ' + D.minutos(plano.tempoEquipe) + textoCusto(SV.custoDaFicha(f), p.id),
          direita: [
            f.padrao ? U.situacao('Padrão', 'positivo') : f.ativa === false ? U.situacao('Inativa', 'neutro') : botao('Tornar padrão', () => { const r = SV.definirPadrao(f.id); U.avisar(r.erro || 'Ficha padrão definida.'); }),
            botao('Duplicar', () => { const r = SV.duplicarFicha(f.id); U.avisar(r.erro || 'Ficha duplicada.'); }),
            botao('Editar', () => editor(f)),
          ],

        }));
        if (f.ativa === false) linhaF.classList.add('inativo');
        lista.append(linhaF);
      });
      sec.append(lista);
      const passo = D.fichaRegras().passoDaRegra(r);
      if (passo || formato) sec.append(U.nota('Ficha do Produto: ' + [passo ? 'pedido em múltiplos de ' + CD.numero(passo) + ' ' + un(p.id) : '', formato ? S.nomeBem(formato.utensilioId) + ' com ' + CD.numero(D.fornada(formato)) + ' ' + un(p.id) : ''].filter(Boolean).join(' · ') + '.'));
      corpo.push(sec);
    });
    tela.body.replaceChildren(...corpo);
  }

  /** Custo em uma linha: total, por unidade, sugerido e, se parcial, o que falta. */
  function textoCusto(c, produtoId) {
    if (!c) return '';
    return ' · custo ' + CD.moeda(c.total) + ' (' + CD.moeda(c.unitario) + '/' + un(produtoId) + ')' + (c.sugerido != null ? ' · sugerido ' + CD.moeda(c.sugerido) : '') + (c.faltas.length ? ' · parcial: falta ' + c.faltas.join(', ') : '');
  }

  /* ---------- Editor ---------- */

  const novaEtapa = () => ({ processo: '', parte: '', faixaDe: null, faixaAte: null, localId: '', instrucao: '', ingredientes: [], recursos: [] });
  const numOuNulo = (v) => (String(v).trim() === '' ? null : Number(String(v).replace(',', '.')));

  function editor(existente, produtoId) {
    // As peças do formulário linha por linha moram na tela de Transferências (carrega antes desta, mas só aqui são lidas, ao abrir).
    const P = window.CicluzTransferencias && window.CicluzTransferencias.pecas;
    if (!P) return U.avisar('A tela não carregou por completo. Recarregue a página.');
    const { linha, linhaDe, quadro, secao, chave, botaoExcluir, ICONE } = P;
    const produzidos = S.produzidos();
    const f = existente ? structuredClone(existente) : { produtoId: produtoId || '', nome: '', padrao: false, quantidadeBase: null, producaoDe: null, producaoAte: null, rendimentoBruto: null, rendimentoLiquido: null, etapas: [novaEtapa()] };
    f.etapas.forEach((e) => { if (!Array.isArray(e.ingredientes)) e.ingredientes = []; if (!Array.isArray(e.recursos)) e.recursos = []; });
    // Quantidade-base padrão da ficha nova: o pedido mínimo da Ficha do Produto (editável).
    const minimoDa = (id) => { const r = S.regra(id); return r && r.minimo > 0 ? r.minimo : null; };
    if (!existente && f.produtoId) f.quantidadeBase = minimoDa(f.produtoId);
    // Peso por unidade (P-71 F3): sugerido pela gramatura do produto (quantidade individual em g ou kg), editável.
    const gramatura = (id) => { const p = S.produto(id); const q = p && Number(p.quantidadeIndividual); return !(q > 0) ? null : p.unidadeIndividual === 'G' ? q : p.unidadeIndividual === 'KG' ? q * 1000 : null; };
    if (!existente && f.produtoId && f.pesoUnitarioG == null) f.pesoUnitarioG = gramatura(f.produtoId);
    const produtosOp = S.produtos().filter((p) => p.status === 'ativo').sort((a, b) => a.descricao.localeCompare(b.descricao, 'pt-BR')).map((p) => [p.id, p.descricao]);
    const bensOp = S.patrimonio.dados.bens.filter((b) => b.ativo !== false).sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR')).map((b) => [b.id, D.nomeDe(D.CATEGORIAS, b.categoria) + ' · ' + b.nome + (PD.ciclosDoBem(b).length ? ' (' + PD.textoCiclo(PD.ciclosDoBem(b)[0], S.nomeBem) + ')' : '')]);
    const locaisOp = S.locais().map((l) => [l.id, l.caminho]);
    const unidadesOp = S.unidades();

    // Peças locais: texto de leitura na ponta da linha, botão redondo (mover, mais) e a linha de campo com o aria-label numerado, para o leitor de tela distinguir as repetições.
    const valorDa = (texto) => el('span', 'transferencia-linha-valor', texto);
    const botaoRedondo = (rotulo, desenho, acao) => { const b = el('button', 'transferencia-circulo'); b.type = 'button'; b.title = rotulo; b.setAttribute('aria-label', rotulo); b.innerHTML = U.svg(desenho); b.onclick = acao; return b; };
    const linhaCampo = (rotulo, no, aria) => { const l = linhaDe(rotulo, no); if (aria) no.setAttribute('aria-label', aria); return l; };
    const contagem = (n, um, varios) => (n ? n + ' ' + (n === 1 ? um : varios) : 'Nenhum');
    const CIMA = '<path d="m6 15 6-6 6 6"/>';

    U.dialogo({
      titulo: existente ? 'Editar ficha técnica' : 'Cadastro ficha técnica', largo: true, classe: 'compras-form-padrao transferencia-tela',
      montar: (form) => {
        const corpo = el('div', 'transferencia-corpo');
        form.append(corpo);
        const produto = seletor(produzidos.map(({ p }) => [p.id, p.descricao]), f.produtoId, 'Selecione');
        produto.disabled = Boolean(existente);
        const nome = entrada('text', f.nome, { placeholder: 'Ex.: Do zero, Com kit' });
        const base = entrada('number', f.quantidadeBase ?? '', { min: 0, inputMode: 'decimal' });
        const de = entrada('number', f.producaoDe ?? '', { min: 0, inputMode: 'decimal' });
        const ate = entrada('number', f.producaoAte ?? '', { min: 0, inputMode: 'decimal' });
        const bruto = entrada('number', f.rendimentoBruto ?? '', { min: 0, step: 'any', inputMode: 'decimal' });
        const liquido = entrada('number', f.rendimentoLiquido ?? '', { min: 0, step: 'any', inputMode: 'decimal' });
        const perdaTxt = el('small', 'profiles-note');
        const padrao = chave('Ficha padrão deste produto', Boolean(f.padrao), ['Sim', 'Não'], (sim) => { f.padrao = sim; });
        // Massa base (P-71 F3, decisão do Zé 01/12/2026): o produto intermediário com ficha e estoque próprios que outros produtos usam
        // (ex.: a massa do pão de sal, usada também na bisnaga). O motor de ciclo soma os pedidos pela massa base.
        const massasOp = produzidos.filter(({ p }) => p.id !== f.produtoId).map(({ p }) => [p.id, p.descricao]);
        if (f.massaBaseId && !massasOp.some(([k]) => k === f.massaBaseId)) massasOp.unshift([f.massaBaseId, S.nomeProduto(f.massaBaseId) + ' (fora da produção)']);
        const massaBase = seletor(massasOp, f.massaBaseId || '', 'Sem massa base');
        massaBase.onchange = () => { f.massaBaseId = massaBase.value; desenhaResumo(); };
        const peso = entrada('text', f.pesoUnitarioG != null ? String(f.pesoUnitarioG).replace('.', ',') : '', { inputMode: 'decimal', placeholder: 'Ex.: 65' });
        peso.oninput = () => { f.pesoUnitarioG = numOuNulo(peso.value); desenhaResumo(); };
        // Porção da tabela nutricional (P-71, item 3.1): a estimativa sai por 100 g e por porção (o rendimento líquido já desconta a perda de cocção).
        const porcao = entrada('text', f.porcaoG != null ? String(f.porcaoG).replace('.', ',') : '', { inputMode: 'decimal', placeholder: 'Ex.: 50' });
        porcao.oninput = () => { f.porcaoG = numOuNulo(porcao.value); desenhaResumo(); };
        // Situação (30/11/2026): ficha usada em ordem não se exclui; inativa sai dos pedidos novos (o histórico fica).
        const situacao = chave('Situação', f.ativa !== false, ['Ativa', 'Inativa'], (sim) => { f.ativa = sim; if (!sim) f.padrao = false; });
        const atualizaPerda = () => { const pr = D.perda(Number(bruto.value), Number(liquido.value)); perdaTxt.textContent = pr ? 'Perda: ' + CD.numero(pr.kg) + ' kg (' + CD.numero(pr.pct * 100, 1) + '%)' : ''; };
        bruto.oninput = liquido.oninput = atualizaPerda;
        produto.onchange = () => { f.produtoId = produto.value; const m = minimoDa(produto.value); if (m && !base.value) { base.value = m; f.quantidadeBase = m; } if (!peso.value) { const g = gramatura(produto.value); if (g) { peso.value = String(g).replace('.', ','); f.pesoUnitarioG = g; } } desenhaResumo(); };
        nome.oninput = () => { f.nome = nome.value; };
        base.oninput = () => { f.quantidadeBase = numOuNulo(base.value); desenhaResumo(); };
        de.oninput = () => { f.producaoDe = numOuNulo(de.value); };
        ate.oninput = () => { f.producaoAte = numOuNulo(ate.value); };
        corpo.append(
          secao('Dados da ficha', quadro(linhaCampo('Produto *', produto), linhaCampo('Nome da ficha *', nome), linhaCampo('Ingredientes para quantas unidades? *', base), linha('Ficha padrão deste produto', padrao), ...(existente ? [linha('Situação', situacao)] : [])),
            U.nota('A ficha escala os ingredientes pela quantidade pedida. A ficha padrão é a usada nos pedidos.')),
          secao('Produção e rendimento', quadro(linhaCampo('Produção de', de), linhaCampo('Produção até', ate), linhaCampo('Rendimento bruto (kg, cru)', bruto), linhaCampo('Rendimento líquido (kg, frio)', liquido)), perdaTxt),
          secao('Massa e peso', quadro(linhaCampo('Massa base', massaBase), linhaCampo('Peso por unidade, cru (g)', peso), linhaCampo('Porção para a tabela nutricional (g)', porcao)),
            U.nota('Massa base: o produto intermediário (ex.: massa do pão de sal) que outros produtos também usam; coloque-o também como ingrediente para a ordem baixar do estoque. O peso por unidade vem da gramatura do produto e pode ser ajustado.')));
        atualizaPerda();

        // As etapas (e a linha "Adicionar etapa") são redesenhadas juntas; cada etapa, cada ingrediente e cada equipamento é um grupo de linhas.
        const etapasBox = el('div', 'transferencia-corpo');
        corpo.append(etapasBox);

        const resumoGeral = el('p', 'compras-texto-auto');
        resumoGeral.setAttribute('aria-live', 'polite');
        // Estimativa nutricional por 100 g (P-31, Zé 30/11/2026): só consulta, não é rótulo oficial.
        const nutri = el('p', 'profiles-note producao-nutricao');
        // Ficha inteligente (P-71 F3): massa da quantidade-base, o que o equipamento principal faz por ciclo e os avisos pelos ciclos.
        const inteligente = el('p', 'profiles-note producao-ciclos'); inteligente.setAttribute('aria-live', 'polite');
        const avisosBox = el('ul', 'producao-avisos');
        corpo.append(secao('Resumo', resumoGeral, inteligente, avisosBox, nutri));

        function desenhaResumo() {
          const T = window.CicluzTaco;
          const nt = SV.nutricaoDaFicha(f);
          nutri.textContent = nt.por100g && T
            ? 'Estimativa nutricional por 100 g (consulta, não é rótulo oficial): ' + T.RESUMO.filter(([k]) => typeof nt.por100g[k] === 'number').map(([k, nome, u]) => nome + ' ' + CD.numero(nt.por100g[k], 1) + ' ' + u).join(' · ')
              + (f.porcaoG > 0 ? '. Por porção de ' + CD.numero(f.porcaoG) + ' g: ' + T.RESUMO.filter(([k]) => typeof nt.por100g[k] === 'number').map(([k, nome, u]) => nome + ' ' + CD.numero(nt.por100g[k] * f.porcaoG / 100, 1) + ' ' + u).join(' · ') : '')
              + (f.rendimentoLiquido > 0 ? ' (sobre o rendimento líquido, já com a perda de cocção)' : '') + (nt.faltas.length ? ' · parcial: falta ' + nt.faltas.join(', ') : '')
            : 'Estimativa nutricional: ligue os produtos aos ingredientes da TACO (MER - Ingredientes Ficha Técnica / Tabela TACO).' + (nt.faltas.length ? ' Falta: ' + nt.faltas.join(', ') + '.' : '');
          const formato = f.produtoId ? D.formatoDaRegra(S.regra(f.produtoId)) : null;
          const bens = S.patrimonio.dados.bens;
          const cap = D.capacidadeDoPrincipal(f, { bem: S.bem, formato, bens });
          const massa = D.massaDaBase(f);
          const formatoTxt = formato && f.pesoUnitarioG > 0 ? '1 ' + S.nomeBem(formato.utensilioId) + ' = ' + CD.numero(D.fornada(formato)) + ' ' + un(f.produtoId) + ' × ' + CD.numero(f.pesoUnitarioG) + ' g = ' + CD.numero(D.fornada(formato) * f.pesoUnitarioG / 1000) + ' kg de massa' : '';
          inteligente.textContent = [massa != null ? 'Massa da quantidade-base: ' + CD.numero(massa) + ' kg' : '', formatoTxt,
            cap ? 'Equipamento principal (' + cap.bem.nome + '): ' + CD.numero(cap.unidades) + ' ' + un(f.produtoId) + ' por ciclo' + (f.pesoUnitarioG > 0 ? ' = ' + CD.numero(cap.unidades * f.pesoUnitarioG / 1000) + ' kg' : '') : 'Marque o equipamento principal (gargalo) para a ficha dizer quanto sai por ciclo.'].filter(Boolean).join(' · ');
          avisosBox.replaceChildren(...D.avisosDaFicha(f, { bem: S.bem }).map((a) => el('li', 'profiles-error', a)));
          const q = f.quantidadeBase;
          if (!(q > 0)) { resumoGeral.textContent = 'Informe a quantidade-base para ver o tempo total.'; return; }
          const ctxPlano = { formato: D.formatoDaRegra(S.regra(f.produtoId)), bens: S.patrimonio.dados.bens };
          const pl = D.planoDaFicha(f, q, S.bem, ctxPlano);
          const c = f.produtoId ? SV.custoDaFicha(f) : null;
          resumoGeral.textContent = 'Para ' + CD.numero(q) + ' ' + un(f.produtoId) + ': tempo total ' + D.minutos(pl.tempo) + ' · tempo de equipe ' + D.minutos(pl.tempoEquipe) + (pl.etapas.some((e) => e.lotes > 1) ? ' · alguma etapa passa da capacidade e se repete' : '')
            + (c ? '. Custo: ingredientes ' + CD.moeda(c.ingredientes) + ' + mão de obra ' + CD.moeda(c.maoDeObra) + ' + energia ' + CD.moeda(c.energia) + ' = ' + CD.moeda(c.total) + ' (' + CD.moeda(c.unitario) + '/' + un(f.produtoId) + ')' + (c.sugerido != null ? ' · valor sugerido ' + CD.moeda(c.sugerido) : '') + (c.faltas.length ? ' · custo parcial: falta ' + c.faltas.join(', ') : '') : '');
          etapasBox.querySelectorAll('[data-etapa-resumo]').forEach((n) => {
            const i = Number(n.dataset.etapaResumo);
            const e = D.planoDaFicha({ ...f, etapas: [f.etapas[i]] }, q, S.bem, ctxPlano).etapas[0];
            const semConversao = e ? e.ingredientes.filter((x) => x.produtoId && x.quantidade > 0 && D.converter(x.quantidade, x.unidade, S.produto(x.produtoId)) == null).map((x) => S.nomeProduto(x.produtoId)) : [];
            n.textContent = (semConversao.length ? 'Sem conversão para a unidade do estoque (não vai baixar): ' + semConversao.join(', ') + '. ' : '') + (e ? 'Tempo ' + D.minutos(e.tempo) + ' · equipe ' + D.minutos(e.tempoEquipe) + (e.kg ? ' · ' + CD.numero(e.kg) + ' kg de ingredientes' : '') + (e.lotes > 1 ? ' · ' + e.lotes + ' processos (passa da capacidade)' : '') : 'Fora da faixa para a quantidade-base.');
          });
        }

        function grupoIngrediente(e, i, x, k) {
          const prod = seletor(produtosOp, x.produtoId, 'Selecione');
          const qtd = entrada('number', x.quantidade ?? '', { min: 0, step: 'any', inputMode: 'decimal' });
          const und = seletor(unidadesOp, x.unidade || 'KG');
          prod.onchange = () => { x.produtoId = prod.value; const p = S.produto(prod.value); if (p && !x.unidade) { x.unidade = p.unidadeIndividual && unidadesOp.includes(p.unidadeIndividual) ? p.unidadeIndividual : 'KG'; und.value = x.unidade; } desenhaResumo(); };
          qtd.oninput = () => { x.quantidade = numOuNulo(qtd.value); desenhaResumo(); };
          und.onchange = () => { x.unidade = und.value; desenhaResumo(); };
          if (!x.unidade) x.unidade = und.value;
          const rm = botaoExcluir('Remover ingrediente ' + (k + 1), () => { e.ingredientes.splice(k, 1); desenhaEtapas(); });
          return secao((i + 1) + 'ª etapa · ingrediente ' + (k + 1), quadro(
            linhaCampo('Ingrediente', prod, 'Ingrediente ' + (k + 1)), linhaCampo('Quantidade', qtd, 'Quantidade do ingrediente ' + (k + 1)), linhaCampo('Unidade', und, 'Unidade do ingrediente ' + (k + 1)),
            linha('Remover ingrediente', valorDa(''), rm)));
        }
        function grupoRecurso(e, i, x, k) {
          const bem = seletor(bensOp, x.patrimonioId, 'Sem equipamento (só mão de obra)');
          const tempo = entrada('number', x.tempoMin ?? '', { min: 0, step: 'any', inputMode: 'decimal' });
          const acomp = seletor(D.ACOMPANHAMENTOS.map((v) => [String(v), v === 0 ? 'Sem acompanhamento' : D.pct(v) + ' acompanhado']), String(x.acompanhamento ?? 1));
          const cargoAtual = x.cargoKey || x.cargoNome ? S.cargo(x.cargoKey, x.cargoNome) : null;
          const cargosOp = S.cargos().map((c) => [c.key, c.nome]);
          if ((x.cargoKey || x.cargoNome) && !cargoAtual) cargosOp.unshift([x.cargoKey || '?', S.nomeCargo(x.cargoKey, x.cargoNome)]);
          const cargo = seletor(cargosOp, cargoAtual ? cargoAtual.key : x.cargoKey || '', 'Selecione');
          cargo.onchange = () => { const c = S.cargos().find((y) => y.key === cargo.value); x.cargoKey = c ? c.key : ''; x.cargoNome = c ? c.nome : ''; };
          const nivel = seletor(D.NIVEIS, x.nivel || '', 'Selecione');
          const fde = entrada('number', x.faixaDe ?? '', { min: 0, inputMode: 'decimal' });
          const fate = entrada('number', x.faixaAte ?? '', { min: 0, inputMode: 'decimal' });
          // A ficha lê os ciclos do equipamento (P-71 F3): aparecem ao escolher; o principal (gargalo) é um só na ficha.
          const cicloTxt = valorDa('');
          const pintarCiclo = () => { const b = x.patrimonioId ? S.bem(x.patrimonioId) : null; const cs = b ? PD.ciclosDoBem(b) : []; cicloTxt.textContent = !b ? '' : cs.length ? cs.map((c) => PD.textoCiclo(c, S.nomeBem)).join(' · ') : 'Sem ciclo cadastrado (RET - Patrimônios)'; };
          pintarCiclo();
          const principal = chave('Equipamento principal (gargalo)', Boolean(x.principal), ['Sim', 'Não'], (sim) => { if (sim) f.etapas.forEach((et) => (et.recursos || []).forEach((y) => { y.principal = false; })); x.principal = sim; desenhaEtapas(); });
          const altAtual = (x.cargosAlternativos || [])[0] || {};
          const cargoOu = seletor(cargosOp, altAtual.cargoKey || '', 'Nenhum');
          cargoOu.onchange = () => { const c = S.cargos().find((y) => y.key === cargoOu.value); x.cargosAlternativos = c ? [{ cargoKey: c.key, cargoNome: c.nome }] : []; };
          bem.onchange = () => { x.patrimonioId = bem.value; pintarCiclo(); desenhaResumo(); };
          tempo.oninput = () => { x.tempoMin = numOuNulo(tempo.value); desenhaResumo(); };
          acomp.onchange = () => { x.acompanhamento = Number(acomp.value); desenhaResumo(); };
          nivel.onchange = () => { x.nivel = nivel.value; };
          cargo.addEventListener('change', desenhaResumo);
          fde.oninput = () => { x.faixaDe = numOuNulo(fde.value); desenhaResumo(); };
          fate.oninput = () => { x.faixaAte = numOuNulo(fate.value); desenhaResumo(); };
          if (x.acompanhamento == null) x.acompanhamento = 1;
          const rm = botaoExcluir('Remover equipamento ' + (k + 1), () => { e.recursos.splice(k, 1); desenhaEtapas(); });
          return secao((i + 1) + 'ª etapa · equipamento ' + (k + 1), quadro(
            linhaCampo('Equipamento / utensílio', bem, 'Equipamento ou utensílio ' + (k + 1)), linha('Ciclo do equipamento', cicloTxt), linha('Equipamento principal (gargalo)', principal), linhaCampo('Tempo (min)', tempo, 'Tempo em minutos ' + (k + 1)),
            linhaCampo('Acompanhamento', acomp, 'Acompanhamento ' + (k + 1)), linhaCampo('Cargo', cargo, 'Cargo ' + (k + 1)), linhaCampo('Ou também (cargo)', cargoOu, 'Cargo alternativo ' + (k + 1)), linhaCampo('Nível profissional', nivel, 'Nível profissional ' + (k + 1)),
            linhaCampo('Vale de (qtd.)', fde, 'Vale de (quantidade) ' + (k + 1)), linhaCampo('Até (qtd.)', fate, 'Vale até (quantidade) ' + (k + 1)),
            linha('Remover equipamento', valorDa(''), rm)));
        }
        // Linha "Adicionar …": o texto de contagem e o + redondo na ponta (como o "Adicionar item" dos lançamentos).
        function linhaAdicionar(rotulo, resumo, acao, ...notas) {
          const l = linha(rotulo, valorDa(resumo), botaoRedondo(rotulo, ICONE.mais, acao));
          l.classList.add('transferencia-linha-add');
          return secao('', quadro(l), ...notas);
        }

        function desenhaEtapas() {
          etapasBox.replaceChildren(...f.etapas.map((e, i) => {
            const box = el('div', 'transferencia-corpo'); box.dataset.etapa = String(i + 1); // marca a etapa (os testes de tela a procuram por aqui)
            // Processo: o catálogo único da empresa (ativos, mais o da etapa se estiver inativo ou for de antes sem par). A etapa antiga
            // (chave dos 9 grupos de antes) aparece no par do catálogo e só muda de valor se alguém escolher outro processo.
            const catalogo = S.processos();
            const atual = PD.processoDaEtapa(e.processo, catalogo);
            const opProc = catalogo.filter((p) => p.ativo !== false || p.id === atual).map((p) => [p.id, p.nome + (p.ativo === false ? ' (inativo)' : '')]);
            if (atual && !opProc.some(([k]) => k === atual)) opProc.push([atual, S.nomeProcesso(e.processo)]);
            const proc = seletor(opProc, atual, catalogo.length ? 'Selecione' : 'Catálogo de processos não carregado');
            const parte = seletor(D.PARTES, e.parte, 'Não se aplica');
            const fde = entrada('number', e.faixaDe ?? '', { min: 0, inputMode: 'decimal' });
            const fate = entrada('number', e.faixaAte ?? '', { min: 0, inputMode: 'decimal' });
            const local = seletor(locaisOp, e.localId, 'Sem local');
            const instr = entrada('text', e.instrucao || '', { placeholder: 'Ex.: Vá à pré-pesagem e separe os ingredientes' });
            instr.dataset.textoLivre = '';
            proc.onchange = () => { e.processo = proc.value; };
            parte.onchange = () => { e.parte = parte.value; };
            fde.oninput = () => { e.faixaDe = numOuNulo(fde.value); desenhaResumo(); };
            fate.oninput = () => { e.faixaAte = numOuNulo(fate.value); desenhaResumo(); };
            local.onchange = () => { e.localId = local.value; };
            instr.oninput = () => { e.instrucao = instr.value; };
            const sobe = botaoRedondo('Subir etapa', CIMA, () => { [f.etapas[i - 1], f.etapas[i]] = [f.etapas[i], f.etapas[i - 1]]; desenhaEtapas(); });
            sobe.disabled = i === 0;
            const desce = botaoRedondo('Descer etapa', ICONE.baixo, () => { [f.etapas[i + 1], f.etapas[i]] = [f.etapas[i], f.etapas[i + 1]]; desenhaEtapas(); });
            desce.disabled = i === f.etapas.length - 1;
            const rm = botaoExcluir('Remover etapa', () => { f.etapas.splice(i, 1); desenhaEtapas(); });
            rm.disabled = f.etapas.length === 1;
            box.append(secao((i + 1) + 'ª etapa', quadro(
              linhaCampo('Processo *', proc), linhaCampo('Parte do produto', parte), linhaCampo('Vale a partir de (qtd.)', fde), linhaCampo('Vale até (qtd.)', fate), linhaCampo('Onde é feita', local), linhaCampo('Instrução para quem executa', instr),
              linha('Mover etapa', valorDa(''), sobe, desce), linha('Remover etapa', valorDa(''), rm)),
            U.nota('A instrução é guardada para o guia por áudio, que vem depois.')));
            e.ingredientes.forEach((x, k) => box.append(grupoIngrediente(e, i, x, k)));
            box.append(linhaAdicionar('Adicionar ingrediente', contagem(e.ingredientes.length, 'ingrediente', 'ingredientes'), () => { e.ingredientes.push({ produtoId: '', quantidade: null, unidade: '' }); desenhaEtapas(); }));
            e.recursos.forEach((x, k) => box.append(grupoRecurso(e, i, x, k)));
            box.append(linhaAdicionar('Adicionar equipamento / tempo', contagem(e.recursos.length, 'equipamento', 'equipamentos'), () => { e.recursos.push({ patrimonioId: '', tempoMin: null, acompanhamento: 1, cargoKey: '', cargoNome: '', nivel: '', faixaDe: null, faixaAte: null }); desenhaEtapas(); }),
              U.nota('Tempo por partes: uma linha por parte (ex.: masseira 5 min na velocidade 1 e outra linha com 10 min na velocidade 2). Sem acompanhamento = a máquina trabalha sozinha. "De/até" limita a linha a uma faixa de quantidade.'));
            const res = el('small', 'producao-etapa-resumo');
            res.dataset.etapaResumo = String(i);
            box.append(res);
            return box;
          }), linhaAdicionar('Adicionar etapa', contagem(f.etapas.length, 'etapa', 'etapas'), () => { f.etapas.push(novaEtapa()); desenhaEtapas(); }));
          desenhaResumo();
        }
        desenhaEtapas();

        if (existente) {
          corpo.append(secao('', quadro(linha('Excluir ficha', valorDa('Apaga esta ficha'), botaoExcluir('Excluir ficha', () => { form.closest('dialog').close(); U.confirmar('Excluir ficha', 'Excluir a ficha "' + existente.nome + '"? Pedidos já enviados guardam uma cópia e não mudam.', 'Excluir', () => { const r = SV.excluirFicha(existente.id); if (r.erro) return r.erro; U.avisar('Ficha excluída.'); }); })))));
        }
        return {};
      },
      rotuloSalvar: 'Salvar ficha',
      salvar: () => {
        const limpa = structuredClone(f);
        limpa.etapas.forEach((e) => {
          e.ingredientes = e.ingredientes.filter((x) => x.produtoId || x.quantidade != null);
          e.recursos = e.recursos.filter((x) => x.patrimonioId || x.tempoMin != null);
          e.recursos.forEach((x) => { if (x.tempoMin == null) x.tempoMin = 0; });
        });
        const r = SV.salvarFicha(limpa);
        if (r.erro) return r.erro;
        U.avisar('Ficha salva.');
      },
    });
  }

  M.registrar('fichas', abrir);
})();
