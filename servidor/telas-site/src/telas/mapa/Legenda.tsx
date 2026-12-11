import { useState } from "react";
import { SITUACAO_ROTULO, type GrupoMapa, type SituacaoPosto } from "@cicluz/shared/dp/mapa-loja.ts";
import { LinhaDaLista, Numero } from "../../componentes/LinhaDaLista.tsx";
import { SecaoLista } from "../../componentes/SecaoLista.tsx";

// Legenda do DES - Mapa da Loja (pedido do Marco, 10/12/2026): o que cada situação do posto quer dizer e quantos postos estão em cada
// uma agora. Recolhida depois da primeira olhada; vem aberta enquanto há posto vago (é quando o gerente mais precisa ler).

const ORDEM: SituacaoPosto[] = ["vago", "aguardando", "completo", "folga", "sem-vaga"];
const EXPLICA: Record<SituacaoPosto, string> = {
  vago: "Falta gente: vaga prevista sem ninguém presente nem por chegar. Toque no posto para ver quem deveria estar e as reservas.",
  aguardando: "Ainda não deu a hora de entrada (mais a tolerância) de quem está escalado.",
  completo: "Todas as vagas previstas do dia com alguém presente.",
  folga: "O horário do posto não tem trabalho hoje.",
  "sem-vaga": "O posto trabalha hoje, mas não tem vaga prevista no Quadro de Lotação.",
};

/** Quantos postos em cada situação. */
export function contarSituacoes(grupos: readonly GrupoMapa[]): Record<SituacaoPosto, number> {
  const c = Object.fromEntries(ORDEM.map((s) => [s, 0])) as Record<SituacaoPosto, number>;
  for (const g of grupos) for (const l of g.linhas) c[l.situacao]++;
  return c;
}

export function Legenda({ grupos }: { grupos: readonly GrupoMapa[] }) {
  const c = contarSituacoes(grupos);
  const [aberta, setAberta] = useState<boolean | null>(null);
  const mostrar = aberta ?? c.vago > 0;
  return (
    <SecaoLista
      titulo="Legenda dos postos"
      corpoId="mapa-legenda"
      escondido={!mostrar}
      acao={
        <button
          key={mostrar ? "esconder" : "ver"}
          className="btn secondary"
          type="button"
          aria-expanded={mostrar}
          aria-controls="mapa-legenda"
          onClick={() => setAberta(!mostrar)}
        >
          {mostrar ? "Esconder a legenda" : "Ver a legenda"}
        </button>
      }
    >
      {ORDEM.map((s) => (
        <LinhaDaLista
          key={s}
          icone={s === "vago" ? "alerta" : s === "completo" ? "ok" : s === "aguardando" ? "relogio" : "casa"}
          titulo={SITUACAO_ROTULO[s]}
          texto={EXPLICA[s]}
          direita={<Numero valor={c[s]} alerta={s === "vago"} />}
        />
      ))}
    </SecaoLista>
  );
}

/** "2 de 3 presentes" do lugar inteiro (soma dos postos que trabalham hoje). */
export function presentesDoLugar(g: GrupoMapa) {
  let presentes = 0;
  let previstas = 0;
  for (const l of g.linhas) {
    presentes += l.presentes.length;
    previstas += l.previstas;
  }
  return { presentes, previstas };
}
