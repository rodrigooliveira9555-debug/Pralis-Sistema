import { useState } from "react";
import { Abas, PainelDaAba } from "../../componentes/Abas.tsx";
import { useLoja } from "../../site/loja.ts";
import { PainelAtestados, PainelDaPessoa, PainelDoMes } from "../ocorrencias-painel/PainelOcorrencias.tsx";
import type { ControleOcorrencias } from "./controle.ts";
import { lojaDosDados } from "./dados.ts";
import { JanelaDaOcorrencia } from "./Janelas.tsx";
import { Lista } from "./Lista.tsx";

// Corpo de DES - Ocorrências (antes dist/occurrences.js, com o painel de 10/12/2026 em cima). Desde 16/12/2026 (Marco: "muita
// informação em todas as páginas", "trabalhar por etapa"), em três abas, uma coisa por vez: Ocorrências (os atestados pendentes, o que
// pede ação, e a lista, em que cada ocorrência abre com o que fazer com ela), Resumo do mês (o mês por nível e a reincidência pela
// escada) e Por pessoa (o histórico de uma pessoa). O lançamento tem raiz própria (Formulario.tsx) e abre na janela em cinco etapas.

type Aba = "ocorrencias" | "mes" | "pessoa";
const ABAS: readonly (readonly [Aba, string])[] = [
  ["ocorrencias", "Ocorrências"],
  ["mes", "Resumo do mês"],
  ["pessoa", "Por pessoa"],
];

export function OcorrenciasTela({ ctl }: { ctl: ControleOcorrencias }) {
  const { aviso } = useLoja(ctl.loja);
  const d = useLoja(lojaDosDados);
  const [aba, setAba] = useState<Aba>("ocorrencias");
  const erro = d.erro || (d.falhou ? "Não foi possível ler as ocorrências do servidor. Recarregue a página." : "");
  return (
    <>
      <div className="form-note">
        As ocorrências ficam no servidor. Dados médicos (clínica, CID, médico e CRM) ficam protegidos: só quem tem “Dado
        de saúde” vê. Anexos ficam só nesta página e o áudio só neste aparelho. Nenhuma penalidade, desconto ou
        desligamento é aplicado automaticamente.
      </div>
      <p className="profiles-error" role="alert" hidden={!erro}>
        {erro}
      </p>
      <p className="profiles-note" role="status" hidden={!d.ok}>
        {d.ok}
      </p>
      <Abas prefixo="ocorrencias" rotulo="Ocorrências" abas={ABAS} atual={aba} aoTrocar={setAba} classe="exames-abas" />
      <PainelDaAba prefixo="ocorrencias" chave="ocorrencias" atual={aba}>
        {/* O que o lançamento acabou de gravar (com a janela aberta, o aviso aparece dentro dela). */}
        <p className="profiles-note exames-aviso" role="status">
          {ctl.form.hidden ? aviso : ""}
        </p>
        <div className="dp-painel">
          <PainelAtestados />
        </div>
        <Lista ctl={ctl} d={d} />
      </PainelDaAba>
      <PainelDaAba prefixo="ocorrencias" chave="mes" atual={aba}>
        <div className="dp-painel">
          <PainelDoMes />
        </div>
      </PainelDaAba>
      <PainelDaAba prefixo="ocorrencias" chave="pessoa" atual={aba}>
        <div className="dp-painel">
          <PainelDaPessoa />
        </div>
      </PainelDaAba>
      <JanelaDaOcorrencia ctl={ctl} />
    </>
  );
}
