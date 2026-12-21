import { useEffect, useRef, useState, type KeyboardEvent, type RefObject } from "react";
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
  // Medidas na escala da vista atual: rótulos e alfinete ficam do mesmo tamanho na tela com qualquer aproximação.
  // Tamanho na tela (px) → unidades da folha, pela largura real do desenho: 12 px de letra (10 no celular) e alfinete de 30 px.
  const [quadro, largura] = useLarguraDoDesenho();
  const porPx = vista[2] / Math.max(1, largura);
  const letra = Math.min(13, Math.max(10, largura / 70)) * porPx;
  const alfinete = 30 * porPx;
  const [ax, ay, aw, ah] = andar.vista;
  const escolher = (e: Escolha) => aoEscolher(e);

  return (
    <svg
      ref={quadro}
      className="planta-svg"
      style={{ aspectRatio: andar.vista[2] + " / " + andar.vista[3] }}
      viewBox={vista.join(" ")}
      role="group"
      aria-label={"Planta do " + andar.nome + ": toque num setor ou num móvel"}
    >
      <defs>
        <pattern id="planta-piso" width="14" height="14" patternUnits="userSpaceOnUse">
          <path d="M14 0H0v14" fill="none" stroke="#fff" strokeOpacity="0.28" strokeWidth="0.8" />
        </pattern>
        <symbol id="planta-folha" viewBox="0 0 24 24">
          <path d={FOLHA} />
        </symbol>
      </defs>
      <rect
        className="planta-papel"
        x={ax - aw}
        y={ay - ah}
        width={aw * 3}
        height={ah * 3}
        onClick={() => aoEscolher(null)}
      />
      <g className="planta-setores">
        {andar.setores.map((s) => {
          const m = marcas[s.id];
          const ativo = s.id === setorEscolhido;
          return (
            <polygon
              key={s.id}
              points={s.poligono.map((p) => p.join(",")).join(" ")}
              className="planta-setor"
              data-tipo={s.tipo ?? "apoio"}
              data-ativo={ativo || undefined}
              data-alerta={m?.alerta || undefined}
              data-sem-vinculo={m && !m.vinculado ? true : undefined}
              role="button"
              tabIndex={0}
              aria-pressed={ativo}
              aria-label={"Setor " + s.nome + (m ? ". " + m.descricao : "")}
              onClick={() => escolher({ tipo: "setor", id: s.id })}
              onKeyDown={(ev) => teclaEscolhe(ev, () => escolher({ tipo: "setor", id: s.id }))}
            />
          );
        })}
      </g>
      {/* Rejunte do piso por cima do chão (só desenho, não pega o clique). */}
      <g className="planta-pisos" aria-hidden="true">
        {andar.setores.map((s) => (
          <polygon key={s.id} points={s.poligono.map((p) => p.join(",")).join(" ")} fill="url(#planta-piso)" />
        ))}
      </g>
      {/* Paredes como no joguinho: bloco marrom com a "lateral" mais escura embaixo (profundidade), sem o traço técnico. */}
      <path className="planta-paredes-lado" d={andar.paredes} transform="translate(0 2.6)" aria-hidden="true" />
      <path className="planta-paredes" d={andar.paredes} aria-hidden="true" />
      <g className="planta-pecas">
        {andar.pecas.map((p) => {
          const ativa = p.id === pecaEscolhida?.id;
          const [x0, y0, x1, y1] = p.caixa;
          const w = Math.max(1, x1 - x0),
            h = Math.max(1, y1 - y0);
          const tipo = tipoDoMovel(p.nome);
          // Assento pequeno vira bolinha; o resto, bloco de canto redondo. A "lateral" (mesma forma, mais escura) dá a altura.
          const raio = tipo === "assento" && Math.max(w, h) < 26 ? Math.min(w, h) / 2 : Math.min(5, w / 3, h / 3);
          const altura = Math.min(3.2, h * 0.28);
          const doSetor = p.setorId !== null && p.setorId === setorEscolhido;
          return (
            <g key={p.id} className="planta-movel" data-tipo={tipo} data-ativa={ativa || undefined}>
              <rect
                className="planta-movel-lado"
                x={x0}
                y={y0 + altura}
                width={w}
                height={h}
                rx={raio}
                aria-hidden="true"
              />
              <rect
                x={x0}
                y={y0}
                width={w}
                height={h}
                rx={raio}
                className="planta-peca"
                vectorEffect="non-scaling-stroke"
                data-ativa={ativa || undefined}
                data-do-setor={doSetor || undefined}
                data-vinculada={pecasVinculadas.has(p.id) || undefined}
                role="button"
                tabIndex={doSetor || ativa ? 0 : -1}
                aria-pressed={ativa}
                aria-label={p.nome + (pecasVinculadas.has(p.id) ? ", com patrimônio" : ", sem patrimônio")}
                onClick={() => escolher({ tipo: "peca", id: p.id, setorId: p.setorId })}
                onKeyDown={(ev) => teclaEscolhe(ev, () => escolher({ tipo: "peca", id: p.id, setorId: p.setorId }))}
              />
            </g>
          );
        })}
      </g>
      <g className="planta-rotulos" aria-hidden="true">
        {andar.setores.map((s) => {
          const [x, y] = pontoDoRotulo(s.poligono);
          const m = marcas[s.id];
          const ativo = s.id === setorEscolhido;
          // Largura estimada da pílula (Montserrat 600 ≈ 0,62 da letra por caractere); a pílula é só fundo, o texto manda.
          const largura = Math.max(s.nome.length, (m?.rotulo ?? "").length) * letra * 0.62 + letra * 1.6;
          const altura = m?.rotulo ? letra * 2.7 : letra * 1.7;
          return (
            <g
              key={s.id}
              className="planta-rotulo"
              data-ativo={ativo || undefined}
              data-alerta={m?.alerta || undefined}
            >
              <rect x={x - largura / 2} y={y - letra * 1.15} width={largura} height={altura} rx={altura / 2} />
              <text x={x} y={y} fontSize={letra} textAnchor="middle">
                {s.nome}
              </text>
              {m?.rotulo ? (
                <text
                  x={x}
                  y={y + letra * 1.15}
                  fontSize={letra * 0.82}
                  textAnchor="middle"
                  className="planta-rotulo-numero"
                >
                  {m.rotulo + " presentes"}
                </text>
              ) : null}
            </g>
          );
        })}
      </g>
      {pecaEscolhida ? (
        <g
          className="planta-alfinete"
          aria-hidden="true"
          transform={
            "translate(" +
            ((pecaEscolhida.caixa[0] + pecaEscolhida.caixa[2]) / 2 - alfinete * 0.375) +
            " " +
            (pecaEscolhida.caixa[1] - alfinete) +
            ")"
          }
        >
          <g className="planta-alfinete-corpo">
            <path
              d="M12 0C5.4 0 0 5.3 0 11.8 0 20.6 12 32 12 32s12-11.4 12-20.2C24 5.3 18.6 0 12 0z"
              transform={"scale(" + alfinete / 32 + ")"}
            />
            <use
              href="#planta-folha"
              x={alfinete * 0.14}
              y={alfinete * 0.12}
              width={alfinete * 0.47}
              height={alfinete * 0.47}
            />
          </g>
        </g>
      ) : null}
    </svg>
  );
}

