import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import {
  caixaDoPoligono,
  enquadrar,
  pontoDoRotulo,
  type AndarDaPlanta,
  type Vista,
} from "@cicluz/shared/dp/planta-loja.ts";

// Desenho do andar (DES - Mapa da Loja, planta da loja, 21/12/2026). Camadas: setores (área clicável, pintada pela situação de hoje),
// paredes e móveis do levantamento (só desenho) e as peças (área clicável de cada móvel). Escolher um setor ou uma peça leva a
// "câmera" até ele (viewBox animado em 420 ms; sem animação com prefers-reduced-motion). Teclado: Tab passa pelos setores; as peças
// entram na ordem de Tab só dentro do setor escolhido (o andar tem até 84 peças); Enter ou espaço escolhe.

export type Escolha = { tipo: "setor"; id: string } | { tipo: "peca"; id: string; setorId: string | null };
export type MarcaDoSetor = { rotulo: string | null; alerta: boolean; vinculado: boolean; descricao: string };

const DURACAO = 420;
const suave = (t: number) => 1 - Math.pow(1 - t, 3);
const semMovimento = () => typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;

function useCamera(alvo: Vista) {
  const [vista, setVista] = useState<Vista>(alvo);
  const atual = useRef<Vista>(alvo);
  const chave = alvo.join(",");
  useEffect(() => {
    const de = atual.current;
    if (semMovimento()) {
      atual.current = alvo;
      setVista(alvo);
      return;
    }
    let quadro = 0;
    const inicio = performance.now();
    const passo = (agora: number) => {
      const t = Math.min(1, (agora - inicio) / DURACAO);
      const k = suave(t);
      const v = de.map((x, i) => x + (alvo[i]! - x) * k) as Vista;
      atual.current = v;
      setVista(v);
      if (t < 1) quadro = requestAnimationFrame(passo);
    };
    quadro = requestAnimationFrame(passo);
    return () => cancelAnimationFrame(quadro);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- a câmera anda quando o alvo muda (comparado pelo valor)
  }, [chave]);
  return vista;
}

const teclaEscolhe = (ev: KeyboardEvent, fazer: () => void) => {
  if (ev.key !== "Enter" && ev.key !== " ") return;
  ev.preventDefault();
  fazer();
};

export function Planta({
  andar,
  escolha,
  aoEscolher,
  marcas,
  pecasVinculadas,
  zoom,
}: {
  andar: AndarDaPlanta;
  escolha: Escolha | null;
  aoEscolher: (e: Escolha | null) => void;
  marcas: Record<string, MarcaDoSetor>;
  pecasVinculadas: Set<string>;
  /** Aproximação pedida pelos botões (1 = andar inteiro). */
  zoom: number;
}) {
  const setorEscolhido = escolha?.tipo === "setor" ? escolha.id : escolha?.tipo === "peca" ? escolha.setorId : null;
  const pecaEscolhida = escolha?.tipo === "peca" ? andar.pecas.find((p) => p.id === escolha.id) : undefined;
  const setor = andar.setores.find((s) => s.id === setorEscolhido);
  const alvo: Vista = pecaEscolhida
    ? enquadrar(pecaEscolhida.caixa, andar.vista, 2.2)
    : setor
      ? enquadrar(caixaDoPoligono(setor.poligono), andar.vista, 0.12)
      : zoomNoCentro(andar.vista, zoom);
  const vista = useCamera(alvo);
  // Letra em unidades da folha: acompanha o zoom sem ficar ilegível no andar inteiro.
  const letra = Math.max(7, andar.vista[2] / 75);

  return (
    <svg
      className="planta-svg"
      viewBox={vista.join(" ")}
      role="group"
      aria-label={"Planta do " + andar.nome + ": toque num setor ou num móvel"}
      onClick={(ev) => {
        if (ev.target === ev.currentTarget) aoEscolher(null);
      }}
    >
      <g className="planta-setores">
        {andar.setores.map((s) => {
          const m = marcas[s.id];
          const ativo = s.id === setorEscolhido;
          return (
            <polygon
              key={s.id}
              points={s.poligono.map((p) => p.join(",")).join(" ")}
              className="planta-setor"
              data-ativo={ativo || undefined}
              data-alerta={m?.alerta || undefined}
              data-sem-vinculo={m && !m.vinculado ? true : undefined}
              role="button"
              tabIndex={0}
              aria-pressed={ativo}
              aria-label={"Setor " + s.nome + (m ? ". " + m.descricao : "")}
              onClick={() => aoEscolher({ tipo: "setor", id: s.id })}
              onKeyDown={(ev) => teclaEscolhe(ev, () => aoEscolher({ tipo: "setor", id: s.id }))}
            />
          );
        })}
      </g>
      <path className="planta-paredes" d={andar.paredes} aria-hidden="true" />
      <path
        className="planta-linhas-paredes"
        d={andar.linhasParedes}
        vectorEffect="non-scaling-stroke"
        aria-hidden="true"
      />
      <path className="planta-moveis" d={andar.desenho} vectorEffect="non-scaling-stroke" aria-hidden="true" />
      <g className="planta-pecas">
        {andar.pecas.map((p) => {
          const ativa = p.id === pecaEscolhida?.id;
          const [x0, y0, x1, y1] = p.caixa;
          const doSetor = p.setorId !== null && p.setorId === setorEscolhido;
          return (
            <rect
              key={p.id}
              x={x0 - 1}
              y={y0 - 1}
              width={x1 - x0 + 2}
              height={y1 - y0 + 2}
              rx={2}
              className="planta-peca"
              data-ativa={ativa || undefined}
              data-do-setor={doSetor || undefined}
              data-vinculada={pecasVinculadas.has(p.id) || undefined}
              vectorEffect="non-scaling-stroke"
              role="button"
              tabIndex={doSetor || ativa ? 0 : -1}
              aria-pressed={ativa}
              aria-label={p.nome + (pecasVinculadas.has(p.id) ? ", com patrimônio" : ", sem patrimônio")}
              onClick={(ev) => {
                ev.stopPropagation();
                aoEscolher({ tipo: "peca", id: p.id, setorId: p.setorId });
              }}
              onKeyDown={(ev) => teclaEscolhe(ev, () => aoEscolher({ tipo: "peca", id: p.id, setorId: p.setorId }))}
            />
          );
        })}
      </g>
      <g className="planta-rotulos" aria-hidden="true">
        {andar.setores.map((s) => {
          const [x, y] = pontoDoRotulo(s.poligono);
          const m = marcas[s.id];
          return (
            <g key={s.id} className="planta-rotulo" data-ativo={s.id === setorEscolhido || undefined}>
              <text x={x} y={y} fontSize={letra} textAnchor="middle">
                {s.nome}
              </text>
              {m?.rotulo ? (
                <text
                  x={x}
                  y={y + letra * 1.25}
                  fontSize={letra * 0.82}
                  textAnchor="middle"
                  className={"planta-rotulo-numero" + (m.alerta ? " is-alerta" : "")}
                >
                  {m.rotulo}
                </text>
              ) : null}
            </g>
          );
        })}
      </g>
    </svg>
  );
}

function zoomNoCentro(andar: Vista, zoom: number): Vista {
  if (zoom <= 1) return andar;
  const [x, y, w, h] = andar;
  const nw = w / zoom,
    nh = h / zoom;
  return [x + (w - nw) / 2, y + (h - nh) / 2, nw, nh];
}
