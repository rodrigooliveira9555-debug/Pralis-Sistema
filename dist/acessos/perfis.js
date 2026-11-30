/*
 * Configurações → Diversos → Perfis Comportamentais (0019, P-67; áudios do Rodrigo de 25/11/2026, nota 49 do cofre).
 * Os seis traços são fixos (nome, cor e forma em agenda/regras.js, gerado de servidor/shared/src/agenda/regras.ts):
 * Criatividade, Comunicação, Conexão, Influência, Planejamento, Execução. Aqui, fora da Agenda (pedido do Rodrigo):
 *  - as CARACTERÍSTICAS de cada traço (a empresa cadastra; tirar da lista desativa — nada se apaga);
 *  - o PERFIL de cada pessoa (conta): nível de 0 a 5 em cada traço e as características que ela tem.
 * A atividade da Agenda pede traços e características e a Agenda sugere quem combina (só a nota sai do servidor).
 * Mudam o administrador e quem gerencia pessoas; os outros veem só o próprio perfil. Tudo no servidor (/api/perfis).
 */
(function () {
  'use strict';
  const A = window.CicluzAcessos; const U = window.CicluzComprasUI; const R = window.CicluzAgendaRegras;
  if (!A || !U || !R) return;
  const { el } = U;
  const cores = { cor: A.COR, corTexto: A.COR_TEXTO };
  const NIVEIS = [['0', '0'], ['1', '1'], ['2', '2'], ['3', '3'], ['4', '4'], ['5', '5']];
  let estado = null; // resposta de GET /api/perfis
  let tela = null;

  /** A forma do traço na cor dele (peça usada aqui e na Agenda). */
  function forma(tracoId, rotulo) {
    const s = el('span', 'perfil-forma');
    s.innerHTML = R.formaPerfilSvg(tracoId);
    if (rotulo) { s.setAttribute('role', 'img'); s.setAttribute('aria-label', rotulo); s.title = rotulo; } else s.setAttribute('aria-hidden', 'true');
    return s;
  }
  const doTraco = (t, soAtivas = false) => estado.caracteristicas.filter((c) => c.traco === t && (!soAtivas || c.ativa));
  const novoId = () => 'car-' + (crypto.randomUUID ? crypto.randomUUID().slice(0, 13) : Date.now().toString(36));

  /** Características de um traço: cada uma no seu quadro (Nome, Descrição, Tirar), como as Faixas do DS; "Adicionar" no fim. */
  function editarTraco(t) {
    const P = window.CicluzTransferencias.pecas;
    let lista = doTraco(t.id, true).map((c) => ({ ...c }));
    U.dialogo({
      titulo: t.nome, subtitulo: 'Características do traço', ...cores, classe: 'compras-form-padrao transferencia-tela perfis-dialog', rotuloSalvar: 'Salvar',
      montar: (form) => {
        form.dataset.textoLivre = ''; // nome como foi escrito (o S2 não troca as letras para maiúsculas)
        const corpo = el('div', 'transferencia-corpo');
        const caixa = el('div');
        const desenhar = () => {
          const secoes = lista.map((c, n) => {
            const nome = U.entrada('text', c.nome, { maxLength: 80, placeholder: 'Ex.: Foco no resultado' });
            nome.oninput = () => { c.nome = nome.value; };
            const desc = U.entrada('text', c.descricao || '', { maxLength: 300, placeholder: 'Opcional' });
            desc.oninput = () => { c.descricao = desc.value; };
            const linhaNome = P.linhaDe('Nome', nome);
            const linhaDesc = P.linhaDe('Descrição', desc);
            // Depois do linhaDe (ele põe o nome da linha): o leitor de tela diz qual característica é.
            nome.setAttribute('aria-label', 'Característica ' + (n + 1));
            desc.setAttribute('aria-label', 'Descrição da característica ' + (n + 1));
            const tirar = el('button', 'transferencia-linha transferencia-linha-acao agenda-linha-perigo');
            tirar.type = 'button';
            tirar.setAttribute('aria-label', 'Tirar característica ' + (n + 1));
            tirar.append(el('span', 'transferencia-linha-rotulo', 'Tirar característica'));
            tirar.onclick = () => { lista.splice(n, 1); desenhar(); };
            return P.secao('Característica ' + (n + 1), P.quadro(linhaNome, linhaDesc, tirar));
          });
          const add = el('button', 'transferencia-linha transferencia-linha-acao agenda-linha-adicionar');
          add.type = 'button';
          const mais = el('span', 'transferencia-circulo');
          mais.setAttribute('aria-hidden', 'true');
          mais.innerHTML = U.svg('<path d="M12 5v14M5 12h14"/>');
          add.append(el('span', 'transferencia-linha-rotulo', 'Adicionar característica'), mais);
          add.onclick = () => { lista.push({ id: novoId(), traco: t.id, nome: '', descricao: '', ativa: true }); desenhar(); const i = caixa.querySelectorAll('input'); if (i.length) i[i.length - 2].focus(); };
          caixa.replaceChildren(...secoes, P.secao(lista.length ? '' : 'Características', P.quadro(add),
            U.nota('Tirar uma característica a desativa: quem já tem e as atividades que pedem continuam mostrando o nome.')));
        };
        desenhar();
        const cab = el('div', 'perfis-traco-cab');
        cab.append(forma(t.id), el('b', null, t.nome));
        corpo.append(cab, caixa);
        form.append(corpo);
        return {};
      },
      salvar: async () => {
        const vazio = lista.findIndex((c) => !String(c.nome || '').trim());
        if (vazio >= 0) return 'Escreva o nome da característica ' + (vazio + 1) + ' (ou tire a característica).';
        // A lista inteira vai junto: as dos outros traços como estão; as deste, como ficaram (a que saiu fica inativa no servidor).
        const outras = estado.caracteristicas.filter((c) => c.traco !== t.id || !c.ativa);
        const ficam = outras.filter((c) => !(c.traco === t.id && lista.some((x) => x.id === c.id)));
        const corpo = { caracteristicas: [...ficam, ...lista].map((c) => ({ id: c.id, traco: c.traco, nome: String(c.nome).trim(), descricao: String(c.descricao || '').trim(), ativa: c.traco === t.id ? true : c.ativa })) };
        try { estado = await A.api('/perfis/caracteristicas', { metodo: 'PUT', corpo }); } catch (e) { return A.mensagemErro(e); }
        U.avisar('Características salvas.'); render(); return undefined;
      },
    });
  }

  /** Perfil de uma pessoa: por traço, o nível (0 a 5) e as características que ela tem. */
  function editarPessoa(p) {
    const P = window.CicluzTransferencias.pecas;
    const pode = estado.podeEditar;
    const niveis = { ...p.niveis };
    const marcadas = new Set(p.caracteristicaIds);
    U.dialogo({
      titulo: p.nome, subtitulo: 'Perfil comportamental', ...cores, classe: 'compras-form-padrao transferencia-tela perfis-dialog', rotuloSalvar: pode ? 'Salvar' : undefined,
      montar: (form) => {
        const corpo = el('div', 'transferencia-corpo');
        R.TRACOS_PERFIL.forEach((t) => {
          const nivel = U.chips(NIVEIS, String(niveis[t.id] || 0), (v) => { niveis[t.id] = Number(v); });
          nivel.setAttribute('aria-label', 'Nível em ' + t.nome);
          nivel.querySelectorAll('button').forEach((b) => { b.disabled = !pode; });
          const linhaNivel = el('div', 'transferencia-linha perfis-linha-chips');
          linhaNivel.append(el('span', 'transferencia-linha-rotulo', 'Nível'), nivel);
          const linhas = [linhaNivel];
          const cs = doTraco(t.id).filter((c) => c.ativa || marcadas.has(c.id));
          if (cs.length) {
            const chips = el('div', 'compras-chips');
            chips.setAttribute('role', 'group');
            chips.setAttribute('aria-label', 'Características de ' + t.nome);
            const pintar = () => chips.replaceChildren(...cs.map((c) => {
              const b = el('button', 'compras-chip' + (marcadas.has(c.id) ? ' ativo' : ''), c.nome + (c.ativa ? '' : ' (inativa)'));
              b.type = 'button';
              if (c.descricao) b.title = c.descricao;
              b.setAttribute('aria-pressed', String(marcadas.has(c.id)));
              b.disabled = !pode;
              b.onclick = () => { if (marcadas.has(c.id)) marcadas.delete(c.id); else marcadas.add(c.id); pintar(); };
              return b;
            }));
            pintar();
            const linhaCs = el('div', 'transferencia-linha perfis-linha-chips');
            linhaCs.append(el('span', 'transferencia-linha-rotulo', 'Características'), chips);
            linhas.push(linhaCs);
          }
          const sec = P.secao(t.nome, P.quadro(...linhas));
          const titulo = sec.querySelector('.transferencia-secao-titulo, h4, h3');
          if (titulo) titulo.prepend(forma(t.id));
          corpo.append(sec);
        });
        corpo.append(U.nota(pode ? 'Nível: 0 = não tem o traço; 5 = muito forte. Marque as características que a pessoa tem. A Agenda usa isto para sugerir quem combina com cada atividade.'
          : 'Este é o seu perfil. Quem muda é o administrador ou quem gerencia pessoas.'));
        form.append(corpo);
        return {};
      },
      salvar: pode ? async () => {
        try { estado = await A.api('/perfis/pessoas/' + encodeURIComponent(p.usuarioId), { metodo: 'PUT', corpo: { niveis, caracteristicaIds: [...marcadas] } }); } catch (e) { return A.mensagemErro(e); }
        U.avisar('Perfil salvo.'); render(); return undefined;
      } : undefined,
    });
  }

  const euId = () => (window.CicluzSessao && window.CicluzSessao.perfil ? window.CicluzSessao.perfil.usuarioId : '');
  const ESCALA = [['1', '1'], ['2', '2'], ['3', '3'], ['4', '4'], ['5', '5']];
  /**
   * Questionário (0022; Zé 30/11/2026): a própria pessoa responde as frases (1 = discordo totalmente, 5 = concordo totalmente)
   * e marca as características que combinam com ela; o servidor calcula o nível de cada traço (regra única em regras.js).
   */
  async function questionario() {
    if (!estado) { try { estado = await A.api('/perfis'); } catch (e) { U.avisar(A.mensagemErro(e)); return; } }
    const eu = estado.pessoas.find((p) => p.usuarioId === euId()) || { respostas: {}, caracteristicaIds: [] };
    const respostas = { ...(eu.respostas || {}) };
    const marcadas = new Set(eu.caracteristicaIds || []);
    const P = window.CicluzTransferencias.pecas;
    U.dialogo({
      titulo: 'Questionário do perfil', subtitulo: 'Responda pensando no seu dia a dia', ...cores, classe: 'compras-form-padrao transferencia-tela perfis-dialog', rotuloSalvar: 'Enviar respostas',
      montar: (form) => {
        const corpo = el('div', 'transferencia-corpo');
        corpo.append(U.nota('Para cada frase, escolha de 1 (discordo totalmente) a 5 (concordo totalmente). No fim, marque as características que combinam com você.'));
        R.TRACOS_PERFIL.forEach((t) => {
          const linhas = R.QUESTIONARIO_PERFIL.filter((q) => q.traco === t.id).map((q) => {
            const chips = U.chips(ESCALA, respostas[q.id] ? String(respostas[q.id]) : '', (v) => { respostas[q.id] = Number(v); });
            chips.setAttribute('aria-label', q.frase);
            const l = el('div', 'transferencia-linha perfis-linha-chips perfis-frase');
            l.append(el('span', 'transferencia-linha-rotulo', q.frase), chips);
            return l;
          });
          const sec = P.secao(t.nome, P.quadro(...linhas));
          const titulo = sec.querySelector('.transferencia-secao-titulo');
          if (titulo) titulo.prepend(forma(t.id));
          corpo.append(sec);
        });
        const ativas = estado.caracteristicas.filter((c) => c.ativa);
        if (ativas.length) {
          const chips = el('div', 'compras-chips');
          chips.setAttribute('role', 'group');
          chips.setAttribute('aria-label', 'Características que combinam com você');
          const pintar = () => chips.replaceChildren(...ativas.map((c) => {
            const on = marcadas.has(c.id);
            const b = el('button', 'compras-chip' + (on ? ' ativo' : ''));
            b.type = 'button';
            b.append(forma(c.traco), document.createTextNode(c.nome));
            if (c.descricao) b.title = c.descricao;
            b.setAttribute('aria-pressed', String(on));
            b.onclick = () => { if (on) marcadas.delete(c.id); else marcadas.add(c.id); pintar(); };
            return b;
          }));
          pintar();
          const l = el('div', 'transferencia-linha perfis-linha-chips');
          l.append(el('span', 'transferencia-linha-rotulo', 'Marque as que combinam'), chips);
          corpo.append(P.secao('Características', P.quadro(l)));
        }
        form.append(corpo);
        return {};
      },
      salvar: async () => {
        const falta = R.faltaNoQuestionario(respostas);
        if (falta) return 'Responda todas as frases (falta: "' + falta + '").';
        try { estado = await A.api('/perfis/meu', { metodo: 'PUT', corpo: { respostas, caracteristicaIds: [...marcadas] } }); } catch (e) { return A.mensagemErro(e); }
        U.avisar('Respostas enviadas. O seu perfil foi atualizado.');
        render();
        return undefined;
      },
    });
  }

  /** "Execução 5 · Planejamento 4" — os traços mais fortes da pessoa. */
  const resumoPessoa = (p) => {
    const fortes = R.TRACOS_PERFIL.map((t) => [t, p.niveis[t.id] || 0]).filter(([, n]) => n > 0).sort((a, b) => b[1] - a[1]).slice(0, 3);
    const n = p.caracteristicaIds.length;
    const origem = p.origem === 'questionario' ? ' · respondido pela pessoa em ' + window.CicluzDateFields.display(p.respondidoEm.slice(0, 10)) : p.origem === 'gestor' ? ' · ajustado por quem gerencia pessoas' : '';
    return (fortes.length ? fortes.map(([t, v]) => t.nome + ' ' + v).join(' · ') : 'Perfil ainda não preenchido') + (n ? ' · ' + n + (n === 1 ? ' característica' : ' características') : '') + origem;
  };

  function render() {
    if (!tela || !estado) return;
    const tracos = U.secao('Os seis traços');
    const lt = el('div', 'compras-lista');
    R.TRACOS_PERFIL.forEach((t) => {
      const cs = doTraco(t.id, true);
      const r = U.linhaLista({
        titulo: t.nome, detalhe: cs.length ? cs.map((c) => c.nome).join(', ') : (estado.podeEditar ? 'Nenhuma característica: toque para cadastrar' : 'Nenhuma característica cadastrada'),
        direita: el('span', 'account-list-state', cs.length + (cs.length === 1 ? ' característica' : ' características')),
        aoClicar: estado.podeEditar ? () => editarTraco(t) : undefined,
      });
      r.prepend(forma(t.id));
      lt.append(r);
    });
    tracos.append(lt);
    const pessoas = U.secao(estado.podeEditar ? 'Perfil das pessoas' : 'O seu perfil');
    const lp = el('div', 'compras-lista');
    if (!estado.pessoas.length) lp.append(U.vazio('Nenhuma pessoa.', 'As contas ativas aparecem aqui.'));
    estado.pessoas.forEach((p) => {
      const r = U.linhaLista({ titulo: p.nome, detalhe: resumoPessoa(p), aoClicar: () => editarPessoa(p) });
      const formas = el('span', 'perfis-formas');
      R.TRACOS_PERFIL.filter((t) => (p.niveis[t.id] || 0) >= 4).forEach((t) => formas.append(forma(t.id, t.nome + ' ' + p.niveis[t.id])));
      if (formas.childNodes.length) r.append(formas);
      lp.append(r);
    });
    pessoas.append(lp);
    const minha = estado.pessoas.find((p) => p.usuarioId === euId());
    const quest = U.secao('O seu questionário');
    const lq = el('div', 'compras-lista');
    lq.append(U.linhaLista({ titulo: 'Responder o questionário', detalhe: minha && minha.respondidoEm ? 'Respondido em ' + window.CicluzDateFields.display(minha.respondidoEm.slice(0, 10)) + '. Pode responder de novo.' : 'Ainda não respondido: 18 frases, leva uns 3 minutos.', aoClicar: () => questionario() }));
    quest.append(lq);
    tela.body.replaceChildren(quest, U.nota('Seis traços, cada um com a sua cor e forma, e as características de cada um. A atividade da Agenda diz o perfil que precisa e a Agenda sugere quem combina. Nada vai para a folha nem para o cadastro do colaborador.'), tracos, pessoas);
  }

  async function abrir() {
    if (!tela) tela = A.criarTela({ id: 'acessos-perfis', titulo: 'Perfis Comportamentais', tela: 'perfis' });
    tela.ativar();
    tela.body.replaceChildren(U.nota('Carregando…'));
    try { estado = await A.api('/perfis'); } catch (e) {
      // Servidor ocupado ou sem conexão: avisa e deixa tentar de novo sem sair da tela.
      const tentar = el('button', 'btn secondary', 'Tentar de novo');
      tentar.type = 'button';
      tentar.onclick = () => abrir();
      A.aviso(tela.body, 'Não foi possível abrir os perfis.', A.mensagemErro(e), tentar);
      return;
    }
    render();
  }
  A.registrar('perfis', abrir);
  window.CicluzPerfis = { forma, abrir, questionario, dados: () => estado, carregar: async () => { estado = await A.api('/perfis'); return estado; } };
})();
