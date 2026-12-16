import { useState, type ReactNode } from "react";
import { quandoTexto } from "@cicluz/shared/dp/ocorrencias-aviso.ts";
import { Svg } from "../../componentes/Basicos.tsx";
import { BotaoDeTexto } from "../../componentes/BotaoDeTexto.tsx";
import { LinhaDaLista, Numero } from "../../componentes/LinhaDaLista.tsx";
import { SecaoLista } from "../../componentes/SecaoLista.tsx";
import { dataBR } from "../../site/formato.ts";
import { abrirTipos, catalogo, erro, ocorrencias, pronto, useVersao, verDetalhes } from "./fonte.ts";
import { HistoricoPessoa } from "./HistoricoPessoa.tsx";
import * as R from "./regras.ts";

// Painel de DES - Ocorrências (pedido do Marco, 10/12/2026): Atestados pendentes com o prazo (o que pede ação, primeiro) · Resumo do mês
// por nível · Reincidência pela escada · Histórico da pessoa. Peças do Quadro de Lotação e do PGR (seção com contagem, linha de 52 px,
// âmbar para o que pede atenção, vazio que ensina). Desde 16/12/2026 a tela é React (src/telas/ocorrencias) e cada aba usa a sua parte.

const Redondo = ({ rotulo, d, acao }: { rotulo: string; d: string; acao: () => void }) => (
  <button className="shortcut-circle compras-redondo" type="button" title={rotulo} aria-label={rotulo} onClick={acao}>
    <Svg d={d} />
  </button>
);

function ResumoDoMes({
  lista,
  cat,
  mes,
  mudarMes,
}: {
  lista: R.RegistroOcorrencia[];
  cat: R.EstadoCatalogo | null;
  mes: string;
  mudarMes: (n: number) => void;
}) {
  const r = R.resumoDoMes(lista, cat?.linhas ?? [], mes);
  const n = r.porNivel;
  const punicao = n.leve + n.medio + n.grave;
  return (
    <SecaoLista
      titulo={"Resumo de " + R.rotuloMes(mes)}
      acao={
        <span className="dp-painel-mes">
          <Redondo rotulo="Mês anterior" d="m15 6-6 6 6 6" acao={() => mudarMes(-1)} />
          <Redondo rotulo="Próximo mês" d="m9 6 6 6-6 6" acao={() => mudarMes(1)} />
        </span>
      }
    >
      <LinhaDaLista
        icone="lista"
        titulo="Ocorrências no mês"
        texto={
          (r.total ? "De " + R.plural(r.pessoas, "pessoa", "pessoas") + "." : "Nenhuma ocorrência neste mês.") +
          (r.canceladas
            ? " " + R.plural(r.canceladas, "cancelada não entra", "canceladas não entram") + " na conta."
            : "")
        }
        direita={<Numero valor={r.total} />}
      />
      <LinhaDaLista
        icone="escada"
        titulo="Medidas com nível (entram na escada)"
        texto={"Leve " + n.leve + " · Médio " + n.medio + " · Grave " + n.grave}
        direita={<Numero valor={punicao} />}
      />
      <LinhaDaLista
        icone="ok"
        titulo="Registros sem punição (grupo E)"
        texto={"Registro " + n.registro + " · Positiva " + n.positiva}
        direita={<Numero valor={n.registro + n.positiva} />}
      />
      <LinhaDaLista
        icone="alerta"
        titulo="Sem nível no catálogo"
        texto={
          n.sem
            ? "O cadastro do tipo não tem nível: não entra na escada. Defina em DES - Tipos de Ocorrência."
            : "Todas as ocorrências do mês têm nível."
        }
        direita={
          n.sem ? (
            <BotaoDeTexto texto={"Ver os " + n.sem} rotulo="Abrir DES - Tipos de Ocorrência" acao={abrirTipos} />
          ) : (
            <Numero valor={0} />
          )
        }
      />
    </SecaoLista>
  );
}

function Atestados({ lista }: { lista: R.RegistroOcorrencia[] }) {
  const pend = R.atestadosPendentes(lista, R.agoraLocal());
  const vencidos = pend.filter((p) => p.estado === "vencido").length;
  return (
    <SecaoLista
      titulo="Atestados pendentes"
      contagem={{ total: pend.length, um: "atestado pendente", varios: "atestados pendentes" }}
    >
      {pend.length ? (
        pend.map(({ r, estado, prazo }) => (
          <LinhaDaLista
            key={r.id}
            icone="documento"
            titulo={r.collaboratorName || "Sem nome"}
            texto={
              r.type.charAt(0) +
              r.type.slice(1).toLocaleLowerCase("pt-BR") +
              " de " +
              dataBR(r.date) +
              " · " +
              (estado === "vencido"
                ? "prazo venceu em " + quandoTexto(prazo) + ": a falta segue sem justificativa"
                : "entregar até " + quandoTexto(prazo))
            }
            direita={
              <>
                {estado === "vencido" ? <b className="compras-alerta-texto">Vencido</b> : null}
                <BotaoDeTexto
                  texto="Ver"
                  rotulo={"Ver a ocorrência de " + (r.collaboratorName || "") + " de " + dataBR(r.date)}
                  acao={() => verDetalhes(r.id)}
                />
              </>
            }
          />
        ))
      ) : (
        <div className="compras-vazio">
          <b>Nenhum atestado pendente.</b>
          <p>
            Quando a pessoa avisa que vai trazer atestado de uma falta, o prazo aparece aqui até o atestado ser
            entregue.
          </p>
        </div>
      )}
      {vencidos ? (
        <p className="profiles-note">
          Prazo vencido não muda nada sozinho: o DP decide. O lembrete pelo WhatsApp fica em Ver.
        </p>
      ) : null}
    </SecaoLista>
  );
}

