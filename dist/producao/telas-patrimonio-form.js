/*
 * RET - Patrimônios: cadastro do bem. Desde 29/11/2026 (Rodrigo, P-65 — Formulário de Cadastro de Patrimônio) é UMA página em blocos, sem trilha de
 * etapas e sem a chave "Cadastro completo" (que somem): 1 Dados do patrimônio (sempre aberto e obrigatório: nome, grupo, tipo, plaqueta, descrição,
 * conservação e situação; fotos; produção quando o bem é de produção) · 2 Dados técnicos · 3 Características · 4 Aquisição (com documentos,
 * garantia e seguro) · 5 Depreciação · 6 Localização e responsável · 7 Manutenção periódica (com inspeções, peças e composição). Os blocos 2 a 7
 * abrem pela chave Sim/Não; desligar só esconde. O formato do bem gravado não mudou. Imagens e documentos ficam no IndexedDB de Documentações (nunca
 * no localStorage; só neste aparelho): o registro guarda apenas a referência { id, name, type, size }.
 * Só informação cadastral: nada aqui gera lançamento contábil, depreciação oficial, pagamento ou baixa (a baixa é um processo à parte).
 */
(function () {
  'use strict';
  const D = window.CicluzProducaoDominio; const S = window.CicluzProducaoDados; const SV = window.CicluzProducaoServico;
  const U = window.CicluzComprasUI; const CD = window.CicluzComprasDominio; const M = window.CicluzProducao; const PD = window.CicluzPatrimonioDominio;
  if (!D || !S || !SV || !U || !PD) return;
  const { el, botao, campo, entrada, seletor } = U;
  const cores = { cor: M.COR_RET, corTexto: M.COR_RET_TEXTO };
  const mostrar = (no, sim) => { no.style.display = sim ? '' : 'none'; };
  const dataBR = (iso) => (iso ? window.CicluzDateFields.display(iso) : '');
  const R = () => window.CicluzFieldRules;
  const arquivos = () => window.CicluzDocuments && window.CicluzDocuments.files;
  const dinheiro = (n) => (n == null ? '' : CD.moeda(n));
  const nomeDe = (lista, id) => (lista.find(([x]) => x === id) || [])[1] || '';
  const SVG = (d) => '<svg viewBox="0 0 24 24" aria-hidden="true">' + d + '</svg>';
  const ICO = { ver: '<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12zM12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z"/>', lapis: '<path d="m4 20 4-.8L19 8l-3-3L5 16zM14.5 6.5l3 3"/>', lixo: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v6M14 11v6"/>',
    baixar: '<path d="M12 4v11M7 11l5 5 5-5M5 20h14"/>', estrela: '<path d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z"/>', trocar: '<path d="M4 8h14l-3-3M20 16H6l3 3"/>' };
  /** Botão redondo de ação de linha (mesmo desenho dos botões redondos do sistema). */
  const bolinha = (rotulo, desenho, acao) => { const b = el('button', 'shortcut-circle compras-redondo'); b.type = 'button'; b.title = rotulo; b.setAttribute('aria-label', rotulo); b.innerHTML = SVG(desenho); b.onclick = acao; return b; };
  const texto = (v, extra = {}) => entrada('text', v || '', { maxLength: 160, ...extra });
  /** Códigos e números (série, patrimônio, nota fiscal, apólice) mantêm exatamente o que foi digitado: sem a capitalização automática de nomes. */
  const livre = (i) => { i.dataset.textoLivre = '1'; return i; };
  // Textos descritivos mantêm o que foi digitado (sem a capitalização automática de nomes).
  const area = (v, linhas = 3) => { const t = el('textarea'); t.rows = linhas; t.maxLength = 2000; t.value = v || ''; t.dataset.textoLivre = '1'; return t; };
  const num = (i) => { const t = String(i.value).trim(); if (!t) return null; const n = CD.lerNumero(t); return n == null ? NaN : n; };
  const inteiro = (i) => { const t = String(i.value).trim(); return t === '' ? null : Number(t); };
  /** Campo de dinheiro com máscara brasileira; valor() em reais (2 casas) ou null. */
  function dinheiroInput(v) {
    const i = entrada('text', v == null ? '' : R().moneyMask(String(Math.round(v * 100))), { inputMode: 'numeric', placeholder: 'R$ 0,00', maxLength: 24 });
    i.addEventListener('input', () => { i.value = R().moneyMask(i.value); });
    return { no: i, valor: () => { const n = CD.digitos ? CD.digitos(i.value) : String(i.value).replace(/\D/g, ''); return n === '' ? null : Math.round(parseInt(n, 10)) / 100; } };
  }
  const opcoesFornecedor = (atual) => S.fornecedores().filter((f) => f.situacao === 'ativo' || f.id === atual).sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR')).map((f) => [f.id, f.nome + (f.situacao === 'ativo' ? '' : ' (inativo)')]);
  function opcoesGrupo(grupoAtual, subAtual) {
    const r = [];
    S.gruposDespesa().forEach((g) => {
      const meu = g.id === grupoAtual;
      if (g.ativo || (meu && !subAtual)) r.push([g.id + '|', g.nome]);
      g.subgrupos.forEach((s) => { if ((g.ativo && s.ativo) || (meu && s.id === subAtual)) r.push([g.id + '|' + s.id, g.nome + ' › ' + s.nome]); });
    });
    if (grupoAtual && !r.some((o) => o[0] === grupoAtual + '|' + (subAtual || ''))) r.push([grupoAtual + '|' + (subAtual || ''), S.nomeGrupoDespesa(grupoAtual, subAtual)]);
    return r;
  }
  const meses = (v) => entrada('number', v ?? '', { min: 1, step: 1, inputMode: 'numeric', placeholder: 'Ex.: 6' });
  /** Última data + intervalo em meses decidem a próxima; sem um dos dois, a próxima é digitada. */
  function ligarRepeticao(ultima, cada, proxima) {
    const atualiza = () => {
      const calculada = D.proximaData(ultima.value, cada.value === '' ? null : Number(cada.value));
      if (calculada) proxima.value = calculada;
      proxima.readOnly = !!calculada;
    };
    [ultima, cada].forEach((x) => { x.addEventListener('input', atualiza); x.addEventListener('change', atualiza); });
    atualiza();
  }
  const secao = (titulo, ...nos) => { const f = el('fieldset', 'compras-fieldset'); f.append(el('legend', null, titulo), ...nos); return f; };
  /** Dica das chaves dos blocos 2 a 7: desligar só esconde, nada do que já foi preenchido se perde. */
  const DICA_BLOCO = 'Sim: abre o bloco para preencher. Não: o bloco fica fechado (o que já foi preenchido continua guardado).';

  /* ---- Miniaturas e arquivos (IndexedDB de Documentações) ---- */
  const urls = new Map();
  async function urlDe(id) {
    if (urls.has(id)) return urls.get(id);
    try { const b = await arquivos().get(id); if (!b) return ''; const u = URL.createObjectURL(b); urls.set(id, u); return u; } catch (e) { return ''; }
  }
  async function baixarArquivo(meta) {
    try {
      const b = await arquivos().get(meta.id);
      if (!b) { U.avisar('O arquivo não está neste aparelho.'); return; }
      const u = URL.createObjectURL(b); const a = document.createElement('a'); a.href = u; a.download = meta.name || 'arquivo'; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 4000);
    } catch (e) { U.avisar('Não foi possível baixar o arquivo.'); }
  }
  const verArquivo = (titulo, meta) => arquivos().view(titulo, meta, false);

  /* ================================================================ Peça (janela) ================================================================ */
  function janelaPeca(p, aoSalvar, somenteVer) {
    const novo = !p;
    U.dialogo({
      titulo: somenteVer ? 'Peça — ' + p.nome : novo ? 'Nova peça' : 'Editar peça', ...cores, largo: true, rotuloSalvar: 'Salvar peça',
      montar: (form) => {
        const x = p || {};
        const nome = texto(x.nome, { placeholder: 'Ex.: SSD, correia, resistência' }); const codigo = livre(texto(x.codigo, { maxLength: 40 })); const tipo = texto(x.tipo, { maxLength: 60, placeholder: 'Ex.: memória, motor, sensor' });
        const marca = texto(x.marca); const modelo = texto(x.modelo); const serie = livre(texto(x.serie, { maxLength: 60 }));
        const qtd = entrada('number', x.quantidade != null ? x.quantidade : 1, { min: 1, step: 1, inputMode: 'numeric' });
        const un = seletor(S.unidades().map((u) => [u, u]), x.unidade || '', 'Unidade');
        const valor = dinheiroInput(x.valor);
        const totalCampo = entrada('text', '', { readOnly: true });
        const situacao = seletor(PD.SITUACOES_PECA, x.situacao || 'ativo');
        const subst = livre(texto(x.substituidaPor, { placeholder: 'Quando for uma peça substituída: o que a substituiu' }));
        const obs = area(x.obs, 2);
        const forn = seletor(opcoesFornecedor(x.fornecedorId), x.fornecedorId || '', S.fornecedores().length ? 'Sem fornecedor' : 'Cadastre em MER - Fornecedores');
        const grupo = seletor(opcoesGrupo(x.grupoDespesaId, x.subgrupoDespesaId), x.grupoDespesaId ? x.grupoDespesaId + '|' + (x.subgrupoDespesaId || '') : '', 'Sem grupo');
        const ultima = entrada('date', x.ultimaTroca || ''); const cada = meses(x.intervaloMeses); const troca = entrada('date', x.proximaTroca || '');
        const foto = window.CicluzProdutoExtras.campoFoto(x.foto || null, () => nome.value.trim(), { vazio: 'Adicione uma imagem da peça (opcional)', pendente: 'A imagem nova é gravada ao salvar o patrimônio.', coisa: 'peça' });
        foto.no.classList.add('compras-largo');
        const pintaTotal = () => { const q = Number(qtd.value); const v = valor.valor(); totalCampo.value = v != null && Number.isInteger(q) && q >= 1 ? dinheiro(PD.totalPeca({ valor: v, quantidade: q })) : ''; };
        [qtd, valor.no].forEach((i) => i.addEventListener('input', pintaTotal)); pintaTotal();
        ligarRepeticao(ultima, cada, troca);
        // Só ver: tudo dentro de um fieldset desabilitado (vale também para os campos de data que o date-fields.js cria depois).
        const corpo = somenteVer ? el('fieldset') : form;
        if (somenteVer) { corpo.disabled = true; corpo.style.cssText = 'display:contents;border:0;margin:0;padding:0'; form.append(corpo); }
        corpo.append(campo('Peça *', nome), campo('Código', codigo), campo('Tipo', tipo), campo('Marca', marca), campo('Modelo', modelo), campo('Número de série', serie),
          campo('Quantidade *', qtd), campo('Unidade', un), campo('Valor unitário', valor.no), campo('Valor total (quantidade × valor unitário)', totalCampo), campo('Situação', situacao), campo('Substituída por', subst),
          campo('Observações', obs),
          campo('Fornecedor', forn), campo('Grupo de despesas', grupo, 'Ao lançar a despesa desta peça, é este o grupo que deve vir preenchido.'),
          campo('Última troca', ultima), campo('A cada (meses)', cada), campo('Substituir em', troca), foto.no);
        return { nome, codigo, tipo, marca, modelo, serie, qtd, un, valor, situacao, subst, obs, forn, grupo, ultima, cada, troca, foto };
      },
      salvar: somenteVer ? null : (c) => {
        if (!c.nome.value.trim()) return 'Informe o nome da peça.';
        const q = inteiro(c.qtd); if (!(Number.isInteger(q) && q >= 1)) return 'A quantidade deve ser um número inteiro a partir de 1.';
        if ([c.ultima, c.troca].some((d) => !d.checkValidity())) return 'Confira as datas: use DD/MM/AA.';
        const [grupoDespesaId = '', subgrupoDespesaId = ''] = c.grupo.value.split('|');
        aoSalvar({
          id: p ? p.id : '', nome: c.nome.value.trim(), codigo: c.codigo.value.trim(), tipo: c.tipo.value.trim(), marca: c.marca.value.trim(), modelo: c.modelo.value.trim(), serie: c.serie.value.trim(),
          quantidade: inteiro(c.qtd), unidade: c.un.value, valor: c.valor.valor(), situacao: c.situacao.value, substituidaPor: c.subst.value.trim(), obs: c.obs.value.trim(),
          fornecedorId: c.forn.value, grupoDespesaId, subgrupoDespesaId, ultimaTroca: c.ultima.value, intervaloMeses: c.cada.value, proximaTroca: c.troca.value, foto: c.foto.valor(),
        });
        return null;
      },
    });
  }

  /* ================================================================ Formulário ================================================================ */
  /**
   * opcoes { previa } abre o formulário para visualizar, sem salvar nada. opcoes (cadastro aberto de dentro de outro): { categoria } fixa a categoria (ex.: UTS ao cadastrar um utensílio a partir de um equipamento)
   * e { aoSalvar(id) } avisa quem abriu com o id do bem recém-salvo.
   */
  function abrirFormulario(b, opcoes = {}) {
    const novo = !b; let enviado = false; // opcoes.externo: aberto pelo link de teste; o cadastro fica "Recebido", inativo, à espera de conferência
    U.dialogo({
      aoFechar: () => { if (opcoes.externo && !enviado) window.CicluzConviteLink.sairModoExterno(); if (opcoes.aoFechar) opcoes.aoFechar(); },
      titulo: opcoes.previa ? 'Prévia — Novo patrimônio' : opcoes.externo ? 'Cadastro de patrimônio' : opcoes.categoria ? 'Novo utensílio' : novo ? 'Novo patrimônio' : 'Editar patrimônio', ...cores, largo: true, classe: 'compras-form-padrao patrimonio-form', rotuloSalvar: 'Salvar Patrimônio',
      montar: (form, dlg) => {
        const v = b || {}; const hoje = S.hojeIso();
        const fin = v.financeiro || {}; const cont = v.contabil || {}; const gar = v.garantia || {}; const seg = v.seguro || {}; const loc = v.localizacao || {}; const resp = v.responsavel || {};
        const tec = v.tecnicas || {}; const man = v.manutencao || {}; const insp = v.inspecao || {};
        const datas = [];
        const dt = (valor) => { const i = entrada('date', valor || ''); datas.push(i); return i; };

        /* ---------- Etapa 1 ---------- */
        // Só as cinco categorias do cadastro; a categoria antiga de um bem já cadastrado continua aparecendo nele (sem conversão).
        const opcCategoria = [...PD.CATEGORIAS_PATRIMONIO];
        if (v.categoria && !opcCategoria.some(([k]) => k === v.categoria)) opcCategoria.push([v.categoria, (nomeDe(D.CATEGORIAS, v.categoria) || v.categoria) + ' (cadastro anterior)']);
        const categoria = seletor(opcCategoria, v.categoria || opcoes.categoria || '', 'Selecione');
        if (opcoes.categoria) categoria.disabled = true;
        // Grupo (P-65, 29/11/2026, Rodrigo): UM campo só — o subgrupo de RET - Grupos de Retiradas › INVESTIMENTO em que o bem fica (Máquinas, Informática,
        // Vitrines / Balcões…, os grupos do Anexo A do Formulário de Cadastro de Patrimônio), guardado por id em grupoRetId / subgrupoRetId como desde 19/11/2026
        // (é por ele que o patrimônio aparece no subgrupo na escolha do Objeto do contrato). Só subgrupos ativos e com "Usa no patrimônio", mais o que o bem já
        // tem. O grupo filtra o Tipo; escolher o tipo traz o grupo dele. Opcional; bem antigo sem grupo continua sem grupo.
        const INV = 'ret-g0';
        const grupoDoBem = v.grupoRetId ? v.grupoRetId + '|' + (v.subgrupoRetId || '') : (SV.grupoDoTipo(v.tipoId) ? INV + '|' + SV.grupoDoTipo(v.tipoId) : '');
        const opcGrupo = SV.gruposDoBem((grupoDoBem.split('|')[1]) || '').map((g) => [INV + '|' + g.id, g.nome + (g.ativo === false || g.usaPatrimonio === false ? ' (inativo)' : '')]);
        if (grupoDoBem && !opcGrupo.some(([k]) => k === grupoDoBem)) opcGrupo.push([grupoDoBem, grupoDoBem === INV + '|' ? 'Investimento (sem subgrupo)' : 'Grupo removido']);
        const grupoRet = seletor(opcGrupo, grupoDoBem, opcGrupo.length ? 'Selecione' : 'Cadastre em RET - Grupos de Retiradas › Investimento');
        const nome = texto(v.nome, { maxLength: 120, placeholder: 'Ex.: Notebook, Forno industrial, Geladeira' });
        const nomeTec = texto(v.nomeTecnico, { maxLength: 200, placeholder: 'Ex.: Notebook Dell Latitude 5440' });
        const marca = texto(v.marca); const modelo = texto(v.modelo); const serie = livre(texto(v.numeroSerie, { maxLength: 80 }));
        const numero = livre(texto(v.numeroPatrimonio, { maxLength: 40 }));
        // Tipo (RET - Tipos de Patrimônio, só os do grupo escolhido); o bem guarda só o id do tipo.
        const subgrupoEscolhido = () => (grupoRet.value.startsWith(INV + '|') ? grupoRet.value.split('|')[1] : '');
        const tipoItem = seletor([], '');
        function pintarTipos() {
          const antes = tipoItem.value || (tipoItem.dataset.pintado ? '' : v.tipoId || '');
          const g = subgrupoEscolhido();
          const manter = antes && (!g || SV.grupoDoTipo(antes) === g) ? antes : '';
          const opc = SV.tiposDoBem(manter, g).map((x) => [x.id, x.nome + (x.ativo === false ? ' (inativo)' : '')]);
          tipoItem.replaceChildren(new Option(opc.length ? 'Selecione' : g ? 'Nenhum tipo neste grupo' : 'Cadastre em RET - Tipos de Patrimônio', ''), ...opc.map(([id, n]) => new Option(n, id)));
          tipoItem.value = manter; tipoItem.dataset.pintado = '1';
        }
        pintarTipos();
        grupoRet.addEventListener('change', pintarTipos);
        tipoItem.addEventListener('change', () => { const g = SV.grupoDoTipo(tipoItem.value); if (g && subgrupoEscolhido() !== g && [...grupoRet.options].some((o) => o.value === INV + '|' + g)) { grupoRet.value = INV + '|' + g; pintarTipos(); } });
        // Nome da máquina (P-64 E2): o nome configurado no computador, o mesmo do histórico de vendas; também se edita no subgrupo de VND - Grupos de Vendas.
        const nomeMaq = livre(texto(v.nomeMaquina, { maxLength: 60, placeholder: 'Ex.: TNP-PC-CXPDV-1' }));
        // Obrigatório só quando o grupo é Informática (P-66): o asterisco acompanha o grupo (e o tipo, que traz o grupo dele).
        const campoMaq = campo('Nome da máquina', nomeMaq);
        const pintarObrigMaq = () => { const obrig = subgrupoEscolhido() === PD.SUBGRUPO_INFORMATICA; const rot = campoMaq.querySelector(':scope > .compras-rotulo'); const nome = obrig ? 'Nome da máquina *' : 'Nome da máquina'; if (rot) rot.textContent = nome; nomeMaq.setAttribute('aria-label', nome); };
        pintarObrigMaq(); grupoRet.addEventListener('change', pintarObrigMaq); tipoItem.addEventListener('change', pintarObrigMaq);
        const gerar = bolinha('Gerar o próximo número de patrimônio', '<path d="M20 12a8 8 0 1 1-2.3-5.7M20 4v5h-5"/>', () => { numero.value = PD.proximoNumero(S.patrimonio.dados.bens.filter((x) => !b || x.id !== b.id)); });
        const valor = dinheiroInput(v.valor);
        const descricao = area(v.descricao, 3);
        const tipoBem = seletor(PD.TIPOS_BEM, v.tipoBem || '', 'Selecione'); const natureza = seletor(PD.NATUREZAS, v.natureza || 'tangivel');
        let situacaoP = v.situacaoPatrimonial || (v.ativo === false ? 'inativo' : 'ativo');
        const opSit = PD.SITUACOES.filter(([k]) => k !== 'baixado' || situacaoP === 'baixado');
        const chipsSit = U.chips(opSit, situacaoP, (x) => { situacaoP = x; });
        let conserv = v.conservacao || '';
        const chipsCons = U.chips([['', 'Não informado'], ...PD.CONSERVACAO], conserv, (x) => { conserv = x; });
        const dataCad = dt(v.dataCadastro || (novo ? hoje : ''));
        const opcUnidade = [...PD.UNIDADES_MEDIDA];
        if (v.unidade && !opcUnidade.some(([k]) => k === v.unidade)) opcUnidade.push([v.unidade, v.unidade + ' (cadastro anterior)']);
        const unidade = seletor(opcUnidade, v.unidade || '', 'Unidade'); const quantidade = entrada('number', v.quantidade != null ? v.quantidade : '', { min: 1, step: 1, inputMode: 'numeric', placeholder: 'Ex.: 1' });
        const conjunto = U.quadroSituacao('Individual ou conjunto', Boolean(v.conjunto), { textos: ['Conjunto', 'Individual'], dica: 'Conjunto: um cadastro que representa várias unidades iguais.' });
        const audio = window.CicluzAudioNota.criar({ rotulo: '', classe: 'compras-largo', aoSalvar: 'o bem' }); audio.definir(v.audio || null);
        const rotSit = el('div', 'compras-campo compras-largo'); rotSit.append(el('span', 'compras-rotulo', 'Situação patrimonial *'), chipsSit);
        const rotCons = el('div', 'compras-campo compras-largo'); rotCons.append(el('span', 'compras-rotulo', 'Estado de conservação *'), chipsCons);
        const sitNota = el('p', 'profiles-note compras-largo', 'Situação não é exclusão: o cadastro e o histórico continuam. Para dar baixa, use o botão Baixar da lista ou da ficha.');
        // Produção (só MAC, MOB e as categorias antigas equivalentes): ciclos de produção e utensílios usados.
        const usoProd = U.quadroSituacao('Este equipamento ou mobiliário é utilizado na produção?', v.usadoNaProducao != null ? Boolean(v.usadoNaProducao) : Boolean(v.capacidade || (v.ciclos || []).length), { textos: ['Sim', 'Não'], aoMudar: () => pintarProducao() });
        const usaUt = U.quadroSituacao('Este equipamento utiliza algum utensílio?', Boolean((v.utensiliosIds || []).length), { textos: ['Sim', 'Não'], aoMudar: () => pintarProducao() });
        let utensilios = [...(v.utensiliosIds || [])];
        const bensTodos = () => S.patrimonio.dados.bens;
        const rotuloBem = (x) => x.nome + (x.numeroPatrimonio ? ' · ' + x.numeroPatrimonio : '');
        const disponiveisUt = () => bensTodos().filter((x) => PD.CATEGORIAS_UTENSILIO.includes(x.categoria) && (!b || x.id !== b.id) && !utensilios.includes(x.id) && x.situacaoPatrimonial !== 'baixado' && x.ativo !== false).sort((a, c) => a.nome.localeCompare(c.nome, 'pt-BR'));
        const selUt = el('select'); selUt.setAttribute('aria-label', 'Selecionar utensílios utilizados'); const listaUt = el('div', 'patrimonio-vinculados'); const msgUt = el('p', 'profiles-error');
        function desenharUt() {
          const d = disponiveisUt();
          selUt.replaceChildren(new Option(d.length ? 'Selecione o utensílio' : 'Nenhum utensílio disponível', ''), ...d.map((x) => new Option(rotuloBem(x), x.id)));
          listaUt.replaceChildren(...utensilios.map((id) => { const x = bensTodos().find((y) => y.id === id); const lin = el('div', 'patrimonio-vinculo'); lin.append(el('span', null, x ? rotuloBem(x) : 'Utensílio não encontrado'), bolinha('Remover utensílio ' + (x ? x.nome : ''), ICO.lixo, () => { utensilios = utensilios.filter((y) => y !== id); desenharUt(); })); return lin; }));
        }
        const addUt = botao('Adicionar utensílio', () => { msgUt.textContent = ''; const id = selUt.value; if (!id || utensilios.includes(id)) return; utensilios.push(id); desenharUt(); }, 'btn secondary');
        const novoUt = botao('+ Cadastrar Utensílio', () => abrirFormulario(null, { categoria: 'UTS', aoSalvar: (id) => { if (!utensilios.includes(id)) utensilios.push(id); desenharUt(); } }), 'btn secondary');
        const barraUt = el('div', 'compras-form-rodape'); barraUt.append(selUt, addUt);
        const boxUt = el('div', 'compras-largo patrimonio-condicional'); boxUt.append(el('span', 'compras-rotulo', 'Selecionar utensílios utilizados'), barraUt, listaUt, msgUt, novoUt,
          el('small', 'profiles-note', 'A lista vem de UTS - Utensílios e Ferramentas. O utensílio cadastrado aqui fica salvo na hora, completo, com a categoria UTS; o equipamento só é salvo ao final.'));
        /* Ciclos de produção (Produção Inteligente, P-71 F1, 01/12/2026): vários por equipamento, cada um num quadro "Ciclo N" com
         * Excluir / Adicionar embaixo (U.acoesDaLista). Ex.: masseira 3 a 40 kg; forno turbo até 8 assadeiras 60x70; divisora 30 pedaços
         * de 20 a 100 g; modeladora contínua (quanto produz em X minutos). O bem antigo, com uma capacidade, abre com ela como o Ciclo 1. */
        const decimal = (x, ph) => entrada('text', x != null ? String(x).replace('.', ',') : '', { inputMode: 'decimal', placeholder: ph });
        const utensiliosAtivos = () => bensTodos().filter((x) => PD.CATEGORIAS_UTENSILIO.includes(x.categoria) && x.ativo !== false && x.situacaoPatrimonial !== 'baixado' && (!b || x.id !== b.id)).sort((a, c) => a.nome.localeCompare(c.nome, 'pt-BR'));
        const nomeDoBem = (id) => { const x = bensTodos().find((y) => y.id === id); return x ? x.nome : ''; };
        const ciclos = []; const listaCiclos = el('div', 'compras-etapa compras-largo');
        const numerarCiclos = () => ciclos.forEach((x, i) => x.numerar(i + 1));
        const acoesCiclo = U.acoesDaLista({ adicionar: 'Adicionar ciclo', excluir: 'Excluir ciclo', aoAdicionar: () => { const x = novoCiclo(); x.no.scrollIntoView({ block: 'nearest' }); x.foco(); } });
        function quadroCiclo(c0) {
          const c = c0 || {};
          const q = el('fieldset', 'compras-fieldset'); const titulo = el('legend');
          const tipo = seletor(PD.TIPOS_CICLO, c.tipo || 'discreto');
          const unid = seletor(PD.UNIDADES_CICLO, c.unidade || '', 'Escolha');
          const opcUt = utensiliosAtivos().map((x) => [x.id, rotuloBem(x)]);
          if (c.utensilioId && !opcUt.some(([k]) => k === c.utensilioId)) opcUt.push([c.utensilioId, (nomeDoBem(c.utensilioId) || 'Utensílio') + ' (inativo ou baixado)']);
          const ut = seletor(opcUt, c.utensilioId || '', opcUt.length ? 'Escolha o utensílio' : 'Nenhum utensílio cadastrado (UTS)');
          const minimo = decimal(c.minimo, 'Ex.: 3'); const maximo = decimal(c.maximo, 'Ex.: 40');
          const tempo = decimal(c.tempoMin, 'minutos'); const tempoPor = seletor(PD.TEMPO_POR, c.tempoPor || 'ciclo');
          const pesoDe = decimal(c.pesoPecaMinG, 'g'); const pesoAte = decimal(c.pesoPecaMaxG, 'g');
          const cUt = campo('Utensílio *', ut); const cMax = campo('Máximo por ciclo *', maximo); const cTempo = campo('Tempo (minutos)', tempo); const cPor = campo('O tempo vale', tempoPor);
          const cPesoDe = campo('Peso do pedaço: de (g)', pesoDe); const cPesoAte = campo('Peso do pedaço: até (g)', pesoAte);
          const resumo = el('p', 'profiles-note compras-largo'); resumo.setAttribute('aria-live', 'polite');
          const valor = () => ({ id: c.id && c.id !== 'capacidade' ? c.id : S.novoId('ciclo'), tipo: tipo.value, unidade: unid.value, utensilioId: unid.value === 'UTS' ? ut.value : '', minimo: num(minimo), maximo: num(maximo), tempoMin: num(tempo),
            tempoPor: tipo.value === 'continuo' ? 'ciclo' : tempoPor.value, pesoPecaMinG: unid.value === 'UN' ? num(pesoDe) : null, pesoPecaMaxG: unid.value === 'UN' ? num(pesoAte) : null });
          const rotulo = (cx, t) => { cx.querySelector('.compras-rotulo').textContent = t; cx.lastElementChild.setAttribute('aria-label', t); };
          function pintar() {
            const continuo = tipo.value === 'continuo';
            mostrar(cUt, unid.value === 'UTS'); mostrar(cPor, !continuo); mostrar(cPesoDe, unid.value === 'UN'); mostrar(cPesoAte, unid.value === 'UN');
            rotulo(cMax, continuo ? 'Quanto produz no tempo *' : 'Máximo por ciclo *'); rotulo(cTempo, continuo ? 'Em quantos minutos *' : 'Tempo (minutos)');
            resumo.textContent = PD.textoCiclo(PD.normalizarCiclo(valor()), nomeDoBem);
          }
          [tipo, unid, ut, minimo, maximo, tempo, tempoPor, pesoDe, pesoAte].forEach((x) => { x.addEventListener('input', pintar); x.addEventListener('change', pintar); });
          q.append(titulo, campo('Tipo do ciclo *', tipo), campo('Unidade *', unid), cUt, campo('Mínimo por ciclo', minimo), cMax, cTempo, cPor, cPesoDe, cPesoAte, resumo);
          pintar();
          return { no: q, numerar: (n) => { titulo.textContent = 'Ciclo ' + n; }, valor, foco: () => tipo.focus() };
        }
        function novoCiclo(c) {
          const x = quadroCiclo(c); ciclos.push(x);
          listaCiclos.append(x.no, acoesCiclo.item({ aoExcluir: () => { ciclos.splice(ciclos.indexOf(x), 1); x.no.remove(); numerarCiclos(); } }));
          numerarCiclos(); acoesCiclo.pintar(); return x;
        }
        PD.ciclosDoBem(v).forEach((c) => novoCiclo(c));
        const notaCiclos = U.nota('Ciclo: quanto o equipamento faz de uma vez (masseira 3 a 40 kg; forno 8 assadeiras) ou, no contínuo, quanto produz em X minutos (modeladora). Pode ter mais de um ciclo; a Produção usa o ciclo em peso ou unidade para repetir o processo quando a carga passa do máximo.');
        /* PT.01 (Ficha do Produto, passo 2): quais processos o equipamento faz ("como fica pronto": assa, frita, cozinha...). Os tipos
         * de processo moram no servidor (cadastro na tela nova /novo/tipos-processo); antes de o Patrimônio ir para o servidor, só avisa. */
        const PA = window.CicluzPatrimonioApi;
        let processos = [...(v.processoIds || [])];
        const boxProc = el('div', 'compras-largo');
        boxProc.append(el('span', 'compras-rotulo', 'Quais processos este equipamento faz?'));
        const linkTipos = el('a', 'btn secondary', 'Cadastrar tipos de processo');
        linkTipos.href = '/novo/tipos-processo?volta=' + encodeURIComponent(location.pathname + location.search + location.hash);
        const tiposProc = PA && S.patrimonio.noServidor ? PA.tiposProcesso().filter((t) => t.ativo || processos.includes(t.id)) : [];
        if (!S.patrimonio.noServidor) boxProc.append(el('p', 'profiles-note', 'Disponível depois que o Patrimônio estiver no servidor.'));
        else if (!tiposProc.length) boxProc.append(el('p', 'profiles-note', 'Nenhum tipo de processo cadastrado ainda (assa, frita, cozinha…).'), linkTipos);
        else {
          boxProc.append(U.cartoesEscolha({
            rotulo: 'Processos que este equipamento faz',
            opcoes: tiposProc.map((t) => ({ id: t.id, titulo: t.nome, detalhe: t.ativo ? '' : 'Inativo', icone: 'cadastro', marcado: processos.includes(t.id) })),
            aoMudar: (ids) => { processos = ids; },
          }), linkTipos);
        }
        const boxProd = el('div', 'patrimonio-condicional compras-largo'); boxProd.append(boxProc, el('span', 'compras-rotulo compras-largo', 'Ciclos de produção'), listaCiclos, acoesCiclo.vazio, notaCiclos, usaUt, boxUt);
        const secProducao = secao('Produção', usoProd, boxProd);
        function pintarProducao() {
          const ehProd = PD.CATEGORIAS_PRODUCAO.includes(categoria.value);
          mostrar(secProducao, ehProd); mostrar(boxProd, ehProd && usoProd.ativo); mostrar(boxUt, usaUt.ativo);
        }
        // Dados técnicos (bloco 2): "Informar dados técnicos?" é a chave do bloco e continua gravada como informarEspecificacao.
        const tec0 = v.tecnicas || {};
        const temDadosEspec = Boolean(['fabricante', 'frequencia', 'especificacoes', 'observacoes', 'voltagem'].some((k) => tec0[k]) || (v.energia && v.energia !== 'nenhuma') || v.fichaTecnica || v.medidas);
        const espec = U.quadroSituacao('Informar dados técnicos?', v.informarEspecificacao != null ? Boolean(v.informarEspecificacao) : temDadosEspec, { textos: ['Sim', 'Não'], aoMudar: () => pintarBlocos() });
        espec.title = DICA_BLOCO;
        // Número do patrimônio = a plaqueta do documento (único entre os bens; obrigatório no bloco 1).
        const campoNumero = (() => { const l = el('label', 'compras-campo'); const ln = el('div', 'patrimonio-linha-campo'); numero.setAttribute('aria-label', 'Número do patrimônio (plaqueta)'); ln.append(numero, gerar); l.append(el('span', 'compras-rotulo', 'Número do patrimônio (plaqueta) *'), ln, el('small', 'profiles-note', 'Único entre os bens; digite o da plaqueta ou gere o próximo.')); return l; })();
        // Tipo de bem sugerido pela categoria, enquanto a pessoa não escolher.
        let tipoTocado = Boolean(v.tipoBem);
        tipoBem.addEventListener('change', () => { tipoTocado = true; });
        categoria.addEventListener('change', () => { if (!tipoTocado) tipoBem.value = ['imovel', 'instalacao', 'CIS'].includes(categoria.value) ? 'imovel' : categoria.value ? 'movel' : ''; pintarTecnicas(); pintarProducao(); });

        /* ---------- Etapa 2 ---------- */
        let imagens = (v.imagens || []).map((i) => ({ ...i })); let documentos = (v.documentos || []).map((d) => ({ ...d }));
        const msgArq = el('p', 'profiles-error compras-largo'); msgArq.setAttribute('role', 'alert');
        const galeria = el('div', 'patrimonio-galeria'); const contaImg = el('p', 'profiles-note'); const listaDocs = el('div', 'patrimonio-docs');
        const entradaArquivo = (tiposAceitos, multiplo, camera) => { const f = entrada('file'); f.accept = tiposAceitos; f.multiple = multiplo; f.hidden = true; if (camera) f.setAttribute('capture', 'environment'); return f; };
        const fotoIn = entradaArquivo(PD.TIPOS_ARQUIVO_IMAGEM.join(','), true, false); const cameraIn = entradaArquivo('image/*', false, true); const docIn = entradaArquivo(PD.TIPOS_ARQUIVO_DOCUMENTO.join(','), true, false);
        const trocaIn = entradaArquivo(PD.TIPOS_ARQUIVO_IMAGEM.join(','), false, false);
        async function guardarArquivo(arq, limite) {
          if (!arquivos()) return { erro: 'O armazenamento de arquivos deste aparelho não está disponível.' };
          const ruim = await arquivos().inspect(arq); if (ruim) return { erro: ruim };
          const id = S.novoId('arq');
          try { await arquivos().put(id, arq); } catch (e) { return { erro: 'Não foi possível guardar ' + arq.name + ' neste navegador.' }; }
          return { meta: { id, name: arq.name, type: arq.type, size: arq.size } };
        }
        async function receberImagens(lista) {
          msgArq.textContent = '';
          for (const arq of lista) {
            if (!PD.TIPOS_ARQUIVO_IMAGEM.includes(arq.type)) { msgArq.textContent = arq.name + ': use JPEG, PNG ou WebP.'; continue; }
            if (imagens.length >= PD.LIMITES.imagens) { msgArq.textContent = 'No máximo ' + PD.LIMITES.imagens + ' imagens por patrimônio.'; break; }
            const r = await guardarArquivo(arq); if (r.erro) { msgArq.textContent = r.erro; continue; }
            imagens.push({ ...r.meta, tipo: '', principal: !imagens.length });
          }
          desenharImagens();
        }
        fotoIn.onchange = () => { const l = [...fotoIn.files]; fotoIn.value = ''; receberImagens(l); };
        cameraIn.onchange = () => { const l = [...cameraIn.files]; cameraIn.value = ''; receberImagens(l); };
        let trocando = null;
        trocaIn.onchange = async () => {
          const arq = trocaIn.files[0]; trocaIn.value = ''; if (!arq || !trocando) return;
          if (!PD.TIPOS_ARQUIVO_IMAGEM.includes(arq.type)) { msgArq.textContent = arq.name + ': use JPEG, PNG ou WebP.'; return; }
          const r = await guardarArquivo(arq); if (r.erro) { msgArq.textContent = r.erro; return; }
          const k = imagens.indexOf(trocando); if (k >= 0) imagens[k] = { ...r.meta, tipo: trocando.tipo, principal: trocando.principal };
          desenharImagens();
        };
        function desenharImagens() {
          contaImg.textContent = imagens.length ? imagens.length + (imagens.length === 1 ? ' imagem anexada.' : ' imagens anexadas.') : 'Nenhuma imagem anexada.';
          galeria.replaceChildren(...imagens.map((im, k) => {
            const card = el('div', 'patrimonio-foto' + (im.principal ? ' principal' : ''));
            const mini = el('button', 'patrimonio-miniatura'); mini.type = 'button'; mini.title = 'Ampliar'; mini.setAttribute('aria-label', 'Ampliar imagem ' + (k + 1));
            const img = el('img'); img.alt = im.name || 'Imagem do patrimônio'; mini.append(img); urlDe(im.id).then((u) => { if (u) img.src = u; else mini.classList.add('sem-arquivo'); });
            mini.onclick = () => verArquivo('Imagem — ' + (nome.value.trim() || 'patrimônio'), im);
            const tipo = seletor(PD.TIPOS_IMAGEM, im.tipo || '', 'Tipo (opcional)'); tipo.setAttribute('aria-label', 'Tipo da imagem ' + (k + 1)); tipo.onchange = () => { im.tipo = tipo.value; };
            const acoes = el('div', 'patrimonio-acoes');
            acoes.append(bolinha(im.principal ? 'Imagem principal' : 'Definir como principal', ICO.estrela, () => { imagens.forEach((x) => { x.principal = x === im; }); desenharImagens(); }),
              bolinha('Substituir imagem', ICO.trocar, () => { trocando = im; trocaIn.click(); }), bolinha('Remover imagem', ICO.lixo, () => { imagens.splice(k, 1); if (imagens.length && !imagens.some((x) => x.principal)) imagens[0].principal = true; desenharImagens(); }));
            card.append(mini, el('small', im.principal ? 'rotulo-principal' : '', im.principal ? 'Principal' : (im.name || '')), tipo, acoes);
            return card;
          }));
          galeria.append(...(imagens.length ? [] : [el('p', 'profiles-note', 'Sem imagem, a lista mostra o ícone da categoria.')]));
        }
        const escanearDoc = botao('Escanear Documento', () => window.CicluzScanner.abrir({
          titulo: 'Escanear documento', nomeBase: 'Documento digitalizado', ...{ cores },
          aoConcluir: async (arq) => {
            if (documentos.length >= PD.LIMITES.documentos) return 'No máximo ' + PD.LIMITES.documentos + ' documentos por patrimônio.';
            const r = await guardarArquivo(arq); if (r.erro) return r.erro;
            documentos.push({ ...r.meta, tipo: '', data: '', descricao: '' }); desenharDocs(); pintarSelectsDoc(); return undefined;
          },
        }), 'btn secondary');
        const docsBotao = botao('Anexar documento', () => docIn.click(), 'btn secondary'); const fotoBotao = botao('Adicionar imagens', () => fotoIn.click(), 'btn secondary'); const camBotao = botao('Tirar foto', () => cameraIn.click(), 'btn secondary');
        docIn.onchange = async () => {
          const l = [...docIn.files]; docIn.value = ''; msgArq.textContent = '';
          for (const arq of l) {
            if (documentos.length >= PD.LIMITES.documentos) { msgArq.textContent = 'No máximo ' + PD.LIMITES.documentos + ' documentos por patrimônio.'; break; }
            const r = await guardarArquivo(arq); if (r.erro) { msgArq.textContent = r.erro; continue; }
            documentos.push({ ...r.meta, tipo: '', data: '', descricao: '' });
          }
          desenharDocs(); pintarSelectsDoc();
        };
        function desenharDocs() {
          listaDocs.replaceChildren(...documentos.map((d, k) => {
            const lin = el('div', 'patrimonio-doc');
            const tipo = seletor(PD.TIPOS_DOCUMENTO, d.tipo || '', 'Tipo do documento'); tipo.setAttribute('aria-label', 'Tipo do documento ' + (k + 1)); tipo.onchange = () => { d.tipo = tipo.value; pintarSelectsDoc(); };
            const data = dt(d.data || ''); data.setAttribute('aria-label', 'Data do documento ' + (k + 1)); const aplicarData = () => { d.data = data.value; }; data.addEventListener('input', aplicarData); data.addEventListener('change', aplicarData);
            const desc = texto(d.descricao, { maxLength: 200, placeholder: 'Descrição (opcional)' }); desc.setAttribute('aria-label', 'Descrição do documento ' + (k + 1)); desc.oninput = () => { d.descricao = desc.value; };
            const nomeArq = el('b', null, d.name || 'documento'); const acoes = el('div', 'patrimonio-acoes');
            acoes.append(bolinha('Visualizar documento ' + (k + 1), ICO.ver, () => verArquivo('Documento — ' + (d.name || ''), d)), bolinha('Baixar documento ' + (k + 1), ICO.baixar, () => baixarArquivo(d)),
              bolinha('Remover documento ' + (k + 1), ICO.lixo, () => { documentos.splice(k, 1); desenharDocs(); pintarSelectsDoc(); }));
            lin.append(nomeArq, tipo, campo('Data do documento', data), desc, acoes);
            return lin;
          }));
          if (!documentos.length) listaDocs.append(el('p', 'profiles-note', 'Nenhum documento anexado. Nota fiscal, garantia, manual, laudos e contratos podem ser anexados aqui (PDF, JPEG, PNG ou WebP, até 10 MB).'));
        }
        // Fotos (bloco 1) e Documentos (bloco 4, Aquisição: nota fiscal, garantia, manual…).
        const barraFotos = el('div', 'compras-form-rodape compras-largo patrimonio-barra'); barraFotos.append(fotoBotao, camBotao);
        const secFotos = secao('Fotos', barraFotos, contaImg, galeria, fotoIn, cameraIn, trocaIn, el('small', 'profiles-note', 'Frente, verso, laterais, etiqueta do fabricante e plaqueta. JPEG, PNG ou WebP, até 10 MB. A principal aparece na lista e na ficha. Os arquivos ficam neste aparelho.'), msgArq);
        const barraDocs = el('div', 'compras-form-rodape compras-largo patrimonio-barra-docs'); barraDocs.append(docsBotao); if (window.CicluzScanner) barraDocs.append(escanearDoc);
        const secDocs = secao('Documentos', barraDocs, listaDocs, docIn);

        /* ---------- Etapa 3 ---------- */
        const sessaoEmpresa = window.CicluzSessao && window.CicluzSessao.perfil && window.CicluzSessao.perfil.empresa ? window.CicluzSessao.perfil.empresa.nome : '';
        // Empresa (19/11/2026): a empresa do contexto atual; o CNPJ vem do cadastro de empresas que já existe (mesma empresa, pelo nome), se houver.
        const cnpjDoCadastro = (() => {
          try { const P = window.CicluzPeople; const lista = P && P.get ? P.get().companies : []; const n = U.dobrar(sessaoEmpresa); const c = n ? (lista || []).find((x) => U.dobrar(x.name) === n) : null; return c && c.cnpj ? R().cnpjMask(c.cnpj) : ''; } catch (e) { return ''; }
        })();
        const empresa = texto(loc.empresa ? loc.empresa : sessaoEmpresa, { maxLength: 160 });
        const cnpj = entrada('text', loc.cnpj || cnpjDoCadastro, { inputMode: 'numeric', placeholder: '00.000.000/0000-00', maxLength: 18 }); cnpj.addEventListener('input', () => { cnpj.value = R().cnpjMask(cnpj.value); });
        const unidadeLoc = texto(loc.unidade); const estab = texto(loc.estabelecimento); const departamento = texto(loc.departamento); const ambiente = texto(loc.ambiente); const sala = texto(loc.sala, { maxLength: 60 }); const andar = texto(loc.andar, { maxLength: 40 });
        const localizacaoDet = livre(texto(loc.detalhe, { maxLength: 200, placeholder: 'Ex.: ao lado do balcão de atendimento' }));
        const local = seletor(S.locais().map((l) => [l.id, l.caminho]), v.localId || '', 'Selecione o local');
        const gente = window.CicluzPeople && window.CicluzPeople.selectable ? window.CicluzPeople.selectable() : [];
        const respNome = texto(resp.nome, { placeholder: 'Se não for colaborador, digite o nome' }); const respCargo = texto(resp.cargo, { maxLength: 80 }); const respDep = texto(resp.departamento);
        const respData = dt(resp.dataAtribuicao || ''); const respTipo = seletor(PD.TIPOS_RESPONSABILIDADE, resp.tipo || '', 'Tipo de responsabilidade');
        /* Responsáveis (19/11/2026): os colaboradores ATIVOS vinculados ao local escolhido (áreas e setores do cadastro de pessoas; o vínculo
           vale para o local e para o que está dentro dele). Pode haver vários; nenhum é escolhido ao acaso e sem vínculo a tela avisa.
           Um colaborador de fora do local só entra se a pessoa o adicionar. O texto "Responsável atual" só é digitado quando não há colaborador. */
        const sel0 = Array.isArray(v.responsaveis) && v.responsaveis.length ? v.responsaveis : (resp.colaboradorId ? [{ colaboradorId: resp.colaboradorId, nome: resp.nome || '', cargo: resp.cargo || '' }] : []);
        const respSel = new Map(sel0.map((r) => [r.colaboradorId, { ...r }])); let respTocado = sel0.length > 0;
        const vinculadosAoLocal = (localId) => {
          try {
            const P = window.CicluzPeople; const O = window.CicluzOrg; if (!P || !P.get || !localId) return [];
            const unidades = new Set([localId]); const pilha = [localId];
            while (pilha.length) { const x = pilha.pop(); ((O && O.childrenOf && O.childrenOf(x)) || []).forEach((c) => { if (!unidades.has(c.id)) { unidades.add(c.id); pilha.push(c.id); } }); }
            return P.get().people.filter((p) => p.status === 'ATIVO' && (p.orgUnitIds || []).some((id) => unidades.has(id))).map((p) => ({ id: p.id, name: p.name, jobName: p.jobName || '' })).sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));
          } catch (e) { return []; }
        };
        const boxResp = el('div', 'compras-campo compras-largo patrimonio-responsaveis'); const listaResp = el('div', 'patrimonio-resp-lista'); const msgResp = el('p', 'profiles-note'); msgResp.setAttribute('role', 'status');
        const outroColab = seletor(gente.map((p) => [p.id, p.name + (p.active ? '' : ' (inativo)')]), '', gente.length ? 'Adicionar outro colaborador' : 'Nenhum colaborador cadastrado'); outroColab.setAttribute('aria-label', 'Adicionar outro colaborador');
        function sincronizarResp() {
          const todos = [...respSel.values()];
          if (todos.length) { respNome.value = todos.map((x) => x.nome).join(', '); respNome.readOnly = true; if (!respCargo.value && todos[0].cargo) respCargo.value = todos[0].cargo; } else respNome.readOnly = false;
        }
        function pintarResp() {
          const ligados = vinculadosAoLocal(local.value); const ids = new Set(ligados.map((p) => p.id));
          if (!respTocado && ligados.length) ligados.forEach((p) => respSel.set(p.id, { colaboradorId: p.id, nome: p.name, cargo: p.jobName }));
          const linhas = [...ligados.map((p) => ({ ...p, fora: false })), ...[...respSel.values()].filter((r) => !ids.has(r.colaboradorId)).map((r) => ({ id: r.colaboradorId, name: r.nome, jobName: r.cargo, fora: true }))];
          listaResp.replaceChildren(...linhas.map((p) => {
            const l = el('label', 'compras-interruptor'); const c = entrada('checkbox'); c.checked = respSel.has(p.id); c.setAttribute('aria-label', 'Responsável: ' + p.name);
            c.onchange = () => { respTocado = true; if (c.checked) respSel.set(p.id, { colaboradorId: p.id, nome: p.name, cargo: p.jobName || '' }); else respSel.delete(p.id); pintarResp(); };
            l.append(c, el('span', null, p.name + (p.jobName ? ' — ' + p.jobName : '') + (p.fora ? ' (fora deste local)' : ''))); return l;
          }));
          msgResp.textContent = !local.value ? 'Escolha o local para ver os colaboradores vinculados a ele.'
            : ligados.length ? ligados.length + (ligados.length === 1 ? ' colaborador vinculado a este local.' : ' colaboradores vinculados a este local.')
              : 'Nenhum colaborador está vinculado a este local. Vincule em Gestão de Pessoas (áreas e setores do colaborador) ou adicione um colaborador abaixo.';
          sincronizarResp();
        }
        local.addEventListener('change', () => { if (!respTocado) respSel.clear(); pintarResp(); });
        outroColab.addEventListener('change', () => { const p = gente.find((x) => x.id === outroColab.value); if (p) { respTocado = true; respSel.set(p.id, { colaboradorId: p.id, nome: p.name, cargo: p.jobName || '' }); } outroColab.value = ''; pintarResp(); });
        boxResp.append(el('span', 'compras-rotulo', 'Responsáveis pelo patrimônio (colaboradores do local)'), listaResp, msgResp, outroColab);
        let movs = (v.movimentacoes || []).map((m) => ({ ...m })); const movsNovos = new Set();
        const tabMovs = el('div', 'patrimonio-tabela-box');
        function resumoLocal() { return [empresa.value.trim(), unidadeLoc.value.trim(), local.value ? S.nomeLocal(local.value) : '', ambiente.value.trim(), sala.value.trim()].filter(Boolean).join(' · '); }
        function desenharMovs() {
          tabMovs.replaceChildren();
          if (!movs.length) { tabMovs.append(el('p', 'profiles-note', 'Nenhuma movimentação registrada. Transferências, empréstimos e envios para manutenção aparecem aqui, em ordem, e a localização anterior nunca é apagada.')); return; }
          const t = el('table', 'compras-tabela'); const th = el('thead'); const trh = el('tr');
          ['Data', 'Tipo', 'Origem', 'Destino', 'Responsável', 'Motivo', ''].forEach((h) => { const c = el('th', null, h); c.scope = 'col'; trh.append(c); }); th.append(trh);
          const tb = el('tbody');
          movs.forEach((m) => { const tr = el('tr'); [dataBR(m.data), nomeDe(PD.TIPOS_MOVIMENTACAO, m.tipo), m.origem, m.destino, m.responsavel, m.motivo].forEach((x) => tr.append(el('td', null, x || '—')));
            const ac = el('td', 'patrimonio-acoes'); if (movsNovos.has(m)) ac.append(bolinha('Remover movimentação (ainda não salva)', ICO.lixo, () => { movs.splice(movs.indexOf(m), 1); movsNovos.delete(m); desenharMovs(); })); tr.append(ac); tb.append(tr); });
          t.append(th, tb); tabMovs.append(t);
        }
        function janelaMov() {
          U.dialogo({
            titulo: 'Registrar movimentação', ...cores, rotuloSalvar: 'Registrar',
            montar: (f2) => {
              const tipo = seletor(PD.TIPOS_MOVIMENTACAO, '', 'Selecione'); const data = entrada('date', hoje); const origem = livre(texto(resumoLocal())); const destino = livre(texto('', { placeholder: 'Para onde vai' }));
              const re = texto(respNome.value); const motivo = livre(texto('', { maxLength: 200 })); const obs = area('', 2);
              f2.append(campo('Tipo *', tipo), campo('Data *', data), campo('Origem', origem, 'Preenchida com a localização atual; ela continua guardada.'), campo('Destino', destino), campo('Responsável', re), campo('Motivo', motivo), campo('Observação', obs));
              return { tipo, data, origem, destino, re, motivo, obs };
            },
            salvar: (c) => {
              if (!c.tipo.value) return 'Escolha o tipo da movimentação.'; if (!c.data.checkValidity() || !PD.dataValida(c.data.value)) return 'Informe a data da movimentação (DD/MM/AA).';
              if (c.data.value > hoje) return 'A data da movimentação não pode ser futura.';
              const ultima = movs.length ? movs[movs.length - 1].data : ''; if (ultima && c.data.value < ultima) return 'A movimentação não pode ser anterior à última registrada (' + dataBR(ultima) + ').';
              const m = { id: S.novoId('mov'), tipo: c.tipo.value, data: c.data.value, origem: c.origem.value.trim(), destino: c.destino.value.trim(), responsavel: c.re.value.trim(), motivo: c.motivo.value.trim(), obs: c.obs.value.trim() };
              movs.push(m); movsNovos.add(m); desenharMovs(); return null;
            },
          });
        }
        const barraMov = el('div', 'compras-form-rodape compras-largo patrimonio-barra-mov'); barraMov.append(botao('Registrar movimentação', janelaMov, 'btn secondary'));
        const secoesLocal = [secao('Localização', campo('Empresa proprietária', empresa, 'Preenchida com a empresa atual.'), campo('CNPJ da empresa', cnpj, cnpjDoCadastro || loc.cnpj ? 'Do cadastro de empresas.' : 'CNPJ não encontrado no cadastro de empresas: informe uma vez.'), campo('Unidade ou filial', unidadeLoc), campo('Estabelecimento', estab),
          campo('Local do patrimônio (Área › Setor › Subsetor)', local, S.locais().length ? 'Da árvore de DES - Cadastros Geral Colaboradores.' : 'Cadastre a árvore em Saídas · Despesas → Cadastros Geral Colaboradores.'),
          campo('Departamento', departamento), campo('Ambiente', ambiente), campo('Sala', sala), campo('Andar', andar), campo('Localização detalhada', localizacaoDet)),
        secao('Responsável pelo patrimônio', boxResp, campo('Responsável atual', respNome), campo('Cargo ou função', respCargo), campo('Departamento do responsável', respDep), campo('Data de atribuição', respData), campo('Tipo de responsabilidade', respTipo)),
        secao('Movimentações', barraMov, tabMovs)];

        /* ---------- Etapa 4 ---------- */
        const dm0 = v.dimensoesFisicas || {};
        const nd = (x) => (x == null ? '' : String(x).replace('.', ','));
        const dimAlt = entrada('text', nd(dm0.altura), { inputMode: 'decimal', placeholder: 'Ex.: 1,80' }); const dimLarg = entrada('text', nd(dm0.largura), { inputMode: 'decimal', placeholder: 'Ex.: 0,90' }); const dimProf = entrada('text', nd(dm0.profundidade), { inputMode: 'decimal', placeholder: 'Ex.: 0,75' });
        const dimUn = seletor(PD.UNIDADES_DIMENSAO, dm0.unidade || 'm'); dimUn.setAttribute('aria-label', 'Unidade das dimensões');
        const pesoVal = entrada('text', nd(dm0.peso), { inputMode: 'decimal', placeholder: 'Ex.: 85' }); const pesoUn = seletor(PD.UNIDADES_PESO, dm0.pesoUnidade || 'kg'); pesoUn.setAttribute('aria-label', 'Unidade do peso');
        /** Tipo de material: uma lista de seleção agrupada por família, mais "Outro material" (texto livre, só neste cadastro). Materiais extras de cadastros antigos ficam guardados e aparecem como etiquetas que se podem remover. */
        function seletorMaterial(inicial) {
          const todos = PD.MATERIAIS.flatMap(([, l]) => l); const achar = (m) => todos.find((x) => x.toLowerCase() === String(m).toLowerCase());
          const no = el('div', 'compras-campo patrimonio-materiais'); const sel = el('select'); sel.setAttribute('aria-label', 'Tipo de material');
          sel.append(new Option('Selecione o material', ''));
          PD.MATERIAIS.forEach(([t, itens]) => { const g = el('optgroup'); g.label = t; itens.forEach((m) => g.append(new Option(m, m))); sel.append(g); });
          sel.append(new Option('Outro material', '__outro__'));
          const outro = livre(texto('', { placeholder: 'Nome do material', maxLength: 80 })); outro.setAttribute('aria-label', 'Outro material');
          const principal = inicial[0] || ''; let extras = inicial.slice(1); const etiquetas = el('div', 'compras-chips');
          if (principal) { if (achar(principal)) sel.value = achar(principal); else { sel.value = '__outro__'; outro.value = principal; } }
          const pintar = () => {
            outro.style.display = sel.value === '__outro__' ? '' : 'none';
            etiquetas.replaceChildren(...extras.map((m) => { const b2 = botao(m + ' ×', () => { extras = extras.filter((x) => x !== m); pintar(); }, 'compras-chip ativo'); b2.setAttribute('aria-label', 'Remover material ' + m); return b2; }));
            etiquetas.style.display = extras.length ? '' : 'none';
          };
          sel.addEventListener('change', pintar);
          no.append(el('span', 'compras-rotulo', 'Tipo de material'), sel, outro, etiquetas, el('small', 'profiles-note', 'Escolha o material principal. "Outro material" aceita um texto livre.')); pintar();
          return { no, valor: () => { const p = sel.value === '__outro__' ? outro.value.trim() : sel.value; return [p, ...extras].filter((m, i, a) => m && a.findIndex((x) => x.toLowerCase() === m.toLowerCase()) === i); } };
        }
        const materiais = seletorMaterial(v.materiais || []);
        // Tipo de energia e consumo (só o campo que corresponde ao tipo); sem cálculo de custo, geração ou consumo.
        const g0 = v.consumoGas || (v.energia === 'gas' && v.consumoHora ? { valor: v.consumoHora, unidade: 'kg/h' } : null);
        const energia = seletor([['nenhuma', 'Não utiliza energia'], ...PD.TIPOS_ENERGIA], v.energia || 'nenhuma'); energia.setAttribute('aria-label', 'Tipo de Energia');
        const gasValor = entrada('text', g0 ? nd(g0.valor) : '', { inputMode: 'decimal', placeholder: 'Ex.: 1,5' }); const gasUn = seletor(PD.UNIDADES_GAS, (g0 && g0.unidade) || '', 'Unidade'); gasUn.setAttribute('aria-label', 'Unidade do consumo de gás');
        const potW = entrada('text', nd(v.potenciaW), { inputMode: 'decimal', placeholder: 'Ex.: 2000' });
        // Consumo elétrico em kWh por hora de uso (23/11/2026, Zé: "falta o campo"): é ele que entra no custo de energia da ficha
        // técnica (tempo × consumo × preço do kWh). A potência em W continua só informativa: o sistema não converte W em kWh.
        const kwh = entrada('text', v.energia === 'eletrica' ? nd(v.consumoHora) : '', { inputMode: 'decimal', placeholder: 'Ex.: 1,5' });
        const boxGas = el('div', 'patrimonio-condicional compras-largo'); // Consumo de gás por hora: um campo só, com a unidade junto do valor (sem conversão e sem presumir kg). A unidade a adotar ainda precisa de validação técnica.
        gasValor.setAttribute('aria-label', 'Consumo de gás por hora'); const linhaGas = el('div', 'patrimonio-linha-campo'); linhaGas.append(gasValor, gasUn);
        boxGas.append(campo('Consumo de gás por hora', linhaGas, 'A unidade fica junto do valor; o sistema não converte entre unidades.')); linhaGas.removeAttribute('aria-label');
        const boxEle = el('div', 'patrimonio-condicional compras-largo'); boxEle.append(campo('Potência Elétrica (W)', potW, 'Potência em watts (W). Só informativa: não é o consumo e não gera custo.'), campo('Consumo elétrico por hora (kWh)', kwh, 'Quanto o equipamento gasta em 1 hora de uso. É o que entra no custo de energia da ficha técnica.'));
        const boxSol = el('div', 'patrimonio-condicional compras-largo'); boxSol.append(el('p', 'profiles-note', 'Energia solar selecionada. O sistema não calcula geração nem consumo solar.'));
        function pintarEnergia() { mostrar(boxGas, energia.value === 'gas'); mostrar(boxEle, energia.value === 'eletrica'); mostrar(boxSol, energia.value === 'solar'); }
        energia.addEventListener('change', () => { pintarEnergia(); pintarTecnicas(); });
        const camposTec = {};
        PD.TECNICAS.forEach(([k, rot]) => {
          const longo = ['especificacoes', 'observacoes'].includes(k);
          let i;
          if (k === 'voltagem') { // lista de escolha; o texto que já existia em cadastro antigo continua como opção "(cadastro anterior)"
            const op = PD.VOLTAGENS.map((x) => [x, x]); if (tec.voltagem && !PD.VOLTAGENS.includes(tec.voltagem)) op.push([tec.voltagem, tec.voltagem + ' (cadastro anterior)']);
            i = seletor(op, tec.voltagem || '', 'Selecione a voltagem');
          } else i = longo ? area(tec[k], 2) : texto(tec[k], { maxLength: 120 });
          const c = campo(rot, i); if (longo) c.classList.add('compras-largo'); camposTec[k] = c; camposTec[k].entrada = i;
        });
        // Ano de fabricação (bloco 1) e cor (bloco 3) valem para todo bem, como no documento do P-65: não dependem da categoria.
        const SEMPRE_VISIVEIS = ['anoFabricacao', 'cor'];
        function pintarTecnicas() { const ok = PD.camposTecnicos(categoria.value).filter((k) => !PD.TECNICAS_OCULTAS.includes(k)); PD.TECNICAS.forEach(([k]) => mostrar(camposTec[k], SEMPRE_VISIVEIS.includes(k) || ok.includes(k))); mostrar(camposTec.voltagem, ok.includes('voltagem') || energia.value !== 'nenhuma'); mostrar(prod, PD.CATEGORIAS_UTENSILIO.includes(categoria.value) || Boolean(v.medidas)); notaTec.textContent = categoria.value ? 'Outros dados técnicos de ' + (nomeDe(D.CATEGORIAS, categoria.value) || 'a categoria') + '.' : 'Escolha a categoria (bloco 1, Outras informações) para ver os dados técnicos que se aplicam.'; }
        const notaTec = el('p', 'profiles-note compras-largo');
        // Medidas úteis do utensílio para a Produção (formas, assadeiras): campos de hoje, sem mudança. A capacidade fica no bloco 1 (Produção).
        const larg = entrada('text', v.medidas ? String(v.medidas.largura).replace('.', ',') : '', { inputMode: 'decimal', placeholder: 'cm' }); const comp = entrada('text', v.medidas ? String(v.medidas.comprimento).replace('.', ',') : '', { inputMode: 'decimal', placeholder: 'cm' });
        /* Equivalência do utensílio (P-71 F1): "1 deste = N daquele" (ex.: 1 assadeira 60x70 = 2 de 35x70). O forno com capacidade em um
         * utensílio passa a valer também no outro. */
        const equivs = []; const listaEq = el('div', 'compras-etapa compras-largo');
        const acoesEq = U.acoesDaLista({ adicionar: 'Adicionar equivalência', excluir: 'Excluir equivalência', aoAdicionar: () => { const x = novaEq(); x.no.scrollIntoView({ block: 'nearest' }); x.foco(); } });
        function quadroEq(e0) {
          const e = e0 || {};
          const q = el('fieldset', 'compras-fieldset'); const titulo = el('legend');
          const opc = bensTodos().filter((x) => PD.CATEGORIAS_UTENSILIO.includes(x.categoria) && (!b || x.id !== b.id) && x.ativo !== false).sort((a, c) => a.nome.localeCompare(c.nome, 'pt-BR')).map((x) => [x.id, x.nome + (x.numeroPatrimonio ? ' · ' + x.numeroPatrimonio : '')]);
          const outro = seletor(opc, e.utensilioId || '', opc.length ? 'Escolha o utensílio' : 'Nenhum outro utensílio cadastrado');
          const qtd = entrada('text', e.quantidade != null ? String(e.quantidade).replace('.', ',') : '', { inputMode: 'decimal', placeholder: 'Ex.: 2' });
          q.append(titulo, campo('1 deste vale *', qtd), campo('Do utensílio *', outro));
          return { no: q, numerar: (n) => { titulo.textContent = 'Equivalência ' + n; }, valor: () => ({ utensilioId: outro.value, quantidade: num(qtd) }), foco: () => qtd.focus() };
        }
        function novaEq(e) {
          const x = quadroEq(e); equivs.push(x);
          listaEq.append(x.no, acoesEq.item({ aoExcluir: () => { equivs.splice(equivs.indexOf(x), 1); x.no.remove(); equivs.forEach((y, i) => y.numerar(i + 1)); } }));
          equivs.forEach((y, i) => y.numerar(i + 1)); acoesEq.pintar(); return x;
        }
        (v.equivalencias || []).forEach((e) => novaEq(e));
        /* UT.03 (documento da Ficha do Produto): em quais equipamentos o utensílio entra. É o MESMO vínculo do PT.04 (a lista de utensílios
         * de cada equipamento): marcar aqui põe o utensílio no equipamento, desmarcar tira. Um caminho só, gravado no equipamento. */
        const equipamentosProducao = () => bensTodos().filter((x) => PD.CATEGORIAS_PRODUCAO.includes(x.categoria) && x.ativo !== false && x.situacaoPatrimonial !== 'baixado' && (!b || x.id !== b.id)).sort((a, c) => a.nome.localeCompare(c.nome, 'pt-BR'));
        let equipamentosDoUtensilio = b ? bensTodos().filter((x) => (x.utensiliosIds || []).includes(b.id)).map((x) => x.id) : [];
        const boxEquipUt = el('div', 'compras-largo');
        const eqProd = equipamentosProducao();
        boxEquipUt.append(el('span', 'compras-rotulo', 'Em quais equipamentos ele entra?'));
        if (!eqProd.length) boxEquipUt.append(el('p', 'profiles-note', 'Nenhum equipamento de produção cadastrado ainda.'));
        else boxEquipUt.append(U.cartoesEscolha({
          rotulo: 'Equipamentos em que este utensílio entra',
          opcoes: eqProd.map((x) => ({ id: x.id, titulo: x.nome, detalhe: x.numeroPatrimonio || '', icone: 'cadastro', marcado: equipamentosDoUtensilio.includes(x.id) })),
          aoMudar: (ids) => { equipamentosDoUtensilio = ids; },
        }));
        const prod = secao('Medidas para a produção', campo('Largura (cm)', larg), campo('Comprimento (cm)', comp), U.nota('Medidas úteis do utensílio (forma, assadeira) usadas pela Produção.'), boxEquipUt,
          el('span', 'compras-rotulo compras-largo', 'Equivalência com outros utensílios'), listaEq, acoesEq.vazio, U.nota('Ex.: 1 assadeira 60x70 = 2 assadeiras 35x70. Assim, o forno que leva 8 de 60x70 também vale como 16 de 35x70.'));
        // Ficha técnica do equipamento: um documento (PDF ou imagem) anexado ou digitalizado; Substituir troca, Remover tira antes de salvar.
        let ficha = v.fichaTecnica && v.fichaTecnica.id ? { ...v.fichaTecnica } : null;
        const fichaIn = entradaArquivo(PD.TIPOS_ARQUIVO_DOCUMENTO.join(','), false, false); const fichaBox = el('div', 'patrimonio-ficha-tec'); const fichaMsg = el('p', 'profiles-error'); fichaMsg.setAttribute('role', 'alert');
        fichaIn.onchange = async () => {
          const arq = fichaIn.files[0]; fichaIn.value = ''; fichaMsg.textContent = ''; if (!arq) return;
          if (!PD.TIPOS_ARQUIVO_DOCUMENTO.includes(arq.type)) { fichaMsg.textContent = arq.name + ': use PDF, JPEG, PNG ou WebP.'; return; }
          const r = await guardarArquivo(arq); if (r.erro) { fichaMsg.textContent = r.erro; return; }
          ficha = r.meta; desenharFicha();
        };
        function desenharFicha() {
          const linha = el('div', 'patrimonio-doc'); const acoes = el('div', 'patrimonio-acoes');
          if (ficha) acoes.append(bolinha('Visualizar ficha técnica', ICO.ver, () => verArquivo('Ficha técnica — ' + (nome.value.trim() || 'equipamento'), ficha)), bolinha('Baixar ficha técnica', ICO.baixar, () => baixarArquivo(ficha)), bolinha('Remover ficha técnica', ICO.lixo, () => { ficha = null; desenharFicha(); }));
          const botoes = el('div', 'compras-form-rodape patrimonio-barra-docs'); botoes.append(botao(ficha ? 'Substituir documento' : 'Anexar documento', () => fichaIn.click(), 'btn secondary'));
          if (window.CicluzScanner) botoes.append(botao('Escanear Ficha Técnica', () => window.CicluzScanner.abrir({ titulo: 'Escanear ficha técnica', nomeBase: 'Ficha técnica', cores, aoConcluir: async (arq) => { const r = await guardarArquivo(arq); if (r.erro) return r.erro; ficha = r.meta; desenharFicha(); return undefined; } }), 'btn secondary'));
          linha.append(ficha ? el('b', null, ficha.name || 'ficha técnica') : el('span', 'profiles-note', 'Nenhuma ficha técnica anexada.'), acoes);
          fichaBox.replaceChildren(linha, botoes, fichaMsg, fichaIn);
        }
        const secFicha = secao('Ficha Técnica do Equipamento', fichaBox);
        // Peças e componentes
        let pecas = (v.pecas || []).map((p) => ({ ...p, id: p.id || S.novoId('peca') }));
        const indic = el('div', 'patrimonio-indicadores'); const tabPecas = el('div', 'patrimonio-tabela-box');
        function desenharPecas() {
          const t = PD.totaisComponentes(pecas);
          indic.replaceChildren(...[['Tipos de componentes', t.tipos], ['Unidades de peças', t.unidades], ['Componentes ativos', t.ativos], ['Substituídos', t.substituidos]].map(([r, n]) => { const c = el('div', 'patrimonio-indicador'); c.append(el('b', null, String(n)), el('small', null, r)); return c; }));
          tabPecas.replaceChildren();
          if (!pecas.length) { tabPecas.append(el('p', 'profiles-note', 'Nenhuma peça cadastrada. Adicione carregador, memória, motor, correias, sensores e o que mais fizer parte do bem.')); return; }
          const tb = el('table', 'compras-tabela'); const th = el('thead'); const trh = el('tr');
          ['Código', 'Nome da peça', 'Tipo', 'Marca', 'Modelo', 'Número de série', 'Qtd.', 'Unid.', 'Valor unitário', 'Valor total', 'Situação', 'Ações'].forEach((h) => { const c = el('th', null, h); c.scope = 'col'; trh.append(c); }); th.append(trh);
          const corpo = el('tbody');
          pecas.forEach((p, k) => {
            const tr = el('tr'); const tot = PD.totalPeca(p);
            [p.codigo, p.nome, p.tipo, p.marca, p.modelo, p.serie, String(p.quantidade || 1), p.unidade, dinheiro(p.valor), tot == null ? '' : dinheiro(tot), nomeDe(PD.SITUACOES_PECA, p.situacao || 'ativo')].forEach((x, i) => { const c = el('td', i >= 6 && i <= 9 ? 'num' : null, x || '—'); tr.append(c); });
            const ac = el('td', 'patrimonio-acoes');
            ac.append(bolinha('Visualizar peça ' + p.nome, ICO.ver, () => janelaPeca(p, () => {}, true)), bolinha('Editar peça ' + p.nome, ICO.lapis, () => janelaPeca(p, (n) => { pecas[k] = { ...n, id: p.id }; desenharPecas(); })),
              bolinha('Remover peça ' + p.nome, ICO.lixo, () => U.confirmar('Remover peça', 'Remover "' + p.nome + '" deste cadastro? Vale ao salvar o patrimônio.', 'Remover', () => { pecas.splice(k, 1); desenharPecas(); }, cores)));
            tr.append(ac); corpo.append(tr);
          });
          tb.append(th, corpo); tabPecas.append(tb);
        }
        // Composição por outros bens
        let vinculados = [...(v.vinculados || [])];
        const composto = U.quadroSituacao('Este patrimônio é composto por outros bens?', Boolean(v.composto), { textos: ['Sim', 'Não'], dica: 'Ex.: computador com monitor e periféricos, linha de produção, conjunto de móveis.', aoMudar: () => pintarComposto() });
        const outrosBens = () => S.patrimonio.dados.bens.filter((x) => (!b || x.id !== b.id) && !vinculados.includes(x.id) && !(b && PD.criaCiclo(S.patrimonio.dados.bens, b.id, [x.id])));
        const selVinc = el('select'); const listaVinc = el('div', 'patrimonio-vinculados'); const boxVinc = el('div', 'compras-largo'); const msgVinc = el('p', 'profiles-error');
        function desenharVinc() {
          selVinc.replaceChildren(new Option(outrosBens().length ? 'Selecione o patrimônio' : 'Nenhum outro patrimônio disponível', ''), ...outrosBens().sort((a, c) => a.nome.localeCompare(c.nome, 'pt-BR')).map((x) => new Option(x.nome + (x.numeroPatrimonio ? ' · ' + x.numeroPatrimonio : ''), x.id)));
          listaVinc.replaceChildren(...vinculados.map((id) => { const x = S.patrimonio.dados.bens.find((y) => y.id === id); const lin = el('div', 'patrimonio-vinculo'); lin.append(el('span', null, x ? x.nome + (x.numeroPatrimonio ? ' · ' + x.numeroPatrimonio : '') : 'Patrimônio não encontrado'), bolinha('Desvincular ' + (x ? x.nome : ''), ICO.lixo, () => { vinculados = vinculados.filter((y) => y !== id); desenharVinc(); })); return lin; }));
        }
        const addVinc = botao('Vincular', () => {
          msgVinc.textContent = ''; const id = selVinc.value; if (!id) return;
          if (b && id === b.id) { msgVinc.textContent = 'Um patrimônio não pode ser vinculado a ele mesmo.'; return; }
          if (b && PD.criaCiclo(S.patrimonio.dados.bens, b.id, [id])) { msgVinc.textContent = 'Vínculo circular: esse patrimônio já contém este.'; return; }
          if (!vinculados.includes(id)) vinculados.push(id); desenharVinc();
        }, 'btn secondary');
        boxVinc.append(el('div', 'compras-form-rodape'), listaVinc, msgVinc, el('small', 'profiles-note', 'Cada bem vinculado continua com a sua identificação e o seu valor: o valor dele não soma ao deste patrimônio (sem dupla contagem).'));
        boxVinc.firstChild.append(selVinc, addVinc);
        function pintarComposto() { mostrar(boxVinc, composto.ativo); }
        // Bloco 2 (Dados técnicos) e bloco 3 (Características), como no Formulário de Cadastro de Patrimônio (P-65, 29/11/2026).
        const secoesTecnicas = [secao('Identificação técnica', camposTec.fabricante),
          secao('Energia e consumo', camposTec.voltagem, campo('Tipo de Energia', energia), boxGas, boxEle, boxSol),
          secao('Outras informações técnicas', notaTec, camposTec.frequencia, camposTec.especificacoes, camposTec.observacoes), secFicha, prod];
        const secCaracteristicas = secao('Dimensões e material', campo('Altura', dimAlt), campo('Largura', dimLarg), campo('Profundidade', dimProf), campo('Unidade das dimensões', dimUn), campo('Peso', pesoVal), campo('Unidade do peso', pesoUn), camposTec.cor, materiais.no);
        const barraPecas = el('div', 'compras-form-rodape compras-largo patrimonio-barra-pecas'); barraPecas.append(botao('Adicionar peça', () => janelaPeca(null, (n) => { pecas.push({ ...n, id: S.novoId('peca') }); desenharPecas(); }), 'btn secondary'));
        const secoesComposicao = [secao('Peças e componentes', indic, barraPecas, tabPecas), secao('Patrimônio composto', composto, boxVinc)];

        /* ---------- Etapa 5 ---------- */
        const tipoAq = seletor(PD.TIPOS_AQUISICAO, fin.tipoAquisicao || '', 'Selecione'); const dAq = dt(fin.dataAquisicao); const dRec = dt(fin.dataRecebimento); const dOp = dt(fin.dataOperacao);
        const fornecedor = seletor(opcoesFornecedor(fin.fornecedorId), fin.fornecedorId || '', S.fornecedores().length ? 'Sem fornecedor' : 'Cadastre em DES - Fornecedores'); const nf = livre(texto(fin.nf, { maxLength: 40 })); const serieNf = livre(texto(fin.serieNf, { maxLength: 20 }));
        const vAq = dinheiroInput(fin.valorAquisicao); const frete = dinheiroInput(fin.frete); const instal = dinheiroInput(fin.instalacao); const custos = dinheiroInput(fin.custosAdicionais); const descontos = dinheiroInput(fin.descontos);
        const totalAq = entrada('text', '', { readOnly: true }); const moeda = entrada('text', 'BRL', { readOnly: true });
        const pintaTotalAq = () => { totalAq.value = dinheiro(PD.valorTotalAquisicao({ valorAquisicao: vAq.valor(), frete: frete.valor(), instalacao: instal.valor(), custosAdicionais: custos.valor(), descontos: descontos.valor() })); };
        [vAq, frete, instal, custos, descontos].forEach((x) => x.no.addEventListener('input', pintaTotalAq)); pintaTotalAq();
        const grupoPat = texto(cont.grupo); const conta = livre(texto(cont.conta)); const centroCusto = livre(texto(cont.centroCusto)); const residual = dinheiroInput(cont.valorResidual);
        const vida = entrada('number', cont.vidaUtilMeses != null ? cont.vidaUtilMeses : '', { min: 1, step: 1, inputMode: 'numeric', placeholder: 'Meses' }); const iniDep = dt(cont.inicioDepreciacao);
        const metodo = seletor(PD.METODOS_DEPRECIACAO, cont.metodo || '', 'Selecione'); const vContabil = dinheiroInput(cont.valorContabil); const obsCont = area(cont.obs, 2);
        const garPossui = U.quadroSituacao('Possui garantia?', Boolean(gar.possui), { textos: ['Sim', 'Não'], aoMudar: () => pintarGarSeg() });
        const gIni = dt(gar.inicio); const gFim = dt(gar.fim); const gEmpresa = texto(gar.empresa); const gContato = texto(gar.contato); const gCert = livre(texto(gar.certificado, { maxLength: 60 })); const gCond = area(gar.condicoes, 2);
        const gDoc = el('select'); const gPrazo = el('small', 'profiles-note');
        const segPossui = U.quadroSituacao('Possui seguro?', Boolean(seg.possui), { textos: ['Sim', 'Não'], aoMudar: () => pintarGarSeg() });
        const sSeg = texto(seg.seguradora); const sApolice = livre(texto(seg.apolice, { maxLength: 60 })); const sValor = dinheiroInput(seg.valorSegurado); const sIni = dt(seg.inicio); const sFim = dt(seg.fim); const sObs = area(seg.obs, 2);
        const gBox = el('div', 'patrimonio-condicional'); const sBox = el('div', 'patrimonio-condicional');
        gBox.append(campo('Início da garantia', gIni), campo('Término da garantia', gFim), gPrazo, campo('Empresa responsável', gEmpresa), campo('Contato da assistência', gContato), campo('Número do certificado', gCert), campo('Condições da garantia', gCond), campo('Documento da garantia', gDoc));
        sBox.append(campo('Seguradora', sSeg), campo('Número da apólice', sApolice), campo('Valor segurado', sValor.no), campo('Início da cobertura', sIni), campo('Término da cobertura', sFim), campo('Observações do seguro', sObs));
        function pintarPrazo() { const p = PD.prazoRestante(gIni.value, gFim.value, hoje); gPrazo.textContent = p ? 'Prazo da garantia: ' + p.texto + '.' : ''; }
        [gIni, gFim].forEach((x) => { x.addEventListener('input', pintarPrazo); x.addEventListener('change', pintarPrazo); }); pintarPrazo();
        function pintarGarSeg() { mostrar(gBox, garPossui.ativo); mostrar(sBox, segPossui.ativo); }
        const docAtual = { garantia: gar.documentoId || '', inspecao: insp.documentoId || '', manutencao: '' };
        const selecionaveis = [];
        function pintarSelectsDoc() { selecionaveis.forEach(([sel, chave]) => { const antes = sel.value || docAtual[chave] || ''; sel.replaceChildren(new Option(documentos.length ? 'Sem documento' : 'Anexe em Aquisição › Documentos', ''), ...documentos.map((d) => new Option((nomeDe(PD.TIPOS_DOCUMENTO, d.tipo) ? nomeDe(PD.TIPOS_DOCUMENTO, d.tipo) + ' — ' : '') + d.name, d.id))); sel.value = documentos.some((d) => d.id === antes) ? antes : ''; docAtual[chave] = sel.value; }); }
        selecionaveis.push([gDoc, 'garantia']);
        const secAquisicao = secao('Aquisição', campo('Tipo de aquisição', tipoAq), campo('Data de aquisição', dAq), campo('Data de recebimento', dRec), campo('Data de entrada em operação', dOp), campo('Fornecedor', fornecedor, 'Do cadastro de fornecedores (vínculo pelo id).'),
          campo('Número da nota fiscal', nf), campo('Série da nota fiscal', serieNf), campo('Valor de aquisição (R$)', vAq.no), campo('Frete (R$)', frete.no), campo('Instalação (R$)', instal.no), campo('Custos adicionais (R$)', custos.no), campo('Descontos (R$)', descontos.no),
          campo('Valor total de aquisição (R$)', totalAq, 'Aquisição + frete + instalação + custos − descontos. Só informativo.'), campo('Moeda', moeda));
        // Depreciação (19/11/2026): só o essencial nesta versão. "Grupo patrimonial" (já é a Categoria) e "Valor contábil informado" (já há o valor do patrimônio e o de aquisição) saíram da tela;
        // o que já estava gravado neles continua guardado. Nenhum cálculo, taxa ou lançamento: os critérios contábeis ainda serão definidos.
        const secDepreciacao = secao('Depreciação', U.nota('Estrutura simplificada nesta versão: critérios e cálculos contábeis serão definidos depois. O sistema não calcula depreciação nem gera lançamento.'),
          campo('Método de depreciação', metodo, 'Nem todo patrimônio é depreciável.'), campo('Vida útil estimada (meses)', vida), campo('Data de início de depreciação', iniDep), campo('Valor residual estimado (R$)', residual.no),
          campo('Conta contábil', conta), campo('Centro de custo', centroCusto), campo('Observações contábeis', obsCont));
        const secGarantia = secao('Garantia', garPossui, gBox); const secSeguro = secao('Seguro', segPossui, sBox);

        /* ---------- Manutenção periódica (bloco 7) ---------- */
        const exige = U.quadroSituacao('Exige manutenção periódica?', Boolean(man.exige || v.revisao), { textos: ['Sim', 'Não'], aoMudar: () => pintarMan() });
        const tipoMan = seletor(PD.TIPOS_MANUTENCAO, man.tipo || '', 'Selecione'); const manCada = meses(v.revisao?.intervaloMeses); const manUltima = dt(v.revisao?.ultima); const manProxima = dt(v.revisao?.proxima);
        const manResp = texto(man.responsavel); const manForn = seletor(opcoesFornecedor(man.fornecedorId), man.fornecedorId || '', 'Sem fornecedor ou prestador'); const manCusto = dinheiroInput(man.custoEstimado); const manObs = area(man.obs, 2);
        ligarRepeticao(manUltima, manCada, manProxima);
        const manBox = el('div', 'patrimonio-condicional'); manBox.append(campo('Tipo de manutenção', tipoMan), campo('Periodicidade — a cada (meses)', manCada), campo('Data da última manutenção', manUltima),
          campo('Próxima manutenção prevista', manProxima, 'Calculada pela última manutenção e pela periodicidade; sem elas, digite a data.'), campo('Responsável pela manutenção', manResp), campo('Fornecedor ou prestador', manForn), campo('Custo estimado (R$)', manCusto.no), campo('Observações', manObs));
        function pintarMan() { mostrar(manBox, exige.ativo); }
        let manutencoes = (v.manutencoes || []).map((m) => ({ ...m })); const tabMan = el('div', 'patrimonio-tabela-box');
        function desenharMan() {
          tabMan.replaceChildren();
          if (!manutencoes.length) { tabMan.append(el('p', 'profiles-note', 'Nenhuma manutenção registrada. O histórico só mostra o que for lançado aqui: nada é inventado.')); return; }
          const t = el('table', 'compras-tabela'); const th = el('thead'); const trh = el('tr');
          ['Data', 'Tipo', 'Serviço', 'Responsável', 'Peças substituídas', 'Custo', 'Documento', 'Próxima', 'Situação', 'Ações'].forEach((h) => { const c = el('th', null, h); c.scope = 'col'; trh.append(c); }); th.append(trh);
          const tb = el('tbody');
          manutencoes.forEach((m, k) => {
            const tr = el('tr'); const d = documentos.find((x) => x.id === (m.documentoId || (m.documento && m.documento.id)));
            [dataBR(m.data), nomeDe(PD.TIPOS_MANUTENCAO, m.tipo), m.descricao, m.responsavel, m.pecas, dinheiro(m.custo), d ? d.name : '', dataBR(m.proxima), nomeDe(PD.SITUACOES_MANUTENCAO, m.situacao)].forEach((x, i) => tr.append(el('td', i === 5 ? 'num' : null, x || '—')));
            const ac = el('td', 'patrimonio-acoes'); ac.append(bolinha('Editar manutenção', ICO.lapis, () => janelaMan(m, (n) => { manutencoes[k] = { ...n, id: m.id }; manutencoes.sort((a, c) => a.data.localeCompare(c.data)); desenharMan(); })),
              bolinha('Remover manutenção', ICO.lixo, () => U.confirmar('Remover manutenção', 'Remover este registro do histórico? Vale ao salvar o patrimônio.', 'Remover', () => { manutencoes.splice(k, 1); desenharMan(); }, cores)));
            tr.append(ac); tb.append(tr);
          });
          t.append(th, tb); tabMan.append(t);
        }
        function janelaMan(m, aoSalvar) {
          U.dialogo({
            titulo: m ? 'Editar manutenção' : 'Registrar manutenção', ...cores, largo: true, rotuloSalvar: 'Salvar manutenção',
            montar: (f2) => {
              const x = m || {}; const data = entrada('date', x.data || ''); const tipo = seletor(PD.TIPOS_MANUTENCAO, x.tipo || '', 'Selecione'); const desc = area(x.descricao, 2); const quem = texto(x.responsavel); const pc = livre(texto(x.pecas, { maxLength: 200, placeholder: 'Peças trocadas neste serviço' }));
              const custo = dinheiroInput(x.custo); const doc = el('select'); doc.replaceChildren(new Option(documentos.length ? 'Sem documento' : 'Anexe em Aquisição › Documentos', ''), ...documentos.map((d) => new Option(d.name, d.id))); doc.value = x.documentoId || (x.documento && x.documento.id) || '';
              const prox = entrada('date', x.proxima || ''); const sit = seletor(PD.SITUACOES_MANUTENCAO, x.situacao || 'realizada');
              f2.append(campo('Data *', data), campo('Tipo *', tipo), campo('Descrição do serviço *', desc), campo('Responsável', quem), campo('Peças substituídas', pc), campo('Custo (R$)', custo.no), campo('Documento', doc), campo('Próxima manutenção', prox), campo('Situação', sit));
              return { data, tipo, desc, quem, pc, custo, doc, prox, sit };
            },
            salvar: (c) => {
              if (![c.data, c.prox].every((d) => d.checkValidity())) return 'Confira as datas: use DD/MM/AA.';
              if (!c.data.value) return 'Informe a data da manutenção.'; if (!c.tipo.value) return 'Escolha o tipo da manutenção.'; if (!c.desc.value.trim()) return 'Descreva o serviço.';
              aoSalvar({ id: m ? m.id : S.novoId('man'), data: c.data.value, tipo: c.tipo.value, descricao: c.desc.value.trim(), responsavel: c.quem.value.trim(), pecas: c.pc.value.trim(), custo: c.custo.valor(), documentoId: c.doc.value, proxima: c.prox.value, situacao: c.sit.value });
              return null;
            },
          });
        }
        const inspPossui = U.quadroSituacao('Necessita inspeção periódica?', Boolean(insp.necessita), { textos: ['Sim', 'Não'], aoMudar: () => pintarInsp() });
        const iTipo = texto(insp.tipo, { maxLength: 80, placeholder: 'Ex.: vaso de pressão, extintores, elétrica' }); const iUlt = dt(insp.ultima); const iProx = dt(insp.proxima); const iRes = seletor(PD.RESULTADOS_INSPECAO, insp.resultado || '', 'Selecione'); const iResp = texto(insp.responsavel);
        const iDoc = el('select'); const iObs = area(insp.obs, 2); selecionaveis.push([iDoc, 'inspecao']);
        const inspBox = el('div', 'patrimonio-condicional'); inspBox.append(campo('Tipo de inspeção', iTipo), campo('Última inspeção', iUlt), campo('Próxima inspeção', iProx), campo('Resultado', iRes), campo('Responsável', iResp), campo('Documento comprobatório', iDoc), campo('Observações', iObs));
        function pintarInsp() { mostrar(inspBox, inspPossui.ativo); }
        const barraMan = el('div', 'compras-form-rodape compras-largo patrimonio-barra-man'); barraMan.append(botao('Registrar manutenção', () => janelaMan(null, (n) => { manutencoes.push(n); manutencoes.sort((a, c) => a.data.localeCompare(c.data)); desenharMan(); }), 'btn secondary'));
        const secoesManutencao = [secao('Manutenção', exige, manBox), secao('Histórico de manutenção', barraMan, tabMan), secao('Inspeções e conformidade', inspPossui, inspBox)];
        // A baixa é um processo à parte (botão Baixar da lista ou da ficha); o bem baixado mostra aqui, no bloco 1, quando e por quê.
        const baixaNota = v.baixa ? el('p', 'profiles-note compras-largo', 'Baixado em ' + dataBR(v.baixa.data) + ' (' + nomeDe(PD.MOTIVOS_BAIXA, v.baixa.motivo) + ').' + (v.baixa.observacao ? ' ' + v.baixa.observacao : '')) : null;

        /* ---------- Blocos do cadastro (P-65, 29/11/2026, Rodrigo — Formulário de Cadastro de Patrimônio) ----------
         * Uma página só, sem trilha de etapas: o bloco 1 (Dados do patrimônio) sempre aberto e obrigatório; os blocos 2 a 7 começam com a chave
         * Sim/Não, que abre o bloco para preencher. Desligar só esconde (o que já foi preenchido continua guardado). A chave nasce ligada quando o
         * bem já tem dados no bloco. Dados de produção não tem chave: aparece no bloco 1 quando o bem é de produção. */
        // Valores que o próprio cadastro põe sozinho (moeda, total calculado, empresa e CNPJ atuais) não contam como 'tem dados'.
        const tem = (o, ignorar = []) => Boolean(o && Object.entries(o).some(([k, x]) => !ignorar.includes(k) && x !== '' && x != null && x !== false && x !== 0 && !(Array.isArray(x) && !x.length)));
        // A dica vai como texto de ajuda (title): embaixo da chave ela encavalava no título em 320 px.
        const chaveBloco = (titulo, ligado) => { const q = U.quadroSituacao(titulo, ligado, { textos: ['Sim', 'Não'], aoMudar: () => pintarBlocos() }); q.title = DICA_BLOCO; return q; };
        const chCaract = chaveBloco('Informar características?', Boolean(v.dimensoesFisicas || (v.materiais || []).length || tec0.cor));
        const chAquis = chaveBloco('Informar aquisição?', Boolean(tem(fin, ['moeda', 'valorTotal']) || (v.documentos || []).length || gar.possui || seg.possui));
        const chDeprec = chaveBloco('Informar depreciação?', tem(cont));
        const chLocal = chaveBloco('Informar localização e responsável?', Boolean(v.localId || tem(loc, ['empresa', 'cnpj']) || tem(resp) || (v.movimentacoes || []).length || (v.responsaveis || []).length));
        const chManut = chaveBloco('Informar manutenção periódica?', Boolean(man.exige || v.revisao || (v.manutencoes || []).length || insp.necessita || (v.pecas || []).length || v.composto));
        const bloco = (titulo, chave, ...secoes) => {
          const no = el('div', 'patrimonio-bloco'); const corpo = el('div', 'patrimonio-bloco-corpo'); corpo.append(...secoes);
          if (chave) no.append(secao(titulo, chave)); no.append(corpo); no.chave = chave; no.corpo = corpo; return no;
        };
        const bl1 = bloco('1. Dados do patrimônio', null,
          secao('1. Dados do patrimônio', campo('Nome simplificado *', nome), campo('Grupo *', grupoRet), campo('Tipo *', tipoItem), campoNumero, campo('Descrição *', descricao),
            campo('Marca', marca), campo('Modelo', modelo), campo('Número de série', serie), camposTec.anoFabricacao, campoMaq, rotCons, rotSit, sitNota, ...(baixaNota ? [baixaNota] : [])),
          secFotos, secProducao,
          secao('Outras informações', campo('Categoria', categoria), campo('Nome técnico', nomeTec), campo('Valor do Patrimônio (R$)', valor.no), campo('Tipo de bem', tipoBem), campo('Natureza', natureza), campo('Data de cadastro', dataCad),
            campo('Unidade de medida', unidade), campo('Quantidade de unidades', quantidade), conjunto, audio.no));
        const blocos = [bl1, bloco('2. Dados técnicos', espec, ...secoesTecnicas), bloco('3. Características', chCaract, secCaracteristicas),
          bloco('4. Aquisição', chAquis, secAquisicao, secDocs, secGarantia, secSeguro), bloco('5. Depreciação', chDeprec, secDepreciacao),
          bloco('6. Localização e responsável', chLocal, ...secoesLocal), bloco('7. Manutenção periódica', chManut, ...secoesManutencao, ...secoesComposicao)];
        function pintarBlocos() { blocos.forEach((x) => { if (x.chave) mostrar(x.corpo, x.chave.ativo); }); }
        // Onde cada conferência do domínio (PD.validar, em 6 partes) aparece: abre os blocos dela para a pessoa ver o que corrigir.
        // (a parte 1 abre só o bloco 1: um erro ali não pode ligar os blocos 2 e 3 sozinho)
        const blocosDaConferencia = [[0], [0, 3], [5], [6], [3, 4], [6]];

        /* ---------- Leitura e salvamento ---------- */
        function ler() {
          const l = num(larg); const co = num(comp);
          const prodCat = PD.CATEGORIAS_PRODUCAO.includes(categoria.value); const en = energia.value; const gv = num(gasValor); const pw = num(potW); const kw = num(kwh);
          const al = num(dimAlt); const la = num(dimLarg); const pr = num(dimProf); const pe = num(pesoVal);
          const tecnicas = {}; PD.TECNICAS.forEach(([k]) => { const x = camposTec[k].entrada.value.trim(); if (x) tecnicas[k] = x; });
          const garDoc = gDoc.value; const inspDoc = iDoc.value;
          const dados = {
            id: b ? b.id : undefined, nome: nome.value, categoria: categoria.value, tipoId: tipoItem.value, nomeMaquina: nomeMaq.value.trim(), grupoRetId: grupoRet.value.split('|')[0] || '', subgrupoRetId: grupoRet.value.split('|')[1] || '', marca: marca.value.trim(), modelo: modelo.value.trim(), numeroSerie: serie.value.trim(), numeroPatrimonio: numero.value.trim(), valor: valor.valor(), localId: local.value,
            nomeTecnico: nomeTec.value, descricao: descricao.value, tipoBem: tipoBem.value, natureza: natureza.value, situacaoPatrimonial: situacaoP, conservacao: conserv, dataCadastro: dataCad.value, codigoInterno: v.codigoInterno || '', // o campo saiu da tela (19/11/2026); o valor que já existia fica guardado
            unidade: unidade.value, quantidade: inteiro(quantidade), conjunto: conjunto.ativo, observacoes: v.observacoes || '', // as observações antigas ficam guardadas; a descrição detalhada e o áudio as substituem
            usadoNaProducao: prodCat ? usoProd.ativo : Boolean(v.usadoNaProducao), utensiliosIds: prodCat ? (usoProd.ativo && usaUt.ativo ? utensilios : []) : (v.utensiliosIds || []),
          processoIds: prodCat && usoProd.ativo && S.patrimonio.noServidor ? processos : (v.processoIds || []),
            informarEspecificacao: espec.ativo, materiais: materiais.valor(), fichaTecnica: ficha,
            dimensoesFisicas: al != null || la != null || pr != null || pe != null ? { altura: al, largura: la, profundidade: pr, unidade: dimUn.value, peso: pe, pesoUnidade: pesoUn.value } : null,
            imagens, documentos,
            localizacao: { empresa: empresa.value.trim(), cnpj: cnpj.value.trim(), unidade: unidadeLoc.value.trim(), estabelecimento: estab.value.trim(), departamento: departamento.value.trim(), ambiente: ambiente.value.trim(), sala: sala.value.trim(), andar: andar.value.trim(), detalhe: localizacaoDet.value.trim() },
            responsavel: { colaboradorId: respSel.size ? [...respSel.values()][0].colaboradorId : '', nome: respNome.value.trim(), cargo: respCargo.value.trim(), departamento: respDep.value.trim(), dataAtribuicao: respData.value, tipo: respTipo.value },
            movimentacoes: movs, responsaveis: [...respSel.values()],
            // Ciclos (P-71 F1): o bem de produção grava a lista de ciclos e deixa de gravar a capacidade de antes (um caminho só).
            tecnicas, ciclos: prodCat ? (usoProd.ativo ? ciclos.map((x) => x.valor()) : []) : (v.ciclos || []), capacidade: prodCat ? null : (v.capacidade || null),
            equivalencias: PD.CATEGORIAS_UTENSILIO.includes(categoria.value) ? equivs.map((x) => x.valor()).filter((e) => e.utensilioId || e.quantidade != null) : (v.equivalencias || []), medidas: l != null || co != null ? { largura: l, comprimento: co } : null,
            energia: en, consumoGas: en === 'gas' && gv != null ? { valor: gv, unidade: gasUn.value } : null, potenciaW: en === 'eletrica' ? pw : null,
            consumoHora: en === 'gas' ? (gv != null && gasUn.value === 'kg/h' ? gv : null) : en === 'eletrica' ? kw : null,
            pecas, composto: composto.ativo, vinculados: composto.ativo ? vinculados : [],
            financeiro: { tipoAquisicao: tipoAq.value, dataAquisicao: dAq.value, dataRecebimento: dRec.value, dataOperacao: dOp.value, fornecedorId: fornecedor.value, nf: nf.value.trim(), serieNf: serieNf.value.trim(),
              valorAquisicao: vAq.valor(), frete: frete.valor(), instalacao: instal.valor(), custosAdicionais: custos.valor(), descontos: descontos.valor(), valorTotal: PD.valorTotalAquisicao({ valorAquisicao: vAq.valor(), frete: frete.valor(), instalacao: instal.valor(), custosAdicionais: custos.valor(), descontos: descontos.valor() }), moeda: 'BRL' },
            contabil: { grupo: grupoPat.value.trim(), conta: conta.value.trim(), centroCusto: centroCusto.value.trim(), valorResidual: residual.valor(), vidaUtilMeses: inteiro(vida), inicioDepreciacao: iniDep.value, metodo: metodo.value, valorContabil: vContabil.valor(), obs: obsCont.value.trim() },
            garantia: { possui: garPossui.ativo, inicio: gIni.value, fim: gFim.value, empresa: gEmpresa.value.trim(), contato: gContato.value.trim(), certificado: gCert.value.trim(), condicoes: gCond.value.trim(), documentoId: garDoc },
            seguro: { possui: segPossui.ativo, seguradora: sSeg.value.trim(), apolice: sApolice.value.trim(), valorSegurado: sValor.valor(), inicio: sIni.value, fim: sFim.value, obs: sObs.value.trim() },
            manutencao: { exige: exige.ativo, tipo: tipoMan.value, responsavel: manResp.value.trim(), fornecedorId: manForn.value, custoEstimado: manCusto.valor(), obs: manObs.value.trim() },
            revisao: exige.ativo ? { ultima: manUltima.value, intervaloMeses: manCada.value, proxima: manProxima.value } : null,
            manutencoes, inspecao: { necessita: inspPossui.ativo, tipo: iTipo.value.trim(), ultima: iUlt.value, proxima: iProx.value, resultado: iRes.value, responsavel: iResp.value.trim(), documentoId: inspDoc, obs: iObs.value.trim() },
            baixa: situacaoP === 'baixado' ? (v.baixa || null) : null, audio: v.audio || null,
          };
          if (v.baixa && situacaoP !== 'baixado') dados.baixasAnteriores = [...(v.baixasAnteriores || []), v.baixa];
          return dados;
        }
        // Bloco 1 obrigatório (P-65): nome, grupo, tipo, plaqueta, descrição, conservação e situação, conferidos no domínio (dadosObrigatorios).
        const conferir = () => { const regras = R(); return PD.validar(PD.normalizar(ler()), { bens: S.patrimonio.dados.bens, cnpjValid: regras ? regras.cnpjValid : undefined, hoje, categoriaObrigatoria: false, dadosObrigatorios: true }); };
        /** Mostra o que falta (a mensagem sai na área de erro da janela): abre os blocos daquela conferência, marca os obrigatórios vazios e leva até o primeiro. */
        function mostrarFalta(k) {
          (blocosDaConferencia[k] || []).forEach((i) => { const x = blocos[i]; if (x.chave && !x.chave.ativo) x.chave.ativo = true; });
          pintarBlocos(); U.sinalizarObrigatorios(form);
          const alvo = form.querySelector('.campo-pendente'); if (alvo && alvo.scrollIntoView) alvo.scrollIntoView({ block: 'center' });
        }
        const cancelar = botao('Cancelar', () => dlg.close(), 'btn secondary footer-cancel-accent');
        const salvarFim = el('button', 'btn', 'Salvar'); salvarFim.type = 'submit';
        const nav = el('div', 'compras-form-rodape compras-etapas-nav'); nav.append(cancelar, salvarFim);
        form.append(...blocos, nav);
        desenharImagens(); desenharDocs(); desenharMovs(); desenharPecas(); desenharMan(); desenharVinc(); pintarComposto(); pintarTecnicas(); pintarEnergia(); pintarResp(); desenharUt(); desenharFicha(); pintarProducao(); pintarGarSeg(); pintarMan(); pintarInsp(); pintarSelectsDoc(); pintarBlocos();
        gDoc.value = docAtual.garantia && documentos.some((d) => d.id === docAtual.garantia) ? docAtual.garantia : ''; iDoc.value = docAtual.inspecao && documentos.some((d) => d.id === docAtual.inspecao) ? docAtual.inspecao : '';
        const equipamentosEscolhidos = () => (PD.CATEGORIAS_UTENSILIO.includes(categoria.value) ? equipamentosDoUtensilio : null);
        return { ler, conferir, mostrarFalta, datas, audio, b, equipamentosEscolhidos };
      },
      salvar: async (c) => {
        if (opcoes.previa) return 'Isto é só uma prévia do formulário: nada é salvo.';
        if (c.audio.gravando()) return 'Pare a gravação do áudio antes de salvar.';
        if (c.datas.some((d) => !d.checkValidity())) return 'Confira as datas: use DD/MM/AA.';
        const dados = c.ler();
        if (opcoes.externo) { dados.statusCadastro = 'recebido'; dados.origem = 'link-teste'; dados.situacaoPatrimonial = 'inativo'; }
        const faltas = c.conferir(); const k = faltas.findIndex(Boolean);
        if (k >= 0) { c.mostrarFalta(k); return faltas[k]; }
        const opcoesBem = { categoriaObrigatoria: false, dadosObrigatorios: true };
        const falta = SV.conferirBem(dados, opcoesBem); if (falta) return falta;
        const som = await c.audio.guardar(); if (som.error) return som.error;
        dados.audio = som.meta;
        const r = SV.salvarBem(dados, opcoesBem); if (r.erro) return r.erro;
        const eqs = c.equipamentosEscolhidos(); if (eqs) { const l = SV.ligarUtensilioAosEquipamentos(r.id, eqs); if (l.erro) return l.erro; }
        if (opcoes.externo) { enviado = true; window.CicluzConviteLink.confirmarRecebimento(cores); return null; }
        U.avisar(opcoes.categoria ? 'Utensílio salvo.' : 'Patrimônio salvo.');
        if (opcoes.aoSalvar) opcoes.aoSalvar(r.id);
        return null;
      },
    });
  }
  window.CicluzProducaoPatrimonioForm = { abrir: (b, opcoes) => abrirFormulario(b, opcoes) };

  /*
   * Aberto pela tela nova RET - Patrimônios (React, /novo/patrimonios; migração entrega 4, parte 2, 09/12/2026): enquanto o formulário não é
   * React (parte 3), "Novo", "Editar" e "Visualizar" da lista nova abrem este formulário por ?patrimonio-form=<id do bem|novo|previa>&volta=...
   * Ao fechar (salvou ou cancelou), espera a fila mandar o bem ao servidor e volta para a tela nova, que lê do servidor.
   */
  function abrirPeloEndereco() {
    const q = new URLSearchParams(location.search);
    const alvo = q.get('patrimonio-form');
    if (!alvo) return;
    const pedida = q.get('volta') || '';
    const volta = /^\/novo\/[\w\-/?=&%.]*$/.test(pedida) ? pedida : '/novo/patrimonios';
    history.replaceState(history.state, '', location.pathname + location.hash);
    const voltar = async () => {
      try { if (window.CicluzPatrimonioApi) await window.CicluzPatrimonioApi.esperarFila(); } catch (e) { /* volta mesmo assim: a fila tenta de novo */ }
      location.assign(volta);
    };
    if (alvo === 'novo') return abrirFormulario(null, { aoFechar: voltar });
    if (alvo === 'previa') return abrirFormulario(null, { previa: true, aoFechar: voltar });
    // O bem pode ainda estar chegando do servidor (resumo): espera um pouco antes de desistir.
    let tentativas = 0;
    const procurar = () => {
      const b = S.bem(alvo);
      if (b) return abrirFormulario(b, { aoFechar: voltar });
      if (++tentativas < 40) return setTimeout(procurar, 250);
      U.avisar('Este patrimônio não foi encontrado. Voltando à lista.');
      setTimeout(voltar, 1500);
    };
    procurar();
  }
  if (document.readyState === 'complete') setTimeout(abrirPeloEndereco, 0);
  else window.addEventListener('load', () => setTimeout(abrirPeloEndereco, 0), { once: true });
  // Link de teste (?cadastro-teste=<modelo>): abre só o formulário do modelo, depois que o sistema terminou de carregar.
  if (window.CicluzConviteLink) {
    const abridores = { patrimonio: { pronto: () => true, abrir: () => abrirFormulario(null, { externo: true }) } };
    ['pf-simples', 'pf-completo', 'pj-simples', 'pj-completo'].forEach((id) => {
      abridores[id] = { pronto: () => Boolean(window.CicluzComprasClientes && window.CicluzComprasClientes.abrirExterno), abrir: () => window.CicluzComprasClientes.abrirExterno(window.CicluzComprasClientes.MODELOS_LINK.find((m) => m.id === id).modelo) };
    });
    // Colaboradores (18/11/2026): o Enviar das listas de Cadastro Simples e de Cadastro Completo abre o formulário correspondente.
    abridores['colaborador-simples'] = { pronto: () => Boolean(window.CicluzSimpleForm), abrir: () => { window.CicluzSimpleForm.edit(null); document.dispatchEvent(new Event('cicluz-close-menu')); } };
    abridores['colaborador-completo'] = { pronto: () => Boolean(window.CicluzPeople && window.CicluzPeople.novoCompleto), abrir: () => window.CicluzPeople.novoCompleto() };
    window.CicluzConviteLink.iniciarPeloEndereco(abridores);
  }
})();
