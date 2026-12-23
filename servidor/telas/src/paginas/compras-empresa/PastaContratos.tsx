import { ContratoDocumento as CD } from "@cicluz/shared";
import { useCallback, useEffect, useState } from "react";
import { chamarApi, ErroApi } from "../../api/cliente";
import { Tela } from "../../moldura/Tela";
import type { Origem } from "../../tema/cores";
import { Secao } from "../produto/Partes";
import { PreviaDoContrato } from "./fornecedor/DocumentoContrato";
import { imprimirContrato } from "./fornecedor/imprimirContrato";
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
      <div className="compras-quadros">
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
          <PreviaDoContrato documento={aberto.documento} />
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
      </div>
    </Tela>
  );
}

export const ContratosFornecedoresDes = () => <PastaContratos pasta="des-fornecedores" origem="despesas" />;
export const ContratosFornecedoresMer = () => <PastaContratos pasta="mer-fornecedores" origem="mercadorias" />;
export const ContratosClientes = () => <PastaContratos pasta="vnd-clientes" origem="vendas" />;
