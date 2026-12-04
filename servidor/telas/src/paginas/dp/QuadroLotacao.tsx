import { diaNegocio, type PostosDpResposta } from "@cicluz/shared";
import { useCallback, useEffect, useMemo, useState } from "react";
import { chamarApi, ErroApi } from "../../api/cliente";
import { Tela } from "../../moldura/Tela";
import { lerAparelho, montarQuadro, type LinhaLotacao } from "./lotacao";

// DES - Quadro de Lotação (Gestão de Pessoas, bloco 03b): vagas previstas × pessoas, por posto (cargo + horário no lugar).
// Fica em DES › Relatórios (decisão do Marco, 03/12/2026: é relatório; as vagas se mudam no Organograma Multifuncional, P-62).
// O previsto vem do servidor; o ocupado, das pessoas deste aparelho até o bloco 04.

type Estado =
  | { situacao: "carregando" }
  | { situacao: "pronta"; dados: PostosDpResposta }
  | { situacao: "erro"; mensagem: string; semAcesso: boolean };

const ROTULO: Record<LinhaLotacao["situacao"], (d: number) => string> = {
  completo: () => "Completo",
  falta: (d) => `Falta ${d}`,
  acima: (d) => `${d} acima`,
  "sem-vaga": () => "Sem vaga prevista",
};

export function QuadroLotacao() {
  const [estado, setEstado] = useState<Estado>({ situacao: "carregando" });

  const carregar = useCallback(async () => {
    setEstado({ situacao: "carregando" });
    try {
      setEstado({ situacao: "pronta", dados: await chamarApi<PostosDpResposta>("/dp/postos") });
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

  const aparelho = useMemo(() => lerAparelho(window.localStorage, diaNegocio(new Date())), []);
  const quadro = useMemo(
    () =>
      estado.situacao === "pronta"
        ? montarQuadro(estado.dados.lugares, estado.dados.postos, aparelho.pessoas ?? [], aparelho.horarioAtual)
        : null,
    [estado, aparelho],
  );

  return (
    <Tela origem="despesas" titulo="DES - Quadro de Lotação" subtitulo="Vagas previstas e pessoas em cada posto">
      {estado.situacao === "carregando" ? (
        <p className="texto-suave" role="status">
          Carregando…
        </p>
      ) : estado.situacao === "erro" ? (
        <div className="aviso aviso-erro" role="alert">
          <p>
            {estado.semAcesso
              ? 'Você não tem acesso ao quadro de lotação. Peça a permissão "Ver colaboradores" ao administrador.'
              : `${estado.mensagem} Confira a internet e tente de novo.`}
          </p>
          {estado.semAcesso ? null : (
            <button type="button" className="botao" onClick={() => void carregar()}>
              Tentar de novo
            </button>
          )}
        </div>
      ) : quadro ? (
        <div className="bloco">
          {estado.dados.situacao.situacao === "falha" ? (
            <p className="aviso aviso-alerta" role="status">
              Os lugares no servidor estão na última versão boa: {estado.dados.situacao.mensagem}
            </p>
          ) : null}
          {aparelho.pessoas === null ? (
            <p className="aviso aviso-alerta" role="status">
              Este aparelho não tem o cadastro de colaboradores: as pessoas aparecem como 0.
            </p>
          ) : null}

          <section aria-labelledby="lotacao-resumo" className="lotacao-resumo">
            <h2 id="lotacao-resumo" className="secao-titulo">
              Resumo
            </h2>
            <ul className="lotacao-numeros">
              <Numero rotulo="Vagas previstas" valor={quadro.resumo.previstas} />
              <Numero rotulo="Pessoas" valor={quadro.resumo.ocupadas} />
              <Numero rotulo="Faltam" valor={quadro.resumo.faltam} alerta={quadro.resumo.faltam > 0} />
              <Numero rotulo="Acima do previsto" valor={quadro.resumo.acima} alerta={quadro.resumo.acima > 0} />
            </ul>
            <p className="texto-suave">
              As vagas se mudam no DES - Organograma Multifuncional, na janela do cargo. As pessoas vêm do cadastro de
              colaboradores deste aparelho.
            </p>
          </section>

          {quadro.grupos.length === 0 ? (
            <p className="texto-suave">
              Nenhum cargo vinculado a setor ou local. Vincule no DES - Organograma Multifuncional.
            </p>
          ) : (
            quadro.grupos.map((grupo) => (
              <section key={grupo.lugar.id} aria-labelledby={`lugar-${grupo.lugar.id}`}>
                <h2 id={`lugar-${grupo.lugar.id}`} className="secao-titulo">
                  {grupo.caminho}
                </h2>
                <ul className="lista" aria-label={grupo.caminho}>
                  {grupo.linhas.map((linha) => (
                    <LinhaPosto key={linha.posto.id} linha={linha} />
                  ))}
                </ul>
              </section>
            ))
          )}
        </div>
      ) : null}
    </Tela>
  );
}

function Numero({ rotulo, valor, alerta = false }: { rotulo: string; valor: number; alerta?: boolean }) {
  return (
    <li className={alerta ? "lotacao-numero lotacao-numero-alerta" : "lotacao-numero"}>
      <strong>{valor}</strong>
      <small>{rotulo}</small>
    </li>
  );
}

function LinhaPosto({ linha }: { linha: LinhaLotacao }) {
  const { posto, ocupadas, situacao, diferenca } = linha;
  const previstas = posto.vagasPrevistas;
  const fracao = previstas === 0 ? (ocupadas > 0 ? 1 : 0) : Math.min(1, ocupadas / previstas);
  const descricao = `${ocupadas} de ${previstas} ${previstas === 1 ? "vaga ocupada" : "vagas ocupadas"}`;
  return (
    <li className="item">
      <div className="item-principal">
        <strong>{posto.cargoNome ?? "Cargo fora do cadastro"}</strong>
        <small>{posto.horarioNome ?? "Sem horário / escala"}</small>
      </div>
      <div className="lotacao-valor">
        <strong>
          {ocupadas} de {previstas}
        </strong>
        <span className="lotacao-medidor" data-situacao={situacao} role="img" aria-label={descricao}>
          <span style={{ transform: `scaleX(${fracao})` }} />
        </span>
        <span
          className={
            situacao === "completo"
              ? "etiqueta etiqueta-ok"
              : situacao === "sem-vaga"
                ? "etiqueta"
                : "etiqueta etiqueta-alerta"
          }
        >
          {ROTULO[situacao](diferenca)}
        </span>
      </div>
    </li>
  );
}
