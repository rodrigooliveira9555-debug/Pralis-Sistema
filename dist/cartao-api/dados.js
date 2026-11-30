/*
 * VND - API Cartões (Stone) — estado, nomes em português e as contas da tela (filtros, totais, barras, CSV).
 * O S2 não guarda venda: pergunta à própria API (/api/cartoes?fonte=…), que repassa ao painel Stone do negócio com o
 * token no servidor. Um negócio por cartão do menu: Padaria TNP, HORA Restaurante e Padaria Lisboa (fonte).
 * Dinheiro em CENTAVOS inteiros. Os filtros (maquininha, forma, bandeira, situação, busca) não vão ao servidor: só
 * refazem a tela sobre as vendas do período, que vêm inteiras de uma vez.
 */
(function () {
  'use strict';
  const S = window.CicluzSync;

  const hojeIso = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(new Date());
  const somarDias = (iso, dias) => {
    const d = new Date(iso + 'T12:00:00Z');
    d.setUTCDate(d.getUTCDate() + dias);
    return d.toISOString().slice(0, 10);
  };

  const filtroVazio = () => ({ serie: '', forma: '', bandeira: '', situacao: '', busca: '' });
  const estado = {
    fonte: 'tnp',
    desde: hojeIso(),
    ate: hojeIso(),
    filtro: filtroVazio(),
    pagina: 1,
    porPagina: 50,
    dados: null,
    carregando: false,
    erro: '',
    atualizadoEm: null,
    configurado: {},
  };
  const filtrosEmUso = () => ['forma', 'bandeira', 'situacao'].filter((k) => estado.filtro[k]).length;
  function reiniciarFiltro() { const serie = estado.filtro.serie; estado.filtro = { ...filtroVazio(), serie }; estado.pagina = 1; }
  function trocarFonte(fonte) {
    if (estado.fonte === fonte) return;
    Object.assign(estado, { fonte, filtro: filtroVazio(), pagina: 1, dados: null, erro: '', atualizadoEm: null });
  }

  /* ---------- API ---------- */

  async function situacao() {
    const r = await S.api('/cartoes/situacao?fonte=' + estado.fonte);
    estado.configurado[estado.fonte] = r.configurado;
    return r.configurado;
  }

  async function consultar() {
    estado.carregando = true;
    estado.erro = '';
    try {
      estado.dados = await S.api('/cartoes?' + new URLSearchParams({ fonte: estado.fonte, desde: estado.desde, ate: estado.ate }));
      estado.atualizadoEm = new Date();
    } catch (erro) {
      estado.erro = mensagemErro(erro);
    } finally {
      estado.carregando = false;
    }
  }

  function mensagemErro(erro) {
    if (!erro) return 'Algo deu errado.';
    if (erro.status === 0) return 'Sem conexão com o servidor. Confira a internet e tente de novo.';
    if (erro.status === 401) return 'Sua sessão terminou. Entre de novo.';
    if (erro.status === 403) return 'Você não tem acesso às vendas de cartão. Peça ao administrador.';
    if (erro.status === 429) return 'Muitas leituras seguidas. Espere um minuto e tente de novo.';
    if (erro.detalhes && erro.detalhes.length) return erro.detalhes.map((d) => d.mensagem || d.message).filter(Boolean).join(' ') || erro.message;
    return erro.message || 'Algo deu errado.';
  }

  /* ---------- Nomes ---------- */

  const FORMAS = { credito: 'Crédito', debito: 'Débito', pix: 'Pix', voucher: 'Voucher', outro: 'Outro' };
  // [rótulo, tom da etiqueta, rótulo no plural para os filtros]
  const SITUACOES = {
    aprovada: ['Aprovada', 'positivo', 'Aprovadas'],
    cancelada: ['Cancelada', 'negativo', 'Canceladas'],
    contestada: ['Contestada', 'atencao', 'Contestadas (chargeback)'],
    recusada: ['Recusada', 'neutro', 'Recusadas'],
  };
  const LEITURAS = { contactless_emv: 'Aproximação', contactless_magstripe: 'Aproximação', emv: 'Chip', chip: 'Chip', magstripe: 'Tarja', ecommerce: 'Digitada', manual: 'Digitada' };
  const TIPOS_CARTAO = { credit: 'Crédito', debit: 'Débito', prepaid: 'Pré-pago', voucher: 'Voucher' };
  const nomeForma = (f) => FORMAS[f] || 'Outro';
  const nomeLeitura = (l) => (l ? LEITURAS[l] || l : null);
  const nomeTipoCartao = (t) => (t ? TIPOS_CARTAO[t] || t : null);
  const formaComParcelas = (v) => nomeForma(v.forma) + (v.forma === 'credito' && v.parcelas > 1 ? ' ' + v.parcelas + 'x' : v.forma === 'credito' ? ' à vista' : '');

  /* ---------- Maquininhas (abas) ---------- */

  /** As do painel (com nome) e as que passaram venda no período sem nome cadastrado. Em ordem de nome. */
  function maquininhas() {
    const d = estado.dados;
    if (!d) return [];
    const mapa = new Map(d.maquininhas.map((m) => [m.serie, m.nome]));
    d.vendas.forEach((v) => { if (v.serie && !mapa.has(v.serie)) mapa.set(v.serie, v.maquininha); });
    return [...mapa].map(([serie, nome]) => ({ serie, nome })).sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR', { numeric: true }));
  }

  /* ---------- Filtros e totais ---------- */

  const todas = () => (estado.dados ? estado.dados.vendas : []);
  function filtradas({ ignorar = [] } = {}) {
    const f = estado.filtro;
    const busca = f.busca.trim().toLowerCase().replace(',', '.');
    return todas().filter((v) => {
      if (f.serie && !ignorar.includes('serie') && v.serie !== f.serie) return false;
      if (f.forma && !ignorar.includes('forma') && v.forma !== f.forma) return false;
      if (f.bandeira && !ignorar.includes('bandeira') && (v.bandeira || 'Sem bandeira') !== f.bandeira) return false;
      if (f.situacao && v.situacao !== f.situacao) return false;
      if (busca) {
        const texto = [v.nsu, v.autorizacao, v.id, v.bandeira, (v.valor / 100).toFixed(2)].filter(Boolean).join(' ').toLowerCase();
        if (!texto.includes(busca)) return false;
      }
      return true;
    });
  }

  /** Totais do recorte. "Aprovado" só soma vendas aprovadas (menos cancelamento parcial); o resto vai à parte. */
  function totais(lista) {
    const t = { aprovado: 0, aprovadas: 0, canceladas: 0, valorCancelado: 0, recusadas: 0, valorRecusado: 0, contestadas: 0, valorContestado: 0, taxa: 0, liquido: 0, comTaxa: 0 };
    lista.forEach((v) => {
      if (v.situacao === 'aprovada') {
        t.aprovadas += 1;
        t.aprovado += v.valor - v.valorCancelado;
        if (v.valorCancelado) t.valorCancelado += v.valorCancelado;
        if (v.taxa !== null) { t.taxa += v.taxa; t.liquido += v.liquido; t.comTaxa += 1; }
      } else if (v.situacao === 'cancelada') { t.canceladas += 1; t.valorCancelado += v.valor; }
      else if (v.situacao === 'recusada') { t.recusadas += 1; t.valorRecusado += v.valor; }
      else if (v.situacao === 'contestada') { t.contestadas += 1; t.valorContestado += v.valor; }
    });
    return t;
  }

  /** Barras: total aprovado por chave (maquininha, forma, bandeira), do maior para o menor. */
  function agrupar(lista, chave, nome) {
    const grupos = new Map();
    lista.filter((v) => v.situacao === 'aprovada').forEach((v) => {
      const id = chave(v);
      const g = grupos.get(id) || { id, nome: nome(v), total: 0, quantidade: 0 };
      g.total += v.valor - v.valorCancelado;
      g.quantidade += 1;
      grupos.set(id, g);
    });
    return [...grupos.values()].sort((a, b) => b.total - a.total);
  }

  /** Opções dos filtros, com a quantidade no período (só o que existe nele). */
  function opcoes() {
    const contar = (chave, nome) => {
      const m = new Map();
      todas().forEach((v) => { const id = chave(v); const o = m.get(id) || { id, nome: nome(v), quantidade: 0 }; o.quantidade += 1; m.set(id, o); });
      return [...m.values()].sort((a, b) => b.quantidade - a.quantidade);
    };
    return {
      formas: contar((v) => v.forma, (v) => nomeForma(v.forma)),
      bandeiras: contar((v) => v.bandeira || 'Sem bandeira', (v) => v.bandeira || 'Sem bandeira'),
      situacoes: contar((v) => v.situacao, (v) => SITUACOES[v.situacao][2]),
    };
  }

  /* ---------- Formatação ---------- */

  const moedaFmt = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
  const moeda = (centavos) => moedaFmt.format((Number(centavos) || 0) / 100);
  const numero = (v) => new Intl.NumberFormat('pt-BR').format(Number(v) || 0);
  const fuso = { timeZone: 'America/Sao_Paulo' };
  const hora = (iso) => (iso ? new Intl.DateTimeFormat('pt-BR', { ...fuso, hour: '2-digit', minute: '2-digit', second: '2-digit' }).format(new Date(iso)) : '—');
  const diaDe = (iso) => new Intl.DateTimeFormat('en-CA', fuso).format(new Date(iso));
  const dataCurta = (iso) => { const d = diaDe(iso); return d.slice(8, 10) + '/' + d.slice(5, 7); };
  const dataLonga = (isoDia) => isoDia.slice(8, 10) + '/' + isoDia.slice(5, 7) + '/' + isoDia.slice(0, 4);

  /* ---------- CSV (abre no Excel em português: ponto e vírgula, vírgula decimal, BOM) ---------- */

  function csv(lista) {
    const cel = (v) => { const t = String(v ?? ''); return /[;"\n]/.test(t) ? '"' + t.replace(/"/g, '""') + '"' : t; };
    const reais = (c) => (c === null || c === undefined ? '' : (c / 100).toFixed(2).replace('.', ','));
    const linhas = [['Data', 'Hora', 'Maquininha', 'Série', 'Forma', 'Parcelas', 'Bandeira', 'Valor', 'Cancelado', 'Situação', 'NSU', 'Autorização', 'Taxa', 'Líquido', 'Cai em', 'Motivo da recusa']];
    lista.forEach((v) => linhas.push([
      dataLonga(diaDe(v.pagoEm)), hora(v.pagoEm), v.maquininha, v.serie, nomeForma(v.forma), v.parcelas ?? '', v.bandeira ?? '',
      reais(v.valor), reais(v.valorCancelado), SITUACOES[v.situacao][0], v.nsu ?? '', v.autorizacao ?? '', reais(v.taxa), reais(v.liquido),
      v.caiEm.map(dataLonga).join(' '), v.motivoRecusa ?? '',
    ]));
    return '﻿' + linhas.map((l) => l.map(cel).join(';')).join('\r\n');
  }
  function baixarCsv(lista) {
    const blob = new Blob([csv(lista)], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'cartoes-' + estado.fonte + '-' + estado.desde + '-a-' + estado.ate + '.csv';
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  window.CicluzCartaoApiDados = {
    estado, filtrosEmUso, reiniciarFiltro, trocarFonte, situacao, consultar, mensagemErro,
    FORMAS, SITUACOES, nomeForma, nomeLeitura, nomeTipoCartao, formaComParcelas,
    maquininhas, todas, filtradas, totais, agrupar, opcoes,
    hojeIso, somarDias, moeda, numero, hora, diaDe, dataCurta, dataLonga, csv, baixarCsv,
  };
})();
