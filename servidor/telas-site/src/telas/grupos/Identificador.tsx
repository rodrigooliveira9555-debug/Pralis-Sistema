import { useCallback, useLayoutEffect, useRef, useState } from "react";
import { contornoDaBandeira, opcoesDeIcone, registrarIcone } from "./icones.ts";
import { Caixa, LinhaDe } from "./pecas.tsx";
import * as R from "./regras.ts";
import type { Controle } from "./tela.tsx";

// O quadro Identificador do cadastro (antes no edit() de dist/groups.js): Tipo (Ícone ou 3 caracteres), a prévia, os 3 caracteres, a
// galeria de ícones (os 6 primeiros, as logomarcas das operadoras e "Mais ícones") e a caixa de fora da biblioteca. A galeria é mexida
// pelo site depois de desenhar (busca, mais usados, importar): por isso os botões não redesenham e a marca do escolhido é posta no nó.

/** O que o salvar lê do Identificador. */
export type LeituraDaIdentidade = () => { identityMode: string; sigla: string; color: string; icon: R.Icone };

type Props = {
  ctl: Controle;
  item: R.No | null;
  pai: R.No | null;
  /** O nome como está no campo (a prévia acompanha). */
  nome: string;
  /** A leitura para o salvar e o select do Tipo (para a escolha em botões). */
  registrar: (ler: LeituraDaIdentidade, modo: () => HTMLSelectElement | null) => void;
};

