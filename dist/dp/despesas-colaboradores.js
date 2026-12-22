/* DES - Despesas Colaboradores (Lançamentos Colaboradores; P-98 item 5, decisão do Marco em 15/12/2026 sobre a fala do Rodrigo).
   O cartão abre as despesas DA PESSOA: escolhe o colaborador e o mês e vê as despesas lançadas com o credor Colaborador (a mesma DES - Despesas,
   gravada no servidor desde a migration 0088). Não há lançamento novo aqui: "Nova despesa" abre a DES - Despesas de sempre (a tela nova /novo/lancamentos, pela porta lancamentos/lancamentos-porta.js) com o
   colaborador já escolhido, e tocar numa linha abre o lançamento. Hora extra, vale e adiantamento entram como despesa com o valor digitado (nenhuma
   conta nova). Atestado e advertência continuam em DES - Ocorrências. O mês é o do vencimento, como na lista de Despesas.
   Dados: GET /api/lancamentos/despesas?credorTipo=colaborador&credorId=…; os colaboradores vêm do cadastro do DP (window.CicluzPeople). */
(function () {
  'use strict';
  const U = window.CicluzComprasUI; const Sync = window.CicluzSync;
  if (!U || !Sync) return;
  const { el } = U;
  const MESES = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];
  const POR_PAGINA = 100;
  const cores = () => ({ cor: U.corOrigem('despesas', '#ef4444'), corTexto: '#a11c1c' });
  const pode = (chave) => Boolean(window.CicluzSessao && window.CicluzSessao.perfil && (window.CicluzSessao.perfil.permissoes || []).includes(chave));
  // De quem é cada despesa só o DP vê (Marco, 15/12/2026; a mesma regra do servidor, CREDOR_SO_DP).
  const podeDp = () => Boolean(window.CicluzSessao && window.CicluzSessao.perfil && (window.CicluzSessao.perfil.papel === 'administrador' || pode('pessoas_visualizar') || pode('pessoas_editar')));
  const SEM_DP = 'Só quem tem acesso ao DP vê as despesas de cada colaborador.';
  const reais = (decimal) => Number(decimal || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  const dataBr = (iso) => (iso ? iso.slice(8, 10) + '/' + iso.slice(5, 7) + '/' + iso.slice(0, 4) : '—');
  const mesHoje = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0'); };
  const andarMes = (ym, n) => { const d = new Date(+ym.slice(0, 4), +ym.slice(5) - 1 + n, 1); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0'); };
  const rotuloMes = (ym) => MESES[+ym.slice(5) - 1] + ' ' + ym.slice(0, 4);
  const fimDoMes = (ym) => { const d = new Date(+ym.slice(0, 4), +ym.slice(5), 0); return ym + '-' + String(d.getDate()).padStart(2, '0'); };
  const redondo = (rotulo, d, acao) => { const b = el('button', 'shortcut-circle compras-redondo'); b.type = 'button'; b.title = rotulo; b.setAttribute('aria-label', rotulo); b.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="' + d + '"/></svg>'; b.onclick = acao; return b; };

  // Colaboradores do cadastro do DP: candidatos (o exame admissional), ativos e desligados (a rescisão); cancelado não (o servidor recusa).
  // Os ids são os do servidor.
  const ROTULO = { CANDIDATO: ' (candidato)', INATIVO: ' (desligado)' };
  function pessoas() {
    try {
      return window.CicluzPeople.selectable((p) => p.status !== 'CANCELADO').map((p) => ({ id: p.id, nome: p.name, extra: ROTULO[p.status] || '' })).sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
    } catch (e) { return []; }
  }

  let tela = null; let pessoaId = ''; let mes = mesHoje(); let pedido = 0;
  const estado = { carregando: false, erro: '', resposta: null };

  function abrir(opcoes) {
    if (!tela) {
      tela = U.criarTela({ id: 'despesas-colaboradores', titulo: 'DES - Despesas Colaboradores', caminho: 'Saídas · Despesas / Lançamentos Colaboradores / DES - Despesas Colaboradores', icone: 'cadastro', voltar: () => menuBack(2, 'Lançamentos Colaboradores')(), ...cores() });
      // Salvou uma despesa (nova ou editada) com a tela à vista: relê a lista.
      window.addEventListener('cicluz-lancamento-salvo', (e) => { if (e.detail && e.detail.cat === 'despesas' && tela.view.classList.contains('show')) carregar(); });
    }
    if (opcoes && opcoes.colaboradorId) pessoaId = opcoes.colaboradorId;
    tela.ativar(); desenhar(); carregar();
    // O cadastro de pessoas vem do servidor: quando chega (ou muda), a lista de nomes acompanha.
    const P = window.CicluzPeople; if (P && P.sincronizar) P.sincronizar().then(() => desenhar()).catch(() => {});
  }

  async function carregar() {
    const meu = ++pedido;
    if (!pessoaId || !podeDp()) { estado.resposta = null; estado.erro = ''; estado.carregando = false; desenhar(); return; }
    estado.carregando = true; estado.erro = ''; desenhar();
    const q = new URLSearchParams({ credorTipo: 'colaborador', credorId: pessoaId, dataInicio: mes + '-01', dataFim: fimDoMes(mes), pageSize: String(POR_PAGINA) });
    try {
      const r = await Sync.api('/lancamentos/despesas?' + q.toString());
      if (meu !== pedido) return; estado.resposta = r;
    } catch (e) {
      if (meu !== pedido) return; estado.resposta = null;
      estado.erro = e && e.codigo === 'CREDOR_SO_DP' ? SEM_DP : e && e.status === 403 ? 'Você não tem permissão para ver lançamentos.' : (e && e.message) || 'Não foi possível carregar as despesas.';
    }
    estado.carregando = false; desenhar();
  }

  function novaDespesa() {
    const p = pessoas().find((x) => x.id === pessoaId);
    if (!p || !window.CicluzLancamentos) return;
    window.CicluzLancamentos.abrir('despesas', { credor: { tipo: 'colaborador', id: p.id, nome: p.nome } });
  }

  function barra(lista) {
    const b = el('div', 'folha-barra despesas-colab-barra');
    const opcoes = lista.map((p) => [p.id, p.nome + p.extra]);
    if (pessoaId && !lista.some((p) => p.id === pessoaId)) opcoes.push([pessoaId, 'Colaborador fora da lista']);
    const sel = U.seletor(opcoes, pessoaId, 'Escolha o colaborador');
    sel.onchange = () => { pessoaId = sel.value; carregar(); };
    const campo = U.campo('Colaborador', sel); campo.classList.add('despesas-colab-pessoa');
    const mesBox = el('div', 'folha-mes'); const rot = el('b', null, rotuloMes(mes)); rot.setAttribute('aria-live', 'polite');
    mesBox.append(redondo('Mês anterior', 'm15 6-6 6 6 6', () => { mes = andarMes(mes, -1); carregar(); }), rot, redondo('Próximo mês', 'm9 6 6 6-6 6', () => { mes = andarMes(mes, 1); carregar(); }));
    b.append(campo, mesBox);
    return b;
  }

  function lista() {
    const r = estado.resposta; const itens = (r && r.lancamentos) || [];
    const ponta = U.pontaDaLista(r ? r.total : 0, (r ? r.total : 0) + ((r && r.total === 1) ? ' despesa' : ' despesas'));
    if (pode('lancamentos_criar')) {
      const nova = U.botaoTitulo('Nova despesa', 'Nova despesa com este colaborador já escolhido', novaDespesa);
      nova.disabled = !pessoaId; ponta.append(nova);
    }
    const sec = U.secao('Despesas de ' + rotuloMes(mes), undefined, ponta);
    if (!pessoaId) { sec.append(U.vazio('Escolha o colaborador.', 'A lista mostra as despesas lançadas com ele como credor.')); return sec; }
    if (estado.carregando && !r) { sec.append(U.nota('Carregando as despesas…')); return sec; }
    if (estado.erro) {
      const erro = el('p', 'people-alert', estado.erro); erro.setAttribute('role', 'alert'); sec.append(erro);
      const tentar = el('button', 'btn secondary', 'Tentar de novo'); tentar.type = 'button'; tentar.onclick = carregar; sec.append(tentar);
      return sec;
    }
    const tabela = U.tabela([
      ['Vencimento', (l) => dataBr(l.dataVencimento)],
      ['Observação', (l) => l.observacao],
      ['Grupo', (l) => l.grupoNome || '—'],
      ['Situação', (l) => (l.dataPagamento ? 'Pago em ' + dataBr(l.dataPagamento) : 'Pendente')],
      ['Valor', (l) => reais(l.valorTotal), 'num'],
    ], itens, { aoClicar: (l) => window.CicluzLancamentos && window.CicluzLancamentos.editar('despesas', l.id), vazioTexto: 'Nenhuma despesa deste colaborador em ' + rotuloMes(mes) + '.' });
    sec.append(tabela);
    if (itens.length) {
      const total = el('p', 'despesas-colab-total'); total.setAttribute('role', 'status');
      total.append(el('span', null, 'Total do mês'), el('b', null, reais(r.valorTotal))); sec.append(total);
    }
    if (r && r.total > itens.length) sec.append(U.nota('Mostrando ' + itens.length + ' de ' + r.total + '. O total do mês considera todas.'));
    return sec;
  }

  function desenhar() {
    if (!tela) return;
    if (!podeDp()) { tela.body.replaceChildren(U.vazio(SEM_DP, 'Peça ao DP a permissão Ver colaboradores.')); return; }
    const gente = pessoas();
    const nota = U.nota('Hora extra, vale e adiantamento entram como despesa com o colaborador como credor e o valor já calculado. Atestado e advertência ficam em DES - Ocorrências.');
    tela.body.replaceChildren(barra(gente), nota, lista());
  }

  window.CicluzDespesasColaboradores = { abrir };
})();
