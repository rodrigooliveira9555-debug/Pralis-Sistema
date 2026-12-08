/*
 * Devolução de uniforme com estado por peça (DP bloco 07c, 08/12/2026). Regras: dist/dp/uniformes-devolucao-regras.js
 * (window.CicluzUniformDevolucao, cópia gerada de servidor/shared/src/dp/uniformes-devolucao.ts), as mesmas que o servidor confere.
 * Aqui só os campos de cada peça na janela do lançamento (uniforms.js) e as linhas do comprovante e dos detalhes.
 *   campos({ item, nome, origem, salvo, aoMudar }) → elemento com estado, destino, motivo, contestação e o aviso do valor sugerido.
 *     item: rascunho da peça ({ estado, destino, motivo, contestacao }), alterado aqui; origem: lançamento de origem ou null;
 *     salvo: a peça como o servidor gravou (correção), para mostrar o sugerido já calculado.
 *   linhas(item, origem, dinheiro) → textos da peça para o comprovante e os detalhes.
 * O % e o valor sugerido são do servidor: a tela só avisa o bloqueio (sem termo assinado) e mostra o que já foi gravado.
 */
(function () {
  'use strict';
  const R = window.CicluzUniformDevolucao;
  if (!R) return;
  let seq = 0;
  const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text !== undefined) n.textContent = text; return n; };

  function textoAntesDeSalvar(item, origem, salvo) {
    if (!R.pedeMotivo(item.estado)) return '';
    if (salvo && salvo.estado === item.estado && salvo.percentualSugerido !== null && salvo.percentualSugerido !== undefined)
      return R.textoDoSugerido({ ...salvo, contestacao: item.contestacao }, origem, (c) => (c / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }));
    const motivo = R.bloqueio(origem);
    if (motivo) return 'Desconto bloqueado: ' + motivo + '. A peça fica registrada para apuração.';
    return 'Ao salvar, o sistema calcula o valor sugerido para apuração (% do parâmetro do DP × valor de venda). Não é desconto automático.';
  }

  function texto(rotulo, valor, max, obrigatorio, aoMudar) {
    const id = 'udv-' + (++seq);
    const l = el('label', 'uniformes-devolucao-texto'), area = el('textarea'), conta = el('small', 'uniformes-devolucao-conta');
    // Texto livre: o padrão de nomes (iniciais maiúsculas) não mexe no que a pessoa escreveu.
    area.id = id; area.dataset.textoLivre = '1'; area.maxLength = max; area.rows = 2; area.value = valor || ''; if (obrigatorio) area.required = true;
    conta.id = id + '-conta'; area.setAttribute('aria-describedby', conta.id);
    const pintar = () => { const n = area.value.trim().length; conta.textContent = n + '/' + max + (obrigatorio ? ' · mínimo ' + R.MOTIVO_MIN : ''); };
    area.addEventListener('input', () => { pintar(); aoMudar(area.value); });
    const nome = el('span', 'uniformes-devolucao-rotulo', rotulo); nome.id = id + '-nome'; area.setAttribute('aria-labelledby', nome.id);
    pintar(); l.append(nome, area, conta);
    return l;
  }

  function campos({ item, nome, origem, salvo, aoMudar }) {
    const nomePeca = nome;
    const box = el('div', 'uniformes-devolucao');
    const estados = el('fieldset', 'uniformes-devolucao-estados');
    estados.append(el('legend', 'uniformes-devolucao-rotulo', 'Estado de ' + nome + ' *'));
    const grupo = 'udv-estado-' + (++seq);
    for (const e of R.ESTADOS) {
      const l = el('label', 'uniformes-devolucao-estado' + (e === 'danificado' || e === 'nao_devolvido' ? ' is-atencao' : '')), r = el('input');
      r.type = 'radio'; r.name = grupo; r.value = e; r.checked = item.estado === e;
      const nomeId = grupo + '-' + e, rotulo = el('span', null, R.ROTULO_ESTADO[e]), ajuda = el('span', 'uniformes-devolucao-ajuda', R.AJUDA_ESTADO[e]);
      rotulo.id = nomeId; ajuda.id = nomeId + '-ajuda';
      r.setAttribute('aria-labelledby', nomeId); r.setAttribute('aria-describedby', ajuda.id);
      l.append(r, rotulo, ajuda);
      r.addEventListener('change', () => {
        item.estado = e;
        if (e === 'nao_devolvido') item.destino = null;
        if (!R.pedeMotivo(e)) { item.motivo = null; item.contestacao = null; }
        pintar(); aoMudar();
      });
      estados.append(l);
    }
    const resto = el('div', 'uniformes-devolucao-resto');
    const aviso = el('p', 'profiles-note uniformes-devolucao-sugerido'); aviso.setAttribute('aria-live', 'polite');
    box.append(estados, resto, aviso);

    function pintar() {
      resto.replaceChildren();
      if (!item.estado) { aviso.textContent = 'Escolha o estado da peça.'; return; }
      if (item.estado === 'nao_devolvido') resto.append(el('p', 'profiles-note', 'Não devolvido não tem destino: a peça sai do que está com a pessoa e não volta ao estoque.'));
      else {
        const l = el('label', 'uniformes-devolucao-destino'), s = el('select');
        s.required = true; s.add(new Option('Selecione o destino', ''));
        for (const d of R.DESTINOS) s.add(new Option(R.ROTULO_DESTINO[d], d));
        s.value = item.destino || '';
        s.addEventListener('change', () => { item.destino = s.value || null; aoMudar(); });
        const nome = el('span', 'uniformes-devolucao-rotulo', 'Destino de ' + nomePeca + ' *'), dica = el('small', 'uniformes-devolucao-conta', 'Só "Volta ao estoque" soma ao saldo.');
        nome.id = grupo + '-destino'; dica.id = nome.id + '-dica'; s.setAttribute('aria-labelledby', nome.id); s.setAttribute('aria-describedby', dica.id);
        l.append(nome, s, dica);
        resto.append(l);
      }
      if (R.pedeMotivo(item.estado)) {
        resto.append(
          texto('Motivo de ' + nomePeca + ' *', item.motivo, R.MOTIVO_MAX, true, (v) => { item.motivo = v; }),
          texto('Contestação do colaborador sobre ' + nomePeca + ' (se houver)', item.contestacao, R.CONTESTACAO_MAX, false, (v) => { item.contestacao = v; aviso.textContent = textoAntesDeSalvar(item, origem, salvo); })
        );
      }
      aviso.textContent = textoAntesDeSalvar(item, origem, salvo);
    }
    pintar();
    return box;
  }

  function linhas(item, origem, dinheiro) {
    if (!item.estado) return [];
    const out = ['   Estado: ' + (R.ROTULO_ESTADO[item.estado] || item.estado) + (item.destino ? ' · Destino: ' + (R.ROTULO_DESTINO[item.destino] || item.destino) : '')];
    if (item.motivo) out.push('   Motivo: ' + item.motivo);
    if (item.contestacao) out.push('   Contestação do colaborador: ' + item.contestacao);
    const s = R.textoDoSugerido(item, origem, dinheiro);
    if (s) out.push('   ' + s);
    return out;
  }

  window.CicluzUniformDevolucaoTela = { campos, linhas };
})();
