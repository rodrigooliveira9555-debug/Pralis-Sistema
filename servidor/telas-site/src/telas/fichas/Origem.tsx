import type { Origem } from "./vaga.ts";

// A etiqueta de origem das linhas da ficha da vaga (P-81): o que é próprio da vaga, o que vem do cargo e o que é do posto.

// A da vaga em roxo (o que é próprio se destaca); as outras, a pílula sem fundo, no texto de sempre (contraste AA nos dois temas).
const PILULA: Record<Origem, [string, string]> = {
  Vaga: ["pill p-purple", "Da vaga"],
  Cargo: ["pill", "Do cargo"],
  Posto: ["pill", "Do posto"],
};

/** As linhas da ficha com a etiqueta da origem ao lado do nome. */
export const InfoComOrigem = ({ linhas }: { linhas: [string, string, Origem][] }) => (
  <dl className="profiles-info">
    {linhas.map(([k, v, o], i) => [
      <dt key={"t" + i}>
        {k + " "}
        <span className={PILULA[o][0]}>{PILULA[o][1]}</span>
      </dt>,
      <dd key={"d" + i}>{v || "—"}</dd>,
    ])}
  </dl>
);
