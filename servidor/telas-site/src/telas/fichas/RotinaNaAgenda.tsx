import { useEffect, useId, useRef, useState } from "react";
import {
  atividadesDaRotina,
  setoresDeTopo,
  type RotinaDoCargoResposta,
} from "@cicluz/shared/dp/rotina-setor-regras.ts";
import { lerRotinaDoCargo, levarRotinaDoCargo } from "../../api/dp.ts";
import type { Controle } from "./controle.ts";
import { listaDa } from "./regras.ts";
import { Selo } from "../../componentes/Basicos.tsx";
import { site } from "../../site/globais.ts";
import { linhasDaRotina, resumoDepois, resumoDoBloco, seloDaLinha, textoDaLinha } from "./rotina-agenda.ts";
import { ProgressoDoDia } from "./ProgressoDoDia.tsx";
import type { Vinculo } from "./tipos.ts";

// Bloco "Rotina do setor na Agenda" da ficha do cargo (DP 14.5, D5 de 10/12/2026). As atividades primárias vão para a Agenda como a
// rotina de todo dia de quem tem o cargo em cada setor da ficha (servidor/api/src/dp/rotina-setor.service.ts). Nada vai sozinho:
// quem edita pessoas leva, atualiza ou tira. Quem só vê pessoas vê a situação. Desde 10/12/2026 (pedido do Marco: "mais rica"): a
// linha de números, o selo de cada setor, as atividades que vão e o atalho para a lista "Rotina do setor" da Agenda. Desde 11/12/2026,
// o progresso de hoje de cada pessoa (ProgressoDoDia.tsx), que a API calcula das cópias da Agenda.

type Estado =
  | { tipo: "carregando" }
  | { tipo: "sem-acesso"; texto: string }
  | { tipo: "erro"; texto: string }
  | { tipo: "pronto"; dados: RotinaDoCargoResposta };

