/*
 * Configurações → Empresa → Feriados (01/12/2026, pedido do Washington): o cadastro de feriados da empresa. É GERAL: não é de colaborador nem de escala.
 * As datas são digitadas aqui (a plataforma não traz lista). Cancelar não apaga o registro; o feriado só deixa de valer.
 * Os dados continuam no armazenamento do módulo de escalas (CicluzJornada: feriados, salvarFeriado, cancelarFeriado), onde já estavam: sem migração.
 * Quem lê: DES - Escala Individual (marca o dia) e a Abertura de Caixa (usa a faixa "Feriado" de Horários Empresa no dia do feriado).
 * A janela segue o padrão linha por linha da Nova Transferência. Regras em feriados-dominio.js (testadas).
 */
(function () {
  'use strict';
  const A = window.CicluzAcessos; const U = window.CicluzComprasUI; const F = window.CicluzFeriadosDominio;
  if (!A || !U || !F) return;
  const { el, entrada } = U;
  const cores = { cor: A.COR, corTexto: A.COR_TEXTO };
  const J = () => window.CicluzJornada;
  const lista = () => (J() ? J().feriados() : []);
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
        const r = J().salvarFeriado(novo);
        if (!r.ok) return r.erro || 'Não foi possível salvar. Tente de novo.';
        U.avisar('Feriado salvo.'); render(); return undefined;
      },
    });
  }
  function cancelar(item) {
    U.confirmar('Cancelar feriado', item.name + ' em ' + dataBR(item.date) + ' deixa de valer. O registro não é apagado.', 'Cancelar feriado', () => {
      if (!J().cancelarFeriado(item.id)) return 'Não foi possível cancelar. Tente de novo.';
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
    const itens = F.ordenados(lista());
    const porAno = new Map();
    itens.forEach((x) => { const ano = x.date.slice(0, 4); if (!porAno.has(ano)) porAno.set(ano, []); porAno.get(ano).push(x); });
    const topo = U.secao('Feriados', undefined, U.pontaDaLista(itens.length, textoDoContador(itens.length)));
    topo.querySelector('.compras-secao-cab h3').replaceChildren(U.botaoTitulo('Novo Feriado', 'Cadastrar um feriado', () => editar(null)));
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
    tela.body.replaceChildren(U.nota('Datas que a empresa trata como feriado, digitadas aqui: a plataforma não traz lista de feriados. Valem para a empresa toda; a Escala Individual marca o dia e a Abertura de Caixa usa a faixa "Feriado" de Horários Empresa.'), topo, ...vazio, ...anos);
  }
  function abrir() {
    if (!tela) tela = A.criarTela({ id: 'acessos-feriados', titulo: 'Feriados', tela: 'feriados' });
    tela.ativar();
    render();
  }
  /**
   * Carga inicial de 2026 a 2030 (Brasil, Minas Gerais, Zona da Mata, Juiz de Fora; acessos/feriados-carga.js): só ACRESCENTA o que falta. Uma vez por navegador (a marca
   * guarda que já rodou, então o feriado que alguém cancelar não volta); rodar de novo à mão, por cadastrarModelo(), também não duplica nem mexe no que existe.
   */
  const MARCA_CARGA = 'cicluz-feriados-carga-2026-2030-v1';
  function cadastrarModelo() {
    const C = window.CicluzFeriadosCarga; const j = J();
    if (!C || !j || !j.incluirFeriados) return { ok: false, erro: 'Feriados ainda não carregaram.', incluidos: 0, ignorados: 0 };
    const r = j.incluirFeriados(C.LOTE, 'carga-2026-2030');
    if (r.ok) render();
    return r;
  }
  function aplicarCargaInicial() {
    try {
      if (localStorage.getItem(MARCA_CARGA)) return;
      const r = cadastrarModelo();
      if (r.ok) localStorage.setItem(MARCA_CARGA, new Date().toISOString());
    } catch (e) { /* sem armazenamento: a carga não roda e nada se perde */ }
  }
  // As escalas (schedules.js) e a carga já carregaram antes deste arquivo; se não, espera a página montar.
  if (J() && J().incluirFeriados && window.CicluzFeriadosCarga) aplicarCargaInicial(); else window.addEventListener('DOMContentLoaded', aplicarCargaInicial);
  A.registrar('feriados', abrir);
  window.CicluzFeriados = { abrir, novo: () => editar(null), cadastrarModelo };
})();
