import { AgendaDesempenho as D, AgendaRegras, type DesempenhoPessoa, type DesempenhoResposta } from "@cicluz/shared";
import { useCallback, useEffect, useState } from "react";
import { chamarApi, ErroApi } from "../api/cliente";
import { Tela } from "../moldura/Tela";
import { useSessao } from "../sessao/sessao";
import { CampoData } from "./patrimonio/campos";

// Agenda · Atividades › Desempenho (P-46 item 6; migração para React, 22/12/2026). A aba Desempenho da Agenda antiga abre esta tela.
// No prazo, fora do prazo, não feitas, em aberto, resposta média e hora fora do expediente (só relatório: não vai para a folha). Cada
// pessoa vê o seu; o administrador vê todos (quem decide é o servidor, GET /api/agenda/desempenho). Era a parte de baixo de
// dist/agenda/rotina.js, com os mesmos textos; as contas ficam em servidor/shared/src/agenda/desempenho.ts.
type Carga =
  | { situacao: "carregando" }
  | { situacao: "conferir"; mensagem: string }
  | { situacao: "erro"; mensagem: string }
  | { situacao: "pronta"; pessoas: DesempenhoPessoa[] };

const ICONES: Record<D.Parte, string> = {
  "no-prazo": "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18ZM8 12l3 3 5-6",
  "fora-prazo": "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18ZM12 7v5l3 2",
  "nao-feitas": "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18ZM9 9l6 6M15 9l-6 6",
  "em-aberto": "M7 3h10M7 21h10M8 3c0 5 8 5 8 9s-8 4-8 9M16 3c0 5-8 5-8 9s8 4 8 9",
};

/** O calendário do menu Agenda · Atividades (dist/agenda-menu.js), no lugar da sigla. */
function IconeAgenda() {
  return (
    <svg
      className="tela-selo-icone"
      viewBox="0 0 24 24"
      width="20"
      height="20"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <rect x="3" y="5" width="18" height="16" rx="2" />
      <path d="M7 3v4M17 3v4M3 11h18M7 15h3M14 15h3" />
    </svg>
  );
}

