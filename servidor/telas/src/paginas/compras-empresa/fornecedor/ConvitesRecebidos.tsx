import type { ConviteResposta } from "@cicluz/shared";
import { useState } from "react";
import { chamarApi } from "../../../api/cliente";
import { Janela } from "../../../componentes/Arvore";
import { Secao } from "../../produto/Partes";
import { nomeDoCanal, quando } from "./EnviarConvite";

// "Cadastros recebidos pelo link" (P-29): aprovar cria o fornecedor no servidor, numa vez só, e abre a ficha para completar; recusar apaga os
// dados enviados.
export function ConvitesRecebidos(p: {
  convites: readonly ConviteResposta[];
  podeEditar: boolean;
  aoMudar: (aviso: string) => void;
  aoAprovar: (fornecedorId: string) => void;
}) {
  const [recusar, setRecusar] = useState<ConviteResposta | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const [erro, setErro] = useState("");
  const recebidos = p.convites.filter((c) => (c.situacao === "recebido" || c.situacao === "aprovado") && c.dados);
  const abertos = p.convites.filter((c) => c.situacao === "aberto");
  if (!recebidos.length && !abertos.length) return null;

  async function pedir(caminho: string, corpo: unknown, feito: (r: { fornecedorId?: string }) => void) {
    setOcupado(true);
    setErro("");
    try {
      feito(
        await chamarApi<{ fornecedorId?: string }>("/convites/" + caminho, {
          metodo: "POST",
          ...(corpo === undefined ? {} : { corpo }),
        }),
      );
    } catch (e) {
      setErro(e instanceof Error ? e.message : "Não foi possível concluir.");
    } finally {
      setOcupado(false);
    }
  }
  const aprovou = (r: { fornecedorId?: string }) => p.aoAprovar(r.fornecedorId ?? "");
  return (
    <Secao titulo={"Cadastros recebidos pelo link" + (recebidos.length ? " (" + recebidos.length + ")" : "")}>
      {erro ? (
        <p className="aviso aviso-erro" role="alert">
          {erro}
        </p>
      ) : null}
      {recebidos.length ? (
        <ul className="lista" aria-label="Cadastros recebidos">
          {recebidos.map((c) => {
            const v = c.dados!;
            const e = v.endereco;
            const linhas = [
              c.ocultos
                ? "Dados pessoais ocultos para você."
                : [(v.tipoPessoa === "fisica" ? "CPF " : "CNPJ ") + v.documento, v.razaoSocial]
                    .filter(Boolean)
                    .join(" · "),
              [
                v.categorias.map((x) => (x === "produto" ? "Produto" : "Serviço")).join(" e "),
                v.contatoNome,
                v.whatsapp,
                v.email,
              ]
                .filter(Boolean)
                .join(" · "),
              [
                [e.logradouro, e.numero, e.complemento].filter(Boolean).join(", "),
                e.bairro,
                e.cidade && e.cidade + (e.uf ? "/" + e.uf : ""),
                e.cep,
              ]
                .filter(Boolean)
                .join(" · "),
              "Recebido em " +
                quando(c.recebidoEm) +
                "." +
                (c.situacao === "aprovado" ? " Aprovado: falta concluir o cadastro." : ""),
            ].filter(Boolean);
            return (
              <li key={c.id} className="item item-coluna">
                <div className="item-principal">
                  <strong>{v.nome}</strong>
                  {linhas.map((l) => (
                    <small key={l}>{l}</small>
                  ))}
                </div>
                {c.jaExiste ? (
                  <span className="etiqueta etiqueta-alerta">
                    Já existe fornecedor com este documento: {c.jaExiste}
                  </span>
                ) : null}
                {p.podeEditar ? (
                  <div className="item-acoes">
                    {c.situacao === "aprovado" ? (
                      <button
                        type="button"
                        className="botao botao-cheio"
                        disabled={ocupado}
                        aria-label={"Concluir o cadastro de " + v.nome}
                        onClick={() => void pedir(c.id + "/concluir", undefined, aprovou)}
                      >
                        Concluir cadastro
                      </button>
                    ) : (
                      <>
                        <button
                          type="button"
                          className="botao"
                          aria-label={"Recusar o cadastro de " + v.nome}
                          onClick={() => setRecusar(c)}
                        >
                          Recusar
                        </button>
                        <button
                          type="button"
                          className="botao botao-cheio"
                          disabled={ocupado}
                          aria-label={"Aprovar e revisar o cadastro de " + v.nome}
                          onClick={() => void pedir(c.id + "/decidir", { aprovar: true }, aprovou)}
                        >
                          Aprovar e revisar
                        </button>
                      </>
                    )}
                  </div>
                ) : null}
              </li>
            );
          })}
        </ul>
      ) : null}
      {abertos.length ? (
        <>
          <p className="texto-suave">
            {abertos.length +
              (abertos.length === 1
                ? " link enviado aguardando o fornecedor:"
                : " links enviados aguardando o fornecedor:")}
          </p>
          <ul className="lista" aria-label="Links aguardando">
            {abertos.map((c) => (
              <li key={c.id} className="item">
                <small className="item-principal">
                  Por {nomeDoCanal(c.canal)}, em {quando(c.criadoEm)} · vale até {quando(c.expiraEm)}
                </small>
                {p.podeEditar ? (
                  <button
                    type="button"
                    className="botao"
                    disabled={ocupado}
                    onClick={() =>
                      void pedir(c.id + "/cancelar", undefined, () => p.aoMudar("Link cancelado: ele não abre mais."))
                    }
                  >
                    Cancelar link
                  </button>
                ) : null}
              </li>
            ))}
          </ul>
        </>
      ) : null}
      {recusar ? (
        <Janela
          titulo="Recusar cadastro"
          aberta
          aoFechar={() => setRecusar(null)}
          rodape={
            <>
              <button type="button" className="botao" onClick={() => setRecusar(null)}>
                Voltar
              </button>
              <button
                type="button"
                className="botao botao-perigo"
                disabled={ocupado}
                onClick={() =>
                  void pedir(recusar.id + "/decidir", { aprovar: false }, () => {
                    setRecusar(null);
                    p.aoMudar("Cadastro recusado. Os dados enviados foram apagados.");
                  })
                }
              >
                Recusar
              </button>
            </>
          }
        >
          <p>Recusar o cadastro de {recusar.dados?.nome}? Os dados enviados serão apagados.</p>
        </Janela>
      ) : null}
    </Secao>
  );
}
