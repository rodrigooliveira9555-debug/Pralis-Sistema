/*
 * DES - Parâmetros do DP (Gestão de Pessoas, bloco 02), na moldura do site (04/12/2026, regra do Marco: tela nova também nasce no
 * desenho do site — cabeçalho na cor da origem com ícone e caminho, barra de baixo). Fica em Saídas · Despesas › Cadastros Geral
 * Colaboradores. Lê e grava no servidor (GET/POST /api/dp/parametros, DELETE /api/dp/parametros/:chave/:data); nada fica no aparelho.
 * Cada parâmetro é uma linha da lista do seu grupo; tocar abre a janela no padrão linha por linha: o histórico primeiro e, para quem
 * edita (dp_parametros_editar), a Nova vigência embaixo (Cancelar · Salvar). Regras e textos: dist/dp/parametros-regras.js (gerado
 * de servidor/shared/src/dp/parametros-definicoes.ts).
 */
(function () {
  'use strict';
  const U = window.CicluzComprasUI; const R = window.CicluzParametrosDpRegras;
  if (!U || !R) return;
  const { el, entrada } = U;
  const GRUPO = 'Cadastros Geral Colaboradores';
  const cores = () => ({ cor: U.corOrigem('despesas', '#ef4444'), corTexto: '#a11c1c' });
  const ICONE = '<path d="M4 6h9M17 6h3M4 12h3M11 12h9M4 18h11M19 18h1"/><circle cx="15" cy="6" r="2"/><circle cx="9" cy="12" r="2"/><circle cx="17" cy="18" r="2"/>';
  const SEM_CONEXAO = 'Não foi possível falar com o servidor. Confira a internet e tente de novo.';

  async function pedir(metodo, caminho, corpo) {
    try {
      const r = await fetch('/api/dp/parametros' + caminho, { method: metodo, credentials: 'same-origin', headers: { 'content-type': 'application/json' }, ...(corpo ? { body: JSON.stringify(corpo) } : {}) });
      let j = null; try { j = await r.json(); } catch (e) { /* resposta sem corpo */ }
      if (r.ok) return { ok: true, data: j && j.data };
      return { ok: false, status: r.status, codigo: (j && j.code) || '', erro: (j && j.title) || SEM_CONEXAO };
    } catch (e) { return { ok: false, status: 0, codigo: '', erro: 'Sem conexão com o servidor. Nada foi gravado.' }; }
  }
  const mensagem = (r) => (r.codigo === 'DP_PARAMETRO_DATA_REPETIDA' ? 'Já existe uma mudança nesta data. Escolha outra data.' : r.erro);

  let tela = null; let dados = null;

  function valorDe(item) {
    const def = R.definicaoParametroDp(item.chave);
    const atual = R.comUnidade(item.atual.valor, def.unidade) + (item.atual.vigenteDesde ? ' · desde ' + R.dataBr(item.atual.vigenteDesde) : ' · padrão (' + def.fonte + ')');
    return item.proxima ? atual + ' · muda para ' + R.comUnidade(item.proxima.valor, def.unidade) + ' em ' + R.dataBr(item.proxima.vigenteDesde) : atual;
  }

  /* Resumo do topo (10/12/2026, pedido do Marco: telas do DP mais ricas): as contas vêm de R.resumoDosParametros (shared, TS). */
  function resumo() {
    const r = R.resumoDosParametros(dados.parametros);
    const sec = U.secao('Resumo');
    const linhas = el('div', 'compras-lista');
    const alguns = (nomes) => (nomes.length <= 3 ? nomes.join(', ') : nomes.slice(0, 3).join(', ') + ' e mais ' + (nomes.length - 3));
    const numero = (valor, alerta) => { const b = el('b', alerta ? 'compras-alerta-texto' : null, String(valor)); return b; };
    linhas.append(
      U.linhaLista({ icone: ICONE, titulo: 'Parâmetros', detalhe: r.mudados + ' já mudaram do padrão · ' + r.noPadrao + ' no padrão da especificação', direita: numero(r.total, false) }),
      U.linhaLista({ icone: ICONE, titulo: 'Mudanças agendadas', detalhe: r.agendadas.length ? alguns(r.agendadas) : 'Nenhuma mudança marcada para depois de hoje.', direita: numero(r.agendadas.length, r.agendadas.length > 0) }),
      U.linhaLista({ icone: ICONE, titulo: 'Pedem confirmação', detalhe: r.paraConfirmar.length ? alguns(r.paraConfirmar) + ' (a definir com o Rodrigo, o jurídico ou o contador).' : 'Nenhum valor no padrão esperando confirmação.', direita: numero(r.paraConfirmar.length, r.paraConfirmar.length > 0) })
    );
    sec.append(linhas);
    return sec;
  }

  function desenhar() {
    if (!dados) return;
    const partes = [U.nota('Cada valor vale a partir de uma data. Mudar cria uma vigência nova e não altera o que já passou.' + (dados.podeEditar ? '' : ' Você só consulta: para mudar, peça a permissão "Editar parâmetros do DP".')), resumo()];
    R.GRUPOS_PARAMETRO_DP.forEach(([grupo, titulo]) => {
      const itens = dados.parametros.filter((p) => R.definicaoParametroDp(p.chave).grupo === grupo);
      if (!itens.length) return;
      const sec = U.secao(titulo, undefined, U.pontaDaLista(itens.length, itens.length + (itens.length === 1 ? ' parâmetro' : ' parâmetros')));
      if (R.ONDE_VALE_GRUPO && R.ONDE_VALE_GRUPO[grupo]) sec.append(el('p', 'profiles-note parametro-dp-onde', R.ONDE_VALE_GRUPO[grupo]));
      const linhas = el('div', 'compras-lista');
      itens.forEach((item) => {
        const def = R.definicaoParametroDp(item.chave);
        const estado = item.proxima ? 'Mudança agendada' : def.contador ? 'Validar com o contador' : R.pedeConfirmacao(item.chave, item.atual.vigenteDesde) ? 'A confirmar' : undefined;
        const linha = U.linhaLista({ icone: ICONE, titulo: def.rotulo, detalhe: valorDe(item), estado, aoClicar: () => abrirJanela(item.chave) });
        linha.setAttribute('aria-label', (dados.podeEditar ? 'Mudar ' : 'Histórico de ') + def.rotulo + ': ' + valorDe(item) + (estado ? '. ' + estado : ''));
        const selo = linha.querySelector('.account-list-state'); if (selo) selo.classList.add('compras-alerta-texto');
        linhas.append(linha);
      });
      sec.append(linhas);
      partes.push(sec);
    });
    tela.body.replaceChildren(...partes);
  }

  function estadoDeErro(r) {
    const semAcesso = r.status === 403;
    const aviso = el('p', 'people-alert', semAcesso ? 'Você não tem acesso aos parâmetros do DP. Peça a permissão "Ver colaboradores" ao administrador.' : r.erro);
    aviso.setAttribute('role', 'alert');
    tela.body.replaceChildren(aviso, ...(semAcesso ? [] : [U.botao('Tentar de novo', carregar, 'btn ghost')]));
  }

  async function carregar() {
    const espera = U.nota('Carregando…'); espera.setAttribute('role', 'status');
    tela.body.replaceChildren(espera);
    const r = await pedir('GET', '');
    if (!r.ok) { dados = null; estadoDeErro(r); return; }
    dados = r.data; desenhar();
  }

  function historico(item, def, aoMudar) {
    const { linha, quadro, secao } = window.CicluzTransferencias.pecas;
    const linhas = item.historico.map((v) => {
      const agendada = v.vigenteDesde > dados.hoje;
      const texto = el('span', 'parametro-dp-vigencia');
      const situacao = el('small', agendada ? 'compras-alerta-texto' : null, R.situacaoVigencia(v.vigenteDesde, dados.hoje, item.atual.vigenteDesde));
      texto.append(el('b', null, R.comUnidade(v.valor, def.unidade)), situacao, el('small', null, (v.motivo || 'Sem motivo') + ' · ' + v.criadoPor + ' em ' + R.dataBr(v.criadoEm.slice(0, 10))));
      const controles = [texto];
      if (dados.podeEditar && agendada) {
        controles.push(U.botao('Cancelar mudança', () => U.confirmar('Cancelar mudança', 'A mudança para ' + R.comUnidade(v.valor, def.unidade) + ' em ' + R.dataBr(v.vigenteDesde) + ' será cancelada. O valor de hoje continua valendo.', 'Sim, cancelar', async () => {
          const r = await pedir('DELETE', '/' + encodeURIComponent(item.chave) + '/' + v.vigenteDesde);
          if (!r.ok) return mensagem(r);
          dados = r.data; desenhar(); aoMudar(); U.avisar('Mudança cancelada.'); return undefined;
        }, cores()), 'btn ghost parametro-dp-cancelar'));
      }
      const l = linha(agendada ? 'Agendada' : 'Vigência', ...controles); l.dataset.iconeDe = 'Vigência'; return l;
    });
    const padrao = el('span', 'parametro-dp-vigencia');
    padrao.append(el('b', null, R.comUnidade(def.padrao, def.unidade)), el('small', null, item.atual.vigenteDesde ? 'padrão antes da primeira mudança' : 'padrão, valendo hoje'), el('small', null, def.fonte));
    const lp = linha('Padrão', padrao); lp.dataset.iconeDe = 'Vigência'; linhas.push(lp);
    return secao('Histórico', quadro(...linhas));
  }

  function abrirJanela(chave) {
    const item = dados && dados.parametros.find((p) => p.chave === chave); if (!item) return;
    const def = R.definicaoParametroDp(chave);
    let fechar = null;
    U.dialogo({
      titulo: def.rotulo, ...cores(), classe: 'compras-form-padrao transferencia-tela parametro-dp-janela', rotuloSalvar: 'Salvar',
      montar: (form, dlg) => {
        const { linha, linhaDe, quadro, secao, abreAoTocarNaLinha } = window.CicluzTransferencias.pecas;
        fechar = () => dlg.close();
        const repetido = dlg.querySelector('.compras-dialog-sub'); if (repetido) repetido.remove(); // o caminho já está no cabeçalho
        const corpo = el('div', 'transferencia-corpo');
        corpo.append(U.nota(def.ajuda + ' Fonte: ' + def.fonte + '.' + (def.contador ? ' Confirmar o percentual com o contador antes de descontar.' : '')), historico(item, def, () => fechar && fechar()));
        if (!dados.podeEditar) { form.append(corpo); return {}; }
        // A roleta de números do site (a mesma das Vagas previstas e dos Dias da transferência), presa aos limites do parâmetro.
        const roleta = U.roletaNumero({ rotulo: 'Valor (' + def.unidade + ')', titulo: def.rotulo, min: def.minimo, max: def.maximo, valor: String(item.atual.valor) });
        const linhaValor = linhaDe('Valor (' + def.unidade + ') *', roleta.input); linhaValor.append(roleta.painel); abreAoTocarNaLinha(linhaValor, roleta.input, roleta.painel); linhaValor.dataset.iconeDe = 'Número';
        const desde = U.campoData({ rotulo: 'A partir de *', valor: dados.hoje });
        const motivo = entrada('text', '', { maxLength: 300, placeholder: 'Ex.: acordo coletivo de 2027', autocomplete: 'off' });
        motivo.dataset.textoLivre = '1'; // frase livre: o site não põe maiúscula em cada palavra
        const linhaData = abreAoTocarNaLinha(linha('A partir de *', desde.caixa, desde.painel), desde.input, desde.painel); linhaData.dataset.iconeDe = 'Data';
        corpo.append(secao('Nova vigência', quadro(
          linhaValor,
          linhaData,
          linhaDe('Motivo *', motivo)
        )), U.nota('De ' + def.minimo + ' a ' + def.maximo + ' ' + def.unidade + '. A data é hoje ou depois: o passado não muda.'));
        form.append(corpo);
        return { valor: roleta.input, desde, motivo };
      },
      salvar: dados.podeEditar ? async (c) => {
        const numero = Number(c.valor.value);
        if (c.valor.value.trim() === '' || !Number.isInteger(numero) || numero < def.minimo || numero > def.maximo) return 'Use um número inteiro de ' + def.minimo + ' a ' + def.maximo + '.';
        if (c.desde.input.value && !c.desde.valor()) return 'Confira a data: use DD/MM/AA.';
        const desde = c.desde.valor();
        if (!desde || desde < dados.hoje) return 'A nova vigência começa hoje ou depois: o passado não muda.';
        if (c.motivo.value.trim().length < 3) return 'Diga o motivo da mudança.';
        const r = await pedir('POST', '', { chave: item.chave, valor: numero, vigenteDesde: desde, motivo: c.motivo.value.trim() });
        if (!r.ok) return mensagem(r);
        dados = r.data; desenhar(); U.avisar(def.rotulo + ': nova vigência gravada.'); return undefined;
      } : undefined,
    });
  }

  function abrir() {
    if (!tela) tela = U.criarTela({ id: 'parametros-dp', titulo: 'DES - Parâmetros do DP', caminho: 'Saídas · Despesas / ' + GRUPO + ' / DES - Parâmetros do DP', icone: 'cadastro', voltar: () => menuBack(2, GRUPO)(), ...cores() });
    tela.ativar();
    carregar();
  }
  window.showParametrosDp = abrir;
})();