export function RotinaNaAgenda({ ctl, r }: { ctl: Controle; r: Vinculo }) {
  const titulo = useId();
  const cargo = ctl.cargoDe(r);
  const ficha = ctl.ficha(r.sourceId) || {};
  const ativa = ficha.active !== false;
  // O setor dentro de outro também marcado na ficha recebe pela rotina do de cima (uma vez só por pessoa).
  const marcados = ficha.unitIds || [];
  const unidades = setoresDeTopo(marcados, ctl.paiDoLugar);
  const cobertos = marcados.length - unidades.length;
  const primarias = listaDa(ficha, "primary");
  const atuais = atividadesDaRotina(primarias);
  const [estado, setEstado] = useState<Estado>({ tipo: "carregando" });
  const [tentativa, setTentativa] = useState(0);
  const [enviando, setEnviando] = useState<"" | "levar" | "tirar">("");
  const [confirmar, setConfirmar] = useState(false);
  const [ok, setOk] = useState("");
  const [erro, setErro] = useState("");
  const botaoSim = useRef<HTMLButtonElement>(null);
  const botaoTirar = useRef<HTMLButtonElement>(null);
  const cargoId = cargo?.id || "";

  useEffect(() => {
    if (!cargoId) return;
    let vivo = true;
    setEstado({ tipo: "carregando" });
    void lerRotinaDoCargo(cargoId).then((l) => {
      if (!vivo) return;
      if (l.dados) setEstado({ tipo: "pronto", dados: l.dados });
      else setEstado(l.semAcesso ? { tipo: "sem-acesso", texto: l.erro } : { tipo: "erro", texto: l.erro });
    });
    return () => {
      vivo = false;
    };
  }, [cargoId, tentativa]);

  useEffect(() => {
    if (confirmar) botaoSim.current?.focus();
  }, [confirmar]);

  async function enviar(tirar: boolean) {
    setEnviando(tirar ? "tirar" : "levar");
    setOk("");
    setErro("");
    const l = await levarRotinaDoCargo(cargoId, {
      cargoNome: ctl.nomeDoCargo(r),
      setores: tirar ? [] : unidades,
      atividades: tirar ? [] : primarias,
    });
    setEnviando("");
    setConfirmar(false);
    if (!l.dados) return setErro(l.erro);
    setEstado({ tipo: "pronto", dados: l.dados });
    setOk(resumoDepois(l.dados));
  }

  function cancelar() {
    setConfirmar(false);
    requestAnimationFrame(() => botaoTirar.current?.focus());
  }

  return (
    <section className="profiles-section profiles-rotina" aria-labelledby={titulo}>
      <h3 id={titulo}>Rotina do setor na Agenda</h3>
      <p className="profiles-note">
        As atividades primárias desta ficha viram a rotina de todo dia, sem hora, de quem tem este cargo em cada setor
        da ficha (lista “Rotina do setor” da Agenda). Cada pessoa marca as atividades na sua cópia.
      </p>
      {!cargoId ? (
        <p className="profiles-note">
          O cargo desta ficha não está no cadastro de Cargos. Use Editar identificação e função para escolher o cargo
          atual antes de levar a rotina. Rotina que já foi para a Agenda com o cargo antigo sai pela lista “Rotina do
          setor”, na Agenda.
        </p>
      ) : estado.tipo === "carregando" ? (
        <p className="profiles-note">Buscando a rotina na Agenda…</p>
      ) : estado.tipo === "sem-acesso" ? (
        <p className="profiles-note">{estado.texto}</p>
      ) : estado.tipo === "erro" ? (
        <div className="profiles-error" role="alert">
          {estado.texto + " "}
          <button className="btn secondary" type="button" onClick={() => setTentativa((n) => n + 1)}>
            Tentar de novo
          </button>
        </div>
      ) : (
        <Pronto
          dados={estado.dados}
          linhas={linhasDaRotina(unidades, ctl.nomeDoLugar, estado.dados.rotinas, atuais)}
          atividades={atuais.map((a) => a.titulo)}
          aviso={
            !ativa
              ? "Ficha desativada: não dá para levar nem atualizar. A rotina que já está na Agenda continua até você tirar."
              : !unidades.length
                ? "Escolha os setores do cargo em Editar ficha do cargo para levar a rotina."
                : !atuais.length
                  ? "A ficha não tem atividades primárias: preencha antes de levar para a Agenda."
                  : cobertos
                    ? (cobertos === 1 ? "1 setor da ficha está dentro" : cobertos + " setores da ficha estão dentro") +
                      " de outro também marcado: quem está nele recebe pela rotina do de cima, uma vez só."
                    : ""
          }
          podeLevar={ativa && unidades.length > 0 && atuais.length > 0}
          enviando={enviando}
          confirmar={confirmar}
          aoLevar={() => void enviar(false)}
          aoPedirTirar={() => setConfirmar(true)}
          aoTirar={() => void enviar(true)}
          aoCancelar={cancelar}
          botaoSim={botaoSim}
          botaoTirar={botaoTirar}
        />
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

type PropsPronto = {
  dados: RotinaDoCargoResposta;
  linhas: ReturnType<typeof linhasDaRotina>;
  /** As atividades primárias da ficha agora (o que vai para a Agenda). */
  atividades: string[];
  aviso: string;
  podeLevar: boolean;
  enviando: "" | "levar" | "tirar";
  confirmar: boolean;
  aoLevar: () => void;
  aoPedirTirar: () => void;
  aoTirar: () => void;
  aoCancelar: () => void;
  botaoSim: React.RefObject<HTMLButtonElement | null>;
  botaoTirar: React.RefObject<HTMLButtonElement | null>;
};

function Pronto(p: PropsPronto) {
  const naAgenda = p.dados.rotinas.length;
  const ocupado = p.enviando !== "";
  return (
    <>
      {p.linhas.length ? (
        <p className="profiles-note rotina-resumo">{resumoDoBloco(p.linhas, p.atividades.length)}</p>
      ) : null}
      {p.linhas.map((l) => {
        const s = seloDaLinha(l);
        return (
          <div key={l.localId + l.situacao} className="profiles-delivery profiles-sugestao">
            <span>
              {l.nome}
              <small className="profiles-note">{" · " + textoDaLinha(l)}</small>
            </span>
            <Selo estado={s.estado}>{s.texto}</Selo>
          </div>
        );
      })}
      <ProgressoDoDia rotinas={p.dados.rotinas} />
      {p.atividades.length ? (
        <details className="rotina-atividades">
          <summary>
            {"Ver as " +
              p.atividades.length +
              (p.atividades.length === 1 ? " atividade" : " atividades") +
              " da rotina"}
          </summary>
          <ol>
            {p.atividades.map((a, i) => (
              <li key={i + ":" + a}>{a}</li>
            ))}
          </ol>
        </details>
      ) : null}
      {naAgenda ? (
        <div className="rotina-ir">
          <p className="profiles-note">
            Cada pessoa marca o que fez na sua cópia, na lista “Rotina do setor” da Agenda.
          </p>
          <button
            className="btn secondary"
            type="button"
            onClick={() => site().CicluzAgenda?.abrir("lista-rotina-do-setor")}
          >
            Abrir a Agenda
          </button>
        </div>
      ) : null}
      {p.aviso ? <p className="profiles-note">{p.aviso}</p> : null}
      {!p.dados.podeEditar ? (
        <p className="profiles-note">Levar a rotina para a Agenda é de quem edita pessoas.</p>
      ) : p.confirmar ? (
        <div className="profiles-controls" role="group" aria-label="Confirmar tirar da Agenda">
          <p className="profiles-note">
            {"Tirar a rotina de " +
              (naAgenda === 1 ? "1 setor" : naAgenda + " setores") +
              " da Agenda? As pessoas deixam de receber."}
          </p>
          <button
            ref={p.botaoSim}
            className="btn"
            type="button"
            disabled={ocupado}
            aria-busy={p.enviando === "tirar"}
            onClick={p.aoTirar}
          >
            {p.enviando === "tirar" ? "Tirando…" : "Sim, tirar da Agenda"}
          </button>
          <button className="btn secondary" type="button" disabled={ocupado} onClick={p.aoCancelar}>
            Cancelar
          </button>
        </div>
      ) : p.podeLevar || naAgenda ? (
        <div className="profiles-controls">
          {p.podeLevar ? (
            <button
              className="btn"
              type="button"
              disabled={ocupado}
              aria-busy={p.enviando === "levar"}
              onClick={p.aoLevar}
            >
              {p.enviando === "levar" ? "Levando…" : naAgenda ? "Atualizar na Agenda" : "Levar para a Agenda"}
            </button>
          ) : null}
          {naAgenda ? (
            <button
              ref={p.botaoTirar}
              className="btn secondary"
              type="button"
              disabled={ocupado}
              onClick={p.aoPedirTirar}
            >
              Tirar da Agenda
            </button>
          ) : null}
        </div>
      ) : null}
    </>
  );
}
