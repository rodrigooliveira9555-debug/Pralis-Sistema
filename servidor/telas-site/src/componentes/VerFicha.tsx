import { useEffect, useRef, useState } from "react";

/**
 * "Ver ficha" da vaga (Ficha de Cargos, P-81): abre a ficha depois de buscar a vaga no servidor. Enquanto busca, o botão diz "Abrindo…" e
 * não aceita outro clique; não abrindo, o motivo aparece aqui mesmo (a pessoa fica na tela em que estava). Se a pessoa saiu da tela
 * enquanto buscava (botão escondido ou desmontado), não é levada para a ficha. Usado na ficha do colaborador e no Quadro de Lotação.
 */
export function VerFicha({
  abrir,
  rotulo,
  classe,
}: {
  abrir: (ainda: () => boolean) => Promise<string | null>;
  rotulo?: string;
  classe: string;
}) {
  const [abrindo, setAbrindo] = useState(false);
  const [erro, setErro] = useState("");
  const botao = useRef<HTMLButtonElement>(null);
  const vivo = useRef(true);
  useEffect(() => {
    vivo.current = true;
    return () => {
      vivo.current = false;
    };
  }, []);
  const ainda = () => vivo.current && !!botao.current?.offsetParent;
  return (
    <>
      <button
        ref={botao}
        className={classe}
        type="button"
        disabled={abrindo}
        aria-busy={abrindo}
        aria-label={rotulo}
        onClick={() => {
          setAbrindo(true);
          setErro("");
          void abrir(ainda).then((motivo) => {
            if (!vivo.current) return;
            setAbrindo(false);
            setErro(motivo || "");
          });
        }}
      >
        {abrindo ? "Abrindo…" : "Ver ficha"}
      </button>
      {erro ? (
        <span className="people-alert" role="alert">
          {erro}
        </span>
      ) : null}
    </>
  );
}
