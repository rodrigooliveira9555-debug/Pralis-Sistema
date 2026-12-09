import { useId, type ReactNode } from "react";
import { Campo, Interruptor } from "../../componentes/Campos";
import { Select } from "../produto/Partes";

// Campos curtos do formulário do bem (RET - Patrimônios): rótulo + controle, sempre sobre o Campo comum das telas novas.

type Base = { rotulo: string; dica?: string | undefined; aviso?: string | undefined };

export function CampoTexto(
  p: Base & { valor: string; aoMudar: (v: string) => void; max?: number; placeholder?: string; somenteLer?: boolean },
) {
  return (
    <Campo rotulo={p.rotulo} dica={p.dica} aviso={p.aviso}>
      {(a) => (
        <input
          {...a}
          maxLength={p.max ?? 160}
          placeholder={p.placeholder}
          readOnly={p.somenteLer}
          value={p.valor}
          onChange={(e) => p.aoMudar(e.target.value)}
        />
      )}
    </Campo>
  );
}

export function CampoArea(p: Base & { valor: string; aoMudar: (v: string) => void; linhas?: number }) {
  return (
    <Campo rotulo={p.rotulo} dica={p.dica} aviso={p.aviso}>
      {(a) => (
        <textarea
          {...a}
          rows={p.linhas ?? 2}
          maxLength={2000}
          value={p.valor}
          onChange={(e) => p.aoMudar(e.target.value)}
        />
      )}
    </Campo>
  );
}

/** Data ISO (AAAA-MM-DD) no controle de data do aparelho. */
export function CampoData(
  p: Base & { valor: string; aoMudar: (v: string) => void; somenteLer?: boolean; max?: string },
) {
  return (
    <Campo rotulo={p.rotulo} dica={p.dica} aviso={p.aviso}>
      {(a) => (
        <input
          {...a}
          type="date"
          max={p.max}
          readOnly={p.somenteLer}
          value={p.valor}
          onChange={(e) => p.aoMudar(e.target.value)}
        />
      )}
    </Campo>
  );
}

/** Número com vírgula (decimal) ou inteiro; o texto é guardado como digitado e lido na hora de salvar. */
export function CampoNumero(
  p: Base & {
    valor: string;
    aoMudar: (v: string) => void;
    inteiro?: boolean;
    placeholder?: string;
    somenteLer?: boolean;
  },
) {
  return (
    <Campo rotulo={p.rotulo} dica={p.dica} aviso={p.aviso}>
      {(a) => (
        <input
          {...a}
          inputMode={p.inteiro ? "numeric" : "decimal"}
          placeholder={p.placeholder}
          readOnly={p.somenteLer}
          value={p.valor}
          onChange={(e) =>
            p.aoMudar(
              p.inteiro
                ? e.target.value.replace(/\D/g, "").slice(0, 6)
                : e.target.value.replace(/[^\d.,-]/g, "").slice(0, 20),
            )
          }
        />
      )}
    </Campo>
  );
}

export function CampoLista(
  p: Base & {
    valor: string;
    aoMudar: (v: string) => void;
    opcoes: readonly (readonly [string, string])[];
    vazio?: string;
    desabilitado?: boolean;
  },
) {
  return (
    <Campo rotulo={p.rotulo} dica={p.dica} aviso={p.aviso}>
      {(a) => (
        <Select
          id={a.id}
          valor={p.valor}
          opcoes={p.opcoes}
          aoMudar={p.aoMudar}
          {...(p.vazio === undefined ? {} : { vazio: p.vazio })}
          {...(p.desabilitado === undefined ? {} : { desabilitado: p.desabilitado })}
        />
      )}
    </Campo>
  );
}

/** Escolha em pílulas (Situação, Estado de conservação), como os chips do site. */
export function Pilulas(p: {
  rotulo: string;
  valor: string;
  opcoes: readonly (readonly [string, string])[];
  aoMudar: (v: string) => void;
}) {
  const id = useId();
  return (
    <div className="campo" role="radiogroup" aria-labelledby={id}>
      <span className="rotulo" id={id}>
        {p.rotulo}
      </span>
      <div className="botoes">
        {p.opcoes.map(([v, t]) => (
          <button
            key={v || "vazio"}
            type="button"
            role="radio"
            aria-checked={p.valor === v}
            className={p.valor === v ? "botao botao-cheio" : "botao"}
            onClick={() => p.aoMudar(v)}
          >
            {t}
          </button>
        ))}
      </div>
    </div>
  );
}

/** Bloco 2 a 7 do cadastro (P-65): a chave Sim/Não abre o bloco; desligar só esconde (o que foi preenchido continua guardado). */
export function Bloco(p: {
  titulo: string;
  ligado?: boolean;
  chave?: string;
  aoMudar?: (v: boolean) => void;
  children: ReactNode;
}) {
  return (
    <section className="bloco-bem" aria-label={p.titulo}>
      <h2 className="bloco-bem-titulo">{p.titulo}</h2>
      {p.chave && p.aoMudar ? <Interruptor rotulo={p.chave} ligado={Boolean(p.ligado)} aoMudar={p.aoMudar} /> : null}
      {p.chave && !p.ligado ? null : p.children}
    </section>
  );
}
