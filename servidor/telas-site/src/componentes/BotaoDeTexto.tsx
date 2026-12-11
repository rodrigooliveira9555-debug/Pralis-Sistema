import { useLayoutEffect, useRef } from "react";

// Botão de texto que convive com o ui-standards (README, "Coexistência"): key pelo texto, porque trocar o texto troca o nó e o site
// põe o svg no nó novo. Quando o texto muda pelo clique no próprio botão (Ver/Esconder), o foco volta para o nó novo; sem isso o
// teclado perderia o lugar (revisão de design, 10/12/2026).
type Props = { texto: string; acao: () => void; rotulo?: string; aberto?: boolean; controla?: string };

export function BotaoDeTexto({ texto, acao, rotulo, aberto, controla }: Props) {
  const no = useRef<HTMLButtonElement>(null);
  const voltar = useRef(false);
  useLayoutEffect(() => {
    if (voltar.current) no.current?.focus();
    voltar.current = false;
  }, [texto]);
  return (
    <button
      key={texto}
      ref={no}
      className="btn secondary"
      type="button"
      aria-label={rotulo}
      aria-expanded={aberto}
      aria-controls={controla}
      onClick={() => {
        voltar.current = true;
        acao();
        setTimeout(() => (voltar.current = false), 0);
      }}
    >
      {texto}
    </button>
  );
}
