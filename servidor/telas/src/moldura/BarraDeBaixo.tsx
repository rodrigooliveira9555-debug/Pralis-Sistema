import { useEffect, useState, type ReactNode, type RefObject } from "react";

// A barra de baixo do site (dist/people-header-pilot.js + o padrão de compras.css), nas telas novas (Zé, 18/12/2026).
// À esquerda: Menu inicial, Busca, Ordem, Período e Novo (+ o roxo de agendar); no meio o símbolo; à direita: Voltar,
// Fechar, Salvar, Mais e Recolher o cabeçalho. Como no site, o ✓ toca o botão "Salvar…" da tela e o ✕ o "Cancelar"; o que a
// tela não tem fica apagado (aria-disabled). Os rótulos não repetem os botões das telas (os testes acham os botões pelo nome).

function Desenho({ children }: { children: ReactNode }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      {children}
    </svg>
  );
}

const DESENHOS = {
  inicio: <path d="m3 10 9-7 9 7v11h-6v-7H9v7H3z" />,
  busca: (
    <>
      <circle cx="10.5" cy="10.5" r="6.5" />
      <path d="m16 16 5 5" />
    </>
  ),
  periodo: (
    <>
      <rect x="3" y="5" width="18" height="16" rx="2" />
      <path d="M7 3v4M17 3v4M3 10h18M7 14h2M13 14h2M7 18h2" />
    </>
  ),
  novo: <path d="M12 5v14M5 12h14" />,
  voltar: <path d="m15 5-7 7 7 7" />,
  fechar: <path d="m6 6 12 12M18 6 6 18" />,
  salvar: <path d="m5 12 4 4L19 6" />,
  mais: (
    <>
      <circle cx="5" cy="12" r="1" />
      <circle cx="12" cy="12" r="1" />
      <circle cx="19" cy="12" r="1" />
    </>
  ),
  recolher: <path d="m5 15 7-7 7 7" />,
};

/** O primeiro botão visível e ligado do conteúdo cujo texto começa por um dos começos (o "Salvar…" da tela, como salvar-no-cabecalho.ts). */
function botaoDaTela(conteudo: HTMLElement | null, comecos: RegExp): HTMLButtonElement | null {
  if (!conteudo) return null;
  for (const b of conteudo.querySelectorAll<HTMLButtonElement>("button")) {
    if (b.closest(".barra-de-baixo, [role=dialog]")) continue;
    if (!comecos.test((b.textContent ?? "").trim())) continue;
    if (b.offsetParent === null) continue;
    return b;
  }
  return null;
}
const SALVAR = /^Salvar/;
const CANCELAR = /^Cancelar$/;
const NOVO = /^(Nov[oa] |Adicionar )/;
const campoDeBusca = (conteudo: HTMLElement | null) =>
  conteudo?.querySelector<HTMLInputElement>(
    'input[type="search"], input[aria-label^="Buscar"], input[placeholder^="Buscar"]',
  ) ?? null;

type Props = {
  conteudo: RefObject<HTMLElement | null>;
  /** Voltar: link para o sistema (href) ou para outra tela nova (aoVoltar). */
  voltar: { href: string; rotulo: string } | { aoVoltar: () => void; rotulo: string };
  agendar: ReactNode;
  topoOculto: boolean;
  aoRecolher: () => void;
  /** O que vai no "…" (nome, tema, sair). */
  mais: ReactNode;
};

