import { Nota, Numerada, Revisao, Secao, Texto } from "@cicluz/pecas-contrato";
import { type ContratoDocumento as CD } from "@cicluz/shared";

// A prévia do documento do contrato na tela. Usada pelas Pastas de contratos e pela etapa Contrato dos dois cadastros.
export function PreviaDoContrato({ documento }: { documento: CD.DocumentoResposta }) {
  return (
    <>
      <Nota>Prévia do documento gerado a partir dos dados cadastrados. Não é um contrato assinado.</Nota>
      {documento.secoes.map(([t, l]) => (
        <Secao key={t} titulo={t}>
          {Array.isArray(l) ? (
            <Revisao linhas={l} />
          ) : "itens" in l ? (
            <Numerada itens={l.itens} />
          ) : (
            <Texto>{l.texto}</Texto>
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
