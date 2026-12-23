import { useState } from "react";
import { Botao, BotaoIcone } from "../../componentes/Basicos.tsx";
import { Tabela } from "../../componentes/Campos.tsx";
import { dataBR } from "../../site/formato.ts";
import { site } from "../../site/globais.ts";
import type { Navegacao } from "./controle.ts";
import { tituloDaModalidade } from "./Criterios.tsx";
import { ler, porId, salvas, type Avaliacao, type DaEmpresa } from "./dados.ts";
import { Botoes, CampoEscolha } from "./Pecas.tsx";
import { EQUIPE, textoDaVariacao, textoDoPct } from "./regras.ts";
import { Retorno } from "./Resultado.tsx";
import { descrever, setores, todasAsPessoas } from "./site.ts";

// As avaliações salvas, com os filtros, e o detalhe de uma delas.

const diaDe = (e: Avaliacao) => dataBR(e.createdAt.slice(0, 10));
const modalidade = (e: Avaliacao) =>
  e.mode === "individual"
    ? "Individual"
    : e.mode === "equipe"
      ? "Equipe · " + EQUIPE[e.category || "produto"]
      : "Geral";
const avaliado = (e: Avaliacao) =>
  e.mode === "geral" ? e.indicator + (e.company ? " · " + e.company : "") : descrever(e);

export function Salvas({ nav }: { nav: Navegacao }) {
  useState(ler); // relê o aparelho ao abrir: outra aba pode ter salvado
  const [pessoaId, setPessoaId] = useState("");
  const [setorId, setSetorId] = useState("");
  const lista = salvas(pessoaId, setorId);
  return (
    <>
      <h3 className="uniforms-heading">Avaliações salvas</h3>
      <p className="profiles-note">
        Avaliações demonstrativas guardadas neste navegador. Filtre por colaborador ou setor.
      </p>
      <div className="form-fields uniforms-form">
        <CampoEscolha
          nome="Colaborador"
          convite="Todos os colaboradores"
          opcoes={todasAsPessoas()}
          valor={pessoaId}
          aoMudar={setPessoaId}
        />
        <CampoEscolha nome="Setor" convite="Todos os setores" opcoes={setores()} valor={setorId} aoMudar={setSetorId} />
      </div>
      <div>
        {lista.length ? (
          <div className="uniforms-table-wrap">
            <Tabela cabecalho={["Data", "Modalidade", "Avaliado", "Resultado", ""]}>
              {lista.map((e) => (
                <tr key={e.id}>
                  <td>{diaDe(e)}</td>
                  <td>{modalidade(e)}</td>
                  <td>{avaliado(e)}</td>
                  <td>{e.mode === "geral" ? textoDaVariacao(e.diffPct) : textoDoPct(e.pct)}</td>
                  <td className="uniforms-row-actions">
                    <BotaoIcone
                      rotulo={"Ver avaliação de " + diaDe(e)}
                      icone="ver"
                      onClick={() => nav.ir({ tela: "detalhe", id: e.id })}
                    />
                  </td>
                </tr>
              ))}
            </Tabela>
          </div>
        ) : (
          <p className="profiles-note">Nenhuma avaliação salva para este filtro.</p>
        )}
      </div>
      <Botoes>
        <Botao secundario onClick={nav.voltar}>
          Voltar
        </Botao>
        <Botao onClick={() => nav.recomecar({ tela: "inicio" })}>Nova avaliação</Botao>
      </Botoes>
    </>
  );
}

export function Detalhe({ nav, id }: { nav: Navegacao; id: string }) {
  useState(ler);
  const e = porId(id);
  return (
    <>
      {!e ? (
        <p className="profiles-note">Avaliação não encontrada.</p>
      ) : (
        <>
          <h3 className="uniforms-heading">
            {(e.mode === "geral" ? "Avaliação Geral · " + e.indicator : tituloDaModalidade(e) + " · " + descrever(e)) +
              " · " +
              diaDe(e)}
          </h3>
          {e.mode === "geral" ? (
            <DetalheDaGeral e={e} />
          ) : (
            <Retorno mode={e.mode} personId={e.personId} respostas={e.answers} />
          )}
        </>
      )}
      <Botoes>
        <Botao secundario onClick={nav.voltar}>
          Voltar
        </Botao>
      </Botoes>
    </>
  );
}
function DetalheDaGeral({ e }: { e: DaEmpresa }) {
  const dinheiro = (c: number) => site().CicluzUniformUI!.money(c);
  return (
    <>
      <p>{`Empresa: ${e.company || "—"} · Período: ${dataBR(e.from)} a ${dataBR(e.to)}`}</p>
      <p>{`Referência: ${dinheiro(e.refCents)} · Realizado: ${dinheiro(e.realCents)}`}</p>
      <p className="avaliacoes-good">{"Variação: " + textoDoPct(e.diffPct)}</p>
    </>
  );
}
