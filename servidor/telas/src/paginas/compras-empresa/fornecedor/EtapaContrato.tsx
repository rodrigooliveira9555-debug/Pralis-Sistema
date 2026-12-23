import { ContratoDocumento, Fornecedores as F, type Fornecedores } from "@cicluz/shared";
import { EtapaDoContrato } from "./EtapaDoContrato";
import { gravarModelo } from "./TiposContrato";

// A etapa Contrato no cadastro do fornecedor: a peça comum (EtapaDoContrato.tsx) com a sua empresa como contratante.
export const EtapaContrato = (p: {
  f: Fornecedores.Fornecedor;
  apoio: Fornecedores.ApoioFornecedor;
  podeEditar: boolean;
  ocultos: boolean;
  aoMudar: (contrato: Fornecedores.Contrato) => void;
  aoMudarModelos: (modelos: Fornecedores.ModeloContrato[]) => void;
}) => (
  <EtapaDoContrato
    papel="fornecedor"
    registro={F.paraGravar(p.f)}
    contrato={p.f.contrato}
    apoio={p.apoio}
    podeEditar={p.podeEditar}
    conferirAntes={() =>
      p.ocultos
        ? "Os dados pessoais deste fornecedor estão ocultos para você. O contrato só é gerado por quem tem acesso a eles, liberado pelo administrador."
        : p.apoio.assinantesOcultos &&
            ContratoDocumento.assinanteSemCpf(p.apoio.empresas, p.f.contrato.contratanteEmpresaId)
          ? "Os dados pessoais de quem assina pela empresa estão ocultos para você. O contrato só é gerado por quem tem acesso a eles, liberado pelo administrador."
          : ""
    }
    aoMudar={p.aoMudar}
    gravarModelo={gravarModelo}
    aoMudarModelos={p.aoMudarModelos}
  />
);
