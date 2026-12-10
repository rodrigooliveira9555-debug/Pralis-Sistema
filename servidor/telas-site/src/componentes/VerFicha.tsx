import { useState } from "react";

/**
 * "Ver ficha" da vaga (Ficha de Cargos, P-80): abre a ficha depois de buscar a vaga no servidor; enquanto isso, o botão diz "Abrindo…"
 * e não aceita outro clique. Usado na ficha do colaborador e no Quadro de Lotação.
 */
export function VerFicha({ abrir, rotulo, classe }: { abrir: () => Promise<void>; rotulo?: string; classe: string }) {
  const [abrindo, setAbrindo] = useState(false);
  return (
    <button
      className={classe}
      type="button"
      disabled={abrindo}
      aria-busy={abrindo}
      aria-label={rotulo}
      onClick={() => {
        setAbrindo(true);
        void abrir().finally(() => setAbrindo(false));
      }}
    >
      {abrindo ? "Abrindo…" : "Ver ficha"}
    </button>
  );
}
