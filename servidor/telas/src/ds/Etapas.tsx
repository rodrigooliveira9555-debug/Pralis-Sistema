import { useEffect, useId, useRef, useState, type CSSProperties } from "react";
import { ddmmaaDeIso, isoDeDDMMAA, mascaraData } from "./data";
import { Desenho, ICONE, Linha, Redondo } from "./Pecas";

// Peças do Design System em React (parte 1): o campo de data (DD/MM/AA) e o cartão de etapas com o anel (o do Novo cliente e do Modelo de
// preenchimento: colado na faixa do cabeçalho, canto 30, "Etapa n de N", "Fixo", Agora / título / Próxima, o anel do andamento, os números
// das etapas e "Revisão no fim").

/**
 * Campo de data na linha: digita-se DD/MM/AA (as barras entram sozinhas) ou escolhe-se no calendário do redondo. Devolve AAAA-MM-DD, ou ""
 * enquanto a data não estiver completa e certa. A data errada mostra o aviso embaixo, como os campos do site.
 */
export function CampoData({
  rotulo,
  valor,
  aoMudar,
  obrigatorio,
}: {
  rotulo: string;
  valor: string;
  aoMudar: (iso: string) => void;
  obrigatorio?: boolean | undefined;
}) {
  const id = useId();
  const [texto, setTexto] = useState(() => ddmmaaDeIso(valor));
  const calendario = useRef<HTMLInputElement | null>(null);
  // A última data certa do campo: quem a altera digitando fica com o século dela.
  const referencia = useRef(valor);
  useEffect(() => {
    if (valor) referencia.current = valor;
    // O valor mudou por fora (ex.: o calendário): o texto acompanha.
    if (isoDeDDMMAA(texto, valor) !== valor && (valor || texto.length === 8)) setTexto(ddmmaaDeIso(valor));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [valor]);
  const errada = texto.length === 8 && !isoDeDDMMAA(texto);
  return (
    <>
      <Linha
        icone={ICONE.calendario}
        rotulo={rotulo}
        obrigatorio={obrigatorio}
        id={id}
        acao={
          <Redondo
            rotulo={rotulo + ": abrir o calendário"}
            d={ICONE.calendario}
            aoTocar={() => {
              const c = calendario.current;
              if (!c) return;
              if (typeof c.showPicker === "function") c.showPicker();
              else c.click();
            }}
          />
        }
      >
        <input
          id={id}
          className="ds-entrada"
          inputMode="numeric"
          placeholder="DD/MM/AA"
          maxLength={8}
          value={texto}
          aria-invalid={errada || undefined}
          onChange={(e) => {
            const t = mascaraData(e.target.value);
            setTexto(t);
            aoMudar(isoDeDDMMAA(t, referencia.current) ?? "");
          }}
        />
        <input
          ref={calendario}
          className="ds-calendario-escondido"
          type="date"
          tabIndex={-1}
          aria-hidden="true"
          value={valor}
          onChange={(e) => {
            setTexto(ddmmaaDeIso(e.target.value));
            aoMudar(e.target.value);
          }}
        />
      </Linha>
      {errada ? (
        <p className="ds-aviso-campo" role="alert">
          Data que não existe. Confira o dia e o mês.
        </p>
      ) : null}
    </>
  );
}

/** Cartão de etapas com o anel. A etapa atual vem de fora (0, 1, 2…); tocar num número vai àquela etapa. */
export function CartaoEtapas({
  etapas,
  atual,
  aoIr,
  rodape = "Revisão no fim",
}: {
  etapas: string[];
  atual: number;
  aoIr: (i: number) => void;
  rodape?: string;
}) {
  const [fixo, setFixo] = useState(true);
  const total = etapas.length;
  const andamento = Math.round(((atual + 1) / total) * 100);
  const proxima = etapas[atual + 1];
  return (
    <div className={"ds-etapas-wrap" + (fixo ? " ds-etapas-fixo" : "")}>
      <div className="ds-etapas">
        <div className="ds-etapas-topo">
          <span className="ds-etapas-selo">
            <span className="ds-etapas-selo-bola">
              <Desenho d={ICONE.relogio} tamanho={14} />
            </span>
            {"Etapa " + (atual + 1) + " de " + total}
          </span>
          <button
            type="button"
            className="ds-etapas-fixar"
            aria-pressed={fixo}
            aria-label={fixo ? "Soltar o cartão (rola com a tela)" : "Fixar o cartão no alto"}
            onClick={() => setFixo(!fixo)}
          >
            <span className="ds-etapas-selo-bola">
              <Desenho d={ICONE.fixar} tamanho={14} />
            </span>
            {fixo ? "Fixo" : "Solto"}
          </button>
        </div>
        <div className="ds-etapas-meio">
          <div className="ds-etapas-texto">
            <small>Agora</small>
            <strong>{etapas[atual]}</strong>
            <small>{proxima ? "Próxima: " + proxima : "Última etapa"}</small>
          </div>
          <div
            className="ds-etapas-anel"
            role="img"
            aria-label={andamento + "% do cadastro"}
            style={{ "--andamento": andamento + "%" } as CSSProperties}
          >
            <span>{andamento + "%"}</span>
          </div>
        </div>
        <div className="ds-etapas-rodape">
          <ol className="ds-etapas-passos">
            {etapas.map((nome, i) => (
              <li key={nome}>
                <button
                  type="button"
                  className={"ds-etapas-num" + (i === atual ? " atual" : "")}
                  title={nome}
                  aria-current={i === atual ? "step" : undefined}
                  aria-label={"Etapa " + (i + 1) + ": " + nome + (i === atual ? " (atual)" : "")}
                  onClick={() => aoIr(i)}
                >
                  {i + 1}
                </button>
              </li>
            ))}
          </ol>
          <span className="ds-etapas-fim">{rodape}</span>
        </div>
      </div>
    </div>
  );
}
