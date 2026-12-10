import { useState } from "react";
import type { Pessoa } from "../../site/globais.ts";
import { dataBR, hoje } from "../../site/formato.ts";
import { BotaoIcone, Selo } from "../../componentes/Basicos.tsx";
import { Tabela } from "../../componentes/Campos.tsx";
import { Barra, Mostrar } from "../pessoas/Pecas.tsx";
import { feitos, filtrarChecklist, plural, type FiltroChecklist } from "../pessoas/regras.ts";
import { aberto, type Linha, type ItemTela, type Resumo } from "./regras.ts";

// A ficha (os itens de uma pessoa) e a lista "em aberto" do checklist. Desde 10/12/2026 (pedido do Marco: "mais ricas, fáceis de
// usar") a ficha põe as pendências em destaque — primeiro, num bloco próprio, o vencido e o sem responsável no alto — e depois os
// feitos; a lista mostra o progresso em barra e tem o "Mostrar" (todos, com prazo vencido, sem responsável).

const COLUNAS = ["Item", "Situação", "Responsável", "Prazo", "Observação", "Ações"];

/** Pendência mais urgente primeiro: prazo vencido, depois sem responsável, depois a ordem do processo. */
const peso = (l: Linha, dia: string) => (l.m?.prazo && l.m.prazo < dia ? 0 : !l.m?.responsavelId ? 1 : 2);

const Grupo = ({ texto }: { texto: string }) => (
  <tr className="dp-grupo">
    <th scope="rowgroup" colSpan={COLUNAS.length}>
      {texto}
    </th>
  </tr>
);

export function Ficha({
  pessoa,
  resumo,
  nomeDe,
  podeEditar,
  editar,
}: {
  pessoa: Pessoa;
  resumo: Resumo;
  nomeDe: (id: string) => string;
  podeEditar: boolean;
  editar: (def: ItemTela) => void;
}) {
  const dia = hoje();
  const pendentes = resumo.abertos
    .map((l, i) => ({ l, i }))
    .sort((a, b) => peso(a.l, dia) - peso(b.l, dia) || a.i - b.i)
    .map((x) => x.l);
  const prontos = resumo.linhas.filter((l) => !aberto(l));
  const linha = (l: Linha) => {
    const ab = aberto(l);
    const vencido = ab && !!l.m?.prazo && l.m.prazo < dia;
    return (
      <tr key={l.def.id} className={vencido ? "is-attention" : undefined}>
        <td>{l.def.nome}</td>
        <td>
          <Selo estado={l.estado}>{l.texto}</Selo>
        </td>
        <td>
          {l.m?.responsavelId ? (
            nomeDe(l.m.responsavelId)
          ) : ab ? (
            <Selo estado="atencao">Sem responsável</Selo>
          ) : (
            "—"
          )}
        </td>
        <td>
          {l.m?.prazo ? dataBR(l.m.prazo) : "—"}
          {vencido ? <small className="compras-alerta-texto"> · vencido</small> : null}
        </td>
        <td>{l.m?.observacao || "—"}</td>
        <td className="uniforms-row-actions">
          {podeEditar ? (
            <BotaoIcone rotulo={"Editar " + l.def.nome} icone="editar" destaque onClick={() => editar(l.def)} />
          ) : null}
          {l.def.abrir ? (
            <BotaoIcone rotulo={"Abrir a tela de " + l.def.nome} icone="ver" onClick={() => l.def.abrir!(pessoa)} />
          ) : null}
        </td>
      </tr>
    );
  };
  return (
    <Tabela cabecalho={COLUNAS}>
      {pendentes.length ? <Grupo texto={"Pendências · " + plural(pendentes.length, "item", "itens")} /> : null}
      {pendentes.map(linha)}
      {prontos.length ? (
        <Grupo texto={"Feitos ou não aplicáveis · " + plural(prontos.length, "item", "itens")} />
      ) : null}
      {prontos.map(linha)}
    </Tabela>
  );
}

const OPCOES: { valor: FiltroChecklist; texto: string }[] = [
  { valor: "todos", texto: "Todos" },
  { valor: "vencidos", texto: "Com prazo vencido" },
  { valor: "semDono", texto: "Com item sem responsável" },
];

export function ListaEmAberto({
  abertas,
  total,
  vazio,
  rotuloCompleto,
  rotuloProgresso,
  ver,
}: {
  abertas: { p: Pessoa; r: Resumo }[];
  total: number;
  vazio: string;
  rotuloCompleto: string;
  rotuloProgresso: string;
  ver: (p: Pessoa) => void;
}) {
  const [filtro, setFiltro] = useState<FiltroChecklist>("todos");
  if (!abertas.length) return <p className="profiles-empty">{vazio}</p>;
  const lista = filtrarChecklist(abertas, filtro);
  return (
    <>
      {abertas.length > 1 ? (
        <div className="dp-filtros">
          <Mostrar
            rotulo="Mostrar"
            valor={filtro}
            opcoes={OPCOES.map((o) => ({ ...o, total: filtrarChecklist(abertas, o.valor).length }))}
            aoMudar={setFiltro}
          />
        </div>
      ) : null}
      {lista.length ? (
        <Tabela cabecalho={["Pessoa", "Cargo", "Itens feitos", "Sem responsável", "Situação", "Ações"]}>
          {lista.map(({ p, r }) => (
            <tr key={p.id} className={r.vencidos.length ? "is-attention" : undefined}>
              <td>{p.name}</td>
              <td>{p.jobName || "—"}</td>
              <td>
                <Barra feitos={feitos(r)} total={total} rotulo={rotuloProgresso + " de " + p.name} />
              </td>
              <td>{r.semDono.length ? <Selo estado="atencao">{String(r.semDono.length)}</Selo> : "0"}</td>
              <td>
                {r.completo ? (
                  <Selo estado="feito">{rotuloCompleto}</Selo>
                ) : (
                  <Selo estado="pendente">{r.abertos.length + " em aberto"}</Selo>
                )}
                {r.vencidos.length ? (
                  <small className="compras-alerta-texto">{" · " + plural(r.vencidos.length, "vencido", "vencidos")}</small>
                ) : null}
              </td>
              <td className="uniforms-row-actions">
                <BotaoIcone rotulo={"Ver checklist de " + p.name} icone="ver" destaque onClick={() => ver(p)} />
              </td>
            </tr>
          ))}
        </Tabela>
      ) : (
        <div className="compras-vazio">
          <b>Ninguém com este filtro.</b>
          <p>
            <button className="btn secondary" type="button" onClick={() => setFiltro("todos")}>
              Mostrar todos
            </button>
          </p>
        </div>
      )}
    </>
  );
}
