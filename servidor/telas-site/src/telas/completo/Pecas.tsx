import { site } from "../../site/globais.ts";
import { lerData, mascaraData } from "../../site/formato.ts";
import { Campo } from "../../componentes/Etapas.tsx";
import type { DefCampo } from "./campos.ts";

// As linhas do Cadastro Completo no padrão de referência (Novo cliente): o ícone, o nome dentro do campo e o campo, com o nome do
// contrato (name). Os campos não são controlados: o vínculo com a pessoa, a leitura do documento e as máscaras do site escrevem neles.

const TIPO_DO_INPUT = { telefone: "tel", email: "email" } as const;

export function CampoDoCompleto({ c, prefixo }: { c: DefCampo; prefixo: string }) {
  const rotulo = c.rotulo + (c.obrigatorio ? " *" : "");
  const nome = prefixo + c.chave;
  if (c.tipo === "lista")
    return (
      <Campo rotulo={rotulo} iconeDe={c.rotulo}>
        <select name={nome} required={c.obrigatorio} defaultValue="">
          <option value="">Selecione</option>
          {c.opcoes!.map((o) => (
            <option key={o}>{o}</option>
          ))}
        </select>
      </Campo>
    );
  if (c.tipo === "data")
    return (
      <Campo rotulo={rotulo} iconeDe="Data">
        <input
          name={nome}
          type="text"
          inputMode="numeric"
          maxLength={10}
          placeholder="DD/MM/AAAA"
          autoComplete="off"
          required={c.obrigatorio}
          onInput={(ev) => {
            ev.currentTarget.value = mascaraData(ev.currentTarget.value);
            ev.currentTarget.setCustomValidity("");
          }}
          onBlur={(ev) => {
            const v = ev.currentTarget.value;
            ev.currentTarget.setCustomValidity(
              v && !lerData(v) ? "Informe uma data válida no formato DD/MM/AAAA." : "",
            );
          }}
        />
      </Campo>
    );
  return (
    <Campo rotulo={rotulo} iconeDe={c.rotulo}>
      <input
        name={nome}
        type={c.tipo === "telefone" || c.tipo === "email" ? TIPO_DO_INPUT[c.tipo] : "text"}
        required={c.obrigatorio}
        autoComplete="off"
      />
    </Campo>
  );
}

/**
 * O bloco de foto ou anexo do documento (base/pecas/captura-de-documento.ts, o mesmo de antes): o site liga a câmera, a leitura do nome, CPF e
 * nascimento (telas/documentos/captura.ts) e o arquivo anexado. O React só põe o bloco no lugar e não mexe mais nele.
 */
export function Documento({
  titulo,
  ajuda,
  tipos,
  frenteVerso,
}: {
  titulo: string;
  ajuda: string;
  tipos?: string[];
  frenteVerso?: boolean;
}) {
  const DC = site().CicluzDocCapture;
  const html = DC
    ? DC.markup(titulo, ajuda, { ...(tipos ? { tipos } : {}), ...(frenteVerso ? { frenteVerso } : {}) })
    : "";
  return <div className="compras-largo completo-documento" dangerouslySetInnerHTML={{ __html: html }} />;
}
