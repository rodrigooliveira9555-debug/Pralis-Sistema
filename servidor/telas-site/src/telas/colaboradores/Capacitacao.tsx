import { useEffect, useState } from "react";
import { textoDaNota, type RegistroLinha } from "@cicluz/shared/dp/treinamentos-regras.ts";
import { lerTreinamentosDoColaborador } from "../../api/dp.ts";
import { dataBR } from "../../site/formato.ts";
import { Secao, TabelaDaFicha } from "./Pecas.tsx";

// Seção Capacitação da pasta do colaborador (DP bloco 15.1; especificação §9, aba "capacitação"): os treinamentos que a pessoa fez,
// com data e nota, lidos do servidor ao abrir a ficha (DES - Capacitação / Desenvolvimento lança).

type Estado = { aviso: string } | { registros: RegistroLinha[] };

export function Capacitacao({ pessoaId }: { pessoaId: string }) {
  const [estado, setEstado] = useState<Estado>({ aviso: "Buscando os treinamentos no servidor…" });
  useEffect(() => {
    let vivo = true;
    void lerTreinamentosDoColaborador(pessoaId).then((r) => {
      if (vivo) setEstado(r.dados ? { registros: r.dados.registros } : { aviso: r.erro });
    });
    return () => {
      vivo = false;
    };
  }, [pessoaId]);
  return (
    <Secao titulo="Capacitação">
      {"aviso" in estado ? (
        <p className="profiles-note">{estado.aviso}</p>
      ) : (
        <TabelaDaFicha
          cabecalho={["Data", "Treinamento", "Nota", "Lançado por"]}
          linhas={estado.registros.map((r) => ({
            celulas: [dataBR(r.data), r.treinamentoTitulo, textoDaNota(r), r.registradoPorNome],
          }))}
          vazio="Nenhum treinamento registrado."
        />
      )}
    </Secao>
  );
}
