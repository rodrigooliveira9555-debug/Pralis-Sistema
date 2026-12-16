import { useState } from "react";
import type { Pessoa } from "../../site/globais.ts";
import { dataBR, hoje } from "../../site/formato.ts";
import { Selo } from "../../componentes/Basicos.tsx";
import { LinhaLista, type IconeLinha } from "../../componentes/LinhaLista.tsx";
import { SecaoLista } from "../../componentes/SecaoLista.tsx";
import { Barra, Mostrar } from "../pessoas/Pecas.tsx";
import { feitos, filtrarChecklist, plural, type FiltroChecklist } from "../pessoas/regras.ts";
import { aberto, type Linha, type ItemTela, type Resumo } from "./regras.ts";

// Os itens de uma pessoa e a lista "em aberto" do checklist (Admissão e Desligamento). Desde 16/12/2026 (Marco: "muita informação",
// o molde dos Exames e das Ocorrências) cada item e cada pessoa é uma linha: tocar no item abre a janela dele (responsável, prazo,
// observação e o atalho para a tela de origem); tocar na pessoa abre o checklist dela na aba "Por pessoa". Antes: duas tabelas de seis
// colunas com os botões de ícone em cada linha. As pendências continuam primeiro (o vencido e o sem responsável no alto).

/** Pendência mais urgente primeiro: prazo vencido, depois sem responsável, depois a ordem do processo. */
const peso = (l: Linha, dia: string) => (l.m?.prazo && l.m.prazo < dia ? 0 : !l.m?.responsavelId ? 1 : 2);

/** O ícone de cada item (os mesmos da Pasta do colaborador). */
const ICONE: Record<string, IconeLinha> = {
  cadastro: "ficha",
  exame: "exame",
  periodo: "calendario",
  completo: "ficha",
  documentos: "documento",
  contrato: "contrato",
  uniforme: "camisa",
  capacitacao: "livro",
  ativacao: "ok",
  devolucao: "chave",
  patrimonio: "caixa",
  lancamentos: "lista",
  rescisao: "termo",
  conclusao: "saida",
};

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
    const dono = l.m?.responsavelId ? nomeDe(l.m.responsavelId) : "";
    const texto = (
      <>
        {dono ? "Responsável: " + dono : ab ? <span className="compras-alerta-texto">Sem responsável</span> : null}
        {l.m?.prazo ? (dono || ab ? " · " : "") + "Prazo " + dataBR(l.m.prazo) : null}
        {vencido ? <span className="compras-alerta-texto"> · vencido</span> : null}
        {l.m?.observacao ? " · " + l.m.observacao : null}
      </>
    );
    const abrir = l.def.abrir;
    const acao = podeEditar ? () => editar(l.def) : abrir ? () => abrir(pessoa) : undefined;
    return (
      <LinhaLista
        key={l.def.id}
        icone={ICONE[l.def.id] ?? "lista"}
        titulo={l.def.nome}
        texto={dono || ab || l.m?.prazo || l.m?.observacao ? texto : undefined}
        direita={<Selo estado={l.estado}>{l.texto}</Selo>}
        {...(acao
          ? {
              aoClicar: acao,
              rotulo: (podeEditar ? "Editar " : "Abrir a tela de ") + l.def.nome,
            }
          : {})}
      />
    );
  };
  return (
    <div className="dp-painel dp-checklist">
      {pendentes.length ? (
        <SecaoLista titulo="Pendências" contagem={{ total: pendentes.length, um: "item", varios: "itens" }}>
          {pendentes.map(linha)}
        </SecaoLista>
      ) : null}
      {prontos.length ? (
        <SecaoLista titulo="Feitos ou não aplicáveis" contagem={{ total: prontos.length, um: "item", varios: "itens" }}>
          {prontos.map(linha)}
        </SecaoLista>
      ) : null}
    </div>
  );
}

const OPCOES: { valor: FiltroChecklist; texto: string }[] = [
  { valor: "todos", texto: "Todos" },
  { valor: "vencidos", texto: "Com prazo vencido" },
  { valor: "semDono", texto: "Com item sem responsável" },
];

export function ListaEmAberto({
  titulo,
  abertas,
  total,
  vazio,
  rotuloCompleto,
  rotuloProgresso,
  ver,
}: {
  titulo: string;
  abertas: { p: Pessoa; r: Resumo }[];
  total: number;
  vazio: string;
  rotuloCompleto: string;
  rotuloProgresso: string;
  ver: (p: Pessoa) => void;
}) {
  const [filtro, setFiltro] = useState<FiltroChecklist>("todos");
  const lista = filtrarChecklist(abertas, filtro);
  const ponta = abertas.length + (abertas.length === 1 ? " pessoa" : " pessoas");
  // A lista fica direto no quadro (sem o compras-corpo, que tem recuo): a faixa da esquerda é uma só, a da borda.
  return (
    <section className="compras-secao">
      <div className="compras-secao-cab">
        <h3>{titulo}</h3>
        <span className="compras-secao-ponta">
          <span className="compras-contagem" role="img" aria-label={ponta} title={ponta}>
            {String(abertas.length)}
          </span>
        </span>
      </div>
      {abertas.length > 1 ? (
        <div className="compras-corpo-filtros dp-filtros">
          <Mostrar
            rotulo="Mostrar"
            valor={filtro}
            opcoes={OPCOES.map((o) => ({ ...o, total: filtrarChecklist(abertas, o.valor).length }))}
            aoMudar={setFiltro}
          />
        </div>
      ) : null}
      {!abertas.length ? (
        <div className="compras-corpo">
          <p className="profiles-empty">{vazio}</p>
        </div>
      ) : lista.length ? (
        <div className="compras-lista dp-checklist-pessoas" role="group" aria-label={titulo}>
          {lista.map(({ p, r }) => (
            <LinhaLista
              key={p.id}
              icone="pessoa"
              titulo={p.name}
              texto={
                <>
                  {[p.jobName, r.completo ? rotuloCompleto : r.abertos.length + " em aberto"]
                    .filter(Boolean)
                    .join(" · ")}
                  {r.semDono.length ? (
                    <span className="compras-alerta-texto">{" · " + r.semDono.length + " sem responsável"}</span>
                  ) : null}
                  {r.vencidos.length ? (
                    <span className="compras-alerta-texto">
                      {" · " + plural(r.vencidos.length, "vencido", "vencidos")}
                    </span>
                  ) : null}
                </>
              }
              direita={<Barra feitos={feitos(r)} total={total} rotulo={rotuloProgresso + " de " + p.name} />}
              aoClicar={() => ver(p)}
              rotulo={"Ver checklist de " + p.name}
            />
          ))}
        </div>
      ) : (
        <div className="compras-corpo">
          <div className="compras-vazio">
            <b>Ninguém com este filtro.</b>
            <p>
              <button className="btn secondary" type="button" onClick={() => setFiltro("todos")}>
                Mostrar todos
              </button>
            </p>
          </div>
        </div>
      )}
    </section>
  );
}
