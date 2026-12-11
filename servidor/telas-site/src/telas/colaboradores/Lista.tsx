import { useState } from "react";
import { site, type CicluzPeople, type Pessoa } from "../../site/globais.ts";
import { dataBR } from "../../site/formato.ts";
import { useLoja } from "../../site/loja.ts";
import { BotaoIcone } from "../../componentes/Basicos.tsx";
import { Tabela } from "../../componentes/Campos.tsx";
import { SecaoLista } from "../../componentes/SecaoLista.tsx";
import { LinhaLista, Numero } from "../../componentes/LinhaLista.tsx";
import { Mostrar } from "../pessoas/Pecas.tsx";
import { algunsNomes, plural } from "../pessoas/regras.ts";
import type { ControleColaboradores } from "./controle.ts";
import * as R from "./regras.ts";

// Aba "Colaboradores" (antes dist/collaborators.js, renderList): a busca pelo nome, a frase das contagens e a tabela. A busca não é
// controlada (o site a recolhe na lupa); nada aparece antes da primeira vez na aba. Desde 10/12/2026 (pedido do Marco) abre com o
// resumo em números e tem o "Mostrar" pela situação.

type Filtro = "todos" | "ATIVO" | "ativar" | "desligando" | "INATIVO";
const FILTROS: { valor: Filtro; texto: string }[] = [
  { valor: "todos", texto: "Todos" },
  { valor: "ATIVO", texto: "Ativos" },
  { valor: "ativar", texto: "Aguardando ativação" },
  { valor: "desligando", texto: "Em desligamento" },
  { valor: "INATIVO", texto: "Inativos" },
];
const passa = (P: CicluzPeople, p: Pessoa, f: Filtro) =>
  f === "todos" || (f === "ativar" ? p.status === "CANDIDATO" : f === "desligando" ? P.inDismissal(p) : p.status === f);

export function Lista({ ctl }: { ctl: ControleColaboradores }) {
  const e = useLoja(ctl.loja);
  const { P } = ctl;
  const [filtro, setFiltro] = useState<Filtro>("todos");
  const l = e.listou ? R.lista(P, P.get().people, e.busca) : null;
  const linhas = l ? l.linhas.filter((p) => passa(P, p, filtro)) : [];
  return (
    <>
      {e.listou ? <Resumo P={P} /> : null}
      <h3 className="uniforms-heading">Colaboradores</h3>
      <label className="uniforms-simple-search">
        Buscar por nome
        <input
          type="search"
          placeholder="Nome do colaborador…"
          aria-label="Buscar colaborador por nome"
          onInput={(ev) => ctl.buscar(ev.currentTarget.value)}
        />
      </label>
      <p className="profiles-note" role="status">
        {l?.frase}
      </p>
      {l && l.linhas.length > 1 ? (
        <div className="dp-filtros">
          <Mostrar
            rotulo="Mostrar"
            valor={filtro}
            opcoes={FILTROS.map((o) => ({ ...o, total: l.linhas.filter((p) => passa(P, p, o.valor)).length }))}
            aoMudar={setFiltro}
          />
        </div>
      ) : null}
      <div className="uniforms-table-wrap">
        {!l ? null : linhas.length ? (
          <Tabela
            cabecalho={["Nome completo", "CPF", "Cargo", "Setor", "Admissão", "Status", "Etapa concluída", "Ações"]}
          >
            {linhas.map((p) => (
              <LinhaDaLista key={p.id} ctl={ctl} p={p} />
            ))}
          </Tabela>
        ) : l.linhas.length ? (
          <div className="compras-vazio">
            <b>Ninguém com este filtro.</b>
            <p>
              <button className="btn secondary" type="button" onClick={() => setFiltro("todos")}>
                Mostrar todos
              </button>
            </p>
          </div>
        ) : (
          <p className="profiles-empty">{l.vazio}</p>
        )}
      </div>
    </>
  );
}

