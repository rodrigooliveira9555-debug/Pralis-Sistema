import { useState } from "react";

// Os botões de baixo de cada item de uma lista dentro de um quadro (CicluzComprasUI.acoesDaLista, de dist/compras/ui.js): "Excluir …"
// (pede um segundo toque para confirmar) e, no último item, "Adicionar …". Mesmo HTML de botaoExcluirItem e botaoAdicionarItem; cada
// botão numa caixinha própria (compras-item-acao). Quem usa põe a linha (compras-form-rodape compras-item-acoes) logo depois do item.

const LIXO = "M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v6M14 11v6";
const MAIS = "M12 5v14M5 12h14";

/** Excluir com confirmação: o primeiro toque troca o texto para "Toque de novo"; o segundo exclui. */
export function BotaoExcluirItem({ rotulo, aoExcluir }: { rotulo: string; aoExcluir: () => void }) {
  const [confirmando, setConfirmando] = useState(false);
  return (
    <button
      className="btn acao-com-circulo acao-do-quadro acao-apagar compras-excluir-item"
      type="button"
      aria-label={confirmando ? rotulo + ": toque de novo para confirmar" : rotulo}
      onClick={() => (confirmando ? aoExcluir() : setConfirmando(true))}
    >
      <span>{confirmando ? "Toque de novo" : rotulo}</span>
      <svg className="footer-action-icon" viewBox="0 0 24 24" aria-hidden="true">
        <path d={LIXO} />
      </svg>
    </button>
  );
}

/** Botão de dentro do quadro (acao-do-quadro): cinza; ao passar o mouse, na cor do cabeçalho. */
export const BotaoAdicionarItem = ({ rotulo, aoAdicionar }: { rotulo: string; aoAdicionar: () => void }) => (
  <button
    className="btn acao-com-circulo acao-do-quadro compras-adicionar-item"
    type="button"
    aria-label={rotulo}
    onClick={aoAdicionar}
  >
    <span>{rotulo}</span>
    <svg className="footer-action-icon" viewBox="0 0 24 24" aria-hidden="true">
      <path d={MAIS} />
    </svg>
  </button>
);
