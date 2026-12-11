import { useEffect, useId, useRef, useState } from "react";
import type { LugarDp, PostoDp } from "@cicluz/shared/dp/postos.ts";
import { atividadesDaRotina, situacao, type RotinaDaVagaResposta } from "@cicluz/shared/dp/rotina-setor-regras.ts";
import { lerRotinaDaVaga, levarRotinaDaVaga } from "../../api/vaga.ts";
import type { Controle } from "./controle.ts";
import { listaDa } from "./regras.ts";
import type { Ficha, Vinculo } from "./tipos.ts";
import * as V from "./vaga.ts";
import { ProgressoDoDia } from "./ProgressoDoDia.tsx";

// Rotina da vaga na Agenda (ficha da vaga, 0071; P-81 D4, Marco 10/12/2026): as atividades primárias próprias da vaga viram a rotina
// de todo dia de quem está no posto, que deixa de receber a rotina do cargo naquele setor. Sem primárias próprias, a vaga segue a
// rotina do cargo. Nada vai sozinho: quem edita pessoas leva, atualiza ou tira.

type Estado =
  | { tipo: "carregando" }
  | { tipo: "falha"; texto: string; nota: boolean }
  | { tipo: "pronto"; d: RotinaDaVagaResposta };

const SITUACAO = {
  fora: "Fora da Agenda",
  "em-dia": "Na Agenda, em dia com a ficha",
  desatualizada: "Na Agenda, desatualizada",
};

export function RotinaDaVaga({
  ctl,
  r,
  posto,
  lugares,
  s,
}: {
  ctl: Controle;
  r: Vinculo;
  posto: PostoDp;
  lugares: readonly LugarDp[];
  s: V.SituacaoDaVaga;
}) {
  const titulo = useId();
  const propria = s.tipo === "propria" && "primary" in s.ficha.itens;
  const primarias = propria ? listaDa(s.ficha.itens as Ficha, "primary") : [];
  const atuais = atividadesDaRotina(primarias);
  const [estado, setEstado] = useState<Estado>({ tipo: "carregando" });
  const [tentativa, setTentativa] = useState(0);
  const [enviando, setEnviando] = useState<"" | "levar" | "tirar">("");
  const [confirmar, setConfirmar] = useState(false);
  const [ok, setOk] = useState("");
  const [erro, setErro] = useState("");
  const botaoSim = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    let vivo = true;
    setEstado({ tipo: "carregando" });
    void lerRotinaDaVaga(posto.id).then((l) => {
      if (!vivo) return;
      setEstado(
        l.dados
          ? { tipo: "pronto", d: l.dados }
          : { tipo: "falha", texto: l.erro, nota: !!(l.semAcesso || l.foraDoServidor) },
      );
    });
    return () => {
      vivo = false;
    };
  }, [posto.id, tentativa]);
  useEffect(() => {
    if (confirmar) botaoSim.current?.focus();
  }, [confirmar]);

  async function enviar(levar: boolean) {
    setEnviando(levar ? "levar" : "tirar");
    setOk("");
    setErro("");
    const l = await levarRotinaDaVaga(posto.id, {
      cargoNome: ctl.nomeDoCargo(r),
      vaga: V.rotuloDaVaga(posto, lugares),
      levar,
      atividades: levar ? primarias : [],
    });
    setEnviando("");
    setConfirmar(false);
    if (!l.dados) return setErro(l.erro);
    setEstado({ tipo: "pronto", d: l.dados });
    const n = l.dados.rotina?.pessoas ?? 0;
    setOk(
      levar
        ? "Rotina da vaga na Agenda: " + (n === 1 ? "1 pessoa recebe." : n + " pessoas recebem.")
        : "A rotina da vaga saiu da Agenda: quem está nela volta a receber a do cargo.",
    );
  }

  const rotina = estado.tipo === "pronto" ? estado.d.rotina : null;
  const ocupado = enviando !== "";
  return (
    <section className="profiles-section profiles-rotina" aria-labelledby={titulo}>
      <h3 id={titulo}>Rotina desta vaga na Agenda</h3>
      <p className="profiles-note">
        {propria
          ? "As atividades primárias desta vaga viram a rotina de todo dia, sem hora, de quem está nela (lista “Rotina do setor” da Agenda). Essa pessoa deixa de receber a rotina do cargo."
          : "Esta vaga usa as atividades primárias do cargo: quem está nela recebe a rotina do cargo (escolha Cargo inteiro em “Ficha de”)."}
      </p>
      {estado.tipo === "carregando" ? (
        <p className="profiles-note" role="status">
          Buscando a rotina na Agenda…
        </p>
      ) : estado.tipo === "falha" ? (
        estado.nota ? (
          <p className="profiles-note">{estado.texto}</p>
        ) : (
          <div className="profiles-error" role="alert">
            {estado.texto + " "}
            <button className="btn secondary" type="button" onClick={() => setTentativa((n) => n + 1)}>
              Tentar de novo
            </button>
          </div>
        )
      ) : (
        <>
          {propria || rotina ? (
            <p className="profiles-delivery">
              <span>
                {SITUACAO[situacao(rotina ?? undefined, atuais)]}
                {rotina ? (
                  <small className="profiles-note">
                    {" · " + (rotina.pessoas === 1 ? "1 pessoa recebe" : rotina.pessoas + " pessoas recebem")}
                  </small>
                ) : null}
              </span>
            </p>
          ) : null}
          {rotina ? <ProgressoDoDia rotinas={[rotina]} /> : null}
          {!estado.d.podeEditar ? (
            propria || rotina ? (
              <p className="profiles-note">Levar a rotina para a Agenda é de quem edita pessoas.</p>
            ) : null
          ) : confirmar ? (
            <div className="profiles-controls" role="group" aria-label="Confirmar tirar da Agenda">
              <p className="profiles-note">
                Tirar a rotina desta vaga da Agenda? Quem está nela volta a receber a rotina do cargo.
              </p>
              <button
                ref={botaoSim}
                className="btn"
                type="button"
                disabled={ocupado}
                aria-busy={enviando === "tirar"}
                onClick={() => void enviar(false)}
              >
                {enviando === "tirar" ? "Tirando…" : "Sim, tirar da Agenda"}
              </button>
              <button className="btn secondary" type="button" disabled={ocupado} onClick={() => setConfirmar(false)}>
                Cancelar
              </button>
            </div>
          ) : propria || rotina ? (
            <div className="profiles-controls">
              {propria && atuais.length ? (
                <button
                  className="btn secondary"
                  type="button"
                  disabled={ocupado}
                  aria-busy={enviando === "levar"}
                  onClick={() => void enviar(true)}
                >
                  {enviando === "levar" ? "Gravando…" : rotina ? "Atualizar na Agenda" : "Levar para a Agenda"}
                </button>
              ) : null}
              {rotina ? (
                <button className="btn secondary" type="button" disabled={ocupado} onClick={() => setConfirmar(true)}>
                  Tirar da Agenda
                </button>
              ) : null}
            </div>
          ) : null}
        </>
      )}
      {erro ? (
        <p className="profiles-error" role="alert">
          {erro}
        </p>
      ) : null}
      <p className="profiles-note" role="status">
        {ok}
      </p>
    </section>
  );
}
