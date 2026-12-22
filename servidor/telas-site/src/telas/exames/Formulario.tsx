import { useLayoutEffect, useRef } from "react";
import { useLoja } from "../../site/loja.ts";
import { BotaoRedondo } from "../../componentes/BotaoRedondo.tsx";
import { GuiaEmEtapas } from "../../componentes/GuiaEmEtapas.tsx";
import { tiposDeExame } from "../tipos-exame/controle.ts";
import type { ControleExames } from "./controle.ts";
import { EtapaPessoa } from "./EtapaPessoa.tsx";
import { EtapaRevisao } from "./EtapaRevisao.tsx";
import { EtapaClinica, EtapaEmpresa, EtapaResponsavel } from "./EtapasGuia.tsx";
import * as R from "./regras.ts";

// Guia de encaminhamento em etapas (Marco, 15/12/2026: "trabalhar por etapa", "algo que não tenha tanta informação numa página só"):
// as nove seções da página única viraram cinco etapas, no molde comum das telas do DP (componentes/GuiaEmEtapas.tsx): o anel, uma etapa
// à vista e Voltar · Cancelar · Avançar; na última, Salvar e Salvar e enviar.

const ICO = {
  aviao: "M22 2 11 13M22 2l-7 20-4-9-9-4z",
  email: "M3 5h18v14H3zM3 6l9 7 9-7",
  sms: "M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2zM8 9h8M8 13h5",
  conversa: "M4 20l1.5-4A8 8 0 1 1 8 18.5zM9 9.5c0 3 2.5 5.5 5.5 5.5",
};

export function Formulario({ ctl }: { ctl: ControleExames }) {
  const e = useLoja(ctl.loja);
  // As opções, o preparo e a clínica de cada exame vêm de DES - Tipos de Exame.
  useLoja(tiposDeExame.loja);
  const g = ctl.rascunho();
  const desligado = e.salvando || undefined;
  return (
    <GuiaEmEtapas
      form={ctl.form}
      etapas={R.ETAPAS}
      rotuloDoAnel="Etapas da guia de exame"
      passo={e.passo}
      podeIr={ctl.podeIr}
      irPara={ctl.irPara}
      avancar={ctl.avancar}
      cancelar={() => {
        ctl.resetar();
        ctl.mudar({ aviso: "Encaminhamento descartado." });
      }}
      salvando={e.salvando}
      salvarSempre={!!e.editando}
      noFim={<Enviar ctl={ctl} aberto={e.menuEnvio} desligado={desligado} />}
      pintura={"" + e.guia + "/" + e.pintura}
      erro={e.erro}
      aviso={e.aviso}
      classeDoRodape="exam-actions"
    >
      {[
        <EtapaPessoa key="pessoa" ctl={ctl} e={e} />,
        <EtapaEmpresa key="empresa" ctl={ctl} e={e} />,
        <EtapaClinica key="clinica" ctl={ctl} e={e} />,
        <EtapaResponsavel key="responsavel" ctl={ctl} e={e} />,
        <EtapaRevisao key="revisao" ctl={ctl} g={g} />,
      ]}
    </GuiaEmEtapas>
  );
}

/** Salvar e enviar (avião de papel): o menu E-mail/WhatsApp/SMS salva e abre o aplicativo; nada é enviado sozinho. */
function Enviar({ ctl, aberto, desligado }: { ctl: ControleExames; aberto: boolean; desligado: true | undefined }) {
  const envio = useRef<HTMLDivElement>(null);
  // O menu fecha com um clique fora dele.
  useLayoutEffect(() => {
    const fora = (ev: MouseEvent) => {
      if (!envio.current?.contains(ev.target as Node) && ctl.loja.ler().menuEnvio) ctl.mudar({ menuEnvio: false });
    };
    document.addEventListener("click", fora);
    return () => document.removeEventListener("click", fora);
  }, [ctl]);
  return (
    <div
      ref={envio}
      className="exam-send"
      onKeyDown={(ev) => {
        if (ev.key === "Escape" && aberto) {
          ctl.mudar({ menuEnvio: false });
          envio.current?.querySelector<HTMLButtonElement>(":scope>button")?.focus();
          ev.stopPropagation();
        }
      }}
    >
      <BotaoRedondo
        rotulo="Salvar e enviar"
        d={ICO.aviao}
        menu
        aberto={aberto}
        desligado={desligado}
        aoClicar={() => ctl.mudar({ menuEnvio: !aberto })}
      />
      <div className="exam-send-menu" hidden={!aberto} role="menu">
        <BotaoRedondo
          rotulo="E-mail"
          d={ICO.email}
          papel="menuitem"
          desligado={desligado}
          aoClicar={() => ctl.enviar("email")}
        />
        <BotaoRedondo
          rotulo="WhatsApp"
          d={ICO.conversa}
          papel="menuitem"
          desligado={desligado}
          aoClicar={() => ctl.enviar("whatsapp")}
        />
        <BotaoRedondo
          rotulo="SMS"
          d={ICO.sms}
          papel="menuitem"
          desligado={desligado}
          aoClicar={() => ctl.enviar("sms")}
        />
      </div>
    </div>
  );
}
