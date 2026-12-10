/*
 * Saídas · Despesas › API › DES - API Dados Contábeis TNP / Contabilidade Conplus.
 * A tela é do S2 (cabeçalho com o caminho, barra de baixo, Voltar para Saídas › API), igual às outras telas de API
 * (Marco, 04/12/2026: "a tela certa é assim", apontando VND - API Cartões HORA / Stone). O conteúdo é a área ConPlus
 * em React + TypeScript (servidor/telas/src/paginas/conplus), com os dados no servidor: o S2 importa
 * /novo/embutida/conplus.js e monta a área no corpo da tela, numa sombra (Shadow DOM) que separa os dois estilos.
 */
(function () {
  'use strict';
  const U = window.CicluzComprasUI;
  if (!U) return;
  const { el } = U;
  U.ICONES.conplus = '<path d="M7 3h7l5 5v13H7z"/><path d="M14 3v5h5M10 13h6M10 17h6"/><path d="M3 9h4M3 13h4M3 17h4"/>';
  const TITULO = 'DES - API Dados Contábeis TNP / Contabilidade Conplus';
  const COR = '#ef4444';
  const COR_TEXTO = '#9c1c1c';
  const MODULO = '/novo/embutida/conplus.js';
  let tela = null;
  let desmontar = null;

  function falhou() {
    const aviso = el('div', 'compras-vazio');
    aviso.setAttribute('role', 'alert');
    aviso.append(el('b', null, 'Não foi possível abrir a área ConPlus'), el('span', null, 'Confira a internet e tente de novo.'));
    aviso.append(U.botao('Tentar de novo', () => montar()));
    tela.body.replaceChildren(aviso);
  }

  async function montar() {
    if (desmontar) { desmontar(); desmontar = null; }
    const carregando = el('p', 'compras-vazio', 'Carregando…');
    carregando.setAttribute('role', 'status');
    tela.body.replaceChildren(carregando);
    try {
      const modulo = await import(MODULO);
      const caixa = el('div', 'conplus-embutida');
      tela.body.replaceChildren(caixa);
      desmontar = modulo.montar(caixa);
    } catch (e) {
      console.error('ConPlus:', e);
      falhou();
    }
  }

  function abrir() {
    if (!tela) {
      tela = U.criarTela({
        id: 'conplus-view', titulo: TITULO, caminho: 'Saídas · Despesas / Custos / API / ' + TITULO, icone: 'conplus',
        voltar: () => openSection(sections[2][0], 'API', 'tree', COR), cor: COR, corTexto: COR_TEXTO, classe: 'conplus-view',
      });
    }
    tela.ativar();
    // Monta de novo a cada abertura: códigos, contratos e eventos vêm frescos do servidor.
    montar();
  }

  window.CicluzConplus = {
    cards: () => [[TITULO, 'Troca com o DP da ConPlus por arquivo: admissão, eventos do mês, códigos, colaboradores e retorno', 'conplus:area']],
    abrir,
  };
})();
