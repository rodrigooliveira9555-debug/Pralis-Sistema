import { AgendaRegras as R, type DesempenhoPessoa, type DesempenhoResposta } from "@cicluz/shared";
import { useEffect, useState } from "react";
import { chamarApi } from "../../api/cliente";
import { CampoData } from "../../ds/Etapas";
import { Desenho, Nota, Quadro } from "../../ds/Pecas";
import { useSessao } from "../../sessao/sessao";
import { mensagemDe } from "./dados";
import { Pilulas } from "./pecas";

// Agenda › Desempenho em React (parte A7; era renderDesempenho de dist/agenda/rotina.js): o período (atalhos e datas) e um cartão por pessoa,
// com o % no prazo, a barra, os quatro indicadores e o apoio. O administrador vê a equipe; os outros, o seu (o servidor confere).

const RODA = "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18Z";
const PARTES = [
  { chave: "no-prazo", nome: "No prazo", icone: RODA + "M8 12l3 3 5-6", n: (p: DesempenhoPessoa) => p.noPrazo },
  {
    chave: "fora-prazo",
    nome: "Fora do prazo",
    icone: RODA + "M12 7v5l3 2",
    n: (p: DesempenhoPessoa) => p.foraDoPrazo,
  },
  {
    chave: "nao-feitas",
    nome: "Não feitas",
    icone: RODA + "M9 9l6 6M15 9l-6 6",
    n: (p: DesempenhoPessoa) => p.naoFeitas,
  },
  {
    chave: "em-aberto",
    nome: "Em aberto",
    icone: "M7 3h10M7 21h10M8 3c0 5 8 5 8 9s-8 4-8 9M16 3c0 5-8 5-8 9s8 4 8 9",
    n: (p: DesempenhoPessoa) => p.emAberto,
  },
];
const ATALHOS = [
  { id: "mes", texto: "Este mês" },
  { id: "anterior", texto: "Mês passado" },
  { id: "7", texto: "Últimos 7 dias" },
];
function periodoDe(atalho: string) {
  const hoje = R.isoData(new Date());
  const primeiro = hoje.slice(0, 8) + "01";
  if (atalho === "7") return { de: R.somarDias(hoje, -6), ate: hoje };
  if (atalho === "anterior") return { de: R.somarMeses(primeiro, -1), ate: R.somarDias(primeiro, -1) };
  return { de: primeiro, ate: R.somarDias(R.somarMeses(primeiro, 1), -1) };
}
export const minutosTexto = (m: number) =>
  m >= 60 ? Math.floor(m / 60) + " h" + (m % 60 ? " " + (m % 60) + " min" : "") : m + " min";
const iniciais = (nome: string) =>
  nome
    .split(/\s+/)
    .filter((x) => /^[A-Za-zÀ-ÿ]/.test(x))
    .slice(0, 2)
    .map((x) => (x[0] ?? "").toUpperCase())
    .join("") || "?";

