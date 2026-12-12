import { useState } from "react";
import { montarQuadro, ocupadasPorPosto, type LinhaLotacao } from "@cicluz/shared/dp/lotacao.ts";
import type { ColaboradorResumo } from "@cicluz/shared/dp/colaboradores.ts";
import type { PostosDpResposta } from "@cicluz/shared/dp/postos.ts";
import { Atalho, ComoFunciona } from "../../componentes/PainelDaTela.tsx";
import { LinhaLista, Numero } from "../../componentes/LinhaLista.tsx";
import { SecaoLista } from "../../componentes/SecaoLista.tsx";
import * as A from "../../site/atalhos.ts";
import * as R from "./regras.ts";
import { VerFicha } from "../../componentes/VerFicha.tsx";
import { site } from "../../site/globais.ts";

// DES - Quadro de Lotação (antes dist/dp/quadro-lotacao.js): só leitura, vagas previstas × pessoas em cada posto (cargo + horário
// no lugar). Mesmo HTML das peças de dist/compras/ui.js (secao, linhaLista, pontaDaLista, nota, vazio). As regras são as do pacote
// shared (montarQuadro), sem a cópia gerada que a tela antiga usava. "Ver ficha" abre a Ficha de Cargos na vaga.
// 10/12/2026 (pedido do Marco: telas do DP mais ricas): o passo a passo com atalhos, a ocupação no Resumo e em cada lugar, e os
// filtros (situação e busca) com a contagem do que está à mostra.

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
  return <Quadro postos={estado.postos} pessoas={estado.pessoas} />;
}

