import { useEffect, useState } from "react";
import type { PgrResposta } from "@cicluz/shared/dp/pgr.ts";
import { site } from "../../site/globais.ts";
import { lerPgr } from "../pgr/api.ts";
import { linhasDosRiscos, nomesDosCargos } from "../pgr/regras.ts";
import type { Controle } from "./controle.ts";
import { CAMPO_ANTIGO_RISCOS, listaDa } from "./regras.ts";
import type { Vinculo } from "./tipos.ts";

// Riscos ocupacionais da ficha do cargo (DP bloco 13, D2 do Marco em 09/12/2026): vêm do PGR (DES - PGR / Riscos), só leitura. O texto
// livre antigo "Riscos ocupacionais / legais" saiu da janela da ficha; fica guardado e aparece aqui como anotação antiga até alguém
// apagar (depois de passar para o PGR). Apagar pede confirmação e guarda a versão anterior no histórico, como salvar pela janela.

/** `soLeitura` (na ficha da vaga): sem a anotação antiga, que é da ficha do cargo e só se apaga nela. */
export function RiscosPgr({ ctl, r, soLeitura }: { ctl: Controle; r: Vinculo; soLeitura?: boolean }) {
  const cargoId = ctl.cargoDe(r)?.id;
  const [estado, setEstado] = useState<{ d?: PgrResposta; erro?: string }>({});
  const [aviso, setAviso] = useState("");
  const [confirmar, setConfirmar] = useState(false);
  const antigaLista = listaDa(ctl.ficha(r.sourceId) || {}, CAMPO_ANTIGO_RISCOS).filter((x) => String(x).trim());

  useEffect(() => {
    let vivo = true;
    void lerPgr().then((l) => vivo && setEstado(l.dados ? { d: l.dados } : { erro: l.erro || "" }));
    return () => {
      vivo = false;
    };
  }, []);

  const lista = estado.d && cargoId ? linhasDosRiscos(estado.d, nomesDosCargos([], estado.d.cargos), cargoId) : [];

  function apagarAntiga() {
    const agora = new Date().toISOString();
    const ok = ctl.gravar(() => {
      const d = ctl.dados();
      const antes = d.cards[r.sourceId]!;
      const anterior = { ...antes };
      delete anterior.history;
      d.cards[r.sourceId] = {
        ...antes,
        [CAMPO_ANTIGO_RISCOS]: [],
        updatedAt: agora,
        history: [...(antes.history || []), { at: agora, before: anterior }],
      };
    });
    setConfirmar(false);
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
      {antigaLista.length && !soLeitura ? (
        <div className="profiles-delivery">
          <span>
            {"Anotação antiga (texto de antes do PGR): " + antigaLista.join(" · ")}
            <small className="profiles-note">
              {confirmar
                ? " Apagar a anotação? A versão anterior da ficha fica no histórico."
                : " Passe para o PGR e apague a anotação."}
            </small>
          </span>
          {confirmar ? (
            <span className="profiles-controls">
              <button className="btn" type="button" onClick={apagarAntiga}>
                Sim, apagar
              </button>
              <button className="btn secondary" type="button" onClick={() => setConfirmar(false)}>
                Manter
              </button>
            </span>
          ) : (
            <button className="btn secondary" type="button" onClick={() => setConfirmar(true)}>
              Apagar a anotação antiga
            </button>
          )}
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
