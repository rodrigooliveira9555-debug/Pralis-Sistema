/*
 * WhatsApp da empresa nas telas antigas (Evolution, só TESTE desde 10/12/2026; D-05). Um botão só por ato, o mesmo de antes:
 * "Confirmar pelo WhatsApp" (aviso de ausência, 09a) e "Lembrar pelo WhatsApp" (atestado pendente, 09b). Com o canal ligado para a
 * empresa, a mensagem sai pelo servidor (POST /api/dp/ocorrencias/:id/whatsapp, com o texto do que está GRAVADO); desligado, o botão
 * abre o wa.me com a mensagem pronta, como antes (quem envia é a pessoa). Número fora da lista de teste: nada sai e o mesmo botão
 * passa a abrir o wa.me. Também lista as mensagens que a pessoa mandou ao chip (GET /api/whatsapp/recebidas) para virar o aviso.
 */
(function () {
  'use strict';
  const SEM_CONEXAO = 'Sem conexão com o servidor. Nada foi enviado.';
  const FALHOU = 'Não foi possível enviar pelo WhatsApp. Tente de novo.';
  const FORA = 'Número fora da lista de teste do WhatsApp: nada foi enviado. Toque em "Abrir no WhatsApp" para mandar como antes.';
  let ligado = false, lendo = null, lido = false;

  async function pedir(metodo, caminho, corpo) {
    try {
      const r = await fetch(caminho, { method: metodo, credentials: 'same-origin', headers: { 'content-type': 'application/json' }, ...(corpo ? { body: JSON.stringify(corpo) } : {}) });
      let j = null; try { j = await r.json(); } catch (e) { /* resposta sem corpo */ }
      return r.ok ? { ok: true, data: j && j.data } : { ok: false, status: r.status, erro: (j && j.title) || FALHOU };
    } catch (e) { return { ok: false, status: 0, erro: SEM_CONEXAO }; }
  }

  // Situação do canal para a empresa: lida uma vez por sessão da página (muda só com a configuração do servidor).
  function carregar() {
    if (lido) return Promise.resolve(ligado);
    if (!lendo) lendo = pedir('GET', '/api/whatsapp/situacao').then((r) => { if (r.ok) { ligado = !!r.data?.ativo; lido = true; } lendo = null; return ligado; });
    return lendo;
  }
  const ativo = () => ligado;

  function abrir(url) {
    const U = window.CicluzUniformUI;
    if (U) U.openExternal(url); else window.open(url, '_blank', 'noopener');
  }
  const hora = (iso) => { const d = new Date(iso); return Number.isNaN(d.getTime()) ? '' : d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }); };

  // O clique do botão. alvo(): { id, finalidade, numero, texto } da ocorrência (id vazio = não gravada); nota: onde dizer o resultado.
  // Uso: const c = usar(nota, alvo); const b = button('Confirmar pelo WhatsApp', () => c.clicar(b)); c.limpar(b) volta ao início.
  function usar(nota, alvo) {
    const rotulos = new WeakMap();
    const dizer = (texto, erro) => { if (!nota) return; nota.textContent = texto; nota.hidden = !texto; nota.setAttribute('role', erro ? 'alert' : 'status'); };
    async function clicar(botao) {
      if (botao.dataset.link) return abrir(botao.dataset.link);
      const a = alvo();
      if (!a) return;
      // Desligado: o wa.me de sempre (D-05, reserva).
      if (!ligado || !a.id) return window.CicluzGP?.openWhatsApp(a.numero || '', a.texto);
      botao.disabled = true; botao.setAttribute('aria-busy', 'true'); dizer('Enviando…');
      const r = await pedir('POST', '/api/dp/ocorrencias/' + encodeURIComponent(a.id) + '/whatsapp', { finalidade: a.finalidade });
      botao.disabled = false; botao.removeAttribute('aria-busy');
      if (!r.ok) return dizer(r.erro, true);
      if (r.data.canal === 'link' && r.data.link) {
        rotulos.set(botao, botao.textContent); botao.dataset.link = r.data.link; botao.textContent = 'Abrir no WhatsApp';
        return dizer(FORA);
      }
      if (r.data.canal === 'link') return dizer('A pessoa não tem WhatsApp cadastrado: nada foi enviado.', true);
      dizer('Enviado pelo WhatsApp da empresa às ' + hora(r.data.enviadoEm) + '.');
    }
    function limpar(botao) {
      if (botao.dataset.link) { delete botao.dataset.link; botao.textContent = rotulos.get(botao) || botao.textContent; }
      dizer('');
    }
    return { clicar, limpar };
  }

  // Mensagens recebidas da pessoa no dia da falta e no anterior: { mensagens: [{ id, chegouEm, texto }] } ou { erro }.
  async function recebidas(colaboradorId, dia) {
    const r = await pedir('GET', '/api/whatsapp/recebidas?colaboradorId=' + encodeURIComponent(colaboradorId) + '&dia=' + encodeURIComponent(dia));
    return r.ok ? { mensagens: r.data.mensagens || [] } : { erro: r.status === 0 ? 'Sem conexão com o servidor.' : r.erro };
  }

  window.CicluzWhatsappCanal = { carregar, ativo, usar, recebidas };
})();
