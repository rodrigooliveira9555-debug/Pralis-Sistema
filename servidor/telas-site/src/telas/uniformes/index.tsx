import { createRoot } from "react-dom/client";
import { flushSync } from "react-dom";
import { criarLoja } from "../../site/loja.ts";
import { Estoque, type EstadoEstoque } from "./Estoque.tsx";
import { Entrega, type EstadoEntrega } from "./Entrega.tsx";
import { ResumoDosTipos, UniformePorCargo, type EstadoTipos } from "./Tipos.tsx";

// Partes em React das telas de Uniformes (pedido do Marco, 10/12/2026: telas do DP "mais ricas, profissionais, fáceis de usar").
// As telas continuam as do site (dist/uniforms.js e dist/uniform-types.js: moldura, cabeçalho, janelas de lançamento, de configurar
// a peça, do tipo e do vínculo); o que é desenhado aqui substitui, na mesma entrega, o pedaço antigo que fazia o mesmo:
// - Estoque › DES - Uniformes: resumo, filtros e tabela (antes renderStock);
// - DES - Uniformes Entrega (-) Recebimento (+): resumo, colaborador em destaque com o bonequinho e o histórico com filtros (antes
//   renderHistory);
// - DES - Tipos de Uniforme: o resumo, em cima da lista de tipos, e o uniforme por cargo, embaixo (partes novas; a lista e o
//   quadro continuam de dist/uniform-types.js).
// O site chama window.CicluzUniformesTelas para redesenhar; cada gravação avisa por "cicluz-uniformes-atualizados".

declare global {
  interface Window {
    CicluzUniformesTelas?: {
      estoque(aviso?: string): void;
      entrega(): void;
      tipos(): void;
    };
  }
}

const visivel = (id: string) => document.getElementById(id)?.classList.contains("show") ?? false;

export function montarUniformes() {
  const casaEstoque = document.getElementById("uniforms-panel-stock");
  const casaEntrega = document.querySelector<HTMLElement>("#uniforms-panel-launch > .uniforms-history");
  const casaTipos = document.querySelector<HTMLElement>("#uniform-types-view .uniform-types-resumo");
  const casaKits = document.querySelector<HTMLElement>("#uniform-types-view .uniform-types-kits");
  if (!casaEstoque || !casaEntrega || !casaTipos || !casaKits) return;
  const estoque = criarLoja<EstadoEstoque>({ versao: 0, aviso: "" });
  const entrega = criarLoja<EstadoEntrega>({ versao: 0 });
  const tipos = criarLoja<EstadoTipos>({ versao: 0, filtro: { busca: "", mostrar: "" }, foco: 0 });
  flushSync(() => createRoot(casaEstoque).render(<Estoque loja={estoque} />));
  flushSync(() => createRoot(casaEntrega).render(<Entrega loja={entrega} />));
  flushSync(() => createRoot(casaTipos).render(<ResumoDosTipos loja={tipos} />));
  flushSync(() => createRoot(casaKits).render(<UniformePorCargo loja={tipos} />));
  const subir = <T extends { versao: number }>(l: ReturnType<typeof criarLoja<T>>, extra: Partial<T> = {}) =>
    flushSync(() => l.mudar({ ...extra, versao: l.ler().versao + 1 } as Partial<T>));
  window.CicluzUniformesTelas = {
    estoque: (aviso = "") => subir(estoque, { aviso }),
    entrega: () => subir(entrega),
    tipos: () => subir(tipos),
  };
  // Gravação daqui ou leitura nova do servidor: redesenha o que estiver à vista. As pessoas também mudam os nomes e as situações.
  const repintar = () => {
    if (visivel("uniforms-view")) {
      subir(estoque);
      subir(entrega);
    }
    if (visivel("uniform-types-view")) subir(tipos);
  };
  window.addEventListener("cicluz-uniformes-atualizados", repintar);
  window.addEventListener("cicluz-pessoas-atualizadas", repintar);
}
