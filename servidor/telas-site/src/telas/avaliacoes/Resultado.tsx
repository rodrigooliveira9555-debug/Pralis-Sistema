import { Fragment, useState } from "react";
import { Botao } from "../../componentes/Basicos.tsx";
import { Aviso, Erro } from "../../componentes/Mensagens.tsx";
import { Janela } from "../../componentes/Janela.tsx";
import { dataBR } from "../../site/formato.ts";
import type { Navegacao } from "./controle.ts";
import { tituloDaModalidade } from "./Criterios.tsx";
import { salvarAvaliacao } from "./dados.ts";
import { Botoes } from "./Pecas.tsx";
import {
  CATEGORIA_DA_OCORRENCIA,
  contar,
  textoDoPct,
  TITULO_DO_VINCULO,
  type Contexto,
  type Resposta,
} from "./regras.ts";
import { descrever, nomeDaPessoa, ocorrenciasDaCategoria } from "./site.ts";

const PREMIACAO = { individual: "Individual", equipe: "em Equipe" };

/** O aproveitamento e o que melhorar: na hora de avaliar e no detalhe de uma avaliação salva. */
export function Retorno({
  mode,
  personId,
  respostas,
}: {
  mode: Contexto["mode"];
  personId: string | undefined;
  respostas: Resposta[];
}) {
  const [verOcorrencias, setVerOcorrencias] = useState(false);
  const s = contar(respostas);
  const ruins = respostas.filter((r) => r.state === "bad");
  const categorias = [...new Set(respostas.flatMap((r) => CATEGORIA_DA_OCORRENCIA[r.group] ?? []))];
  return (
    <section className="profiles-section avaliacoes-result">
      <h3>{`Resultado da avaliação: ${textoDoPct(s.pct)} de aproveitamento.`}</h3>
      <p className="avaliacoes-good">{`Pontos positivos: ${s.ok} critério(s) atendido(s).`}</p>
      <p>
        {"Pontos a melhorar: " +
          (ruins.length
            ? ruins.length + " critério(s) não conforme(s)."
            : "nenhum critério marcado como não conforme.")}
      </p>
      {ruins.length ? (
        <ul className="avaliacoes-list">
          {ruins.map((r) => (
            <li key={r.key}>{r.label + (r.reason ? " — " + r.reason : "") + (r.note ? ": " + r.note : "")}</li>
          ))}
        </ul>
      ) : null}
      <p className="profiles-note">
        {`Avaliados: ${s.applicable} · Não se aplica: ${s.na} (fora do cálculo)` +
          (s.pending ? ` · Sem avaliação: ${s.pending} (também fora do cálculo, nunca contam como conformes)` : "") +
          "."}
      </p>
      {personId && categorias.length ? (
        <Botao secundario onClick={() => setVerOcorrencias(true)}>
          Ver ocorrências relacionadas
        </Botao>
      ) : null}
      <p className="profiles-note">
        {`Preparada para a premiação ${PREMIACAO[mode]} da Ficha de Cargos. Nesta etapa nenhuma premiação é calculada nem concedida.`}
      </p>
      {personId && verOcorrencias ? (
        <OcorrenciasRelacionadas
          pessoaId={personId}
          categorias={categorias}
          aoFechar={() => setVerOcorrencias(false)}
        />
      ) : null}
    </section>
  );
}

function OcorrenciasRelacionadas(p: { pessoaId: string; categorias: string[]; aoFechar: () => void }) {
  return (
    <Janela titulo={"Ocorrências relacionadas — " + (nomeDaPessoa(p.pessoaId) || "")} aoFechar={p.aoFechar}>
      <p className="profiles-note">
        Consulta apenas. Uma avaliação não gera advertência: qualquer medida é decisão do DP, pela análise de
        ocorrências.
      </p>
      {p.categorias.map((nome) => {
        const lista = ocorrenciasDaCategoria(p.pessoaId, nome);
        return (
          <Fragment key={nome}>
            <h4>{`${TITULO_DO_VINCULO[nome] || nome} ⇄ Ocorrências → ${nome}`}</h4>
            {lista.length ? (
              <ul className="avaliacoes-list">
                {lista.map((r) => (
                  <li key={r.id}>{[dataBR(r.date), r.type, r.assunto, r.status].join(" · ")}</li>
                ))}
              </ul>
            ) : (
              <p className="profiles-note">Nenhuma ocorrência nesta categoria.</p>
            )}
          </Fragment>
        );
      })}
    </Janela>
  );
}

export function Resultado(p: { nav: Navegacao; contexto: Contexto; respostas: Resposta[] }) {
  const { nav, contexto, respostas } = p;
  const [salva, setSalva] = useState(false);
  const [mensagem, setMensagem] = useState({ erro: "", aviso: "" });
  const salvar = () => {
    if (salva) return setMensagem({ erro: "", aviso: "Esta avaliação já foi salva." });
    if (!salvarAvaliacao(contexto, respostas))
      return setMensagem({ erro: "Não foi possível salvar neste navegador.", aviso: "" });
    setSalva(true);
    setMensagem({
      erro: "",
      aviso: 'Avaliação salva. Ela aparece em "Avaliações salvas" e no colaborador/setor avaliado.',
    });
  };
  return (
    <>
      <h3 className="uniforms-heading">{tituloDaModalidade(contexto) + " · " + descrever(contexto)}</h3>
      <Retorno mode={contexto.mode} personId={contexto.personId} respostas={respostas} />
      <Erro texto={mensagem.erro} />
      <Aviso texto={mensagem.aviso} />
      <Botoes>
        <Botao secundario onClick={nav.voltar}>
          Voltar
        </Botao>
        <Botao secundario onClick={() => nav.recomecar({ tela: contexto.mode })}>
          Alterar seleção
        </Botao>
        <Botao onClick={salvar}>Salvar avaliação demonstrativa</Botao>
        <Botao secundario onClick={() => nav.recomecar({ tela: "inicio" })}>
          Nova avaliação
        </Botao>
        <Botao secundario onClick={() => nav.ir({ tela: "salvas" })}>
          Avaliações salvas
        </Botao>
      </Botoes>
    </>
  );
}
