import { flushSync } from "react-dom";
import { createRoot } from "react-dom/client";
import { site } from "../../site/globais.ts";
import { DIAS, type Horario } from "./regras.ts";

// As faixas de um horário como cartões só de leitura (o mesmo desenho da janela de edição): nome (ou "Faixa N"), dias, Abre às e
// Fecha às. VND - Grupos de Vendas (dist/groups.js) mostra embaixo do horário escolhido no subgrupo; recebe o nó pronto.

function Cartao({ f, i }: { f: Horario["faixas"][number]; i: number }) {
  const nome = f.nome || "Faixa " + (i + 1);
  const dias = new Set(f.dias);
  return (
    <fieldset className="compras-fieldset">
      <legend>{nome}</legend>
      <div className="compras-campo">
        <span className="compras-rotulo">Dias</span>
        <div className="compras-chips compras-dias-grade" role="group" aria-label={"Dias da faixa " + nome}>
          {DIAS.map(([chave, curto, longo]) => (
            <button
              key={chave}
              className={"compras-chip" + (dias.has(chave) ? " ativo" : "")}
              type="button"
              tabIndex={-1}
              title={longo}
              aria-label={longo}
              aria-pressed={dias.has(chave)}
            >
              {curto}
            </button>
          ))}
        </div>
      </div>
      <div className="compras-campo">
        <span className="compras-rotulo">Abre às</span>
        <span>{f.abre}</span>
      </div>
      <div className="compras-campo">
        <span className="compras-rotulo">Fecha às</span>
        <span>{f.fecha + (f.fecha < f.abre ? " (dia seguinte)" : "")}</span>
      </div>
    </fieldset>
  );
}

/** O nó div.compras-etapa com um quadro por faixa (vazio sem horário). */
export function cartoesDasFaixas(h: Horario | null | undefined) {
  const caixa = document.createElement("div");
  caixa.className = "compras-etapa";
  const faixas = h && h.faixas ? h.faixas : [];
  if (!faixas.length) return caixa;
  flushSync(() =>
    createRoot(caixa).render(
      <>
        {faixas.map((f, i) => (
          <Cartao key={i} f={f} i={i} />
        ))}
      </>,
    ),
  );
  // Os ícones das linhas, pelo nome do campo (como cada quadro da antiga).
  caixa.querySelectorAll<HTMLElement>(":scope > fieldset").forEach((q) => site().CicluzComprasUI?.iconarLinhas?.(q));
  return caixa;
}
