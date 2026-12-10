import type { ReactNode } from "react";
import { montarQuadro, ocupadasPorPosto, type LinhaLotacao } from "@cicluz/shared/dp/lotacao.ts";
import type { ColaboradorResumo } from "@cicluz/shared/dp/colaboradores.ts";
import type { PostosDpResposta } from "@cicluz/shared/dp/postos.ts";
import { site } from "../../site/globais.ts";

// DES - Quadro de Lotação (antes dist/dp/quadro-lotacao.js): só leitura, vagas previstas × pessoas em cada posto (cargo + horário
// no lugar). Mesmo HTML das peças de dist/compras/ui.js (secao, linhaLista, pontaDaLista, nota, vazio). As regras são as do pacote
// shared (montarQuadro), sem a cópia gerada que a tela antiga usava. "Ver ficha" abre a Ficha de Cargos na vaga.

export type EstadoQuadro =
  | { tipo: "carregando" }
  | { tipo: "falha"; semAcesso: boolean; erro: string }
  | { tipo: "pronto"; postos: PostosDpResposta; pessoas: { colaboradores: ColaboradorResumo[] } };

const NOTA =
  "As vagas se mudam no DES - Organograma Multifuncional, na janela do cargo. As pessoas são os colaboradores ativos de cada posto (DES - Simples Colaborador).";
const SEM_ACESSO = 'Você não tem acesso ao quadro de lotação. Peça a permissão "Ver colaboradores" ao administrador.';
const ROTULO: Record<LinhaLotacao["situacao"], (d: number) => string> = {
  completo: () => "Completo",
  falta: (d) => "Falta " + d,
  acima: (d) => d + " acima",
  "sem-vaga": () => "Sem vaga prevista",
};

const Icone = () => (
  <span className="compras-linha-icone">
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <circle cx="8" cy="7" r="3" />
      <path d="M2 20v-1a6 6 0 0 1 12 0v1M16 9h5M16 13h5M16 17h3" />
    </svg>
  </span>
);

/** Seção com o título e, opcional, a ponta com a contagem (secao + pontaDaLista). */
const Secao = ({ titulo, postos, children }: { titulo: string; postos?: number; children: ReactNode }) => {
  const ponta = postos === undefined ? "" : postos + (postos === 1 ? " posto" : " postos");
  return (
    <section className="compras-secao">
      <div className="compras-secao-cab">
        <h3>{titulo}</h3>
        {ponta ? (
          <span className="compras-secao-ponta">
            <span className="compras-contagem" role="img" aria-label={ponta} title={ponta}>
              {String(postos)}
            </span>
          </span>
        ) : null}
      </div>
      <div className="compras-lista" aria-label={titulo}>
        {children}
      </div>
    </section>
  );
};

export function QuadroTela({ estado, tentar }: { estado: EstadoQuadro; tentar: () => void }) {
  if (estado.tipo === "carregando")
    return (
      <p className="profiles-note" role="status">
        Carregando…
      </p>
    );
  if (estado.tipo === "falha")
    return (
      <>
        <p className="people-alert" role="alert">
          {estado.semAcesso ? SEM_ACESSO : estado.erro}
        </p>
        {estado.semAcesso ? null : (
          <button className="btn ghost" type="button" onClick={tentar}>
            Tentar de novo
          </button>
        )}
      </>
    );
  const { postos, pessoas } = estado;
  const q = montarQuadro(postos.lugares, postos.postos, ocupadasPorPosto(pessoas.colaboradores));
  const numero = (rotulo: string, valor: number, alerta: boolean) => (
    <div className="compras-linha">
      <Icone />
      <span className="compras-linha-texto">
        <b>{rotulo}</b>
      </span>
      <span className="compras-linha-direita">
        <b className={alerta && valor > 0 ? "compras-alerta-texto" : undefined}>{String(valor)}</b>
      </span>
    </div>
  );
  return (
    <>
      {postos.situacao?.situacao === "falha" ? (
        <p className="people-alert" role="status">
          {"Os lugares no servidor estão na última versão boa: " + postos.situacao.mensagem}
        </p>
      ) : null}
      <Secao titulo="Resumo">
        {numero("Vagas previstas", q.resumo.previstas, false)}
        {numero("Pessoas", q.resumo.ocupadas, false)}
        {numero("Faltam", q.resumo.faltam, true)}
        {numero("Acima do previsto", q.resumo.acima, true)}
      </Secao>
      <p className="profiles-note">{NOTA}</p>
      {q.grupos.length ? null : (
        <div className="compras-vazio">
          <b>Nenhum cargo vinculado a setor ou local.</b>
          <p>Vincule no DES - Organograma Multifuncional.</p>
        </div>
      )}
      {q.grupos.map((g) => (
        <Secao key={g.lugar.id} titulo={g.caminho} postos={g.linhas.length}>
          {g.linhas.map((l) => (
            <LinhaDoPosto key={l.posto.id} l={l} />
          ))}
        </Secao>
      ))}
    </>
  );
}

function LinhaDoPosto({ l }: { l: LinhaLotacao }) {
  const p = l.posto;
  const previstas = p.vagasPrevistas;
  const contagem = l.ocupadas + " de " + previstas + (previstas === 1 ? " vaga ocupada" : " vagas ocupadas");
  const alerta = l.situacao === "falta" || l.situacao === "acima";
  const nome = p.cargoNome || "Cargo fora do cadastro";
  const horario = p.horarioNome || "Sem horário / escala";
  // "Ver ficha" (ESP §2.4): abre a Ficha de Cargos já nesta vaga (a ficha própria dela ou a do cargo).
  const ficha = site().CicluzJobCards;
  return (
    <div className="compras-linha com-acoes" data-situacao={l.situacao}>
      <Icone />
      <span className="compras-linha-texto">
        <b>{nome}</b>
        <small>{horario + " · " + contagem}</small>
      </span>
      <span className="compras-linha-direita">
        <span className={"account-list-state" + (alerta ? " compras-alerta-texto" : "")}>
          {ROTULO[l.situacao](l.diferenca)}
        </span>
        {ficha ? (
          <button
            className="btn ghost"
            type="button"
            aria-label={"Ver ficha da vaga: " + nome + " · " + horario}
            onClick={() => ficha.abrirVaga(p.id)}
          >
            Ver ficha
          </button>
        ) : null}
      </span>
    </div>
  );
}
