import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import type { ExamesDaVagaResposta, ExamesDoCargo } from "@cicluz/shared/dp/exames-cargo.ts";
import type { PostoDp } from "@cicluz/shared/dp/postos.ts";
import { Janela } from "../../componentes/Janela.tsx";
import { apagarExamesDaVaga, gravarExamesDaVaga, lerExamesDaVaga } from "../../api/vaga.ts";
import { site } from "../../site/globais.ts";
import { useLoja } from "../../site/loja.ts";
import * as RE from "../exames/regras.ts";
import { tiposDeExame } from "../tipos-exame/controle.ts";
import { InfoComOrigem } from "./Origem.tsx";

// Exames da vaga (ficha da vaga, 0071; P-81 D3/D5): a periodicidade do periódico e os complementares sugeridos na guia para quem está
// neste posto. Os próprios da vaga substituem os do cargo (DES - Tipos de Exame › Por cargo); "Usar os do cargo" apaga os
// da vaga. Mudar a periodicidade recalcula, no servidor, o vencimento dos exames APTO de quem está na vaga.

type Estado =
  | { tipo: "carregando" }
  | { tipo: "falha"; texto: string; nota: boolean }
  | { tipo: "pronto"; d: ExamesDaVagaResposta };

/** Depois de gravar: a guia e o cadastro das pessoas leem o que vale agora. */
function avisarOutrasTelas() {
  void site().CicluzExamesCargo?.carregar();
  void (site().CicluzPeople as { sincronizar?: () => unknown } | undefined)?.sincronizar?.();
}

