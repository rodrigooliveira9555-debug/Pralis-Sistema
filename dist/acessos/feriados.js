/*
 * Configurações → Empresa → Feriados (01/12/2026, pedido do Washington): o cadastro de feriados da empresa. É GERAL: não é de colaborador nem de escala.
 * As datas são digitadas aqui (a plataforma não traz lista). Cancelar não apaga o registro; o feriado só deixa de valer.
 * Dados: cicluz-compras-v1.feriadosEmpresa (os dados da empresa, junto de Horários Empresa). Os feriados do DES - Escala Individual são OUTRA lista (cicluz-jornadas-v1.holidays), só da escala.
 * Quem lê: a Abertura de Caixa e a Vendas dos PDVs (a faixa "Feriado" de Horários Empresa ou do horário do caixa no dia do feriado).
 * A janela segue o padrão linha por linha da Nova Transferência. Regras em feriados-dominio.js (testadas).
 */
(function () {
  'use strict';
  const A = window.CicluzAcessos; const U = window.CicluzComprasUI; const F = window.CicluzFeriadosDominio;
  if (!A || !U || !F) return;
  const { el, entrada } = U;
  const cores = { cor: A.COR, corTexto: A.COR_TEXTO };
  const S = window.CicluzComprasDados;
  const lista = () => (S && S.dados && Array.isArray(S.dados.feriadosEmpresa) ? S.dados.feriadosEmpresa : []);
  const ativosDaEmpresa = () => F.ordenados(lista());
  /** O feriado da empresa numa data 'AAAA-MM-DD' (ou null): a Abertura de Caixa e a Vendas dos PDVs leem por aqui. */
  const feriadoEm = (iso) => F.noDia(lista(), iso);
  /** Grava (cria ou edita) um feriado da empresa. Devolve { ok } ou { ok: false, erro }. */
  function salvarFeriado({ id, date, name }) {
    const msg = F.validar({ date, name }, lista(), id); if (msg) return { ok: false, erro: msg };
    const nm = String(name).trim(); const at = S.agoraIso();
    const ok = S.transacao((d) => {
      if (!Array.isArray(d.feriadosEmpresa)) d.feriadosEmpresa = [];
      if (id) { const x = d.feriadosEmpresa.find((y) => y.id === id && !y.cancelledAt); if (!x) throw new Error('id'); x.date = date; x.name = nm; x.updatedAt = at; }
      else d.feriadosEmpresa.push({ id: S.novoId('fe'), date, name: nm, createdAt: at });
    });
    return ok ? { ok: true } : { ok: false, erro: 'Não foi possível salvar. Tente de novo.' };
  }
  /** Cancela (não apaga): o registro fica com cancelledAt. */
  const cancelarFeriado = (id) => S.transacao((d) => { const x = (d.feriadosEmpresa || []).find((y) => y.id === id && !y.cancelledAt); if (!x) throw new Error('id'); x.cancelledAt = S.agoraIso(); });
  const dataBR = (iso) => window.CicluzDateFields.display(iso);
  const diaDaSemana = (iso) => { const H = window.CicluzHorariosEmpresaDominio; return H && F.dataValida(iso) ? H.nomeDoDia(String(new Date(iso + 'T12:00:00').getDay())) : ''; };
  const CALENDARIO = '<rect x="3" y="4" width="18" height="17" rx="2"/><path d="M8 2v4M16 2v4M3 10h18"/>';

  function editar(item) {
    const { linha, quadro, secao, abreAoTocarNaLinha, linhaDe } = window.CicluzTransferencias.pecas;
    U.dialogo({
      titulo: item ? 'Editar feriado' : 'Novo feriado', ...cores, classe: 'compras-form-padrao transferencia-tela', rotuloSalvar: 'Salvar',
      montar: (form, dlg) => {
        const repetido = dlg.querySelector('.compras-dialog-sub'); if (repetido) repetido.remove(); // o caminho já está no cabeçalho
        const data = U.campoData({ rotulo: 'Data do feriado *', valor: item ? item.date : '' });
        const nome = entrada('text', item ? item.name : '', { placeholder: 'Ex.: Natal', maxLength: 60, autocomplete: 'off' });
        const linhaData = abreAoTocarNaLinha(linha('Data do feriado *', data.caixa, data.painel), data.input, data.painel);
        const corpo = el('div', 'transferencia-corpo');
        corpo.append(secao('Feriado', quadro(linhaData, linhaDe('Nome do feriado *', nome))),
          U.nota('O feriado vale para a empresa toda. Em Horários Empresa, a faixa "Feriado" é a que a Abertura de Caixa usa nesta data.'));
        form.append(corpo);
        return { data, nome };
      },
      salvar: (c) => {
        if (c.data.input.value && !c.data.valor()) return 'Confira a data: use DD/MM/AA.';
        const novo = { id: item ? item.id : undefined, date: c.data.valor() || '', name: c.nome.value.trim() };
        const falta = F.validar(novo, lista(), novo.id); if (falta) return falta;
        const r = salvarFeriado(novo);
        if (!r.ok) return r.erro || 'Não foi possível salvar. Tente de novo.';
        U.avisar('Feriado salvo.'); render(); return undefined;
      },
    });
  }
  function cancelar(item) {
    U.confirmar('Cancelar feriado', item.name + ' em ' + dataBR(item.date) + ' deixa de valer. O registro não é apagado.', 'Cancelar feriado', () => {
      if (!cancelarFeriado(item.id)) return 'Não foi possível cancelar. Tente de novo.';
      U.avisar('Feriado cancelado.'); render(); return undefined;
    }, cores);
  }

  let tela = null;
  /** Os anos abertos (o agrupador de cada ano): começa só com o ano de hoje; o que o usuário abre ou fecha fica enquanto a tela estiver aberta. */
  const abertos = new Set([String(new Date().getFullYear())]);
  const SETA_ABERTA = '<path d="m6 15 6-6 6 6"/>'; const SETA_FECHADA = '<path d="m6 9 6 6 6-6"/>';
  const textoDoContador = (n, ano) => n + (n === 1 ? ' feriado' : ' feriados') + (ano ? ' em ' + ano : ' cadastrados');
  /** Uma linha de feriado: nome; data e dia da semana. */
  function linhaDoFeriado(x, linhas) {
    return U.linhaLista({
      icone: CALENDARIO, titulo: x.name, detalhe: dataBR(x.date) + (diaDaSemana(x.date) ? ' · ' + diaDaSemana(x.date) : ''),
      acoes: { rotulo: x.name, lista: linhas, aoEditar: () => editar(x), aoExcluir: () => cancelar(x) },
    });
  }
  /** A lista por ano (01/12/2026, Washington): uma seção por ano, do mais antigo para o mais novo, cada uma com a quantidade de feriados do ano. */
  function render() {
    if (!tela) return;
    const itens = ativosDaEmpresa();
    const porAno = new Map();
    itens.forEach((x) => { const ano = x.date.slice(0, 4); if (!porAno.has(ano)) porAno.set(ano, []); porAno.get(ano).push(x); });
    const topo = U.faixaDaLista(U.secao('Feriados'), { botoes: [U.botaoTitulo('Novo Feriado', 'Cadastrar um feriado', () => editar(null))], quantidade: itens.length, descricao: textoDoContador(itens.length) });
    if (itens.length && ![...porAno.keys()].some((a) => abertos.has(a))) abertos.add([...porAno.keys()][0]); // nunca tudo fechado sem o usuário ter fechado
    const anos = [...porAno.entries()].map(([ano, doAno]) => {
      const seta = el('button', 'shortcut-circle compras-redondo'); seta.type = 'button';
      const ponta = U.pontaDaLista(doAno.length, textoDoContador(doAno.length, ano)); ponta.append(seta); // contador e seta juntos, na ponta direita
      const sec = U.secao(ano, undefined, ponta);
      const linhas = el('div', 'compras-lista');
      doAno.forEach((x) => linhas.append(linhaDoFeriado(x, linhas)));
      /** O agrupador do ano: a seta no fim do cabeçalho abre e fecha as linhas (tocar no título também). */
      const pintar = () => {
        const aberto = abertos.has(ano); const r = (aberto ? 'Recolher ' : 'Expandir ') + ano;
        seta.innerHTML = U.svg(aberto ? SETA_ABERTA : SETA_FECHADA); seta.title = r; seta.setAttribute('aria-label', r); seta.setAttribute('aria-expanded', String(aberto));
        if (aberto) sec.append(linhas); else linhas.remove();
      };
      const alternar = () => { if (abertos.has(ano)) abertos.delete(ano); else abertos.add(ano); pintar(); };
      // O clique na seta NÃO sobe para o cabeçalho: pintar() troca o desenho dela no meio do clique, e o cabeçalho (que também alterna) contaria o mesmo toque de novo e o desfaria.
      seta.onclick = (e) => { e.stopPropagation(); alternar(); };
      sec.querySelector('.compras-secao-cab').addEventListener('click', alternar);
      pintar();
      return sec;
    });
    const vazio = itens.length ? [] : [U.vazio('Nenhum feriado cadastrado.', 'Cadastre a data e o nome de cada feriado da empresa.')];
    tela.body.replaceChildren(U.infoDaLista(topo, 'Datas que a empresa trata como feriado, digitadas aqui: a plataforma não traz lista de feriados. Valem para a empresa toda: a Abertura de Caixa e a Vendas dos PDVs usam a faixa "Feriado" no dia. Os feriados do DES - Escala Individual são outra lista, só da escala.', 'acessos-feriados'), ...vazio, ...anos);
  }
  function abrir() {
    if (!tela) { tela = A.criarTela({ id: 'acessos-feriados', titulo: 'Feriados', tela: 'feriados' }); U.topoDoCartao(tela.view); } // padrão de referência do Design System (13/12/2026)
    tela.ativar();
    render();
  }
  /**
   * Carga inicial de 2026 a 2030 (Brasil, Minas Gerais, Zona da Mata, Juiz de Fora; acessos/feriados-carga.js): só ACRESCENTA o que falta, nos dados da empresa. Uma vez por navegador
   * (a marca guarda que já rodou, então o feriado que alguém cancelar não volta); rodar de novo à mão, por cadastrarModelo(), também não duplica nem mexe no que existe.
   */
  const MARCA_CARGA = 'cicluz-feriados-carga-2026-2030-v1';
  function cadastrarModelo() {
    const C = window.CicluzFeriadosCarga;
    if (!C || !S) return { ok: false, erro: 'Feriados ainda não carregaram.', incluidos: 0, ignorados: 0 };
    const novos = C.faltantes(lista(), C.LOTE); const ignorados = C.LOTE.length - novos.length;
    if (!novos.length) return { ok: true, incluidos: 0, ignorados };
    const at = S.agoraIso();
    const ok = S.transacao((d) => { if (!Array.isArray(d.feriadosEmpresa)) d.feriadosEmpresa = []; novos.forEach((n) => d.feriadosEmpresa.push({ id: S.novoId('fe'), date: n.date, name: n.name, createdAt: at, origem: 'carga-2026-2030' })); });
    if (!ok) return { ok: false, erro: 'Não foi possível salvar neste navegador.', incluidos: 0, ignorados };
    render();
    return { ok: true, incluidos: novos.length, ignorados };
  }
  function aplicarCargaInicial() {
    try {
      if (localStorage.getItem(MARCA_CARGA)) return;
      const r = cadastrarModelo();
      if (r.ok) localStorage.setItem(MARCA_CARGA, new Date().toISOString());
    } catch (e) { /* sem armazenamento: a carga não roda e nada se perde */ }
  }
  /**
   * Separação das duas listas (01/12/2026, Washington): até aqui os feriados da empresa moravam nas escalas (cicluz-jornadas-v1.holidays). Copia para os dados da empresa o que ainda não está
   * lá (planoDeSeparacao) e tira das escalas só os registros da carga de 2026 a 2030. O que o DES já tinha continua no DES. Uma vez por aparelho; só marca como feito se tudo deu certo.
   */
  const MARCA_SEPARACAO = 'cicluz-feriados-separados-v1';
  function separarDoDes() {
    try {
      if (localStorage.getItem(MARCA_SEPARACAO)) return null;
      const J = window.CicluzJornada; if (!J || !J.feriadosParaMigrar || !S) return null;
      const plano = F.planoDeSeparacao(J.feriadosParaMigrar(), lista());
      if (plano.copiar.length && !S.transacao((d) => { if (!Array.isArray(d.feriadosEmpresa)) d.feriadosEmpresa = []; plano.copiar.forEach((h) => d.feriadosEmpresa.push({ ...h })); })) return null;
      if (plano.retirarIds.length && !J.retirarFeriados(plano.retirarIds)) return null;
      localStorage.setItem(MARCA_SEPARACAO, new Date().toISOString());
      return { copiados: plano.copiar.length, retirados: plano.retirarIds.length };
    } catch (e) { return null; }
  }
  // As escalas (dp/react/telas-dp.js) e a carga já carregaram antes deste arquivo; se não, espera a página montar. A separação vem antes da carga.
  const rodar = () => { separarDoDes(); aplicarCargaInicial(); };
  if (window.CicluzJornada && window.CicluzJornada.feriadosParaMigrar && window.CicluzFeriadosCarga) rodar(); else window.addEventListener('DOMContentLoaded', rodar);
  A.registrar('feriados', abrir);
  window.CicluzFeriados = { abrir, novo: () => editar(null), cadastrarModelo, feriadoEm, ativos: ativosDaEmpresa, separarDoDes };
})();
