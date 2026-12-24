import {
  Children,
  cloneElement,
  createContext,
  isValidElement,
  useContext,
  useState,
  type ReactElement,
  type ReactNode,
} from "react";
import { createRoot } from "react-dom/client";
import { flushSync } from "react-dom";
import { site } from "../site/globais.ts";

// Janela padrão de edição do site (CicluzComprasUI.dialogo, de dist/compras/ui.js) com o corpo desenhado em React. O site monta o
// <dialog>, o título, o caminho, o erro e Cancelar · Salvar, e depois mexe no corpo (põe o ícone de cada linha, iconarLinhas): por
// isso o corpo é desenhado uma vez e só muda dentro de nós que ficam (texto de um contador, opções de um select, a chave Sim/Não).
// As peças (seção, quadro, linha, chave) têm o HTML exato das de dist/transferencias/pecas.js: desde 24/12/2026 (Rodrigo: "tudo agora") o
// padrão novo, o do Novo cliente e dos Grupos (o quadro é o fieldset do cadastro, o título é o legend e cada linha é um compras-campo).

const COR = "var(--section-accent,#ef4444)";
const COR_TEXTO = "var(--section-text,#9c1c1c)";
type Fim = string | null | undefined | void;

/**
 * Abre a janela. salvar devolve a mensagem de erro (a janela continua aberta) ou nada (a janela fecha e "depois" roda); numa promessa, o
 * site mostra "Salvando…" até ela responder.
 * Sem as peças do site devolve false (a tela avisa que não carregou).
 */
export function abrirJanela(o: {
  titulo: string;
  /** O corpo; em função do <form> da janela quando ele precisa do form (o lançamento em etapas, GuiaEmEtapas). */
  corpo: ReactNode | ((form: HTMLFormElement) => ReactNode);
  salvar?: () => Fim | Promise<Fim>;
  depois?: () => void;
  /** Janela larga. */
  largo?: boolean;
}): boolean {
  const U = site().CicluzComprasUI;
  if (!U?.dialogo || !site().CicluzTransferencias?.pecas) return false;
  let salvo = false;
  const fim = (msg: Fim) => {
    if (msg) return msg;
    salvo = true;
    return null;
  };
  U.dialogo({
    titulo: o.titulo,
    classe: "compras-form-padrao lancamento-tela",
    largo: true,
    padrao: true,
    cor: COR,
    corTexto: COR_TEXTO,
    montar: (form) => {
      const corpo = document.createElement("div");
      corpo.className = "compras-largo compras-etapa";
      form.append(corpo);
      flushSync(() => createRoot(corpo).render(typeof o.corpo === "function" ? o.corpo(form) : o.corpo));
      return null;
    },
    ...(o.salvar
      ? {
          salvar: () => {
            const r = o.salvar!();
            return r instanceof Promise ? r.then(fim) : fim(r);
          },
        }
      : {}),
    aoFechar: () => {
      if (salvo) o.depois?.();
    },
  });
  return true;
}

// Valor inicial dos campos (propriedade, como o JavaScript antigo: defaultValue gravaria o atributo e mudaria o HTML) e o focusout que
// não sobe (o site formata o texto ao sair do campo; os textos livres da ficha ficam como foram escritos).
const iniciados = new WeakSet<Element>();
type Campo = HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement;
export const valorInicial =
  (valor: string, semFormatar = false) =>
  (n: Campo | null) => {
    if (!n || iniciados.has(n)) return;
    iniciados.add(n);
    n.value = valor;
    if (semFormatar) n.addEventListener("focusout", (e) => e.stopPropagation());
  };

/** Dentro de uma Secao, o Quadro não abre outro fieldset: as linhas entram no da seção. */
const DentroDaSecao = createContext(false);
export const Secao = ({ titulo, children }: { titulo?: string; children: ReactNode }) => (
  <fieldset className="compras-fieldset compras-largo">
    {titulo ? <legend>{titulo}</legend> : null}
    <DentroDaSecao.Provider value={true}>{children}</DentroDaSecao.Provider>
  </fieldset>
);
export function Quadro({ children }: { children: ReactNode }) {
  return useContext(DentroDaSecao) ? (
    <>{children}</>
  ) : (
    <fieldset className="compras-fieldset compras-largo">{children}</fieldset>
  );
}

type UXdoSite = { iconeDoCampo?: (rotulo: string) => string };
/** O ícone da linha pelo nome do campo (U.iconeDoCampo), o mesmo que o iconarLinhas poria (que pula a linha que já tem). */
export const IconeDoCampo = ({ de }: { de: string }) => {
  const U = (window as unknown as { CicluzComprasUI?: UXdoSite }).CicluzComprasUI;
  const d = U?.iconeDoCampo ? U.iconeDoCampo(de) : "";
  return (
    <span
      className="compras-campo-icone"
      aria-hidden="true"
      dangerouslySetInnerHTML={{ __html: '<svg viewBox="0 0 24 24" aria-hidden="true">' + d + "</svg>" }}
    />
  );
};

/** Linha com um campo (linhaDe): o nome à esquerda; tocar na linha ou no nome leva ao campo, que ganha a classe e o nome acessível. */
export function LinhaDe({ rotulo, children }: { rotulo: string; children: ReactElement<Record<string, unknown>> }) {
  const campo = Children.only(children);
  return (
    <div
      className="compras-campo"
      onClick={(e) => {
        const t = e.target as HTMLElement;
        if (t === e.currentTarget || t.classList.contains("compras-rotulo"))
          e.currentTarget.querySelector<HTMLElement>("input, select, textarea")?.focus();
      }}
    >
      <IconeDoCampo de={rotulo} />
      <span className="compras-rotulo">{rotulo}</span>
      {isValidElement(campo) ? cloneElement(campo, { "aria-label": rotulo.replace(" *", "") }) : campo}
    </div>
  );
}

/** Linha com controles prontos (linha): o nome e, ao lado, a chave. */
export const Linha = ({ rotulo, children }: { rotulo: string; children: ReactNode }) => (
  <div className="compras-campo">
    <IconeDoCampo de={rotulo} />
    <span className="compras-rotulo">{rotulo}</span>
    {children}
  </div>
);

/** Chave Sim/Não (a linha .account-status-row de quadroSituacao). */
export function Chave({
  titulo,
  ligada,
  textos,
  aoMudar,
}: {
  titulo: string;
  ligada: boolean;
  textos: [string, string];
  aoMudar: (ligada: boolean) => void;
}) {
  const [on, mudar] = useState(ligada);
  return (
    <div className="account-status-row">
      <button
        className="account-status-switch"
        type="button"
        role="switch"
        aria-label={titulo}
        aria-checked={on}
        onClick={() => {
          mudar(!on);
          aoMudar(!on);
        }}
      >
        <span />
      </button>
      <span className="account-status-text">{textos[on ? 0 : 1]}</span>
    </div>
  );
}
