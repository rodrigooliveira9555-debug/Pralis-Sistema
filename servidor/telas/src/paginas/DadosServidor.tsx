import { Projecoes } from "@cicluz/shared";
import { useCallback, useEffect, useState } from "react";
import { chamarApi, ErroApi } from "../api/cliente";
import { Tela } from "../moldura/Tela";
import { useSessao } from "../sessao/sessao";
import { Secao } from "./produto/Partes";

// Configurações › Usuários › Dados no Servidor (migração para React, entrega 17, 21/12/2026). Só o administrador: cada assunto gravado
// pelo site vira tabelas no banco; aqui aparece se está em dia ou o que corrigir. Era dist/acessos/dados.js, com os mesmos textos.
type Carga =
  | { situacao: "carregando" }
  | { situacao: "erro"; mensagem: string }
  | { situacao: "pronta"; linhas: Projecoes.LinhaDaTela[] };

const ETIQUETA: Record<Projecoes.LinhaDaTela["situacao"], [string, string]> = {
  em_dia: ["etiqueta etiqueta-ok", "Em dia"],
  corrigir: ["etiqueta etiqueta-erro", "Precisa de correção"],
  sem_dados: ["etiqueta", "Sem dados ainda"],
};

export function DadosServidor() {
  const perfil = useSessao();
  const admin = perfil.papel === "administrador";
  const [carga, setCarga] = useState<Carga>({ situacao: "carregando" });

  const ler = useCallback(async () => {
    setCarga({ situacao: "carregando" });
    try {
      const d = await chamarApi<Projecoes.ProjecoesResposta>("/projecoes");
      setCarga({ situacao: "pronta", linhas: Projecoes.linhasDaTela(d.assuntos) });
    } catch (e) {
      setCarga({
        situacao: "erro",
        mensagem: e instanceof ErroApi || e instanceof Error ? e.message : "Não foi possível falar com o servidor.",
      });
    }
  }, []);
  useEffect(() => {
    if (admin) void ler();
  }, [admin, ler]);

  return (
    <Tela origem="configuracoes" titulo="Dados no Servidor" subtitulo="Situação de cada assunto gravado">
      {!admin ? (
        <Secao titulo="Só o administrador">
          <p className="texto-suave">A situação dos dados no servidor é acompanhada pelo administrador.</p>
        </Secao>
      ) : carga.situacao === "carregando" ? (
        <p className="texto-suave" role="status">
          Carregando…
        </p>
      ) : carga.situacao === "erro" ? (
        <Secao titulo="Não deu para carregar">
          <p className="aviso aviso-erro" role="alert">
            {carga.mensagem}
          </p>
          <button type="button" className="botao" onClick={() => void ler()}>
            Tentar de novo
          </button>
        </Secao>
      ) : (
        <Secao
          titulo={`Assuntos (${carga.linhas.length})`}
          sub='Cada assunto vira tabelas no banco a cada gravação. "Precisa de correção" diz o que ajustar na tela; o dado da tela continua salvo.'
        >
          <ul className="lista" aria-label="Assuntos">
            {carga.linhas.map((l) => (
              <li key={l.assunto} className="item">
                <div className="item-principal">
                  <strong>{l.nome}</strong>
                  {l.mensagem ? <small>{l.mensagem}</small> : null}
                </div>
                <div className="item-acoes">
                  <span className={ETIQUETA[l.situacao][0]}>{ETIQUETA[l.situacao][1]}</span>
                </div>
              </li>
            ))}
          </ul>
        </Secao>
      )}
    </Tela>
  );
}