export function ExamesDaVaga({ posto }: { posto: PostoDp }) {
  const titulo = useId();
  const [estado, setEstado] = useState<Estado>({ tipo: "carregando" });
  const [tentativa, setTentativa] = useState(0);
  const [janela, setJanela] = useState(false);
  const [confirmar, setConfirmar] = useState(false);
  const [ocupado, setOcupado] = useState(false);
  const [status, setStatus] = useState("");
  const [erro, setErro] = useState("");
  useEffect(() => {
    let vivo = true;
    setEstado({ tipo: "carregando" });
    void tiposDeExame.garantir();
    void lerExamesDaVaga(posto.id).then((l) => {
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

  async function usarOsDoCargo(versao: number) {
    setOcupado(true);
    setErro("");
    const l = await apagarExamesDaVaga(posto.id, versao);
    setOcupado(false);
    setConfirmar(false);
    if (!l.dados) return setErro(l.erro);
    setEstado({ tipo: "pronto", d: l.dados });
    setStatus("A vaga voltou a usar os exames do cargo.");
    avisarOutrasTelas();
  }

  return (
    <section className="profiles-section" aria-labelledby={titulo}>
      <h3 id={titulo}>Exames desta vaga</h3>
      <p className="profiles-note">
        O exame periódico e os complementares sugeridos na guia para quem está nesta vaga. Os próprios da vaga valem no
        lugar dos do cargo (DES - Tipos de Exame › Por cargo).
      </p>
      {estado.tipo === "carregando" ? (
        <p className="profiles-note" role="status">
          Buscando os exames da vaga…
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
          <InfoComOrigem linhas={linhas(estado.d)} />
          {estado.d.deOutroCargo ? (
            <p className="profiles-note">
              Há exames próprios guardados de quando o posto era de outro cargo: não valem. Definir os desta vaga os
              substitui.
            </p>
          ) : null}
          {confirmar && estado.d.propria ? (
            <div className="profiles-controls" role="group" aria-label="Confirmar usar os exames do cargo">
              <p className="profiles-note">
                Usar os exames do cargo nesta vaga? Os próprios da vaga saem e o vencimento dos exames de quem está nela
                volta a seguir o cargo.
              </p>
              <button
                className="btn"
                type="button"
                disabled={ocupado}
                aria-busy={ocupado}
                onClick={() => void usarOsDoCargo(estado.d.propria!.versao)}
              >
                {ocupado ? "Gravando…" : "Sim, usar os do cargo"}
              </button>
              <button className="btn secondary" type="button" disabled={ocupado} onClick={() => setConfirmar(false)}>
                Cancelar
              </button>
            </div>
          ) : (
            <div className="profiles-controls">
              <button className="btn secondary" type="button" onClick={() => setJanela(true)}>
                {estado.d.propria ? "Editar exames da vaga" : "Definir exames desta vaga"}
              </button>
              {estado.d.propria ? (
                <button className="btn secondary" type="button" onClick={() => setConfirmar(true)}>
                  Usar os do cargo
                </button>
              ) : null}
            </div>
          )}
          {janela ? (
            <JanelaDosExames
              d={estado.d}
              aoFechar={() => setJanela(false)}
              aoGravar={(d) => {
                setEstado({ tipo: "pronto", d });
                setStatus("Exames da vaga salvos.");
                avisarOutrasTelas();
              }}
            />
          ) : null}
        </>
      )}
      {erro ? (
        <p className="profiles-error" role="alert">
          {erro}
        </p>
      ) : null}
      <p className="profiles-note" role="status">
        {status}
      </p>
    </section>
  );
}

function linhas(d: ExamesDaVagaResposta): [string, string, "Vaga" | "Cargo"][] {
  const x: ExamesDoCargo | null = d.propria ?? d.doCargo;
  const o = d.propria ? "Vaga" : "Cargo";
  return [
    ["Exame periódico a cada", x?.periodicidadeMeses ? RE.meses(x.periodicidadeMeses) : "Sem periódico definido", o],
    ["Exames sugeridos", x?.complementares.join(", ") || "Nenhum", o],
    ["Observação", x?.observacao || "", o],
  ];
}

/** A periodicidade, os complementares sugeridos e a observação da vaga; começa do que vale hoje (o da vaga ou o do cargo). */
function JanelaDosExames({
  d,
  aoFechar,
  aoGravar,
}: {
  d: ExamesDaVagaResposta;
  aoFechar: () => void;
  aoGravar: (d: ExamesDaVagaResposta) => void;
}) {
  const base = d.propria ?? d.doCargo;
  const [marcados] = useState(() => new Set(base?.complementares || []));
  useLoja(tiposDeExame.loja);
  const opcoes = tiposDeExame.complementares();
  for (const m of marcados) if (!opcoes.includes(m)) opcoes.push(m);
  const per = useRef<HTMLInputElement>(null);
  const obs = useRef<HTMLTextAreaElement>(null);
  const lista = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    per.current!.value = String(base?.periodicidadeMeses ?? "");
    const t = obs.current!;
    t.value = base?.observacao || "";
    // O texto fica como foi escrito: o focusout não sobe ao site, que formataria.
    const parar = (ev: Event) => ev.stopPropagation();
    t.addEventListener("focusout", parar);
    return () => t.removeEventListener("focusout", parar);
  }, [base]);
  async function salvar() {
    const lida = RE.lerPeriodicidade(per.current?.value ?? "");
    if ("erro" in lida) return lida.erro;
    const l = await gravarExamesDaVaga(d.postoId, {
      periodicidadeMeses: lida.n,
      complementares: [...(lista.current?.querySelectorAll<HTMLInputElement>("input:checked") ?? [])].map(
        (i) => i.value,
      ),
      observacao: (obs.current?.value ?? "").trim(),
      versao: d.propria?.versao ?? null,
    });
    if (!l.dados) return l.erro;
    aoGravar(l.dados);
    return null;
  }
  return (
    <Janela titulo="Exames desta vaga" salvar={salvar} aoFechar={aoFechar}>
      <label>
        Exame periódico a cada (meses)
        <input
          ref={per}
          aria-label="Exame periódico a cada (meses)"
          type="number"
          min="1"
          max="60"
          step="1"
          inputMode="numeric"
        />
      </label>
      <p className="profiles-note">
        {"Vazio = sem periódico definido. De 1 a 60 meses, conforme o PCMSO." +
          (d.aptos
            ? " Mudar a periodicidade recalcula o vencimento " +
              (d.aptos === 1 ? "do exame APTO" : "dos " + d.aptos + " exames APTO") +
              " de quem está nesta vaga; onde o ASO tem a data do próximo periódico, ela continua valendo."
            : "")}
      </p>
      <fieldset className="uniforms-wide exam-complementary">
        <legend>Exames complementares sugeridos</legend>
        <div ref={lista} className="exam-comp-list">
          {opcoes.map((o) => (
            <label key={o} className="exam-comp-item">
              <input type="checkbox" value={o} defaultChecked={marcados.has(o)} />
              <span>{o}</span>
            </label>
          ))}
        </div>
      </fieldset>
      <label>
        Observação
        <textarea ref={obs} aria-label="Observação" rows={2} maxLength={500} />
      </label>
    </Janela>
  );
}