export function BarraDeBaixo({ conteudo, voltar, agendar, topoOculto, aoRecolher, mais }: Props) {
  const [maisAberto, setMaisAberto] = useState(false);
  // O que a tela oferece agora (o ✓, o ✕, o + e a busca acompanham a tela, como no site).
  const [tem, setTem] = useState({ salvar: false, cancelar: false, novo: false, busca: false });
  useEffect(() => {
    const alvo = conteudo.current;
    if (!alvo) return;
    let quadro = 0;
    const ler = () => {
      cancelAnimationFrame(quadro);
      quadro = requestAnimationFrame(() => {
        const s = botaoDaTela(alvo, SALVAR);
        const novo = {
          salvar: Boolean(s && !s.disabled),
          cancelar: Boolean(botaoDaTela(alvo, CANCELAR)),
          novo: Boolean(botaoDaTela(alvo, NOVO)),
          busca: Boolean(campoDeBusca(alvo)),
        };
        setTem((a) =>
          a.salvar === novo.salvar && a.cancelar === novo.cancelar && a.novo === novo.novo && a.busca === novo.busca
            ? a
            : novo,
        );
      });
    };
    ler();
    // Não é para estilo: a barra só acompanha os botões que a tela mostra (o site faz o mesmo em people-header-pilot.js).
    const vigia = new MutationObserver(ler);
    vigia.observe(alvo, { childList: true, subtree: true, attributes: true, attributeFilter: ["disabled", "hidden"] });
    return () => {
      vigia.disconnect();
      cancelAnimationFrame(quadro);
    };
  }, [conteudo]);

  useEffect(() => {
    if (!maisAberto) return;
    const fechar = (e: KeyboardEvent) => e.key === "Escape" && setMaisAberto(false);
    window.addEventListener("keydown", fechar);
    return () => window.removeEventListener("keydown", fechar);
  }, [maisAberto]);

  const tocar = (comecos: RegExp) => botaoDaTela(conteudo.current, comecos)?.click();
  const fechar = () => {
    const c = botaoDaTela(conteudo.current, CANCELAR);
    if (c) c.click();
    else if ("aoVoltar" in voltar) voltar.aoVoltar();
    else window.location.assign(voltar.href);
  };
  const apagado = (ligado: boolean) => (ligado ? {} : { "aria-disabled": true as const, "data-apagado": "" });

  return (
    <nav className="barra-de-baixo" aria-label="Barra de baixo">
      {maisAberto ? (
        <div className="barra-mais" role="group" aria-label="Opções da barra">
          {mais}
        </div>
      ) : null}
      <div className="barra-lado barra-esquerda">
        <a className="barra-botao" href="/index.html" aria-label="Menu inicial" title="Menu inicial">
          <Desenho>{DESENHOS.inicio}</Desenho>
        </a>
        <button
          type="button"
          className="barra-botao"
          aria-label="Busca"
          title="Busca"
          {...apagado(tem.busca)}
          onClick={() => {
            const c = campoDeBusca(conteudo.current);
            if (!c) return;
            c.scrollIntoView({ block: "center" });
            c.focus();
          }}
        >
          <Desenho>{DESENHOS.busca}</Desenho>
        </button>
        <button type="button" className="barra-botao" aria-label="Ordem da lista" title="Ordem" {...apagado(false)}>
          <span className="barra-pontos" aria-hidden="true">
            ⠿
          </span>
        </button>
        <button type="button" className="barra-botao" aria-label="Período" title="Período" {...apagado(false)}>
          <Desenho>{DESENHOS.periodo}</Desenho>
        </button>
        <button
          type="button"
          className="barra-botao"
          aria-label="Novo"
          title="Novo"
          {...apagado(tem.novo)}
          onClick={() => tocar(NOVO)}
        >
          <Desenho>{DESENHOS.novo}</Desenho>
        </button>
        <span className="barra-agendar">{agendar}</span>
      </div>
      <span className="barra-simbolo" aria-hidden="true">
        <svg viewBox="10.96 8.23 41.68 41.68" focusable="false">
          <image href="/cicluz-gestao-padaria-logo.png" width="177.6" height="64" preserveAspectRatio="none" />
        </svg>
      </span>
      <div className="barra-lado barra-direita">
        {"aoVoltar" in voltar ? (
          <button
            type="button"
            className="barra-botao"
            onClick={voltar.aoVoltar}
            aria-label={voltar.rotulo}
            title="Voltar"
          >
            <Desenho>{DESENHOS.voltar}</Desenho>
          </button>
        ) : (
          <a className="barra-botao" href={voltar.href} aria-label={voltar.rotulo} title="Voltar">
            <Desenho>{DESENHOS.voltar}</Desenho>
          </a>
        )}
        <button type="button" className="barra-botao" aria-label="Fechar a tela" title="Fechar" onClick={fechar}>
          <Desenho>{DESENHOS.fechar}</Desenho>
        </button>
        <button
          type="button"
          className="barra-botao"
          aria-label="Salvar pela barra"
          title="Salvar"
          {...apagado(tem.salvar)}
          onClick={() => tem.salvar && tocar(SALVAR)}
        >
          <Desenho>{DESENHOS.salvar}</Desenho>
        </button>
        <button
          type="button"
          className="barra-botao"
          aria-label="Mais opções"
          aria-expanded={maisAberto}
          title="Mais"
          onClick={() => setMaisAberto(!maisAberto)}
        >
          <Desenho>{DESENHOS.mais}</Desenho>
        </button>
        <button
          type="button"
          className="barra-botao barra-recolher"
          aria-label={topoOculto ? "Mostrar o cabeçalho" : "Recolher o cabeçalho"}
          aria-pressed={topoOculto}
          title={topoOculto ? "Mostrar o cabeçalho" : "Recolher o cabeçalho"}
          onClick={aoRecolher}
        >
          <Desenho>{DESENHOS.recolher}</Desenho>
        </button>
      </div>
    </nav>
  );
}
