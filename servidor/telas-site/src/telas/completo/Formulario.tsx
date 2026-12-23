import { useLoja } from "../../site/loja.ts";
import { GuiaEmEtapas } from "../../componentes/GuiaEmEtapas.tsx";
import { ETAPAS } from "./campos.ts";
import type { ControleCompleto } from "./controle.ts";
import type { Vinculo } from "../cadastro/vinculo.ts";
import {
  EtapaDependentes,
  EtapaEndereco,
  EtapaIdentificacao,
  EtapaOrigem,
  EtapaOutros,
  EtapaRevisao,
} from "./Etapas.tsx";

// DES - Completo Colaborador C/Dependente em etapas (Marco, 15/12/2026): o cartão de etapas de anel, uma etapa à vista e Voltar ·
// Cancelar · Avançar, no molde comum das telas do DP (componentes/GuiaEmEtapas.tsx). Substitui o assistente antigo de 4 etapas do
// dist/index.html (CicluzStepper "wizard", Voltar/Avançar e o atalho "Avançar etapa" de dist/complete-registration.js).

export function FormularioCompleto({ ctl, vinculo }: { ctl: ControleCompleto; vinculo: Vinculo }) {
  const e = useLoja(ctl.loja);
  const { andamento } = useLoja(vinculo.loja);
  return (
    <>
      <GuiaEmEtapas
        form={ctl.form}
        etapas={ETAPAS}
        rotuloDoAnel="Etapas do Cadastro Completo"
        passo={e.passo}
        podeIr={ctl.podeIr}
        irPara={ctl.irPara}
        avancar={ctl.avancar}
        cancelar={ctl.cancelar}
        salvando={false}
        salvarSempre={false}
        pintura={e.pintura}
        erro={e.erro}
        aviso=""
        classeDoRodape="completo-rodape"
      >
        {[
          <EtapaIdentificacao key="identificacao" vinculo={vinculo} />,
          <EtapaOrigem key="origem" />,
          <EtapaEndereco key="endereco" />,
          <EtapaOutros key="outros" />,
          <EtapaDependentes key="dependentes" ctl={ctl} e={e} />,
          <EtapaRevisao key="revisao" ctl={ctl} e={e} />,
        ]}
      </GuiaEmEtapas>
      <p className="uniforms-wide registration-status" role="status">
        {andamento}
      </p>
    </>
  );
}
