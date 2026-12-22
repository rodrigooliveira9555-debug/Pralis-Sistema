/*
 * Peças de cadastro que o VND - Clientes (e o bloco do assinante, acessos/empresa-pecas.js) ainda usam: as máscaras, o campo de aniversário e
 * as linhas do contrato. A tela de Fornecedores que morava aqui é React (/novo/fornecedores, servidor/telas/src/paginas/compras-empresa/;
 * migração, 22/12/2026), com os dados pessoais cifrados no servidor. Sai de vez quando o cadastro de clientes for para o /novo.
 */
(function () {
  'use strict';
  const D = window.CicluzComprasDominio;
  const U = window.CicluzComprasUI;
  const { el, entrada } = U;

  /* ---------- Máscaras ---------- */
  function mascaraDocumento(v) {
    const d = D.digitos(v).slice(0, 14);
    if (d.length <= 11) return d.replace(/(\d{3})(\d)/, '$1.$2').replace(/(\d{3})(\d)/, '$1.$2').replace(/(\d{3})(\d{1,2})$/, '$1-$2');
    return d.replace(/^(\d{2})(\d)/, '$1.$2').replace(/^(\d{2})\.(\d{3})(\d)/, '$1.$2.$3').replace(/\.(\d{3})(\d)/, '.$1/$2').replace(/(\d{4})(\d)/, '$1-$2');
  }
  function mascaraTelefone(v) {
    const d = D.digitos(v).slice(0, 11);
    if (d.length <= 2) return d;
    if (d.length <= 6) return '(' + d.slice(0, 2) + ') ' + d.slice(2);
    if (d.length <= 10) return '(' + d.slice(0, 2) + ') ' + d.slice(2, 6) + '-' + d.slice(6);
    return '(' + d.slice(0, 2) + ') ' + d.slice(2, 7) + '-' + d.slice(7);
  }
  const dataBR = (iso) => (iso ? window.CicluzDateFields.display(iso) : '');
  const nomeDe = (lista, id) => (lista.find(([x]) => x === id) || [])[1] || '';
  /** Linhas [rótulo, valor] do contrato, só as preenchidas. */
  function linhasContrato(c) {
    const sm = c.salarioMinimo;
    const rec = c.recorrencia === 'personalizado' ? 'Personalizado — ' + (D.resumoRecorrenciaPersonalizada(c.recorrenciaPersonalizada) || 'a configurar')
      : c.recorrencia === 'compra-mensal' ? 'Compra Mensal' + (D.resumoTermino(c.terminoMensal) ? ', ' + D.resumoTermino(c.terminoMensal) : '') : nomeDe(D.RECORRENCIAS_CLIENTE, c.recorrencia);
    const dinheiro = c.formaPagamento === 'dinheiro';
    return [
      ['Cliente mensal', c.clienteMensal ? 'Sim — período do dia 1 ao último dia do mês' : ''],
      ['Tipo de contrato', c.modeloNome ? c.modeloNome + (c.modeloVersao ? ' (versão ' + c.modeloVersao + ')' : '') : ''],
      ['Forma de pagamento', nomeDe(D.FORMAS_PAGAMENTO_CONTRATO, c.formaPagamento)],
      c.clienteMensal ? ['Vencimento', 'Todo dia ' + D.CLIENTE_MENSAL.vencimentoDia] : dinheiro ? ['Dia de pagamento', 'Toda sexta-feira'] : ['Vencimento', dataBR(c.vencimentoData) || (Number.isInteger(c.vencimentoDia) ? 'Todo dia ' + c.vencimentoDia : '')],
      ['Recorrência', rec],
      ['Valor', Number.isInteger(c.valorCentavos) ? D.resumoValorRecorrencia(c.valorCentavos, c.recorrencia).replace(/\.$/, '') : ''],
      ['Referência do salário mínimo', sm && sm.ativo && typeof sm.percentual === 'number' && !Number.isNaN(sm.percentual) ? String(sm.percentual).replace('.', ',') + '% do salário mínimo' : ''],
      ['Vigência', [dataBR(c.inicio), dataBR(c.fim)].filter(Boolean).join(' a ')],
      ['Reajuste', c.reajuste ? nomeDe(D.REAJUSTES_CONTRATO, c.reajuste) + (c.reajuste === 'percentual' && typeof c.reajustePercentual === 'number' && !Number.isNaN(c.reajustePercentual) ? ' de ' + String(c.reajustePercentual).replace('.', ',') + '%' : '') : ''],
    ].filter(([, v]) => v);
  }

  /**
   * Data de aniversário: dia e mês, sem ano, num campo só (pedido do Rodrigo, 17/11/2026; substitui os dois seletores de
   * 16/11). O campo tem a máscara DD/MM para digitar e, ao tocar nele ou no botão do calendário, abre um painel com os
   * meses e os dias (painel cinza, opções brancas, a escolhida na cor do menu): escolhe-se o mês e o dia e o painel fecha.
   * O campo mostra "25/jan". valor() devolve "MM-DD", '' quando nada foi escolhido, ou
   * o formato antigo (AAAA-MM) intacto enquanto a pessoa não mexer; escolha pela metade segue incompleta para a
   * validação recusar. rotulo: o nome do campo (um " *" no fim marca obrigatório).
   */
  const MESES_LONGOS = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];
  const MESES_CURTOS = D.MESES_ABREVIADOS;
  const DIAS_DO_MES = [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  function seletoresAniversario(valorInicial, { rotulo = 'Aniversário' } = {}) {
    const p = D.aniversarioPartes(valorInicial);
    let dia = p.dia; let mes = p.mes; let mexeu = false;
    const nomeCampo = rotulo.endsWith(' *') ? rotulo.slice(0, -2) : rotulo;
    // O campo mostra o dia e o mês abreviado ("25/jan"); enquanto a pessoa digita os números, mostra os números.
    const escrito = () => (dia && mes && MESES_CURTOS[Number(mes) - 1] ? dia + '/' + MESES_CURTOS[Number(mes) - 1] : dia || mes ? (dia || '') + (mes ? '/' + mes : '') : '');
    const input = entrada('text', dia && mes ? escrito() : '', { inputMode: 'numeric', placeholder: 'DD/MM', maxLength: 6, autocomplete: 'off' });
    input.setAttribute('aria-label', nomeCampo);
    input.dataset.textoLivre = '1'; // "25/jan" não é nome: fica fora das maiúsculas automáticas
    const botaoPainel = el('button', 'shortcut-circle compras-redondo');
    botaoPainel.type = 'button'; botaoPainel.title = 'Escolher o dia e o mês'; botaoPainel.setAttribute('aria-label', nomeCampo + ': escolher o dia e o mês');
    botaoPainel.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 6h16v14H4zM4 10h16M8 3v4M16 3v4"/></svg>';
    const caixa = el('div', 'compras-aniv-campo'); caixa.append(input, botaoPainel);
    const painel = el('div', 'compras-escolha-painel compras-aniv-painel'); painel.setAttribute('role', 'dialog'); painel.setAttribute('aria-label', nomeCampo + ': dia e mês');
    const gradeMes = el('div', 'compras-grade-escolha em-4'); const gradeDia = el('div', 'compras-grade-escolha em-7');
    // Ordem do campo: primeiro o dia, depois o mês (pedido do Rodrigo, 17/11/2026).
    const rotuloDia = el('span', 'compras-rotulo', 'Dia'); const rotuloMes = el('span', 'compras-rotulo', 'Mês');
    painel.append(rotuloDia, gradeDia, rotuloMes, gradeMes);
    // Segundo modelo (Rodrigo, 10/12/2026; só na folha): a roleta, uma coluna para o dia e outra para o mês, que se arrastam.
    const doisDig = (n) => String(n).padStart(2, '0');
    const roleta = U.roletaDeColunas([
      { titulo: 'Dia', valores: Array.from({ length: 31 }, (_, i) => doisDig(i + 1)), nome: (v) => 'Dia ' + Number(v), pegar: () => dia, por: (v) => { dia = v; mexeu = true; pelaMetade = false; } },
      { titulo: 'Mês', valores: MESES_CURTOS.map((_, i) => doisDig(i + 1)), textos: MESES_CURTOS, nome: (v) => MESES_LONGOS[Number(v) - 1], pegar: () => mes,
        por: (v) => { mes = v; mexeu = true; pelaMetade = false; const t = DIAS_DO_MES[Number(v) - 1] || 31; if (dia && Number(dia) > t) dia = doisDig(t); },
        aoTocar: () => { if (dia) { fechar(); return true; } return false; } },
    ], { aoMudar: () => { pintar(); roleta.marcar(); }, aoEnter: () => fechar() });
    const vistaRoleta = el('div', 'compras-aniv-roleta'); vistaRoleta.append(roleta.cabecalho, roleta.rodas); vistaRoleta.hidden = true;
    painel.append(vistaRoleta);
    const aplicarModo = () => {
      const naRoleta = painel.classList.contains('compras-folha') && U.modoData() === 'roleta';
      [rotuloDia, gradeDia, rotuloMes, gradeMes].forEach((e) => { e.hidden = naRoleta; }); vistaRoleta.hidden = !naRoleta;
      if (naRoleta) { roleta.marcar(); roleta.posicionar(); }
    };
    const abrir = U.flutuante(caixa, painel, { cabecalhoExtra: U.botoesModoData(aplicarModo), aoAbrir: aplicarModo });
    const resumo = el('small', 'profiles-note'); resumo.setAttribute('aria-live', 'polite');
    const no = el('div', 'compras-campo compras-aniv');
    no.append(el('span', 'compras-rotulo', rotulo), caixa, painel, resumo);
    U.iconarLinhas(no); // o ícone da linha, como nas outras linhas de campo
    let pelaMetade = false; // digitou só parte de DD/MM
    const valor = () => {
      if (dia && mes) return mes + '-' + dia;
      if (pelaMetade) return '-' + dia;
      if (!dia && !mes) return '';
      if (p.legado && !mexeu) return String(valorInicial);
      return mes + '-' + dia;
    };
    const celula = (texto, marcado, nome, aoTocar) => {
      const b = el('button', 'compras-grade-celula', texto);
      b.type = 'button'; b.setAttribute('aria-pressed', String(marcado)); b.setAttribute('aria-label', nome); b.onclick = aoTocar;
      return b;
    };
    function pintar(escreve = true) {
      if (escreve) input.value = escrito();
      const v = valor();
      // Só o dia ou só o mês não vale (Rodrigo, 11/12/2026): o campo fica inválido na hora e o aviso aparece embaixo da linha.
      const erro = D.aniversarioRuim(v);
      resumo.textContent = erro ? '' : dia && mes ? Number(dia) + ' de ' + MESES_LONGOS[Number(mes) - 1].toLowerCase() : '';
      U.avisoNoCampo(no, erro); input.setCustomValidity(erro);
      if (erro) input.setAttribute('aria-invalid', 'true'); else input.removeAttribute('aria-invalid');
      gradeMes.replaceChildren(...MESES_CURTOS.map((m, i) => { const n = String(i + 1).padStart(2, '0'); return celula(m, n === mes, MESES_LONGOS[i], () => { mes = n; mexeu = true; pelaMetade = false; pintar(); if (dia && !D.aniversarioRuim(valor())) fechar(); }); }));
      const total = mes ? DIAS_DO_MES[Number(mes) - 1] || 31 : 31;
      gradeDia.replaceChildren(...Array.from({ length: total }, (_, i) => { const n = String(i + 1).padStart(2, '0'); return celula(String(i + 1), n === dia, 'Dia ' + (i + 1), () => { dia = n; mexeu = true; pelaMetade = false; pintar(); if (mes) fechar(); }); }));
    }
    // Na folha (piloto do cadastro de cliente): o dia e o mês escolhidos ficam à vista, marcados, por um instante antes de fechar.
    let pausa = null;
    const fechar = () => { if (painel.classList.contains('compras-folha') && !pausa) { pausa = setTimeout(() => { pausa = null; if (!painel.hidden) fecharJa(); }, 280); return; } if (!pausa) fecharJa(); };
    const fecharJa = () => { abrir(false); input.focus(); input.dispatchEvent(new Event('change', { bubbles: true })); };
    // Máscara DD/MM: só números; a barra entra sozinha depois do dia.
    input.addEventListener('input', () => {
      const d = input.value.split('').filter((c) => c >= '0' && c <= '9').join('').slice(0, 4);
      input.value = d.length > 2 ? d.slice(0, 2) + '/' + d.slice(2) : d;
      // Com os 4 dígitos, vale; pela metade, fica incompleto (a validação recusa) sem trocar o que a pessoa vê.
      dia = d.length >= 2 ? d.slice(0, 2) : ''; mes = d.length === 4 ? d.slice(2) : '';
      mexeu = true; pelaMetade = d.length > 0 && d.length < 4;
      // Completo e com mês que existe: troca os números do mês pela abreviação.
      pintar(d.length === 4 && Boolean(MESES_CURTOS[Number(mes) - 1]));
    });
    input.addEventListener('click', () => abrir(true));
    input.addEventListener('keydown', (e) => { if (e.key === 'ArrowDown') { e.preventDefault(); abrir(true); } });
    botaoPainel.addEventListener('click', () => abrir(painel.hidden));
    pintar();
    return { no, valor, input };
  }

  window.CicluzComprasCadastros = { mascaraTelefone, mascaraDocumento, seletoresAniversario, linhasContrato };
})();