/** Família do móvel pelo nome do desenho: dá a cor do bloco (madeira, frio, assento, inox, louça). Só pintura. */
type TipoDeMovel = "madeira" | "frio" | "assento" | "inox" | "louca";
function tipoDoMovel(nome: string): TipoDeMovel {
  if (/geladeira|refrigerad|expositor/i.test(nome)) return "frio";
  if (/cadeira|banqueta|poltrona|sof/i.test(nome)) return "assento";
  if (/equipamento|fog|fatiador|bancada/i.test(nome)) return "inox";
  if (/pia|tanque|vaso/i.test(nome)) return "louca";
  return "madeira";
}

/** Folha de trigo da Pralis (o símbolo do manual: folha pequena à esquerda e grande à direita, nascendo do mesmo ponto). */
const FOLHA =
  "M12.6 22C12 14.5 15 6.6 23 3c.4 8.3-3.7 16.6-10.4 19zM11.2 22C5.5 21.2 1.8 16.6 1 10.6c5.6.4 9.4 5.2 10.2 11.4z";
/** Largura do desenho na tela, acompanhando a janela (ResizeObserver). Antes da 1ª medida vale 800. */
function useLarguraDoDesenho(): [RefObject<SVGSVGElement | null>, number] {
  const ref = useRef<SVGSVGElement>(null);
  const [largura, setLargura] = useState(800);
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof ResizeObserver !== "function") return;
    const ro = new ResizeObserver(([e]) => {
      if (e) setLargura(e.contentRect.width);
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, largura];
}

function zoomNoCentro(andar: Vista, zoom: number): Vista {
  if (zoom <= 1) return andar;
  const [x, y, w, h] = andar;
  const nw = w / zoom,
    nh = h / zoom;
  return [x + (w - nw) / 2, y + (h - nh) / 2, nw, nh];
}
