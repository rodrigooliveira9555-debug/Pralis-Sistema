import { useEffect, useState } from "react";
import { lerEtapasDoLugar } from "../../api/dp.ts";
import type { Controle } from "./controle.ts";
import { incluirNaPrimaria, sugestoesParaFicha, type Sugestao } from "./etapas-sugeridas.ts";
import type { Vinculo } from "./tipos.ts";

// Bloco "Atividades sugeridas pelas etapas" da ficha do cargo (DP bloco 14b). Lê as etapas de cada setor da ficha (unitIds) no servidor
// e mostra as atividades que ainda não estão na ficha; "Incluir" leva UMA para as atividades primárias. Nada entra sozinho.

type Estado = { tipo: "carregando" } | { tipo: "erro"; texto: string } | { tipo: "pronto"; lista: Sugestao[] };

export function Sugestoes({ ctl, r }: { ctl: Controle; r: Vinculo }) {
  const unidades = ctl.ficha(r.sourceId)?.unitIds || [];
  const chave = unidades.join("|");
  const [estado, setEstado] = useState<Estado>({ tipo: "carregando" });
  const [aviso, setAviso] = useState("");

  useEffect(() => {
    if (!chave) return;
    let vivo = true;
    void Promise.all(chave.split("|").map(lerEtapasDoLugar)).then((lidos) => {
      if (!vivo) return;
      const semAcesso = lidos.find((l) => l.erro && l.semAcesso);
      const falha = lidos.find((l) => l.erro && !l.foraDaEstrutura);
      if (semAcesso || falha) return setEstado({ tipo: "erro", texto: (semAcesso || falha)!.erro! });
      const lugares = lidos.flatMap((l) => (l.dados ? [l.dados] : []));
      setEstado({ tipo: "pronto", lista: sugestoesParaFicha(lugares, ctl.ficha(r.sourceId) || {}) });
    });
    return () => {
      vivo = false;
    };
  }, [chave, ctl, r.sourceId]);

  function incluir(s: Sugestao) {
    const ok = ctl.gravar(() => {
      const d = ctl.dados();
      d.cards[r.sourceId] = incluirNaPrimaria(d.cards[r.sourceId]!, s.texto, new Date().toISOString());
    });
    if (!ok) return setAviso("Não foi possível salvar. A ficha ficou como estava.");
    ctl.mostrarPerfil(r.id);
  }

  return (
    <section className="profiles-section profiles-sugestoes">
      <h3>Atividades sugeridas pelas etapas</h3>
      <p className="profiles-note">
        Vêm das etapas do ciclo do produto marcadas nos setores desta ficha (DES - Área / Setor / Local). Inclua só o
        que este cargo faz.
      </p>
      {!chave ? (
        <p className="profiles-note">Escolha os setores do cargo na ficha para ver as sugestões.</p>
      ) : estado.tipo === "carregando" ? (
        <p className="profiles-note" role="status">
          Buscando as etapas dos setores…
        </p>
      ) : estado.tipo === "erro" ? (
        <p className="profiles-note">{estado.texto}</p>
      ) : !estado.lista.length ? (
        <p className="profiles-note">
          Nenhuma sugestão nova: os setores ainda não têm etapas marcadas ou a ficha já tem todas.
        </p>
      ) : (
        estado.lista.map((s) => (
          <div key={s.texto} className="profiles-delivery profiles-sugestao">
            <span>
              {s.texto}
              <small className="profiles-note">{" · " + s.onde + " · " + s.etapa}</small>
            </span>
            <button
              className="btn secondary"
              type="button"
              aria-label={"Incluir nas atividades primárias: " + s.texto}
              onClick={() => incluir(s)}
            >
              Incluir nas atividades primárias
            </button>
          </div>
        ))
      )}
      {aviso ? (
        <p className="profiles-error" role="alert">
          {aviso}
        </p>
      ) : null}
    </section>
  );
}