export function Identificador({ ctl, item, pai, nome, registrar }: Props) {
  const { chave, cfg, p, pintor } = ctl;
  const [modo, setModo] = useState(item?.identityMode || "icon");
  const [escolhido, setEscolhido] = useState<R.Icone>(item?.icon || 0);
  const [sigla, setSigla] = useState(item?.sigla || R.compactText(item?.name || ""));
  const cor = R.itemColor(item, cfg.color);
  const modoRef = useRef<HTMLSelectElement | null>(null);
  const siglaRef = useRef<HTMLInputElement | null>(null);
  const quadro = useRef<HTMLElement | null>(null);
  const selo = useRef<HTMLSpanElement>(null);
  const botoes = useRef<HTMLButtonElement[]>([]);
  const mais = useRef<HTMLDetailsElement>(null);
  const fora = useRef<HTMLDivElement>(null);
  const escolhidoAgora = useRef(escolhido);
  escolhidoAgora.current = escolhido;
  const [opcoes] = useState(() => opcoesDeIcone(chave));
  // Os ícones da galeria são desenhados com o nome de quando o cadastro abriu (como a antiga).
  const [nomeDaGaleria] = useState(nome);
  // Os 3 caracteres: o campo só existe no modo "3 caracteres"; fora dele vale o último texto (o site também mexe no texto do campo).
  const guardada = useRef(sigla);
  const refSigla = useCallback((n: HTMLInputElement | null) => {
    if (n) n.value = guardada.current;
    else if (siglaRef.current) guardada.current = siglaRef.current.value;
    siglaRef.current = n;
  }, []);
  const refModo = useCallback(
    (n: HTMLSelectElement | null) => {
      if (n && n !== modoRef.current) n.value = item?.identityMode || "icon";
      modoRef.current = n;
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );
  registrar(
    () => ({
      identityMode: modoRef.current!.value,
      sigla: R.compactText(siglaRef.current ? siglaRef.current.value : guardada.current),
      color: cor,
      icon: escolhidoAgora.current,
    }),
    () => modoRef.current,
  );

  useLayoutEffect(() => {
    // A prévia começa na cor da origem; o refresh() da antiga põe a do item.
    const s = selo.current!;
    s.style.setProperty("--icon-accent", cfg.color);
    s.style.background = "var(--theme-surface,#fff)";
    s.style.color = cfg.color;
    // "Mais ícones": a biblioteca põe a busca e o estilo na caixa de fora e, ao importar, escolhe o ícone novo.
    const d = mais.current as HTMLDetailsElement & { cicluzForaDoQuadro?: HTMLElement; cicluzImport?: unknown };
    d.cicluzForaDoQuadro = fora.current!;
    d.cicluzImport = (novo: { id: string; path: string }) => {
      registrarIcone(novo.id, novo.path);
      setEscolhido(novo.id);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // O refresh() da antiga: a prévia (selo e nome), a marca do ícone escolhido e os ícones da linha dos 3 caracteres.
  useLayoutEffect(() => {
    const s = selo.current!;
    const texto = modo === "text";
    s.style.setProperty("--icon-accent", cor);
    s.style.background = "var(--theme-surface,#fff)";
    s.style.color = cor;
    s.classList.toggle("financial-text-badge", texto);
    if (texto) s.textContent = R.compactText(sigla) || "—";
    else s.innerHTML = pintor.html({ icon: escolhido, name: nome });
    s.classList.toggle("has-payment-logo", !!pintor.logoEscolhido({ icon: escolhido, name: nome }));
    s.classList.remove("icone-contorno");
    if (s.classList.contains("has-payment-logo")) s.style.setProperty("--icon-accent", "#fff");
    else if (chave === "bandeiras") contornoDaBandeira(s, cor);
    else s.style.setProperty("--icon-accent", cor);
    for (const b of botoes.current) {
      const marcado = String(escolhido) === String(b.dataset["operatorMark"] || b.dataset["libraryIcon"]);
      b.classList.toggle("selected", marcado);
      b.setAttribute("aria-pressed", String(marcado));
    }
    if (texto) p.ux()?.iconarLinhas(quadro.current!);
  });

  const botao = (i: number, el: HTMLButtonElement | null, aoTocar: () => void) => {
    if (!el) return;
    botoes.current[i] = el;
    el.onclick = aoTocar;
  };
  const daBiblioteca = opcoes.map(({ id, label }, i) => (
    <button
      key={"b" + String(id)}
      type="button"
      className="account-icon-dot"
      title={String(label)}
      data-library-icon={String(id)}
      aria-label={String(label)}
      ref={(n) => botao(i, n, () => setEscolhido(id))}
      dangerouslySetInnerHTML={{
        __html:
          '<span style="display:inline-flex;width:18px;height:18px">' +
          pintor.html({ icon: id, name: nomeDaGaleria }) +
          "</span>",
      }}
    />
  ));
  const logos =
    chave === "operadoras"
      ? Object.entries(p.paymentOperatorPrefixes).map(([rotulo, marca], k) => {
          const titulo = p.formatFinancialName(rotulo);
          return (
            <button
              key={"o" + marca}
              type="button"
              className="account-icon-dot"
              data-operator-mark={"operator:" + marca}
              title={titulo}
              aria-label={"Logomarca " + titulo}
              ref={(n) => botao(opcoes.length + k, n, () => setEscolhido("operator:" + marca))}
              dangerouslySetInnerHTML={{
                __html:
                  '<span style="display:inline-flex;width:24px;height:24px"><img class="payment-logo" alt="" src="' +
                  p.paymentMarks[marca] +
                  '"></span>',
              }}
            />
          );
        })
      : [];
  const rotuloDoIcone = cfg.flat
    ? chave === "tipos-venda"
      ? "Ícone do Tipo de Venda"
      : chave === "bandeiras"
        ? "Ícone da Bandeira"
        : "Ícone da Operadora"
    : pai
      ? "Ícone do " + (chave === "computadores" ? "computador" : "subgrupo")
      : "Ícone do grupo";
  const texto = modo === "text";
  return (
    <Caixa
      className="transferencia-quadro"
      caixaRef={quadro}
      pecas={[
        <LinhaDe key="tipo" rotulo="Tipo" iconeDe="Identificador" rotuloDoCampo="Identificador">
          <select ref={refModo} onChange={(e) => setModo(e.currentTarget.value)}>
            <option value="icon">Ícone</option>
            <option value="text">3 caracteres</option>
          </select>
        </LinhaDe>,
        <div key="previa" className="transferencia-linha account-previa">
          <span ref={selo} className="icon-live-badge compras-campo-icone account-previa-icone" />
          <b className="transferencia-linha-rotulo">{ctl.formatName(nome, pai) || "Nome do grupo"}</b>
        </div>,
        texto ? (
          <LinhaDe key="sigla" rotulo="Caracteres *" iconeDe="Identificador" rotuloDoCampo="3 caracteres">
            <input
              placeholder="Até 3"
              required
              ref={refSigla}
              onInput={(e) => {
                const i = e.currentTarget;
                i.value = R.compactText(i.value);
                setSigla(i.value);
              }}
            />
          </LinhaDe>
        ) : null,
        <div key="bloco" className="transferencia-bloco" hidden={texto}>
          <div className="identity-pick">
            <div className="account-field-group" hidden={texto}>
              {rotuloDoIcone}
              <div className="account-icon-options">
                {daBiblioteca.slice(0, 6)}
                {logos}
                <details className="identity-advanced" ref={mais}>
                  <summary>Mais ícones</summary>
                  <div className="account-icon-options">{daBiblioteca.slice(6)}</div>
                </details>
              </div>
            </div>
          </div>
        </div>,
        <div key="fora" className="account-biblioteca-fora" ref={fora} />,
      ]}
    />
  );
}
