/*
 * Porta do site para os Lançamentos em React (migração para TypeScript, 22/12/2026). A tela DES - Despesas, MER - Mercadorias e RET - Retiradas
 * mora em /novo/lancamentos (servidor/telas/src/paginas/lancamentos); o antigo dist/lancamentos/lancamentos.js saiu. Quem chamava a janela antiga
 * continua chamando o mesmo nome, sem mudar nada:
 *  - os cartões Saídas › Lançamentos (index.html, appLancamentos) e os atalhos do cabeçalho (people-header-pilot.js): CicluzLancamentos.abrir(cat);
 *  - a DES - Despesas Colaboradores (dp/despesas-colaboradores.js): abrir('despesas', { credor }) e editar('despesas', id).
 * A Nova Transferência (/novo/transferencias) sai pela mesma porta: CicluzTransferencias.abrir (transferencias/pecas.js) chama o irPara daqui.
 * O CNT - Grupos de Contas (/novo/grupos-contas) também: showTiGroup('contas'), no index.html.
 * Antes de sair do site, deixa nesta aba as contas liberadas para quem entrou (Acesso por Tela › CNT - Grupos de Contas, que ainda mora só no
 * aparelho; CicluzHierarquia.contasLiberadas): a tela nova filtra a Conta por elas (docs/migracao-typescript/decisoes-cnt-lancamentos.md, D3).
 * A volta: do cartão do menu, a página de cartões do grupo (U.abrirTelaNova); de dentro de outra tela, a própria tela. O aviso do Salvar
 * (cicluz-aviso-volta) aparece ao voltar.
 */
(function () {
  'use strict';
  const CATEGORIAS = ['despesas', 'mercadorias', 'retiradas'];
  const CHAVE_CONTAS = 'cicluz-contas-liberadas-v1';
  const CHAVE_AVISO = 'cicluz-aviso-volta';

  /** Guarda nesta aba o resultado das contas liberadas de cada lado (null = todas: administrador ou sem sessão). */
  function guardarContasLiberadas() {
    const perfil = window.CicluzSessao && window.CicluzSessao.perfil;
    const H = window.CicluzHierarquia;
    if (!perfil || !perfil.usuarioId) return;
    const lado = (l) => { try { return H && H.contasLiberadas ? H.contasLiberadas(l) : null; } catch (e) { return []; } };
    try { sessionStorage.setItem(CHAVE_CONTAS, JSON.stringify({ usuarioId: String(perfil.usuarioId), lados: { o: lado('o'), d: lado('d') } })); } catch (e) { /* sem a aba: a tela nova pede para abrir pelo menu */ }
  }

  /** Abre uma tela nova. Pelo cartão do menu (o endereço já é o do cartão), a volta é a página de cartões; senão, a tela de onde saiu. */
  function irPara(caminho) {
    guardarContasLiberadas();
    const U = window.CicluzComprasUI;
    if (/\/(vz-lan-[^/]+|ti-contas)$/.test(location.hash) && U && U.abrirTelaNova) return U.abrirTelaNova(caminho);
    location.assign(caminho + (caminho.includes('?') ? '&' : '?') + 'volta=' + encodeURIComponent(location.pathname + location.search + location.hash));
  }

  // opcoes.credor ({ tipo, id, nome }): a tela já abre com o credor escolhido (a "Nova despesa" da DES - Despesas Colaboradores).
  function abrir(cat, opcoes) {
    if (!CATEGORIAS.includes(cat)) return console.warn('Lançamentos: categoria não encontrada', cat);
    const c = opcoes && opcoes.credor;
    const extra = c && c.tipo === 'colaborador' && c.id ? '&credor=' + encodeURIComponent('colaborador:' + c.id) + (c.nome ? '&credorNome=' + encodeURIComponent(c.nome) : '') : '';
    irPara('/novo/lancamentos?categoria=' + cat + extra);
  }
  function editar(cat, id) {
    if (!CATEGORIAS.includes(cat) || !id) return;
    irPara('/novo/lancamentos?categoria=' + cat + '&id=' + encodeURIComponent(id));
  }

  // O aviso do Salvar da tela nova, ao voltar para o site.
  function avisarAoVoltar() {
    let texto = '';
    try { texto = sessionStorage.getItem(CHAVE_AVISO) || ''; sessionStorage.removeItem(CHAVE_AVISO); } catch (e) { texto = ''; }
    if (texto && window.CicluzComprasUI && window.CicluzComprasUI.avisar) window.CicluzComprasUI.avisar(texto);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => setTimeout(avisarAoVoltar, 300)); else setTimeout(avisarAoVoltar, 300);

  window.CicluzLancamentos = { abrir, editar, categorias: () => CATEGORIAS.slice(), irPara };
})();
