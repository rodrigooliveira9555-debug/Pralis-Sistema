import { useState } from "react";
import { BotaoIcone } from "../../componentes/Basicos.tsx";
import { Tabela } from "../../componentes/Campos.tsx";
import { dataBR } from "../../site/formato.ts";
import { site, type Pessoa } from "../../site/globais.ts";
import { CATEGORIAS, COMPROVANTES, PESSOAIS } from "./categorias.ts";
import { recibos, TabelaDeRecibos, useLancamentos } from "./Comprovantes.tsx";
import { daCategoria, daPessoa, ler, useDocumentos } from "./dados.ts";
import { pessoaisRecebidos, TabelaDePessoais } from "./Pessoais.tsx";
import { Marca } from "./Pessoa.tsx";
import { ESTADO, estadoDaCategoria, resumoDaPessoa, temArquivo } from "./regras.ts";
import { verArquivos } from "./Visor.tsx";

/** Seção "Documentos" da Ficha do colaborador: a situação de cada documento, os pessoais e os comprovantes de uniforme. */
export function SecaoDaFicha({ p }: { p: Pessoa }) {
  useState(ler); // relê o aparelho ao abrir a ficha
  useDocumentos();
  useLancamentos();
  const s = resumoDaPessoa(daPessoa(p.id));
  return (
    <section className="profiles-section docs-file-section">
      <h3>Documentos</h3>
      <div className="people-file-top">
        <span className={"pill " + (s.completo ? "p-green" : s.review ? "p-yellow" : "p-red")}>
          {s.completo ? "Documentação completa" : "Pendente"}
        </span>
        <span className="profiles-note">
          {`${s.done} concluída(s) · ${s.abertos} pendente(s)` +
            (s.review ? ` (${s.review} a conferir)` : "") +
            ` · ${s.na} não aplicável(is) · ${s.total} categorias`}
        </span>
      </div>
      <div className="uniforms-table-wrap">
        <Tabela cabecalho={["Documento", "Status", "Recebimento", ""]}>
          {CATEGORIAS.map((cat) => {
            const k = daCategoria(p.id, cat.id);
            const estado = estadoDaCategoria(k);
            const comArquivo = k.records.filter(temArquivo);
            const ultimo = comArquivo
              .map((r) => r.receivedAt)
              .filter(Boolean)
              .sort()
              .pop();
            return (
              <tr key={cat.id}>
                <td>
                  <Marca estado={estado} /> {cat.name}
                </td>
                <td>
                  <span className={"pill " + ESTADO[estado].cor}>
                    {ESTADO[estado].texto + (comArquivo.length > 1 ? ` · ${comArquivo.length} registros` : "")}
                  </span>
                </td>
                <td>{ultimo ? dataBR(ultimo) : "—"}</td>
                <td className="uniforms-row-actions">
                  {comArquivo.length ? (
                    <BotaoIcone
                      rotulo={"Visualizar arquivos de " + cat.name}
                      icone="ver"
                      onClick={() =>
                        verArquivos(
                          cat.name + " — " + p.name,
                          comArquivo.flatMap((r) => r.files),
                          !!cat.sensitive,
                        )
                      }
                    />
                  ) : null}
                  <BotaoIcone
                    rotulo={"Abrir em Documentos Colaboradores: " + cat.name}
                    icone="documento"
                    onClick={() => site().CicluzDocuments?.show({ cat: cat.id, personId: p.id })}
                  />
                </td>
              </tr>
            );
          })}
        </Tabela>
      </div>
      <div className="docs-file-personal">
        <h4>{PESSOAIS.nome + " (Cadastro Completo)"}</h4>
        <TabelaDePessoais linhas={pessoaisRecebidos(p.id)} comPessoa={false} />
      </div>
      <div className="docs-file-receipts">
        <h4>{COMPROVANTES.nome}</h4>
        <TabelaDeRecibos linhas={recibos(p.id)} comPessoa={false} />
      </div>
    </section>
  );
}