function LinhaDaLista({ ctl, p }: { ctl: ControleColaboradores; p: Pessoa }) {
  const { P } = ctl;
  const [texto, cor] = R.situacao(p);
  const desligando = P.inDismissal(p);
  return (
    <tr className={p.status === "INATIVO" ? "is-cancelled" : undefined}>
      <td>
        <button className="profiles-job-link" type="button" onClick={() => ctl.abrirFicha(p.id)}>
          {p.name}
        </button>
      </td>
      <td>{P.maskCpf(p.cpf)}</td>
      <td>{p.jobName || "—"}</td>
      <td>{p.sector || "—"}</td>
      <td>{dataBR(p.admissionDate)}</td>
      <td>
        <span className={"pill " + cor}>{texto}</span>
        {p.demo ? <small className="people-demo"> demonstrativo</small> : null}
        {desligando ? " " : null}
        {desligando ? <span className="pill p-yellow">Desligamento em andamento</span> : null}
      </td>
      <td>{R.ultimaEtapaFeita(P, p)}</td>
      <td className="uniforms-row-actions">
        <BotaoIcone rotulo="Visualizar Colaborador" icone="ver" onClick={() => ctl.abrirFicha(p.id)} />
        {R.podeAtivar(P, p) ? (
          <BotaoIcone rotulo="Ativar Colaborador" icone="ok" destaque onClick={() => ctl.pedirAtivacao(p)} />
        ) : null}
        {p.status === "ATIVO" ? (
          <BotaoIcone
            rotulo={(desligando ? "Abrir desligamento de " : "Desligar ") + p.name}
            icone="power"
            onClick={() => site().showDismissal?.({ personId: p.id })}
          />
        ) : null}
        {p.status === "INATIVO" ? (
          <BotaoIcone rotulo="Reativar colaborador" icone="power" destaque onClick={() => ctl.pedirInativo(p, false)} />
        ) : null}
      </td>
    </tr>
  );
}

/** Resumo em números de todo o cadastro (a busca não muda o resumo). */
function Resumo({ P }: { P: CicluzPeople }) {
  const todos = P.get().people.filter((p) => !p.demo);
  const de = (f: (p: Pessoa) => boolean) => todos.filter(f);
  const ativos = de((p) => p.status === "ATIVO");
  const ativar = de((p) => R.podeAtivar(P, p));
  const admissao = de((p) => p.status === "CANDIDATO" && !R.podeAtivar(P, p));
  const desligando = de((p) => P.inDismissal(p));
  const inativos = de((p) => p.status === "INATIVO");
  const nomes = (l: Pessoa[]) => algunsNomes(l.map((p) => p.name));
  return (
    <SecaoLista titulo="Resumo">
      <LinhaLista
        icone="pessoas"
        titulo="Ativos"
        texto={
          desligando.length
            ? plural(desligando.length, "em desligamento", "em desligamento") + ": " + nomes(desligando) + "."
            : "Nenhum em desligamento."
        }
        direita={<Numero valor={ativos.length} />}
      />
      <LinhaLista
        icone="ok"
        titulo="Aguardando ativação"
        texto={
          ativar.length
            ? nomes(ativar) + ": todas as etapas feitas. Use “Ativar Colaborador” na linha."
            : "Ninguém pronto para ativar."
        }
        direita={<Numero valor={ativar.length} alerta={ativar.length > 0} />}
      />
      <LinhaLista
        icone="lista"
        titulo="Em admissão"
        texto={
          admissao.length
            ? "Candidatos nas etapas da admissão: ficam na aba Acompanhamento da admissão."
            : "Nenhum candidato em andamento."
        }
        direita={<Numero valor={admissao.length} />}
      />
      <LinhaLista
        icone="saida"
        titulo="Inativos"
        texto="Desligados ou marcados como inativos; o histórico fica."
        direita={<Numero valor={inativos.length} />}
      />
    </SecaoLista>
  );
}
