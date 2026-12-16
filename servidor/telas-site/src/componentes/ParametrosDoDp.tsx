import { useLayoutEffect, useRef } from "react";
import type { GrupoParametroDp } from "@cicluz/shared/dp/parametros-definicoes.ts";
import { site } from "../site/globais.ts";

// Os Parâmetros do DP de uma tela React (15/12/2026: cada grupo fica na tela onde vale; a tela "DES - Parâmetros do DP" saiu do menu).
// Quem desenha é o site (dist/dp/parametros-dp.js, o mesmo bloco das telas em JavaScript): o React só dá a caixa vazia e a registra.
// A tela chama site().CicluzParametrosDp?.atualizar() ao abrir, para ler o servidor. O bloco carrega depois do pacote React
// (dist/index.html), então a tela montada na carga da página registra a caixa quando a página termina de carregar.

export function ParametrosDoDp({ grupos }: { grupos: readonly GrupoParametroDp[] }) {
  const caixa = useRef<HTMLDivElement>(null);
  const chave = grupos.join(",");
  useLayoutEffect(() => {
    const registrar = () => {
      if (caixa.current) site().CicluzParametrosDp?.montar(caixa.current, grupos);
    };
    if (site().CicluzParametrosDp) registrar();
    else window.addEventListener("load", registrar, { once: true });
    return () => window.removeEventListener("load", registrar);
    // Os grupos entram pela chave: a mesma lista em outro array não remonta.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chave]);
  return <div ref={caixa} className="parametros-dp-caixa" />;
}
