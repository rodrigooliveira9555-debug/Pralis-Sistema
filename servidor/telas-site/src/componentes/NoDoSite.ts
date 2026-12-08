import { useLayoutEffect } from "react";

// Nó pronto do site dentro de uma tela React (a linha do tempo das etapas, P.stepper; as seções Jornada e Documentações da ficha).
// O site desenha e cuida do nó; o React só o põe no lugar depois de desenhar (colocar: ao lado de um nó React, com .after/.before)
// e o tira ao desmontar. Por isso quem usa remonta o componente (key) para um nó novo, como o JavaScript antigo, que refazia tudo.

export function useNosDoSite(criar: () => (HTMLElement | null | undefined)[], colocar: (nos: HTMLElement[]) => void) {
  useLayoutEffect(() => {
    const nos = criar().filter((n): n is HTMLElement => !!n);
    if (nos.length) colocar(nos);
    return () => nos.forEach((n) => n.remove());
    // Só na montagem: o nó é refeito pela key de quem usa.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
}
