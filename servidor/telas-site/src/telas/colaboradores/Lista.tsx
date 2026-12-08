import { site, type Pessoa } from "../../site/globais.ts";
import { dataBR } from "../../site/formato.ts";
import { useLoja } from "../../site/loja.ts";
import { BotaoIcone } from "../../componentes/Basicos.tsx";
import { Tabela } from "../../componentes/Campos.tsx";
import type { ControleColaboradores } from "./controle.ts";
import * as R from "./regras.ts";

// Aba "Colaboradores" (antes dist/collaborators.js, renderList): a busca pelo nome, a frase das contagens e a tabela. A busca não é
// controlada (o site a recolhe na lupa); nada aparece antes da primeira vez na aba.

export function Lista({ ctl }: { ctl: ControleColaboradores }) {
  const e = useLoja(ctl.loja);
  const { P } = ctl;
  const l = e.listou ? R.lista(P, P.get().people, e.busca) : null;
  return (
    <>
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
      <div className="uniforms-table-wrap">
        {!l ? null : l.linhas.length ? (
          <Tabela
            cabecalho={["Nome completo", "CPF", "Cargo", "Setor", "Admissão", "Status", "Etapa concluída", "Ações"]}
          >
            {l.linhas.map((p) => (
              <LinhaDaLista key={p.id} ctl={ctl} p={p} />
            ))}
          </Tabela>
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
