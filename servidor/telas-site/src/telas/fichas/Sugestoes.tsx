import { useEffect, useRef, useState } from "react";
import { lerEtapasDoLugar } from "../../api/dp.ts";
import { sugestoesParaFicha, type Sugestao } from "./etapas-sugeridas.ts";
import type { Ficha } from "./tipos.ts";

// Bloco "Atividades sugeridas pelas etapas" da ficha do cargo ou da vaga (DP bloco 14b; D7 de 10/12/2026). Lê as etapas de cada lugar
// (no cargo, os setores da ficha; na vaga, o lugar do posto) no servidor e mostra as atividades que ainda não estão na ficha; "Incluir"
// leva UMA para as atividades primárias (quem chama grava: na ficha do cargo ou na da vaga). Nada entra sozinho.
// Setor que falha não apaga os outros: as sugestões dos que responderam aparecem, com o aviso e "Tentar de novo".

type Estado =
  | { tipo: "carregando" }
  | { tipo: "sem-acesso"; texto: string }
  | { tipo: "pronto"; lista: Sugestao[]; falhou: string };

type Props = {
  /** Os lugares de onde vêm as etapas. */
  unidades: string[];
  /** A ficha que vale agora (o que ela já tem nas primárias e secundárias não é sugerido). */
  ficha: Ficha;
  /** Grava a atividade nas primárias; false = não gravou. */
  incluir: (texto: string) => boolean;
  nota: string;
  /** Depois de gravar (a ficha acima se redesenha com a atividade nova). */
  aoIncluir?: () => void;
};

export function Sugestoes({ unidades, ficha, incluir, nota, aoIncluir }: Props) {
  const chave = unidades.join("|");
  const [estado, setEstado] = useState<Estado>({ tipo: "carregando" });
  const [tentativa, setTentativa] = useState(0);
  const [aviso, setAviso] = useState("");
  const caixa = useRef<HTMLElement>(null);
  const foco = useRef<number | null>(null);
  // A ficha mais recente, sem buscar de novo a cada gravação (a lista tira a incluída na hora).
  const fichaAtual = useRef(ficha);
  fichaAtual.current = ficha;

  useEffect(() => {
    if (!chave) return;
    let vivo = true;
    setEstado({ tipo: "carregando" });
    void Promise.all(chave.split("|").map(lerEtapasDoLugar)).then((lidos) => {
      if (!vivo) return;
      const semAcesso = lidos.find((l) => l.semAcesso);
      if (semAcesso) return setEstado({ tipo: "sem-acesso", texto: semAcesso.erro || "" });
      const falha = lidos.find((l) => l.erro && !l.foraDaEstrutura);
      const lugares = lidos.flatMap((l) => (l.dados ? [l.dados] : []));
      setEstado({
        tipo: "pronto",
        lista: sugestoesParaFicha(lugares, fichaAtual.current),
        falhou: falha?.erro || "",
      });
    });
    return () => {
      vivo = false;
    };
  }, [chave, tentativa]);

  // Depois de incluir, o foco vai para a próxima sugestão (ou para o título, se acabou), sem a página pular.
  useEffect(() => {
    if (foco.current === null || !caixa.current) return;
    const botoes = caixa.current.querySelectorAll<HTMLButtonElement>("button[data-incluir]");
    const alvo = botoes[Math.min(foco.current, botoes.length - 1)] || caixa.current.querySelector<HTMLElement>("h3");
    alvo?.focus({ preventScroll: true });
    foco.current = null;
  });

  function aoClicar(s: Sugestao, indice: number) {
    if (!incluir(s.texto)) return setAviso("Não foi possível salvar. A ficha ficou como estava.");
    setAviso("");
    foco.current = indice;
    if (estado.tipo === "pronto") setEstado({ ...estado, lista: estado.lista.filter((x) => x.texto !== s.texto) });
    aoIncluir?.();
  }

  return (
    <section className="profiles-section profiles-sugestoes" ref={caixa}>
      <h3 tabIndex={-1}>Atividades sugeridas pelas etapas</h3>
      <p className="profiles-note">{nota}</p>
      {!chave ? (
        <p className="profiles-note">Escolha os setores do cargo na ficha para ver as sugestões.</p>
      ) : estado.tipo === "carregando" ? (
        <p className="profiles-note" role="status">
          Buscando as etapas dos setores…
        </p>
      ) : estado.tipo === "sem-acesso" ? (
        <p className="profiles-note">{estado.texto}</p>
      ) : (
        <>
          {estado.falhou ? (
            <div className="profiles-error" role="alert">
              {"Alguns setores não responderam: " + estado.falhou + " "}
              <button className="btn secondary" type="button" onClick={() => setTentativa((n) => n + 1)}>
                Tentar de novo
              </button>
            </div>
          ) : null}
          {!estado.lista.length ? (
            <p className="profiles-note">
              Nenhuma sugestão nova: os setores ainda não têm etapas marcadas ou a ficha já tem todas.
            </p>
          ) : (
            estado.lista.map((s, i) => (
              <div key={s.texto} className="profiles-delivery profiles-sugestao">
                <span>
                  {s.texto}
                  <small className="profiles-note">{" · " + s.onde + " · " + s.etapa}</small>
                </span>
                <button
                  className="btn secondary"
                  type="button"
                  data-incluir=""
                  aria-label={"Incluir nas atividades primárias: " + s.texto}
                  onClick={() => aoClicar(s, i)}
                >
                  Incluir nas atividades primárias
                </button>
              </div>
            ))
          )}
        </>
      )}
      {aviso ? (
        <p className="profiles-error" role="alert">
          {aviso}
        </p>
      ) : null}
    </section>
  );
}
