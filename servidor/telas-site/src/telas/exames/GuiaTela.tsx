import { useLoja } from "../../site/loja.ts";
import { QuadroHistorico } from "../../componentes/QuadroHistorico.tsx";
import type { ControleExames } from "./controle.ts";
import { ListaDeExames } from "./Historico.tsx";
import { JanelaDoExame } from "./Janelas.tsx";
import * as R from "./regras.ts";

// DES - Emissão da Guia (Rodrigo, espec. de Gestão de Pessoas, seção 6; Marco, 21/12/2026): preparar e mandar a guia. A lista é a das
// guias sem resultado e das canceladas; o que vem depois do exame está em DES - Resultado de Exames. O formulário da guia não está
// aqui: tem raiz própria (Formulario.tsx) e abre na janela de edição em cinco etapas. A janela do exame, das duas telas, é desenhada
// uma vez só, por esta raiz (ela vai para o fim do <body>).

export function GuiaTela({ ctl }: { ctl: ControleExames }) {
  const { aviso } = useLoja(ctl.loja);
  const saude = ctl.P.podeVerSaude();
  const guias = saude ? ctl.exames().filter(R.naGuia) : [];
  return (
    <>
      {/* O que a guia acabou de gravar (com a guia aberta, o aviso aparece dentro dela). */}
      <p className="profiles-note exames-aviso" role="status">
        {ctl.form.hidden ? aviso : ""}
      </p>
      <div className="uniforms-history">
        <QuadroHistorico
          rotulo="Lançamento de Exame Ocupacional"
          dica="Novo encaminhamento de exame ocupacional"
          aoNovo={ctl.novo}
          total={guias.length}
        >
          <ListaDeExames
            ctl={ctl}
            tela="guia"
            saude={saude}
            todos={guias}
            vazio={
              <div className="compras-vazio exames-vazio">
                <b>Nenhuma guia esperando resultado.</b>
                <p>
                  Toque em Lançamento de Exame Ocupacional e siga as etapas (pessoa, empresa, clínica, responsável e
                  revisão). Depois do exame, registre o resultado e o ASO em DES - Resultado de Exames.
                </p>
              </div>
            }
          />
        </QuadroHistorico>
      </div>
      <JanelaDoExame ctl={ctl} />
    </>
  );
}
