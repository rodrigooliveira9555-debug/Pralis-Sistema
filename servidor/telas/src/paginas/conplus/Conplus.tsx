import { Conplus as C } from "@cicluz/shared";
import { useCallback, useEffect, useRef, useState, type KeyboardEvent } from "react";
import { chamarApi, ErroApi } from "../../api/cliente";
import { Tela } from "../../moldura/Tela";
import { AbaAdmissao } from "./AbaAdmissao";
import { AbaCodigos } from "./AbaCodigos";
import { AbaColaboradores } from "./AbaColaboradores";
import { AbaEventos } from "./AbaEventos";
import { AbaLeitor } from "./AbaLeitor";
import { AbaRetorno } from "./AbaRetorno";
import { ProvedorConplus } from "./contexto";

// DES - API Dados Contábeis TNP / Contabilidade Conplus. Lugar: Saídas · Despesas › API (Marco, 27/11/2026; especificação do
// Rodrigo: "cada bloco tem Cadastros, Lançamentos e APIs"). Troca com o DP da ConPlus por arquivo, sem a API paga: o S2 gera
// o .txt que a ConPlus importa no Questor e lê o que volta. Códigos, contratos e eventos ficam no servidor (migration 0034).

const ABAS = [
  ["admissao", "Admissão"],
  ["eventos", "Eventos do mês"],
  ["leitor", "Ler arquivo"],
  ["codigos", "Códigos"],
  ["colaboradores", "Colaboradores"],
  ["retorno", "Retorno"],
] as const;
export type Aba = (typeof ABAS)[number][0];

type Estado =
  | { situacao: "carregando" }
  | { situacao: "pronta"; codigos: C.CodigosResposta }
  | { situacao: "erro"; mensagem: string; semAcesso: boolean };

export function Conplus() {
  const [estado, setEstado] = useState<Estado>({ situacao: "carregando" });

  const carregar = useCallback(async () => {
    try {
      setEstado({ situacao: "pronta", codigos: await chamarApi<C.CodigosResposta>("/conplus/codigos") });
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

  return (
    <Tela
      origem="despesas"
      titulo="DES - API Dados Contábeis TNP / Contabilidade Conplus"
      subtitulo="Troca com o DP da ConPlus por arquivo"
    >
      {estado.situacao === "carregando" ? (
        <p className="texto-suave" role="status">
          Carregando…
        </p>
      ) : estado.situacao === "erro" ? (
        <div className="aviso aviso-erro" role="alert">
          <p>
            {estado.semAcesso
              ? 'Você não tem acesso à área ConPlus. Peça a permissão "Trocar arquivos com a ConPlus" ao administrador.'
              : `${estado.mensagem} Confira a internet e tente de novo.`}
          </p>
          {estado.semAcesso ? null : (
            <button type="button" className="botao" onClick={() => void carregar()}>
              Tentar de novo
            </button>
          )}
        </div>
      ) : (
        <ProvedorConplus inicial={estado.codigos}>
          <Area />
        </ProvedorConplus>
      )}
    </Tela>
  );
}

function Area() {
  const [aba, setAba] = useState<Aba>("admissao");
  const [linhasParaAdmissao, setLinhasParaAdmissao] = useState<C.LinhaLida[] | null>(null);
  const refs = useRef(new Map<Aba, HTMLButtonElement>());

  function teclas(e: KeyboardEvent<HTMLDivElement>) {
    if (!["ArrowRight", "ArrowLeft", "Home", "End"].includes(e.key)) return;
    e.preventDefault();
    const i = ABAS.findIndex(([id]) => id === aba);
    const j =
      e.key === "Home"
        ? 0
        : e.key === "End"
          ? ABAS.length - 1
          : (i + (e.key === "ArrowRight" ? 1 : -1) + ABAS.length) % ABAS.length;
    const id = ABAS[j]?.[0] ?? "admissao";
    setAba(id);
    refs.current.get(id)?.focus();
  }

  return (
    <div className="bloco">
      <p className="aviso aviso-alerta conplus-faixa" role="note">
        <strong>ConPlus por arquivo.</strong> Na homologação ({C.CNPJ_HOMOLOGACAO}) só dados fictícios: o que é
        importado lá é gravado de verdade no Questor. Nada é enviado daqui: o arquivo é baixado e vai para a analista da
        ConPlus por e-mail, ao menos 24 horas antes da admissão.
      </p>
      <div className="conplus-abas" role="tablist" aria-label="Área ConPlus" onKeyDown={teclas}>
        {ABAS.map(([id, titulo]) => (
          <button
            key={id}
            ref={(no) => {
              if (no) refs.current.set(id, no);
            }}
            type="button"
            role="tab"
            id={`conplus-aba-${id}`}
            aria-selected={aba === id}
            aria-controls="conplus-painel"
            tabIndex={aba === id ? 0 : -1}
            className={"conplus-aba" + (aba === id ? " conplus-aba-ativa" : "")}
            onClick={() => setAba(id)}
          >
            {titulo}
          </button>
        ))}
      </div>
      <div id="conplus-painel" role="tabpanel" aria-labelledby={`conplus-aba-${aba}`} className="conplus-painel">
        {aba === "admissao" ? (
          <AbaAdmissao linhasLidas={linhasParaAdmissao} aoUsarLinhas={() => setLinhasParaAdmissao(null)} />
        ) : aba === "eventos" ? (
          <AbaEventos />
        ) : aba === "leitor" ? (
          <AbaLeitor
            aoLevarParaAdmissao={(linhas) => {
              setLinhasParaAdmissao(linhas);
              setAba("admissao");
            }}
          />
        ) : aba === "codigos" ? (
          <AbaCodigos />
        ) : aba === "colaboradores" ? (
          <AbaColaboradores />
        ) : (
          <AbaRetorno />
        )}
      </div>
    </div>
  );
}
