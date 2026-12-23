import type { ContratoDocumento as CD } from "@cicluz/shared";
import { imprimir } from "../../../componentes/imprimir";

/** O papel para assinar à mão: o mesmo desenho do site antigo. Imprimir não registra assinatura. */
export function imprimirContrato(d: CD.DocumentoResposta) {
  imprimir("Contrato", (doc, criar) => {
    const titulo2 = "font-size:14px;margin:16px 0 6px;border-bottom:1px solid #999;padding-bottom:2px";
    doc.body.append(
      criar("h1", d.titulo, "font-size:20px;margin:0 0 4px"),
      criar(
        "p",
        "Documento gerado pelo sistema a partir dos dados cadastrados. Não é um contrato assinado e não substitui a revisão da empresa.",
        "margin:0 0 14px;color:#555",
      ),
    );
    for (const [t, l] of d.secoes) {
      doc.body.append(criar("h2", t, titulo2));
      if (Array.isArray(l))
        for (const [k, v] of l) {
          const p = criar("p", null, "margin:2px 0");
          p.append(criar("b", k + ": "), doc.createTextNode(v));
          doc.body.append(p);
        }
      else if ("itens" in l) {
        const ol = criar("ol", null, "margin:4px 0 0 18px;padding:0");
        ol.append(...l.itens.map((x) => criar("li", x, "margin:2px 0")));
        doc.body.append(ol);
      } else doc.body.append(criar("p", l.texto, "margin:2px 0;white-space:pre-wrap"));
    }
    const linhas = criar("div", null, "display:flex;gap:40px;margin-top:56px");
    for (const a of d.assinaturas) {
      const b = criar("div", null, "flex:1;text-align:center");
      b.append(
        criar("div", null, "border-top:1px solid #000;margin-bottom:4px"),
        criar("div", a.parte + (a.nome ? ": " + a.nome : ""), "font-weight:bold"),
        criar("small", a.quem),
      );
      linhas.append(b);
    }
    doc.body.append(
      criar("h2", "Assinaturas", titulo2),
      criar("p", "Local e data: ______________________________, ____ de ______________ de ________.", "margin:8px 0 0"),
      linhas,
    );
  });
}
