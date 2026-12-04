import {
  definicaoParametroDp,
  GRUPOS_PARAMETRO_DP,
  type ChaveParametroDp,
  type ParametroDpResposta,
  type ParametrosDpResposta,
} from "@cicluz/shared";
import { useCallback, useEffect, useState } from "react";
import { chamarApi, ErroApi } from "../../api/cliente";
import { Tela } from "../../moldura/Tela";
import { JanelaParametroDp } from "./JanelaParametroDp";
import { comUnidade, dataBr } from "./parametros";

// DES - Parâmetros do DP (Gestão de Pessoas, bloco 02): o que vale hoje para ponto, aviso de ausência, reincidência e
// uniformes. Fica em DES › Cadastros Geral Colaboradores ("Gestão de Pessoas fica dentro de DES", especificação do
// Rodrigo de 03/12/2026). Mudar é sempre uma vigência nova, na janela de cada parâmetro: histórico primeiro, lançamento
// embaixo (DESIGN_SYSTEM, "Telas de lançamento do colaborador").

type Estado =
  | { situacao: "carregando" }
  | { situacao: "pronta"; dados: ParametrosDpResposta }
  | { situacao: "erro"; mensagem: string; semAcesso: boolean };

export function ParametrosDp() {
  const [estado, setEstado] = useState<Estado>({ situacao: "carregando" });
  const [aberto, setAberto] = useState<ChaveParametroDp | null>(null);

  const carregar = useCallback(async () => {
    try {
      setEstado({ situacao: "pronta", dados: await chamarApi<ParametrosDpResposta>("/dp/parametros") });
    } catch (erro) {
      setEstado({
        situacao: "erro",
        mensagem: erro instanceof Error ? erro.message : "Não foi possível falar com o servidor.",
        semAcesso: erro instanceof ErroApi && erro.status === 403,
      });
    }
  }, []);

  useEffect(() => {
    void carregar();
  }, [carregar]);

  const dados = estado.situacao === "pronta" ? estado.dados : null;
  const escolhido = dados?.parametros.find((p) => p.chave === aberto) ?? null;

  return (
    <Tela origem="despesas" titulo="DES - Parâmetros do DP" subtitulo="Tolerâncias, avisos, reincidência e uniformes">
      {estado.situacao === "carregando" ? (
        <p className="texto-suave" role="status">
          Carregando…
        </p>
      ) : estado.situacao === "erro" ? (
        <div className="aviso aviso-erro" role="alert">
          <p>
            {estado.semAcesso
              ? 'Você não tem acesso aos parâmetros do DP. Peça a permissão "Ver colaboradores" ao administrador.'
              : `${estado.mensagem} Confira a internet e tente de novo.`}
          </p>
          {estado.semAcesso ? null : (
            <button type="button" className="botao" onClick={() => void carregar()}>
              Tentar de novo
            </button>
          )}
        </div>
      ) : (
        <div className="bloco">
          <p className="texto-suave">
            Cada valor vale a partir de uma data. Mudar cria uma vigência nova e não altera o que já passou.
          </p>
          {GRUPOS_PARAMETRO_DP.map(([grupo, titulo]) => (
            <section key={grupo} aria-labelledby={`grupo-${grupo}`}>
              <h2 id={`grupo-${grupo}`} className="secao-titulo">
                {titulo}
              </h2>
              <ul className="lista" aria-label={titulo}>
                {estado.dados.parametros
                  .filter((p) => definicaoParametroDp(p.chave).grupo === grupo)
                  .map((item) => (
                    <LinhaParametro
                      key={item.chave}
                      item={item}
                      podeEditar={estado.dados.podeEditar}
                      abrir={() => setAberto(item.chave)}
                    />
                  ))}
              </ul>
            </section>
          ))}
        </div>
      )}

      {escolhido && dados ? (
        <JanelaParametroDp
          item={escolhido}
          hoje={dados.hoje}
          podeEditar={dados.podeEditar}
          aoFechar={() => setAberto(null)}
          aoAtualizar={(novos) => setEstado({ situacao: "pronta", dados: novos })}
        />
      ) : null}
    </Tela>
  );
}

function LinhaParametro({
  item,
  podeEditar,
  abrir,
}: {
  item: ParametroDpResposta;
  podeEditar: boolean;
  abrir: () => void;
}) {
  const def = definicaoParametroDp(item.chave);
  return (
    <li className="item">
      <div className="item-principal">
        <strong>{def.rotulo}</strong>
        <small>{def.ajuda}</small>
      </div>
      <div className="parametro-dp-valor">
        <strong>{comUnidade(item.atual.valor, def.unidade)}</strong>
        <small>{item.atual.vigenteDesde ? `desde ${dataBr(item.atual.vigenteDesde)}` : `padrão · ${def.fonte}`}</small>
        {item.proxima ? (
          <small className="texto-alerta">
            Muda para {comUnidade(item.proxima.valor, def.unidade)} em {dataBr(item.proxima.vigenteDesde)}
          </small>
        ) : null}
        {def.contador ? <small className="texto-alerta">Validar com o contador</small> : null}
      </div>
      <div className="item-acoes">
        <button
          type="button"
          className="botao"
          onClick={abrir}
          aria-label={`${podeEditar ? "Mudar" : "Histórico de"} ${def.rotulo}`}
        >
          {podeEditar ? "Mudar" : "Histórico"}
        </button>
      </div>
    </li>
  );
}
