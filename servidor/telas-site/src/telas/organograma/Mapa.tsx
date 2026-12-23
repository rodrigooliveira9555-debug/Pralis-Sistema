import { useLayoutEffect, useRef, type CSSProperties, type KeyboardEvent, type ReactNode } from "react";
import { acoesDe, criarAoLado, criarDentro, type Acao } from "./acoes.ts";
import { pegar } from "./arrastar.ts";
import { metaCurta, podeAbrir, type No } from "./arvore.ts";
import type { Leitura } from "./dados.ts";
import { estado, tocar } from "./estado.ts";
import { tirarDoOrganograma } from "./lugares.ts";
import { caminhoDaLigacao, type Desenho } from "./posicoes.ts";
import { ui } from "./site.ts";

// O desenho do organograma, de cima para baixo. Um toque num bloco abre mais um nível (com tudo aberto, recolhe); dois toques abrem o cadastro;
// segurar e arrastar muda o lugar no desenho (arrastar.ts). Teclado no quadro: Enter ou espaço, +, −, F2.

export type Mapa = { arvore: No; todos: Map<string, No>; desenho: Desenho };

const MAIS = '<path d="M12 7v10M7 12h10"/>';
const variaveis = (v: Record<string, string>) => v as CSSProperties;
/** Letra sobre a cor do lugar: escura nas cores claras, branca nas escuras. */
function tintaSobre(hex: string): string {
  const c = hex.replace("#", "");
  if (c.length !== 6) return "#fff";
  const [r = 0, g = 0, b = 0] = [0, 2, 4].map((i) => parseInt(c.slice(i, i + 2), 16));
  return (r * 299 + g * 587 + b * 114) / 1000 > 150 ? "#171717" : "#fff";
}
const lugarDe = (n: No | undefined) => (n && n.tipo !== "loja" ? n.lugar : undefined);

/** "+" delicado na borda do bloco (aparece com o mouse em cima e no bloco selecionado). */
function BotaoMais({ acao, x, y, raio }: { acao: Acao | null; x: number; y: number; raio: number }) {
  if (!acao) return null;
  const lado = Math.round(raio * 0.95);
  return (
    <g
      className="org-mapa-mais"
      transform={`translate(${x} ${y})`}
      role="button"
      aria-label={acao.rotulo}
      onClick={(e) => {
        e.stopPropagation();
        acao.fazer();
      }}
      onDoubleClick={(e) => e.stopPropagation()}
    >
      <title>{acao.rotulo}</title>
      <circle className="org-mapa-mais-alvo" r={raio} />
      <circle className="org-mapa-mais-anel" r={Math.round(raio * 0.6)} />
      <svg
        x={-lado / 2}
        y={-lado / 2}
        width={lado}
        height={lado}
        viewBox="0 0 24 24"
        className="org-mapa-mais-icone"
        dangerouslySetInnerHTML={{ __html: MAIS }}
      />
    </g>
  );
}

const LADO = 28;
const X_ICONE = 10;
function Bloco({ n, d, desenho, aoTocar }: { n: No; d: Leitura; desenho: Desenho; aoTocar: (n: No) => void }) {
  const { abertos, selecionado } = estado();
  const o = desenho.onde.get(n.id)!;
  const lugar = n.tipo === "lugar" ? n.lugar : null;
  const abre = podeAbrir(n);
  const aberto = abre && abertos.has(n.id);
  const yIcone = (o.h - LADO) / 2;
  const xTexto = X_ICONE + LADO + 9;
  const yTexto = (o.h - (n.linhas.length * 16 + 14)) / 2 + 12;
  const classe =
    "org-mapa-no tipo-" +
    n.tipo +
    (lugar?.nivel === 1 ? " area" : "") +
    (n.id === selecionado ? " selecionado" : "") +
    (aberto ? " aberto" : "");
  // Um toque abre um nível, mas espera um instante pelo duplo clique, que abre o cadastro.
  const espera = useRef<ReturnType<typeof setTimeout>>(undefined);
  return (
    <g
      className={classe}
      transform={`translate(${o.x} ${o.y})`}
      role="treeitem"
      aria-label={n.nome + ", " + n.meta}
      data-id={n.id}
      aria-expanded={abre ? aberto : undefined}
      style={lugar ? variaveis({ "--no-cor": lugar.cor, "--no-tinta": tintaSobre(lugar.cor) }) : undefined}
      onClick={() => {
        clearTimeout(espera.current);
        espera.current = setTimeout(() => aoTocar(n), 240);
      }}
      onDoubleClick={(e) => {
        e.preventDefault();
        clearTimeout(espera.current);
        acoesDe(n, d)
          .find((a) => a.editar)
          ?.fazer();
      }}
    >
      <title>{n.nome + " — " + n.meta}</title>
      <rect className="org-mapa-caixa" width={o.w} height={o.h} rx={10} />
      <rect className="org-mapa-id" x={X_ICONE} y={yIcone} width={LADO} height={LADO} rx={7} />
      {lugar ? (
        <text className="org-mapa-sigla" x={X_ICONE + LADO / 2} y={yIcone + LADO / 2 + 4} textAnchor="middle">
          {lugar.sigla || "?"}
        </text>
      ) : (
        <svg
          x={X_ICONE + (LADO - 16) / 2}
          y={yIcone + (LADO - 16) / 2}
          width={16}
          height={16}
          viewBox="0 0 24 24"
          className="org-mapa-icone"
          dangerouslySetInnerHTML={{ __html: n.icone ?? "" }}
        />
      )}
      {n.linhas.map((texto, i) => (
        <text key={i} className="org-mapa-nome" x={xTexto} y={yTexto + i * 16}>
          {texto}
        </text>
      ))}
      <text className="org-mapa-meta" x={xTexto} y={yTexto + n.linhas.length * 16 + 1}>
        {metaCurta(n.meta)}
      </text>
      <BotaoMais acao={criarAoLado(n, d)} x={o.w + 3} y={o.h / 2} raio={desenho.raio} />
      <BotaoMais acao={criarDentro(n)} x={o.w / 2} y={o.h + 3} raio={desenho.raio} />
    </g>
  );
}

