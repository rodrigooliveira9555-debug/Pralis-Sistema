import { Fornecedores as F, type Fornecedores } from "@cicluz/shared";
import { useState } from "react";
import { Janela } from "../../../componentes/Arvore";
import { imprimir } from "../../../componentes/imprimir";
import { Secao } from "../../produto/Partes";
import { digitosDe } from "../campos";

// Ficha do fornecedor (16/11/2026, Rodrigo): imprimir, enviar pelo aplicativo da pessoa e ver os documentos guardados. Só o que está no
// cadastro; não é contrato nem documento assinado. Nada é enviado sozinho.
type Fornecedor = Fornecedores.Fornecedor;
type Documento = Fornecedores.FornecedorResposta["documentos"][number];
function imprimirFicha(f: Fornecedor) {
  imprimir("Ficha do fornecedor", (doc, criar) => {
    doc.body.append(
      criar("h1", "Ficha de cadastro do fornecedor", "font-size:20px;margin:0 0 4px"),
      criar(
        "p",
        "Gerada pelo sistema a partir do cadastro. Não é contrato nem documento assinado.",
        "margin:0 0 16px;color:#555",
      ),
    );
    for (const [titulo, linhas] of F.secoesFicha(f)) {
      doc.body.append(
        criar("h2", titulo, "font-size:14px;margin:16px 0 6px;border-bottom:1px solid #999;padding-bottom:2px"),
      );
      for (const [k, v] of linhas) {
        const p = criar("p", null, "margin:2px 0");
        p.append(criar("b", k + ": "), doc.createTextNode(v));
        doc.body.append(p);
      }
    }
  });
}

export function DocumentosDaFicha({ f, documentos }: { f: Fornecedor; documentos: readonly Documento[] }) {
  const [janela, setJanela] = useState<"" | "enviar" | "documentos">("");
  const [vendo, setVendo] = useState<Documento | null>(null);
  const texto = F.textoFicha(f);
  const tel = digitosDe(f.whatsapp);
  const zap =
    "https://wa.me/" + (tel ? (tel.length > 11 ? tel : "55" + tel) : "") + "?text=" + encodeURIComponent(texto);
  const correio =
    "mailto:" +
    encodeURIComponent(f.email) +
    "?subject=" +
    encodeURIComponent("Ficha de cadastro do fornecedor") +
    "&body=" +
    encodeURIComponent(texto);
  return (
    <Secao titulo="Ficha do fornecedor" sub="Documentos do cadastro do fornecedor (não é o contrato).">
      <div className="item-acoes">
        <button type="button" className="botao" onClick={() => imprimirFicha(f)}>
          Imprimir ficha
        </button>
        <button type="button" className="botao" onClick={() => setJanela("enviar")}>
          Enviar ficha
        </button>
        {documentos.length ? (
          <button type="button" className="botao" onClick={() => setJanela("documentos")}>
            Ver documentos ({documentos.length})
          </button>
        ) : null}
      </div>
      {documentos.length ? null : <p className="texto-suave">Este fornecedor não tem documento guardado.</p>}
      {janela === "enviar" ? (
        <Janela titulo="Enviar ficha do fornecedor" aberta aoFechar={() => setJanela("")}>
          <label className="campo">
            <span className="rotulo">Mensagem</span>
            <textarea readOnly rows={10} value={texto} />
          </label>
          <div className="item-acoes">
            <a className="botao botao-cheio" href={zap} target="_blank" rel="noopener noreferrer">
              Enviar por WhatsApp
            </a>
            <a className="botao" href={correio}>
              Enviar por e-mail
            </a>
          </div>
          <p className="texto-suave">
            Escolha o canal. O sistema só abre o aplicativo com a mensagem pronta; nada é enviado até você confirmar lá.
          </p>
        </Janela>
      ) : null}
      {janela === "documentos" ? (
        <Janela titulo="Documentos do fornecedor" aberta aoFechar={() => setJanela("")}>
          <ul className="lista">
            {documentos.map((x) => (
              <li key={x.nome} className="item">
                <span className="item-principal">{x.nome}</span>
                <div className="item-acoes">
                  <button
                    type="button"
                    className="botao"
                    aria-label={"Visualizar " + x.nome}
                    onClick={() => setVendo(x)}
                  >
                    Visualizar
                  </button>
                  <a className="botao" href={x.dados} download={x.nome}>
                    Baixar cópia
                  </a>
                </div>
              </li>
            ))}
          </ul>
          {vendo ? (
            /^image\//.test(vendo.tipo) ? (
              <img className="compras-doc-previa" src={vendo.dados} alt={vendo.nome} />
            ) : (
              <iframe className="compras-doc-previa" sandbox="" src={vendo.dados} title={vendo.nome} />
            )
          ) : null}
        </Janela>
      ) : null}
    </Secao>
  );
}
