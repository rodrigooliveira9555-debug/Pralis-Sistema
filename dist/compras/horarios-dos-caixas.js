/*
 * Horário de funcionamento dos caixas PDV (01/12/2026, pedido do Washington): para cada subgrupo de CAIXA PDV (1M, 1T, 2M…) o horário de funcionamento
 * de VND - Horário de Funcionamento ganha TRÊS faixas, tiradas de Configurações › Empresa › Horários Empresa: a comum de segunda a sexta, a de sábado e a de feriado.
 * O turno do subgrupo escolhe a coluna: M = Manhã, T = Tarde. Domingo não entra (sem faixa de domingo vale a linha Domingo de Horários Empresa).
 * Cada faixa tem NOME (Normal, Sábado, Feriado). Regras puras testadas em tests/horarios-dos-caixas.cjs. A rotina só ACRESCENTA: nunca mexe em subgrupo que já tem horário, e o horário de cada caixa tem id fixo
 * (hf-caixa-1m…), então rodar de novo, ou em outro aparelho que sincroniza os mesmos dados, não duplica nada.
 * Atenção: o horário do caixa é uma CÓPIA do que Horários Empresa tinha na hora; mudar Horários Empresa depois não muda os horários dos caixas (edita-se em VND - Horário de Funcionamento).
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else { root.CicluzHorariosDosCaixas = api; api.aplicarQuandoPronto(root); }
}(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const HORA = /^([01]\d|2[0-3]):[0-5]\d$/;
  const MARCA = 'cicluz-horarios-caixas-pdv-v1';

  /** 'm' ou 't' do nome do subgrupo ("1M" → 'm', "3T" → 't'); '' se não for um caixa PDV. */
  const turnoDe = (nome) => { const m = /^[1-9]([MT])$/i.exec(String(nome || '').trim()); return m ? m[1].toLowerCase() : ''; };
  const nomeDoHorario = (nome) => 'Caixa ' + String(nome).trim().toUpperCase();
  const idDoHorario = (nome) => 'hf-caixa-' + String(nome).trim().toLowerCase();
  const MARCA_NOMES = 'cicluz-horarios-caixas-nomes-v1';
  const MARCA_ANTIGO = 'cicluz-subgrupos-horario-antigo-movido-v1';
  const CHAVE_COPIA = 'cicluz-subgrupos-horario-antigo-v1';
  /** Nome da faixa pelos dias dela: feriado → Feriado; sábado → Sábado; o resto (segunda a sexta) → Normal. */
  const nomeDaFaixa = (f) => (f.dias.includes('feriado') ? 'Feriado' : f.dias.includes('6') ? 'Sábado' : 'Normal');

  /**
   * As faixas do caixa a partir do quadro de Horários Empresa ("doc"): segunda a sexta (dias que têm a mesma faixa ficam juntos, normalmente uma só),
   * sábado e feriado, todas do turno do caixa. Dia sem faixa válida não entra; sem nenhuma, devolve [].
   * Devolve [{ nome: 'Normal' | 'Sábado' | 'Feriado', dias: ['1','2',…], abre, fecha }] com os dias no formato do cadastro de horários ('1' = segunda … '6' = sábado, 'feriado').
   */
  function faixasDoCaixa(doc, turno) {
    const t = String(turno || '').toLowerCase();
    if (!doc || !doc.dias || (t !== 'm' && t !== 't')) return [];
    const faixa = (k) => { const x = doc.dias[k] && doc.dias[k][t]; return x && HORA.test(String(x.abre || '')) && HORA.test(String(x.fecha || '')) && x.abre !== x.fecha ? { abre: x.abre, fecha: x.fecha } : null; };
    const grupos = [];
    ['1', '2', '3', '4', '5'].forEach((k) => {
      const x = faixa(k); if (!x) return;
      const g = grupos.find((y) => y.abre === x.abre && y.fecha === x.fecha);
      if (g) g.dias.push(k); else grupos.push({ nome: 'Normal', dias: [k], abre: x.abre, fecha: x.fecha });
    });
    grupos.forEach((g, i) => { if (i > 0) g.nome = 'Normal ' + (i + 1); }); // segunda a sexta diferentes: Normal, Normal 2…
    [['6', 'Sábado'], ['feriado', 'Feriado']].forEach(([k, nome]) => { const x = faixa(k); if (x) grupos.push({ nome, dias: [k], abre: x.abre, fecha: x.fecha }); });
    return grupos;
  }

  /** As três faixas estão todas lá: segunda a sexta (os cinco dias), sábado e feriado. Horários Empresa pela metade não vira horário de caixa: espera estar completo. */
  function completo(faixas) {
    const dias = new Set((faixas || []).flatMap((f) => f.dias));
    return ['1', '2', '3', '4', '5', '6', 'feriado'].every((d) => dias.has(d));
  }

  /**
   * Cria o horário de cada caixa PDV que ainda não tem horário e liga o subgrupo a ele. Só roda com os dados à mão (Horários Empresa preenchido, grupos e horários
   * carregados); sem eles, não faz nada e tenta de novo na próxima abertura. A marca de "feito" só é gravada quando nenhum caixa ficou pendente.
   * Devolve { criados, vinculados, pendentes: ['3T'…] } ou null quando não pôde rodar.
   */
  function aplicar(janela) {
    try {
      const w = janela || (typeof window !== 'undefined' ? window : null); if (!w) return null;
      if (w.localStorage.getItem(MARCA)) return null;
      const G = w.CicluzGruposVendas; const HF = w.CicluzHorarioFuncionamento; const H = w.CicluzHorariosEmpresaDominio; const S = w.CicluzComprasDados;
      if (!G || !HF || !HF.criarHorario || !H || !S || !S.dados || !S.dados.horariosEmpresa) return null;
      const doc = H.normalizar(S.dados.horariosEmpresa);
      const alvo = G.subgruposDeCaixaPdv();
      if (!alvo.length) return null;
      let criados = 0; let vinculados = 0; const pendentes = [];
      alvo.forEach((s) => {
        if (s.horarioId) return; // já tem horário: não se mexe
        const faixas = faixasDoCaixa(doc, turnoDe(s.nome));
        if (!completo(faixas)) { pendentes.push(s.nome); return; } // falta dia em Horários Empresa: não grava cópia pela metade
        const r = HF.criarHorario({ id: idDoHorario(s.nome), nome: nomeDoHorario(s.nome), sigla: s.nome.toUpperCase(), faixas });
        if (!r.ok) { pendentes.push(s.nome); return; }
        if (!r.jaExistia) criados += 1;
        if (G.definirHorario(s.id, r.item.id)) vinculados += 1; else pendentes.push(s.nome);
      });
      if (!pendentes.length) w.localStorage.setItem(MARCA, new Date().toISOString());
      return { criados, vinculados, pendentes };
    } catch (e) { return null; }
  }
  /**
   * A chave de cópia do início e fim antigos: acrescenta ao que já está lá (por subgrupo, sem repetir) e nunca perde o que já foi copiado. "itens" vêm de subgruposComHorarioAntigo().
   */
  function planoDaCopia(itens, copiaAtual, agoraIso) {
    const base = copiaAtual && Array.isArray(copiaAtual.itens) ? copiaAtual : { version: 1, itens: [] };
    const ja = new Set(base.itens.map((x) => x.subgrupoId));
    const novos = (itens || []).filter((x) => x && x.id && !ja.has(x.id)).map((x) => ({ grupoId: x.grupoId, grupoNome: x.grupoNome, subgrupoId: x.id, subgrupoNome: x.nome, startTime: x.startTime || '', endTime: x.endTime || '', movidoEm: agoraIso }));
    return { version: 1, movidoEm: base.movidoEm || agoraIso, itens: base.itens.concat(novos) };
  }
  /**
   * Move o início e o fim antigos dos subgrupos para a chave de cópia e os tira do subgrupo (uma vez por aparelho). Ordem à prova de falha: grava a cópia, CONFERE que ela guardou todos,
   * só então tira do subgrupo; a marca de "feito" só vem no fim. Se algo falhar no meio, nada se perde e tenta de novo na próxima abertura.
   */
  function moverHorarioAntigo(janela) {
    try {
      const w = janela || (typeof window !== 'undefined' ? window : null); if (!w || w.localStorage.getItem(MARCA_ANTIGO)) return null;
      const G = w.CicluzGruposVendas; if (!G || !G.subgruposComHorarioAntigo || !G.limparHorarioAntigo) return null;
      const itens = G.subgruposComHorarioAntigo(); const agora = new Date().toISOString();
      if (!itens.length) { w.localStorage.setItem(MARCA_ANTIGO, agora); return { movidos: 0 }; }
      const atual = JSON.parse(w.localStorage.getItem(CHAVE_COPIA) || 'null');
      w.localStorage.setItem(CHAVE_COPIA, JSON.stringify(planoDaCopia(itens, atual, agora)));
      const conferida = JSON.parse(w.localStorage.getItem(CHAVE_COPIA) || 'null');
      const guardados = new Set(((conferida && conferida.itens) || []).map((x) => x.subgrupoId));
      if (!itens.every((x) => guardados.has(x.id))) return null; // a cópia não guardou tudo: não tira nada
      if (!G.limparHorarioAntigo(itens.map((x) => x.id))) return null;
      w.localStorage.setItem(MARCA_ANTIGO, agora);
      return { movidos: itens.length };
    } catch (e) { return null; }
  }
  /** Horários dos caixas criados antes do campo Nome da faixa ganham os nomes (Normal, Sábado, Feriado); uma vez por aparelho. */
  function nomearFaixasDosCaixas(janela) {
    try {
      const w = janela || (typeof window !== 'undefined' ? window : null); if (!w || w.localStorage.getItem(MARCA_NOMES)) return null;
      const HF = w.CicluzHorarioFuncionamento; if (!HF || !HF.nomearFaixasSemNome) return null;
      const existentes = HF.nomearFaixasSemNome('hf-caixa-', nomeDaFaixa);
      if (existentes > 0) w.localStorage.setItem(MARCA_NOMES, new Date().toISOString());
      return existentes;
    } catch (e) { return null; }
  }
  function aplicarQuandoPronto(w) {
    if (!w || !w.document) return;
    const rodar = () => { aplicar(w); nomearFaixasDosCaixas(w); moverHorarioAntigo(w); };
    if (w.document.readyState === 'loading') w.addEventListener('DOMContentLoaded', rodar); else rodar();
  }

  return { turnoDe, nomeDoHorario, idDoHorario, nomeDaFaixa, faixasDoCaixa, completo, aplicar, nomearFaixasDosCaixas, planoDaCopia, moverHorarioAntigo, aplicarQuandoPronto, MARCA };
}));
