import { GuiaEmEtapas } from "../../componentes/GuiaEmEtapas.tsx";
import { useLoja } from "../../site/loja.ts";
import type { ControleOcorrencias } from "./controle.ts";
import { EtapaRevisao } from "./EtapaRevisao.tsx";
import { EtapaCategoria, EtapaQuem } from "./EtapasInicio.tsx";
import { EtapaMotivo, EtapaSituacao } from "./EtapasFim.tsx";
import * as R from "./regras.ts";

// Lançamento de ocorrência em etapas (Marco, 15/12/2026: "trabalhar por etapa", "algo que não tenha tanta informação numa página só"):
// os 25 campos da página única viraram cinco etapas, no molde comum das telas do DP (componentes/GuiaEmEtapas.tsx): o anel, uma etapa à
// vista e Voltar · Cancelar · Avançar; Salvar Ocorrência na revisão (ou em qualquer etapa, editando).

export function Formulario({ ctl }: { ctl: ControleOcorrencias }) {
  const e = useLoja(ctl.loja);
  return (
    <GuiaEmEtapas
      form={ctl.form}
      etapas={R.ETAPAS}
      rotuloDoAnel="Etapas da ocorrência"
      passo={e.passo}
      podeIr={ctl.podeIr}
      irPara={ctl.irPara}
      avancar={ctl.avancar}
      cancelar={ctl.cancelar}
      salvando={e.salvando}
      salvarSempre={!!e.editando}
      rotuloSalvar="Salvar Ocorrência"
      pintura={e.pintura}
      erro={e.erro}
      aviso={e.aviso}
      classeDoRodape="ocorrencias-rodape"
    >
      {[
        <EtapaQuem key="quem" ctl={ctl} e={e} />,
        <EtapaCategoria key="categoria" ctl={ctl} e={e} />,
        <EtapaMotivo key="motivo" ctl={ctl} e={e} />,
        <EtapaSituacao key="situacao" ctl={ctl} e={e} />,
        <EtapaRevisao key="revisao" ctl={ctl} e={e} />,
      ]}
    </GuiaEmEtapas>
  );
}
