import { useId, useRef, useState } from "react";
import { horaValida, mascaraHora } from "./data";
import { ICONE, Linha, Redondo } from "./Pecas";

// Peças do Design System em React (parte 2, 22/12/2026): o campo de hora (HH:MM, 24 h) na linha, como o "Horário" dos Modelos de Tela:
// digita-se 0930 e os dois-pontos entram sozinhos, ou escolhe-se no relógio do redondo. Devolve "HH:MM", ou "" enquanto não estiver certa.

export function CampoHora({
  rotulo,
  valor,
  aoMudar,
  obrigatorio,
}: {
  rotulo: string;
  valor: string;
  aoMudar: (hora: string) => void;
  obrigatorio?: boolean | undefined;
}) {
  const id = useId();
  const [texto, setTexto] = useState(valor);
  const relogio = useRef<HTMLInputElement | null>(null);
  const errada = texto.length === 5 && !horaValida(texto);
  return (
    <>
      <Linha
        icone={ICONE.relogio}
        rotulo={rotulo}
        obrigatorio={obrigatorio}
        id={id}
        acao={
          <Redondo
            rotulo={rotulo + ": abrir o relógio"}
            d={ICONE.relogio}
            aoTocar={() => {
              const r = relogio.current;
              if (!r) return;
              if (typeof r.showPicker === "function") r.showPicker();
              else r.click();
            }}
          />
        }
      >
        <input
          id={id}
          className="ds-entrada"
          inputMode="numeric"
          placeholder="HH:MM"
          maxLength={5}
          value={texto}
          aria-invalid={errada || undefined}
          onChange={(e) => {
            const t = mascaraHora(e.target.value);
            setTexto(t);
            aoMudar(horaValida(t) ?? "");
          }}
        />
        <input
          ref={relogio}
          className="ds-calendario-escondido"
          type="time"
          tabIndex={-1}
          aria-hidden="true"
          value={horaValida(texto) ?? ""}
          onChange={(e) => {
            setTexto(e.target.value);
            aoMudar(e.target.value);
          }}
        />
      </Linha>
      {errada ? (
        <p className="ds-aviso-campo" role="alert">
          Hora que não existe. Use de 00:00 a 23:59.
        </p>
      ) : null}
    </>
  );
}