function Desenhado({ mapa, children }: { mapa: Mapa; children: ReactNode }) {
  const { desenho, todos } = mapa;
  const { caixa, onde } = desenho;
  const { zoom } = estado().prefs;
  return (
    <svg
      viewBox={[caixa.x, caixa.y, caixa.w, caixa.h].join(" ")}
      width={Math.round(caixa.w * zoom)}
      height={Math.round(caixa.h * zoom)}
      className="org-mapa-svg"
    >
      <g>
        {desenho.ligacoes.map((l) => {
          const filho = todos.get(l.para);
          const cor = lugarDe(filho)?.cor;
          return (
            <path
              key={l.para}
              d={caminhoDaLigacao(onde.get(l.de)!, onde.get(l.para)!)}
              className={"org-mapa-ligacao" + (filho?.tipo === "falta" ? " falta" : "")}
              style={cor ? variaveis({ "--no-cor": cor }) : undefined}
            />
          );
        })}
      </g>
      <g>{children}</g>
    </svg>
  );
}

/** versao: cada desenho é um SVG novo, porque o arrasto mexe direto nele; o quadro em volta fica, com a rolagem e o foco. */
export function MapaDoOrganograma({ mapa, d, versao }: { mapa: Mapa; d: Leitura; versao: number }) {
  const area = useRef<HTMLDivElement>(null);
  const arrastou = useRef(false);
  useLayoutEffect(() => {
    ui().arrastarParaRolar(area.current!);
  }, []);
  useLayoutEffect(() => {
    const quadro = area.current!;
    const svg = quadro.querySelector<SVGSVGElement>(".org-mapa-svg")!;
    const { posicoes, prefs } = estado();
    // Direto no SVG, e não pelo React: quem segura um bloco (ou o "+") não pode começar também a rolar o quadro.
    const segurar = (e: PointerEvent) => {
      const alvo = e.target as Element;
      if (alvo.closest(".org-mapa-mais")) return e.stopPropagation();
      const g = alvo.closest<SVGGElement>(".org-mapa-no");
      const n = g && mapa.todos.get(g.dataset["id"] ?? "");
      if (!g || !n || n.tipo === "loja") return;
      pegar(e, n, g, {
        area: quadro,
        svg,
        desenho: mapa.desenho,
        todos: mapa.todos,
        posicoes,
        zoom: prefs.zoom,
        aoArrastar: () => {
          arrastou.current = true;
        },
      });
    };
    svg.addEventListener("pointerdown", segurar);
    // O bloco selecionado fica à vista.
    const a = quadro.getBoundingClientRect();
    const b = svg.querySelector(".org-mapa-no.selecionado")?.getBoundingClientRect();
    if (b && (b.left < a.left || b.right > a.right)) quadro.scrollLeft += b.left - a.left - (a.width - b.width) / 2;
    return () => svg.removeEventListener("pointerdown", segurar);
  }, [mapa, versao]);

  const teclar = (e: KeyboardEvent) => {
    const n = mapa.todos.get(estado().selecionado);
    if (!n) return;
    const acao =
      e.key === "Enter" || e.key === " "
        ? () => tocar(n)
        : e.key === "+"
          ? criarDentro(n)?.fazer
          : e.key === "-" && n.tipo === "lugar"
            ? () => tirarDoOrganograma(n.lugar)
            : e.key === "F2"
              ? acoesDe(n, d).find((a) => a.editar)?.fazer
              : undefined;
    if (!acao) return;
    e.preventDefault();
    acao();
  };
  return (
    <div
      ref={area}
      className="org-mapa-area"
      tabIndex={0}
      role="tree"
      aria-label="Organograma da loja. Enter: expandir mais um nível (com tudo aberto, recolhe um); +: novo lugar dentro; menos: tirar do organograma; F2: editar. Segure e arraste um bloco para mudar de lugar no desenho."
      onPointerDownCapture={() => {
        arrastou.current = false;
      }}
      onClickCapture={(e) => {
        // O clique que o navegador manda ao soltar um arrasto não é um toque.
        if (!arrastou.current) return;
        arrastou.current = false;
        e.stopPropagation();
      }}
      onKeyDown={teclar}
    >
      <Desenhado key={versao} mapa={mapa}>
        {mapa.desenho.ids.map((id) => (
          <Bloco key={id} n={mapa.todos.get(id)!} d={d} desenho={mapa.desenho} aoTocar={tocar} />
        ))}
      </Desenhado>
    </div>
  );
}
