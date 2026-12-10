import type { Controle } from "./controle.ts";
import * as R from "./regras.ts";
import * as J from "./Janelas.tsx";
import { RiscosPgr } from "./RiscosPgr.tsx";
import { RotinaNaAgenda } from "./RotinaNaAgenda.tsx";
import { Sugestoes } from "./Sugestoes.tsx";
import type { Vinculo } from "./tipos.ts";

// O cargo na área: identificação, função, autonomia, as exigências de cada grupo e a ficha do cargo.

const Info = ({ linhas }: { linhas: [string, string][] }) => (
  <dl className="profiles-info">
    {linhas.map(([k, v], i) => [<dt key={"t" + i}>{k}</dt>, <dd key={"d" + i}>{v}</dd>])}
  </dl>
);

export function Perfil({ ctl, r }: { ctl: Controle; r: Vinculo }) {
  const dados = ctl.dados();
  const cargo = ctl.cargoDe(r);
  return (
    <div className="profiles-detail">
      <div className="profiles-controls">
        <button className="btn secondary" type="button" onClick={ctl.mostrarQuadro}>
          Voltar ao quadro
        </button>
        <button className="btn" type="button" onClick={() => J.vincularCargo(ctl, r)}>
          Editar identificação e função
        </button>
      </div>
      <Info
        linhas={[
          ["Cargo", cargo?.j.nome || r.jobName],
          ["CBO", cargo?.j.cbo || r.cbo || "Não informado no cadastro"],
          ["Principal função", r.mission || "Ainda não preenchida"],
          ["Autonomia", r.autonomy || "Ainda não preenchida"],
        ]}
      />
      {!cargo ? (
        <p className="profiles-note">
          O vínculo original foi preservado. Use Editar identificação e função para selecionar um cargo atual.
        </p>
      ) : null}
      {R.GRUPOS.map(([g, nome]) => {
        const exigidas = dados.requirements.filter(
          (q) => (q.areaId === r.areaId || r.required.includes(q.id)) && q.group === g && r.required.includes(q.id),
        );
        return (
          <section key={g} className="profiles-section">
            <h3>{nome}</h3>
            {exigidas.map((q) => (
              <p key={q.id} className="profiles-delivery">
                {q.text}
              </p>
            ))}
            {!exigidas.length ? <p className="profiles-note">Nenhum item exigido neste grupo.</p> : null}
            <button className="btn secondary" type="button" onClick={() => J.selecionar(ctl, r, g)}>
              {R.ehEntrega(g) ? "+ Adicionar entrega" : "+ Selecionar exigências"}
            </button>
          </section>
        );
      })}
      <FichaDoCargo ctl={ctl} r={r} />
    </div>
  );
}

function FichaDoCargo({ ctl, r }: { ctl: Controle; r: Vinculo }) {
  const c = ctl.ficha(r.sourceId);
  return (
    <section className="profiles-section profiles-card">
      <h3>{"Ficha do cargo" + (c && c.active === false ? " (desativada)" : "")}</h3>
      <div className="profiles-controls">
        <button className="btn" type="button" onClick={() => J.ficha(ctl, r)}>
          {c ? "Editar ficha do cargo" : "Preencher ficha do cargo"}
        </button>
        <button className="btn secondary" type="button" onClick={() => ctl.imprimir(r)}>
          Imprimir ficha
        </button>
        {c ? (
          <>
            <button className="btn secondary" type="button" onClick={() => J.duplicar(ctl, r)}>
              Duplicar como novo modelo
            </button>
            <button className="btn secondary" type="button" onClick={() => ctl.alternarFicha(r)}>
              {c.active === false ? "Reativar ficha" : "Desativar ficha"}
            </button>
          </>
        ) : null}
      </div>
      {c ? (
        <Info linhas={ctl.linhasDaFicha(r).map(([k, v]): [string, string] => [k, v || "—"])} />
      ) : (
        <p className="profiles-note">Ficha ainda não preenchida para este cargo.</p>
      )}
      {c ? <Sugestoes ctl={ctl} r={r} /> : null}
      {c ? <RotinaNaAgenda ctl={ctl} r={r} /> : null}
      {c ? <RiscosPgr ctl={ctl} r={r} /> : null}
    </section>
  );
}
