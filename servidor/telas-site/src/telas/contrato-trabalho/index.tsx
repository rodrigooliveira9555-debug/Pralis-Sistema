import { flushSync } from "react-dom";
import { createRoot } from "react-dom/client";
import { pecasDoSite, site } from "../../site/globais.ts";
import { criarLoja, useLoja, type Loja } from "../../site/loja.ts";
import { criarVista } from "../../site/vista.ts";
import { ler, leituraFalhou } from "./dados.ts";
import { Modelos } from "./Modelos.tsx";
import { Preparar } from "./Preparar.tsx";
import { criarPonte } from "./site.ts";
import { JanelaDaVersao, Versoes } from "./Versoes.tsx";

// DES - Contrato de Trabalho (23/12/2026, antes dist/contracts.js): reúne dos cadastros o que o contrato precisa, mostra o que falta e,
// só com o modelo oficial aprovado pela empresa, registra a versão que vai para Documentos Colaboradores › Contrato de Trabalho.
// Publica window.showContracts e window.CicluzContracts.

const TITULO = "DES - Contrato de Trabalho";
/** vez: quantas vezes a tela abriu; pessoaId: quem outra tela pediu; versao: a janela da versão aberta; mudancas: gravou, redesenhe. */
type Estado = { vez: number; pessoaId: string; versao: string; mudancas: number };

export function montarContratoDeTrabalho() {
  const pecas = pecasDoSite();
  if (!pecas) return;
  ler();
  const vista = criarVista(pecas, {
    viewId: "contracts-view",
    titulo: TITULO,
    tituloCurto: TITULO,
    grupo: "Lançamentos Colaboradores",
  });
  const loja = criarLoja<Estado>({ vez: 0, pessoaId: "", versao: "", mudancas: 0 });
  const raiz = createRoot(vista.corpo);
  site().CicluzContracts = criarPonte((versao) => {
    montar();
    flushSync(() => loja.mudar({ versao }));
  });
  // Só desenha na primeira abertura: a tela lê Documentos e Horários, que carregam depois deste arquivo.
  let montada = false;
  const montar = () => {
    if (montada) return;
    montada = true;
    flushSync(() => raiz.render(<Tela loja={loja} />));
  };
  site().showContracts = (opcoes) => {
    vista.mostrar();
    ler();
    montar();
    flushSync(() => loja.mudar({ vez: loja.ler().vez + 1, pessoaId: String(opcoes?.["personId"] ?? "") }));
    pecas.normalizeHeaderActions(vista.view);
  };
}

function Tela({ loja }: { loja: Loja<Estado> }) {
  const { vez, pessoaId, versao, mudancas } = useLoja(loja);
  const mudou = () => loja.mudar({ mudancas: mudancas + 1 });
  return (
    <>
      <div className="form-note">
        Reúne os dados do colaborador a partir dos cadastros (Cadastro, Ficha de Cargo, Estrutura organizacional,
        Horários e Escalas) para preparar o Contrato de Trabalho. A plataforma não escreve cláusulas: a versão do
        contrato só é registrada com o modelo oficial aprovado pela empresa e vai para Documentos Colaboradores →
        Contrato de Trabalho, onde o contrato assinado é anexado e conferido. Gerado não significa assinado.
      </div>
      <p className="people-alert" hidden={!leituraFalhou()}>
        Não foi possível ler os contratos salvos neste navegador. Nada será gravado para não sobrescrever os dados.
      </p>
      <Modelos mudou={mudou} />
      <Preparar pedido={{ vez, pessoaId }} mudou={mudou} />
      <h3 className="uniforms-heading">Versões geradas</h3>
      <div>
        <Versoes abrir={(id) => loja.mudar({ versao: id })} />
      </div>
      {versao ? <JanelaDaVersao id={versao} aoFechar={() => loja.mudar({ versao: "" })} mudou={mudou} /> : null}
    </>
  );
}
