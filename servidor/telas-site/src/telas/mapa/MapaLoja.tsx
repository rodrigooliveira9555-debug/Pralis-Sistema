import { useState } from "react";
import type { MapaLojaResposta } from "@cicluz/shared/dp/mapa-loja.ts";
import type { BemDaPlanta, PlantaDaLoja } from "@cicluz/shared/dp/planta-loja.ts";
import type { Lido } from "../../api/dp.ts";
import { Abas, PainelDaAba } from "../../componentes/Abas.tsx";
import { MapaTela, type EstadoMapa } from "./MapaTela.tsx";
import { PlantaTela } from "./PlantaTela.tsx";

// DES - Mapa da Loja em duas abas (21/12/2026, Marco: "o organograma da empresa vai ser o mapa da loja"): a PLANTA clicável (setores,
// móveis, quem trabalha e o patrimônio) e a lista HOJE POR POSTO de sempre (vagos, resumo do dia, reservas). As duas leem o mesmo
// GET /api/dp/mapa-loja; o convite pelo WhatsApp feito numa aba atualiza a outra.

export type Aba = "planta" | "hoje";
const ABAS = [
  ["planta", "Planta da loja"],
  ["hoje", "Hoje por posto"],
] as const;

export type Carga = { loja: string; planta: Lido<PlantaDaLoja>; bens: Lido<BemDaPlanta[]> };

/** abaInicial e aoTrocarAba: quem relê a tela (abrir de novo, Tentar de novo) volta para a aba em que o gerente estava. */
export function MapaLoja({
  estado,
  carga,
  tentar,
  abaInicial,
  aoTrocarAba,
}: {
  estado: EstadoMapa;
  carga: Carga | null;
  tentar: () => void;
  abaInicial: Aba;
  aoTrocarAba: (a: Aba) => void;
}) {
  const [aba, setAbaLocal] = useState<Aba>(abaInicial);
  const setAba = (a: Aba) => {
    setAbaLocal(a);
    aoTrocarAba(a);
  };
  const [atualizado, setAtualizado] = useState<MapaLojaResposta | null>(null);
  if (estado.tipo !== "pronto") return <MapaTela estado={estado} tentar={tentar} />;
  const mapa = atualizado ?? estado.dados;
  return (
    <>
      <Abas prefixo="mapa-loja" rotulo="Mapa da Loja" abas={ABAS} atual={aba} aoTrocar={setAba} />
      <PainelDaAba prefixo="mapa-loja" chave="planta" atual={aba}>
        {!carga ? (
          <p className="profiles-note" role="status">
            Carregando a planta…
          </p>
        ) : carga.planta.erro !== undefined ? (
          <>
            <p className="people-alert" role="alert">
              {carga.planta.erro}
            </p>
            <button className="btn ghost" type="button" onClick={tentar}>
              Tentar de novo
            </button>
          </>
        ) : (
          <PlantaTela
            loja={carga.loja}
            planta={carga.planta.dados}
            mapa={mapa}
            bens={carga.bens}
            aoAtualizarMapa={setAtualizado}
          />
        )}
      </PainelDaAba>
      <PainelDaAba prefixo="mapa-loja" chave="hoje" atual={aba}>
        <MapaTela estado={{ tipo: "pronto", dados: mapa }} tentar={tentar} aoAtualizar={setAtualizado} />
      </PainelDaAba>
    </>
  );
}
