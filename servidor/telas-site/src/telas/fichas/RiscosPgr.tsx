import { useEffect, useState } from "react";
import { rotuloDoNivel, rotuloDoTipo, type PgrResposta } from "@cicluz/shared/dp/pgr.ts";
import { site } from "../../site/globais.ts";
import { lerPgr } from "../pgr/api.ts";
import { linhasDosRiscos, nomesDosCargos } from "../pgr/regras.ts";
import type { Controle } from "./controle.ts";
import { listaDa } from "./regras.ts";
import type { Vinculo } from "./tipos.ts";

// Riscos ocupacionais da ficha do cargo (DP bloco 13, D2 do Marco em 09/12/2026): vêm do PGR (DES - PGR / Riscos), só leitura. O texto
// livre antigo "Riscos ocupacionais / legais" saiu da janela da ficha; fica guardado e aparece aqui como anotação antiga até alguém
// apagar (depois de passar para o PGR).

export const CAMPO_ANTIGO = "risks";

/** Texto dos riscos do cargo para a impressão da ficha ("Psicossocial: Metas (Alto); Físico: Calor (Baixo)"). */
export function textoDosRiscos(d: PgrResposta | null, cargoId: string | undefined) {
  if (!d || !cargoId) return "";
  return linhasDosRiscos(d, nomesDosCargos([], d.cargos), cargoId)
    .map((l) => `${rotuloDoTipo(l.risco.tipo)}: ${l.risco.perigo} (${rotuloDoNivel(l.risco.nivel)})`)
    .join("; ");
}

export function RiscosPgr({ ctl, r }: { ctl: Controle; r: Vinculo }) {
  const cargoId = ctl.cargoDe(r)?.id;
  const [estado, setEstado] = useState<{ d?: PgrResposta; erro?: string }>({});
  const [aviso, setAviso] = useState("");
  const antigaLista = listaDa(ctl.ficha(r.sourceId) || {}, CAMPO_ANTIGO).filter((x) => String(x).trim());

  useEffect(() => {
    let vivo = true;
    void lerPgr().then((l) => vivo && setEstado(l.dados ? { d: l.dados } : { erro: l.erro || "" }));
    return () => {
      vivo = false;
    };
  }, []);

  const lista = estado.d && cargoId ? linhasDosRiscos(estado.d, nomesDosCargos([], estado.d.cargos), cargoId) : [];

  function apagarAntiga() {
    const ok = ctl.gravar(() => {
      const d = ctl.dados();
      d.cards[r.sourceId] = { ...d.cards[r.sourceId]!, [CAMPO_ANTIGO]: [], updatedAt: new Date().toISOString() };
    });
    if (!ok) return setAviso("Não foi possível salvar. A ficha ficou como estava.");
    setAviso("");
    ctl.mudar({ versao: ctl.loja.ler().versao + 1 });
  }

  return (
    <section className="profiles-section profiles-riscos-pgr">
      <h3>Riscos ocupacionais (PGR)</h3>
      <p className="profiles-note">
        Vêm do DES - PGR / Riscos, onde se cadastram os riscos de cada cargo com o nível, as medidas e o EPI.
      </p>
      {!cargoId ? (
        <p className="profiles-note">Escolha um cargo atual para ver os riscos do PGR.</p>
      ) : estado.erro !== undefined ? (
        <p className="profiles-note">{estado.erro}</p>
      ) : !estado.d ? (
        <p className="profiles-note" role="status">
          Buscando os riscos do PGR…
        </p>
      ) : !lista.length ? (
        <p className="profiles-note">Nenhum risco cadastrado no PGR para este cargo.</p>
      ) : (
        lista.map((l) => (
          <p key={l.risco.id} className="profiles-delivery">
            {`${l.tipo}: ${l.risco.perigo} — ${l.nivel}`}
            <small className="profiles-note">
              {[l.componente, l.risco.medidas && "Medidas: " + l.risco.medidas, l.epi && "EPI: " + l.epi]
                .filter(Boolean)
                .join(" · ")}
            </small>
          </p>
        ))
      )}
      {site().showPgr ? (
        <button className="btn secondary" type="button" onClick={() => site().showPgr?.()}>
          Abrir DES - PGR / Riscos
        </button>
      ) : null}
      {antigaLista.length ? (
        <div className="profiles-delivery">
          <span>
            {"Anotação antiga (texto de antes do PGR): " + antigaLista.join(" · ")}
            <small className="profiles-note"> Passe para o PGR e apague a anotação.</small>
          </span>
          <button className="btn secondary" type="button" onClick={apagarAntiga}>
            Apagar a anotação antiga
          </button>
        </div>
      ) : null}
      {aviso ? (
        <p className="profiles-error" role="alert">
          {aviso}
        </p>
      ) : null}
    </section>
  );
}
