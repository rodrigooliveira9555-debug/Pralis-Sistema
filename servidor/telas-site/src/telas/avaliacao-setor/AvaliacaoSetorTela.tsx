import { useCallback, useState } from "react";
import type { AvaliacaoSetorResposta } from "@cicluz/shared/dp/avaliacao-setor-regras.ts";
import { lerAvaliacaoSetor } from "../../api/avaliacao-setor.ts";
import { Botao } from "../../componentes/Basicos.tsx";
import { FormAvaliacao } from "./FormAvaliacao.tsx";
import { resumoDaAvaliacao } from "./painel.ts";
import { Pendencias } from "./Pendencias.tsx";
import { ComoFunciona, Resumo } from "./Topo.tsx";

// Avaliações › Avaliação do setor (DP bloco 14c, 14.6 e 14.7). Em cima, quem está no setor avalia o patrimônio e aponta o que falta;
// embaixo, o DP ou o gerente (quem edita pessoas) confirma ou descarta o que foi apontado. Tudo no servidor. Desde 10/12/2026 (pedido
// do Marco: "mais rica, profissional") abre com o passo a passo e, para quem confirma, o resumo em números (painel.ts).

type Estado = { tipo: "carregando" } | { tipo: "falha"; erro: string } | { tipo: "pronto"; d: AvaliacaoSetorResposta };

export function AvaliacaoSetorTela({ registrar }: { registrar: (abrir: () => void) => void }) {
  const [estado, setEstado] = useState<Estado>({ tipo: "carregando" });
  const [status, setStatus] = useState("");
  const [aviso, setAviso] = useState("");
  const [vez, setVez] = useState(0);
  const [comoFunciona, setComoFunciona] = useState<boolean | null>(null);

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
        Carregando a avaliação do setor…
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
  // Quem só avalia começa com o passo a passo fechado: o formulário é o ato dessa pessoa.
  const aberto = comoFunciona ?? (d.podeEditar && d.pendencias.length === 0);
  return (
    <>
      <p className="profiles-error" role="alert">
        {aviso}
      </p>
      <p className="profiles-note" role="status">
        {status}
      </p>
      <ComoFunciona aberto={aberto} aoAlternar={() => setComoFunciona(!aberto)} decide={d.podeEditar} />
      {d.podeEditar ? <Resumo r={resumoDaAvaliacao(d.pendencias, d.hoje)} /> : null}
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