function Cartao({ p }: { p: DesempenhoPessoa }) {
  const pct = D.percentualNoPrazo(p);
  const partes = D.partes(p);
  const porRemuneracao = Object.entries(p.minutosPorRemuneracao || {}).filter(([, m]) => m > 0);
  return (
    <section className="bloco desempenho-cartao" aria-label={p.nome}>
      <div className="desempenho-cab">
        <div className="desempenho-quem">
          <span className="desempenho-avatar" aria-hidden="true">
            {D.iniciais(p.nome)}
          </span>
          <div className="desempenho-nome">
            <h3>{p.nome}</h3>
            <small>{D.textoRecebidas(p.recebidas)}</small>
          </div>
        </div>
        <div className="desempenho-pct">
          <b>{pct === null ? "—" : pct + "%"}</b>
          <small>{pct === null ? "nada concluído" : "no prazo"}</small>
        </div>
      </div>
      <div className="desempenho-barra" role="img" aria-label={D.descricaoDaBarra(p)}>
        {partes.map(([k, , n]) =>
          n ? <span key={k} className={"desempenho-parte d-" + k} style={{ flexGrow: n }} /> : null,
        )}
      </div>
      <ul className="desempenho-indicadores" aria-label={"Compromissos de " + p.nome}>
        {partes.map(([k, t, n]) => (
          <li key={k} className={"desempenho-indicador d-" + k}>
            <span className="desempenho-indicador-icone" aria-hidden="true">
              <svg viewBox="0 0 24 24" width="18" height="18">
                <path d={ICONES[k]} />
              </svg>
            </span>
            <b>{n}</b>
            <small>{t}</small>
          </li>
        ))}
      </ul>
      <dl className="desempenho-apoio">
        <div>
          <dt>Resposta média</dt>
          <dd>{D.textoRespostaMedia(p.tempoMedioRespostaHoras)}</dd>
        </div>
        <div>
          <dt>Fora do expediente</dt>
          <dd>{D.textoForaDoExpediente(p)}</dd>
        </div>
        {/* Separado pela remuneração escolhida no compromisso ou na atividade (0018). Só registro: não vai para a folha. */}
        {porRemuneracao.map(([k, m]) => (
          <div key={k}>
            <dt>{"· " + AgendaRegras.nomeRemuneracao(k)}</dt>
            <dd>{D.minutosTexto(m)}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

export function AgendaDesempenho() {
  const admin = useSessao().papel === "administrador";
  const [periodo, setPeriodo] = useState<D.Periodo & { atalho: D.Atalho | "" }>(() => ({
    ...D.periodoDoAtalho("mes"),
    atalho: "mes",
  }));
  const [carga, setCarga] = useState<Carga>({ situacao: "carregando" });

  const ler = useCallback(async (de: string, ate: string) => {
    const falta = D.conferirPeriodo({ de, ate });
    if (falta) return setCarga({ situacao: "conferir", mensagem: falta });
    setCarga({ situacao: "carregando" });
    try {
      const r = await chamarApi<DesempenhoResposta>(
        "/agenda/desempenho?de=" + encodeURIComponent(de) + "&ate=" + encodeURIComponent(ate),
      );
      setCarga({ situacao: "pronta", pessoas: r.pessoas });
    } catch (e) {
      setCarga({
        situacao: "erro",
        mensagem: e instanceof ErroApi || e instanceof Error ? e.message : "Não foi possível falar com o servidor.",
      });
    }
  }, []);
  useEffect(() => {
    void ler(periodo.de, periodo.ate);
  }, [ler, periodo.de, periodo.ate]);

  return (
    <Tela origem="agenda" selo={<IconeAgenda />} titulo="Desempenho" subtitulo="Agenda · Atividades">
      <section className="bloco" aria-label={admin ? "Desempenho da equipe" : "O seu desempenho"}>
        <h2 className="secao-titulo">{admin ? "Desempenho da equipe" : "O seu desempenho"}</h2>
        <div className="perfis-escala" role="radiogroup" aria-label="Período">
          {D.ATALHOS.map(([v, t]) => (
            <button
              key={v}
              type="button"
              role="radio"
              aria-checked={periodo.atalho === v}
              onClick={() => setPeriodo({ ...D.periodoDoAtalho(v), atalho: v })}
            >
              {t}
            </button>
          ))}
        </div>
        <div className="desempenho-datas">
          <CampoData rotulo="De" valor={periodo.de} aoMudar={(v) => setPeriodo({ ...periodo, de: v, atalho: "" })} />
          <CampoData rotulo="Até" valor={periodo.ate} aoMudar={(v) => setPeriodo({ ...periodo, ate: v, atalho: "" })} />
        </div>
      </section>
      <div className="desempenho-lista" aria-live="polite">
        {carga.situacao === "carregando" ? (
          <p className="texto-suave" role="status">
            Carregando…
          </p>
        ) : carga.situacao === "conferir" ? (
          <p className="aviso aviso-alerta" role="status">
            {carga.mensagem}
          </p>
        ) : carga.situacao === "erro" ? (
          <section className="bloco" aria-label="Não deu para carregar">
            <p className="aviso aviso-erro" role="alert">
              {carga.mensagem}
            </p>
            <button type="button" className="botao" onClick={() => void ler(periodo.de, periodo.ate)}>
              Tentar de novo
            </button>
          </section>
        ) : !carga.pessoas.length ? (
          <section className="bloco" aria-label="Nada no período">
            <h2 className="secao-titulo">Nada no período.</h2>
            <p className="texto-suave">Ninguém tinha compromisso como responsável nessas datas.</p>
          </section>
        ) : (
          carga.pessoas.map((p) => <Cartao key={p.usuarioId} p={p} />)
        )}
      </div>
      <p className="texto-suave">
        Conta os compromissos com data no período em que a pessoa é responsável. No prazo = concluído até o término do
        compromisso (sem término, até o fim do dia). Hora fora do expediente: só registro, não vai para a folha.
      </p>
    </Tela>
  );
}
