/* Ver como celular (Rodrigo, 15/12/2026): o sistema dentro de molduras de aparelho, lado a lado.
   - Cada moldura é um iframe da mesma origem com a largura real do aparelho: as regras de 320/390/1024 do CSS valem como no celular.
   - O tema (Claro/Escuro) muda só a classe dark-theme dentro de cada moldura: não grava o tema salvo do aparelho (cicluz-tema).
   - Nada é gravado por esta página. As molduras abrem o sistema com os dados deste navegador, como abrir a aba normal. */
(() => {
  const APARELHOS = [
    { id: 'p320', nome: 'Celular pequeno · 320', largura: 320, altura: 640, ligado: true },
    { id: 'p390', nome: 'iPhone · 390', largura: 390, altura: 844, ligado: true },
    { id: 'ipad', nome: 'iPad · 768', largura: 768, altura: 1024, ligado: false, ipad: true },
    { id: 'ipadh', nome: 'iPad deitado · 1024', largura: 1024, altura: 768, ligado: true, ipad: true },
  ];
  const palco = document.getElementById('celular-palco');
  const endereco = document.getElementById('celular-endereco');
  const escala = document.getElementById('celular-escala');
  const grupo = document.getElementById('celular-aparelhos');
  let escuro = false;
  // No localhost, a tela começa por local.html (servidor de teste): abre a sessão de revisão só desta aba e vai para o index; fora dele, o index com o login.
  if (/^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname) && endereco.value === 'index.html') endereco.value = 'local.html';

  const pintarTema = (frame) => { try { const b = frame.contentDocument && frame.contentDocument.body; if (b) b.classList.toggle('dark-theme', escuro); } catch { /* outra origem: deixa como está */ } };
  const destino = () => { const v = endereco.value.trim() || 'index.html'; return /^[a-z][a-z0-9+.-]*:/i.test(v) || v.startsWith('//') ? 'index.html' : v; }; // só telas deste sistema

  const molduras = APARELHOS.map((a) => {
    const fig = document.createElement('figure'); fig.className = 'celular-aparelho'; fig.hidden = !a.ligado;
    const moldura = document.createElement('div'); moldura.className = 'celular-moldura' + (a.ipad ? ' ipad' : '');
    const frame = document.createElement('iframe'); frame.width = a.largura; frame.height = a.altura; frame.title = a.nome;
    frame.addEventListener('load', () => { pintarTema(frame); setTimeout(() => pintarTema(frame), 800); }); // o sistema aplica o tema salvo ao abrir; a moldura repõe o escolhido
    moldura.append(frame); const legenda = document.createElement('figcaption'); legenda.textContent = a.nome;
    fig.append(moldura, legenda); palco.append(fig);
    const b = document.createElement('button'); b.type = 'button'; b.className = 'celular-botao'; b.textContent = String(a.largura); b.title = a.nome;
    b.setAttribute('aria-pressed', String(a.ligado)); b.setAttribute('aria-label', a.nome);
    b.onclick = () => { fig.hidden = !fig.hidden; b.setAttribute('aria-pressed', String(!fig.hidden)); if (!fig.hidden && !frame.src) frame.src = destino(); };
    grupo.append(b);
    return { a, fig, frame };
  });

  const carregar = () => { const url = destino(); molduras.forEach((m) => { if (!m.fig.hidden) m.frame.src = url; else m.frame.removeAttribute('src'); }); };
  document.getElementById('celular-recarregar').onclick = carregar;
  endereco.addEventListener('keydown', (e) => { if (e.key === 'Enter') carregar(); });
  escala.addEventListener('change', () => document.body.style.setProperty('--escala', escala.value));
  document.body.style.setProperty('--escala', escala.value);
  document.querySelectorAll('[data-tema]').forEach((b) => {
    b.onclick = () => {
      escuro = b.dataset.tema === 'escuro';
      document.querySelectorAll('[data-tema]').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
      document.body.classList.toggle('celular-escuro', escuro); molduras.forEach((m) => pintarTema(m.frame));
    };
  });
  carregar();
})();
