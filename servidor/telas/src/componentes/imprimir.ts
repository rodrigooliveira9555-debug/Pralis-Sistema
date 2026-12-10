// Impressão num quadro invisível com a impressão do navegador (o mesmo jeito do site antigo, dist/producao/telas-patrimonio.js › imprimirHtml):
// a página monta o conteúdo com `montar` e o quadro some depois de imprimir. Texto entra como texto (sem HTML de fora).

export type Criar = (tag: string, texto?: string | null, estilo?: string) => HTMLElement;

export function imprimir(titulo: string, montar: (doc: Document, criar: Criar) => void) {
  const quadro = document.createElement("iframe");
  quadro.setAttribute("aria-hidden", "true");
  quadro.tabIndex = -1;
  quadro.style.cssText = "position:fixed;width:0;height:0;border:0;right:0;bottom:0";
  document.body.append(quadro);
  const doc = quadro.contentDocument;
  const janela = quadro.contentWindow;
  if (!doc || !janela) {
    quadro.remove();
    return;
  }
  doc.open();
  doc.write('<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title></title></head><body></body></html>');
  doc.close();
  doc.title = titulo;
  const criar: Criar = (tag, texto, estilo) => {
    const x = doc.createElement(tag);
    if (texto != null) x.textContent = texto;
    if (estilo) x.style.cssText = estilo;
    return x;
  };
  doc.body.style.cssText = "font:13px/1.45 Arial,sans-serif;color:#111;margin:24px";
  montar(doc, criar);
  const limpar = () => {
    if (quadro.isConnected) quadro.remove();
  };
  janela.addEventListener("afterprint", limpar);
  setTimeout(limpar, 120000);
  janela.focus();
  janela.print();
}
