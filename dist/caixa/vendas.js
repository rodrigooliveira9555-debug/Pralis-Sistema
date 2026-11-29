/*
 * Caixa — tela de cada GRUPO DE VENDAS (Entradas › Criar / Lançar). 29/11/2026, Rodrigo: o Criar / Lançar de Entradas não cria nada
 * por conta própria; ele é o resultado de VND - Grupos de Vendas — um cartão por grupo ativo (CAIXA PDV, NFE, DELIVERY…), montado sozinho
 * (cards() abaixo). Ao entrar no grupo, o PRIMEIRO campo é o subgrupo (1M, 1T… no CAIXA PDV). No subgrupo que é posto de PDV vem o
 * procedimento do caixa, na ordem em que acontece: 1 Abertura · 2 Turno · 3 Fechamento (cada etapa abre a sua tela e o Voltar dela traz de
 * volta para cá). Outros grupos ainda não têm tela de lançamento: escolhido o subgrupo, a tela diz que está em construção.
 * O grupo e o subgrupo escolhidos aqui são os da Abertura (CicluzCaixa.definirPosto): a Abertura não pergunta de novo.
 * Dados FICTÍCIOS, em memória: nada é gravado.
 */
(function () {
  'use strict';
  const U = window.CicluzComprasUI;
  const C = window.CicluzCaixa;
  const R = () => window.CicluzCaixaAberturaRegras; // carregado depois deste arquivo: lido na hora de usar
  const { el } = U;

  const BASE = 'Entradas · Vendas / Faturamento / Criar / Lançar';
  // [tela, título, texto, rótulo da linha que abre a etapa]
  const ETAPAS = [
    ['abertura', 'Abertura de caixa', 'Conferir o malote pelo lacre e abrir o turno.', 'Abrir o caixa'],
    ['turno', 'Turno do caixa', 'Resumo, sangria, PDV e vendas do turno.', 'Ver o turno'],
    ['fechamento', 'Fechamento de caixa', 'Contagem, folha, maquininha e lacre.', 'Fechar o caixa'],
  ];
  const telas = {};
  let grupoId = '';
  let subgrupoId = '';

  const grupoAtual = () => C.gruposDeVendas().find((g) => g.id === grupoId) || null;
  const subgrupoAtual = () => { const g = grupoAtual(); return (g && g.subgrupos.find((s) => s.id === subgrupoId)) || null; };
  const tituloDoGrupo = (g) => 'VND - ' + (g ? g.nome : 'Vendas');
  /** O caminho da tela do grupo aberto (as etapas do caixa usam como começo do delas). */
  const caminhoDoGrupo = () => BASE + ' / ' + tituloDoGrupo(grupoAtual());

  /** Em que etapa o caixa está agora: 0 = nenhuma aberta (começa pela Abertura), 1 = turno aberto, 2 = em fechamento. */
  const etapaAtual = () => ({ fechado: 0, aberto: 1, em_fechamento: 2 }[C.estado.status] ?? 0);
  /** Caixa aberto (ou em fechamento) neste grupo: o subgrupo fica preso no dele até fechar. */
  const caixaDoGrupo = () => { const a = C.estado.abertura; return etapaAtual() > 0 && a && a.grupoId === grupoId ? a : null; };

  /** Abre o grupo (o id vem do cartão do Criar / Lançar); sem id, volta ao último aberto (o Voltar das etapas). */
  function abrir(id) {
    if (id && id !== grupoId) { grupoId = id; subgrupoId = ''; }
    const g = grupoAtual();
    if (!g) { U.avisar('Este grupo de vendas não está mais ativo. Confira em Cadastros Geral › VND - Grupos de Vendas.'); C.voltarLancamentos(); return; }
    if (!telas[g.id]) telas[g.id] = C.criarTela({ id: 'caixa-grupo-' + g.id, titulo: tituloDoGrupo(g), caminho: caminhoDoGrupo(), voltar: C.voltarLancamentos });
    telas[g.id].ativar();
    render();
  }

  /** Linha que abre uma etapa: o nome, o estado (palavra, não só cor) e a seta. */
  function linhaDaEtapa(rotulo, estado, aoToque) {
    const b = el('button', 'transferencia-linha transferencia-linha-acao');
    b.type = 'button';
    if (estado.atual) b.setAttribute('aria-current', 'step');
    const valor = el('span', 'transferencia-linha-valor');
    valor.append(U.situacao(estado.texto, estado.tom));
    const seta = el('span', 'transferencia-seta');
    seta.setAttribute('aria-hidden', 'true');
    seta.innerHTML = U.svg('<path d="m9 6 6 6-6 6"/>');
    b.append(el('span', 'transferencia-linha-rotulo', rotulo), valor, seta);
    b.onclick = aoToque;
    return b;
  }

  /** O primeiro campo: o subgrupo do grupo. Com caixa aberto neste grupo, fica só para leitura no subgrupo dele. */
  // No grupo de caixa (todos os subgrupos são postos de PDV, 1M…4T) o campo se chama "Abrir PDV" (Rodrigo, 29/11/2026); nos outros, "Subgrupo de vendas".
  const ehDePdv = (g) => g.subgrupos.length > 0 && g.subgrupos.every((s) => R().postoDoSubgrupo(s.nome));
  function blocoSubgrupo(g) {
    const pdv = ehDePdv(g);
    const titulo = pdv ? 'PDV' : 'Subgrupo'; const rotulo = pdv ? 'Abrir PDV' : 'Subgrupo de vendas';
    const aberto = caixaDoGrupo();
    if (aberto) { subgrupoId = aberto.subgrupoId; return C.grupo(titulo, [C.linhaLeitura(rotulo, aberto.subgrupoNome)], U.nota('Caixa aberto neste ' + (pdv ? 'PDV' : 'subgrupo') + ': para trocar, feche o caixa antes.')); }
    const linhaSub = U.escolhaNaLinha({
      rotulo: rotulo + ' *', modelo: 'transferencia', obrigatorio: true, valor: subgrupoId, textoVazio: pdv ? 'Escolha o PDV' : 'Escolha o subgrupo',
      rotuloBusca: pdv ? 'Buscar PDV' : 'Buscar subgrupo', vazio: 'Este grupo não tem subgrupo ativo.', itens: () => g.subgrupos.map((s) => ({ id: s.id, nome: s.nome, sigla: 'VND', cor: C.COR })),
    });
    linhaSub.addEventListener('change', () => { subgrupoId = linhaSub.value; render(); });
    return C.grupo(titulo, [linhaSub], ...(g.subgrupos.length ? [] : [U.nota('Cadastre os subgrupos em Cadastros Geral › VND - Grupos de Vendas.')]));
  }

  function render() {
    const g = grupoAtual(); const t = g && telas[g.id]; if (!t) return;
    const aviso = U.nota('Demonstração: dados fictícios, nada é gravado.');
    aviso.classList.add('caixa-aviso');
    const partes = [aviso, blocoSubgrupo(g)];
    const s = subgrupoAtual();
    if (s && R().postoDoSubgrupo(s.nome)) {
      C.definirPosto(g.id, s.id);
      const atual = etapaAtual();
      partes.push(...ETAPAS.map(([nome, titulo, texto, rotulo], i) => {
        const estado = i < atual ? { texto: 'Feita', tom: 'positivo' } : i === atual ? { texto: 'Atual', tom: 'info', atual: true } : { texto: 'A seguir', tom: 'neutro' };
        return C.grupo((i + 1) + ' · ' + titulo, [linhaDaEtapa(rotulo, estado, () => C.abrir(nome))], U.nota(texto));
      }));
    } else if (s) {
      partes.push(U.nota('O lançamento de ' + tituloDoGrupo(g) + ' › ' + s.nome + ' ainda está em construção.'));
    }
    t.body.replaceChildren(C.formulario(...partes));
  }

  /** Os cartões do Criar / Lançar de Entradas: um por grupo ativo de VND - Grupos de Vendas, na ordem do cadastro. */
  const cards = () => C.gruposDeVendas().map((g) => [tituloDoGrupo(g), g.subgrupos.map((s) => s.nome).join(', '), 'caixa:vendas@' + g.id]);

  Object.assign(C, { cardsDeVendas: cards, caminhoDoGrupo });
  C.registrar('vendas', abrir);
})();
