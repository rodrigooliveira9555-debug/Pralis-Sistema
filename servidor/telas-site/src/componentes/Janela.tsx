import { useLayoutEffect, useRef, useState, type CSSProperties, type FormEvent, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { ACCENT } from "../site/vista.ts";
import { ICONE } from "../site/icones.ts";
import { Svg } from "./Basicos.tsx";
import type { Resultado } from "../site/globais.ts";

// Janela (dialog do site, dist/uniforms.js): título, campos, mensagem de erro e os botões redondos Cancelar e Salvar. Vai no fim do
// <body>, como a antiga. O site reorganiza a janela depois de aberta (dist/people-header-pilot.js põe o título no cabeçalho, o
// conteúdo num painel e a barra de baixo); por isso os filhos diretos do <dialog> (o título e o formulário) são fixos.
// salvar: devolve a mensagem que impede gravar, ou null (também numa promessa: o botão espera a resposta).

export function Janela({
  titulo,
  classe,
  salvar,
  rotuloSalvar = "Salvar",
  porExtenso,
  aoFechar,
  depois,
  children,
}: {
  titulo: string;
  /** Classe a mais no <dialog> (a janela larga do PDF). */
  classe?: string;
  salvar?: () => Resultado;
  rotuloSalvar?: string;
  /** Botões com o nome escrito (CicluzGP.modal do site), em vez dos redondos. */
  porExtenso?: boolean;
  aoFechar: () => void;
  depois?: () => void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [erro, setErro] = useState("");
  const [gravando, setGravando] = useState(false);
  const fechou = useRef(aoFechar);
  fechou.current = aoFechar;

  useLayoutEffect(() => {
    const d = ref.current!;
    const fechar = () => fechou.current();
    d.addEventListener("close", fechar);
    d.showModal();
    d.querySelector<HTMLElement>("input,select,textarea")?.focus();
    return () => d.removeEventListener("close", fechar);
  }, []);

  const fim = (mensagem: string | null) => {
    if (mensagem) {
      setErro(mensagem);
      return;
    }
    ref.current?.close();
    depois?.();
  };
  const enviar = (e: FormEvent) => {
    e.preventDefault();
    // No React o envio sobe também para fora do portal: sem isto, o formulário da tela que abriu a janela seria enviado junto.
    e.stopPropagation();
    if (!salvar) return ref.current?.close();
    const r = salvar();
    if (r && typeof r === "object" && "then" in r) {
      setGravando(true);
      r.then(
        (m) => {
          setGravando(false);
          fim(m);
        },
        () => {
          setGravando(false);
          fim("Não foi possível gravar. Tente de novo.");
        },
      );
      return;
    }
    fim(r);
  };
  const botao = (rotulo: string, tipo: "button" | "submit", icone: keyof typeof ICONE) => (
    <button
      className={!porExtenso ? "round-action" : tipo === "submit" ? "btn" : "btn secondary"}
      type={tipo}
      aria-label={porExtenso ? undefined : rotulo}
      data-tip={porExtenso ? undefined : rotulo}
      disabled={tipo === "submit" && gravando}
      onClick={tipo === "button" ? () => ref.current?.close() : undefined}
    >
      {porExtenso ? rotulo : <Svg d={ICONE[icone]} />}
    </button>
  );

  return createPortal(
    <dialog
      ref={ref}
      className={"location-dialog profiles-dialog uniforms-dialog" + (classe ? " " + classe : "")}
      style={{ "--menu-accent": ACCENT } as CSSProperties}
    >
      <h2>{titulo}</h2>
      <form className="account-editor" noValidate onSubmit={enviar}>
        {children}
        <p className="profiles-error" role="alert">
          {erro}
        </p>
        <div className="actions">
          {salvar ? botao("Cancelar", "button", "fechar") : botao("Fechar", "button", "fechar")}
          {salvar ? botao(rotuloSalvar, "submit", "salvar") : null}
        </div>
      </form>
    </dialog>,
    document.body,
  );
}
