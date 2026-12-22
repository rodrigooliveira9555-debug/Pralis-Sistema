import { ContratoDocumento as CD } from "@cicluz/shared";
import { useCallback, useEffect, useState } from "react";
import { chamarApi, ErroApi } from "../../api/cliente";
import { imprimir } from "../../componentes/imprimir";
import { Tela } from "../../moldura/Tela";
import type { Origem } from "../../tema/cores";
import { Secao } from "../produto/Partes";
import { Revisao } from "./Revisao";
import "../../tema/compras.css";

// Pastas Documentos › DES - Contratos Fornecedores, MER - Contratos Fornecedores e VND - Contratos Clientes (19/11/2026, Rodrigo; migração
// para React, 22/12/2026). A pasta não guarda cópia: lista quem tem contrato no cadastro e abre o mesmo documento que o cadastro gera. Só
// leitura; o contrato continua sendo preenchido no cadastro de origem. O servidor monta o documento (shared/src/contrato-documento.ts) e
// decide quem abre. Era abrirPastaContratos de dist/compras/contratos.js, com os mesmos textos.
type Carga =
  | { situacao: "carregando" }
  | { situacao: "erro"; mensagem: string }
  | { situacao: "pronta"; contratos: CD.LinhaDaPasta[] };
type Aberto = { linha: CD.LinhaDaPasta; documento: CD.DocumentoResposta };

const mensagemDe = (erro: unknown) =>
  erro instanceof ErroApi || erro instanceof Error ? erro.message : "Não foi possível falar com o servidor.";

/** O papel para assinar à mão: o mesmo desenho do site antigo. Imprimir não registra assinatura. */
function imprimirContrato(d: CD.DocumentoResposta) {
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

function PastaContratos({ pasta, origem }: { pasta: CD.PastaDeContratos; origem: Origem }) {
  const p = CD.PASTAS[pasta];
  const [carga, setCarga] = useState<Carga>({ situacao: "carregando" });
  const [aberto, setAberto] = useState<Aberto | null>(null);
  const [aviso, setAviso] = useState("");

  const ler = useCallback(async () => {
    setCarga({ situacao: "carregando" });
    try {
      setCarga({ situacao: "pronta", contratos: (await chamarApi<CD.PastaResposta>("/contratos/" + pasta)).contratos });
    } catch (e) {
      setCarga({ situacao: "erro", mensagem: mensagemDe(e) });
    }
  }, [pasta]);
  useEffect(() => {
    void ler();
  }, [ler]);

  async function abrir(linha: CD.LinhaDaPasta) {
    setAviso(linha.aviso);
    window.scrollTo({ top: 0 });
    if (linha.aviso) return;
    try {
      const caminho = "/contratos/" + pasta + "/" + encodeURIComponent(linha.id);
      setAberto({ linha, documento: await chamarApi<CD.DocumentoResposta>(caminho) });
    } catch (e) {
      setAviso(mensagemDe(e));
    }
  }

  const contratos = carga.situacao === "pronta" ? carga.contratos : [];
  return (
    <Tela
      origem={origem}
      titulo={aberto ? aberto.documento.titulo : p.titulo}
      subtitulo={aberto ? aberto.linha.nome : "Contratos preenchidos no cadastro de cada " + p.papel}
      acoes={
        aberto ? (
          <>
            <button type="button" className="botao" onClick={() => setAberto(null)}>
              Voltar aos contratos
            </button>
            <button type="button" className="botao botao-cheio" onClick={() => imprimirContrato(aberto.documento)}>
              Imprimir / Assinatura Física
            </button>
          </>
        ) : null
      }
    >
      {aviso ? (
        <p className="aviso aviso-erro" role="alert">
          {aviso}
        </p>
      ) : null}
      {carga.situacao === "carregando" ? (
        <p className="texto-suave" role="status">
          Carregando os contratos…
        </p>
      ) : carga.situacao === "erro" ? (
        <Secao titulo="Não deu para carregar">
          <p className="aviso aviso-erro" role="alert">
            {carga.mensagem}
          </p>
          <button type="button" className="botao" onClick={() => void ler()}>
            Tentar de novo
          </button>
        </Secao>
      ) : aberto ? (
        <>
          <p className="texto-suave">
            Prévia do documento gerado a partir dos dados cadastrados. Não é um contrato assinado.
          </p>
          {aberto.documento.secoes.map(([t, l]) => (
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
              linhas={aberto.documento.assinaturas.map((a) => [
                a.parte,
                [a.nome, a.quem].filter(Boolean).join(" · ") || "—",
              ])}
            />
          </Secao>
        </>
      ) : (
        <>
          <p className="texto-suave">
            {"Toque numa linha para ver o documento. Para alterar, abra o cadastro em Cadastros Geral → " +
              p.cadastro +
              "."}
          </p>
          <Secao titulo="Contratos">
            <p className="texto-suave">{contratos.length + (contratos.length === 1 ? " contrato" : " contratos")}</p>
            {!contratos.length ? (
              <p className="texto-suave">
                {`Nenhum ${p.papel} com contrato. O contrato é preenchido em Cadastros Geral → ${p.cadastro}, na etapa Contrato.`}
              </p>
            ) : (
              <ul className="lista" aria-label="Contratos">
                {contratos.map((x) => (
                  <li key={x.id} className="item">
                    <button
                      type="button"
                      className="item-principal item-tocavel"
                      aria-label={"Ver o contrato de " + x.nome}
                      onClick={() => void abrir(x)}
                    >
                      <strong>{x.nome}</strong>
                      <small>{x.detalhe}</small>
                    </button>
                    <span className="texto-suave">{x.estado}</span>
                  </li>
                ))}
              </ul>
            )}
          </Secao>
        </>
      )}
    </Tela>
  );
}

export const ContratosFornecedoresDes = () => <PastaContratos pasta="des-fornecedores" origem="despesas" />;
export const ContratosFornecedoresMer = () => <PastaContratos pasta="mer-fornecedores" origem="mercadorias" />;
export const ContratosClientes = () => <PastaContratos pasta="vnd-clientes" origem="vendas" />;
