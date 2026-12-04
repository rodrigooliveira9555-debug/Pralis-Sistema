/*
 * DES - Quadro de Lotação (Gestão de Pessoas, bloco 03b), na moldura do site (04/12/2026, regra do Marco: tela nova também nasce no
 * desenho do site). Fica em Saídas · Despesas › Relatórios. Só leitura: vagas previstas × pessoas em cada posto (cargo + horário no
 * lugar). O previsto vem de GET /api/dp/postos (as vagas se mudam no DES - Organograma Multifuncional) e o ocupado de
 * GET /api/dp/colaboradores (colaborador ativo com o posto aberto, bloco 04a). Regras: dist/dp/lotacao-regras.js (gerado de
 * servidor/shared/src/dp/lotacao.ts).
 */
(function () {
  'use strict';
  const U = window.CicluzComprasUI; const R = window.CicluzLotacaoRegras;
  if (!U || !R) return;
  const { el } = U;
  const GRUPO = 'Relatórios';
  const cores = () => ({ cor: U.corOrigem('despesas', '#ef4444'), corTexto: '#a11c1c' });
  const ICONE = '<circle cx="8" cy="7" r="3"/><path d="M2 20v-1a6 6 0 0 1 12 0v1M16 9h5M16 13h5M16 17h3"/>';
  const SEM_CONEXAO = 'Não foi possível falar com o servidor. Confira a internet e tente de novo.';
  const ROTULO = { completo: () => 'Completo', falta: (d) => 'Falta ' + d, acima: (d) => d + ' acima', 'sem-vaga': () => 'Sem vaga prevista' };

  async function ler(caminho) {
    try {
      const r = await fetch('/api/dp/' + caminho, { credentials: 'same-origin' });
      let j = null; try { j = await r.json(); } catch (e) { /* resposta sem corpo */ }
      return r.ok ? { ok: true, data: j && j.data } : { ok: false, status: r.status, erro: (j && j.title) || SEM_CONEXAO };
    } catch (e) { return { ok: false, status: 0, erro: SEM_CONEXAO }; }
  }

  let tela = null;

  // Resumo: a mesma lista do site (moldura, linha de 52 px), um número por linha; Faltam e Acima em âmbar quando passam de zero.
  function resumo(r) {
    const sec = U.secao('Resumo');
    const lista = el('div', 'compras-lista'); lista.setAttribute('aria-label', 'Resumo');
    const numero = (rotulo, valor, alerta, icone) => lista.append(U.linhaLista({ icone, titulo: rotulo, direita: el('b', alerta && valor > 0 ? 'compras-alerta-texto' : null, String(valor)) }));
    numero('Vagas previstas', r.previstas, false, ICONE); numero('Pessoas', r.ocupadas, false, ICONE);
    numero('Faltam', r.faltam, true, ICONE); numero('Acima do previsto', r.acima, true, ICONE);
    sec.append(lista); return sec;
  }

  function linhaDoPosto(l) {
    const p = l.posto; const previstas = p.vagasPrevistas;
    const contagem = l.ocupadas + ' de ' + previstas + (previstas === 1 ? ' vaga ocupada' : ' vagas ocupadas');
    const r = U.linhaLista({ icone: ICONE, titulo: p.cargoNome || 'Cargo fora do cadastro', detalhe: (p.horarioNome || 'Sem horário / escala') + ' · ' + contagem, estado: ROTULO[l.situacao](l.diferenca) });
    r.dataset.situacao = l.situacao;
    const selo = r.querySelector('.account-list-state'); if (selo && (l.situacao === 'falta' || l.situacao === 'acima')) selo.classList.add('compras-alerta-texto');
    return r;
  }

  function desenhar(postos, pessoas) {
    const q = R.montarQuadro(postos.lugares, postos.postos, R.ocupadasPorPosto(pessoas.colaboradores));
    const partes = [];
    if (postos.situacao && postos.situacao.situacao === 'falha') {
      const a = el('p', 'people-alert', 'Os lugares no servidor estão na última versão boa: ' + postos.situacao.mensagem); a.setAttribute('role', 'status'); partes.push(a);
    }
    partes.push(resumo(q.resumo), U.nota('As vagas se mudam no DES - Organograma Multifuncional, na janela do cargo. As pessoas são os colaboradores ativos de cada posto (DES - Simples Colaborador).'));
    if (!q.grupos.length) partes.push(U.vazio('Nenhum cargo vinculado a setor ou local.', 'Vincule no DES - Organograma Multifuncional.'));
    q.grupos.forEach((g) => {
      const sec = U.secao(g.caminho, undefined, U.pontaDaLista(g.linhas.length, g.linhas.length + (g.linhas.length === 1 ? ' posto' : ' postos')));
      const lista = el('div', 'compras-lista'); lista.setAttribute('aria-label', g.caminho);
      g.linhas.forEach((l) => lista.append(linhaDoPosto(l)));
      sec.append(lista); partes.push(sec);
    });
    tela.body.replaceChildren(...partes);
  }

  async function carregar() {
    const espera = U.nota('Carregando…'); espera.setAttribute('role', 'status');
    tela.body.replaceChildren(espera);
    const [postos, pessoas] = await Promise.all([ler('postos'), ler('colaboradores')]);
    const falha = !postos.ok ? postos : !pessoas.ok ? pessoas : null;
    if (!falha) { desenhar(postos.data, pessoas.data); return; }
    const semAcesso = falha.status === 403;
    const aviso = el('p', 'people-alert', semAcesso ? 'Você não tem acesso ao quadro de lotação. Peça a permissão "Ver colaboradores" ao administrador.' : falha.erro);
    aviso.setAttribute('role', 'alert');
    tela.body.replaceChildren(aviso, ...(semAcesso ? [] : [U.botao('Tentar de novo', carregar, 'btn ghost')]));
  }

  function abrir() {
    if (!tela) tela = U.criarTela({ id: 'quadro-lotacao', titulo: 'DES - Quadro de Lotação', caminho: 'Saídas · Despesas / ' + GRUPO + ' / DES - Quadro de Lotação', icone: 'cadastro', voltar: () => menuBack(2, GRUPO)(), ...cores() });
    tela.ativar();
    carregar();
  }
  window.showQuadroLotacao = abrir;
})();
