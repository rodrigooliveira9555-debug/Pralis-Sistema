import type { Controle } from "./controle.ts";
import { incluirNaPrimaria } from "./etapas-sugeridas.ts";
import { BlocoDaVaga, SeletorDaFicha, useVagasDoCargo } from "./FichaDaVaga.tsx";
import { Indice } from "./Indice.tsx";
import { indiceDaFicha } from "./indice-regras.ts";
import * as JF from "./JanelaDaFicha.tsx";
import * as J from "./Janelas.tsx";
import * as R from "./regras.ts";
import { fichaEfetiva, situacaoDaVaga } from "./vaga.ts";
import { RiscosPgr } from "./RiscosPgr.tsx";
import { RotinaNaAgenda } from "./RotinaNaAgenda.tsx";
import { Sugestoes } from "./Sugestoes.tsx";
import type { Grupo, Vinculo } from "./tipos.ts";

// O cargo na área: identificação, função, autonomia, as exigências de cada grupo e a ficha do cargo ou de uma vaga dele.

const Info = ({ linhas, id }: { linhas: [string, string][]; id?: string }) => (
  <dl className="profiles-info" id={id} tabIndex={id ? -1 : undefined}>
    {linhas.map(([k, v], i) => [<dt key={"t" + i}>{k}</dt>, <dd key={"d" + i}>{v}</dd>])}
  </dl>
);

export function Perfil({ ctl, r, vagaId }: { ctl: Controle; r: Vinculo; vagaId: string }) {
  const dados = ctl.dados();
  const cargo = ctl.cargoDe(r);
  const exigidasDe = (g: Grupo) =>
    dados.requirements.filter(
      (q) => (q.areaId === r.areaId || r.required.includes(q.id)) && q.group === g && r.required.includes(q.id),
    );
  const secoes = indiceDaFicha({
    cbo: cargo?.j.cbo || r.cbo || "",
    missao: r.mission || "",
    autonomia: r.autonomy || "",
    porGrupo: Object.fromEntries(R.GRUPOS.map(([g]) => [g, exigidasDe(g).length])) as Record<Grupo, number>,
    ficha: (() => {
      const doCargo = ctl.ficha(r.sourceId);
      if (!doCargo || !vagaId || !cargo) return doCargo;
      return fichaEfetiva(doCargo, situacaoDaVaga(dados, { id: vagaId, cargoId: cargo.id }));
    })(),
    ...(vagaId ? { tituloDaFicha: "Ficha da vaga" } : {}),
  });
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
      <Indice secoes={secoes} />
      <Info
        id="ficha-sec-identificacao"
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
        const exigidas = exigidasDe(g);
        return (
          <section key={g} className="profiles-section" id={"ficha-sec-" + g} tabIndex={-1}>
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
      <FichaDoCargo ctl={ctl} r={r} vagaId={vagaId} />
    </div>
  );
}

/** A ficha do cargo inteiro ou, escolhida em "Ficha de", a de uma vaga do cargo. */
function FichaDoCargo({ ctl, r, vagaId }: { ctl: Controle; r: Vinculo; vagaId: string }) {
  const c = ctl.ficha(r.sourceId);
  const [vagas, tentar] = useVagasDoCargo(ctl, r);
  const posto = vagas.tipo === "pronto" ? vagas.postos.find((p) => p.id === vagaId) : undefined;
  return (
    <section className="profiles-section profiles-card" id="ficha-sec-ficha" tabIndex={-1}>
      <h3>{vagaId ? "Ficha da vaga" : "Ficha do cargo" + (c && c.active === false ? " (desativada)" : "")}</h3>
      <SeletorDaFicha ctl={ctl} vagas={vagas} vagaId={vagaId} tentar={tentar} />
      {!vagaId ? (
        <DoCargoInteiro ctl={ctl} r={r} />
      ) : posto && vagas.tipo === "pronto" ? (
        <BlocoDaVaga key={posto.id} ctl={ctl} r={r} posto={posto} vagas={vagas} />
      ) : vagas.tipo === "carregando" ? (
        <p className="profiles-note" role="status">
          Buscando a vaga…
        </p>
      ) : vagas.tipo === "pronto" ? (
        <p className="profiles-note">
          Esta vaga não está mais em DES - Área / Setor / Local, ou passou para outro cargo. Escolha outra em “Ficha
          de”.
        </p>
      ) : null}
    </section>
  );
}

function DoCargoInteiro({ ctl, r }: { ctl: Controle; r: Vinculo }) {
  const c = ctl.ficha(r.sourceId);
  function incluir(texto: string) {
    return ctl.gravar(() => {
      const d = ctl.dados();
      d.cards[r.sourceId] = incluirNaPrimaria(d.cards[r.sourceId]!, texto, new Date().toISOString());
    });
  }
  return (
    <>
      <div className="profiles-controls">
        <button className="btn" type="button" onClick={() => JF.ficha(ctl, r)}>
          {c ? "Editar ficha do cargo" : "Preencher ficha do cargo"}
        </button>
        <button className="btn secondary" type="button" onClick={() => void ctl.imprimir(r)}>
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
      {c ? (
        <Sugestoes
          unidades={c.unitIds || []}
          ficha={c}
          incluir={incluir}
          aoIncluir={() => ctl.mudar({ versao: ctl.loja.ler().versao + 1 })}
          nota="Vêm das etapas do ciclo do produto marcadas nos setores desta ficha (DES - Área / Setor / Local). Inclua só o que este cargo faz."
        />
      ) : null}
      {c ? <RotinaNaAgenda ctl={ctl} r={r} /> : null}
      {c ? <RiscosPgr ctl={ctl} r={r} /> : null}
    </>
  );
}
