import { useState, type ReactNode } from "react";
import type { PontoDiaResposta, PontoMesResposta } from "@cicluz/shared/dp/ponto-respostas.ts";
import { hoje as hojeLocal } from "../../site/formato.ts";
import type { ControlePonto } from "./controle.ts";
import { Cabecalho, LinhasDoDia } from "./Linhas.tsx";
import * as R from "./regras.ts";
import { FiltrosDoDia, ResumoDia } from "./ResumoDia.tsx";
import * as S from "./resumo.ts";

// Visões Diária e Mensal do ponto. Mesmo HTML das peças de dist/compras/ui.js (secao, pontaDaLista, vazio) e da tabela antiga.

/** Seção com o título e a contagem na ponta (secao + pontaDaLista). */
export function Secao({
  titulo,
  conta,
  descricao,
  children,
}: {
  titulo: string;
  conta?: number;
  descricao?: string;
  children: ReactNode;
}) {
  return (
    <section className="compras-secao">
      <div className="compras-secao-cab">
        <h3>{titulo}</h3>
        {conta === undefined ? null : (
          <span className="compras-secao-ponta">
            <span className="compras-contagem" role="img" aria-label={descricao} title={descricao}>
              {String(conta)}
            </span>
          </span>
        )}
      </div>
      {children}
    </section>
  );
}
export const Vazio = ({ titulo, texto }: { titulo: string; texto?: string }) => (
  <div className="compras-vazio">
    <b>{titulo}</b>
    {texto ? <p>{texto}</p> : null}
  </div>
);
const Quadro = ({ rotulo, classe, children }: { rotulo: string; classe: string; children: ReactNode }) => (
  <div className="matriz-uniformes folha-quadro">
    <div className="shell-table-scroll" tabIndex={0} role="region" aria-label={rotulo + "; deslize para os lados"}>
      <table className={"folha-tabela ponto-tabela ponto-conferencia " + classe}>{children}</table>
    </div>
  </div>
);
const quantas = (n: number, um: string, varios: string) => n + " " + (n === 1 ? um : varios);

export function Diaria({ ctl, d }: { ctl: ControlePonto; d: PontoDiaResposta }) {
  const pend = R.pendencias(d.pessoas);
  const podeAjustar = d.podeAjustar && d.data <= d.hoje;
  // Filtro e busca da lista (10/12/2026): só escondem linhas; o resumo e as pendências contam sempre todo mundo.
  const [filtro, setFiltro] = useState<S.Filtro>("todos");
  const [busca, setBusca] = useState("");
  const resumo = S.resumoDoDia(d.pessoas);
  const lista = S.filtrar(d.pessoas, filtro, busca);
  const filtrando = filtro !== "todos" || Boolean(busca.trim());
  return (
    <>
      <p className="profiles-note" role="note">
        {R.textoOrigens(d.origens)}
      </p>
      {d.pessoas.length ? <ResumoDia r={resumo} titulo={"Resumo de " + R.rotuloDia(d.data)} /> : null}
      <Secao
        titulo={"Ponto de " + R.rotuloDia(d.data)}
        conta={d.pessoas.length}
        descricao={quantas(d.pessoas.length, "colaborador", "colaboradores")}
      >
        {d.pessoas.length ? (
          <FiltrosDoDia
            filtro={filtro}
            mudar={setFiltro}
            busca={busca}
            buscar={setBusca}
            contagem={{
              pendentes: resumo.pendentes,
              atrasos: resumo.atrasos,
              sem_marcacao: resumo.semMarcacao,
              presentes: resumo.presentes,
            }}
          />
        ) : null}
        <p className="profiles-note" role="status">
          {filtrando && d.pessoas.length
            ? "Mostrando " + quantas(lista.length, "colaborador", "colaboradores") + " de " + d.pessoas.length + "."
            : ""}
        </p>
        {d.pessoas.length && !lista.length ? (
          <Vazio titulo="Ninguém com este filtro." texto="Escolha Todos ou apague a busca para ver a lista inteira." />
        ) : d.pessoas.length ? (
          <Quadro rotulo={"Ponto de " + R.rotuloDia(d.data)} classe="ponto-dia">
            <Cabecalho primeira="Colaborador" />
            {lista.map((p) => (
              <tbody key={p.colaboradorId}>
                <LinhasDoDia
                  p={p}
                  titulo={p.nome}
                  detalhe={[p.posto ?? "Sem posto", p.horario].filter(Boolean).join(" · ")}
                  coberto={p.dia.situacao !== "aguardando"}
                  ajustar={
                    podeAjustar ? () => ctl.mudar({ janela: { tipo: "ajuste", pessoa: p, data: d.data } }) : undefined
                  }
                />
              </tbody>
            ))}
          </Quadro>
        ) : (
          <Vazio
            titulo="Nenhum colaborador ativo."
            texto="Cadastre os colaboradores em Gestão de Pessoas › Colaboradores."
          />
        )}
      </Secao>
      <Secao titulo="Pendências do dia" conta={pend.length} descricao={quantas(pend.length, "pendência", "pendências")}>
        {pend.length ? (
          <ul className="compras-lista ponto-pendencias">
            {pend.map((p) => (
              <li key={p.colaboradorId} className="compras-linha">
                <b>{p.nome}</b> — {R.textoSituacao(p)}
                {p.dia.motivo ? ": " + p.dia.motivo : ""}
              </li>
            ))}
          </ul>
        ) : (
          <Vazio titulo="Nenhuma pendência neste dia." />
        )}
        <p className="profiles-note">
          O prazo para justificar uma pendência ainda não foi definido; por enquanto a lista só mostra o que falta.
        </p>
      </Secao>
      {d.semCadastro.length ? (
        <Secao
          titulo="Batidas sem colaborador cadastrado"
          conta={d.semCadastro.length}
          descricao={quantas(d.semCadastro.length, "CPF", "CPFs")}
        >
          <ul className="compras-lista">
            {d.semCadastro.map((s) => (
              <li key={s.cpfMascarado + s.horas.join()} className="compras-linha">
                <b>CPF {s.cpfMascarado}</b> — {s.horas.join(" · ")} ({R.ROTULO_ORIGEM[s.origem]})
              </li>
            ))}
          </ul>
          <p className="profiles-note">O CPF do relógio não bate com nenhum colaborador. Confira o CPF no cadastro.</p>
        </Secao>
      ) : null}
    </>
  );
}

export function Mensal({ ctl, m }: { ctl: ControlePonto; m: PontoMesResposta }) {
  const pend = m.dias.filter((x) => x.dia.pendente).length;
  const hoje = ctl.loja.ler().diaDados?.hoje ?? hojeLocal();
  return (
    <Secao
      titulo={"Ponto — " + m.nome + " · " + R.rotuloMes(m.mes)}
      conta={pend}
      descricao={quantas(pend, "pendência", "pendências")}
    >
      <Quadro rotulo={"Ponto de " + m.nome} classe="ponto-dias">
        <Cabecalho primeira="Dia" />
        {m.dias.map((x) => (
          <tbody key={x.data}>
            <LinhasDoDia
              p={x}
              titulo={x.data.slice(8) + "/" + x.data.slice(5, 7)}
              detalhe={R.SEMANA_CURTA[R.diaSemana(x.data)]!}
              coberto={x.dia.situacao !== "aguardando"}
              ajustar={
                m.podeAjustar && x.data <= hoje
                  ? () => ctl.mudar({ janela: { tipo: "ajuste", pessoa: x, data: x.data } })
                  : undefined
              }
            />
          </tbody>
        ))}
      </Quadro>
    </Secao>
  );
}
