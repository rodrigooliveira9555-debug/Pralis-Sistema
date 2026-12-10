import { useState, type ReactNode } from "react";
import {
  montarMapa,
  motivoDoVago,
  SITUACAO_ROTULO,
  type LinhaMapa,
  type MapaLojaResposta,
  type PessoaDoMapa,
} from "@cicluz/shared/dp/mapa-loja.ts";
import { JanelaPosto } from "./JanelaPosto.tsx";

// DES - Mapa da Loja (DP bloco 11, PROVISÓRIO). ESP §6.1: por posto e turno, quem está presente e quem está faltando; §6.2 e PLT §4.7:
// posto sem entrada depois da tolerância fica "vago hoje", em destaque para o gerente. Peças do Quadro de Lotação (secao, linha,
// contagem) e regras de @cicluz/shared/dp/mapa-loja.ts. Tocar no posto abre quem deveria estar e, se vago, as reservas sugeridas.

export type EstadoMapa =
  | { tipo: "carregando" }
  | { tipo: "falha"; semAcesso: boolean; erro: string }
  | { tipo: "pronto"; dados: MapaLojaResposta };

const SIMULADO =
  "Hoje ainda não entrou ponto do relógio, então a presença desta tela é simulada. Lugares, postos, vagas, horários, pessoas e as ausências lançadas em DES - Ocorrências são reais. Não use para decidir falta nem desconto.";
const EXEMPLO =
  "A estrutura da loja ainda está vazia: o mapa mostra uma padaria de EXEMPLO, com pessoas fictícias. Cadastre os postos no DES - Organograma Multifuncional para ver a sua loja.";

const Icone = () => (
  <span className="compras-linha-icone">
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M3 10 12 4l9 6v10H3V10Z" />
      <path d="M9 20v-6h6v6" />
    </svg>
  </span>
);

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

const nomes = (lista: PessoaDoMapa[], comBatida = false) =>
  lista.map((p) => p.nome + (comBatida && p.batida ? " " + p.batida : "")).join(", ");

/** Texto de baixo da linha do posto: horário, presentes de previstas, atrasados e quem falta. */
export function detalheDoPosto(l: LinhaMapa) {
  const h = l.posto.hoje;
  if (!h) return (l.posto.horarioNome || "Sem horário") + " · não trabalha hoje";
  const partes = [h.entrada && h.saida ? h.entrada + " às " + h.saida : l.posto.horarioNome || "Sem horário / escala"];
  partes.push(l.presentes.length + " de " + l.previstas + (l.previstas === 1 ? " presente" : " presentes"));
  if (l.atrasados.length) partes.push("Atrasado: " + nomes(l.atrasados, true));
  if (l.faltando.length) partes.push("Faltando: " + nomes(l.faltando));
  if (l.aguardando.length) partes.push("Ainda não chegou a hora: " + nomes(l.aguardando));
  return partes.join(" · ");
}

function LinhaDoPosto({ l, abrir, detalhe }: { l: LinhaMapa; abrir: () => void; detalhe?: string }) {
  const alerta = l.situacao === "vago";
  return (
    <button className="compras-linha" type="button" data-situacao={l.situacao} onClick={abrir}>
      <Icone />
      <span className="compras-linha-texto">
        <b>{l.posto.cargoNome || "Cargo fora do cadastro"}</b>
        <small>{detalhe ?? detalheDoPosto(l)}</small>
      </span>
      <span className={"account-list-state" + (alerta ? " compras-alerta-texto" : "")}>
        {alerta && l.vagas > 1 ? l.vagas + " vagas hoje" : SITUACAO_ROTULO[l.situacao]}
      </span>
    </button>
  );
}

export function MapaTela({ estado, tentar }: { estado: EstadoMapa; tentar: () => void }) {
  // O posto aberto (pelo id: o convite pelo WhatsApp devolve o mapa novo e a janela continua no mesmo posto) e o mapa depois do convite.
  const [aberto, setAberto] = useState<string | null>(null);
  const [atualizado, setAtualizado] = useState<MapaLojaResposta | null>(null);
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
          {estado.erro}
        </p>
        {estado.semAcesso ? null : (
          <button className="btn ghost" type="button" onClick={tentar}>
            Tentar de novo
          </button>
        )}
      </>
    );
  const d = atualizado ?? estado.dados;
  const m = montarMapa(d);
  const linhaAberta = aberto ? m.grupos.flatMap((g) => g.linhas).find((l) => l.posto.id === aberto) : undefined;
  const dia = d.hoje.slice(8, 10) + "/" + d.hoje.slice(5, 7);
  // Presentes, atrasados, faltando e vagos saem da batida: simulados quando não há ponto do relógio no dia.
  const sim = d.fonte === "simulada" ? " (simulado)" : "";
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
      {d.fonte === "simulada" ? (
        <p className="people-alert mapa-loja-selo" role="status">
          <b>Dados simulados</b> {SIMULADO}
        </p>
      ) : null}
      {d.exemplo ? (
        <p className="people-alert mapa-loja-selo" role="status">
          <b>Padaria de exemplo</b> {EXEMPLO}
        </p>
      ) : null}
      {m.vagos.length ? (
        <Secao titulo="Vagos hoje" postos={m.vagos.length}>
          {m.vagos.map((l) => (
            <LinhaDoPosto
              key={l.posto.id}
              l={l}
              abrir={() => setAberto(l.posto.id)}
              detalhe={l.caminho + " · " + motivoDoVago(l, d.fonte === "simulada")}
            />
          ))}
        </Secao>
      ) : null}
      <Secao titulo={"Hoje, " + dia + " às " + d.agora + sim}>
        {numero("Vagas previstas hoje", m.resumo.previstas, false)}
        {numero("Presentes" + sim, m.resumo.presentes, false)}
        {numero("Atrasados" + sim, m.resumo.atrasados, true)}
        {numero("Faltando" + sim, m.resumo.faltando, true)}
        {numero("Postos vagos" + sim, m.resumo.postosVagos, true)}
      </Secao>
      <p className="profiles-note">
        {"Presente = bateu até a entrada + " +
          d.toleranciaMin +
          " min de tolerância (DES - Parâmetros do DP). Sem entrada não é falta comprovada: é só o posto sem batida até agora."}
      </p>
      {m.grupos.length ? null : (
        <div className="compras-vazio">
          <b>Nenhum cargo vinculado a setor ou local.</b>
          <p>Vincule no DES - Organograma Multifuncional.</p>
        </div>
      )}
      {m.grupos.map((g) => (
        <Secao key={g.lugar.id} titulo={g.caminho} postos={g.linhas.length}>
          {g.linhas.map((l) => (
            <LinhaDoPosto key={l.posto.id} l={l} abrir={() => setAberto(l.posto.id)} />
          ))}
        </Secao>
      ))}
      {linhaAberta ? (
        <JanelaPosto
          key={linhaAberta.posto.id}
          l={linhaAberta}
          reservas={d.reservas}
          simulada={d.fonte === "simulada"}
          canal={d.whatsapp}
          cobertura={d.coberturas.find((c) => c.postoId === linhaAberta.posto.id)}
          aoAtualizar={setAtualizado}
          aoFechar={() => setAberto(null)}
        />
      ) : null}
    </>
  );
}
