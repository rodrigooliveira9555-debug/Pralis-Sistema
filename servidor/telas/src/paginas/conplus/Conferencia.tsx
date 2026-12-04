import { Conplus } from "@cicluz/shared";

// O resultado da conferência de um arquivo (o mesmo na Admissão, nos Eventos e no Ler arquivo): situação, problemas que
// levam ao campo, avisos e a prévia das linhas.

type Props = {
  conferencia: Conplus.Conferencia;
  /** A admissão gerada é idêntica ao modelo aceito pela ConPlus? */
  igualAoModelo?: boolean;
  aoEscolher?: (apontamento: Conplus.Apontamento) => void;
};

export function Conferencia({ conferencia, igualAoModelo, aoEscolher }: Props) {
  const { erros, avisos } = conferencia;
  return (
    <div className="conplus-conferencia">
      <p className={"aviso " + (erros.length ? "aviso-erro" : "aviso-ok")} role="status">
        {erros.length
          ? `${erros.length} ${erros.length === 1 ? "problema" : "problemas"} para corrigir antes de baixar.`
          : "Pronto para baixar: nenhum problema."}
        {avisos.length ? ` ${avisos.length} ${avisos.length === 1 ? "aviso" : "avisos"} para conferir.` : ""}
        {igualAoModelo ? " Idêntico ao modelo aceito pela ConPlus." : ""}
      </p>
      {erros.length ? <ListaApontamentos itens={erros} tom="erro" aoEscolher={aoEscolher} /> : null}
      {avisos.length ? <ListaApontamentos itens={avisos} tom="alerta" aoEscolher={aoEscolher} /> : null}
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
  return (
    <ul className={"conplus-apontamentos conplus-apontamentos-" + tom}>
      {itens.slice(0, 60).map((a, i) => {
        const texto = `Linha ${a.linha || "—"}${a.registro ? " · " + a.registro : ""}${a.campo ? " · " + a.campo : ""}: ${a.msg}`;
        return (
          <li key={i}>
            {aoEscolher && a.coluna ? (
              <button type="button" className="link" onClick={() => aoEscolher(a)}>
                {texto}
              </button>
            ) : (
              texto
            )}
          </li>
        );
      })}
      {itens.length > 60 ? <li>… e mais {itens.length - 60}.</li> : null}
    </ul>
  );
}

/** As linhas do arquivo, uma por linha, como vão no .txt. */
export function Previa({ linhas }: { linhas: readonly string[] }) {
  if (!linhas.length) return null;
  return (
    <div className="conplus-previa">
      <p className="rotulo-forte">Prévia do arquivo ({linhas.length === 1 ? "1 linha" : `${linhas.length} linhas`})</p>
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
    </div>
  );
}
