/** Imprime uma página pronta num quadro escondido, sem abrir janela (o quadro sai depois de um minuto). */
export function imprimir(html: string) {
  const quadro = document.createElement("iframe");
  quadro.title = "Impressão";
  quadro.className = "uniforms-print-frame";
  quadro.srcdoc = html;
  quadro.onload = () => {
    try {
      quadro.contentWindow?.print();
    } finally {
      setTimeout(() => quadro.remove(), 60000);
    }
  };
  document.body.append(quadro);
}
