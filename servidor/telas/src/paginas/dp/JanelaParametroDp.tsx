import { definicaoParametroDp, type ParametroDpResposta, type ParametrosDpResposta } from "@cicluz/shared";
import { useState } from "react";
import { chamarApi, ErroApi } from "../../api/cliente";
import { Janela } from "../../componentes/Arvore";
import { Campo } from "../../componentes/Campos";
import { comUnidade, dataBr, situacaoVigencia } from "./parametros";

type Props = {
  item: ParametroDpResposta;
  hoje: string;
  podeEditar: boolean;
  aoFechar: () => void;
  aoAtualizar: (dados: ParametrosDpResposta) => void;
};

const mensagemDe = (erro: unknown) => {
  if (erro instanceof ErroApi && erro.codigo === "DP_PARAMETRO_DATA_REPETIDA")
    return "Já existe uma mudança nesta data. Escolha outra data.";
  return erro instanceof Error ? erro.message : "Não foi possível salvar. Tente de novo.";
};

// Janela de um parâmetro: o histórico primeiro e, para quem pode, a nova vigência embaixo (Cancelar · Salvar).
// Enter não salva (padrão das telas novas: nenhum campo dentro de <form>).
export function JanelaParametroDp({ item, hoje, podeEditar, aoFechar, aoAtualizar }: Props) {
  const def = definicaoParametroDp(item.chave);
  const [valor, setValor] = useState(String(item.atual.valor));
  const [desde, setDesde] = useState(hoje);
  const [motivo, setMotivo] = useState("");
  const [confirmando, setConfirmando] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  async function executar(acao: () => Promise<ParametrosDpResposta>, depois: () => void) {
    setOcupado(true);
    setErro(null);
    try {
      aoAtualizar(await acao());
      depois();
    } catch (e) {
      setErro(mensagemDe(e));
    } finally {
      setOcupado(false);
    }
  }

  function salvar() {
    const numero = Number(valor);
    if (valor.trim() === "" || !Number.isInteger(numero) || numero < def.minimo || numero > def.maximo) {
      setErro(`Use um número inteiro de ${def.minimo} a ${def.maximo}.`);
      return;
    }
    if (!desde || desde < hoje) {
      setErro("A nova vigência começa hoje ou depois: o passado não muda.");
      return;
    }
    if (motivo.trim().length < 3) {
      setErro("Diga o motivo da mudança.");
      return;
    }
    const corpo = { chave: item.chave, valor: numero, vigenteDesde: desde, motivo: motivo.trim() };
    void executar(() => chamarApi<ParametrosDpResposta>("/dp/parametros", { metodo: "POST", corpo }), aoFechar);
  }

  function cancelarAgendamento(vigenteDesde: string) {
    void executar(
      () =>
        chamarApi<ParametrosDpResposta>(`/dp/parametros/${encodeURIComponent(item.chave)}/${vigenteDesde}`, {
          metodo: "DELETE",
        }),
      () => setConfirmando(null),
    );
  }

  const rodape = podeEditar ? (
    <>
      <button type="button" className="botao" onClick={aoFechar}>
        Cancelar
      </button>
      <button type="button" className="botao botao-cheio" onClick={salvar} disabled={ocupado}>
        {ocupado ? "Salvando…" : "Salvar"}
      </button>
    </>
  ) : null;

  return (
    <Janela titulo={def.rotulo} aberta aoFechar={aoFechar} rodape={rodape}>
      <p className="texto-suave">
        {def.ajuda} Fonte: {def.fonte}.
        {def.contador ? " Confirmar o percentual com o contador antes de descontar." : ""}
      </p>

      <div className="bloco">
        <section aria-labelledby="dp-historico">
          <h3 id="dp-historico" className="secao-titulo">
            Histórico
          </h3>
          <ul className="lista" aria-label="Histórico">
            {item.historico.map((v) => {
              const agendada = v.vigenteDesde > hoje;
              return (
                <li key={v.vigenteDesde} className="item">
                  <div className="item-principal">
                    <strong>{comUnidade(v.valor, def.unidade)}</strong>
                    <small className={agendada ? "texto-alerta" : undefined}>
                      {situacaoVigencia(v.vigenteDesde, hoje, item.atual.vigenteDesde)}
                    </small>
                    <small>
                      {v.motivo} · {v.criadoPor} em {dataBr(v.criadoEm.slice(0, 10))}
                    </small>
                  </div>
                  {podeEditar && agendada ? (
                    <div className="item-acoes">
                      {confirmando === v.vigenteDesde ? (
                        <>
                          <button
                            type="button"
                            className="botao botao-perigo"
                            disabled={ocupado}
                            onClick={() => cancelarAgendamento(v.vigenteDesde)}
                          >
                            Sim, cancelar
                          </button>
                          <button type="button" className="botao" onClick={() => setConfirmando(null)}>
                            Manter
                          </button>
                        </>
                      ) : (
                        <button
                          type="button"
                          className="botao botao-perigo"
                          onClick={() => setConfirmando(v.vigenteDesde)}
                          aria-label={`Cancelar mudança de ${dataBr(v.vigenteDesde)}`}
                        >
                          Cancelar mudança
                        </button>
                      )}
                    </div>
                  ) : null}
                </li>
              );
            })}
            <li className="item">
              <div className="item-principal">
                <strong>{comUnidade(def.padrao, def.unidade)}</strong>
                <small>{item.atual.vigenteDesde ? "padrão antes da primeira mudança" : "padrão, valendo hoje"}</small>
                <small>{def.fonte}</small>
              </div>
            </li>
          </ul>
        </section>

        {podeEditar ? (
          <section aria-labelledby="dp-nova">
            <h3 id="dp-nova" className="secao-titulo">
              Nova vigência
            </h3>
            <div className="campo-linha">
              <Campo rotulo={`Valor (${def.unidade})`} dica={`De ${def.minimo} a ${def.maximo}`}>
                {(p) => (
                  <input
                    {...p}
                    type="number"
                    inputMode="numeric"
                    min={def.minimo}
                    max={def.maximo}
                    step={1}
                    value={valor}
                    onChange={(e) => setValor(e.target.value)}
                  />
                )}
              </Campo>
              <Campo rotulo="A partir de" dica="Hoje ou depois: o passado não muda">
                {(p) => (
                  <input {...p} type="date" min={hoje} value={desde} onChange={(e) => setDesde(e.target.value)} />
                )}
              </Campo>
            </div>
            <Campo rotulo="Motivo" dica="Ex.: convenção coletiva 2027">
              {(p) => (
                <textarea {...p} rows={2} maxLength={300} value={motivo} onChange={(e) => setMotivo(e.target.value)} />
              )}
            </Campo>
          </section>
        ) : null}
      </div>

      {erro ? (
        <p className="aviso aviso-erro" role="alert">
          {erro}
        </p>
      ) : null}
    </Janela>
  );
}
