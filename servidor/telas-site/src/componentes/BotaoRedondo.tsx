import { useLayoutEffect, useRef, type AriaRole, type MouseEvent } from "react";

// Botão redondo com a dica (CicluzGP.roundButton, dist/gp-common.js), com o mesmo HTML e o mesmo jeito: no toque, segurar mostra a
// dica em vez de clicar; com o mouse, a dica nunca sai da tela (desloca para dentro).

export function BotaoRedondo({
  rotulo,
  d,
  aoClicar,
  papel,
  menu,
  aberto,
  desligado,
}: {
  rotulo: string;
  /** Desenho do ícone (atributo d do <path>). */
  d: string;
  aoClicar: (e: MouseEvent<HTMLButtonElement>) => void;
  papel?: AriaRole;
  /** Abre um menu (aria-haspopup) e diz se está aberto (aria-expanded). */
  menu?: boolean;
  aberto?: boolean;
  desligado?: boolean | undefined;
}) {
  const ref = useRef<HTMLButtonElement>(null);
  const tip = useRef<HTMLSpanElement>(null);
  const longo = useRef(false);

  useLayoutEffect(() => {
    const b = ref.current!,
      t = tip.current!;
    const lugar = () =>
      requestAnimationFrame(() => {
        t.style.transform = "translateX(-50%)";
        const r = t.getBoundingClientRect(),
          w = window.innerWidth;
        let dx = 0;
        if (r.left < 8) dx = 8 - r.left;
        else if (r.right > w - 8) dx = w - 8 - r.right;
        if (dx) t.style.transform = "translateX(calc(-50% + " + dx + "px))";
      });
    let timer: ReturnType<typeof setTimeout> | undefined;
    const apertou = (e: PointerEvent) => {
      if (e.pointerType === "mouse") return;
      longo.current = false;
      clearTimeout(timer);
      timer = setTimeout(() => {
        longo.current = true;
        b.classList.add("show-tip");
        lugar();
      }, 450);
    };
    const soltou = () => {
      clearTimeout(timer);
      if (longo.current)
        setTimeout(() => {
          b.classList.remove("show-tip");
          longo.current = false;
        }, 1800);
    };
    const semMenu = (e: Event) => e.preventDefault();
    const saiu = () => b.classList.remove("show-tip");
    b.addEventListener("pointerdown", apertou);
    b.addEventListener("pointerup", soltou);
    b.addEventListener("pointercancel", soltou);
    b.addEventListener("contextmenu", semMenu);
    b.addEventListener("mouseenter", lugar);
    b.addEventListener("focus", lugar);
    b.addEventListener("blur", saiu);
    return () => {
      clearTimeout(timer);
      b.removeEventListener("pointerdown", apertou);
      b.removeEventListener("pointerup", soltou);
      b.removeEventListener("pointercancel", soltou);
      b.removeEventListener("contextmenu", semMenu);
      b.removeEventListener("mouseenter", lugar);
      b.removeEventListener("focus", lugar);
      b.removeEventListener("blur", saiu);
    };
  }, []);

  return (
    <button
      ref={ref}
      type="button"
      className="round-action"
      aria-label={rotulo}
      role={papel}
      aria-haspopup={menu ? "menu" : undefined}
      aria-expanded={menu ? !!aberto : undefined}
      disabled={desligado}
      onClick={(e) => {
        // Segurar no toque só mostra a dica: o clique que vem depois não vale.
        if (longo.current) {
          longo.current = false;
          e.preventDefault();
          return;
        }
        aoClicar(e);
      }}
    >
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d={d} />
      </svg>
      <span ref={tip} className="round-tip" role="tooltip">
        {rotulo}
      </span>
    </button>
  );
}
