import { useLayoutEffect, useRef, type RefObject } from "react";
import type { useCampoData } from "../../componentes/Campos.tsx";
import { dataBR } from "../../site/formato.ts";
import { site } from "../../site/globais.ts";
import { leituraFalhou } from "./dados.ts";

// Peças das telas de Horários e Escalas, com o HTML do antigo dist/schedules.js.

export const NAO_SALVOU = "Não foi possível salvar neste navegador.";

/** O aviso de documento ilegível: nada é gravado por cima. */
export const AvisoDeLeitura = () =>
  leituraFalhou() ? (
    <p className="people-alert">
      Não foi possível ler os horários e escalas salvos neste navegador. Nada será gravado para não sobrescrever os
      dados.
    </p>
  ) : null;

/** Hora (HH:MM) não controlada: o valor inicial entra e é lido pela ref (o React gravaria o atributo value). */
export function CampoHora({
  nome,
  campo,
  inicial = "",
  desligado,
}: {
  nome: string;
  campo: RefObject<HTMLInputElement | null>;
  inicial?: string;
  desligado?: boolean;
}) {
  useLayoutEffect(() => {
    if (campo.current) campo.current.value = inicial;
  }, [campo, inicial]);
  return (
    <label>
      {nome}
      <input ref={campo} type="time" step={60} aria-label={nome} disabled={desligado || undefined} />
    </label>
  );
}

/** Põe a data (AAAA-MM-DD) num CampoData. */
export function porData(campo: ReturnType<typeof useCampoData>, iso: string) {
  if (campo.ref.current) campo.ref.current.value = dataBR(iso);
}

/** Os ícones das linhas do quadro, depois de desenhar. Ao carregar a página o próprio site os põe (compras/ui.js vem depois). */
export function useIconesDasLinhas<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  useLayoutEffect(() => {
    if (ref.current) site().CicluzComprasUI?.iconarLinhas?.(ref.current);
  }, []);
  return ref;
}

/** Erro e aviso do formulário. */
export const Mensagens = ({ erro, aviso }: { erro: string; aviso: string }) => (
  <>
    <p className="uniforms-wide profiles-error" role="alert">
      {erro}
    </p>
    <p className="uniforms-wide profiles-note" role="status">
      {aviso}
    </p>
  </>
);
