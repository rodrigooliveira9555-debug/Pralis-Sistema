import { Conplus } from "@cicluz/shared";
import { useEffect, useId, useState } from "react";

// O resultado da conferência de um arquivo (o mesmo na Admissão, nos Eventos e no Ler arquivo). Marco, 04/12/2026: a
// lista inteira aberta ("72 problemas") era grande demais e assustava. Agora é uma linha de situação e, quando há o que
// ajustar, o botão "Ver quais", que abre a lista compacta; cada item leva ao campo.

type Props = {
  conferencia: Conplus.Conferencia;
  /** A admissão gerada é idêntica ao modelo aceito pela ConPlus? */
  igualAoModelo?: boolean | undefined;
  aoEscolher?: ((apontamento: Conplus.Apontamento) => void) | undefined;
  /** Nada preenchido ainda: só a frase neutra, sem contar pendência. */
  semDados?: boolean | undefined;
  /** A lista já começa aberta (ex.: arquivo lido, em que a conferência é o assunto). */
  abertaDeInicio?: boolean | undefined;
  /** Cada vez que o número muda, a lista abre (ex.: tentou baixar com pendência). */
  pedidoParaAbrir?: number | undefined;
};

/** O nome do campo como aparece no formulário ("Termo de consentimento"), não o técnico do layout. */
function nomeDoCampo(a: Conplus.Apontamento): string {
  if (a.coluna && Conplus.ehRegistro(a.registro)) {
    const c = Conplus.colunas(a.registro).find((x) => x.n === a.coluna);
    if (c?.rotulo || c?.campo) return c.rotulo || c.campo;
  }
  return a.campo || (a.linha ? "Linha " + a.linha : "Arquivo");
}

const plural = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`;

export function Conferencia({
  conferencia,
  igualAoModelo,
  aoEscolher,
  semDados,
  abertaDeInicio,
  pedidoParaAbrir,
}: Props) {
  const { erros, avisos } = conferencia;
  const [aberta, setAberta] = useState(Boolean(abertaDeInicio));
  const idLista = useId();
  useEffect(() => {
    if (pedidoParaAbrir) setAberta(true);
  }, [pedidoParaAbrir]);

  const total = erros.length + avisos.length;
  let tom: "neutro" | "pendente" | "ok";
  let titulo: string;
  let detalhe = "";
  if (semDados) {
    tom = "neutro";
    titulo = "Nada para conferir ainda";
    detalhe = "Preencha o formulário: a conferência acompanha.";
  } else if (erros.length) {
    tom = "pendente";
    titulo = plural(erros.length, "pendência", "pendências") + " antes de baixar";
    if (avisos.length) detalhe = plural(avisos.length, "aviso", "avisos") + " para conferir.";
  } else {
    tom = "ok";
    titulo = "Pronto para baixar";
    detalhe = [
      igualAoModelo ? "Idêntico ao modelo aceito pela ConPlus." : "",
      avisos.length ? plural(avisos.length, "aviso", "avisos") + " para conferir." : "",
    ]
      .filter(Boolean)
      .join(" ");
  }
  const temLista = !semDados && total > 0;

  return (
    <div className="conplus-conferencia">
      <div className={"conplus-situacao conplus-situacao-" + tom}>
        <p className="conplus-situacao-texto" role="status">
          <strong>{titulo}</strong>
          {detalhe ? <span>{detalhe}</span> : null}
        </p>
        {temLista ? (
          <button
            type="button"
            className="botao conplus-situacao-botao"
            aria-expanded={aberta}
            aria-controls={idLista}
            onClick={() => setAberta((a) => !a)}
          >
            {aberta ? "Esconder" : "Ver quais"}
          </button>
        ) : null}
      </div>
      {temLista && aberta ? (
        <div id={idLista} className="conplus-pendencias">
          <ListaApontamentos itens={erros} tom="erro" aoEscolher={aoEscolher} />
          <ListaApontamentos itens={avisos} tom="alerta" aoEscolher={aoEscolher} />
        </div>
      ) : null}
    </div>
  );
}

function ListaApontamentos({
  itens,
  tom,
  aoEscolher,
}: {
  itens: readonly Conplus.Apontamento[];
  tom: "erro" | "alerta";
  aoEscolher?: ((a: Conplus.Apontamento) => void) | undefined;
}) {
  if (!itens.length) return null;
  return (
    <ul className={"conplus-apontamentos conplus-apontamentos-" + tom}>
      {itens.map((a, i) => {
        const conteudo = (
          <>
            <span className="conplus-apontamento-onde">
              {a.registro || "—"}
              {a.coluna ? " · " + a.coluna : ""}
            </span>
            <span className="conplus-apontamento-campo">{nomeDoCampo(a)}</span>
            <span className="conplus-apontamento-msg">{a.msg}</span>
          </>
        );
        return (
          <li key={i}>
            {aoEscolher && a.coluna ? (
              <button
                type="button"
                className="conplus-apontamento"
                title="Ir até o campo"
                onClick={() => aoEscolher(a)}
              >
                {conteudo}
              </button>
            ) : (
              <div className="conplus-apontamento">{conteudo}</div>
            )}
          </li>
        );
      })}
    </ul>
  );
}

/** As linhas do arquivo, uma por linha, como vão no .txt. Fica fechada: quem quer ver, abre. */
export function Previa({ linhas }: { linhas: readonly string[] }) {
  if (!linhas.length) return null;
  return (
    <details className="conplus-previa">
      <summary>Ver o arquivo ({linhas.length === 1 ? "1 linha" : `${linhas.length} linhas`})</summary>
      <ol className="conplus-previa-linhas">
        {linhas.map((l, i) => {
          const reg = l.charAt(0);
          // O ";" a mais no fim (aceito pela ConPlus, como no exemplo da linha E) não é coluna.
          const total = l.split(";").length - (l.endsWith(";") ? 1 : 0);
          return (
            <li key={i}>
              <span className="conplus-previa-meta">
                {reg} · {total} colunas
                {Conplus.ehRegistro(reg) ? ` / ${Conplus.totalDeColunas(reg)}` : ""}
              </span>
              <code>{l}</code>
            </li>
          );
        })}
      </ol>
    </details>
  );
}