function Quadro({ postos, pessoas }: Omit<Extract<EstadoQuadro, { tipo: "pronto" }>, "tipo">) {
  const [mostrar, setMostrar] = useState<R.Mostrar>("");
  const [busca, setBusca] = useState("");
  const [passos, setPassos] = useState<boolean | null>(null);
  const q = montarQuadro(postos.lugares, postos.postos, ocupadasPorPosto(pessoas.colaboradores));
  const vistos = R.filtrar(q.grupos, mostrar, busca);
  const totalPostos = q.grupos.reduce((t, g) => t + g.linhas.length, 0);
  const vistosPostos = vistos.reduce((t, g) => t + g.linhas.length, 0);
  const comFalta = q.grupos.reduce((t, g) => t + g.linhas.filter((l) => l.situacao === "falta").length, 0);
  const pct = R.percentual(q.resumo.previstas, q.resumo.faltam);
  const filtrando = !!mostrar || !!busca.trim();
  const abertos = passos ?? !q.grupos.length;
  return (
    <>
      {postos.situacao?.situacao === "falha" ? (
        <p className="people-alert" role="status">
          {"Os lugares no servidor estão na última versão boa: " + postos.situacao.mensagem}
        </p>
      ) : null}
      <ComoFunciona
        id="lotacao-como-funciona"
        aberto={abertos}
        alternar={() => setPassos(!abertos)}
        passos={[
          {
            icone: "setor",
            titulo: "Ponha o cargo no setor, com as vagas",
            texto:
              "No Organograma Multifuncional, na janela do cargo: o horário / escala e quantas vagas o posto prevê.",
            atalho: <Atalho rotulo="Abrir Organograma" abrir={A.abrirOrganograma()} />,
          },
          {
            icone: "pessoa",
            titulo: "Ponha a pessoa no posto",
            texto: "No Cadastro Simples, o posto de cada colaborador. Só quem está ativo ocupa a vaga.",
            atalho: <Atalho rotulo="Abrir Cadastro Colaborador" abrir={A.abrirColaboradores()} />,
          },
          {
            icone: "pessoas",
            titulo: "Confira aqui o que falta",
            texto: "Cada posto diz se está completo, quantas pessoas faltam ou passam. Ver ficha abre a ficha da vaga.",
          },
          {
            icone: "relogio",
            titulo: "Veja o dia na loja",
            texto: "O Mapa da Loja mostra quem está, quem falta e os postos vagos hoje.",
            atalho: <Atalho rotulo="Abrir Mapa da Loja" abrir={A.abrirMapaLoja()} />,
          },
        ]}
      />
      <SecaoLista titulo="Resumo">
        <LinhaLista
          icone="pessoas"
          titulo="Vagas previstas"
          texto={
            totalPostos +
            (totalPostos === 1 ? " posto em " : " postos em ") +
            q.grupos.length +
            (q.grupos.length === 1 ? " lugar" : " lugares")
          }
          direita={<Numero valor={q.resumo.previstas} />}
        />
        <LinhaLista
          icone="pessoa"
          titulo="Pessoas"
          texto={pct === null ? "Nenhuma vaga prevista ainda." : pct + "% das vagas ocupadas"}
          direita={<Numero valor={q.resumo.ocupadas} />}
        />
        <LinhaLista
          icone="alerta"
          titulo="Faltam"
          texto={
            comFalta
              ? comFalta + (comFalta === 1 ? " posto com falta" : " postos com falta")
              : "Nenhum posto com falta."
          }
          direita={<Numero valor={q.resumo.faltam} alerta={q.resumo.faltam > 0} />}
        />
        <LinhaLista
          icone="alerta"
          titulo="Acima do previsto"
          texto="Pessoas a mais do que as vagas do posto."
          direita={<Numero valor={q.resumo.acima} alerta={q.resumo.acima > 0} />}
        />
      </SecaoLista>
      <p className="profiles-note">{NOTA}</p>
      {q.grupos.length ? (
        <div className="form-fields uniforms-selector dp-filtros">
          <label>
            Buscar
            <input
              type="search"
              placeholder="Cargo, horário ou lugar"
              aria-label="Buscar posto"
              value={busca}
              onChange={(ev) => setBusca(ev.currentTarget.value)}
            />
          </label>
          <label>
            Mostrar
            <select
              aria-label="Mostrar"
              value={mostrar}
              onChange={(ev) => setMostrar(ev.currentTarget.value as R.Mostrar)}
            >
              {R.OPCOES_MOSTRAR.map(([v, t]) => (
                <option key={v} value={v}>
                  {t}
                </option>
              ))}
            </select>
          </label>
        </div>
      ) : (
        <div className="compras-vazio">
          <b>Nenhum cargo vinculado a setor ou local.</b>
          <p>Vincule no DES - Organograma Multifuncional.</p>
        </div>
      )}
      <p className="profiles-note" role="status">
        {filtrando
          ? "Mostrando " + vistosPostos + " de " + totalPostos + (totalPostos === 1 ? " posto." : " postos.")
          : ""}
      </p>
      {filtrando && !vistos.length ? (
        <div className="compras-vazio">
          <b>Nenhum posto com estes filtros.</b>
          <p>Troque a busca ou escolha "Todos os postos".</p>
          <button
            className="btn secondary"
            type="button"
            onClick={() => {
              setBusca("");
              setMostrar("");
            }}
          >
            Limpar os filtros
          </button>
        </div>
      ) : null}
      {vistos.map((g) => {
        const o = R.ocupacao(g.linhas);
        return (
          <SecaoLista
            key={g.lugar.id}
            titulo={g.caminho}
            acao={<span className={"account-list-state" + (o.alerta ? " compras-alerta-texto" : "")}>{o.texto}</span>}
            contagem={{ total: g.linhas.length, um: "posto", varios: "postos" }}
          >
            {g.linhas.map((l) => (
              <LinhaDoPosto key={l.posto.id} l={l} />
            ))}
          </SecaoLista>
        );
      })}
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
    <div className="compras-linha" data-situacao={l.situacao}>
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
          <VerFicha
            classe="btn ghost"
            rotulo={"Ver ficha da vaga: " + nome + " · " + horario}
            abrir={(ainda) => ficha.abrirVaga(p.id, ainda)}
          />
        ) : null}
      </span>
    </div>
  );
}