export function Desempenho() {
  const administrador = useSessao().papel === "administrador";
  const [periodo, setPeriodo] = useState(() => ({ ...periodoDe("mes"), atalho: "mes" }));
  const [pessoas, setPessoas] = useState<DesempenhoPessoa[] | null>(null);
  const [erro, setErro] = useState("");
  const [leitura, setLeitura] = useState(0);
  const { de, ate } = periodo;
  useEffect(() => {
    if (!de || !ate) return;
    if (ate < de) return setErro("O fim do período deve ser depois do início.");
    let vale = true;
    setErro("");
    setPessoas(null);
    chamarApi<DesempenhoResposta>("/agenda/desempenho?de=" + de + "&ate=" + ate)
      .then((r) => vale && setPessoas(r.pessoas))
      .catch((e: unknown) => vale && setErro(mensagemDe(e)));
    return () => {
      vale = false;
    };
  }, [de, ate, leitura]);
  return (
    <div className="ag-desempenho">
      <Pilulas
        rotulo="Período"
        opcoes={ATALHOS}
        marcadas={[periodo.atalho]}
        aoTocar={(atalho) => setPeriodo({ ...periodoDe(atalho), atalho })}
      />
      <Quadro titulo={administrador ? "Desempenho da equipe" : "O seu desempenho"}>
        <CampoData rotulo="De" valor={de} aoMudar={(v) => setPeriodo({ de: v, ate, atalho: "" })} />
        <CampoData rotulo="Até" valor={ate} aoMudar={(v) => setPeriodo({ de, ate: v, atalho: "" })} />
      </Quadro>
      <div aria-live="polite" className="ag-desempenho-lista">
        {erro ? (
          <>
            <p className="aviso aviso-erro" role="alert">
              {erro}
            </p>
            {ate >= de ? (
              <button type="button" className="botao" onClick={() => setLeitura((n) => n + 1)}>
                Tentar de novo
              </button>
            ) : null}
          </>
        ) : !pessoas ? (
          <Nota>{de && ate ? "Carregando…" : "Informe as duas datas."}</Nota>
        ) : pessoas.length ? (
          pessoas.map((p) => <Cartao key={p.usuarioId} p={p} />)
        ) : (
          <p className="ag-vazio">Nada no período. Ninguém tinha compromisso como responsável nessas datas.</p>
        )}
      </div>
      <Nota>
        Conta os compromissos com data no período em que a pessoa é responsável. No prazo = concluído até o término do
        compromisso (sem término, até o fim do dia). Hora fora do expediente: só registro, não vai para a folha.
      </Nota>
    </div>
  );
}

function Cartao({ p }: { p: DesempenhoPessoa }) {
  const feitas = p.noPrazo + p.foraDoPrazo;
  const pct = feitas ? Math.round((p.noPrazo / feitas) * 100) : null;
  const folgas = p.diasForaSemExpediente;
  return (
    <section className="ag-pessoa-cartao" aria-label={p.nome}>
      <div className="ag-pessoa-topo">
        <span className="ag-avatar" aria-hidden="true">
          {iniciais(p.nome)}
        </span>
        <div>
          <h3>{p.nome}</h3>
          <small>{p.recebidas + (p.recebidas === 1 ? " compromisso recebido" : " compromissos recebidos")}</small>
        </div>
        <p className="ag-pct">
          <strong>{pct === null ? "—" : pct + "%"}</strong>
          <small>{pct === null ? "nada concluído" : "no prazo"}</small>
        </p>
      </div>
      <div
        className="ag-barra-prazo"
        role="img"
        aria-label={PARTES.map((x) => x.n(p) + " " + x.nome.toLowerCase()).join(", ")}
      >
        {PARTES.map((x) =>
          x.n(p) ? <span key={x.chave} className={"d-" + x.chave} style={{ flexGrow: x.n(p) }} /> : null,
        )}
      </div>
      <ul className="ag-indicadores">
        {PARTES.map((x) => (
          <li key={x.chave}>
            <span className={"ag-auto-icone d-" + x.chave}>
              <Desenho d={x.icone} tamanho={16} />
            </span>
            <strong>{x.n(p)}</strong>
            <small>{x.nome}</small>
          </li>
        ))}
      </ul>
      <dl className="ag-apoio">
        <div>
          <dt>Resposta média</dt>
          <dd>
            {p.tempoMedioRespostaHoras === null ? "—" : String(p.tempoMedioRespostaHoras).replace(".", ",") + " h"}
          </dd>
        </div>
        <div>
          <dt>Fora do expediente</dt>
          <dd>
            {minutosTexto(p.minutosForaExpediente) +
              (folgas ? " + " + folgas + (folgas === 1 ? " dia de folga" : " dias de folga") : "")}
          </dd>
        </div>
        {/* Separado pela remuneração escolhida (0018). Só registro: não vai para a folha. */}
        {Object.entries(p.minutosPorRemuneracao)
          .filter(([, m]) => m > 0)
          .map(([k, m]) => (
            <div key={k}>
              <dt>{"· " + R.nomeRemuneracao(k)}</dt>
              <dd>{minutosTexto(m)}</dd>
            </div>
          ))}
      </dl>
    </section>
  );
}
