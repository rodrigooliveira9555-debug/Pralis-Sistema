// Aviso de componente restrito no PGR na compra (DP bloco 13.6; CONV L187–193): o MER - Pedido de Compra e o pedido urgente
// mostram, em âmbar, os produtos marcados como saneante que têm componente restrito no DES - PGR / Riscos. Só avisa: nunca
// bloqueia o pedido. Os restritos vêm do servidor (GET /api/produtos/alertas-restritos); sem servidor ou sem permissão, não avisa.
// O texto segue textoDoAlerta (servidor/shared/src/dp/pgr.ts).
(function () {
  'use strict';

  function carregar() {
    return fetch('/api/produtos/alertas-restritos', { credentials: 'same-origin' })
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => {
        const lista = (j && (j.data || j).produtos) || [];
        return new Map(lista.map((p) => [p.produtoId, p.componentes || []]));
      })
      .catch(() => new Map());
  }

  const texto = (nome, componentes) =>
    nome + ' contém componente restrito no PGR: ' + componentes.map((c) => c.nome + ' (' + c.motivo + ')').join('; ') + '.';

  /** Caixa de aviso (escondida até haver restrito). mostrar(ids) redesenha com os produtos escolhidos. */
  function caixa(nomeDe) {
    const box = document.createElement('div');
    box.className = 'compras-alerta compras-alerta-pgr';
    box.setAttribute('role', 'status');
    box.hidden = true;
    const pronto = carregar();
    function mostrar(ids) {
      pronto.then((mapa) => {
        const vistos = [...new Set(ids)].filter((id) => mapa.get(id) && mapa.get(id).length);
        box.replaceChildren(
          ...vistos.map((id) => {
            const p = document.createElement('p');
            p.className = 'compras-alerta-texto';
            p.textContent = texto(nomeDe(id), mapa.get(id));
            return p;
          }),
        );
        if (vistos.length) {
          const n = document.createElement('p');
          n.className = 'profiles-note';
          n.textContent = 'O pedido não é bloqueado. Confira a FDS e o EPI antes de comprar.';
          box.append(n);
        }
        box.hidden = !vistos.length;
      });
    }
    return { box, mostrar };
  }

  window.CicluzComprasRestritos = { caixa, texto };
})();
