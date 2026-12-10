import { useLayoutEffect, useRef, useState } from "react";
import type { Componente } from "@cicluz/shared/dp/pgr.ts";
import { Janela } from "../../componentes/Janela.tsx";
import type { ControlePgr } from "./controle.ts";

// Janela do componente químico do PGR (PLT §4.9.4). "Restrito" = a lista restrita do PGR, sempre com o motivo. Excluir = desativar: o
// produto que já tem o componente continua com ele; o desativado não entra em produto novo nem avisa na compra.

/** Janela do componente: nome, nº CAS, restrito (com o motivo) e ativo. */
export function JanelaComponente({ ctl, componente }: { ctl: ControlePgr; componente: Componente | null }) {
  const [restrito, setRestrito] = useState(componente?.restrito ?? false);
  const [ativo, setAtivo] = useState(componente?.ativo ?? true);
  const nome = useRef<HTMLInputElement>(null);
  const cas = useRef<HTMLInputElement>(null);
  const motivo = useRef<HTMLTextAreaElement>(null);
  useLayoutEffect(() => {
    if (nome.current) nome.current.value = componente?.nome ?? "";
    if (cas.current) cas.current.value = componente?.cas ?? "";
    const t = motivo.current!;
    t.value = componente?.motivo ?? "";
    const parar = (ev: Event) => ev.stopPropagation();
    t.addEventListener("focusout", parar);
    return () => t.removeEventListener("focusout", parar);
  }, [componente]);
  const salvar = () => {
    const m = motivo.current?.value.trim() ?? "";
    if (restrito && m.length < 3) return "Componente restrito pede o motivo.";
    return ctl.gravarComponente(componente?.id ?? null, {
      nome: nome.current?.value ?? "",
      cas: cas.current?.value ?? "",
      restrito,
      motivo: restrito ? m : "",
      ativo,
      versao: componente?.versao ?? null,
    });
  };
  return (
    <Janela
      titulo={componente ? "Editar componente" : "Novo componente"}
      salvar={salvar}
      aoFechar={() => ctl.mudar({ janela: null })}
    >
      <label>
        Componente *
        <input ref={nome} aria-label="Componente" type="text" maxLength={120} placeholder="Ex.: Hipoclorito de sódio" />
      </label>
      <label>
        Nº CAS
        <input
          ref={cas}
          aria-label="Nº CAS"
          type="text"
          inputMode="numeric"
          maxLength={20}
          placeholder="Ex.: 7681-52-9"
        />
      </label>
      <label className="exam-comp-item">
        <input
          type="checkbox"
          aria-label="Restrito no PGR"
          checked={restrito}
          onChange={(e) => setRestrito(e.currentTarget.checked)}
        />
        <span>Restrito no PGR (a empresa não usa)</span>
      </label>
      <label hidden={!restrito}>
        Motivo da restrição *
        <textarea
          ref={motivo}
          aria-label="Motivo da restrição"
          rows={2}
          maxLength={500}
          placeholder="Ex.: NR-15, anexo 11"
        />
      </label>
      <label className="exam-comp-item" hidden={!componente}>
        <input type="checkbox" aria-label="Ativo" checked={ativo} onChange={(e) => setAtivo(e.currentTarget.checked)} />
        <span>Ativo (desmarque para desativar; o histórico fica)</span>
      </label>
    </Janela>
  );
}
