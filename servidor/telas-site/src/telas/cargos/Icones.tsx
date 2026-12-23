import { useLayoutEffect, useRef, useState } from "react";
import type { IconeImportado, PecasDosCargos } from "./site.ts";

// A galeria do Identificador do cargo: os seis primeiros ícones à vista e o resto em "Mais ícones". Depois de desenhada, ela é do site
// (base/pecas/biblioteca-de-icones.ts): busca na internet, importar, remover e "Mais usados" mexem nos botões e em #job-icon. Por isso a
// lista não muda pelo React; o ícone importado entra direto no nó, como a biblioteca faz.

const A_VISTA = 6;
const semAcento = (t: string) =>
  t
    .toLocaleLowerCase("pt-BR")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
const escolher = (id: string) => {
  const select = document.getElementById("job-icon") as HTMLSelectElement;
  select.value = id;
  select.dispatchEvent(new Event("change", { bubbles: true }));
};
const aoTocar = (id: string) => (n: HTMLButtonElement | null) => {
  if (n) n.onclick = () => escolher(id);
};

const botoesDe = (...galerias: { current: HTMLElement | null }[]) =>
  galerias.flatMap((g) => [...g.current!.querySelectorAll<HTMLButtonElement>("button")]);

export function Icones({
  p,
  escolhido,
  vez,
  aoMudar,
  hidden,
  fora,
}: {
  p: PecasDosCargos;
  escolhido: string;
  /** Muda a cada cargo aberto. */
  vez: number;
  aoMudar: (id: string) => void;
  hidden: boolean;
  /** A caixa abaixo do quadro, onde a biblioteca põe a busca e o estilo. */
  fora: { current: HTMLElement | null };
}) {
  const [opcoes] = useState(() => p.opcoesDeIcone());
  const principal = useRef<HTMLDivElement>(null);
  const mais = useRef<HTMLDetailsElement>(null);
  const extra = useRef<HTMLDivElement>(null);
  const semAchado = useRef<HTMLElement>(null);

  useLayoutEffect(() => {
    (mais.current as HTMLDetailsElement & { cicluzForaDoQuadro?: HTMLElement | null }).cicluzForaDoQuadro =
      fora.current;
    const importado = (e: Event) => {
      const novo = (e as CustomEvent<IconeImportado>).detail;
      const select = document.getElementById("job-icon") as HTMLSelectElement;
      if ([...select.options].some((o) => o.value === novo.id)) return;
      select.add(new Option(novo.label, novo.id));
      const b = document.createElement("button");
      b.type = "button";
      b.className = "icon-choice";
      b.dataset["icon"] = novo.id;
      b.title = novo.label;
      b.setAttribute("aria-label", novo.label);
      b.innerHTML = p.icone(novo.id);
      b.onclick = () => escolher(novo.id);
      extra.current!.append(b);
    };
    window.addEventListener("cicluz-icon-added", importado);
    return () => window.removeEventListener("cicluz-icon-added", importado);
  }, [p, fora]);
  useLayoutEffect(() => {
    for (const b of botoesDe(principal, extra)) b.setAttribute("aria-pressed", String(b.dataset["icon"] === escolhido));
    // Só ao abrir e ao trocar: a biblioteca tem marcas próprias nos "Mais usados".
  }, [escolhido, vez]);

  const buscar = (digitado: string) => {
    const q = semAcento(digitado.trim());
    let achados = 0;
    for (const b of botoesDe(principal, extra)) {
      const removido = b.dataset["libraryHidden"] === "true";
      const visivel = !q || semAcento(b.title).includes(q);
      b.hidden = removido || !visivel;
      if (visivel && !removido) achados++;
    }
    semAchado.current!.hidden = achados !== 0;
  };
  const botao = ([id, nome]: [string, string]) => (
    <button
      key={id}
      type="button"
      className="icon-choice"
      data-icon={id}
      title={nome}
      aria-label={nome}
      ref={aoTocar(id)}
      dangerouslySetInnerHTML={{ __html: p.icone(id) }}
    />
  );
  return (
    <div className="transferencia-bloco" id="job-icones" hidden={hidden}>
      <div className="identity-pick">
        <div className="account-field-group">
          Ícone do cargo
          <div className="icon-library" role="group" aria-label="Biblioteca de ícones" ref={principal}>
            {opcoes.slice(0, A_VISTA).map(botao)}
          </div>
        </div>
        <details className="identity-advanced" ref={mais}>
          <summary>Mais ícones</summary>
          <input
            type="search"
            placeholder="Buscar ícone"
            aria-label="Buscar ícone"
            onInput={(e) => buscar(e.currentTarget.value)}
          />
          <div className="icon-library extra-library" ref={extra}>
            {opcoes.slice(A_VISTA).map(botao)}
          </div>
          <small ref={semAchado} hidden>
            Nenhum ícone encontrado.
          </small>
        </details>
      </div>
      <div hidden>
        <select id="job-icon" defaultValue="inherit" onChange={(e) => aoMudar(e.currentTarget.value)}>
          {opcoes.map(([id, nome]) => (
            <option key={id} value={id}>
              {nome}
            </option>
          ))}
        </select>
      </div>
    </div>
  );
}
