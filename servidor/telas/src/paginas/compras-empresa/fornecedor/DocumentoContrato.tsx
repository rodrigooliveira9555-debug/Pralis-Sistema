import { type ContratoDocumento as CD } from "@cicluz/shared";
import { Secao } from "../../produto/Partes";
import { Revisao } from "../Revisao";

// O documento do contrato: a prévia na tela e o papel para assinar à mão (o mesmo desenho do site antigo). Usado pelas Pastas de contratos e
// pela etapa Contrato do fornecedor. Imprimir não registra assinatura.
export function PreviaDoContrato({ documento }: { documento: CD.DocumentoResposta }) {
  return (
    <>
      <p className="texto-suave">
        Prévia do documento gerado a partir dos dados cadastrados. Não é um contrato assinado.
      </p>
      {documento.secoes.map(([t, l]) => (
        <Secao key={t} titulo={t}>
          {Array.isArray(l) ? (
            <Revisao linhas={l} />
          ) : "itens" in l ? (
            <ol className="compras-contrato-itens">
              {l.itens.map((x, i) => (
                <li key={i}>{x}</li>
              ))}
            </ol>
          ) : (
            <p className="compras-contrato-texto">{l.texto}</p>
          )}
        </Secao>
      ))}
      <Secao titulo="Assinaturas">
        <Revisao
          linhas={documento.assinaturas.map((a): [string, string] => [
            a.parte,
            [a.nome, a.quem].filter(Boolean).join(" · ") || "—",
          ])}
        />
      </Secao>
    </>
  );
}
