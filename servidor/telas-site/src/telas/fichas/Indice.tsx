import type { SecaoDoIndice } from "./indice-regras.ts";

// O índice da ficha do cargo (10/12/2026, pedido do Marco: "índice das seções e o que falta preencher"): um botão por seção, que leva
// até ela (rolagem e foco), com ✓ quando está completa ou "falta N"; e, embaixo, a lista do que falta preencher, seção por seção.

function irPara(id: string) {
  const alvo = document.getElementById(id);
  if (!alvo) return;
  const quieto = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  alvo.scrollIntoView({ behavior: quieto ? "auto" : "smooth", block: "start" });
  alvo.focus({ preventScroll: true });
}

export function Indice({ secoes }: { secoes: SecaoDoIndice[] }) {
  const pendentes = secoes.filter((s) => s.faltam.length);
  const total = pendentes.reduce((t, s) => t + s.faltam.length, 0);
  return (
    <section className="profiles-section ficha-indice" aria-labelledby="ficha-indice-titulo">
      <h3 id="ficha-indice-titulo">Índice da ficha</h3>
      <nav aria-label="Seções da ficha">
        <ul className="ficha-indice-lista">
          {secoes.map((s) => (
            <li key={s.id}>
              <button
                type="button"
                className={"ficha-indice-item" + (s.faltam.length ? " is-pendente" : " is-completo")}
                onClick={() => irPara(s.id)}
              >
                <span>{s.titulo}</span>
                <small>{s.faltam.length ? "falta " + s.faltam.length : "✓ completo"}</small>
              </button>
            </li>
          ))}
        </ul>
      </nav>
      {pendentes.length ? (
        <>
          <h4 className="ficha-indice-sub">
            O que falta preencher <span className="compras-alerta-texto">({total})</span>
          </h4>
          <ul className="ficha-indice-faltam">
            {pendentes.map((s) => (
              <li key={s.id}>
                <b>{s.titulo}:</b> {s.faltam.join(", ")}.
              </li>
            ))}
          </ul>
        </>
      ) : (
        <p className="profiles-note">Tudo preenchido nesta ficha.</p>
      )}
    </section>
  );
}