function Reincidencia({ lista, cat }: { lista: R.RegistroOcorrencia[]; cat: R.EstadoCatalogo | null }) {
  if (!cat)
    return (
      <SecaoLista titulo="Reincidência (escada)">
        <p className="profiles-note" role="status">
          Sem os tipos de ocorrência a escada não é calculada. Se demorar, recarregue a página; o aviso de erro aparece
          no alto da tela.
        </p>
      </SecaoLista>
    );
  const reinc = R.reincidencias(lista, cat);
  const semNivel = R.disciplinaresSemNivel(lista, cat.linhas);
  return (
    <SecaoLista
      titulo="Reincidência (escada)"
      contagem={{ total: reinc.length, um: "pessoa em acompanhamento", varios: "pessoas em acompanhamento" }}
    >
      {reinc.length ? (
        reinc.map((x) => (
          <LinhaDaLista
            key={x.pessoaId + "|" + x.categoriaId + "|" + x.nivel}
            icone="pessoa"
            titulo={x.nome}
            texto={
              x.categoria +
              (x.grupo ? " (" + x.grupo + ")" : "") +
              " · " +
              R.ROTULO_NIVEL[x.nivel] +
              ": " +
              R.plural(x.sugestao.contadas, "medida", "medidas") +
              " desde " +
              dataBR(x.sugestao.desde) +
              " (" +
              x.periodoMeses +
              " meses)"
            }
            direita={
              <span className={R.pesada(x.sugestao) ? "compras-alerta-texto" : undefined}>
                {"Próxima: " + R.textoDaSugestao(x.sugestao)}
              </span>
            }
          />
        ))
      ) : (
        <div className="compras-vazio">
          <b>Ninguém com medida no período da escada.</b>
          <p>
            Contam advertência, suspensão e justa causa da mesma categoria e nível, no período dos Parâmetros de DES -
            Tipos de Ocorrência.
          </p>
        </div>
      )}
      {semNivel ? (
        <div className="people-alert dp-painel-alerta">
          <span>
            {R.plural(semNivel, "medida disciplinar está", "medidas disciplinares estão") +
              " em cadastro sem nível e não " +
              (semNivel === 1 ? "entra" : "entram") +
              " na escada."}
          </span>
          <BotaoDeTexto texto="Abrir DES - Tipos de Ocorrência" acao={abrirTipos} />
        </div>
      ) : null}
      <p className="profiles-note">
        A escada só sugere. A decisão é do DP e do jurídico; nada é aplicado automaticamente.
      </p>
    </SecaoLista>
  );
}

/** Espera a lista do servidor; com ela, desenha a seção (cada aba de DES - Ocorrências usa a sua). */
function ComLista({
  children,
}: {
  children: (lista: R.RegistroOcorrencia[], cat: R.EstadoCatalogo | null) => ReactNode;
}) {
  useVersao();
  if (erro())
    return (
      <p className="profiles-note" role="status">
        Resumo indisponível: a lista de ocorrências não carregou. Recarregue a página.
      </p>
    );
  if (!pronto())
    return (
      <p className="profiles-note" role="status">
        Carregando o resumo…
      </p>
    );
  return <>{children(ocorrencias(), catalogo())}</>;
}

/** Aba Ocorrências: os atestados pendentes, o que pede ação primeiro. */
export const PainelAtestados = () => <ComLista>{(lista) => <Atestados lista={lista} />}</ComLista>;

/** Aba Resumo do mês: o mês por nível e a reincidência pela escada. */
export function PainelDoMes() {
  const [mes, setMes] = useState(() => R.agoraLocal().slice(0, 7));
  return (
    <ComLista>
      {(lista, cat) => (
        <>
          <ResumoDoMes lista={lista} cat={cat} mes={mes} mudarMes={(n) => setMes((m) => R.andarMes(m, n))} />
          <Reincidencia lista={lista} cat={cat} />
        </>
      )}
    </ComLista>
  );
}

/** Aba Por pessoa: o histórico de uma pessoa. */
export const PainelDaPessoa = () => <ComLista>{(lista) => <HistoricoPessoa lista={lista} />}</ComLista>;
