import { useCallback, useState } from "react";
import type { AvaliacaoSetorResposta } from "@cicluz/shared/dp/avaliacao-setor-regras.ts";
import { lerAvaliacaoSetor } from "../../api/avaliacao-setor.ts";
import { Botao } from "../../componentes/Basicos.tsx";
import { FormAvaliacao } from "./FormAvaliacao.tsx";
import { Pendencias } from "./Pendencias.tsx";

// Avaliações › Avaliação do setor (DP bloco 14c, 14.6 e 14.7). Em cima, quem está no setor avalia o patrimônio e aponta o que falta;
// embaixo, o DP ou o gerente (quem edita pessoas) confirma ou descarta o que foi apontado. Tudo no servidor.

const NOTA =
  "Marque como está cada bem do setor: funciona, funciona parcialmente, não funciona ou está faltando. Aponte também os insumos, embalagens e materiais que faltam. O que não estiver funcionando vira pendência para o DP ou o gerente confirmar: nada é pedido nem aberto sozinho.";

type Estado = { tipo: "carregando" } | { tipo: "falha"; erro: string } | { tipo: "pronto"; d: AvaliacaoSetorResposta };

export function AvaliacaoSetorTela({ registrar }: { registrar: (abrir: () => void) => void }) {
  const [estado, setEstado] = useState<Estado>({ tipo: "carregando" });
  const [status, setStatus] = useState("");
  const [aviso, setAviso] = useState("");
  const [vez, setVez] = useState(0);

  const carregar = useCallback(async () => {
    setEstado({ tipo: "carregando" });
    const r = await lerAvaliacaoSetor();
    setEstado(r.dados ? { tipo: "pronto", d: r.dados } : { tipo: "falha", erro: r.erro });
  }, []);
  registrar(() => {
    setStatus("");
    setAviso("");
    setVez((n) => n + 1);
    void carregar();
  });

  if (estado.tipo === "carregando")
    return (
      <p className="profiles-note" role="status">
        Carregando…
      </p>
    );
  if (estado.tipo === "falha")
    return (
      <>
        <p className="people-alert" role="alert">
          {estado.erro}
        </p>
        <Botao secundario onClick={() => void carregar()}>
          Tentar de novo
        </Botao>
      </>
    );

  const d = estado.d;
  return (
    <>
      <div className="form-note">{NOTA}</div>
      <p className="profiles-error" role="alert">
        {aviso}
      </p>
      <p className="profiles-note" role="status">
        {status}
      </p>
      <h3 className="uniforms-heading">Avaliar o setor</h3>
      <FormAvaliacao
        key={vez}
        lugares={d.lugares}
        insumos={d.insumos}
        aoRegistrar={(m) => {
          setStatus(m);
          if (d.podeEditar) void lerAvaliacaoSetor().then((r) => r.dados && setEstado({ tipo: "pronto", d: r.dados }));
        }}
      />
      {d.podeEditar ? (
        <Pendencias
          d={d}
          aoGravar={(dados, m) => {
            setEstado({ tipo: "pronto", d: dados });
            setStatus(m);
          }}
          aoAvisar={setAviso}
        />
      ) : null}
    </>
  );
}
