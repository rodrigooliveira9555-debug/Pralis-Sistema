/*
 * Produtos — peças de apoio do cadastro (S1: ProdutoScanner, ProdutoFoto, ProdutoFotoAmpliada, pages/produtos/[id]/historico.vue).
 * O cadastro de Unidades de Medida (S1: /unidades_medida) saiu daqui: é a tela nova /novo/unidades-medida (migração, entrega 11, 21/12/2026).
 * O S2 não tem servidor: a foto é reduzida e guardada no navegador; o leitor usa a câmera do aparelho.
 */
(function () {
  'use strict';
  const U = window.CicluzComprasUI;
  const { el, entrada } = U;

  /* ---------- Foto ---------- */
  const TIPOS_FOTO = ['image/jpeg', 'image/png', 'image/webp'];
  const LIMITE_FOTO = 8 * 1024 * 1024;
  /** Reduz a imagem (lado maior 320 px, JPEG): a foto vai no documento do Compras, que o banco limita a 4 MB. */
  function reduzirImagem(arquivo) {
    return new Promise((ok, falha) => {
      const leitor = new FileReader();
      leitor.onerror = () => falha(new Error('leitura'));
      leitor.onload = () => {
        const img = new Image();
        img.onerror = () => falha(new Error('imagem'));
        img.onload = () => {
          const escala = Math.min(1, 320 / Math.max(img.width, img.height));
          const c = document.createElement('canvas');
          c.width = Math.round(img.width * escala); c.height = Math.round(img.height * escala);
          c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
          ok(c.toDataURL('image/jpeg', 0.8));
        };
        img.src = leitor.result;
      };
      leitor.readAsDataURL(arquivo);
    });
  }
  /**
   * Bloco de foto do formulário (Tirar foto, Galeria, arrastar e soltar, Remover). Devolve { no, valor() }.
   * textos: para outro cadastro reaproveitar o bloco (ex.: peça do patrimônio) com as próprias frases.
   */
  function campoFoto(atual, nomeProduto, textos = {}) {
    const T = { vazio: 'Adicione uma foto do produto', pendente: 'A foto nova é gravada ao salvar o produto.', coisa: 'produto', ...textos };
    let valor = atual || null;
    let pendente = false;
    // Foto no padrão ANEXOS (Rodrigo, 26/11/2026): uma linha "Foto" com o resumo e a seta; tocar abre o painel Anexar (Tirar foto, Escolher da galeria); a foto
    // escolhida aparece embaixo da linha, com a miniatura e o excluir (círculo cinza, vermelho ao passar). Nada de botões soltos no meio do formulário.
    const box = el('div', 'compras-foto transferencia-tela');
    const erro = el('p', 'profiles-error');
    const camera = entrada('file'); camera.accept = 'image/*'; camera.setAttribute('capture', 'environment'); camera.hidden = true;
    const galeria = entrada('file'); galeria.accept = TIPOS_FOTO.join(','); galeria.hidden = true;
    const receber = async (arquivo) => {
      erro.textContent = '';
      if (!arquivo) return;
      if (!TIPOS_FOTO.includes(arquivo.type)) { erro.textContent = 'Formato não aceito. Envie JPEG, PNG ou WebP.'; return; }
      if (arquivo.size > LIMITE_FOTO) { erro.textContent = 'Foto acima de 8 MB.'; return; }
      try { valor = await reduzirImagem(arquivo); pendente = true; desenha(); } catch (e) { erro.textContent = 'Não foi possível ler a imagem.'; }
    };
    camera.onchange = () => receber(camera.files[0]);
    galeria.onchange = () => receber(galeria.files[0]);
    box.addEventListener('dragover', (e) => { e.preventDefault(); box.classList.add('arrastando'); });
    box.addEventListener('dragleave', () => box.classList.remove('arrastando'));
    box.addEventListener('drop', (e) => { e.preventDefault(); box.classList.remove('arrastando'); receber(e.dataTransfer.files[0]); });
    const quadro = el('div', 'transferencia-quadro');
    const abre = el('button', 'transferencia-linha transferencia-linha-acao'); abre.type = 'button';
    const resumo = el('span', 'transferencia-linha-valor');
    const seta = el('span', 'transferencia-seta'); seta.setAttribute('aria-hidden', 'true'); seta.innerHTML = U.svg('<path d="m9 5 7 7-7 7"/>');
    abre.append(el('span', 'transferencia-linha-rotulo', textos.rotulo || 'Foto'), resumo, seta);
    const painel = el('div', 'compras-escolha-painel compras-aniv-painel compras-data-painel transferencia-anexos-painel');
    const abrirPainel = U.flutuante(abre, painel);
    const OPCOES = [['Tirar foto', '<path d="M4 8h3l2-3h6l2 3h3v11H4zM12 17a4 4 0 1 0 0-8 4 4 0 0 0 0 8Z"/>', () => camera.click()], ['Escolher da galeria', '<path d="M4 5h16v14H4zM4 16l5-5 4 4 3-3 4 4M9 9.5h.01"/>', () => galeria.click()]];
    painel.append(el('p', 'transferencia-folha-titulo', 'Anexar foto'));
    const opcoes = el('div', 'transferencia-quadro');
    OPCOES.forEach(([nome, icone, acao]) => { const l = el('button', 'transferencia-linha transferencia-linha-acao'); l.type = 'button'; const c = el('span', 'transferencia-circulo'); c.setAttribute('aria-hidden', 'true'); c.innerHTML = U.svg(icone); l.append(el('span', 'transferencia-linha-rotulo', nome), c); l.onclick = () => { abrirPainel(false); acao(); }; opcoes.append(l); });
    painel.append(opcoes);
    abre.onclick = () => abrirPainel(painel.hidden);
    const previa = el('div', 'compras-foto-previa');
    function desenha() {
      resumo.textContent = valor ? '1 foto' : 'Nenhuma';
      previa.replaceChildren();
      if (valor) {
        const l = el('div', 'transferencia-linha');
        const img = el('img', 'compras-foto-miniatura'); img.src = valor; img.alt = 'Foto de ' + (nomeProduto() || T.coisa); img.onclick = () => fotoAmpliada(valor, nomeProduto());
        const nome = el('span', 'transferencia-linha-rotulo', 'Foto de ' + (nomeProduto() || T.coisa)); nome.style.flex = '1 1 auto'; nome.style.maxWidth = 'none';
        const del = el('button', 'transferencia-circulo transferencia-circulo-excluir'); del.type = 'button'; del.title = 'Remover foto'; del.setAttribute('aria-label', 'Remover foto'); del.innerHTML = U.svg('<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>'); del.onclick = () => { valor = null; pendente = true; desenha(); };
        l.append(img, nome, del);
        if (pendente) l.append(Object.assign(el('small', 'profiles-note'), { textContent: T.pendente }));
        previa.append(l);
      }
    }
    desenha();
    quadro.append(abre, previa, painel);
    box.append(quadro, erro, camera, galeria);
    return { no: box, valor: () => valor };
  }
  function fotoAmpliada(src, titulo) {
    U.dialogo({
      titulo: titulo || 'Foto do produto',
      largo: true,
      montar: (form) => { const img = el('img', 'compras-foto-ampliada'); img.src = src; img.alt = titulo || 'Foto do produto'; form.append(img); },
    });
  }

  window.CicluzProdutoExtras = { campoFoto };
})();
